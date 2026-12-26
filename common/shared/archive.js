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
        const ok = await O().dialogs.confirm(awLanguage.pick('归档「','Archive “')+group.displayName+awLanguage.pick('」','”')+suffix+awLanguage.pick('？\n\n项目及其对话会从侧栏收起。文件、对话和草稿都会保留，正在运行的任务会继续。\n可在「设置 → 归档 → 工作区」中恢复。','?\n\nHide this workspace and its chats in the sidebar. Files, drafts and running tasks are preserved.\nRestore it in Settings → Archive → Workspaces.'));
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

// A linked project can span machines. Only mutate the members shown by the
// settings scope, and keep already archived members separate from active ones.
function workspaceSettingsGroups(groups, scope) {
  const machines = new Set(scope.environmentIds);
  const projects = scope.kind === 'project' || scope.kind === 'checkout'
    ? new Set(scope.members.map(yK)) : null;
  return groups.filter(workspaceArchiveEligible).flatMap(group => {
    const members = group.memberProjects.filter(p => machines.has(p.environmentId) &&
      (!projects || projects.has(p.environmentId + ':' + p.id)));
    return [true, false].flatMap(archived => {
      const subset = members.filter(p => (p.archivedAt != null) === archived);
      if (!subset.length) return [];
      return [{...group, archived, workspaceRoot:subset[0].workspaceRoot,
        memberProjects:subset, memberProjectRefs:subset.map(p => ({environmentId:p.environmentId,projectId:p.id}))}];
    });
  });
}

export function WorkspaceArchive({scope,threadCount,Section,Row,Button,children}) {
  const h = Q.createElement, t = awLanguage.pick;
  awLanguage.useLocale();
  const groups = aL();
  const {canPinProjectGroup} = JF();
  const scoped = Q.useMemo(() => workspaceSettingsGroups(groups,scope), [groups,scope]);
  const store = useWorkspaceArchive(scoped,canPinProjectGroup,null,()=>{});
  const [workspaces,showWorkspaces] = Q.useState(false);
  const [archived,setArchived] = Q.useState(true);
  const [term,setTerm] = Q.useState('');
  const count = store.items.filter(g => g.archived).length;
  const toggle = (value,label,n) => h('button',{type:'button','aria-pressed':workspaces===value,
    onClick:()=>showWorkspaces(value)},label,h('span',null,n));
  const search = t('搜索项目名或路径','Search by name or path');
  const query = term.trim().toLowerCase();
  const rows = store.items.filter(g => g.archived===archived &&
    [g.displayName,...g.memberProjects.map(p=>p.workspaceRoot)].some(v=>String(v||'').toLowerCase().includes(query)));
  const action = archived ? t('恢复','Restore') : t('归档','Archive');
  return h(Q.Fragment,null,
    h('style',null,`
      .wa-tabs{display:flex;gap:3px;background:var(--muted);border-radius:10px;padding:3px;width:fit-content;max-width:100%;flex-wrap:wrap}
      .wa-tabs button{display:inline-flex;align-items:center;gap:8px;padding:6px 13px;border-radius:8px;cursor:pointer;font-size:13px;color:var(--muted-foreground)}
      .wa-tabs button:hover{color:var(--foreground)}
      .wa-tabs button[aria-pressed=true]{background:var(--background);color:var(--foreground);box-shadow:0 1px 3px #0002;font-weight:500}
      .wa-tabs span{font-size:11px;font-variant-numeric:tabular-nums}
      .wa-filter{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
      .wa-filter input,.wa-filter select{font-size:13px;min-width:0;background:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:8px;padding:7px 10px}
      .wa-filter input{flex:1 1 180px}
      .wa-tabs button:focus-visible,.wa-filter :focus-visible{outline:2px solid var(--ring);outline-offset:1px}
    `),
    h('div',{className:'wa-tabs',role:'group','aria-label':t('归档类型','Archive type')},
      toggle(false,t('对话','Threads'),threadCount),toggle(true,t('工作区','Workspaces'),count)),
    !workspaces ? children : h('div',null,
      h('div',{className:'wa-filter'},
        h('select',{'aria-label':t('工作区状态','Workspace status'),value:archived?'archived':'available',
          onChange:e=>{setArchived(e.target.value==='archived');setTerm('')}},
          h('option',{value:'archived'},t('已归档','Archived')+' ('+count+')'),
          h('option',{value:'available'},t('可归档','Available')+' ('+(store.items.length-count)+')')),
        h('input',{type:'search',value:term,placeholder:search,'aria-label':search,onChange:e=>setTerm(e.target.value)})),
      h(Section,{title:archived?t('已归档的工作区','Archived workspaces'):t('可归档的工作区','Available workspaces'),
        description:t('归档会收起工作区及其对话，保留文件、草稿和运行中的任务。单独归档的对话可在「对话」中恢复。',
          'Archiving hides a workspace and its chats. Files, drafts and running tasks stay intact. Restore individually archived chats under Threads.')},
        rows.length ? rows.map(group=>{
          const allowed = store.allowed(group);
          const paths = group.memberProjects.map(p=>[p.environmentLabel,p.workspaceRoot].filter(Boolean).join(' · ')).join(' / ');
          return h(Row,{key:group.projectKey,title:group.displayName,
            description:h('span',{className:'block truncate',title:paths},allowed?paths:t('当前环境不支持或没有操作权限','Unavailable or permission denied')),
            control:h(Button,{type:'button',size:'sm',variant:'outline',disabled:store.busy||!allowed,
              'aria-label':action+' '+group.displayName,onClick:()=>store.change(group,!archived)},action)});
        }) : h(Row,{title:query?t('没有匹配的工作区','No matching workspaces'):archived?
          t('暂无已归档的工作区','No archived workspaces'):t('没有可归档的工作区','No available workspaces'),
          description:query?t('试试其他名称或路径。','Try another name or path.'):archived?
            t('在侧栏右键项目名，或切换到「可归档」。','Right-click a project in the sidebar or select Available.'):null}))));
}
