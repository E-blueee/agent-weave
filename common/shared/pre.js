if (process.isMainFrame && location.protocol === "t3code:" && location.hostname === "app") {
  electron.contextBridge.exposeInMainWorld("localProjectMemory", (arg) =>
    electron.ipcRenderer.invoke("aw-memory-v1", arg),
  );
}
