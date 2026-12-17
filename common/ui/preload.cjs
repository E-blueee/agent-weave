;if(process.isMainFrame&&location.protocol==='t3code:'&&location.hostname==='app'){
 electron.contextBridge.exposeInMainWorld('localCtxV1',{
  call:arg=>electron.ipcRenderer.invoke('local-ctx-mode-v1',arg),
  watch:fn=>{const cb=(_event,id,mode)=>fn(id,mode);electron.ipcRenderer.on('local-ctx-changed-v1',cb);return ()=>electron.ipcRenderer.removeListener('local-ctx-changed-v1',cb)}
 })
}

 ;if(process.isMainFrame&&location.protocol==='t3code:'&&location.hostname==='app'){
electron.contextBridge.exposeInMainWorld('t3Research',{call:a=>electron.ipcRenderer.invoke('t3-research',a),listen:fn=>electron.ipcRenderer.on('t3-research-open',(_,id)=>fn(id))})
}
