"""Enable shared thread positions in the Android home and project drawer."""
from pathlib import Path


def apply_folder_order(edit, edits):
    base = Path(__file__).resolve().parent
    threads = 'src/features/threads/'
    shared = base.parents[1] / 'common/shared/folder-order.js'
    edits[edit(threads + 'awFolderOrder.js')[0]] = shared.read_text() + '\nexport { awFolderOrder };\n'
    for name in ('FolderThreadOrder.ts', 'awFolderOrder.d.ts'):
        edits[edit(threads + name)[0]] = (base / name).read_text()

    def replace(s, anchor, replacement, count=1):
        if s.count(anchor) != count:
            raise ValueError('Unexpected thread order hook: ' + anchor)
        return s.replace(anchor, replacement)

    path, s = edit(threads + 'threadListV2.ts', 'f4956a3a805140721235af5b40b8f53144a4daec76636d5f190da95da750ad41')
    s = 'import { orderFolders, type FolderRows } from "./FolderThreadOrder";\n' + s
    s = replace(s, '  readonly projectFolders?: ThreadListV2Layout["projectFolders"];',
                '  readonly folderRows?: FolderRows | undefined;\n  readonly projectFolders?: ThreadListV2Layout["projectFolders"];')
    s = replace(s, 'export interface ThreadListV2Layout {',
                'export interface ThreadListV2Layout {\n  readonly folderRows?: FolderRows | undefined;')
    s = replace(s, '    const move =\n      item.variant === "card"', '''    const move =
      item.variant === "folder"
        ? input.folderRows?.get(item.thread.environmentId + ":" + item.thread.id)
        : item.variant === "card"''')
    s = replace(s, ': input.workingShelfEnabled !== true &&',
                ': (item.variant === "folder" || input.workingShelfEnabled !== true) &&')
    s = replace(s, '  const builtFolders =', '''  const folderOrder = projectFolders && orderFolders(projectFolders, orderedActive, pending);
  const builtFolders =''')
    s = replace(s, '          activeThreads: orderedActive,', '          activeThreads: folderOrder!.threads,')
    edits[path] = replace(s, '    projectFolders: builtFolders?.folders ?? null,',
                          '    folderRows: folderOrder?.positions,\n    projectFolders: builtFolders?.folders ?? null,')

    path, s = edit(threads + 'useThreadListV2.ts', 'd5d3cccd2c7800cab3f6d907c8e129606f41110f0056cf3063fbb35ef7fefd8f')
    s = replace(s, ': !workingShelfEnabled && activeReorderEnvironmentIds.has(',
                ': (item.variant === "folder" || !workingShelfEnabled) && activeReorderEnvironmentIds.has(')
    edits[path] = replace(s, '      projectFolders: layout.projectFolders,',
                          '      folderRows: layout.folderRows,\n      projectFolders: layout.projectFolders,')

    # A folder move still goes through the original permission checks, busy
    # guard, pending hold, paired reorderActive command and error handling.
    path, s = edit('src/features/home/useThreadListActions.ts', 'c302578f54c796cde336951d119debb08d5401f23b436cc9bd12c13e0482cd25')
    s = 'import { planFolderMove } from "../threads/FolderThreadOrder";\n' + s
    s = replace(s, 'options?: { readonly skipActiveReorder?: boolean }',
                'options?: { readonly skipActiveReorder?: boolean; readonly folderRows?: readonly EnvironmentThreadShell[]; readonly keepSlots?: boolean }', 2)
    s = replace(s, '    const assignments = createThreadMovePlanner({', '''    const folder = options?.folderRows && section === "active"
      ? planFolderMove(ordered, options.folderRows, thread, direction, options.keepSlots)
      : null;
    if (options?.folderRows && !folder) return false;
    const assignments = folder?.assignments ?? createThreadMovePlanner({''')
    s = replace(s, '            ordered,\n            movedId:', '            ordered: folder?.ordered ?? ordered,\n            movedId:')
    edits[path] = replace(s, '      if (target && !checkThreadOperationPermission(target,', '''      if (folder && (!target || !configs.has(target.environmentId) || !connectedEnvironmentIds.has(target.environmentId))) {
        Dialog.alert(m(msg("Could not move thread")), m(msg("This connection cannot change threads.")));
        return false;
      }
      if (target && !checkThreadOperationPermission(target,''')

    for path in list(edits):
        if path.name not in ('HomeScreen.tsx', 'ThreadNavigationSidebar.tsx'):
            continue
        home = path.name == 'HomeScreen.tsx'
        move = 'handleMoveThread' if home else 'moveThread'
        s = 'import { useFolderMove } from "../threads/FolderThreadOrder";\n' + edits[path]
        if home:
            s = replace(s, '    direction: ThreadMoveDestination,',
                        '    direction: ThreadMoveDestination,\n    options?: { readonly folderRows: readonly EnvironmentThreadShell[]; readonly keepSlots: boolean },')
        end = '    settledShelfExpanded,\n    selectedThreadKey,\n  });\n'
        selected = 'props' if home else 'options'
        s = replace(s, end, end + f'  const moveInFolder = useFolderMove(threadListV2Layout.folderRows, {move}, {selected}.selectedEnvironmentId !== null);\n')
        edits[path] = replace(s, 'onMoveThread={' + move + '}',
                              'onMoveThread={item.item.variant === "folder" ? moveInFolder : ' + move + '}')
