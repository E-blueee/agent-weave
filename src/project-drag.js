// Use the desktop client's physical project keys so renaming a folder or
// collapsing its children never changes the identity of a dragged group.
function awStartProjectDrag(event) {
  if (event.button !== 0 || !event.isPrimary || event.pointerType === "touch") return;
  if (Jc().sidebarProjectSortOrder !== "manual") return;
  const button = event.currentTarget;
  const list = button.closest("li").parentElement;
  const selector = "button[data-project-keys]";
  const keys = (el) => JSON.parse(el.dataset.projectKeys);
  const pointer = event.pointerId;
  const startX = event.clientX,
    startY = event.clientY;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  let scroll = list;
  while (scroll && !/auto|scroll/.test(getComputedStyle(scroll).overflowY)) {
    scroll = scroll.parentElement;
  }
  scroll ||= list;
  let x = startX,
    y = startY,
    frame = 0;
  let ghost, line, destination;
  function draw() {
    frame = 0;
    if (!button.isConnected) return cancel();
    const visible = scroll.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    const inside =
      x >= box.left - 12 &&
      x <= box.right + 12 &&
      y >= visible.top - 8 &&
      y <= visible.bottom + 8;
    ghost.style.transform = "translate3d(" + (x + 12) + "px," + (y + 10) + "px,0)";
    ghost.style.opacity = inside ? "1" : "0.45";
    destination = null;
    line.hidden = true;
    if (!inside) return;
    const headers = [...list.querySelectorAll(selector)].filter((h) => h.getClientRects().length);
    const origin = headers.indexOf(button);
    if (origin < 0) return cancel();
    const rects = headers.map((h) => h.getBoundingClientRect());
    let slot = rects.findIndex((r, i) => y < r.top + r.height * (i < origin ? 0.7 : 0.3));
    if (slot < 0) slot = headers.length;
    if (slot !== origin && slot !== origin + 1) {
      const last = headers.at(-1).closest("li");
      let end = last;
      while (end.nextElementSibling?.querySelector("[data-sidebar-parent]"))
        end = end.nextElementSibling;
      const top = rects[slot] ? rects[slot].top - 4 : end.getBoundingClientRect().bottom + 1;
      line.hidden = false;
      line.style.left = box.left + "px";
      line.style.width = box.width + "px";
      line.style.top = Math.max(visible.top, Math.min(top, visible.bottom - 2)) + "px";
      destination = { headers, slot };
    }
    const step = y < visible.top + 32 ? -8 : y > visible.bottom - 32 ? 8 : 0;
    if (step) {
      const before = scroll.scrollTop;
      scroll.scrollTop += step;
      if (scroll.scrollTop !== before) frame = requestAnimationFrame(draw);
    }
  }
  function move(e) {
    if (e.pointerId !== pointer) return;
    x = e.clientX;
    y = e.clientY;
    if (!ghost) {
      if (Math.hypot(x - startX, y - startY) < 5) return;
      button.setPointerCapture(pointer);
      ghost = document.createElement("div");
      ghost.textContent = button.querySelector(".truncate")?.textContent || button.innerText;
      ghost.className = "t3-project-ghost";
      line = document.createElement("div");
      line.className = "t3-project-line";
      document.body.append(ghost, line);
      button.classList.add("t3-drag-source");
      document.documentElement.classList.add("t3-moving-project");
    }
    e.preventDefault();
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function cancel() {
    if (controller.signal.aborted) return;
    controller.abort();
    cancelAnimationFrame(frame);
    if (!ghost) return;
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
    button.classList.remove("t3-drag-source");
    document.documentElement.classList.remove("t3-moving-project");
    ghost.remove();
    line.remove();
    // Ignore only the synthetic click from this drag, even if Escape
    // was pressed long before the mouse button was released.
    const blocker = new AbortController();
    const cleanup = () => blocker.abort();
    const capture = { capture: true, signal: blocker.signal };
    window.addEventListener("pointerdown", cleanup, capture);
    const blockClick = (e) => {
      if (e.detail === 0) return;
      cleanup();
      if (e.target === button || button.contains(e.target)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("click", blockClick, capture);
  }
  function finish(e) {
    if (e.pointerId !== pointer) return;
    if (!ghost) return cancel();
    x = e.clientX;
    y = e.clientY;
    cancelAnimationFrame(frame);
    draw();
    cancel();
    if (!destination || !button.isConnected || Jc().sidebarProjectSortOrder !== "manual") return;
    const { headers, slot } = destination;
    const order = headers.filter((h) => h !== button);
    order.splice(slot - Number(headers.indexOf(button) < slot), 0, button);
    const moved = [...new Set(order.flatMap(keys))];
    // Preserve invisible projects and their positions in the saved order.
    const current = [...new Set(Qg.getState().projectOrder)];
    const visible = new Set(moved);
    let index = 0;
    const projectOrder = current.map((id) => (visible.has(id) ? moved[index++] : id));
    projectOrder.push(...moved.slice(index));
    Qg.setState({ projectOrder });
  }
  window.addEventListener("pointermove", move, options);
  window.addEventListener("pointerup", finish, options);
  window.addEventListener("pointercancel", cancel, options);
  window.addEventListener("blur", cancel, { signal: controller.signal });
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && ghost) {
        e.preventDefault();
        e.stopPropagation();
        cancel();
      }
    },
    options,
  );
}
{
  const style = document.createElement("style");
  style.textContent = `
    [data-testid="sidebar-project-folder"] button[data-project-keys] { cursor:grab; user-select:none; -webkit-user-drag:none; }
    button[data-project-keys] img { -webkit-user-drag:none; }
    .t3-moving-project * { cursor:grabbing!important; user-select:none!important; }
    .t3-drag-source { opacity:.48; }
    .t3-project-ghost,.t3-project-line { position:fixed; pointer-events:none; z-index:2147483646; }
    .t3-project-ghost { top:0; left:0; background:var(--sidebar,Canvas); color:var(--sidebar-foreground,CanvasText); padding:6px 12px; box-shadow:0 3px 15px #0002; font-size:14px; border:1px solid color-mix(in srgb,currentColor 18%,transparent); border-radius:7px; max-width:320px; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
    .t3-project-line { height:2px; background:#4084ee; border-radius:2px; }
    .t3-project-line::before { content:""; position:absolute; width:6px; height:6px; border-radius:50%; top:-2px; left:-1px; background:inherit; }
  `;
  document.head.append(style);
}
