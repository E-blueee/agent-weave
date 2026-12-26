// Desktop-only tools, included inside the shared monitor closure by bundle.research_ui().
let lastTid=null,timeline=new Map(),state=new Map(),contexts=new Map()
function getctx(t){return contexts.get(t.tid)?.current}
function current(t){return state.get(t.tid)||t}
async function toc(t){
 const {body,actions,id}=draw('对话目录'),q=field('搜索你的提问','search'),list=box(''),info=hint('读取本地记录…')
 body.append(box('sticky',q,info),list)
 let initial
 try{initial=(await call('toc',{},t)).rows}
 catch(e){
  if(id===cycle)body.replaceChildren(hint(e.message==='仅支持本机项目'?'远程对话请使用 Agent Weave 自带的对话查找。':e.message))
  return
 }
 let rows=initial,searchTimer,generation=0
 if(cycle!==id)return
 let reverse=false,jumpId=0
 async function jump(r){
  const job=++jumpId
  const match=()=>Array.from(document.querySelectorAll('[data-message-id]')).find(n=>n.dataset.messageId===r.id)
  let loaded=false,scrolled=false
  for(let i=0;i<55&&cycle===id&&job===jumpId;i++){
   const row=match()
   if(row){row.scrollIntoView({block:'center'});if(innerWidth<1040)close();row.dataset.rxFlash='';setTimeout(()=>row.removeAttribute('data-rx-flash'),2000);mark(r.id);return}
   const target=timeline.get(t.key)
   if(target&&!scrolled){const res=target(r,!loaded);loaded=loaded||res==='loading';scrolled=res===true}
   await new Promise(r=>setTimeout(r,150))
  }
  if(cycle===id&&job===jumpId)toast('历史尚未载入，稍后再点一次')
 }
 function mark(mid){
  const next=list.querySelector('[data-mid="'+CSS.escape(mid)+'"]')
  if(next&&!next.classList.contains('selected')){
   list.querySelector('.selected')?.classList.remove('selected');next.classList.add('selected')
  }
 }
 function render(){
  list.replaceChildren();let group,date,count=0
  for(const r of reverse?[...rows].reverse():rows){

   const day=new Date(r.date).toLocaleDateString('zh-CN')
   if(day!==date){group=details(day);group.open=true;date=day;list.append(group)}
   const label=btn(r.text,()=>jump(r));label.title=new Date(r.date).toLocaleString()+' · '+r.text
   const fork=r.run&&t.fork?btn('分支',async e=>{
    if(e.target.textContent==='确认？'){e.target.disabled=true;await current(t).fork({sourceThreadId:t.tid,runId:r.run});close()}
    else{e.target.textContent='确认？';setTimeout(()=>e.target.textContent='分支',3200)}
   },'ok'):null
   if(fork)fork.title='从该轮回复后继续，原对话保留'
   const item=box('row',label,r.inherited?hint('继承'):fork);item.dataset.mid=r.id;group.append(item);count++
  }
  info.textContent=count+' 条提问 · 已完成的原生轮次支持分支'
  track()
 }
 function track(){
  let n=Array.from(document.querySelectorAll('[data-message-id]')).find(n=>n.dataset.messageRole==='user'&&n.getBoundingClientRect().bottom>70&&n.getBoundingClientRect().top<innerHeight)
  if(n)mark(n.dataset.messageId)
 }
 q.maxLength=512
 q.oninput=()=>{
  clearTimeout(searchTimer)
  const rev=++generation,query=q.value.trim()
  if(!query){rows=initial;render();return}
  info.textContent='搜索完整提问…'
  searchTimer=setTimeout(async()=>{
   if(id!==cycle)return
   try{
    const data=await call('toc',{query},t)
    if(id!==cycle||generation!==rev)return
    rows=data.rows;render()
   }catch(e){if(id===cycle&&rev===generation)info.textContent=e.message}
  },180)
 }
 q.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing&&rows.length===1&&info.textContent!=='搜索完整提问…')jump(rows[0])}
 actions.append(btn('倒序',e=>{reverse=!reverse;e.target.textContent=reverse?'正序':'倒序';render()}))
 render();list.querySelector('.selected')?.scrollIntoView({block:'center'});q.focus({preventScroll:true});timer=setInterval(track,800)
}
async function stats(t){
 const {body,id}=draw('上下文'),now=box('card')
 body.append(now)
 let data,mode
 try{
  data=await call('stats',{},t)
  if(cycle!==id)return
  mode=await window.localCtxV1?.call({env:t.env,tid:t.tid,op:'read'})
 }catch(e){
  if(cycle!==id)return
  body.append(hint(e.message==='仅支持本机项目'?'远程对话仅显示原生上下文信息。':e.message))
 }
 if(cycle!==id)return
 const m=data?.memory
 if(data)body.append(box('card',strong(({native:'原生优先',team:'协作',review:'独立复核'})[mode?.mode]||'当前模式未上报'),hint('本对话 · 已压缩 '+data.compacts+' 次 · 已交接 '+data.handoffs+' 次'),hint(m?(data.current?'本轮':'最近一次有记录')+' · 共享记忆 '+words(m[2])+' 条 · 约 '+words(m[0])+' tokens':'没有可用的记忆用量记录')))
 if(data?.changes?.length)body.append(details('最近交接 · '+(data.changes[0][0]||'—')+' → '+(data.changes[0][1]||'—'),...data.changes.map(([a,b,ts])=>hint(new Date(ts).toLocaleString()+' · '+(a||'—')+' → '+(b||'—')))))
 const compact=btn('手动压缩',e=>{
  const s=current(t)
  if(s.busy||!s.compactable)return
  if(e.target.textContent==='确认压缩？'){s.compact();close()}else{e.target.textContent='确认压缩？';setTimeout(()=>e.target.textContent='手动压缩',3500)}
 })
 function update(){
  const s=current(t),c=s.ctx
  now.replaceChildren(bar(strong('当前模型 · '+(s.model||'—')),sp(),el('span','metric',percent(c))),meter(c?.usedPercentage),hint(words(c?.usedTokens)+' / '+words(c?.maxTokens)+' tokens · 剩余 '+words(c?.remainingTokens)))
  if(c?.usedPercentage>=80)now.append(error('上下文即将用满，建议交接或压缩'))
  if(c?.maxTokens==null)now.append(hint('提供方未返回完整窗口数据'))
  compact.disabled=s.busy||!s.compactable;compact.title=s.busy?'运行中不可压缩':!s.compactable?'此模型未提供压缩命令':'调用原生 /compact'
 }
 update();timer=setInterval(update,1100)
 if(!data){body.append(bar(compact),hint('手动压缩可能消耗额度。'));return}
 body.append(bar(compact,btn('生成交接摘录',async e=>{
  const v=await call('brief',{},t);e.target.disabled=true
  const txt=el('textarea');txt.rows=12;txt.value=v.text
  body.append(txt,bar(btn('复制',async()=>{await navigator.clipboard.writeText(txt.value);toast('已复制')}),btn('插入草稿',()=>{const ctx=getctx(t);if(!ctx?.canEdit)throw Error('当前输入框不可用');ctx.insert(txt.value);close()},'primary')))
 },'primary')),hint('手动压缩可能消耗额度。交接摘录在本地提取最近 8 条消息，支持修改后复制。'))
}
function models(t){
 const out=[]
 for(const p of t.providers||[]){
  if(!p.enabled||p.installed===false)continue
  for(const m of p.models||[]){
   const obj={instanceId:p.instanceId,model:m.slug}
   out.push({label:p.displayName+' · '+m.name,value:obj})
   if(t.selection?.instanceId===p.instanceId&&t.selection?.model===m.slug&&t.selection.options?.length)out.unshift({label:'当前配置 · '+p.displayName+' · '+m.name,value:{...obj,options:t.selection.options}})
  }
 }
 return out
}
function review(t,batch){
 const {body,id}=draw('独立评审',true),all=models(t),q=el('textarea'),opts=box(''),cost=hint(''),history=field('','checkbox'),out=box(''),refs=field('','checkbox')
 const pick=()=>{const n=el('select');n.className='flex';n.add(new Option('选择提供方和模型',''));all.forEach((m,i)=>n.add(new Option(m.label,String(i))));return n}
 const selected=()=>Array.from(opts.querySelectorAll('select')).filter(n=>n.value!=='').map(n=>all[n.value].value)
 let selectedBatch=batch,loading=false,prev='',sending=false
 const submit=btn('开始独立评审',async()=>{
  if(sending)return;sending=true;submit.disabled=true
  try{
   const text=q.value.trim()+(refs.checked?'\n\n'+snips.join('\n\n'):'')
   const res=await call('review',{models:selected(),text,history:history.checked},t);selectedBatch=res.batch;prev='';await refresh()
  }finally{sending=false;update()}
 },'primary')
 function update(){
  const models=selected(),n=models.length,duplicate=new Set(models.map(m=>JSON.stringify(m))).size!==n
  cost.className=duplicate?'warn':'hint'
  cost.textContent=duplicate?'模型配置重复，请更换':n+' 次评审 · 可选汇总另 1 次'
  submit.disabled=sending||duplicate||n<2||!q.value.trim()
 }
 function more(){
  if(opts.childElementCount>=6)return
  const sel=pick(),row=bar(sel,btn('移除',()=>{row.remove();update()}));sel.onchange=update;opts.append(row)
 }
 q.rows=4;q.placeholder='输入同一个评审问题或材料…'
 q.value=getctx(t)?.text()||''
 const snips=(refBag.get(t.tid)||[]).filter(v=>q.value.includes(v.text)).map(v=>v.text)
 for(const s of snips)q.value=q.value.replace(s,'')
 refs.checked=true;q.oninput=update;more();more();update()
 body.append(strong('评审材料'),q,hint('从当前草稿复制，可独立编辑。文件引用包含路径和已选文字，不上传整份文件。'),bar(add(el('label'),history,'附最近 12 条对话摘录'),snips.length?add(el('label'),refs,'附 '+snips.length+' 个引用'):null),opts,bar(btn('＋ 增加模型',more),sp(),cost,submit),hint('各模型在独立会话中接收相同材料。先查看结果，再自行选择汇总模型。'),out)
 if(!all.length)opts.prepend(error('未找到当前项目可选模型'))
 async function refresh(){
  if(loading||cycle!==id)return;loading=true
  try{
   const data=await call('results',{batch:selectedBatch},t)
   if(id!==cycle||!data.rows.length||prev===JSON.stringify(data))return
   selectedBatch=data.batch;prev=JSON.stringify(data);out.replaceChildren()
   const b=el('select')
   for(const [k,v] of data.batches)b.add(new Option(v,k))
   b.value=selectedBatch;b.onchange=()=>{selectedBatch=b.value;prev='';refresh()}
   out.append(bar(strong('结果对照'),b))
   const grid=box('grid');grid.style.gridTemplateColumns='repeat(auto-fit,minmax(min(260px,100%),1fr))'
   out.append(grid)
   for(const r of data.rows){
    const n=box('card',strong(r.summary?'汇总 · '+r.label:r.label),bar(hint(({completed:'已完成',running:'运行中',pending:'等待中',waiting:'等待确认',failed:'失败',interrupted:'已中断',cancelled:'已取消'})[r.status]||r.status),btn('打开 ↗',()=>goto(r.id),'ok')),el('pre','',r.text))
    if(r.summary)out.append(n);else grid.append(n)
   }
   if(data.rows.length>=2&&data.rows.every(r=>!r.summary&&r.status==='completed'&&r.text)){
    const s=pick()
    out.append(bar(s,btn('汇总 · 1 次',async()=>{
     if(!s.value)throw Error('请选择汇总模型')
     await call('summary',{batch:selectedBatch,models:[all[s.value].value]},t);prev='';refresh()
    },'primary')))
   }
  }catch(e){
   if(id===cycle){
    if(e.message==='仅支持本机项目'){
     clearInterval(timer)
     body.replaceChildren(hint('独立评审只支持本机项目，请在项目所在电脑上打开。'))
    }else out.replaceChildren(error(e.message))
   }
  }finally{loading=false}
 }
 refresh();timer=setInterval(refresh,4500)
}


const formSelector='[data-chat-composer-form="true"],[data-chat-composer-main-surface="true"]'
function renderChips(t){
 const ctx=getctx(t),n=Array.from(document.querySelectorAll('[data-rx-tid]')).find(v=>v.dataset.rxTid===t.tid)
 const root=n?.closest('[data-chat-composer-form="true"]')||n?.closest(formSelector)
 if(!root||!ctx)return
 let chip=root.querySelector('[data-rx-chips]')
 const bag=refBag.get(t.tid)||[],filtered=bag.filter(x=>ctx.text().includes(x.text))
 if(filtered.length!==bag.length)refBag.set(t.tid,filtered)
 const sig=filtered.map(v=>v.id).join()
 if(chip?.dataset.rxChips===sig)return
 chip?.remove();if(!filtered.length)return
 chip=box('');chip.dataset.rxChips=sig;chip.style.cssText='display:flex;flex-wrap:wrap;gap:5px;padding:4px 10px;max-height:74px;overflow:auto'
 for(const v of filtered){
  const b=btn('↗ '+v.label+'   ×',()=>{const c=getctx(t);if(c?.canEdit)c.remove(v.text);setTimeout(()=>renderChips(t),100)},'rxBtn active')
  b.title='移除引用 · '+v.label;b.style.background='var(--tint)';chip.append(b)
 }
 root.prepend(chip)
}
function cite(v){
 const t=active,ctx=t&&getctx(t)
 if(!ctx?.canEdit||t.tid!==v.tid)throw Error('对话已切换或输入框暂不可用')
 if(!v.path||v.path.length>4096)return
 const label=v.path.split('/').pop().slice(-32)+(v.loc||'')
 const text='【引用 '+v.path+(v.loc||'')+'】'+(v.text?'\n'+v.text.split('\n').map(x=>'> '+x).join('\n'):'')
 if(ctx.text().includes(text))return
 const bag=refBag.get(t.tid)||[]
 bag.push({label,text,id:crypto.randomUUID()});refBag.set(t.tid,bag)
 ctx.insert(text);setTimeout(()=>renderChips(t),180)
}
function selection(e){
 const panel=e.composedPath().find(n=>n?.dataset?.rxFile)
 if(!panel||!active||panel.closest('.tdr-active')||panel.dataset.rxThread&&panel.dataset.rxThread!==active.tid||panel.querySelector('.tdr-active')||e.target.closest('input,textarea,button'))return
 const sel=e.composedPath()[0]?.getRootNode?.()?.getSelection?.()||getSelection()
 const text=sel.toString().trim()
 if(!text||sel.isCollapsed||!sel.rangeCount||text.length>24000)return
 const r=sel.getRangeAt(0),start=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement,end=r.endContainer.nodeType===1?r.endContainer:r.endContainer.parentElement
 const page=start?.closest('[data-t3-page]')?.dataset.t3Page||e.target.closest('[data-t3-page]')?.dataset.t3Page
 const a=start?.closest('[data-line]')?.dataset.line,b=end?.closest('[data-line]')?.dataset.line
 let loc=page?' · 第 '+page+(/pptx$/i.test(panel.dataset.rxFile)?' 张':' 页'):a?' · L'+a+(b&&a!==b?'–'+b:''):''
 const src=panel.__rxSource
 if(!loc&&typeof src==='string'){
  const ix=src.indexOf(text)
  if(ix>=0&&ix===src.lastIndexOf(text)){const first=src.slice(0,ix).split('\n').length;loc=' · L'+first+(text.includes('\n')?'–'+(first+text.split('\n').length-1):'')}
 }
 return {path:panel.dataset.rxFile,tid:active.tid,loc,text}
}
document.addEventListener('pointerdown',e=>{if(!quote?.contains(e.target))quote?.remove()},true)
document.addEventListener('mouseup',e=>{
 if(e.button!==0)return
 const v=selection(e);if(!v)return
 quote?.remove();quote=box('rx float',btn('引用'+v.loc,()=>{cite(v);quote.remove();getSelection().removeAllRanges()},'primary'))
 Object.assign(quote.style,{left:Math.max(5,Math.min(innerWidth-175,e.clientX-35))+'px',top:Math.max(6,e.clientY-53)+'px'})
 document.body.append(quote)
},true)
let drag=null,dropSite=null
function clear(){drag=null;dropSite?.removeAttribute('data-rx-target');dropSite=null}
window.addEventListener('dragstart',e=>{
 clear();if(!active||e.target.closest?.('.rxOrderRow'))return
 // Let T3's native mention handler own file trees, multi-selection and folders.
 if(e.composedPath().some(n=>n?.dataset?.itemPath!=null))return
 drag=selection(e)
 if(drag&&e.dataTransfer)e.dataTransfer.effectAllowed='copyMove'
},true)
for(const name of ['dragover','drop'])window.addEventListener(name,e=>{
 if(!drag)return
 if(e.dataTransfer?.types?.includes('application/x-t3code-composer-mention')){clear();return}
 const form=e.target.closest?.(formSelector)
 if(!form||form.querySelector('[data-rx-tid]')?.dataset.rxTid!==drag.tid){dropSite?.removeAttribute('data-rx-target');return}
 e.preventDefault();e.stopImmediatePropagation();e.dataTransfer.dropEffect='copy';dropSite=form;form.dataset.rxTarget=''
 if(name==='drop'){try{cite(drag)}catch(ex){toast(ex.message)}clear()}
},true)
window.addEventListener('dragend',clear,true)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!e.target.closest?.('.rxTrend:has(.rxZoomReset,.rxDragging)')&&!document.querySelector('dialog[open]')){e.stopPropagation();close()}},true)
const side=btn('实验监控',monitor,'rxSide')
side.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M3 12h4l3-5 4 10 3-5h4"/></svg>实验监控'
function mount(){
 const footer=document.querySelector('[data-sidebar="footer"]')
 if(footer&&!side.isConnected)footer.prepend(side)
 if(active&&refBag.get(active.tid)?.length)renderChips(active)
}
api.listen?.(goto)
window.rxApp={
 monitor,toc,stats,review,cite,close,
 bind(t){if(!t.tid)return
  if(lastTid&&lastTid!==t.tid&&panel&&!panel.dataset.monitor)close();lastTid=t.tid
  active=t;state.set(t.tid,t)
  for(const n of document.querySelectorAll('[data-rx-ctx]')){if(n.textContent!==percent(t.ctx))n.textContent=percent(t.ctx);n.parentElement.classList.toggle('warn',t.ctx?.usedPercentage>=80)}
  return ()=>{if(state.get(t.tid)===t)state.delete(t.tid);if(active===t)active=null}
 },
 editor(tid,c){
  contexts.set(tid,c)
  const node=[...document.querySelectorAll('[data-rx-tid]')].find(n=>n.dataset.rxTid===tid)
  const form=node?.closest('[data-chat-composer-form]')
  const head=[...document.querySelectorAll('[data-rx-head]')].find(n=>n.dataset.rxHead===tid)
  const layout=()=>{if(!head||!form)return
   const narrow=form.clientWidth<510
   node.classList.toggle('rxHidden',narrow);head.classList.toggle('rxMore',narrow)
  }
  const ro=new ResizeObserver(layout)
  if(form){ro.observe(form);layout()}
  return ()=>{ro.disconnect();if(contexts.get(tid)===c)contexts.delete(tid)}
 },
 register(key,cb){timeline.set(key,cb);return ()=>{if(timeline.get(key)===cb)timeline.delete(key)}},
 invoke(tid,k){const t=state.get(tid);if(!t){toast('请打开已保存的本地对话');return}Promise.resolve(({toc,stats,review})[k](t)).catch(e=>toast(e.message))}
}
mount();setInterval(mount,1500)
