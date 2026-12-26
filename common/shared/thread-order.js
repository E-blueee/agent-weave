// The upstream folder view supports dragging a thread to the composer, but
// skips list reordering. Keep its sensor, activation threshold and cancellation.
const awThreadOrder = (() => {
  const prefix = "agent-weave.sidebar-thread-order.v1:";
  const legacy = new Map();
  const attempted = new Set();
  const pending = new Map();
  const listeners = new Set();
  let version = 0;
  function changed() {
    version++;
    for (const notify of listeners) notify();
  }
  function subscribe(notify) {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }
  function previous(project) {
    if (!legacy.has(project)) {
      let ids = [];
      try {
        const saved = JSON.parse(window.localStorage.getItem(prefix + project));
        if (Array.isArray(saved)) ids = saved.filter(id => typeof id === "string");
      } catch {}
      legacy.set(project, new Map(ids.map((id, i) => [id, i])));
    }
    return legacy.get(project);
  }
  function useOrdered(groups) {
    Q.useSyncExternalStore(subscribe, () => version);
    if (groups === null) return null;
    return groups.map(item => {
      const project = item.group.projectKey;
      const rank = pending.get(project) ??
        (item.threads.some(t => t.activeOrderKey) ? null : previous(project));
      if (!rank?.size) return { ...item, threads: awFolderOrder.sort(item.threads) };
      const index = thread => rank.get(QW(thread)) ?? -1;
      return { ...item, threads: [...item.threads].sort((a, b) => index(a) - index(b)) };
    });
  }

  function notice(zh, en) {
    G.add(z_({ type: "error", title: awLanguage.pick(zh, en) }));
  }
  async function save(project, threads, moved, sync) {
    if (pending.has(project)) {
      notice("正在同步本项目的排序，请稍后再拖动", "Wait for this project to finish reordering.");
      return;
    }
    const writes = awFolderOrder.plan(threads, moved, Tte, sync.filtered);
    if (!writes.length) return;
    const rows = writes.map(w => w.thread);
    if (!rows.every(t => sync.connected.includes(t.environmentId)) || !EG(rows)) {
      if (moved) notice("无法同步排序，请检查设备连接和对话操作权限", "Check the connection and thread permissions.");
      return;
    }
    attempted.add(project);
    pending.set(project, new Map(threads.map((t, i) => [QW(t), i])));
    changed();
    try {
      for (const { thread, orderKey } of writes) {
        // Refuse to overwrite a concurrent move or a changed thread during
        // a multi-row initialization. No pin, settle or chat commands here.
        const ref = yi(thread.environmentId, thread.id);
        const current = I1(ref);
        if (!current || current.projectId !== thread.projectId ||
            current.activeOrderKey !== thread.activeOrderKey || current.pinnedAt != null ||
            current.archivedAt != null || current.settledOverride === "settled") {
          throw new Error("Thread changed");
        }
        const result = await sync.reorder(ref, orderKey);
        if (result._tag !== "Success") throw new Error("Reorder rejected");
      }
      // Retire just this device's old fallback after the host acknowledges.
      // Never use localStorage as a second source of live ordering.
      const old = previous(project);
      if (old.size) {
        for (const t of threads) old.delete(QW(t));
        try {
          if (old.size) window.localStorage.setItem(prefix + project, JSON.stringify([...old.keys()]));
          else window.localStorage.removeItem(prefix + project);
        } catch {}
      }
    } catch {
      notice("排序未完全同步，请检查连接后重新拖动", "Order not fully synced. Reconnect and try again.");
    } finally {
      pending.delete(project);
      changed();
    }
  }
  function migrate(groups, sync) {
    for (const folder of groups ?? []) {
      const project = folder.group.projectKey;
      const rows = folder.awAllThreads;
      if (attempted.has(project) || rows.some(t => t.activeOrderKey)) continue;
      const saved = previous(project);
      // Only import known rows, never new chats. Host order always wins.
      if (saved.size < 2) continue;
      const known = rows.filter(t => saved.has(QW(t)));
      // An environment filter or a peer still loading can hide interleaved
      // rows. Never freeze a partial view as the first shared order.
      if (known.length === saved.size) void save(project, known, null, sync);
    }
  }
  function move(folder, source, target, sync) {
    const rows = [...folder.awAllThreads];
    const from = rows.findIndex(t => QW(t) === source);
    const to = rows.findIndex(t => QW(t) === target);
    if (from < 0 || to < 0 || from === to) return;
    const [moved] = rows.splice(from, 1);
    rows.splice(to, 0, moved);
    void save(folder.group.projectKey, rows, moved, sync);
  }

  function sensor(native, folders, list, active, sync) {
    let preview;
    let frame;
    function clear() {
      cancelAnimationFrame(frame);
      if (!preview) return;
      preview.row.classList.remove("t3-drag-source");
      preview.ghost.remove();
      preview.line.remove();
      document.documentElement.classList.remove("t3-moving-project");
      preview = null;
    }
    function draw(point, drop = false) {
      cancelAnimationFrame(frame);
      const key = active.current;
      const folder = folders.current?.find(
        (f) => !f.collapsed && f.threads.some((thread) => QW(thread) === key),
      );
      if (!folder || !list.current) return false;
      const selection = _I.getState().selectedThreadKeys;
      if (selection.size > 1 && selection.has(key)) return false;
      // All folders share one <ul>. Exclude headers, "show more" and other projects.
      const parent = AW(folder.group.projectKey);
      const rows = [...list.current.querySelectorAll("li[data-thread-item] [data-sidebar-parent]")]
        .filter((row) => row.dataset.sidebarParent === parent);
      const origin = rows.findIndex((row) => row.dataset.sidebarRow === key);
      if (origin < 0 || rows.length < 2) return false;
      const box = rows[origin].getBoundingClientRect();
      const viewport = list.current.closest('[data-slot="scroll-area-viewport"]');
      const bounds = (viewport || list.current).getBoundingClientRect();
      const { x, y } = point;
      const rects = rows.map((row) => row.getBoundingClientRect());
      const inside = x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
      let target = origin;
      if (inside && y >= rects[0].top - 2 && y <= rects.at(-1).bottom + 2) {
        // Cross a third of the next row to move past it, in either direction.
        for (let i = 0; i < origin; i++) {
          if (y < rects[i].bottom - rects[i].height / 3) { target = i; break; }
        }
        for (let i = origin + 1; i < rows.length; i++) {
          if (y > rects[i].top + rects[i].height / 3) target = i;
        }
      }
      if (drop) {
        if (target !== origin) move(folder, key, rows[target].dataset.sidebarRow, sync.current);
        return true;
      }
      if (preview?.row !== rows[origin]) {
        clear();
        const row = rows[origin];
        const ghost = document.createElement("div");
        ghost.className = "t3-project-ghost";
        ghost.textContent = folder.threads.find((thread) => QW(thread) === key)?.title || row.ariaLabel;
        const line = document.createElement("div");
        line.className = "t3-project-line";
        document.body.append(ghost, line);
        row.classList.add("t3-drag-source");
        document.documentElement.classList.add("t3-moving-project");
        preview = { row, ghost, line };
      }
      const { ghost, line } = preview;
      ghost.style.transform = "translate3d(" + (x + 12) + "px," + (y + 10) + "px,0)";
      line.hidden = target === origin;
      if (!line.hidden) {
        const top = target < origin ? rects[target].top : rects[target].bottom;
        line.style.left = box.left + "px";
        line.style.width = box.width + "px";
        line.style.top = Math.max(bounds.top, Math.min(top - 1, bounds.bottom - 2)) + "px";
      }
      if (inside && viewport) {
        const step = y < bounds.top + 28 ? -8 : y > bounds.bottom - 28 ? 8 : 0;
        const before = viewport.scrollTop;
        if (step && (step < 0 ? rects[0].top < bounds.top : rects.at(-1).bottom > bounds.bottom)) {
          viewport.scrollTop += step;
          if (viewport.scrollTop !== before) frame = requestAnimationFrame(() => draw(point));
        }
      }
      return true;
    }
    return {
      ...native,
      onMove(point) {
        if (native.onMove(point)) { clear(); return true; }
        if (draw(point)) return true;
        clear();
        return false;
      },
      onDrop(point) {
        return native.onDrop(point) || draw(point, true);
      },
      onFinish(started) {
        clear();
        native.onFinish(started);
      },
    };
  }
  function useSensor(native, groups, list, active, reorder, connected, filtered) {
    // Keep the sensor stable across live thread updates during a gesture.
    const folders = Q.useRef(groups);
    const sync = Q.useRef({ reorder, connected, filtered });
    Q.useLayoutEffect(() => {
      folders.current = groups;
      sync.current = { reorder, connected, filtered };
    }, [groups, reorder, connected, filtered]);
    Q.useEffect(() => { migrate(groups, sync.current); }, [groups, connected]);
    return Q.useMemo(() => sensor(native, folders, list, active, sync), [native, folders, list, active, sync]);
  }
  return { useOrdered, useSensor };
})();
