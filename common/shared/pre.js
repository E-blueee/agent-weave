if (process.isMainFrame && location.protocol === "t3code:" && location.hostname === "app") {
  electron.contextBridge.exposeInMainWorld("localProjectMemory", (arg) =>
    electron.ipcRenderer.invoke("aw-memory-v1", arg),
  );
  electron.contextBridge.exposeInMainWorld("awPersonalUpdate", (action, lang) =>
    electron.ipcRenderer.invoke("aw-personal-update", action, lang),
  );
}
