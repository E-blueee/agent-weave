package com.t3tools.t3code.preview

import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Base64
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.File
import java.security.MessageDigest
import java.util.zip.ZipInputStream

class PersonalPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(PersonalUpdater(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = listOf(DeckManager())
}

@Suppress("DEPRECATION")
class PersonalUpdater(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "PersonalUpdater"
  private val dir = File(ctx.cacheDir,"personal-update")
  private val archive = File(dir,"payload.zip")
  private val marker = File(dir,"release.id")
  private val ready = File(dir,"update.apk")
  private val partial = File(dir,"partial")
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
  // Only complete chunks for this exact host, version and digest are reusable.
  @ReactMethod fun prepare(identity: String, size: Int, chunk: Int, p: Promise) = safely(p) {
    check(identity.length in 1..1024 && size in 1..maxSize.toInt() && chunk == 196608)
    dir.mkdirs()
    if (!marker.isFile || marker.length()>4096 || marker.readText()!=identity || archive.length()>size) {
      check(!archive.exists() || archive.delete())
      marker.writeText(identity)
    }
    val length = archive.length()
    val offset = if(length==size.toLong()) length else length-length%chunk
    if(length!=offset) java.io.RandomAccessFile(archive,"rw").use { it.setLength(offset) }
    offset.toInt()
  }
  @ReactMethod fun writePart(identity: String, offset: Int, encoded: String, p: Promise) = safely(p) {
    check(marker.readText()==identity)
    check(encoded.length in 1..350000 && offset>=0)
    dir.mkdirs()
    if (offset == 0) partial.delete()
    check(archive.length() == offset.toLong())
    val bytes=Base64.decode(encoded, Base64.NO_WRAP)
    check(bytes.isNotEmpty() && offset+bytes.size <= maxSize)
    archive.appendBytes(bytes)
    offset + bytes.size
  }
  @ReactMethod fun unpack(identity: String, versionCode: Int, digest: String, p: Promise) = safely(p) {
    check(marker.readText()==identity)
    val hash = MessageDigest.getInstance("SHA-256")
    try {
      ZipInputStream(archive.inputStream().buffered()).use { zip ->
        val entry=checkNotNull(zip.nextEntry)
        check(!entry.isDirectory && entry.name.endsWith(".apk"))
        var size=0L
        partial.outputStream().buffered().use { out ->
          val buf=ByteArray(65536)
          while(true) {
            val n=zip.read(buf)
            if(n<0) break
            size+=n
            check(size<=maxSize)
            out.write(buf,0,n)
            hash.update(buf,0,n)
          }
        }
        check(zip.nextEntry==null)
      }
      check(hash.digest().joinToString("") { "%02x".format(it) } == digest)
      verify(partial,versionCode)
      check(partial.renameTo(ready))
      true
    } finally { archive.delete();partial.delete();marker.delete() }
  }
  @ReactMethod fun install(versionCode: Int, p: Promise) = safely(p) {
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
