(() => {
  if (
    typeof window.localProjectMemory !== "function" ||
    document.getElementById("local-agent-usage")
  )
    return;
  const { t, pick, locale } = awLanguage;
  const el = (tag, cls = "", text = "") => {
    const x = document.createElement(tag);
    x.className = cls;
    x.textContent = text;
    return x;
  };
  const span = (cls, text) => el("span", cls, text);
  const add = (p, ...children) => {
    p.append(...children);
    return p;
  };
  const style = el("style", "", `/*QUOTA_THEME*/`);
  document.head.append(style);
  const lines = {
    gauge: "M3 19a10 10 0 1 1 18 0H3zM12 14l5-6M4 12h2m6-7v2m6 5h2",
    arrow: "M5 9l7 7 7-7",
    open: "M14 4h6v6m0-6L9 15M10 5H4v15h15v-6",
    close: "M6 6l12 12M18 6 6 18",
    refresh: "M20 5v6h-6M20 11a8 8 0 1 0-1 6",
  };
  function icon(key) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [k, v] of Object.entries({
      class: "q-svg",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    }))
      svg.setAttribute(k, v);
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", lines[key]);
    svg.append(path);
    return svg;
  }
  function button(label, fn, cls = "") {
    const b = el("button", cls);
    b.type = "button";
    b.dataset.label = label;
    b.setAttribute("aria-label", t(label));
    b.title = t(label);
    b.onclick = fn;
    return b;
  }
  const panel = el("section");
  panel.id = "local-agent-usage";
  const list = el("div", "q-list"),
    offline = el("div", "q-off"),
    dlg = el("dialog"),
    grid = el("div", "q-grid"),
    notice = el("div", "q-notice");
  dlg.id = "aw-usage-dialog";
  dlg.setAttribute("aria-label", "Agent 额度详情");
  const toggle = add(
    button("展开或收起 Agent 额度", () => expand(list.hidden), "q-toggle"),
    icon("gauge"),
    "Agent 额度",
    icon("arrow"),
  );
  const details = add(
    button("查看全部额度", () => open(""), "q-dim"),
    icon("open"),
  );
  const refresh = add(
    button("重新读取本地额度快照", () => update()),
    icon("refresh"),
    "刷新",
  );
  const close = add(
    button("关闭", () => dlg.close()),
    icon("close"),
  );
  panel.append(add(el("div", "q-head"), toggle, details), offline, list);
  offline.hidden = notice.hidden = true;
  dlg.append(
    add(
      el("header"),
      add(span("q-icon"), icon("gauge")),
      el("strong", "", "Agent 额度"),
      span("q-right"),
      refresh,
      close,
    ),
    notice,
    grid,
    el("footer", "", "显示剩余额度，各账户和资源池单独列出。刷新读取本地快照。"),
  );
  document.body.append(dlg);
  function localize() {
    dlg.lang = panel.lang = locale();
    dlg.setAttribute("aria-label", t("Agent 额度详情"));
    toggle.childNodes[1].textContent = t("Agent 额度");
    dlg.querySelector("strong").textContent = t("Agent 额度");
    dlg.querySelector("footer").textContent = t(
      "显示剩余额度，各账户和资源池单独列出。刷新读取本地快照。",
    );
    refresh.lastChild.textContent = t(busy ? "读取中" : "刷新");
    for (const b of [toggle, details, refresh, close]) {
      b.title = t(b.dataset.label);
      b.setAttribute("aria-label", b.title);
    }
    paint();
  }
  function expand(on, save = true) {
    list.hidden = !on;
    toggle.setAttribute("aria-expanded", String(on));
    if (save)
      try {
        localStorage.setItem(panel.id, on ? "open" : "closed");
      } catch {}
  }
  try {
    expand(localStorage.getItem(panel.id) !== "closed", false);
  } catch {
    expand(true, false);
  }
  let rows = [],
    focus = "",
    failed = false,
    busy = false,
    lastRead = 0;
  const number = (n) => n.toLocaleString(locale(), { maximumFractionDigits: 3 });
  function amount(m, n, full = false) {
    if (m.unit === "USD")
      return (
        "$" +
        n.toLocaleString("en-US", {
          minimumFractionDigits: full ? 2 : 0,
          maximumFractionDigits: 2,
        })
      );
    return number(n) + (m.unit === "%" ? "%" : "");
  }
  const fraction = (m) => Math.min(1, Math.max(0, m.left / m.cap));
  const level = (m, old) =>
    old ? "old" : m.left <= 0 ? "zero" : fraction(m) <= 0.1 ? "low" : "ok";
  const poolName = (m) =>
    ({
      周: "每周",
      日: "每日",
      "5h": "5 小时",
      账户日: "账户每日预算",
      密钥日: "密钥每日预算",
      密钥: "密钥预算",
      账户: "账户预算",
    })[m.name] || m.name;
  function date(t) {
    const d = new Date(typeof t === "number" && t < 1e12 ? t * 1000 : t);
    if (Number.isNaN(d.valueOf())) return "";
    const now = new Date();
    return (
      (d.toDateString() === now.toDateString() ? "" : d.toLocaleDateString(locale()) + " ") +
      d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", hour12: false })
    );
  }
  function track(m) {
    const bar = span("q-track"),
      fill = span("q-fill");
    fill.style.width = fraction(m) * 100 + "%";
    bar.setAttribute("aria-hidden", "true");
    return add(bar, fill);
  }
  function card(row, wide) {
    const stale = failed || row.stale || !!(row.at && Date.now() / 1000 - row.at > 480);
    const name = String(row.label),
      brand = name === "Claude" ? "A" : name[0];
    const metrics = Array.isArray(row.meters)
      ? row.meters.filter(
          (m) => Number.isFinite(m.cap) && m.cap > 0 && Number.isFinite(m.left) && m.left >= 0,
        )
      : [];
    const time = row.at ? date(row.at) : "";
    const stamp = (stale ? pick("旧数据 · ", "Stale · ") : "") + time;
    const mark = span("q-mark", brand),
      label = span("q-label", name);
    const summary = metrics.length
      ? metrics.map((m) => t(poolName(m)) + " " + amount(m, m.left)).join(" · ")
      : t(row.value || "暂不可用");
    const item = wide
      ? el("section", "q-box" + (focus === name ? " selected" : ""))
      : button(name + "  " + summary, () => open(name), "q-row");
    item.dataset.brand = brand;
    item.title =
      name +
      " · " +
      summary +
      (time ? pick(" · 查询于 ", " · Updated ") + time : "") +
      (stale ? pick(" · 非最新数据", " · Stale") : "");
    const values = el("div", "q-right q-balance");
    if (wide)
      item.append(
        add(
          el("div", "q-line"),
          mark,
          el("strong", "", name),
          span(
            "q-right q-time" + (stale ? " old" : ""),
            time ? stamp : stale ? t("暂不可用") : t("查询中"),
          ),
        ),
      );
    else item.append(mark, label, values);
    if (stale && !wide && time) values.append(span("q-dim", t("旧")));
    if (!metrics.length) {
      const unavailable = el(wide ? "div" : "span", wide ? "q-unknown" : "q-dim", summary);
      (wide ? item : values).append(unavailable);
      if (wide && String(row.value).startsWith("已用"))
        item.append(el("div", "q-reset", t("未返回预算上限")));
    }
    for (const m of metrics) {
      const unit = m.unit === "credits" ? pick(" 积分", " credits") : "";
      const chunk = el(wide ? "div" : "span", wide ? "q-pool" : "q-mini");
      chunk.dataset.level = level(m, stale);
      const n = el("b", "q-val", amount(m, m.left, wide));
      if (wide) {
        const remaining = add(
          span("q-right"),
          n,
          span("q-dim", m.unit === "%" ? "" : " / " + amount(m, m.cap) + unit),
        );
        chunk.append(
          add(
            el("div", "q-line"),
            span("q-dim", t(poolName(m)) + pick("剩余", " remaining")),
            remaining,
          ),
          track(m),
        );
        const reset = m.reset && date(m.reset);
        if (reset) chunk.append(el("div", "q-reset", pick(reset + " 重置", "Resets " + reset)));
      } else {
        if (metrics.length === 1) chunk.append(track(m));
        chunk.append(
          span(
            "q-dim",
            pick(
              m.unit === "USD" ? (m.name.endsWith("日") ? "日余" : "余") : m.name + "余",
              m.unit === "USD" ? "Left" : t(m.name),
            ),
          ),
          n,
        );
      }
      (wide ? item : values).append(chunk);
    }
    return item;
  }
  function paint() {
    const msg = failed ? (rows.length ? "服务离线，显示上次数据" : "额度服务暂不可用") : "";
    for (const x of [offline, notice]) {
      x.textContent = t(msg);
      x.hidden = !msg;
    }
    const prev = list.scrollTop,
      active = list.contains(document.activeElement)
        ? Array.from(list.children).indexOf(document.activeElement)
        : -1;
    list.replaceChildren(...rows.map((r) => card(r, false)));
    list.scrollTop = prev;
    if (active !== -1) list.children[active]?.focus({ preventScroll: true });
    if (dlg.open) {
      const pos = grid.scrollTop;
      grid.replaceChildren(...rows.map((r) => card(r, true)));
      grid.scrollTop = pos;
    }
  }
  async function update() {
    if (busy) return;
    busy = true;
    refresh.disabled = true;
    refresh.lastChild.textContent = t("读取中");
    try {
      const next = await window.localProjectMemory({ op: "quota" });
      if (
        !Array.isArray(next) ||
        next.some((x) => !x || typeof x.label !== "string" || typeof x.value !== "string")
      )
        throw Error();
      if (!next.length) next.push({ label: "Agent", value: "未配置额度源" });
      rows = next;
      failed = false;
      lastRead = Date.now();
    } catch {
      failed = true;
    } finally {
      busy = false;
      refresh.disabled = false;
      refresh.lastChild.textContent = t("刷新");
      paint();
    }
  }
  function open(name) {
    focus = name;
    if (!dlg.open) dlg.showModal();
    paint();
    grid.scrollTop = 0;
    grid.querySelector(".selected")?.scrollIntoView({ block: "nearest" });
    if (failed || Date.now() - lastRead > 15000) update();
  }
  function mount() {
    const footer = document.querySelector('[data-sidebar="footer"]');
    if (!footer || panel.isConnected) return;
    const memory = footer.querySelector("#aw-memory");
    if (memory) memory.after(panel);
    else footer.prepend(panel);
  }
  window.addEventListener("aw-language-change", localize);
  localize();
  mount();
  update();
  setInterval(mount, 1500);
  setInterval(() => {
    if (!document.hidden) update();
  }, 30000);
  window.addEventListener("focus", () => {
    if (Date.now() - lastRead > 5000) update();
  });
})();
