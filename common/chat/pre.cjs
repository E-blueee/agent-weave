;{
if (process.isMainFrame && location.protocol === 't3code:' && location.hostname === 'app') {
  const environment=electron.ipcRenderer.sendSync('personal:local-environment');
  if(environment) electron.contextBridge.exposeInMainWorld('projectChatV1', {
    environment,
    request: arg=>electron.ipcRenderer.invoke('t3-project-chat-v1',arg),
    listen: fn=>{
      const handler=(_,v)=>fn(v);
      electron.ipcRenderer.on('t3-project-chat-v1:update',handler);
      return ()=>electron.ipcRenderer.removeListener('t3-project-chat-v1:update',handler);
    }
  });
}

}
