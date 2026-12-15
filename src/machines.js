/* T3 Machine Sidebar 1 */
function t3MachineMap(labels,configs,connected,primary){
 const map=new Map(),counts=new Map()
 for(const [id,label] of labels){
  const config=configs.get(id),host=config?.hostname?.trim(),os=config?.environment?.platform?.os
  const alias=String(label||'').trim()
  const name=(/^(local|local environment|本地|本机)$/i.test(alias)?host:null)||alias||host||config?.environment?.label||awLanguage.pick('未命名设备','Unnamed device')
  counts.set(name,(counts.get(name)||0)+1)
  map.set(id,{id,name,host,os:({linux:'Linux',darwin:'macOS',win32:'Windows'})[os]||os,online:connected.includes(id),primary:id===primary})
 }
 for(const d of map.values()){
  d.short=d.name
  if(counts.get(d.name)>1){
   const peers=[...map.values()].filter(p=>p.name===d.name)
   let length=4
   while(length<d.id.length&&peers.some(p=>p!==d&&p.id.slice(0,length)===d.id.slice(0,length)))length++
   d.short=d.id.slice(0,length)+' · '+d.name
  }
 }
 return map
}
function t3MachineTitle(d,paths=[]){
 return [[d.short,d.primary?awLanguage.pick('主环境','Primary'):'',d.online?awLanguage.pick('在线','Online'):d.online===false?awLanguage.pick('未连接','Offline'):awLanguage.pick('状态未知','Unknown')].filter(Boolean).join(' · '),
  [d.host!==d.name?d.host:'',d.os].filter(Boolean).join(' · '),...paths].filter(Boolean).join('\n')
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
   archived:members.every(p=>!!p.archived),pinned:members.some(p=>!!p.pinned)}]
 })
 const projectGroupByScopeKey=new Map(projectGroups.map(g=>[g.projectKey,g]))
 return {...data,projects:data.projects.filter(match),projectGroups,projectGroupByScopeKey,
  projectScopeItems:data.projectScopeItems.filter((x,i)=>i<2||projectGroupByScopeKey.has(x.value))}
}
function useT3MachineFilter(all){
 const [requested,choose]=Q.useState(null),primary=Zu(),connected=Lu()
 const id=all.environmentLabelById.has(requested)?requested:null
 Q.useEffect(()=>{if(requested&&!id)choose(null)},[requested,id])
 const machines=Q.useMemo(()=>t3MachineMap(all.environmentLabelById,all.serverConfigs,connected,primary),
  [all.environmentLabelById,all.serverConfigs,connected,primary])
 const view=Q.useMemo(()=>t3MachineScope(all,id,primary),[all,id,primary])
 const searchIds=Q.useMemo(()=>id?connected.filter(v=>v===id):connected,[id,connected])
 const multi=Q.useMemo(()=>new Set(view.projectGroups.filter(g=>new Set(g.memberProjectRefs.map(p=>p.environmentId)).size>1)
  .flatMap(g=>g.memberProjectRefs.map(p=>p.environmentId+':'+p.projectId))),[view.projectGroups])
 return {view,id,machines,choose,searchIds,multi}
}
function T3MachineStrip({filter,clear}){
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
 const button=(key,name,title,d)=>h('button',{type:'button',key:key||'*',title,
   'aria-label':name+(d?(d.online?awLanguage.pick('，在线',', online'):awLanguage.pick('，未连接',', offline')):''),'aria-pressed':id===key,
   onClick:()=>{if(id!==key){clear();choose(key)}}},
   d?h('i',{className:d.online?'up':'down','aria-hidden':true}):null,h('span',null,name))
 return h('div',{className:'t3-machines',ref:scroll,role:'group','aria-label':awLanguage.pick('按机器筛选项目','Filter projects by device'),
  onWheel:e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&e.currentTarget.scrollWidth>e.currentTarget.clientWidth)e.currentTarget.scrollLeft+=e.deltaY}},
  button(null,awLanguage.pick('全部','All'),awLanguage.pick('所有已添加的环境','All environments')),...[...machines.values()].map(d=>button(d.id,d.short,t3MachineTitle(d),d)))
}
function T3MachineTag({machines,ids,paths=[],mode='folder'}){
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
 const machines=Q.useMemo(()=>t3MachineMap(new Map(identities.map(e=>[e.environmentId,e.label])),configs,connected,primary),
  [identities,configs,connected,primary])
 return Q.createElement(T3MachineTag,{machines,ids:[id],mode})
}
window.T3CurrentMachine=T3CurrentMachine
