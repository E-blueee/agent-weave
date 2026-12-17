// T3 project organization is the sole source of truth. Do not archive individual
// threads, touch worktrees, write a separate registry, or re-order projects.
function workspaceArchiveEligible(group) {
  return group.memberProjects.length > 0 && !group.isScratch &&
    group.memberProjects.every(p => !p.isScratch);
}
function workspaceArchiveMenu(group, allowed) {
  return workspaceArchiveEligible(group) && !group.archived && allowed(group)
    ? [{id:'workspace-archive',label:awLanguage.pick('归档工作区…','Archive workspace…')}] : [];
}
function workspaceArchiveScope(groups, scope) {
  if (scope !== null || !groups.some(g => g.archived)) return scope;
  return new Set(groups.filter(g => !g.archived).flatMap(vK));
}
function useWorkspaceArchive(groups, allowed, scope, clearSelection) {
  const {updateProjectGroup} = GF();
  const [busy,setBusy] = Q.useState(false);
  const lock = Q.useRef(false);
  const visible = Q.useMemo(()=>workspaceArchiveScope(groups,scope),[groups,scope]);
  const items = Q.useMemo(()=>groups.filter(workspaceArchiveEligible),[groups]);
  const current = dd(group => items.find(g => g.projectKey === group.projectKey &&
    g.archived === group.archived && allowed(g) &&
    JSON.stringify(vK(g)) === JSON.stringify(vK(group))));
  // The compiled context menu callback is memoized, so keep a stable callback
  // with live group and permission checks, including after the native prompt.
  const change = dd(async (group, archive) => {
    if (lock.current || group.archived === archive) return;
    lock.current = true;
    setBusy(true);
    const failure = archive ? awLanguage.pick('工作区归档失败','Could not archive workspace') : awLanguage.pick('工作区恢复失败','Could not restore workspace');
    try {
      if (archive) {
        const suffix = group.memberProjects.length > 1 ? awLanguage.pick('（包括关联的 ',' (including ')+group.memberProjects.length+awLanguage.pick(' 个环境）',' environments)') : '';
        const ok = await O().dialogs.confirm(awLanguage.pick('归档「','Archive “')+group.displayName+awLanguage.pick('」','”')+suffix+awLanguage.pick('？\n\n项目及其对话会从侧栏收起。文件、对话和草稿都会保留，正在运行的任务会继续。\n可从左下角「工作区归档」恢复。','?\n\nHide this workspace and its chats in the sidebar. Files, drafts and running tasks are preserved.\nRestore it from Workspace archive.'));
        if (!ok) return;
      }
      const target = current(group);
      if (!target) throw new Error(awLanguage.pick('项目或权限已变化，请刷新后重试。','Project or permissions changed. Refresh and try again.'));
      const result = await updateProjectGroup(target.memberProjects,{archived:archive},failure);
      if (result._tag !== 'Failure' && archive) clearSelection();
    } catch (error) {
      G.add(z_({type:'error',title:failure,description:error.message || awLanguage.pick('请稍后重试','Try again later')}));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  });
  return {scope:visible,items,allowed,busy,change};
}
function WorkspaceArchive({store}) {
  const h = Q.createElement;
  const dialog = Q.useRef(null);
  const [open,setOpen] = Q.useState(false);
  const [archived,setArchived] = Q.useState(true);
  const [term,setTerm] = Q.useState('');
  const count = store.items.filter(g=>g.archived).length;
  const rows = open ? store.items.filter(g=>g.archived === archived &&
    [g.displayName,g.workspaceRoot].some(x=>String(x).toLowerCase().includes(term.trim().toLowerCase()))) : [];
  const tab = (value,label,n) => h('button',{type:'button','aria-pressed':archived===value,
    onClick:()=>{setArchived(value);setTerm('')}},label+' '+n);
  return h('div',{className:'wa-dock'},
    h('style',null,`
      .wa-dock{flex:none;padding:3px 8px;color:var(--sidebar-foreground);font-size:13px}
      .wa-dock button{cursor:pointer;border-radius:8px;padding:6px 10px;font:inherit;display:flex;align-items:center;gap:8px}
      .wa-dock button:enabled:hover,.wa-dock button[aria-pressed=true]{background:var(--sidebar-accent,var(--secondary))}
      .wa-dock button:disabled{opacity:.55;cursor:default}
      .wa-dock button:focus-visible,.wa-dock input:focus-visible{outline:2px solid var(--ring);outline-offset:1px}
      .wa-dock .wa-entry{width:100%;height:32px;text-align:left}
      .wa-dock .wa-count{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--muted-foreground)}
      .wa-dialog{margin:auto;background:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:16px;padding:18px;width:min(490px,94vw);max-height:85vh;box-shadow:0 18px 65px #0003;font-size:13px;overflow:auto}
      .wa-dialog::backdrop{background:#151a224f}
      .wa-dialog header,.wa-dialog nav,.wa-dialog section{display:flex;align-items:center;gap:8px}
      .wa-dialog header{justify-content:space-between;font-size:16px}
      .wa-dialog nav{margin:14px 0 10px}
      .wa-dialog p,.wa-dialog small{color:var(--muted-foreground);font-size:12px}
      .wa-dialog p{line-height:1.6;margin:4px 0}
      .wa-dialog input{border:1px solid var(--border);border-radius:8px;width:100%;padding:7px 10px;background:transparent;color:inherit;margin-bottom:8px}
      .wa-dialog article{max-height:42vh;overflow:auto;overscroll-behavior:contain}
      .wa-dialog section{padding:10px 2px;border-top:1px solid var(--border)}
      .wa-dialog section div{flex:1;min-width:0}
      .wa-dialog section span,.wa-dialog section small{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;display:block}
      .wa-dialog section button{border:1px solid var(--border);flex:none}
      .wa-dialog .wa-empty{text-align:center;padding:24px 0}
    `),
    h('button',{type:'button',className:'wa-entry','aria-haspopup':'dialog',
      onClick:()=>{setArchived(true);setTerm('');setOpen(true);dialog.current.showModal()}},
      h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinejoin:'round','aria-hidden':true},
        h('path',{d:'M3 4h18v5H3z M5 9v11h14V9 M9 13h6'})),
      awLanguage.pick('工作区归档','Workspace archive'),h('span',{className:'wa-count'},count||'')),
    h('dialog',{ref:dialog,className:'wa-dialog','aria-label':awLanguage.pick('工作区归档','Workspace archive'),onClose:()=>setOpen(false),
      onKeyDown:e=>e.stopPropagation()},
      h('header',null,h('strong',null,awLanguage.pick('工作区归档','Workspace archive')),h('button',{type:'button','aria-label':awLanguage.pick('关闭','Close'),onClick:()=>dialog.current.close()},'×')),
      h('p',null,awLanguage.pick('归档会收起项目和对话，保留文件、草稿和运行中的任务。','Hide projects and chats while keeping files, drafts and running tasks.')),
      h('nav',null,tab(true,awLanguage.pick('已归档','Archived'),count),tab(false,awLanguage.pick('可归档','Available'),store.items.length-count)),
      h('input',{type:'search',value:term,'aria-label':awLanguage.pick('搜索项目名或路径','Search by name or path'),placeholder:awLanguage.pick('搜索项目名或路径','Search by name or path'),onChange:e=>setTerm(e.target.value)}),
      h('article',{'aria-live':'polite'},rows.length ? rows.map(group=>{
        const allowed=store.allowed(group);
        const path=group.workspaceRoot || '';
        const name=group.displayName;
        const action=archived?awLanguage.pick('恢复','Restore'):awLanguage.pick('归档','Archive');
        return h('section',{key:group.projectKey},
          h('div',null,h('span',{title:name},name),h('small',{title:path},path),
            !allowed && h('small',null,awLanguage.pick('当前环境不支持或没有操作权限','Not available in this environment or access denied'))),
          h('button',{type:'button',disabled:store.busy||!allowed,'aria-label':action+' '+name,
            onClick:()=>store.change(group,!archived)},action));
      }) : h('p',{className:'wa-empty'},term?awLanguage.pick('没有匹配的项目','No matching projects'):archived?awLanguage.pick('暂无归档。右键项目名，选择「归档工作区」。','No archived workspaces. Right-click a project to archive it.'):awLanguage.pick('没有可归档的项目','No workspaces available')))));
}
