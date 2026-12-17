;(() => {
  if (process.isMainFrame && location.protocol === "t3code:" && location.hostname === "app") {
    electron.contextBridge.exposeInMainWorld("personalPickProjectFolders",
      (drive = "") => electron.ipcRenderer.invoke("personal:pick-project-folders", drive))
  }
})()
