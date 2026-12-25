// t3-project-chat-v1 • project-local shortcuts, outside the provider timeline.
function T3ProjectChats({group}){
  const h=Q.createElement;
  const [all,update]=Q.useState([]);
  const [active,select]=Q.useState('');
  const ids=JSON.stringify(group.memberProjects.filter(p=>p.environmentId===window.projectChatV1.environment).map(p=>p.id));
  Q.useEffect(()=>{
    let alive=true,seq=0;
    function load(){
      const n=++seq;
      Promise.all(JSON.parse(ids).map(async project=>{
        const {rows}=await window.projectChatV1.request({op:'list',project});
        return (rows||[]).map(r=>({...r,project}));
      })).then(data=>{if(alive&&n===seq)update(data.flat().sort((a,b)=>b.updated-a.updated))}).catch(()=>{});
    }
    const onActive=()=>select(t3ChatPane.active());
    load();onActive();
    window.addEventListener('project-chats-updated',load);
    window.addEventListener('project-chat-active',onActive);
    return ()=>{alive=false;window.removeEventListener('project-chats-updated',load);window.removeEventListener('project-chat-active',onActive)};
  },[ids]);
  const items=[];
  for(const p of group.memberProjects){
    if(p.isScratch||!p.id||p.environmentId!==window.projectChatV1.environment)continue;
    const label=group.memberProjects.length===1?group.displayName:(p.name||p.workspaceRoot||p.id);
    const badge=()=>h('span',{className:'pc-badge'},'Chat');
    for(const row of all.filter(x=>x.project===p.id)){
      items.push(h('li',{className:'pc-line',key:row.id},
        h('button',{type:'button',className:'pc-row','aria-pressed':active===row.id,
          title:row.title+' · 已同步 '+row.count+' 条文字 · '+new Date(row.updated).toLocaleString(),
          onClick:e=>t3ChatPane.open(p.id,label,row,e.currentTarget)},
          badge(),h('span',{className:'pc-name'},row.title)),
        h('button',{className:'pc-forget',type:'button',title:'移除本地记录，保留网页原对话','aria-label':'移除本地记录',
          onClick:async()=>{t3ChatPane.close();const v=await window.projectChatV1.request({op:'forget',project:p.id,id:row.id});if(v.removed)window.dispatchEvent(new Event('project-chats-updated'))}},'×')));
    }
  }
  return h(Q.Fragment,null,...items)
}
const t3ChatPane=(()=>{
  const api=window.projectChatV1;
  if(!api?.environment)return null;
  const el=(tag,name,text)=>{const x=document.createElement(tag);x.className=name;if(text)x.textContent=text;return x};
  const style=el('style','');
  style.textContent=`
    .pc-line{list-style:none;margin:1px 0 1px 22px;display:flex;align-items:center;gap:2px;min-width:0}
    .pc-row,.pc-forget,.pc-top button{font:inherit;cursor:pointer;border:0;color:inherit;background:transparent;border-radius:8px}
    .pc-row{display:flex;align-items:center;gap:7px;height:32px;flex:1;min-width:0;font-size:13px;text-align:left;padding:0 9px}
    .pc-choose{box-sizing:border-box;margin:auto;width:min(428px,94vw);max-height:90vh;overflow:auto;color:var(--foreground,CanvasText);background:var(--background,Canvas);box-shadow:0 18px 60px #0003;border:1px solid color-mix(in srgb,currentColor 13%,transparent);border-radius:16px;padding:17px;font:13px/1.45 system-ui;-webkit-app-region:no-drag}
    .pc-choose::backdrop{background:#080e1845}
    .pc-choose button{font:inherit;color:inherit;cursor:pointer;border:0;background:transparent}
    .pc-choose :focus-visible{outline:2px solid #159776;outline-offset:-2px}
    .pc-heading,.pc-choice,.pc-link{display:flex;align-items:center;gap:12px}
    .pc-heading{justify-content:space-between;padding-left:6px;font-size:16px}
    .pc-dismiss{width:28px;border-radius:8px}
    .pc-target{display:block;margin:0 0 13px 6px;opacity:.72;max-width:97%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pc-choice{width:100%;text-align:left;border-radius:10px;padding:12px 9px}
    .pc-choice:hover,.pc-dismiss:hover{background:color-mix(in srgb,currentColor 7%,transparent)}
    .pc-type{display:grid;place-items:center;flex:none;width:40px;height:32px;border-radius:9px;color:#076b52;background:#d9f5eb;font:600 12px system-ui}
    .pc-choice[data-chat-choice=agent] .pc-type{background:#e5eaff;color:#39458c;font:600 14px monospace}
    .pc-words{display:grid;gap:2px;flex:1}
    .pc-words>span,.pc-hint,.pc-next{font-size:12px;opacity:.73}
    .pc-next{font-size:18px}
    .pc-alt{margin:10px 6px 8px;padding:13px 0 0;border-top:1px solid color-mix(in srgb,currentColor 12%,transparent)}
    .pc-link{margin:0 6px;gap:7px}
    .pc-link input{flex:1;min-width:0;background:transparent;border:1px solid color-mix(in srgb,currentColor 23%,transparent);padding:8px 10px;border-radius:8px}
    .pc-link button{background:#087b63;color:white;border-radius:8px;padding:8px 16px}
    .pc-hint{margin:7px 6px 0}.pc-warn{color:#d45145;opacity:1}
    .pc-row:hover,.pc-forget:hover,.pc-top button:hover{background:color-mix(in srgb,currentColor 9%,transparent)}
    .pc-row[aria-pressed=true]{background:color-mix(in srgb,#12a486 17%,transparent)}
    .pc-name,.pc-label,.pc-note{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pc-name{flex:1}
    .pc-badge{display:inline-flex;flex:none;font:600 10px/17px system-ui;color:#086753;background:#d8f3e9;border-radius:5px;padding:0 5px}
    .dark .pc-badge{background:#183f39;color:#8ce5cb}
    .pc-forget{width:20px;height:24px;opacity:0}
    .pc-line:hover .pc-forget,.pc-forget:focus-visible{opacity:1}
    .pc-panel{position:fixed;z-index:90;right:0;bottom:0;display:flex;flex-direction:column;color:var(--foreground);background:var(--background,Canvas);font:13px system-ui}
    .pc-top{display:flex;align-items:center;gap:7px;padding:7px 10px;flex-wrap:wrap;border-block:1px solid color-mix(in srgb,currentColor 13%,transparent);-webkit-app-region:no-drag}
    .pc-top button{padding:6px 9px;white-space:nowrap}
    .pc-top .pc-sync{color:white;background:#087b63}
    .pc-top .pc-sync:hover{background:#05654f}
    .pc-label{max-width:28%;font-weight:600}
    .pc-note{flex:1;opacity:.8;font-size:12px}
    .pc-area{flex:1;display:grid;place-items:center;min-height:0}
    @media(max-width:850px){.pc-note{order:10;flex-basis:100%;padding:0 6px}.pc-label{flex:1;max-width:none}}
  `;
  document.head.append(style);
  let current=null;
  const active=()=>current?.id||current?.project||'';
  const changed=()=>window.dispatchEvent(new Event('project-chat-active'));
  const call=(c,op,args={})=>api.request({op,token:c.token,...args}).catch(()=>({error:'无法连接 Agent Weave 桌面'}));
  function close(){
    const c=current;if(!c)return;
    current=null;c.clean();c.panel.remove();call(c,'close');changed();
    if(c.from?.isConnected)c.from.focus({preventScroll:true});
  }
  const members=g=>g.memberProjects.filter(p=>p.id&&!p.isScratch&&p.environmentId===window.projectChatV1.environment);
  const eligible=g=>!g.isScratch&&!g.archived&&members(g).length>0;
  let chooser=null;
  function choose(group,origin,newAgent,importOnly=false){
    if(!eligible(group)){newAgent?.();return}
    close();
    chooser?.close();
    const choices=members(group);
    const from=origin||Array.from(document.querySelectorAll('button[data-memory-projects]')).find(x=>{
      try{return JSON.parse(x.dataset.memoryProjects).includes(choices[0].id)}catch{return false}
    })||document.body;
    const dlg=chooser=el('dialog','pc-choose');
    const top=el('div','pc-heading'),head=el('strong','',importOnly?'导入已有 Chat':'新建对话');
    dlg.setAttribute('aria-label',head.textContent);
    const cross=el('button','pc-dismiss','×');cross.type='button';cross.title='关闭';
    cross.onclick=()=>dlg.close();
    top.append(head,cross);dlg.append(top);
    const projectName=p=>group.memberProjects.length===1?group.displayName:(p.name||p.workspaceRoot||p.id);
    const select=el('select','pc-target');select.setAttribute('aria-label','目标项目');
    for(const p of choices){
      const opt=el('option','',projectName(p));opt.value=p.id;select.append(opt);
    }
    dlg.append(choices.length>1?select:el('p','pc-target',projectName(choices[0])));
    const start=(mode,link='')=>{
      const p=choices.find(p=>p.id===select.value)||choices[0];
      dlg.close();
      const folder=from.matches('button[data-memory-projects]')?from:
        from.closest('[data-testid="sidebar-project-folder"]')?.querySelector('button[data-memory-projects]');
      if(folder?.getAttribute('aria-expanded')==='false')folder.click();
      open(p.id,projectName(p),null,from,mode,link);
    };
    function option(action,title,desc,callback){
      const b=el('button','pc-choice');b.type='button';b.dataset.chatChoice=action;
      const icon=el('span','pc-type',action==='agent'?'>_':'Chat');
      const words=el('span','pc-words');
      words.append(el('strong','',title),el('span','',desc));
      b.append(icon,words,el('span','pc-next','›'));b.onclick=callback;dlg.append(b);
    }
    if(!importOnly)option('agent','新建智能体对话','使用原来的模型选择和项目工作区',()=>{dlg.close();newAgent()});
    option('history',importOnly?'从 ChatGPT 历史中选择':'导入已有 Chat','登录同一账号，在历史中选中讨论，再确认导入',()=>start('history'));
    if(!importOnly)option('new','新建 Chat','打开空白的 ChatGPT 网页对话',()=>start('new'));
    const form=el('form','pc-link'),field=el('input',''),go=el('button','','打开');
    field.type='url';field.required=true;field.autocomplete='off';field.spellcheck=false;
    field.placeholder='https://chatgpt.com/c/…';field.setAttribute('aria-label','私有对话网址');
    const tip=el('p','pc-hint','使用原对话地址，无需创建公开分享链接。');
    tip.setAttribute('aria-live','polite');
    form.append(field,go);
    form.onsubmit=e=>{
      e.preventDefault();
      try{
        const u=new URL(field.value.trim());
        if(u.origin!=='https://chatgpt.com'||u.username||u.password||
          !/^\/(?:g\/[\w-]+\/)?c\/[\w-]{8,100}\/?$/.test(u.pathname))throw Error();
        start('history',u.origin+u.pathname);
      }catch{
        tip.textContent='请粘贴 chatgpt.com 上原对话的 /c/ 地址，不支持 /share/ 分享链接。';
        tip.classList.add('pc-warn');field.focus()
      }
    };
    dlg.append(el('p','pc-alt','或粘贴原对话网址'),form,tip);
    dlg.addEventListener('close',()=>{dlg.remove();if(chooser===dlg)chooser=null},{once:true});
    dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}};
    document.body.append(dlg);dlg.showModal();
  }
  function open(project,label,row,from,mode='saved',link=''){
    close();
    const panel=el('section','pc-panel'),bar=el('header','pc-top'),area=el('div','pc-area','正在打开 ChatGPT…');
    const note=el('span','pc-note','未加入项目 · 不读取正文');
    const c=current={project,id:row?.id,token:crypto.randomUUID(),from,panel,note};
    panel.setAttribute('aria-label','ChatGPT 网页聊天');
    const status=s=>{note.textContent=s;note.title=s};
    const btn=(s,tip,click,k='')=>{
      const b=el('button',k,s);b.type='button';b.title=tip;b.onclick=click;bar.append(b);return b;
    };
    btn('‹ 返回','返回 Agent Weave 对话',close);
    const title=el('span','pc-label',label);title.title=label;
    bar.append(el('span','pc-badge','Chat'),title,note);
    btn('刷新','重新加载同一条 ChatGPT 对话，查看其他设备的新回复',()=>call(c,'refresh'));
    c.importing=mode==='history';
    if(c.importing)status(link?'请核对原对话，再确认导入':'在网页中按 Ctrl+K 搜索原对话');
    c.area=area;
    const sync=c.sync=btn(c.importing?'导入本对话':'加入项目','仅将当前对话加入项目并自动同步文字',async()=>{
      sync.disabled=true;
      try{
        const v=await call(c,'sync');
        if(v.error)status(v.error);
      }finally{sync.disabled=false}
    },'pc-sync');
    panel.append(bar,area);document.body.append(panel);
    const side=from.closest('[data-slot="sidebar-container"]')||document.querySelector('[data-slot="sidebar-container"]');
    const measure=()=>{
      const x=side?.getBoundingClientRect().right||document.querySelector('[data-slot="sidebar-inset"]')?.getBoundingClientRect().left||0;
      panel.style.left=Math.max(0,Math.min(x,window.innerWidth-340))+'px';
      panel.style.top='38px';
      const {left,top,width,height}=area.getBoundingClientRect();return {x:left,y:top,width,height};
    };
    let raf=0;
    const resize=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(current===c)call(c,'resize',{rect:measure()})})};
    const obs=new ResizeObserver(resize);obs.observe(area);if(side)obs.observe(side);
    const outside=e=>{if(!panel.contains(e.target))close()};
    const shortcut=e=>{if(e.key==='Escape'||(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='g')){e.preventDefault();close()}};
    window.addEventListener('resize',resize);window.addEventListener('pointerdown',outside,true);
    window.addEventListener('keydown',shortcut,true);window.addEventListener('popstate',close);
    c.clean=()=>{cancelAnimationFrame(raf);obs.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('pointerdown',outside,true);window.removeEventListener('keydown',shortcut,true);window.removeEventListener('popstate',close)};
    changed();
    call(c,'open',{project,label,id:row?.id,mode,link,rect:measure()}).then(r=>{
      if(c!==current)return;
      if(r.error){area.textContent=r.error;sync.disabled=true;status('请返回后重试')}
      else{area.textContent='';resize()}
    });
  }
  api.listen(v=>{
    const c=current;
    if(v.changed)window.dispatchEvent(new Event('project-chats-updated'));
    if(!c||v.token!==c.token)return;
    if(v.error){
      c.area.textContent=v.error;c.sync.disabled=true;c.note.textContent='连接已停止';return;
    }
    if(v.message==='__close__'){close();return}
    if(typeof v.bound==='boolean'){
      c.id=v.bound?v.id:null;
      c.sync.textContent=v.bound?'立即同步':c.importing?'导入本对话':'加入项目';
      c.sync.title=v.bound?'已自动同步，点击可立即检查':'仅将当前对话加入项目并自动同步文字';
      changed();
    }
    c.note.textContent=c.note.title=v.message;
  });
  return {open,close,active,choose,eligible};
})();
