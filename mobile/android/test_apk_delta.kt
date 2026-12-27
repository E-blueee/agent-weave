package com.t3tools.t3code.preview

import java.io.DataOutputStream
import java.io.File
import java.io.IOException
import java.nio.file.Files
import java.util.zip.GZIPOutputStream

// Compile with ApkDelta.kt and PersonalUpdater.kt. Optional arguments:
// previous.apk target.apk patch.awd [path-to-save-reconstructed.apk]
fun main(args: Array<String>) {
  val dir = Files.createTempDirectory("weave-delta-").toFile()
  try {
    val base = if (args.isNotEmpty()) File(args[0]) else File(dir, "base").apply {
      writeBytes(ByteArray(160000) { it.toByte() })
    }
    val apk = if (args.isNotEmpty()) File(args[1]) else File(dir, "next").apply {
      writeBytes(base.readBytes().copyOfRange(1, 131073) + "new".toByteArray())
    }
    val original = base.apkDigest {}
    val target = UpdateTarget("1.2.3-p21", 21, apk.length().toInt(), apk.apkDigest {})
    val patch = if (args.isNotEmpty()) File(args[2]) else File(dir, "example.awd")
    fun fixture(mode: String) {
      check(args.isEmpty())
      DataOutputStream(GZIPOutputStream(patch.outputStream())).use { out ->
        out.writeBytes("AWD1")
        for (hash in listOf(original, target.digest)) {
          hash.chunked(2).forEach { out.writeByte(it.toInt(16)) }
        }
        out.writeInt(base.length().toInt())
        out.writeInt(target.size)
        out.writeByte(if (mode == "opcode") 3 else 1)
        out.writeInt(if (mode == "offset") Int.MAX_VALUE else 1)
        out.writeInt(if (mode == "length") -1 else 131072)
        out.writeByte(2)
        out.writeInt(if (mode == "overflow") 4 else 3)
        out.writeBytes(if (mode == "changed") "bad" else "new")
        if (mode != "truncated") out.writeByte(0)
        if (mode == "trailing") out.writeByte(1)
      }
    }
    if (args.isEmpty()) fixture("ok")
    fun asset() = DeltaAsset(20, original, patch.length().toInt(), patch.apkDigest {})
    val files = UpdateFiles(dir) { null }
    val ready = files.ready(target.build)
    val events = mutableListOf<String>()
    var paused = false
    var interrupt = false
    var rejectSigner = false
    var downloaded = 0L
    var checks = 0
    val update = ApkUpdate(files, { if (paused) throw IOException("paused") }, { events.add(it) },
      { url, file, size ->
        val src = if (url.endsWith(".awd")) {
          check(url == target.prefix + "-from-p20-$original.awd")
          patch
        } else {
          check(url == target.prefix + ".apk")
          apk
        }
        check(size == src.length())
        val offset = file.length()
        src.inputStream().use { input ->
          check(input.skip(offset) == offset)
          java.io.FileOutputStream(file, true).use { out ->
            if (interrupt) {
              out.write(input.read())
              downloaded++
              paused = true
              throw IOException("pause during transfer")
            }
            downloaded += input.copyTo(out)
          }
        }
      },
      { file, number ->
        checks++
        check(file.apkDigest {} == target.digest && number == 21)
        check(!rejectSigner)
      })
    val offer = asset()
    interrupt = true
    check(runCatching { update.prepare(target, 20, base, offer) }.exceptionOrNull() is IOException)
    check(events == listOf("checking", "delta") && files.patch.length() == 1L && !ready.exists())
    interrupt = false
    paused = false
    events.clear()
    update.prepare(target, 20, base, offer)
    check(events == listOf("checking", "delta", "applying", "verifying"))
    check(downloaded == patch.length() && ready.apkDigest {} == target.digest && checks == 1)
    check(!files.rebuilt.exists() && !files.patch.exists() && !files.patchMarker.exists())
    if (args.size > 3) ready.copyTo(File(args[3]))
    update.prepare(target, 20, base, offer)
    check(downloaded == patch.length() && checks == 2)
    println("PASS pause/resume, reconstruction, verified reuse: $downloaded bytes -> ${target.size} bytes")
    fun fallback(d: DeltaAsset, source: File? = base) {
      ready.delete()
      events.clear()
      update.prepare(target, 20, source, d)
      check("fallback" in events && ready.apkDigest {} == target.digest)
      check(!files.patch.exists() && !files.rebuilt.exists())
    }
    fallback(offer.copy(fromDigest = "a".repeat(64)))
    check("delta" !in events)
    fallback(offer, null)
    fallback(offer.copy(digest = "b".repeat(64)))
    check("applying" !in events)
    if (args.isEmpty()) {
      for (m in listOf("opcode", "length", "offset", "overflow", "truncated", "changed", "trailing")) {
        fixture(m)
        fallback(asset())
        check("applying" in events)
      }
      fixture("ok")
    }
    ready.delete()
    rejectSigner = true
    checks = 0
    check(runCatching { update.prepare(target, 20, base, offer) }.isFailure)
    check(checks == 2 && !ready.exists() && !files.rebuilt.exists() && !files.partial.exists())
    rejectSigner = false
    events.clear()
    interrupt = true
    check(runCatching { update.prepare(target, 20, base, null) }.isFailure)
    check(files.partial.length() == 1L)
    interrupt = false
    paused = false
    update.prepare(target, 20, base, offer)
    check("delta" !in events && ready.apkDigest {} == target.digest)
    check(runCatching { update.prepare(target, 21, base, null) }.isFailure)
    check(base.apkDigest {} == original)
    println("PASS fallback, signer rejection, full resume, installed version guard")
  } finally {
    dir.deleteRecursively()
  }
}
