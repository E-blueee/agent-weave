;(()=>{
  const {BrowserWindow,screen,ipcMain,dialog}=require('electron');
  const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
  const channel='t3-project-chat-v1', home='https://chatgpt.com/';
  const valid=x=>typeof x==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(x);
  const chatKey=url=>{
    try {
      const u=new URL(url);
      if(u.origin!=='https://chatgpt.com'||u.username||u.password)return '';
      return u.pathname.match(/^\/(?:g\/[\w-]+\/)?c\/([\w-]{8,100})\/?$/)?.[1]||'';
    }catch{return ''}
  };
  function privateLink(value){
    if(typeof value!=='string'||value.length>2048||!chatKey(value))return '';
    const parsed=new URL(value);
    return parsed.origin+parsed.pathname;
  }
  const base=path.join(require('node:os').homedir(),'.agent-weave-desktop','chats');
  function trusted(event){
    const f=event.senderFrame;
    return f&&f===event.sender.mainFrame&&/^t3code:\/\/app(?:\/|$)/.test(f.url);
  }
  ipcMain.on('personal:local-environment',event=>{
    if(!trusted(event)){event.returnValue=null;return}
    try{
      const id=fs.readFileSync(path.join(process.env.T3CODE_HOME,'userdata','environment-id'),'utf8').trim();
      event.returnValue=valid(id)?id:null;
    }catch{event.returnValue=null}
  });
  const dir=p=>path.join(base,p);
  const file=(p,id)=>path.join(dir(p),id+'.json');
  function read(p,id){
    if(!valid(p)||!valid(id))throw Error('无效的项目或对话');
    if(fs.lstatSync(base).isSymbolicLink()||fs.lstatSync(dir(p)).isSymbolicLink())throw Error('Invalid chat directory');
    const f=file(p,id),s=fs.lstatSync(f);
    if(!s.isFile()||s.size>16000000)throw Error('记录不可用');
    const r=JSON.parse(fs.readFileSync(f,'utf8'));
    if(r.project!==p||r.id!==id||typeof r.key!=='string'||!/^[-\w]{8,100}$/.test(r.key))
      throw Error('记录与项目不匹配');
    return r;
  }
  function list(p){
    if(!valid(p)||!fs.existsSync(dir(p)))return [];
    return fs.readdirSync(dir(p)).filter(n=>n.endsWith('.json')&&valid(n.slice(0,-5))).flatMap(n=>{
      try{const r=read(p,n.slice(0,-5));return [{id:r.id,title:r.title,updated:r.updated,count:r.messages.length}]}
      catch{return []}
    }).sort((a,b)=>b.updated-a.updated);
  }
  function save(r){
    const d=dir(r.project);
    fs.mkdirSync(d,{recursive:true,mode:0o700});
    if(fs.lstatSync(base).isSymbolicLink()||fs.lstatSync(d).isSymbolicLink())throw Error('存储目录异常');
    const tmp=path.join(d,'.'+crypto.randomUUID()+'.part'),body=JSON.stringify(r);
    if(Buffer.byteLength(body)>15000000)throw Error('聊天过长，请分段保存');
    try{
      fs.writeFileSync(tmp,body,{mode:0o600,flag:'wx'});
      fs.renameSync(tmp,file(r.project,r.id));
    }finally{fs.rmSync(tmp,{force:true})}
  }
  function mergeMessages(old, fresh){
    if(!old.length)return fresh;
    const eq=(a,b)=>a.role===b.role&&a.text===b.text&&(!a.mid||!b.mid||a.mid===b.mid);
    // Allow a full prefix or an unambiguous overlapping window with stable message IDs.
    // Never replace a longer transcript with a partially rendered chat.
    if(old.every((m,i)=>fresh[i]&&eq(m,fresh[i])))return fresh;
    const pos=new Map(old.map((m,i)=>[m.mid,i]).filter(([id])=>id));
    const j=fresh.findIndex(m=>pos.has(m.mid));
    if(j<0)return null;
    const offset=pos.get(fresh[j].mid)-j;
    if(Math.max(0,-offset)!==j)return null;
    const end=Math.min(old.length-offset,fresh.length);
    for(let i=j;i<end;i++)if(!eq(old[offset+i],fresh[i]))return null;
    const rows=[...fresh.slice(0,j),...old,...fresh.slice(end)];
    const ids=rows.map(m=>m.mid).filter(Boolean);
    return new Set(ids).size===ids.length?rows:null;
  }
  function onKey(st,key){
    return !!key&&states.get(st.host)===st&&st.ready&&chatKey(st.url)===key;
  }
  function disarm(st){
    clearTimeout(st.timer);st.timer=null;st.generation++;st.bound=false;
  }
  function publish(st,msg,changed=false){
    if(st.host.isDestroyed()||states.get(st.host)!==st)return;
    if(!changed&&st.note===msg&&st.lastBound===st.bound)return;
    st.note=msg;st.lastBound=st.bound;
    st.host.send(channel+':update',{message:msg,token:st.token,bound:st.bound,
      id:st.bound?st.record.id:null,changed});
  }
  function schedule(st,wait=3500){
    clearTimeout(st.timer);
    if(st.bound&&states.get(st.host)===st)st.timer=setTimeout(()=>syncNow(st),wait);
  }
  function syncNow(st){
    if(st.pending)return st.pending;
    if(!st.bound)return Promise.resolve();
    clearTimeout(st.timer);
    const gen=st.generation, record=st.record;
    const authorized=()=>st.bound&&gen===st.generation&&record.auto===true&&
      record.project===st.project&&st.record===record&&onKey(st,record.key);
    st.pending=(async()=>{
      if(!authorized())return;

      // Abort before inspecting the page if another window removed this binding.
      const f=file(st.project,record.id);
      if(!fs.existsSync(f)){disarm(st);publish(st,'已移除 · 不读取正文');return}
      const before=fs.statSync(f);
      if(!st.stamp||before.ino!==st.stamp.ino||before.mtimeMs!==st.stamp.mtimeMs){
        const latest=read(st.project,record.id);
        if(latest.key!==record.key||latest.auto!==true||latest.updated!==record.updated){
          disarm(st);publish(st,'本地记录已变化，请从项目重新打开');return;
        }
        st.stamp=before;
      }
      const result=await snapshot(st,record.key);
      if(!authorized()||!result)return;
      if(result.busy){publish(st,'正在回复 · 结束后自动同步');return}
      if(!Array.isArray(result.messages)||!result.messages.length||
        !result.messages.every(m=>typeof m.text==='string'&&['assistant','user'].includes(m.role))){
        publish(st,'等待加载可同步的对话文字');return;
      }
      const messages=mergeMessages(record.messages,result.messages);
      if(!messages){publish(st,'历史未对齐，已保留原记录 · 请加载完整历史');return}
      const changed=messages.length!==record.messages.length;
      if(changed){
        const after=fs.statSync(f);
        if(after.ino!==before.ino||after.mtimeMs!==before.mtimeMs||!authorized())return;
        const title=record.messages.length?record.title:result.title||
          (messages.find(m=>m.role==='user')||messages[0]).text.replace(/\s+/g,' ').slice(0,60);
        const next={...record,title,messages,updated:Math.max(Date.now(),record.updated+1)};
        save(next);st.record=next;st.stamp=fs.statSync(f);
      }
      publish(st,'自动同步 · 已保存 '+messages.length+' 条文字',changed);
    })().catch(()=>{if(gen===st.generation)publish(st,'同步暂不可用，稍后重试')})
      .finally(()=>{st.pending=null;if(st.bound)schedule(st)});
    return st.pending;
  }
  async function bind(st){
    const key=chatKey(st.url);
    if(!key||!st.ready)return {error:'请先打开一条有历史记录的 Chat 对话'};
    if(st.bound&&onKey(st,st.record.key)){
      await syncNow(st);
      return {};
    }
    if(st.asking)return {};
    const gen=st.generation;
    st.asking=true;
    try{
      const answer=await dialog.showMessageBox(st.win,{type:'question',buttons:['加入并自动同步','取消'],defaultId:1,cancelId:1,
        message:'将当前 Chat 加入「'+st.label+'」？',
        detail:'只同步这条对话中已加载的用户和助手文字。本机项目智能体可按需读取。切换到其他聊天时停止同步。移除本地记录可取消关联。'});
      if(answer.response!==0||!onKey(st,key)||st.generation!==gen)return {error:'未加入项目'};
      const prior=list(st.project).map(x=>read(st.project,x.id)).find(r=>r.key===key);
      const r=prior||{id:crypto.randomUUID(),key,link:privateLink(st.url),project:st.project,title:'Chat · 等待同步',updated:Date.now(),messages:[]};
      if(r.auto!==true){r.auto=true;save(r)}
      disarm(st);st.record=r;st.stamp=null;st.bound=true;
      publish(st,'已加入 · 等待对话加载',true);
      await syncNow(st);
      return {};
    }finally{st.asking=false}
  }
  const states=new WeakMap(),net=require('node:net'),spawn=require('node:child_process').spawn;
  function tell(st,op,fields={}){
    if(st.view){if(op==='refresh')st.view.webContents.reload();return}
    if(st.sock&&!st.sock.destroyed)st.sock.write(JSON.stringify({op,token:st.token,...fields})+'\n');
  }
  function snapshot(st,key){
    if(st.view)return webSnapshot(st,key);
    return new Promise(resolve=>{
      const serial=++st.serial;
      const done=result=>{clearTimeout(timer);st.waiter=null;resolve(result)};
      const timer=setTimeout(()=>done(null),4500);
      st.waiter={serial,done};
      tell(st,'read',{key,serial});
    });
  }
  function close(host){
    const st=states.get(host);if(!st)return;
    states.delete(host);disarm(st);clearTimeout(st.deadline);clearTimeout(st.retry);
    st.waiter?.done(null);st.cleanup?.();
    if(st.view){disposeView(st);return}
    tell(st,'close');st.sock?.end();
    if(st.dock&&!st.dock.stdin.destroyed)st.dock.stdin.end();
  }
  function rect(r){
    if(!r||!['x','y','width','height'].every(k=>Number.isFinite(r[k])&&r[k]>=0&&r[k]<100000))throw Error();
    return r;
  }
  function bounds(st){
    if(st.view){layoutView(st);return}
    if(!st.dock||st.dock.stdin.destroyed||st.win.isDestroyed())return;
    const [w,h]=st.win.getContentSize(),z=st.host.getZoomFactor();
    const scale=screen.getDisplayMatching(st.win.getBounds()).scaleFactor||1;
    const x=Math.min(w,st.rect.x*z), y=Math.max(38,st.rect.y*z);
    const b=[x,y,Math.max(1,Math.min(w-x,st.rect.width*z)),Math.max(1,Math.min(h-y,st.rect.height*z))];
    st.dock.stdin.write(JSON.stringify(b.map(n=>Math.round(n*scale)))+'\n');
  }
  function state(st,msg){
    const url=privateLink(msg.url),key=chatKey(url);
    if(url!==st.url||st.ready!==msg.ready)st.generation++;
    st.url=url;st.ready=!!key&&msg.ready===true;
    if(st.bound&&((key&&st.record.key!==key)||(!key&&msg.ready===true)))disarm(st);
    if(st.bound&&st.ready){publish(st,'原对话 · 自动同步中');schedule(st,850)}
    else if(st.ready)publish(st,st.importing?'当前对话尚未导入 · 请确认导入':'未加入项目 · 不读取正文');
    else publish(st,st.importing?'请在左侧选择原对话，或在网页按 Ctrl+K 搜索':'请在 ChatGPT 中选择或新建对话');
  }
  function errorPanel(st,msg){
    if(states.get(st.host)!==st)return;
    if(!st.host.isDestroyed())st.host.send(channel+':update',{token:st.token,error:msg});
    close(st.host);
  }
  /*PLATFORM_CHAT*/
  /*WEB_CHAT*/
  async function open(host,win,a){
    if(!valid(a.project)||!valid(a.token))throw Error();
    const record=a.id?read(a.project,a.id):null;
    const importing=a.mode==='history'&&!record;
    const target=importing?privateLink(a.link):'';
    if(a.link&&!target)throw Error();
    close(host);
    const dest=record?(chatKey(record.link)===record.key?privateLink(record.link):home+'c/'+record.key):(target||home);
    const st={host,win,project:a.project,record,importing,token:a.token,bound:record?.auto===true,generation:0,
      rect:rect(a.rect),tries:0,serial:0,dest,url:'',ready:false};
    states.set(host,st);
    const destroy=()=>close(host),resize=()=>bounds(st);
    win.on('resize',resize);win.once('closed',destroy);host.once('destroyed',destroy);host.once('did-start-loading',destroy);
    st.cleanup=()=>{win.off('resize',resize);win.off('closed',destroy);host.off('destroyed',destroy);host.off('did-start-loading',destroy)};
    st.deadline=setTimeout(()=>errorPanel(st,'等待 Chrome 窗口超时，请检查扩展是否已启用。'),17000);
    if(process.platform==='linux'&&process.env.TP_CHROME_DOCK==='1')chromeConnect(st);
    else openView(st);
    return {};
  }
  ipcMain.handle(channel,async(event,a)=>{
    const host=event.sender,frame=event.senderFrame;
    if(!frame||frame!==host.mainFrame||!/^t3code:\/\/app(?:\/|$)/.test(frame.url))return {error:'仅 Agent Weave 主界面可用'};
    const win=BrowserWindow.fromWebContents(host);
    if(!win||win.webContents!==host)return {error:'不是主窗口'};
    try{
      if(a.op==='list')return {rows:list(a.project)};
      if(a.op==='forget'){
        const old=read(a.project,a.id);
        const answer=await dialog.showMessageBox(win,{type:'question',buttons:['移除本地记录','取消'],defaultId:1,cancelId:1,
          message:'从项目中移除「'+old.title+'」？',detail:'此操作会删除本机保存的这份文字。ChatGPT 网页上的对话保留。'});
        if(answer.response!==0||read(a.project,a.id).updated!==old.updated)return {};
        const st=states.get(host);
        if(st?.project===a.project&&st.record?.id===old.id)close(host);
        fs.unlinkSync(file(a.project,a.id));return {removed:true};
      }
      if(a.op==='open'){
        const result=await open(host,win,a);
        const st=states.get(host);
        if(st&&st.token===a.token)st.label=String(a.label||'当前项目').slice(0,80);
        return result;
      }
      const st=states.get(host);
      if(!st||st.token!==a.token)return {error:'请重新打开 Chat'};
      if(a.op==='close'){
        if(st.bound&&st.ready)await Promise.race([syncNow(st),new Promise(resolve=>setTimeout(resolve,900))]);
        if(states.get(host)===st)close(host);
        return {};
      }
      if(a.op==='resize'){st.rect=rect(a.rect);bounds(st)}
      else if(a.op==='refresh')tell(st,'refresh');
      else if(a.op==='sync')return await bind(st);
      return {};
    }catch(err){
      if(a?.op==='open'&&states.get(host)?.token===a.token)close(host);
      return {error:'操作未完成，请检查网络或重新打开 Chat'};
    }
  });
})();
