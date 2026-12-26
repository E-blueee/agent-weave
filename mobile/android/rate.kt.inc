    var waitSeconds by androidx.compose.runtime.remember { mutableIntStateOf(0) }
    androidx.compose.runtime.LaunchedEffect(Unit) {
      if (Clerk.isInitialized.value) Clerk.auth.events.collect { event ->
        if (event is com.clerk.api.auth.AuthEvent.Error) PersonalLoginNotice.rate(event.message)
      }
    }
    androidx.compose.runtime.LaunchedEffect(Unit) {
      PersonalLoginNotice.until.collect { deadline ->
        val left = deadline - android.os.SystemClock.elapsedRealtime()
        if (left > 0) waitSeconds = ((left+999)/1000).toInt()
      }
    }
    androidx.compose.runtime.LaunchedEffect(waitSeconds) {
      if (waitSeconds > 0) {
        kotlinx.coroutines.delay(1000)
        waitSeconds--
      }
    }
    if (waitSeconds > 0) {
      androidx.compose.ui.window.Dialog(onDismissRequest = { waitSeconds = 0 }) {
        androidx.compose.ui.viewinterop.AndroidView(
          factory = { ctx -> android.widget.TextView(ctx).apply {
            setPadding(55, 48, 55, 48)
            textSize = 16f
            setTextColor(android.graphics.Color.rgb(30, 38, 52))
            background = android.graphics.drawable.GradientDrawable().apply {
              setColor(android.graphics.Color.WHITE)
              cornerRadius = 36f
            }
          } },
          update = { view -> view.text = if (java.util.Locale.getDefault().language == "zh")
            "登录请求过于频繁。建议等待 ${waitSeconds} 秒后再试。若仍有限制，请稍后重试。"
            else "Too many login requests. Try again in ${waitSeconds}s or wait longer if still limited." }
        )
      }
    }
