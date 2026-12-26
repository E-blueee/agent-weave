package com.t3tools.t3code.preview

import android.app.*
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.*
import com.facebook.react.common.LifecycleState
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import java.lang.ref.WeakReference

// A visible paired session owns this service. Never restart the app after a task
// swipe, force stop, or reboot. No permanent CPU or Wi-Fi wake lock.
class SessionService : Service() {
  companion object {
    private const val channel = "weave-session"
    private var context = WeakReference<ReactApplicationContext>(null)
    private var current: SessionService? = null
    private val handler = Handler(Looper.getMainLooper())
    private val stop = Runnable { current?.stopSelf() }
    private var connected = false
    fun sync(ctx: ReactApplicationContext, online: Boolean, enabled: Boolean) {
      handler.post {
        handler.removeCallbacks(stop)
        context = WeakReference(ctx)
        connected = online && enabled
        if (!enabled) {
          ctx.stopService(Intent(ctx, SessionService::class.java))
        } else if (!online) {
          // Keep timers available for a transient drop and the retry ladder.
          handler.postDelayed(stop, 45000L)
        } else if (current == null && ctx.lifecycleState == LifecycleState.RESUMED && ctx.currentActivity != null) {
          try {
            val intent = Intent(ctx, SessionService::class.java)
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(intent) else ctx.startService(intent)
          } catch (_: RuntimeException) {
            // Android can reject a launch racing with Home. Retry on resume.
          }
        }
      }
    }
    fun waitForStop(id: String, promise: Promise) {
      handler.post {
        val s = current
        if (s == null || id != s.session) promise.resolve(null) else s.waiter = promise
      }
    }
  }
  private val session = java.util.UUID.randomUUID().toString()
  private var waiter: Promise? = null
  override fun onBind(intent: Intent?) = null
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (current === this) return START_NOT_STICKY
    val zh = java.util.Locale.getDefault().language == "zh"
    val label = if (zh) "保持电脑连接" else "Desktop connection"
    try {
      val manager = getSystemService(NotificationManager::class.java)
      val builder = if (Build.VERSION.SDK_INT >= 26) {
        manager.createNotificationChannel(NotificationChannel(channel,label,NotificationManager.IMPORTANCE_LOW))
        Notification.Builder(this,channel)
      } else Notification.Builder(this)
      val open = PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      startForeground(21911,builder.setSmallIcon(R.drawable.weave_status)
        .setContentTitle(getString(R.string.app_name)).setContentIntent(open).setOngoing(true)
        .setContentText(if (zh) "正在保持电脑连接，可在设置 → 关于中关闭" else "Keeping desktop connected · Settings → About")
        .setOnlyAlertOnce(true).build())
      val ctx = context.get()
      if (!connected || ctx == null || !ctx.hasActiveReactInstance()) {
        stopSelf()
        return START_NOT_STICKY
      }
      current = this
      // Use the existing JS runtime. RN otherwise suspends JavaTimerManager
      // when the activity pauses, including the RPC heartbeat and retries.
      HeadlessJsTaskContext.getInstance(ctx).startTask(HeadlessJsTaskConfig(
        "WeaveSession",Arguments.createMap().apply { putString("id",session) },0L,true))
    } catch (_: RuntimeException) { stopSelf() }
    return START_NOT_STICKY
  }
  override fun onDestroy() {
    if (current === this) current = null
    waiter?.resolve(null)
    waiter = null
    super.onDestroy()
  }
}
