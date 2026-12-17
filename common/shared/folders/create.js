function mfCollect(rows, paths) {
  const next=rows.slice(), seen=new Set(rows.map(mfKey))
  const warnings=new Set()
  for (const path of paths) {
    if(!mfValid(path)) {
      warnings.add("请选择本机磁盘上的文件夹")
      continue
    }
    if(seen.has(mfKey(path))) {warnings.add("已跳过重复目录");continue}
    if(next.length>=129) {warnings.add("最多可选一个主目录和 128 个附加目录");break}
    next.push(path);seen.add(mfKey(path))
  }
  return {paths:next,warning:[...warnings].join("。")}
}
function mfPlan(paths, projects, env) {
  if(!paths.length)return {}
  const [root,...other]=paths
  if (!paths.every(p=>mfValid(p))) return {error:"请选择本机上的文件夹。"}
  const existing=mfLocal(projects,env).find(p=>mfKey(p.workspaceRoot)===mfKey(root))
  if(existing?.archivedAt || existing?.archived)return {error:"主目录属于已归档项目，请先恢复项目或更换主目录。"}
  const base=existing||{workspaceRoot:root}
  const seen=new Set((base.trackedFolders||[]).map(f=>mfKey(f.path)))
  const fresh=other.filter(p=>!seen.has(mfKey(p)))
  const {rows,warning}=mfAppend(base,mfRows(base),fresh)
  if(warning)return {error:warning+"。请调整主目录或移除冲突项。"}
  if(existing)return {existing,change:mfChange(existing,rows)}
  return {input:{workspaceRoot:root,trackedFolders:rows,createWorkspaceRootIfMissing:false,defaultModelSelection:null}}
}
function mfProjectTitle(plan,api,draft) {
  if(plan.existing) return plan.existing.title || plan.existing.name || api.title(plan.existing.workspaceRoot)
  return draft ?? (plan.input ? api.title(plan.input.workspaceRoot) : "")
}
// All state is local to the palette until the user explicitly confirms.
async function mfSubmit(plan,api,draft) {
  if(plan.error || (!plan.existing&&!plan.input))throw Error("请先选好项目目录。")
  const title=mfProjectTitle(plan,api,draft).trim()
  if(!plan.existing && !title)throw Error("请输入项目名称。")
  const guard=api.guard()
  try {
    const existing=plan.existing, id=existing?existing.id:api.id()
    const result=existing?(plan.change?await api.update(plan.change):null):
      await api.create({environmentId:api.env,input:{...plan.input,projectId:id,title}})
    if(result && result._tag!=="Success")throw Error(api.failure(result)||"保存失败，请检查目录是否可用。")
    try {await api.open(id,existing||result.value,guard)}
    catch {api.openFailed()}
    api.close()
  } finally {guard[Symbol.dispose]()}
}
function PersonalCreateFolders({api,projects,back,label}) {
  const h=Q.createElement
  const [paths,setPaths]=Q.useState([]),[dir,move]=Q.useState("")
  const [draft,setDraft]=Q.useState(null)
  const [busy,wait]=Q.useState(false),[note,tell]=Q.useState(""),[query,search]=Q.useState("")
  const lock=Q.useRef(false)
  const plan=mfPlan(paths,projects,api.env)
  const title=mfProjectTitle(plan,api,draft)
  const needsTitle=!!plan.input && !title.trim()
  const go=path=>{move(path);search("");tell("")}
  const chosen=path=>paths.some(p=>mfKey(p)===mfKey(path))
  const add=items=>{const next=mfCollect(paths,items);setPaths(next.paths);tell(next.warning)}
  const run=async job=>{
    if(lock.current)return
    lock.current=true;wait(true);tell("")
    try{await job()}catch(e){tell(e.message||"操作失败，请重试。")}
    finally {lock.current=false;wait(false)}
  }
  const btn=(name,fn,disabled=false,cls="",attrs={})=>h("button",
    {type:"button",className:cls,onClick:fn,disabled:busy||disabled,...attrs},name)
  const pick=()=>run(async()=>add(await window.personalPickProjectFolders(mfPaths.picker(dir))))
  const action=plan.existing?(plan.change?"确认添加到已有项目":"打开已有项目"):"确认创建项目"
  const broad=paths.some(mfPaths.isRoot)
  return h("section",{className:"mf-new","aria-label":"新建本机项目"},
    h("header",null,btn("‹ 返回",back),h("strong",null,"新建项目"),h("small",null,label||"此设备")),
    h("label",{className:"mf-nav mf-title"},plan.existing?"已有项目":"项目名称",
      h("input",{type:"text",value:title,disabled:busy,readOnly:!!plan.existing,autoComplete:"off",
        placeholder:"输入项目名称，默认使用主目录名","aria-label":plan.existing?"已有项目":"项目名称",
        onChange:e=>{setDraft(e.target.value);tell("")}}),
      !plan.existing && draft!==null && paths.length>0 && btn("用目录名",()=>setDraft(null))),
    h("div",{className:"mf-nav"},
      btn("此电脑",()=>go(""),!dir),btn("上一级",()=>go(mfPaths.parent(dir)),!dir),
      h("code",{title:dir},dir||"选择磁盘或文件夹"),btn("系统多选…",pick)),
    dir && h("div",{className:"mf-nav"},
      h("input",{placeholder:"筛选当前目录","aria-label":"筛选当前目录",value:query,
        onChange:e=>search(e.target.value)}),
      btn(chosen(dir)?"已选当前目录":"＋ 选当前目录",()=>add([dir]),chosen(dir))),
    h(PersonalFolderTree,{key:dir,dir,env:api.env,query,go,chosen,btn,add}),
    h("div",{className:"mf-count"},"已选目录 · "+paths.length,
      h("small",null,"可继续选择，确认后才保存")),
    h("div",{className:"mf-selected"},
      !paths.length && h("p",null,"点名称进入目录，点右侧“选择”加入列表。第一个目录默认为主目录。"),
      paths.map((path,index)=>h("div",{key:path,className:"mf-entry"},
        index?btn("设为主目录",()=>{setPaths([path,...paths.filter(p=>p!==path)]);tell("")},false,"",{title:path}):
          h("b",null,"主目录"),h("code",{title:path},path),
        btn("移除",()=>{setPaths(paths.filter(p=>p!==path));tell("")},false,"",{"aria-label":"移除 "+path})))),
    plan.existing && h("p",null,plan.change?"主目录已有项目。只追加所选文件夹，保留已有目录和会话。":"主目录已有项目，无需重复创建。"),
    broad && h("p",{className:"mf-alert"},"选择根目录会包含其下所有文件夹，建议选具体目录。"),
    (plan.error||note||needsTitle) && h("p",{role:"alert",className:"mf-alert"},plan.error||note||"请输入项目名称，或点击“用目录名”。"),
    h("footer",null,btn("取消",api.close),btn(action,()=>run(()=>mfSubmit(plan,api,draft)),!paths.length||!!plan.error||needsTitle,"mf-save")))
}
function PersonalFolderTree({dir,env,query,go,chosen,btn,add}) {
  const h=Q.createElement
  const request=Fp(dir?gf.browse({environmentId:env,input:{partialPath:mfPaths.browse(dir)}}):null)
  const drives=mfPaths.roots
  const entries=dir?(request.data?.entries||[]).filter(r=>r.name.toLowerCase().includes(query.trim().toLowerCase())):drives
  return h("div",{className:"mf-tree"},entries.length?entries.map(r=>
    h("div",{className:"mf-entry",key:r.fullPath},
      btn(r.name,()=>go(r.fullPath),false,"mf-browse",{title:r.fullPath,"aria-label":"进入 "+r.name}),
      btn(chosen(r.fullPath)?"已选":"＋ 选择",()=>add([r.fullPath]),chosen(r.fullPath),"mf-pick",
        {"aria-label":(chosen(r.fullPath)?"已选 ":"选择 ")+r.fullPath}))):
    h("p",null,request.isPending?"正在读取…":query?"没有匹配的文件夹":"没有可列出的子目录，可返回上一级或使用系统多选。"))
}
