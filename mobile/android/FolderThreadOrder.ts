import type { EnvironmentThreadShell as Thread } from "@t3tools/client-runtime/state/shell";
import type { ThreadListV2ProjectFolders } from "@t3tools/client-runtime/state/thread-list";
import { pinOrderKeyBetween } from "@t3tools/shared/pinOrderKey";
import { useStableCallback } from "../../lib/useStableCallback";
import { awFolderOrder } from "./awFolderOrder";
import type { PendingThreadOrder, ThreadMoveDestination } from "./threadOrder";

type Group = readonly Thread[];
type Position = { rows: Group; canMoveUp: boolean; canMoveDown: boolean };
export type FolderRows = ReadonlyMap<string, Position>;

const key = (thread: Thread) => thread.environmentId + ":" + thread.id;

// Sort before the native six-row preview and keep the full, filtered group
// available for moves. Never include pins, search results or parked rows.
export function orderFolders(
  folders: ThreadListV2ProjectFolders,
  active: Group,
  pending: PendingThreadOrder | null,
) {
  const assignments = pending?.section === "active" ? pending.assignments : null;
  const threads = awFolderOrder.sort(!assignments ? active : active.map(thread => {
    const orderKey = assignments.get(key(thread));
    return orderKey ? { ...thread, activeOrderKey: orderKey } : thread;
  }));
  const buckets = new Map<string, Thread[]>();
  for (const group of folders.groups) {
    const rows: Thread[] = [];
    for (const ref of group.memberProjectRefs) {
      buckets.set(ref.environmentId + ":" + ref.projectId, rows);
    }
  }
  const positions = new Map<string, Position>();
  for (const thread of threads) {
    const rows = buckets.get(thread.environmentId + ":" + thread.projectId);
    if (!rows) continue;
    const previous = rows.at(-1);
    if (previous && !pending) positions.get(key(previous))!.canMoveDown = true;
    positions.set(key(thread), { rows, canMoveUp: !!previous && !pending, canMoveDown: false });
    rows.push(thread);
  }
  return { threads, positions };
}

// Recycled list cells can outlive a change of device or a navigation update.
// Look up the scope again when the user taps Move up / Move down.
export function useFolderMove(
  positions: FolderRows | undefined,
  move: (thread: Thread, direction: ThreadMoveDestination, options: { folderRows: Group; keepSlots: boolean }) => Promise<boolean>,
  keepSlots: boolean,
) {
  return useStableCallback((thread: Thread, direction: ThreadMoveDestination) => {
    const folderRows = positions?.get(key(thread))?.rows;
    return folderRows ? move(thread, direction, { folderRows, keepSlots }) : Promise.resolve(false);
  });
}

export function planFolderMove(
  active: Group,
  rows: Group,
  moved: Thread,
  direction: ThreadMoveDestination,
  keepSlots = false,
) {
  if (direction !== "up" && direction !== "down") return null;
  const live = new Map(active.map(thread => [key(thread), thread]));
  const group: Thread[] = [];
  for (const row of rows) {
    const current = live.get(key(row));
    if (!current || current.projectId !== row.projectId || current.activeOrderKey !== row.activeOrderKey) {
      return null;
    }
    group.push(current);
    live.delete(key(row));
  }
  const from = group.findIndex(thread => key(thread) === key(moved));
  const to = from + (direction === "up" ? -1 : 1);
  if (from < 0 || to < 0 || to >= group.length) return null;
  // The native pending-order hold validates the entire Active section, even
  // for a single folder. Only this folder's rows receive new keys.
  const ordered = [...group, ...live.values()];
  const source = group[from]!;
  group.splice(from, 1);
  group.splice(to, 0, source);
  const assignments = awFolderOrder.plan(group, source, pinOrderKeyBetween, keepSlots)
    .map(({ thread, orderKey }) => ({ id: key(thread), orderKey }));
  return assignments.length ? { ordered, assignments } : null;
}
