package com.t3tools.t3code.preview

import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import java.net.URL
import java.net.HttpURLConnection
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.File
import java.security.MessageDigest

// FileProvider derives the install URI from this path. Never hand two
// different builds to the system installer under the same URI.
internal class UpdateFiles(private val dir: File) {
  val partial = File(dir, "partial")
  fun ready(build: Int) = File(dir, "agent_weave-p$build.apk")

  fun publishVerified(build: Int) {
    val target = ready(build)
    check(partial.renameTo(target))
    // Retire only our previous installer caches after a successful replacement.
    val oldName = Regex("""agent_weave-p[0-9]+[.]apk""")
    dir.listFiles()?.forEach { file ->
      if (file != target && (file.name == "update.apk" || oldName.matches(file.name)) && file.isFile) {
        file.delete()
      }
    }
  }
}

class PersonalPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(PersonalUpdater(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = listOf(DeckManager())
}

@Suppress("DEPRECATION")
class PersonalUpdater(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "PersonalUpdater"
  private val dir = File(ctx.cacheDir,"personal-update")
  private val files = UpdateFiles(dir)
  private val partial = files.partial
  private val maxSize = 240L * 1024 * 1024
  private val pm get() = ctx.packageManager
  private val flags = if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES
  private fun version(info: PackageInfo) = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()
  private fun signers(info: PackageInfo) = (if (Build.VERSION.SDK_INT >= 28) info.signingInfo?.apkContentsSigners else info.signatures)?.toSet().orEmpty()
  private fun verify(apk: File, expected: Int) {
    val installed = pm.getPackageInfo(ctx.packageName,flags)
    val candidate = checkNotNull(pm.getPackageArchiveInfo(apk.absolutePath,flags))
    check(candidate.packageName == ctx.packageName && version(candidate) == expected.toLong() && version(candidate)>version(installed))
    check(signers(installed).isNotEmpty() && signers(candidate) == signers(installed))
  }
  private fun safely(p: Promise, work: () -> Any) {
    try { p.resolve(work()) } catch (_: Exception) { p.reject("UPDATE_FAILED","Cannot verify or install update") }
  }
  private val prefs get() = ctx.getSharedPreferences("weave",0)
  override fun getConstants(): MutableMap<String,Any> =
    mutableMapOf("sessionEnabled" to prefs.getBoolean("keep",true))
  @ReactMethod fun setEnabled(on: Boolean) { prefs.edit().putBoolean("keep",on).apply() }
  @ReactMethod fun syncSession(online: Boolean, enabled: Boolean) = SessionService.sync(ctx,online,enabled)
  @ReactMethod fun waitForStop(id: String, p: Promise) = SessionService.waitForStop(id,p)

  private val worker = Executors.newSingleThreadExecutor()
  private val busy = AtomicBoolean()
  @Volatile private var cancelled = false
  @Volatile private var active: HttpURLConnection? = null
  @ReactMethod fun cancel() {
    cancelled = true
    active?.disconnect()
  }
  private fun checkRunning() { if (cancelled) throw IOException("Paused") }
  private fun progress(n: Long, total: Long) {
    ctx.getJSModule(com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("WeaveDownload",(n*100/total).toInt())
  }
  private fun transfer(url: String, total: Long) {
    val offset = partial.length()
    if (offset == total) return
    var target = URL(url)
    for (hop in 0..5) {
      checkRunning()
      check(target.protocol=="https" && target.userInfo==null && target.port in listOf(-1,443) &&
        (target.host=="github.com" || target.host.endsWith(".githubusercontent.com")))
      val c = target.openConnection() as HttpURLConnection
      active = c
      try {
        c.instanceFollowRedirects=false
        c.connectTimeout=15000
        c.readTimeout=30000
        c.setRequestProperty("Accept-Encoding","identity")
        if(offset>0) c.setRequestProperty("Range","bytes=$offset-")
        val status=c.responseCode
        if(status in listOf(301,302,303,307,308)) {
          target=URL(target,checkNotNull(c.getHeaderField("Location")))
          continue
        }
        if(status!=200 && status!=206) throw IOException("Download unavailable")
        val append=status==206
        if(append) check(c.getHeaderField("Content-Range")=="bytes $offset-${total-1}/$total")
        var n=if(append) offset else 0L
        var percent=-1L
        c.inputStream.use { input ->
          java.io.FileOutputStream(partial,append).buffered().use { out ->
            val buf=ByteArray(65536)
            while(true) {
              checkRunning()
              val count=input.read(buf)
              if(count<0) break
              n+=count
              check(n<=total)
              out.write(buf,0,count)
              if(n*100/total!=percent) { progress(n,total);percent=n*100/total }
            }
          }
        }
        if(n!=total) throw IOException("Incomplete download")
        return
      } finally { active=null;c.disconnect() }
    }
    error("Too many redirects")
  }
  @ReactMethod fun download(version: String, build: Int, size: Int, digest: String, p: Promise) {
    if (!busy.compareAndSet(false,true)) { p.reject("BUSY","Download in progress");return }
    cancelled=false
    worker.execute {
      try {
        require(version.matches(Regex("""[0-9]+[.][0-9]+[.][0-9]+-p$build""")))
        require(digest.matches(Regex("[a-f0-9]{64}")) && size in 1..maxSize.toInt())
        val url="https://github.com/E-blueee/agent-weave/releases/download/android-$version/agent_weave-$version-arm64.apk"
        dir.mkdirs()
        val marker=File(dir,"digest")
        if (!marker.isFile || marker.readText()!=digest || partial.length()>size) {
          check(!partial.exists() || partial.delete())
          marker.writeText(digest)
        }
        for(attempt in 0..2) {
          try { transfer(url,size.toLong());break }
          catch(e: IOException) {
            if (cancelled || attempt==2) throw e
            Thread.sleep(1000L shl attempt)
          }
        }
        checkRunning()
        val hash=MessageDigest.getInstance("SHA-256")
        partial.inputStream().use { input ->
          val buf=ByteArray(65536)
          while(true) {
            val n=input.read(buf)
            if(n<0) break
            hash.update(buf,0,n)
          }
        }
        check(hash.digest().joinToString("") { "%02x".format(it) }==digest)
        verify(partial,build)
        checkRunning()
        files.publishVerified(build)
        marker.delete()
        p.resolve(true)
      } catch (_: IOException) {
        p.reject(if(cancelled) "PAUSED" else "NETWORK","Download interrupted")
      } catch (_: Exception) {
        partial.delete()
        p.reject("INVALID","Invalid update")
      } finally { busy.set(false) }
    }
  }
  @ReactMethod fun install(versionCode: Int, p: Promise) = safely(p) {
    val ready = files.ready(versionCode)
    verify(ready,versionCode)
    val activity=checkNotNull(ctx.currentActivity)
    if(Build.VERSION.SDK_INT >= 26 && !pm.canRequestPackageInstalls()) {
      activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+ctx.packageName)))
      "permission"
    } else {
      val uri=FileProvider.getUriForFile(ctx,ctx.packageName+".personal.updates",ready)
      activity.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
      "opened"
    }
  }
}
