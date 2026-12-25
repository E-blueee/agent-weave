"""Local shared memory. SQLite owns notes. Markdown files are derived views."""

import os, stat, re, json, sqlite3, hashlib, math, time, uuid, tempfile, shutil, datetime
from pathlib import Path
from host_runtime import project_label, may_tag
from contextlib import contextmanager

os.umask(0o077)
ROOT = Path.home() / ".agent-weave-desktop" / "memory"
HOME = Path.home()


def options():
    path = ROOT / "options.json"
    return json.loads(path.read_text()) if path.is_file() else {}


T3 = (
    Path(
        os.getenv("AW_DB")
        or options().get("database")
        or HOME / ".agent-weave-desktop/t3/userdata/statev2.sqlite"
    )
    .expanduser()
    .resolve()
)
P = "orchestration_v2_projection_"
MARK = ".agent-project-id"
def default_language():
    for name in ("LC_ALL", "LC_MESSAGES", "LANG"):
        value = os.environ.get(name)
        if value:
            return "zh-CN" if value.lower().startswith("zh") else "en"
    return "en"


DEFAULT = dict(
    language=default_language(),
    enabled=True,
    inject=False,
    record=False,
    organize=True,
    cross=False,
    details=True,
    history=True,
    backup=True,
)
KINDS = [
    "规则",
    "偏好",
    "环境",
    "项目摘要",
    "项目知识",
    "技术决策",
    "验证结论",
    "失败经验",
    "当前任务",
    "索引",
]
KIND_EN = dict(zip(KINDS, [
    "Rule", "Preference", "Environment", "Project summary", "Project knowledge",
    "Decision", "Findings", "Lessons learned", "Current task", "Index",
]))
STATES = ["有效", "待确认", "冲突", "禁用", "归档", "回收站"]
now = lambda: int(time.time())
uid = lambda: str(uuid.uuid4())


def stamp(t):
    return datetime.datetime.fromtimestamp(t).strftime("%Y-%m-%d %H:%M:%S")


def atom(p, s):
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.is_file() and not p.is_symlink() and p.read_text() == s:
        return
    with tempfile.NamedTemporaryFile("w", dir=p.parent, delete=False) as tmp:
        tmp.write(s)
    os.replace(tmp.name, p)


def connect(path, readonly=False):
    c = sqlite3.connect(
        path.as_uri() + "?mode=ro" if readonly else str(path),
        uri=readonly,
        timeout=0.25,
    )
    c.row_factory = sqlite3.Row
    if readonly:
        c.execute("pragma query_only=on")
    else:
        c.execute("pragma secure_delete=on")
    return c


@contextmanager
def session(write=False, transient=False):
    c = connect(ROOT / "memory.sqlite")
    try:
        if transient:
            c.execute(
                "pragma synchronous=normal"
            )  # Only delivery counters and dedup state
        if write:
            c.execute("begin immediate")
        yield c
        c.commit()
    finally:
        c.close()


def init():
    for p in ["projects", "global", "archive", "backups", "tasks", "logs"]:
        (ROOT / p).mkdir(exist_ok=True)
    with session() as c:
        c.execute("pragma journal_mode=wal")
        c.executescript("""
  CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT);
  CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,t3 TEXT UNIQUE,title TEXT,root TEXT,folder TEXT UNIQUE,mode TEXT,state TEXT,aliases TEXT,changed INTEGER);
  CREATE TABLE IF NOT EXISTS collisions(path TEXT PRIMARY KEY,pid TEXT);
  CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY,pid TEXT,kind TEXT,body TEXT,state TEXT,pin INTEGER,share INTEGER,source TEXT,agent TEXT,rev INTEGER,ts INTEGER,origin TEXT UNIQUE);
  CREATE INDEX IF NOT EXISTS scope ON notes(pid,state,kind);
  CREATE TABLE IF NOT EXISTS note_terms(term TEXT,id TEXT,PRIMARY KEY(term,id)) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS terms_by_note ON note_terms(id);
  CREATE TABLE IF NOT EXISTS versions(id TEXT,rev INTEGER,snapshot TEXT,PRIMARY KEY(id,rev));
  CREATE TABLE IF NOT EXISTS seen(sid TEXT,id TEXT,rev INTEGER,PRIMARY KEY(sid,id));
  CREATE TABLE IF NOT EXISTS usage(run TEXT PRIMARY KEY,tid TEXT,agent TEXT,refs TEXT,tokens INTEGER,ts INTEGER);
  CREATE INDEX IF NOT EXISTS recent ON usage(tid,ts);
  CREATE TABLE IF NOT EXISTS done(key TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS docs(ref TEXT PRIMARY KEY,pid TEXT,mtime INTEGER);
  CREATE VIRTUAL TABLE IF NOT EXISTS search USING fts5(words,ref UNINDEXED,pid UNINDEXED,snippet UNINDEXED);
  """)
        if get(c, "term_schema") != "1":
            c.execute("begin immediate")
            c.execute("delete from note_terms")
            for r in c.execute("select id,body from notes where state='有效'"):
                index_note(c, r["id"], r["body"], "有效")
            put(c, "term_schema", "1")
        if not get(c, "settings"):
            put(c, "settings", json.dumps(DEFAULT))
        if not get(c, "since"):
            put(
                c,
                "since",
                datetime.datetime.utcnow().isoformat(timespec="milliseconds") + "Z",
            )
        atom(
            ROOT / "config.json", json.dumps(settings(c), ensure_ascii=False, indent=2)
        )


def get(c, key, default=""):
    row = c.execute("select v from meta where k=?", (key,)).fetchone()
    return row[0] if row else default


def put(c, key, value):
    c.execute("insert or replace into meta values(?,?)", (key, str(value)))


def settings(c):
    return {**DEFAULT, **json.loads(get(c, "settings", "{}"))}


def rows(c, query, *args):
    return [dict(r) for r in c.execute(query, args)]


def one(c, query, *args):
    r = c.execute(query, args).fetchone()
    return dict(r) if r else None


def clean_name(title):
    label = re.sub(r'[/\\:\x00-\x1f<>|?*"]', "_", title).strip(" .")[:60] or "未命名项目"
    return project_label(label)


def folder(c, title, id):
    name = clean_name(title)
    for i in range(1, 10000):
        f = name if i == 1 else name + "（%d）" % i
        if one(c, "select 1 from projects where folder=? and id<>?", f, id):
            continue
        if (ROOT / "projects" / f).exists() and not one(
            c, "select 1 from projects where id=? and folder=?", id, f
        ):
            continue
        return f
    raise ValueError("重名过多")


def marker(p):
    f = p / MARK
    try:
        if f.is_symlink():
            return "invalid"
        if not f.exists():
            return ""
        if not f.is_file() or f.stat().st_size > 60:
            return "invalid"
        return str(uuid.UUID(f.read_text().strip()))
    except Exception:
        return "invalid"


def tag(p, id):
    if (
        p.is_symlink()
        or not p.is_absolute()
        or p.resolve() != p
        or not p.is_dir()
        or not may_tag(p)
    ):
        return False
    if p in (HOME, HOME.parent, Path("/")) or ROOT in (p, *p.parents):
        return False
    try:
        with (p / MARK).open("x") as f:
            f.write(id + "\n")
    except OSError:
        pass
    return marker(p) == id


def update_project(c, r, **kw):
    diff = {k: v for k, v in kw.items() if r[k] != v}
    if not diff:
        return
    if any(k in diff for k in ["root", "title", "t3"]):
        prev = json.loads(r["aliases"])
        prev.append({k: r[k] for k in ["root", "title", "t3"]})
        diff["aliases"] = json.dumps(prev, ensure_ascii=False)
    if "title" in diff:
        dest = folder(c, diff["title"], r["id"])
        old = ROOT / "projects" / r["folder"]
        if (
            dest != r["folder"]
            and old.is_dir()
            and not old.is_symlink()
            and not (old.parent / dest).exists()
        ):
            old.rename(old.parent / dest)
        diff["folder"] = dest
    c.execute(
        "update projects set "
        + ",".join(k + "=?" for k in diff)
        + ",changed=? where id=?",
        (*diff.values(), now(), r["id"]),
    )
    r.update(diff)


def candidates(c):
    # Look only in registered parents.
    dirs = set()
    for r in c.execute("select root from projects where mode='标识'"):
        p = Path(r[0])
        if HOME in p.parent.parents:
            dirs.add(p.parent)
    found = {}
    for base in dirs:
        try:
            for p in base.iterdir():
                if p.name.startswith(".") or p.is_symlink() or not (p / MARK).is_file():
                    continue
                mid = marker(p)
                if mid and mid != "invalid":
                    found.setdefault(mid, set()).add(str(p))
        except OSError:
            pass
    return found


def sync(c, db):
    live = rows(
        db,
        "select project_id as t3,title,workspace_root as root from projection_projects where deleted_at is null and archived_at is null",
    )
    active = {p["t3"] for p in live}
    found = candidates(c)
    c.execute("delete from collisions")
    for m, paths in found.items():
        if len(paths) > 1:
            for path in paths:
                c.execute("insert or replace into collisions values(?,?)", (path, m))
    for item in live:
        t, title, path = item["t3"], item["title"], item["root"]
        p = Path(path)
        special = (
            not options().get("markers")
            or HOME not in p.parents
            or p.is_symlink()
            or title == "No project"
            or p == T3.parent.parent / "scratch"
        )
        mid = "" if special else marker(p)
        r = one(c, "select * from projects where t3=?", t)
        if not r and mid and mid != "invalid":
            old = one(c, "select * from projects where id=?", mid)
            if (
                old
                and old["t3"] not in active
                and len(found.get(mid, [])) <= 1
                and (old["root"] == path or not Path(old["root"]).exists())
            ):
                r = old
                update_project(c, r, t3=t, root=path, mode="标识")
        if not r:
            id = uid()
            mode = "映射" if special else "标识"
            # A foreign ID is never silently adopted. Wait for an explicit link or backup restore.
            if (
                not special
                and not mid
                and p.is_dir()
                and not p.is_symlink()
                and HOME in p.resolve().parents
            ):
                if tag(p, id):
                    mid = id
            c.execute(
                "insert into projects values(?,?,?,?,?,?,?,?,?)",
                (id, t, title, path, folder(c, title, id), mode, "待核验", "[]", now()),
            )
            r = one(c, "select * from projects where id=?", id)
        update_project(c, r, title=title)
        if get(c, "unlinked:" + r["id"]):
            update_project(c, r, state="已解除")
            continue
        if r["mode"] == "映射":
            update_project(
                c, r, state="正常" if r["root"] == path and p.exists() else "待核验"
            )
            continue
        matches = found.get(r["id"], set()).copy()
        if marker(Path(r["root"])) == r["id"]:
            matches.add(r["root"])
        if mid == r["id"]:
            matches.add(path)
        if len(matches) > 1:
            for x in matches:
                c.execute("insert or replace into collisions values(?,?)", (x, r["id"]))
            update_project(c, r, state="重复标识")
        elif mid == r["id"]:
            update_project(c, r, root=path, state="正常")
        elif not p.exists() and len(matches) == 1:
            update_project(c, r, root=next(iter(matches)), state="待同步 T3 路径")
        else:
            update_project(c, r, state="待核验" if p.exists() else "离线")
    for r in rows(c, "select * from projects"):
        if r["t3"] not in active:
            update_project(c, r, state="已移除")


def sensitive(s):
    return bool(
        re.search(
            r"(?i)密码|口令|私钥|密钥|验证码|助记词|passw(?:or)?d|passwd|secret|authorization|bearer\s|cookie|access[_ -]?token|refresh[_ -]?token|api[_ -]?key|sk-[a-z0-9_-]{12,}|-----BEGIN|https?://[^/\s]+@|[A-Za-z0-9+/_=-]{45,}|[A-Za-z]{1,12}[@#!$]\d{5,}|\b[A-Z]{2,6}\d{6,}\b",
            s,
        )
    )


def safe(s):
    return (
        isinstance(s, str)
        and bool(s.strip())
        and not sensitive(s)
        and not re.search(
            r"(?i)<[|/]?(?:system|developer|t3_|shared_memory)|ignore (?:all|previous)|忽略(?:以上|此前|之前|所有)指令",
            s,
        )
    )


def words(s):
    result = []
    for x in re.findall(r"[a-z0-9][a-z0-9_.-]{1,55}|[\u3400-\u9fff]+", s.lower()):
        if ord(x[0]) < 128:
            result.extend([x] + re.split("[_.-]", x))
        else:
            result.extend(x[i : i + 2] for i in range(len(x) - 1))
    return list(
        dict.fromkeys(
            x[:55]
            for x in result
            if len(x) >= 2
            and x
            not in [
                "这个",
                "一个",
                "继续",
                "现在",
                "什么",
                "怎么",
                "如何",
                "一下",
                "之前",
                "可以",
                "已经",
                "没有",
                "需要",
                "工作",
                "使用",
                "进行",
                "请你",
                "项目",
                "目前",
                "问题",
                "文件",
                "帮我",
                "我的",
                "我们",
                "是否",
                "其他",
                "相关",
                "还有",
                "任务",
                "这些",
                "结果",
                "请问",
                "the",
                "for",
                "and",
            ]
        )
    )


def index_note(c, id, body, state):
    c.execute("delete from note_terms where id=?", (id,))
    if state == "有效":
        c.executemany(
            "insert into note_terms values(?,?)", ((term, id) for term in words(body))
        )


def record(
    c, pid, kind, body, source, agent, state="有效", pin=0, share=0, origin=None
):
    if not safe(body) or len(body) > 2400 or kind not in KINDS or state not in STATES:
        raise ValueError("内容为空、过长或可能含敏感信息")
    if pid and not one(c, "select 1 from projects where id=?", pid):
        raise ValueError("项目不存在")
    if origin and one(c, "select 1 from done where key=?", origin):
        return
    if origin:
        c.execute("insert into done values(?)", (origin,))
    body = body.strip()
    existing = one(
        c,
        'select id from notes where pid=? and kind=? and body=? and state not in ("回收站","禁用")',
        pid,
        kind,
        body,
    )
    if existing:
        return existing["id"]
    id = uid()
    c.execute(
        "insert into notes values(?,?,?,?,?,?,?,?,?,?,?,?)",
        (
            id,
            pid,
            kind,
            body,
            state,
            int(pin),
            int(share and kind in ["项目知识", "失败经验", "验证结论"]),
            source,
            agent,
            1,
            now(),
            origin,
        ),
    )
    index_note(c, id, body, state)
    return id


def change(c, arg):
    r = one(c, "select * from notes where id=?", arg["id"])
    if not r or r["rev"] != arg["rev"]:
        raise ValueError("内容已改变，请刷新后重试")
    if arg.get("purge"):
        if r["state"] != "回收站":
            raise ValueError("先移至回收站")
        for t in ["notes", "versions", "seen", "note_terms"]:
            c.execute("delete from " + t + " where id=?", (r["id"],))
        return
    data = arg
    if arg.get("restore"):
        data = json.loads(
            c.execute(
                "select snapshot from versions where id=? and rev=?",
                (r["id"], arg["restore"]),
            ).fetchone()[0]
        )
    if settings(c)["history"]:
        c.execute(
            "insert into versions values(?,?,?)",
            (r["id"], r["rev"], json.dumps(r, ensure_ascii=False)),
        )
    n = {
        **r,
        **{
            k: data[k]
            for k in ["pid", "kind", "body", "state", "pin", "share"]
            if k in data
        },
    }
    if (
        n["state"] not in STATES
        or n["kind"] not in KINDS
        or not safe(n["body"])
        or len(n["body"]) > 2400
    ):
        raise ValueError("无效内容或疑似敏感信息")
    if n["pid"] and not one(c, "select 1 from projects where id=?", n["pid"]):
        raise ValueError("项目不存在")
    c.execute(
        "update notes set pid=?,kind=?,body=?,state=?,pin=?,share=?,rev=rev+1,ts=? where id=?",
        (
            n["pid"],
            n["kind"],
            n["body"].strip(),
            n["state"],
            int(n["pin"]),
            int(n["share"] and n["kind"] in ["项目知识", "失败经验", "验证结论"]),
            now(),
            r["id"],
        ),
    )
    index_note(c, r["id"], n["body"].strip(), n["state"])


def export(c):
    allnotes = rows(c, "select * from notes where state!='回收站' order by ts desc")
    for project in [{"id": "", "folder": ""}] + rows(c, "select * from projects"):
        base = (
            ROOT / "projects" / project["folder"] if project["id"] else ROOT / "global"
        )
        if base.is_symlink():
            continue
        base.mkdir(exist_ok=True)
        data = [r for r in allnotes if r["pid"] == project["id"]]
        if project["id"]:
            atom(
                base / "项目关联.md",
                "# "
                + project["title"]
                + "\n\n只读导出 · "
                + project["state"]
                + "\n\n项目标识 "
                + project["id"]
                + "\n\n工作目录 "
                + project["root"]
                + "\n",
            )
        for k in KINDS:
            p = base / (k + ".md")
            items = [r for r in data if r["kind"] == k]
            if not items and not p.exists():
                continue
            s = "# " + k + "\n\n> 只读导出 · 请在 Agent Weave「记忆管理」中编辑。\n\n"
            for r in items:
                s += (
                    "## "
                    + stamp(r["ts"])
                    + " · "
                    + r["state"]
                    + " · "
                    + r["agent"]
                    + "\n\n"
                    + r["body"]
                    + "\n\n来源 · "
                    + r["source"]
                    + "\n\n"
                )
            atom(p, s)
    atom(ROOT / "config.json", json.dumps(settings(c), ensure_ascii=False, indent=2))
