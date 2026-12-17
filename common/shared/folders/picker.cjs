;(() => {
  const {ipcMain, BrowserWindow, dialog} = require("electron")
  /*NATIVE_OPTIONS*/
  const busy = new WeakSet()
  ipcMain.handle("personal:pick-project-folders", async (event, drive) => {
    const {sender, senderFrame} = event
    if (!senderFrame || senderFrame !== sender.mainFrame ||
        !/^t3code:\/\/app(?:\/|$)/.test(senderFrame.url)) throw Error("Invalid folder picker request")
    const owner = BrowserWindow.fromWebContents(sender)
    if (!owner || owner.isDestroyed() || busy.has(sender)) return []
    busy.add(sender)
    try {
      const selection = await dialog.showOpenDialog(owner, {
        title: "添加项目文件夹（按住 Ctrl 可多选）",
        buttonLabel: "加入待选列表",
        ...nativeOptions(drive)
      })
      if (selection.canceled || owner.isDestroyed() || senderFrame !== sender.mainFrame) return []
      return selection.filePaths
    } finally { busy.delete(sender) }
  })
})()
