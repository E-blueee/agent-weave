const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('t3Research',{call:a=>ipcRenderer.invoke('t3-research',a)})
