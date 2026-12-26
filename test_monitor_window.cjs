// Exercise the real IPC registration without a running Electron desktop.
const fs=require("node:fs"),assert=require("node:assert/strict"),{EventEmitter}=require("node:events");
let handle,popup,hold,created=0;
class Window extends EventEmitter {
  constructor() {
    super();
    this.webContents=Object.assign(new EventEmitter(),{window:this,mainFrame:{url:"t3code://app/"},setWindowOpenHandler(){}});
    popup=this;
    created++;
  }
  static fromWebContents(wc){return wc.window}
  setMenu(){}
  loadFile(){return hold||Promise.resolve()}
  show(){this.shown=true}
  restore(){}
  focus(){}
  isDestroyed(){return !!this.dead}
  destroy(){assert(!this.dead);this.dead=true;this.emit("closed")}
}
const script=fs.readFileSync("common/ui/research.cjs","utf8");
new Function("require","process",script)(name=>name==="electron"?
  {BrowserWindow:Window,ipcMain:{handle(k,fn){assert.equal(k,"t3-research");handle=fn}}}:require(name),
  {resourcesPath:__dirname,env:{}});
const open=w=>handle({sender:w.webContents,senderFrame:w.webContents.mainFrame},{op:"window"});
(async()=>{
  const a=new Window(), b=new Window();
  await open(a);await open(a);
  assert.equal(created,3);assert.equal(a.listenerCount("closed"),1);
  a.emit("minimize");a.emit("close");assert(!popup.dead);
  popup.destroy();assert.equal(a.listenerCount("closed"),0);
  await open(a);await open(b);
  a.destroy();assert(!popup.dead);
  b.destroy();assert(popup.dead);
  const c=new Window();
  let finish;hold=new Promise(resolve=>{finish=resolve});
  const opening=open(c),old=popup;
  c.destroy();finish();await opening;assert(old.dead&&!old.shown);
  console.log("PASS parent scope, close cancellation, minimize, repeated opens and pending load");
})().catch(e=>{console.error(e);process.exitCode=1});
