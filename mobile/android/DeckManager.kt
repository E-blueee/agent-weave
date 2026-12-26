package com.t3tools.t3code.preview

import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

class DeckManager : SimpleViewManager<DeckView>() {
  override fun getName() = "PersonalSlides"
  override fun createViewInstance(context: ThemedReactContext) = DeckView(context)

  @ReactProp(name="documentUri")
  fun setDocumentUri(view: DeckView, value: String?) {
    if (value != null) view.present(value.substringBefore('#'),value.endsWith("#zh"))
  }

  override fun onDropViewInstance(view: DeckView) {
    super.onDropViewInstance(view)
    view.stopLoading()
    view.destroy()
  }
}
