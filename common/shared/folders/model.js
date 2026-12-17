const mfKey = mfPaths.key
function mfValid(path) {
  return typeof path === "string" && !path.includes("\0") && mfPaths.valid(path) &&
    !mfPaths.split(path).some(p => p === "." || p === "..")
}
function mfLocal(projects, primary) {
  return projects.filter(p => primary && p.environmentId === primary && !p.isScratch &&
    !p.deletedAt && mfValid(p.workspaceRoot))
}
function mfRows(project) {
  return (project.trackedFolders || []).filter(f => !f.discovered)
}
function mfAppend(project, current, paths) {
  const rows = current.slice()
  const root = mfKey(project.workspaceRoot)
  const seen = new Set([...rows, ...(project.trackedFolders || []).filter(f => f.discovered)]
    .map(f => mfKey(f.path)))
  const warnings = new Set()
  for (const path of paths) {
    if (!mfValid(path)) {
      warnings.add("请选择本机上的文件夹")
      continue
    }
    const key = mfKey(path)
    if (key === root || seen.has(key)) { warnings.add("已跳过重复目录"); continue }
    if (root.startsWith(mfPaths.browse(key))) { warnings.add("不能添加主目录的上级目录"); continue }
    if (rows.length >= 128) { warnings.add("最多添加 128 个文件夹"); break }
    const label = mfPaths.split(path).filter(Boolean).pop()?.trim() || path
    rows.push({path, name: Array.from(label).slice(0, 128).join("")})
    seen.add(key)
  }
  return {rows, warning: [...warnings].join("。")}
}
function mfChange(project, rows) {
  // Incremental changes avoid replacing discovered repositories and concurrent additions.
  const before = new Set(mfRows(project).map(f => mfKey(f.path)))
  const after = new Set(rows.map(f => mfKey(f.path)))
  const trackFolders = rows.filter(f => !before.has(mfKey(f.path))).map(({path, name}) => ({path,name}))
  const untrackFolders = mfRows(project).filter(f => !after.has(mfKey(f.path))).map(f => f.path)
  return trackFolders.length || untrackFolders.length ? {
    environmentId: project.environmentId,
    input: {projectId: project.id, ...(trackFolders.length ? {trackFolders} : {}),
      ...(untrackFolders.length ? {untrackFolders} : {})}
  } : null
}
