package com.t3tools.t3code.preview

import java.io.DataInputStream
import java.io.File
import java.io.RandomAccessFile
import java.security.MessageDigest
import java.util.zip.GZIPInputStream

private const val BUFFER = 65536
private const val MAX_APK = 240 * 1024 * 1024
private val sha256 = Regex("[a-f0-9]{64}")

internal data class DeltaAsset(val fromBuild: Int, val fromDigest: String, val size: Int, val digest: String)
internal data class UpdateTarget(val version: String, val build: Int, val size: Int, val digest: String) {
  init {
    require(build in 1..999999999 && version.matches(Regex("""[0-9]+[.][0-9]+[.][0-9]+-p$build""")))
    require(size in 1..MAX_APK && sha256.matches(digest))
  }
  val prefix = "https://github.com/E-blueee/agent-weave/releases/download/android-$version/agent_weave-$version-arm64"
}

private fun ByteArray.hex() = joinToString("") { "%02x".format(it) }

internal fun File.apkDigest(running: () -> Unit): String {
  val hash = MessageDigest.getInstance("SHA-256")
  val buffer = ByteArray(BUFFER)
  inputStream().use { input ->
    while (true) {
      running()
      val n = input.read(buffer)
      if (n < 0) break
      hash.update(buffer, 0, n)
    }
  }
  return hash.digest().hex()
}

// AWD1 uses big-endian integers. Only COPY from the installed APK and literal
// bytes are supported. Never use untrusted lengths for allocations or paths.
private fun reconstruct(base: File, patch: File, output: File, fromDigest: String,
                        target: UpdateTarget, running: () -> Unit) {
  val buffer = ByteArray(BUFFER)
  patch.inputStream().buffered(BUFFER).use { raw ->
    DataInputStream(GZIPInputStream(raw, BUFFER).buffered(BUFFER)).use { input ->
      check(input.readInt() == 0x41574431)
      check(ByteArray(32).also { input.readFully(it) }.hex() == fromDigest)
      check(ByteArray(32).also { input.readFully(it) }.hex() == target.digest)
      RandomAccessFile(base, "r").use { source ->
        val size = source.length()
        check(input.readInt().toLong() == size && input.readInt() == target.size)
        output.outputStream().buffered(BUFFER).use { out ->
          var remaining = target.size
          var operations = 0
          while (true) {
            running()
            val op = input.readUnsignedByte()
            if (op == 0) break
            check(++operations <= 1_000_000 && (op == 1 || op == 2))
            val offset = if (op == 1) input.readInt() else 0
            var length = input.readInt()
            check(length in 1..remaining)
            if (op == 1) {
              check(offset >= 0 && offset.toLong() + length <= size)
              source.seek(offset.toLong())
            }
            remaining -= length
            while (length > 0) {
              running()
              val count = minOf(buffer.size, length)
              if (op == 1) source.readFully(buffer, 0, count) else input.readFully(buffer, 0, count)
              out.write(buffer, 0, count)
              length -= count
            }
          }
          check(remaining == 0 && input.read() == -1)
        }
      }
    }
  }
}

// Android supplies transport, cancellation and package/signature verification.
// The same checks run for reconstructed APKs, whole downloads and cached APKs.
internal class ApkUpdate(
  private val files: UpdateFiles,
  private val running: () -> Unit,
  private val phase: (String) -> Unit,
  private val transfer: (String, File, Long) -> Unit,
  private val verify: (File, Int) -> Unit,
) {
  private fun fetch(url: String, file: File, marker: File, size: Int, digest: String) {
    running()
    if (!marker.isFile || marker.length() != 64L || marker.readText() != digest || file.length() > size) {
      check(!file.exists() || file.delete())
      marker.writeText(digest)
    }
    transfer(url, file, size.toLong())
    running()
    check(file.length() == size.toLong())
  }

  private fun validate(file: File, target: UpdateTarget) {
    phase("verifying")
    check(file.length() == target.size.toLong() && file.apkDigest(running) == target.digest)
    verify(file, target.build)
    running()
  }

  fun prepare(target: UpdateTarget, installed: Int, base: File?, delta: DeltaAsset?) {
    require(target.build > installed)
    running()
    val ready = files.ready(target.build)
    if (ready.isFile) {
      try {
        validate(ready, target)
        return
      } catch (_: Exception) {
        running()
        ready.delete()
      }
    }
    val resumeFull = files.partial.length() in 1L..target.size.toLong() &&
      files.marker.isFile && files.marker.length() == 64L && files.marker.readText() == target.digest
    if (delta != null && !resumeFull) {
      try {
        phase("checking")
        check(delta.fromBuild == installed && installed > 0 && base != null)
        check(delta.size > 0 && delta.size * 5L < target.size * 4L)
        check(sha256.matches(delta.digest) && sha256.matches(delta.fromDigest))
        check(base.length() in 1L..MAX_APK.toLong() && base.apkDigest(running) == delta.fromDigest)
        phase("delta")
        fetch(target.prefix + "-from-p$installed-${delta.fromDigest}.awd",
              files.patch, files.patchMarker, delta.size, delta.digest)
        check(files.patch.apkDigest(running) == delta.digest)
        phase("applying")
        reconstruct(base, files.patch, files.rebuilt, delta.fromDigest, target, running)
        validate(files.rebuilt, target)
        files.publishVerified(target.build, files.rebuilt)
        files.clearPatch()
        files.partial.delete()
        files.marker.delete()
        return
      } catch (_: Exception) {
        // A user pause must preserve the partial patch and never start a full download.
        running()
        phase("fallback")
      } finally {
        files.rebuilt.delete()
      }
    } else {
      phase("full")
    }
    files.clearPatch()
    fetch(target.prefix + ".apk", files.partial, files.marker, target.size, target.digest)
    try {
      validate(files.partial, target)
    } catch (e: Exception) {
      running()
      files.partial.delete()
      throw e
    }
    files.publishVerified(target.build)
    files.marker.delete()
  }
}
