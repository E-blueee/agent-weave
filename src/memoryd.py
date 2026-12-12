from engine import *
import socketserver, threading, sys, signal, socket, logging
from logging.handlers import RotatingFileHandler

SOCK = str(ROOT / "service.sock")


def client(arg):
    with socket.socket(socket.AF_UNIX) as s:
        s.settimeout(5)
        s.connect(SOCK)
        s.sendall(json.dumps(arg).encode() + b"\n")
        r = json.loads(s.makefile("rb").readline())
        if "error" in r:
            raise ValueError(r["error"])
        return r


def backup(manual=False):
    dst = ROOT / "backups"
    date = datetime.date.today()
    targets = (
        [("manual-" + str(time.time_ns()))]
        if manual
        else ["day-" + str(date), "week-" + date.strftime("%G-%V")]
    )
    for i in targets:
        p = dst / (i + ".sqlite")
        if p.exists():
            continue
        tmp = p.with_suffix(".tmp")
        with closing(connect(ROOT / "memory.sqlite", True)) as c, closing(
            connect(tmp)
        ) as d:
            c.backup(d)
        os.replace(tmp, p)
    for prefix, n in [("day-", 7), ("week-", 4)]:
        for p in sorted(dst.glob(prefix + "*.sqlite"))[:-n]:
            p.unlink()


def running(c):
    try:
        with closing(connect(T3, True)) as db:
            active = rows(
                db,
                f"select r.provider_instance_id as agent,r.requested_at,t.project_id,t.title from {P}runs r join {P}threads t using(thread_id) where r.status in ('running','starting','waiting') and t.deleted_at is null",
            )
            return [
                dict(
                    agent=x["agent"],
                    pid=p["id"],
                    title=snippet(x["title"], 64) if safe(x["title"]) else "进行中",
                )
                for x in active
                for p in rows(c, "select id from projects where t3=?", x["project_id"])
            ]
    except sqlite3.Error:
        return []


def view(c, arg):
    cfg = settings(c)
    t = arg.get("thread", "")
    today = now() - int(
        time.time()
        - datetime.datetime.now()
        .replace(hour=0, minute=0, second=0, microsecond=0)
        .timestamp()
    )
    result = {
        "config": cfg,
        "kinds": KINDS,
        "states": STATES,
        "projects": rows(c, "select * from projects order by title"),
        "duplicates": rows(c, "select * from collisions"),
        "notes": rows(
            c, "select * from notes order by pin desc,ts desc,rowid desc limit 3000"
        ),
        "stats": rows(
            c,
            "select agent,count(*) as calls,sum(tokens) as tokens,sum(tokens>0) as loads from usage where ts>=? group by agent",
            today,
        ),
        "today": one(c, "select count(*) n from notes where ts>=?", today)["n"],
        "indexed": one(c, "select count(*) n from search")["n"],
        "docs": one(c, "select count(*) n from docs")["n"],
        "running": running(c),
        "recent": rows(
            c, "select * from usage where tokens>0 order by ts desc limit 30"
        ),
        "backups": [
            x.name for x in sorted((ROOT / "backups").glob("*.sqlite"), reverse=True)
        ][:18],
    }
    # Count only references to this exact revision; manual search has no refs.
    counts = {
        r[0]: (r[1], r[2])
        for r in c.execute("""
  select n.id,count(*),max(u.ts) from usage u join json_each(u.refs) j
  join notes n on n.id=json_extract(j.value,'$[0]') and n.rev=json_extract(j.value,'$[1]')
  where u.tokens>0 group by n.id""")
    }
    for r in result["notes"]:
        r["loads"], r["lastProvided"] = counts.get(r["id"], (0, None))
    if t:
        with closing(connect(T3, True)) as db:
            current = one(
                db,
                f"select project_id from {P}threads where thread_id=? and deleted_at is null",
                t,
            )
            if current:
                result["activeProject"] = current["project_id"]
    return result


def status(c, arg):
    cfg = settings(c)
    count = (
        one(c, "select count(*) n from notes where state in ('冲突','待确认')")["n"]
        + one(
            c,
            "select count(*) n from projects where state not in ('正常','已移除','已解除')",
        )["n"]
    )
    tid = arg.get("thread", "")
    latest = (
        one(
            c,
            "select * from usage where tid=? order by ts desc,rowid desc limit 1",
            tid,
        )
        if tid and cfg["enabled"] and cfg["details"]
        else None
    )
    return dict(
        enabled=cfg["enabled"],
        language=cfg["language"],
        pending=count,
        latest=latest if latest and latest["tokens"] else None,
    )


def resolve(c, db, a):
    r = one(c, "select * from projects where id=?", a["pid"])
    if r and "pause" in a:
        put(c, "unlinked:" + r["id"], "yes" if a["pause"] else "")
        sync(c, db)
        return
    if not r or r["mode"] == "映射":
        raise ValueError("请选择实际项目")
    path = Path(a.get("path") or r["root"]).expanduser()
    if (
        not path.is_absolute()
        or path.is_symlink()
        or not path.is_dir()
        or path.resolve() != path
        or path in (HOME, HOME.parent, Path("/"))
        or path.stat().st_uid != os.getuid()
    ):
        raise ValueError("须选择自己拥有的独立项目目录")
    mid = marker(path)
    if mid == "invalid":
        raise ValueError("标识异常，请手动核实")
    if a.get("split"):
        if not mid or not one(
            c, "select 1 from collisions where path=? and pid=?", str(path), mid
        ):
            raise ValueError("未发现已登记的重复副本")
        if one(c, "select 1 from projects where id=? and root=?", mid, str(path)):
            raise ValueError("请选择复制出的目录，不修改正本")
        if marker(path) != mid:
            raise ValueError("标识已变化")
        new = r["id"] if r["root"] == str(path) and mid != r["id"] else uid()
        atom(path / MARK, new + "\n")
        if new != r["id"]:
            title = path.name
            c.execute(
                "insert into projects values(?,?,?,?,?,?,?,?,?)",
                (
                    new,
                    "local:" + new,
                    title,
                    str(path),
                    folder(c, title, new),
                    "标识",
                    "已移除",
                    "[]",
                    now(),
                ),
            )
        if a.get("inherit"):
            inherit(c, mid, new)
    elif mid and mid != r["id"]:
        raise ValueError("属于另一个项目，拒绝覆盖原标识")
    elif marker(Path(r["root"])) == r["id"] and str(path) != r["root"]:
        raise ValueError("原目录仍存在，请先确认副本")
    elif tag(path, r["id"]):
        update_project(c, r, root=str(path))
    else:
        raise ValueError("无法恢复标识")
    sync(c, db)


def inherit(c, old, new):
    if not old or not new or old == new:
        raise ValueError("选择两个不同的项目")
    for r in rows(
        c,
        "select * from notes where pid=? and kind in ('项目知识','验证结论','失败经验') and state='有效'",
        old,
    ):
        record(
            c,
            new,
            r["kind"],
            r["body"],
            "继承 · " + r["id"],
            "用户",
            "待确认",
            origin="inherit:" + new + r["id"] + str(r["rev"]),
        )


def dispatch(a):
    op = a.get("op")
    if op == "backup":
        with mutex:
            backup(True)
        return {"ok": True}
    if op == "sync":
        maintain(True)
        return {"ok": True}
    edit = op in ("config", "save", "resolve", "inherit", "context")
    with session(edit, transient=op == "context") as c:
        if op == "preview":
            return preview(c, a)
        if op == "quota":
            from quotas import snapshot

            return snapshot()
        if op == "view":
            return view(c, a)
        if op == "status":
            return status(c, a)
        if op == "versions":
            return [
                json.loads(r[0])
                for r in c.execute(
                    "select snapshot from versions where id=? order by rev desc",
                    (a["id"],),
                )
            ]
        if op == "search":
            return hits(c, a["q"], a.get("pid"), 40)
        if op == "recall":
            if not settings(c)["enabled"] or not settings(c)["inject"]:
                return []
            cwd = Path(a["cwd"]).resolve()
            p = next(
                (
                    r
                    for r in rows(
                        c,
                        "select * from projects where state='正常' order by length(root) desc",
                    )
                    if str(cwd) == r["root"]
                    or (r["mode"] == "标识" and Path(r["root"]) in cwd.parents)
                ),
                None,
            )
            if not p:
                return []
            if p["mode"] == "标识" and marker(Path(p["root"])) != p["id"]:
                return []
            q = a["q"]
            result = []
            size = 0
            for item in [r["body"] for r in matches(c, p["id"], q, True)] + [
                r["ref"] + " · " + r["snippet"] for r in hits(c, q, p["id"])
            ]:
                if not safe(item) or size + estimate(item) + 10 > 2000:
                    continue
                result.append(item)
                size += estimate(item) + 10
            if result:
                c.execute(
                    "insert into usage values(?,?,?,?,?,?)",
                    (uid(), "manual", "主动检索", "[]", size, now()),
                )
            return result
        if op == "context":
            with closing(connect(T3, True)) as db:
                return context(c, db, a)
        if op == "config":
            cfg = settings(c)
            for k, v in a["values"].items():
                if k == "language":
                    if v not in ("en", "zh-CN"):
                        raise ValueError("Unsupported language")
                    cfg[k] = v
                elif k in DEFAULT and type(v) == bool:
                    cfg[k] = v
            put(c, "settings", json.dumps(cfg))
            if (
                not cfg["enabled"]
                or not cfg["record"]
                or a["values"].get("enabled")
                or a["values"].get("record")
            ):
                put(
                    c,
                    "since",
                    datetime.datetime.utcnow().isoformat(timespec="milliseconds") + "Z",
                )
                put(c, "indexed", get(c, "since"))
            if not cfg["enabled"] or not cfg["inject"]:
                c.execute("delete from seen")
        elif op == "save":
            if a.get("id"):
                change(c, a)
            else:
                record(
                    c,
                    a.get("pid", ""),
                    a["kind"],
                    a["body"],
                    "管理页",
                    "用户",
                    a.get("state", "有效"),
                    a.get("pin", 0),
                    a.get("share", 0),
                )
        elif op == "resolve":
            with closing(connect(T3, True)) as db:
                resolve(c, db, a)
        elif op == "inherit":
            inherit(c, a["old"], a["pid"])
        else:
            raise ValueError("不支持此操作")
        export(c)
    return {"ok": True}


mutex = threading.Lock()


def maintain(full=False):
    with mutex, closing(connect(T3, True)) as db:
        with session(True) as c:
            cfg = settings(c)
            if not cfg["enabled"]:
                return
            before = c.total_changes
            sync(c, db)
            if cfg["record"]:
                auto(c, db)
            if c.total_changes != before or full:
                export(c)
        if full:
            if cfg["record"]:
                with session(True) as c:
                    index_chats(c, db)
                    index_docs(c)
                    export(c)
            if cfg["backup"]:
                backup()


class Handler(socketserver.StreamRequestHandler):
    def handle(self):
        self.request.settimeout(4)
        try:
            a = json.loads(self.rfile.readline(65536))
            res = dispatch(a)
        except (ValueError, KeyError) as exc:
            res = {"error": str(exc)[:120]}
        except Exception:
            logging.exception("request failed")
            res = {"error": "操作失败，请稍后重试"}
        try:
            self.wfile.write(json.dumps(res, ensure_ascii=False).encode() + b"\n")
        except OSError:
            pass


class Server(socketserver.ThreadingUnixStreamServer):
    daemon_threads = True
    request_queue_size = 30


def periodic():
    n = 0
    while True:
        try:
            maintain(n % 20 == 0)
        except Exception:
            logging.exception("indexing failed")
        time.sleep(10)
        n += 1


if __name__ == "__main__":
    import fcntl

    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    if (
        ROOT.is_symlink()
        or ROOT.stat().st_uid != os.getuid()
        or ROOT.stat().st_mode & 0o077
    ):
        sys.exit("Refusing a shared or symlinked data directory")
    guard = (ROOT / "service.lock").open("a")
    fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
    init()
    logging.basicConfig(
        handlers=[
            RotatingFileHandler(
                ROOT / "logs/service.log", maxBytes=500000, backupCount=2
            )
        ],
        level=logging.WARNING,
    )
    Path(SOCK).unlink(missing_ok=True)
    # Keep the WAL open across requests, avoiding a checkpoint at each socket close.
    # No transactions or cursors are held on this connection.
    with closing(connect(ROOT / "memory.sqlite")) as keeper, Server(
        SOCK, Handler
    ) as server:
        keeper.execute("select 1 from meta limit 1").fetchone()
        threading.Thread(target=periodic, daemon=True).start()
        if options().get("codex") or options().get("qoder"):
            from quotas import poll

            threading.Thread(target=poll, daemon=True).start()
        server.serve_forever()
