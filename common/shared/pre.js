if (process.isMainFrame && location.protocol === "t3code:" && location.hostname === "app") {
  if (process.platform === "linux" || process.platform === "win32") {
    electron.contextBridge.exposeInMainWorld("awWordPreview", {
      windows: process.platform === "win32",
      convert: (id, bytes, kind, mode) => electron.ipcRenderer.invoke("aw-word-preview", id, bytes, kind, mode),
      page: (id, number) => electron.ipcRenderer.invoke("aw-word-page", id, number),
      cancel: (id) => electron.ipcRenderer.send("aw-word-cancel", id),
    });
  }
  electron.contextBridge.exposeInMainWorld("localProjectMemory", (arg) =>
    electron.ipcRenderer.invoke("aw-memory-v1", arg),
  );
  electron.contextBridge.exposeInMainWorld("awPersonalUpdate", (action, lang) =>
    electron.ipcRenderer.invoke("aw-personal-update", action, lang),
  );
}
