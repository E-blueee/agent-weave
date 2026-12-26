
// Only a monotonic deadline crosses into the app. No OAuth data or error text is retained.
object PersonalLoginNotice {
  val until = kotlinx.coroutines.flow.MutableStateFlow(0L)
  private var last = 0
  @JvmStatic fun shown(data: androidx.compose.material3.SnackbarData) {
    val id = System.identityHashCode(data)
    if (last == id) return
    last = id
    rate(data.visuals.message)
  }
  fun rate(message: String) {
    if (message.contains("too many requests",true) || message.contains("rate limit",true) ||
      message.contains("请求过于频繁") || message.contains("429")) {
      until.value = android.os.SystemClock.elapsedRealtime() + 30000L
    }
  }
}
