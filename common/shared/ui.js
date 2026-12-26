(() => {
  const { t, pick, locale } = awLanguage;
  if (typeof window.localProjectMemory !== "function") return;
  const dom = (tag, cls = "", txt = "") => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = txt;
    return el;
  };
  const add = (parent, ...els) => {
    parent.append(...els);
    return parent;
  };
  let data,
    tab = "全部",
    scope = "*",
    query = "",
    current,
    detail,
    loading = false;
  const thread = () => {
    try {
      return decodeURIComponent(
        (location.hash.includes("/") ? location.hash : location.pathname)
          .split("?")[0]
          .split("/")
          .filter(Boolean)
          .at(-1) || "",
      );
    } catch {
      return "";
    }
  };
  const root = dom("div", "");
  root.id = "aw-memory";
  const dialog = dom("dialog", "");
  dialog.id = "aw-memory-dialog";
  dialog.setAttribute("aria-label", t("本地记忆管理"));
  const css = dom("style");
  css.textContent = `/*MEMORY_THEME*/`;
  const paths = {
    全部: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    全局: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20",
    项目: "M3 20V5q0-1 1-1h6l2 3h8q1 0 1 1v12z",
    当前任务: "M6 3h12v18H6zM9 3v3h6V3M9 13l2 2 4-5",
    待确认: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2",
    冲突: "M12 3 2 21h20zM12 10v4m0 3v.1",
    已归档: "M3 4h18v4H3zM5 8v12h14V8M10 12h4",
    回收站: "M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7",
    资料检索: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5",
    项目关联:
      "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
    使用统计: "M4 20V9m8 11V4m8 16v-7",
    设置: "M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z",
    记忆: "m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4",
    预览: "M2 12Q12-4 22 12 12 28 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    优先: "M9 3h10v3l-2 2v6l2 3H5l2-3V8L5 6V3zM12 17v5",
    刷新: "M20 5v6h-6M20 11a8 8 0 1 0-1 6",
    关闭: "M6 6l12 12M6 18 18 6",
    编辑: "m4 16 12-12 4 4-12 12-5 1zM14 6l4 4",
    新增: "M5 12h14M12 5v14",
    记录: "M3 12h4l3-8 4 16 3-8h4",
    详情: "M5 6h14M5 12h14M5 18h9",
  };
  function glyph(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [k, v] of Object.entries({
      class: "j-icon",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.7",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    }))
      svg.setAttribute(k, v);
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", paths[name]);
    svg.append(path);
    return svg;
  }
  function iconBtn(name, label, fn, cls = "") {
    const b = btn(label, fn, cls);
    b.prepend(glyph(name));
    b.setAttribute("aria-label", t(label || name));
    if (!label) b.title = t(name);
    return b;
  }
  const signal = (label, on) =>
    dom("span", "signal" + (on ? "" : " paused"), label + (on ? t("开启") : t("暂停")));
  let kindFilter = "",
    stateFilter = "",
    initial = false;
  const auto = dom("span", "signal");
  function signals(p) {
    const ok = (!p || p.state === "正常") && data.config.enabled;
    const line = bar(
      signal(t("自动记录"), ok && data.config.record),
      signal(t("自动加载"), ok && data.config.inject),
    );
    line.classList.add("summary");
    line.title = t(
      "仅显示本机服务设置和关联状态。已完成的普通对话按规则提取进度，候选结论需确认。",
    );
    return line;
  }
  const nav = dom("nav"),
    main = dom("article"),
    warn = dom("div", "msg"),
    top = dom("header");
  const muted = (s) => dom("div", "muted", s),
    bar = (...x) => add(dom("div", "bar"), ...x);
  const when = (t) => new Date(t * 1000).toLocaleString(locale(), { hour12: false });
  const btn = (s, fn, cls = "") => {
    const b = dom("button", cls, t(s));
    b.type = "button";
    b.onclick = async () => {
      warn.textContent = "";
      try {
        await fn();
      } catch (e) {
        warn.textContent = t(e.message) || t("本地记忆服务暂不可用");
      }
    };
    return b;
  };
  const ask = async (op, opts = {}) => {
    const r = await window.localProjectMemory({ op, ...opts });
    if (r.error) throw Error(t(r.error));
    return r;
  };
  const needsLink = (p) => !["正常", "已归档", "已移除", "已解除"].includes(p.state);
  const project = (id) => {
    const p = data.projects.find((x) => x.id === id);
    return p ? pretty(p) : id ? t("历史项目") : t("全局");
  };
  const opts = () => [["", t("全局")], ...data.projects.map((p) => [p.id, pretty(p)])];
  // The same IDs and icons as T3's folder rows, including collapsed groups.
  // No name matching: duplicate names and renamed projects remain independent.
  const pretty = (p) => (p.title === "No project" ? t("无项目") : p.folder);
  let moreOpen = false;
  function sidebarProjects() {
    const remaining = new Map(data.projects.map((p) => [p.t3, p])),
      visible = [];
    for (const row of document.querySelectorAll("button[data-memory-projects]")) {
      let ids;
      try {
        ids = JSON.parse(row.dataset.memoryProjects);
      } catch {
        continue;
      }
      const label = row.querySelector("span.truncate");
      for (const id of ids) {
        const p = remaining.get(id);
        if (!p) continue;
        remaining.delete(id);
        const icon = row.firstElementChild !== label ? row.firstElementChild : null;
        visible.push({ p, icon, name: (ids.length === 1 && label?.textContent) || pretty(p) });
      }
    }
    const rest = [...remaining.values()].map((p) => ({ p, name: pretty(p) }));
    return visible.length ? { visible, rest } : { visible: rest, rest: [] };
  }
  function projectMenu() {
    const { visible, rest } = sidebarProjects();
    const counts = new Map();
    for (const r of data.notes)
      if (!["回收站", "归档"].includes(r.state)) counts.set(r.pid, 1 + (counts.get(r.pid) || 0));
    function choice({ p, name, icon }) {
      const active = tab === "项目" && scope === p.id && !detail;
      const button = btn(
        "",
        () => {
          scope = p.id;
          go("项目");
        },
        "project-pick" + (active ? " selected" : ""),
      );
      button.dataset.memoryId = p.id;
      button.setAttribute("aria-pressed", String(active));
      button.title = name + " · " + p.root + " · " + t(p.state);
      const mark = dom("span", "project-mark");
      if (icon) mark.append(icon.cloneNode(true));
      else mark.textContent = name.slice(0, 2);
      const label = dom("span", "project-label", name);
      const num = dom("span", "project-count", String(counts.get(p.id) || 0));
      num.title = t("未归档的项目记忆数");
      button.append(mark, label);
      if (data.activeProject === p.t3) {
        const current = dom("span", "project-current");
        current.title = t("当前对话所在项目");
        button.append(current);
      }
      if (needsLink(p)) button.append(dom("span", "muted", "!"));
      button.append(num);
      return button;
    }
    const menu = dom("div", "project-list");
    menu.append(...visible.map(choice));
    if (rest.length) {
      const extra = dom("details");
      extra.open = moreOpen || (tab === "项目" && rest.some((x) => x.p.id === scope));
      extra.ontoggle = () => {
        if (extra.isConnected) moreOpen = extra.open;
      };
      extra.append(dom("summary", "", t("其他项目") + " · " + rest.length), ...rest.map(choice));
      menu.append(extra);
    }
    nav.append(menu);
  }
  function projectHead(p) {
    const title = dom("strong", "project-heading", pretty(p));
    const intro = dom("div", "project-head");
    const output = dom("div", "try-out"),
      sample = dom("input");
    sample.maxLength = 1400;
    sample.placeholder = t("输入一句你可能会问的问题");
    sample.setAttribute("aria-label", t("预览问题"));
    sample.style.flex = "1";
    const show = async () => {
      const r = await ask("preview", { pid: p.id, q: sample.value });
      output.replaceChildren(
        muted(
          pick(
            "预计提供 " + r.count + " 条 · 约 " + r.tokens + " token",
            "Notes to include: " + r.count + " · ~" + r.tokens + " tokens",
          ),
        ),
        body(r.text || t("没有匹配的记忆")),
      );
    };
    const run = btn("预览", show, "primary");
    sample.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) run.click();
    };
    const panel = dom("div", "try-panel");
    panel.hidden = true;
    const toggle = iconBtn("预览", "加载预览", () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
      if (!panel.hidden) sample.focus();
    });
    toggle.setAttribute("aria-expanded", "false");
    panel.append(
      muted(t("按新对话预览，会包含适用的全局记忆。只在本机计算，不调用模型，不计入使用统计。")),
      bar(sample, run),
      output,
    );
    const path = muted(p.root + (p.state === "正常" ? "" : " · " + t(p.state)));
    path.classList.add("path");
    const status = signals(p);
    if (data.activeProject === p.t3) status.prepend(muted(t("当前对话所在项目")));
    intro.append(bar(title, toggle), path, status, panel);
    main.append(intro);
  }
  function select(entries, value, cb) {
    const s = dom("select");
    for (const option of entries) {
      const [v, label] = Array.isArray(option) ? option : [option, t(option)];
      s.add(new Option(label, v));
    }
    s.value = value;
    s.onchange = () => cb?.(s.value);
    return s;
  }
  function check(text, v, fn) {
    const box = dom("input");
    box.type = "checkbox";
    box.checked = !!v;
    box.onchange = async () => {
      try {
        await fn(box.checked);
      } catch (e) {
        box.checked = !box.checked;
        warn.textContent = e.message;
      }
    };
    return add(dom("label"), box, dom("span", "", text));
  }
  const stateLabel = (s) =>
    s === "禁用" ? pick(s, "Disabled") : s === "归档" ? t("已归档") : t(s);
  const card = (...els) => add(dom("section", "card"), ...els);
  const body = (s) => dom("div", "body", s);
  const go = (t) => {
    tab = t;
    query = kindFilter = stateFilter = "";
    detail = null;
    render();
  };
  const load = async () => {
    const loaded = await ask("view", { thread: thread() });
    if (!dialog.open) return;
    data = loaded;
    awLanguage.use(data.config.language);
    if (initial && !detail) {
      const p = data.projects.find((x) => x.t3 === data.activeProject);
      if (p) {
        tab = "项目";
        scope = p.id;
      }
    }
    initial = false;
    render();
    refresh();
  };
  async function update(arg) {
    await ask("save", arg);
    detail = null;
    await load();
  }
  const simple = (r, arg) => update({ id: r.id, rev: r.rev, ...arg });
  function editor(r = {}) {
    main.replaceChildren();
    main.scrollTop = 0;
    const p = select(opts(), r.pid ?? (tab === "全局" || scope === "*" ? "" : scope)),
      k = select(data.kinds, r.kind || "偏好"),
      st = select(
        data.states.map((x) => [x, stateLabel(x)]),
        r.state || "有效",
      );
    const ta = dom("textarea");
    ta.rows = 7;
    ta.maxLength = 2400;
    ta.placeholder = t("记录事实、适用条件或决定。请勿填入敏感信息。");
    ta.value = r.body || "";
    let pin = !!r.pin,
      share = !!r.share;
    const field = (label, x) => add(dom("label", "", label), x);
    const form = add(
      dom("div", "form-grid"),
      field(t("作用范围"), p),
      field(t("记忆类别"), k),
      field(t("状态"), st),
    );
    main.append(
      bar(
        dom("strong", "project-heading", r.id ? t("编辑记忆") : t("新增记忆")),
        btn("返回", render),
      ),
      form,
      ta,
      check(t("优先加载（仍受预算限制）"), pin, (v) => (pin = v)),
      check(t(data.kinds.includes("科研知识")
        ? "允许其他项目按需检索此条科研知识、实验结论或失败经验"
        : "允许其他项目按需检索此条项目知识、验证结论或失败经验"), share, (v) => (share = v)),
      bar(
        btn(
          "保存",
          async () => {
            await update({
              id: r.id,
              rev: r.rev,
              body: ta.value,
              kind: k.value,
              pid: p.value,
              state: st.value,
              pin,
              share,
            });
            scope = p.value || "*";
            go(
              st.value === "归档"
                ? "已归档"
                : st.value === "回收站"
                  ? "回收站"
                  : p.value
                    ? "项目"
                    : "全局",
            );
          },
          "primary",
        ),
        btn("取消", render),
      ),
    );
    if (r.id) main.append(muted(pick("来源 · ", "Source · ") + t(r.source) + " · " + t(r.agent)));
    ta.focus();
  }
  function note(r) {
    const kind = dom("span", "tag", t(r.kind));
    kind.style.setProperty(
      "--tone",
      r.kind === "规则"
        ? "var(--lilac)"
        : r.kind === "索引" || r.kind === "环境"
          ? "var(--blue)"
          : r.kind === "失败经验"
            ? "var(--amber)"
            : "var(--pine)",
    );
    const state = dom("span", "", r.state === "有效" ? t("已启用") : stateLabel(r.state));
    if (["待确认", "冲突"].includes(r.state)) state.classList.add("paused");
    const title = bar(kind);
    title.classList.add("meta");
    if (tab !== "项目" || scope !== r.pid || detail)
      title.append(dom("span", "", project(r.pid)));
    if (r.pin) title.append(add(dom("span", "pin"), glyph("优先"), t("优先")));
    title.append(dom("span", "headspace"), state, dom("span", "", "v" + r.rev));
    const source = dom("div", "subpanel");
    source.hidden = true;
    const actions = bar(
      iconBtn("待确认", "历史", async () => {
        const vs = await ask("versions", { id: r.id });
        main.replaceChildren(bar(dom("strong", "", t("历史版本")), btn("返回", render)));
        if (!vs.length) main.append(muted(t("还没有旧版本")));
        vs.forEach((v) =>
          main.append(
            card(
              muted("v" + v.rev + " · " + when(v.ts)),
              body(v.body),
              btn("恢复该版本", () => simple(r, { restore: v.rev })),
            ),
          ),
        );
        main.scrollTop = 0;
      }),
    );
    const evidence = add(
      dom("span", "evidence"),
      glyph("记录"),
      pick("自动提供 " + r.loads + " 次", "Deliveries: " + r.loads),
    );
    evidence.title = t("仅统计本地服务返回当前版本的次数，不代表模型采纳了内容");
    const extra = iconBtn("详情", "详情", () => {
      source.hidden = !source.hidden;
      extra.setAttribute("aria-expanded", String(!source.hidden));
      if (!source.hidden) source.scrollIntoView({ block: "nearest" });
    });
    extra.setAttribute("aria-expanded", "false");
    const tail = bar(
      evidence,
      iconBtn("编辑", "编辑", () => editor(r)),
      extra,
    );
    tail.classList.add("tail");
    const about = dom("div", "", t(r.agent) + " · " + when(r.ts) + " · " + t(r.source));
    source.append(
      about,
      muted(
        r.lastProvided
          ? pick("最近提供于 ", "Last delivered ") + when(r.lastProvided)
          : t("这个版本还没有自动提供记录。"),
      ),
    );
    if (r.share) source.append(muted(t("已允许跨项目检索")));
    if (r.state === "回收站")
      actions.append(
        btn("恢复", () => simple(r, { state: "待确认" })),
        btn(
          "永久删除",
          () =>
            confirm(t("删除本条及其修订历史？独立的原始文档、旧对话和既有备份会保留。")) &&
            simple(r, { purge: true }),
          "danger",
        ),
      );
    else {
      const changeState = btn(r.state === "有效" ? "禁用" : "确认启用", () =>
        simple(r, { state: r.state === "有效" ? "禁用" : "有效" }),
      );
      if (["待确认", "冲突"].includes(r.state)) tail.insertBefore(changeState, extra);
      else actions.append(changeState);
      actions.append(
        iconBtn("回收站", "移入回收站", () => simple(r, { state: "回收站" }), "danger"),
      );
    }
    source.append(actions);
    const context = [];
    if (r.kind === "当前任务" && r.turnTitle)
      context.push(muted(r.turnTitle + (r.turnNo ? pick(" · 第 " + r.turnNo + " 轮", " · Turn " + r.turnNo) : "")));
    return card(title, ...context, body(r.body), tail, source);
  }
  function render() {
    if (!data) return;
    const pos = [nav.scrollTop, nav.scrollLeft];
    main.replaceChildren();
    nav.replaceChildren();
    main.scrollTop = 0;
    auto.textContent = data.config.enabled ? t("本地服务已连接") : t("统一记忆已暂停");
    auto.className = "signal" + (data.config.enabled ? "" : " paused");
    const labels = { 全部: "全部记忆", 全局: "全局记忆", 项目: "所有项目" };
    function item(t) {
      const b = iconBtn(
        t,
        labels[t] || t,
        () => {
          scope = "*";
          go(t);
        },
        t === tab && !detail && (t !== "项目" || scope === "*") ? "selected" : "",
      );
      if (t === "待确认" || t === "冲突" || t === "项目关联") {
        const n = t === "项目关联"
          ? data.projects.filter(needsLink).length
          : data.notes.filter((r) => r.state === t).length;
        if (n) b.append(dom("span", "project-count", String(n)));
      }
      nav.append(b);
    }
    ["全部", "全局", "当前任务", "待确认", "冲突"].forEach(item);
    nav.append(dom("div", "nav-section", t("项目记忆")));
    projectMenu();
    item("项目");
    nav.append(dom("div", "nav-section", t("管理")));
    ["资料检索", "已归档", "回收站", "项目关联", "使用统计", "设置"].forEach(item);
    nav.scrollTop = pos[0];
    nav.scrollLeft = pos[1];
    const selected = nav.querySelector(".selected");
    if (selected) selected.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (detail) {
      const u = detail;
      main.append(
        bar(
          dom(
            "strong",
            "",
            pick("已提供的记忆 · 约 ", "Delivered notes · ~") +
              u.tokens +
              pick(" token", " tokens"),
          ),
          btn("返回", () => {
            detail = null;
            render();
          }),
        ),
        muted(
          t(u.agent) +
            " · " +
            when(u.ts) +
            pick(
              " · 记录本地服务返回的内容，不代表模型实际采纳。",
              " · The model may not have used every note.",
            ),
        ),
      );
      const refs = JSON.parse(u.refs);
      if (!refs.length)
        main.append(muted(pick(
          "本次没有引用单条记忆。估算用量可能来自检索提示或资料片段。",
          "No individual notes were referenced. The estimate can include search hints or excerpts.",
        )));
      for (const [id, v] of refs) {
        const r = data.notes.find((n) => n.id === id);
        if (r?.rev === v) main.append(note(r));
        else
          main.append(
            card(
              muted(
                pick("版本 v" + v + " 已更新或移除", "Version " + v + " changed or was removed"),
              ),
              btn("查看当时版本", async () => {
                const item = (await ask("versions", { id })).find((x) => x.rev === v);
                main.append(body(item?.body || t("旧版本不可用")));
              }),
            ),
          );
      }
      return;
    }
    if (tab !== "项目") {
      const title = dom("div", "project-head");
      title.append(dom("strong", "project-heading", t(labels[tab] || tab)));
      if (tab === "全部" || tab === "全局") title.append(signals());
      main.append(title);
    }
    if (tab === "设置") {
      const languages = select(
        [
          ...(data.canFollowT3 ? [["auto", pick("跟随 Agent Weave", "Follow Agent Weave")]] : []),
          ["en", "English"],
          ["zh-CN", "简体中文"],
        ],
        data.config.language || locale(),
      );
      languages.setAttribute("aria-label", pick("界面语言", "Language"));
      languages.onchange = async () => {
        languages.disabled = true;
        try {
          await ask("config", { values: { language: languages.value } });
          data.config.language = languages.value;
          awLanguage.use(languages.value);
          warn.textContent = "";
          render();
          refresh();
        } catch (error) {
          languages.value = data.config.language || locale();
          warn.textContent = error.message;
        } finally {
          languages.disabled = false;
        }
      };
      main.append(
        add(
          dom("label", "settings-line"),
          dom("span", "", pick("界面语言", "Language")),
          languages,
        ),
      );
      const labels = {
        enabled: "统一记忆系统",
        inject: "自动加载与按需查询",
        record: "自动记录工作与增量索引",
        organize: "归档同一对话的旧任务摘要",
        cross: "允许检索明确共享的跨项目工作经验",
        details: "在左下角显示本轮加载详情",
        history: "保留编辑历史",
        backup: "自动本地备份（7 日 / 4 周）",
      };
      for (const k in labels) {
        const row = check(t(labels[k]), data.config[k], async (v) => {
          await ask("config", { values: { [k]: v } });
          await load();
        });
        row.classList.add("settings-line");
        main.append(row);
      }
      main.append(
        card(
          body(
            t("加载的记忆会随问题发送给你所选的模型。开启自动记录后会在本机保存后续对话片段。"),
          ),
          muted(
            t(
              "关闭后不再注入新记录。已发送给模型的内容及既有会话不受影响。敏感词过滤始终开启，仍请勿录入凭据。",
            ),
          ),
          muted(
            t(
              "数据库为正本，Markdown 为导出副本。删除记忆不会删除独立的来源文件、历史聊天或备份。",
            ),
          ),
        ),
        card(
          bar(
            btn("立即备份", async () => {
              await ask("backup");
              await load();
            }),
            btn("更新索引并导出", async () => {
              await ask("sync");
              await load();
            }),
          ),
          muted(data.backupDir || "~/.agent-weave-desktop/memory/backups/"),
          body(data.backups.join("\n")),
        ),
      );
      return;
    }
    if (tab === "使用统计") {
      main.append(
        dom("strong", "", t("今日 · 本地时间")),
        body(
          pick(
            "新增或更新 " +
              data.today +
              " 条 · 本地资料 " +
              data.docs +
              " 份 · 可检索片段 " +
              data.indexed +
              " 条",
            "Notes changed: " +
              data.today +
              " · Documents: " +
              data.docs +
              " · Searchable excerpts: " +
              data.indexed,
          ),
        ),
        muted(t("仅估算共享记忆服务返回的文本，含手动检索。不会额外发起模型请求。")),
      );
      for (const s of data.stats)
        main.append(
          card(
            bar(
              dom("strong", "", t(s.agent)),
              muted(
                pick(
                  s.loads + " 次有内容 / " + s.calls + " 次查询 · 约 ",
                  s.loads + " hits / " + s.calls + " lookups · ~",
                ) +
                  s.tokens +
                  pick(" token", " tokens"),
              ),
            ),
          ),
        );
      main.append(body(t("最近加载")));
      for (const u of data.recent)
        main.append(
          btn(when(u.ts) + " · " + t(u.agent) + " · " + u.tokens, () => {
            detail = u;
            render();
          }),
        );
      return;
    }
    if (tab === "项目关联") {
      main.append(
        muted(
          t(
            "目录跟随 Agent Weave 名称。重新关联只改变记忆指向，请在 Agent Weave 同步更新工作路径。复制项目需要分配独立标识。",
          ),
        ),
      );
      const projects = [...data.projects].sort((a, b) => Number(needsLink(b)) - Number(needsLink(a)));
      for (const p of projects) {
        const x = card(
          bar(dom("strong", "", p.folder), muted(t(p.state) + " · " + t(p.mode))),
          body(p.root),
          muted(p.id),
        );
        const old = JSON.parse(p.aliases);
        if (old.length)
          x.append(
            muted(
              pick("曾用 · ", "Previous · ") + old.map((t) => t.title + " " + t.root).join(" / "),
            ),
          );
        x.append(
          btn(p.state === "已解除" ? "重新启用关联" : "暂停关联", async () => {
            await ask("resolve", { pid: p.id, pause: p.state !== "已解除" });
            await load();
          }),
        );
        if (p.mode === "标识") {
          const path = dom("input");
          path.value = p.root;
          path.style.flex = "1";
          x.append(
            bar(
              path,
              btn("核对并关联", async () => {
                await ask("resolve", { pid: p.id, path: path.value });
                await load();
              }),
            ),
          );
          const from = select(
            [["", t("选择知识来源")], ...opts().filter(([id]) => id && id !== p.id)],
            "",
          );
          x.append(
            bar(
              from,
              btn("继承为待确认", async () => {
                await ask("inherit", { old: from.value, pid: p.id });
                await load();
              }),
            ),
          );
        }
        main.append(x);
      }
      for (const d of data.duplicates) {
        const original = data.projects.find((p) => p.id === d.pid);
        if (!original || d.path === original.root) continue;
        const target = data.projects.find((p) => p.root === d.path) || original;
        main.prepend(
          card(
            body(t("重复标识") + " · " + d.path),
            btn("副本独立", async () => {
              if (confirm(t("给此副本分配独立 ID？原项目不变。"))) {
                await ask("resolve", { pid: target.id, path: d.path, split: true });
                await load();
              }
            }),
          ),
        );
      }
      return;
    }
    if (tab === "项目") {
      const p = data.projects.find((x) => x.id === scope);
      if (p) projectHead(p);
      else
        main.append(
          bar(dom("strong", "", t("全部项目记忆"))),
          muted(t("点击项目名称查看记忆，右侧数字表示未归档的条目数。")),
        );
    }
    const inp = dom("input");
    inp.type = "search";
    inp.placeholder = tab === "资料检索" ? t("搜索原始资料与对话片段") : t("搜索记忆与来源");
    inp.value = query;
    inp.style.flex = "1";
    const list = dom("div");
    let showUpdates = false;
    function show() {
      let folded = 0;
      list.replaceChildren();
      query = inp.value;
      const term = query.trim().toLowerCase();
      const match = data.notes.filter((r) => {
        if ((kindFilter && r.kind !== kindFilter) || (stateFilter && r.state !== stateFilter))
          return false;
        if (
          term &&
          ![r.body, r.source, t(r.kind), t(r.agent), project(r.pid)].some((x) =>
            x.toLowerCase().includes(term),
          )
        )
          return false;
        if (scope !== "*" && r.pid !== scope) return false;
        if (tab === "回收站") return r.state === "回收站";
        if (r.state === "回收站") return false;
        if (tab === "已归档") {
          if (r.state !== "归档") return false;
          if (!term && !kindFilter && !r.pin && r.kind === "索引" && r.agent === "本机索引" &&
              /^(资料已更新|Document updated) · /.test(r.body)) {
            folded++;
            return showUpdates;
          }
          return true;
        }
        if (r.state === "归档") return false;
        if (
          (tab === "全局" && r.pid) ||
          (tab === "项目" && !r.pid) ||
          (tab === "当前任务" && r.kind !== "当前任务") ||
          (["待确认", "冲突"].includes(tab) && tab !== r.state)
        )
          return false;
        return true;
      });
      if (tab === "当前任务")
        for (const r of data.running || [])
          if (scope === "*" || r.pid === scope)
            list.append(
              card(
                dom(
                  "strong",
                  "",
                  pick("执行中 · ", "Running · ") + project(r.pid) + " · " + r.agent,
                ),
                muted(
                  r.title +
                    pick(
                      " · 仅表示 Agent Weave 正在处理对话，不代表后台进程状态",
                      " · Agent Weave is processing this thread. Background tasks may differ.",
                    ),
                ),
              ),
            );
      list.append(muted(pick("共 " + match.length + " 条记忆", "Notes: " + match.length)));
      if (folded) list.append(btn(
        pick(showUpdates ? "收起自动索引记录" : "显示自动索引记录",
             showUpdates ? "Hide automatic index updates" : "Show automatic index updates") + " · " + folded,
        () => { showUpdates = !showUpdates; show(); },
        "quiet",
      ));
      if (!match.length && list.childElementCount === 1) {
        const filtered = !!(query || kindFilter || stateFilter);
        const msg = filtered
          ? t("没有符合条件的记忆")
          : tab === "项目"
            ? t("此项目暂无独立记忆")
            : tab === "待确认"
              ? t("暂无需要确认的记忆")
              : t("暂无记录");
        const empty = add(dom("div", "empty"), glyph(filtered ? "资料检索" : "记忆"), msg);
        if (filtered)
          empty.append(
            dom("br"),
            btn("清空筛选", () => go(tab), "quiet"),
          );
        else if (tab === "项目")
          empty.append(
            dom("br"),
            btn("＋ 新增项目记忆", () => editor(), "quiet"),
          );
        list.append(empty);
      }
      let offset = 0;
      function more() {
        match.slice(offset, offset + 40).forEach((r) => list.append(note(r)));
        offset += 40;
        if (offset < match.length) {
          const next = btn("加载更多", () => {
            next.remove();
            more();
          });
          list.append(next);
        }
      }
      more();
    }
    const filter = select([["*", t("所有范围")], ...opts()], scope, (v) => {
      scope = v;
      if (tab !== "资料检索") show();
    });
    const search = async () => {
      const results = await ask("search", { q: inp.value, pid: scope === "*" ? null : scope });
      list.replaceChildren(
        muted(
          pick(
            "本地证据 · " + results.length + " 条匹配 · 不自动注入原文",
            "Local matches: " + results.length + " · Source text stays out of prompts",
          ),
        ),
      );
      for (const r of results)
        list.append(
          card(
            muted(project(r.pid) + " / " + r.ref),
            body(r.snippet),
            btn("提取为候选", () =>
              editor({
                body: r.snippet, pid: r.pid, state: "待确认",
                kind: data.kinds.includes("科研知识") ? "科研知识" : "项目知识",
              }),
            ),
          ),
        );
    };
    inp.setAttribute("aria-label", inp.placeholder);
    filter.setAttribute("aria-label", t("范围"));
    const line = bar(add(dom("div", "searchbox"), glyph("资料检索"), inp));
    line.classList.add("tools");
    if (!["全局", "项目"].includes(tab)) line.append(filter);
    if (tab !== "资料检索") {
      const kind = select([["", t("全部类别")], ...data.kinds], kindFilter, (v) => {
        kindFilter = v;
        show();
      });
      kind.setAttribute("aria-label", t("类别"));
      line.append(kind);
      if (["全部", "项目", "全局", "当前任务"].includes(tab)) {
        const st = select(
          [
            ["", t("全部状态")],
            ["有效", t("已启用")],
            "待确认",
            "冲突",
            ["禁用", stateLabel("禁用")],
          ],
          stateFilter,
          (v) => {
            stateFilter = v;
            show();
          },
        );
        st.setAttribute("aria-label", t("状态"));
        line.append(st);
      }
    }
    if (tab === "资料检索") {
      const b = btn("检索", search);
      line.append(b);
      inp.onkeydown = (e) => {
        if (e.key === "Enter") b.click();
      };
    } else {
      inp.oninput = show;
      show();
    }
    main.append(line, list);
  }
  add(dialog, top, warn, add(dom("div", "wrap"), nav, main));
  function header() {
    dialog.lang = root.lang = locale();
    dialog.setAttribute("aria-label", t("本地记忆管理"));
    top.replaceChildren(
      add(dom("span", "brand"), glyph("记忆")),
      dom("strong", "", t("记忆管理")),
      auto,
      dom("span", "headspace"),
      iconBtn("刷新", "刷新", load, "quiet"),
      iconBtn("新增", "新增记忆", () => editor(), "primary"),
      iconBtn("关闭", "", () => dialog.close(), "quiet"),
    );
  }
  dialog.addEventListener("close", () => {
    detail = null;
    query = "";
    data = null;
    main.replaceChildren();
  });
  async function open(u = null) {
    detail = u;
    initial = true;
    query = kindFilter = stateFilter = "";
    warn.textContent = "";
    if (!dialog.open) dialog.showModal();
    await load();
  }
  const entry = btn("", () => {
    tab = "全部";
    scope = "*";
    return open();
  });
  const count = dom("small");
  function updateEntry() {
    header();
    entry.replaceChildren(glyph("记忆"), dom("span", "", t("记忆管理")), count);
  }
  window.addEventListener("aw-language-change", updateEntry);
  updateEntry();
  const foot = btn("", () => open(current), "hint");
  foot.style.display = "none";
  root.append(entry, foot);
  async function refresh() {
    if (loading) return;
    loading = true;
    try {
      const r = await ask("status", { thread: thread() });
      if (!dialog.open) awLanguage.use(r.language);
      count.textContent = !r.enabled
        ? t("已暂停")
        : r.pending
          ? pick("提醒 ", "Alerts ") + r.pending
          : "";
      count.title = r.pending && r.enabled
        ? pick("查看待确认记忆、冲突和项目关联", "Review pending notes, conflicts and project links")
        : "";
      current = r.latest;
      const refs = current && JSON.parse(current.refs).length;
      foot.style.display = current ? "flex" : "none";
      foot.textContent = current
        ? (refs
            ? pick("本轮 · " + refs + " 条 · 约 ", "This turn · " + refs + " notes · ~")
            : pick("附加上下文 · 约 ", "Extra context · ~")) +
          current.tokens +
          pick(" token", " tokens")
        : "";
    } catch {
      count.title = "";
      count.textContent = t("离线");
      foot.style.display = "none";
    } finally {
      loading = false;
    }
  }
  function attach() {
    const f = document.querySelector('[data-sidebar="footer"]');
    if (f && !root.isConnected) f.prepend(root);
  }
  document.head.append(css);
  document.body.append(dialog);
  attach();
  refresh();
  setInterval(attach, 1400);
  setInterval(() => {
    const { t, pick, locale } = awLanguage;
    if (!document.hidden) refresh();
  }, 6500);
  window.addEventListener("focus", refresh);
})();
