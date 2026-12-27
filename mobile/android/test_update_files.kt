package com.t3tools.t3code.preview

import java.io.File
import java.nio.file.Files

// Compile alongside PersonalUpdater.kt on the app's classpath. The test
// itself needs only the resulting classes and Kotlin's JVM standard library.
fun main() {
  val dir = Files.createTempDirectory("weave-installer-").toFile()
  try {
    val legacy = File(dir, "update.apk").apply { writeText("legacy") }
    val unrelated = File(dir, "other.apk").apply { writeText("keep") }
    val files = UpdateFiles(dir)
    files.partial.writeText("first")
    files.publishVerified(16)
    val first = files.ready(16)
    check(first.readText() == "first" && !legacy.exists())
    check(runCatching { files.publishVerified(17) }.isFailure)
    check(first.readText() == "first" && !files.ready(17).exists())
    files.partial.writeText("next")
    files.publishVerified(17)
    val next = UpdateFiles(dir).ready(17)
    check(first != next && !first.exists() && next.readText() == "next")
    files.partial.writeText("retry")
    files.publishVerified(17)
    check(next.readText() == "retry" && unrelated.readText() == "keep")
    println("PASS distinct install paths, failed replacement, reopen and retry")
  } finally {
    dir.deleteRecursively()
  }
}
