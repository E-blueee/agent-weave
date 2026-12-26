// The upstream folder view supports dragging a thread to the composer, but
// skips list reordering. Keep its sensor, activation threshold and cancellation.
const awThreadOrder = (() => {
  const prefix = "agent-weave.sidebar-thread-order.v1:";
  const orders = new Map();
  const listeners = new Set();
  let version = 0;
  function changed() {
    version++;
    for (const notify of listeners) notify();
  }
  window.addEventListener("storage", ({ key }) => {
    if (key === null) orders.clear();
    else if (key.startsWith(prefix)) orders.delete(key.slice(prefix.length));
    else return;
    changed();
  });
  function subscribe(notify) {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }
  function read(project) {
    if (!orders.has(project)) {
      let ids = [];
      try {
        const saved = JSON.parse(window.localStorage.getItem(prefix + project));
        if (Array.isArray(saved)) ids = [...new Set(saved.filter((id) => typeof id === "string"))];
      } catch {}
      orders.set(project, ids);
    }
    return orders.get(project);
  }
  function useOrdered(groups) {
    Q.useSyncExternalStore(subscribe, () => version);
    if (groups === null) return null;
    return groups.map((item) => {
      const ids = read(item.group.projectKey);
      if (!ids.length) return item;
      // QW includes the environment, even for projects grouped across machines.
      const rank = new Map(ids.map((id, i) => [id, i]));
      const index = (thread) => rank.get(QW(thread)) ?? -1;
      // Stable sort keeps new threads first in their native order.
      return { ...item, threads: [...item.threads].sort((a, b) => index(a) - index(b)) };
    });
  }
  function move(folder, source, target) {
    const project = folder.group.projectKey;
    const keys = folder.awAllThreads.map(QW);
    const from = keys.indexOf(source);
    const to = keys.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;
    keys.splice(from, 1);
    keys.splice(to, 0, source);
    // Leave slots belonging to pinned or filtered-out threads alone.
    const visible = new Set(keys);
    let i = 0;
    const next = read(project).map((id) => (visible.has(id) ? keys[i++] : id));
    next.push(...keys.slice(i));
    orders.set(project, next);
    try {
      window.localStorage.setItem(prefix + project, JSON.stringify(next));
    } catch {
      console.warn("Agent Weave: thread order could only be saved for this window");
    }
    changed();
  }

  function sensor(native, folders, list, active) {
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
        if (target !== origin) move(folder, key, rows[target].dataset.sidebarRow);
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
  function useSensor(native, groups, list, active) {
    // Keep the sensor stable across live thread updates during a gesture.
    const folders = Q.useRef(groups);
    Q.useLayoutEffect(() => { folders.current = groups; }, [groups]);
    return Q.useMemo(() => sensor(native, folders, list, active), [native, folders, list, active]);
  }
  return { useOrdered, useSensor };
})();
