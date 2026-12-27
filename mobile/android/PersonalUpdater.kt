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

// FileProvider derives the install URI from this path. Never hand two
// different builds to the system installer under the same URI.
internal class UpdateFiles(private val dir: File, private val legacyBuild: (File) -> Long?) {
  private val apkName = Regex("""agent_weave-p([1-9][0-9]{0,8})[.]apk""")
  val partial = File(dir, "partial")
  val marker = File(dir, "digest")
  val patch = File(dir, "delta.partial")
  val patchMarker = File(dir, "delta.digest")
  val rebuilt = File(dir, "reconstructed.tmp")
  fun clearPatch() {
    patch.delete()
    patchMarker.delete()
  }
  fun ready(build: Int) = File(dir, "agent_weave-p$build.apk")

  fun publishVerified(build: Int, source: File = partial) {
    check(source.renameTo(ready(build)))
    removeThrough(build.toLong() - 1)
  }

  // A newer APK can still be waiting for permission or a retry. The legacy
  // fixed filename carries no version, so only retire it after reading its APK.
  fun removeThrough(maxBuild: Long) {
    if (maxBuild < 1) return
    val entries = try { dir.listFiles() } catch (_: SecurityException) { null }
    entries?.forEach { file ->
      try {
        if (!file.isFile) return@forEach
        val build = when (file.name) {
          "update.apk" -> legacyBuild(file)
          else -> apkName.matchEntire(file.name)?.groupValues?.get(1)?.toLongOrNull()
        }
        if (build != null && build in 1L..maxBuild) file.delete()
      } catch (_: RuntimeException) {
        // A failed archive read must not invalidate a verified download.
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
  private val files = UpdateFiles(dir) { apk ->
    pm.getPackageArchiveInfo(apk.absolutePath, 0)
      ?.takeIf { it.packageName == ctx.packageName }?.let { version(it) }
  }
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
  // Opening the installer does not mean the user accepted the update.
  // On startup use Android's installed build, serialized with downloads.
  init {
    worker.execute {
      try {
        files.rebuilt.delete()
        files.removeThrough(version(pm.getPackageInfo(ctx.packageName, 0)))
      } catch (_: PackageManager.NameNotFoundException) {
        // Leave all files intact if the installed package cannot be identified.
      } catch (_: SecurityException) {
        // Cleanup is optional when package information is inaccessible.
      }
    }
  }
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
  private fun phase(name: String) {
    ctx.getJSModule(com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("WeaveUpdatePhase",name)
  }
  private fun transfer(url: String, partial: File, total: Long) {
    for (attempt in 0..2) {
      try { transferOnce(url, partial, total); return }
      catch (e: IOException) {
        if (cancelled || attempt == 2) throw e
        Thread.sleep(1000L shl attempt)
      }
    }
  }
  private fun transferOnce(url: String, partial: File, total: Long) {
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
  private fun patchInfo(map: ReadableMap?): DeltaAsset? {
    if (map == null) return null
    return try {
      DeltaAsset(map.getInt("fromBuild"), checkNotNull(map.getString("fromDigest")),
                 map.getInt("size"), checkNotNull(map.getString("digest")))
    } catch (_: RuntimeException) { null }
  }
  @ReactMethod fun download(version: String, build: Int, size: Int, digest: String, delta: ReadableMap?, p: Promise) {
    if (!busy.compareAndSet(false,true)) { p.reject("BUSY","Download in progress");return }
    cancelled=false
    val patch = patchInfo(delta)
    worker.execute {
      try {
        val target = UpdateTarget(version, build, size, digest)
        val installed = version(pm.getPackageInfo(ctx.packageName, 0))
        require(installed in 1L until build.toLong())
        val app = ctx.applicationInfo
        val base = if (app.splitSourceDirs.isNullOrEmpty()) app.sourceDir?.let { File(it) } else null
        check(dir.isDirectory || dir.mkdirs())
        ApkUpdate(files, ::checkRunning, ::phase, ::transfer, ::verify)
          .prepare(target, installed.toInt(), base, patch)
        p.resolve(true)
      } catch (_: IOException) {
        p.reject(if(cancelled) "PAUSED" else "NETWORK","Download interrupted")
      } catch (_: Exception) {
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
