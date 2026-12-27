package com.t3tools.t3code.preview

import java.io.File
import java.nio.file.Files

// Compile alongside PersonalUpdater.kt on the app's classpath. The test
// itself needs only the resulting classes and Kotlin's JVM standard library.
fun main() {
  val dir = Files.createTempDirectory("weave-installer-").toFile()
  try {
    val legacy = File(dir, "update.apk").apply { writeText("15") }
    val unrelated = File(dir, "other.apk").apply { writeText("keep") }
    fun reopen() = UpdateFiles(dir) { it.readText().toLongOrNull() }
    val files = reopen()
    files.partial.writeText("first")
    files.publishVerified(16)
    val first = files.ready(16)
    check(first.readText() == "first" && !legacy.exists())
    check(runCatching { files.publishVerified(17) }.isFailure)
    check(first.readText() == "first" && !files.ready(17).exists())
    files.partial.writeText("next")
    files.publishVerified(17)
    val next = reopen().ready(17)
    check(first != next && !first.exists() && next.readText() == "next")
    files.partial.writeText("retry")
    files.publishVerified(17)
    check(next.readText() == "retry" && unrelated.readText() == "keep")
    println("PASS distinct install paths, failed replacement, reopen and retry")

    val digest = File(dir, "digest").apply { writeText("resume") }
    files.partial.writeText("incomplete")
    val future = files.ready(18).apply { writeText("pending") }
    legacy.writeText("17")
    reopen().removeThrough(16)
    check(next.exists() && legacy.exists() && future.exists())
    reopen().removeThrough(17)
    check(!next.exists() && !legacy.exists() && future.readText() == "pending")
    check(files.partial.readText() == "incomplete" && digest.readText() == "resume")
    println("PASS cancelled install retained, installed build reclaimed, pending downloads preserved")

    legacy.writeText("unknown")
    val unusual = File(dir, "agent_weave-p17-copy.apk").apply { writeText("other") }
    reopen().removeThrough(0)
    check(future.exists())
    reopen().removeThrough(19)
    reopen().removeThrough(19)
    check(!future.exists() && legacy.exists() && unusual.exists() && unrelated.exists())
    files.partial.writeText("verified")
    UpdateFiles(dir) { throw SecurityException() }.publishVerified(20)
    check(files.ready(20).readText() == "verified" && legacy.exists())
    println("PASS skipped releases, repeat cleanup and unrecognized files")
  } finally {
    dir.deleteRecursively()
  }
}
