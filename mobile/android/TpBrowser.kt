package com.t3tools.t3code.preview

import android.content.ActivityNotFoundException
import android.content.Context
import android.net.Uri
import android.widget.Toast
import androidx.browser.customtabs.CustomTabsIntent

object TpBrowser {
  @JvmStatic fun open(tab: CustomTabsIntent, context: Context, uri: Uri) {
    val previous = tab.intent.`package`
    if (uri.scheme.equals("https", true)) {
      tab.intent.setPackage("com.android.chrome")
      try {
        tab.launchUrl(context, uri)
        return
      } catch (_: ActivityNotFoundException) {
        // A phone with Chrome disabled can still use its normal browser.
      } catch (_: SecurityException) {
        // Work profiles can disallow Chrome.
      }
      tab.intent.setPackage(previous)
      Toast.makeText(context, if (java.util.Locale.getDefault().language == "zh")
        "Chrome 不可用，正在使用系统浏览器" else "Chrome unavailable. Opening the default browser.", Toast.LENGTH_LONG).show()
    }
    tab.launchUrl(context, uri)
  }
}
