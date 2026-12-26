/* T3 Machine Sidebar 1 */
// Keep aliases local to this client. Environment IDs remain the routing keys.
const t3DeviceNames=(()=>{
 const prefix='agent-weave.machine-name.v1:'
 const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null
 let version=0
 const listeners=new Set()
 function changed(){version++;for(const listener of listeners)listener()}
 function external(event){if(event.key===null||event.key.startsWith(prefix))changed()}
 function subscribe(fn){
  if(!listeners.size)window.addEventListener('storage',external)
  listeners.add(fn)
  return ()=>{listeners.delete(fn);if(!listeners.size)window.removeEventListener('storage',external)}
 }
 function read(id){
  try{return window.localStorage.getItem(prefix+id)?.trim()||''}catch{return ''}
 }
 function save(id,value){
  const name=value.trim()
  if(name)window.localStorage.setItem(prefix+id,name)
  else window.localStorage.removeItem(prefix+id)
  changed()
 }
 function short(name){
  if(!segmenter)return Array.from(name).slice(0,4).join('')
  let result='',count=0
  for(const {segment} of segmenter.segment(name)){result+=segment;if(++count===4)break}
  return result
 }
 return {read,save,short,useVersion:()=>Q.useSyncExternalStore(subscribe,()=>version)}
})()

function t3EditMachine(event,d){
 event.preventDefault()
 event.stopPropagation()
 if(document.querySelector('dialog.t3-machine-edit'))return
 const t=awLanguage.pick
 function el(tag,text){
  const node=document.createElement(tag)
  if(text)node.textContent=text
  return node
 }
 const dialog=el('dialog'),form=el('form'),title=el('strong',t('修改设备显示名','Rename device'))
 const input=el('input'),hint=el('small'),error=el('small'),actions=el('div')
 const reset=el('button',t('恢复默认','Reset')),cancel=el('button',t('取消','Cancel')),save=el('button',t('保存','Save'))
 dialog.className='t3-machine-edit'
 dialog.setAttribute('aria-label',title.textContent)
 input.setAttribute('aria-label',t('设备显示名','Device display name'))
 input.maxLength=48
 input.autocomplete='off'
 input.placeholder=d.original
 input.value=t3DeviceNames.read(d.id)
 function preview(){
  hint.textContent=t('侧栏显示前四个字符 · ','Sidebar shows the first four characters · ')+t3DeviceNames.short(input.value.trim()||d.original)
 }
 input.oninput=preview
 preview()
 error.setAttribute('role','alert')
 reset.type=cancel.type='button'
 reset.onclick=()=>{input.value='';preview();input.focus()}
 cancel.onclick=()=>dialog.close()
 save.type='submit'
 form.onsubmit=e=>{
  e.preventDefault()
  try{t3DeviceNames.save(d.id,input.value);dialog.close()}
  catch{error.textContent=t('本机未能保存，请检查存储权限','Could not save. Check local storage permissions.')}
 }
 dialog.addEventListener('close',()=>dialog.remove(),{once:true})
 actions.append(reset,cancel,save)
 form.append(title,el('small',d.original+t(' · 仅在本机 Agent Weave 生效',' · Only in Agent Weave on this device')),input,hint,error,actions)
 dialog.append(form)
 document.body.append(dialog)
 dialog.showModal()
 input.select()
}

function t3MachineMap(labels,configs,connected,primary){
 const map=new Map()
 for(const [id,label] of labels){
  const config=configs.get(id),host=config?.hostname?.trim(),os=config?.environment?.platform?.os
  const alias=String(label||'').trim()
  const original=(/^(local|local environment|本地|本机)$/i.test(alias)?host:null)||alias||host||config?.environment?.label||awLanguage.pick('未命名设备','Unnamed device')
  const name=t3DeviceNames.read(id)||original
  map.set(id,{id,name,original,host,os:({linux:'Linux',darwin:'macOS',win32:'Windows'})[os]||os,online:connected.includes(id),primary:id===primary})
 }
 // Shorten display labels only. Filter keys and the accessible name stay intact.
 const taken=new Set()
 const devices=Array.from(map.values()).sort((a,b)=>a.id.localeCompare(b.id))
 for(const d of devices){
  const base=t3DeviceNames.short(d.name)
  let short=base
  for(let n=2;taken.has(short.toLowerCase());n++)short=base+'·'+n
  d.short=short
  taken.add(short.toLowerCase())
 }
 return map
}
function t3MachineTitle(d,paths=[]){
 return [[d.name||d.short,d.primary?awLanguage.pick('主环境','Primary'):'',d.online?awLanguage.pick('在线','Online'):d.online===false?awLanguage.pick('未连接','Offline'):awLanguage.pick('状态未知','Unknown')].filter(Boolean).join(' · '),
  [...new Set([d.original,d.host].filter(x=>x&&x!==d.name)),d.os].filter(Boolean).join(' · '),...paths].filter(Boolean).join('\n')
}
function t3MachineScope(data,id,primary){
 if(!id)return data
 const match=p=>p.environmentId===id
 const projectGroups=data.projectGroups.flatMap(g=>{
  const members=g.memberProjects.filter(match),refs=g.memberProjectRefs.filter(match)
  if(!members.length||!refs.length)return []
  if(members.length===g.memberProjects.length&&refs.length===g.memberProjectRefs.length)return [g]
  const rep=members.find(p=>p.id===g.id&&match(g))||members[0]
  return [{...g,...rep,projectKey:g.projectKey,displayName:g.displayName,
   groupedProjectCount:members.length,memberProjects:members,memberProjectRefs:refs,
   environmentPresence:id===primary?'local-only':'remote-only',
   remoteEnvironmentLabels:id===primary?[]:[data.environmentLabelById.get(id)].filter(Boolean),
   archived:members.every(p=>p.archivedAt!=null),pinned:members.some(p=>!!p.pinned)}]
 })
 const projectGroupByScopeKey=new Map(projectGroups.map(g=>[g.projectKey,g]))
 return {...data,projects:data.projects.filter(match),projectGroups,projectGroupByScopeKey,
  projectScopeItems:data.projectScopeItems.filter((x,i)=>i<2||projectGroupByScopeKey.has(x.value))}
}
function useT3MachineFilter(all){
 const [requested,choose]=Q.useState(null),primary=Zu(),connected=Lu()
 const id=all.environmentLabelById.has(requested)?requested:null
 Q.useEffect(()=>{if(requested&&!id)choose(null)},[requested,id])
 const aliases=t3DeviceNames.useVersion()
 const machines=Q.useMemo(()=>t3MachineMap(all.environmentLabelById,all.serverConfigs,connected,primary),
  [all.environmentLabelById,all.serverConfigs,connected,primary,aliases])
 const view=Q.useMemo(()=>t3MachineScope(all,id,primary),[all,id,primary])
 const searchIds=Q.useMemo(()=>id?connected.filter(v=>v===id):connected,[id,connected])
 const multi=Q.useMemo(()=>new Set(view.projectGroups.filter(g=>new Set(g.memberProjectRefs.map(p=>p.environmentId)).size>1)
  .flatMap(g=>g.memberProjectRefs.map(p=>p.environmentId+':'+p.projectId))),[view.projectGroups])
 return {view,id,machines,choose,searchIds,multi}
}
function T3MachineStrip({filter,clear}){
 awLanguage.useLocale()
 const h=Q.createElement,{machines,id,choose}=filter,scroll=Q.useRef(null)
 Q.useLayoutEffect(()=>{
  const n=scroll.current?.querySelector('[aria-pressed=true]')
  if(n&&scroll.current.scrollWidth>scroll.current.clientWidth){
   const a=n.getBoundingClientRect(),b=scroll.current.getBoundingClientRect()
   if(a.right>b.right)scroll.current.scrollLeft+=a.right-b.right+3
   if(a.left<b.left)scroll.current.scrollLeft+=a.left-b.left-3
  }
 },[id,machines])
 if(!machines.size)return null
 const button=(key,name,title,d)=>h('button',{type:'button',key:key||'*',
   title:d?title+awLanguage.pick('\n右键或 F2 修改显示名','\nRight-click or press F2 to rename'):title,
   onContextMenu:d?e=>t3EditMachine(e,d):undefined,
   onKeyDown:d?e=>{if(e.key==='F2')t3EditMachine(e,d)}:undefined,
   'aria-keyshortcuts':d?'F2':undefined,
   'aria-label':(d?.name||name)+(d?(d.online?awLanguage.pick('，在线',', online'):awLanguage.pick('，未连接',', offline')):''),'aria-pressed':id===key,
   onClick:()=>{if(id!==key){clear();choose(key)}}},
   d?h('i',{className:d.online?'up':'down','aria-hidden':true}):null,h('span',null,name))
 return h('div',{className:'t3-machines',ref:scroll,role:'group','aria-label':awLanguage.pick('按机器筛选项目','Filter projects by device'),
  onWheel:e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&e.currentTarget.scrollWidth>e.currentTarget.clientWidth)e.currentTarget.scrollLeft+=e.deltaY}},
  button(null,awLanguage.pick('全部','All'),awLanguage.pick('所有已添加的环境','All environments')),...[...machines.values()].map(d=>button(d.id,d.short,t3MachineTitle(d),d)))
}
function T3MachineTag({machines,ids,paths=[],mode='folder'}){
 awLanguage.useLocale()
 const ds=[...new Set(ids)].filter(Boolean).map(id=>machines.get(id)||{id,name:awLanguage.pick('未识别设备','Unknown device'),short:awLanguage.pick('其他设备','Other device')})
 if(!ds.length)return null
 const d=ds[0],text=ds.length>1?ds.length+awLanguage.pick(' 台',' devices'):d.short
 const title=ds.map(p=>t3MachineTitle(p,paths.filter(m=>m.environmentId===p.id).map(m=>m.workspaceRoot))).join('\n\n')
 return Q.createElement('span',{className:'t3-mtag mt-'+mode,title,'aria-label':title},
  Q.createElement('i',{className:ds.every(p=>p.online)?'up':ds.some(p=>p.online)?'part':'down','aria-hidden':true}),
  Q.createElement('span',null,(mode==='source'?awLanguage.pick('来自 ','From '):'')+text))
}
function T3CurrentMachine({id,mode}){
 const identities=nc(),configs=Zm(),connected=Lu(),primary=Zu()
 const aliases=t3DeviceNames.useVersion()
 const machines=Q.useMemo(()=>t3MachineMap(new Map(identities.map(e=>[e.environmentId,e.label])),configs,connected,primary),
  [identities,configs,connected,primary,aliases])
 return Q.createElement(T3MachineTag,{machines,ids:[id],mode})
}
window.T3CurrentMachine=T3CurrentMachine
