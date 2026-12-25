require("electron").ipcMain.handle("aw-memory-v1", async (event, arg) => {
  const frame = event.senderFrame;
  if (
    !frame ||
    frame !== event.sender.mainFrame ||
    !/^t3code:\/\/app(?:\/|$)/.test(frame.url) ||
    ![
      "quota",
      "status",
      "view",
      "preview",
      "save",
      "config",
      "search",
      "versions",
      "sync",
      "backup",
      "resolve",
      "inherit",
    ].includes(arg?.op)
  )
    return { error: "仅允许 Agent Weave 本机桌面访问" };
  return localProjectMemoryCall(arg, 5000);
});
