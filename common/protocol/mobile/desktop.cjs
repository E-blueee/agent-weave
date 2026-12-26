;(() => {
  const {app} = require("electron");
  const fs = require("node:fs");
  const path = require("node:path");
  const dir = process.env.TP_AGENT_QUOTA_DIR;
  if (!dir || !path.isAbsolute(dir)) return;
  const file = path.join(dir,"summary.json");
  let stopped=false, busy=false, timer;
  async function publish() {
    if (busy || stopped) return;
    busy=true;
    try {
      const rows=await localProjectMemoryCall({op:"quota"},3500);
      if (stopped) return;
      const content=tpProjectQuotas(rows,Math.floor(Date.now()/1000));
      if (!content) return;
      const tmp=file+"."+require("node:crypto").randomUUID();
      fs.writeFileSync(tmp,content,{flag:"wx",mode:0o600});
      try {fs.renameSync(tmp,file)} finally {try{fs.unlinkSync(tmp)}catch{}}
    } catch {} finally {busy=false}
  }
  app.whenReady().then(()=>{
    if(stopped)return;
    publish();
    timer=setInterval(publish,30000);
    timer.unref();
  });
  app.on("will-quit",()=>{
    stopped=true;
    clearInterval(timer);
    try{fs.unlinkSync(file)}catch{}
    try{fs.rmdirSync(dir)}catch{}
  });
})();
