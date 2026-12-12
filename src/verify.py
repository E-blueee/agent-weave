"""Offline regression suite. Only temp HOME, fake T3 rows and local app code. No provider runs."""

import json, os, pathlib, shutil, tempfile, subprocess, sys, time
from pathlib import Path

if __name__ == "__main__" and "--fixture" not in sys.argv:
    with tempfile.TemporaryDirectory(prefix="memory-proof-") as td:
        home = Path(td)
        svc = home / ".agent-weave/service"
        svc.mkdir(parents=True)
        svc.parent.chmod(0o700)
        for f in [
            "verify.py",
            "core.py",
            "memoryd.py",
            "engine.py",
            "server.js",
            "bridge.js",
        ]:
            shutil.copyfile(Path(__file__).parent / f, svc / f)
        subprocess.run(
            [sys.executable, "verify.py", "--fixture"],
            cwd=svc,
            env=dict(os.environ, HOME=td, AW_DB=str(home / "fake.sqlite")),
            check=True,
        )
    sys.exit()
if __name__ != "__main__" or not __debug__:
    raise RuntimeError("Run as a standalone script with assertions enabled")
from memoryd import *

assert (
    HOME.name.startswith("memory-proof-") and ROOT.parent == HOME and T3.parent == HOME
)
db = connect(T3)
db.executescript(f"""
create table projection_projects(project_id,title,workspace_root,deleted_at,archived_at);
create table {P}threads(thread_id,project_id,title,deleted_at);
create table {P}runs(run_id,thread_id,provider_instance_id,ordinal,completed_at,status,payload_json);
create table {P}turn_items(thread_id,run_id,type,status,updated_at,payload_json);
create table {P}messages(thread_id,run_id,message_id,role,streaming,created_at,updated_at,payload_json);
""")
a = HOME / "project/A"
b = a.parent / "B"
a.mkdir(parents=True)
b.mkdir()
for v in [a, b]:
    db.execute(
        "insert into projection_projects values(?,?,?,null,null)",
        (v.name, v.name, str(v)),
    )
    db.execute(f"insert into {P}threads values(?,?,?,null)", (v.name, v.name, "Test"))
agents = [
    "codex",
    "qoder-cn-cli",
    "example-adapter-a",
    "example-adapter-b",
    "example-adapter-c",
    "example-adapter-d",
]
for agent in agents:
    for n in range(1, 8):
        db.execute(
            f'insert into {P}runs values(?,?,?,?,null,"running",?)',
            (agent + str(n), "A", agent, n, "{}"),
        )
db.commit()
(ROOT / "options.json").write_text(json.dumps(dict(markers=True, documents=True)))
init()
with session(True) as c:
    assert not settings(c)["record"] and not settings(c)["inject"]
    put(c, "settings", json.dumps(dict(record=True, inject=True, cross=True)))
    sync(c, db)
    pa = marker(a)
    pb = marker(b)
    assert pa and pb and pa != pb
    note = record(c, pa, "规则", "specific A only", "proof", "test", pin=1)
    record(c, pb, "规则", "private B", "proof", "test", pin=1)
    record(c, "", "规则", "shared-global", "proof", "test", pin=1)
    try:
        record(c, pa, "偏好", "password field", "proof", "test")
        raise AssertionError
    except ValueError:
        pass
    export(c)


def arg(n, agent="codex"):
    return dict(
        op="context",
        tid="A",
        run=agent + str(n),
        agent=agent,
        q="continue",
        native="native-" + agent,
    )


def use(n):
    with session(True) as c:
        return context(c, db, arg(n)).get("text", "")


with session() as c:
    before = c.total_changes
    forecast = preview(c, dict(pid=pa, q="continue"))
    assert "specific A only" in forecast["text"] and "private B" not in forecast["text"]
    assert c.total_changes == before and not one(c, "select * from usage")
assert forecast["text"] == use(1) and not use(2)
with session() as c:
    current = next(r for r in view(c, {})["notes"] if r["id"] == note)
    assert current["loads"] == 1 and current["lastProvided"]
    print(
        "PASS preview equals first real selection, no side effects, exact revision usage"
    )
with session(True) as c:
    change(c, dict(id=note, rev=1, body="Updated A"))
    assert not next(r for r in view(c, {})["notes"] if r["id"] == note)["loads"]
    try:
        change(c, dict(id=note, rev=1, state="禁用"))
        raise AssertionError
    except ValueError:
        pass
assert "Updated A" in use(3)
db.execute(
    f'insert into {P}turn_items values("A","1","compaction","completed","2026-01-01","{{}}")'
)
db.commit()
assert "Updated A" in use(4)
with session(True) as c:
    change(c, dict(id=note, rev=2, restore=1))
    assert (
        one(c, "select body from notes where id=?", note)["body"] == "specific A only"
    )
    old = record(c, pa, "偏好", "erase me", "proof", "test")
    change(c, dict(id=old, rev=1, state="回收站"))
    change(c, dict(id=old, rev=2, purge=True))
    assert not one(c, "select * from versions where id=?", old)
    assert not one(c, "select 1 from note_terms where id=?", old)
    private = record(c, pb, "验证结论", "表格列宽不一致", "test", "test")

    def related():
        return [x["id"] for x in matches(c, pa, "表格列宽", True)]

    assert private not in related()
    change(c, dict(id=private, rev=1, share=1))
    assert private in related()
    put(c, "settings", json.dumps(dict(record=True, inject=True, cross=False)))
    assert private not in related()
    put(c, "settings", json.dumps(dict(record=True, inject=True, cross=True)))
    change(c, dict(id=private, rev=2, body="不同文本"))
    assert private not in related()
    change(c, dict(id=private, rev=3, restore=2))
    assert private in related()
    change(c, dict(id=private, rev=4, state="禁用"))
    assert private not in related()
    assert not one(c, "select 1 from note_terms where id=?", private)
    new = a.parent / "NewName"
    a.rename(new)
    sync(c, db)
    assert one(c, "select root from projects where id=?", pa)["root"] == str(new)
    db.execute(
        'update projection_projects set title="新名称",workspace_root=? where project_id="A"',
        (str(new),),
    )
    sync(c, db)
    assert (ROOT / "projects/新名称").is_dir()
    cp = new.parent / "Copy"
    shutil.copytree(new, cp)
    sync(c, db)
    assert one(c, "select state from projects where id=?", pa)["state"] == "重复标识"
    resolve(c, db, {"pid": pa, "path": str(cp), "split": True})
    assert marker(cp) != pa
    assert one(c, "select state from projects where id=?", pa)["state"] == "正常"
    (new / "进度.md").write_text("示例目录排序测试，输出已核验。")
    index_docs(c, True)
    assert hits(c, "目录排序", pa)
    for i in [1, 2]:
        doc = new / "进度.md"
        doc.write_text("测试资料更新次数 " + str(i))
        os.utime(doc, (1000 + i, 1000 + i))
        index_docs(c)
    assert (
        len(rows(c, "select id from notes where agent='本机索引' and state='有效'"))
        == 1
    )
    assert not hits(c, "目录排序", pa) or not any(
        "目录排序" in x["snippet"] for x in hits(c, "目录排序", pa)
    )
db.execute(
    f'insert into {P}runs values("job","A","qoder-cn-cli",10,"2999","completed",?)',
    (json.dumps({"userMessageId": "msg"}),),
)
for role, s in [
    ("user", "请测试文档导出"),
    ("assistant", "测试结果显示导出的文档包含目录。"),
]:
    db.execute(
        f'insert into {P}messages values("A","job",?,?,0,"2222","2222",?)',
        (
            "msg" if role == "user" else "answer",
            role,
            json.dumps({"creationSource": "web", "text": s}),
        ),
    )
db.commit()
with session(True) as c:
    assert auto(c, db)
    assert not auto(c, db)
    assert one(c, "select * from notes where kind='验证结论' and state='待确认'")
    assert one(c, "select * from notes where kind='当前任务'")
print(
    "PASS isolation, revisions, deletion, secret filter, rename/move, copy, indexing, compaction, auto-record"
)


# Check English recording without retaining any changes in the fixture.
with session(True) as c:
    put(c, "settings", json.dumps(dict(record=True, language="en", inject=True)))
    for i, (prompt, answer) in enumerate([
        ("Remember to preserve file names.", "Saved."),
        ("Test the exporter.", "Test results are ready."),
    ]):
        rid = f"sample-en-{i}"
        db.execute(
            f'insert into {P}runs values(?,"A","codex",?,?,"completed",?)',
            (rid, i + 40, "2999", json.dumps({"userMessageId": rid})),
        )
        for role, text in (("user", prompt), ("assistant", answer)):
            db.execute(
                f'insert into {P}messages values("A",?,?,?,0,"2222","2222",?)',
                (rid, rid if role == "user" else rid + "-reply", role,
                 json.dumps({"creationSource": "web", "text": text})),
            )
    assert auto(c, db)
    assert one(c, "select 1 from notes where kind='规则' and body='to preserve file names.'")
    assert one(c, "select 1 from notes where kind='验证结论' and body='Test results are ready.'")
    assert one(c, "select 1 from notes where body like 'Request · Test the exporter.%'")
    db.rollback()
    c.rollback()
    print("PASS English recording and review candidates")

# Roll back a completed turn and retry in the same native session.
def simulated_run(n, status):
    rid = "run:thread:A:ordinal:" + str(n)
    msg = "u" + str(n)
    db.execute(
        f'insert into {P}runs values(?,"A","codex",?,?,?,?)',
        (rid, n, "3000-" + str(n), status, json.dumps({"userMessageId": msg})),
    )
    for role, txt in [
        ("user", "请测试第%d组示例文档" % n),
        ("assistant", "测试完成，记录第%d组结果" % n),
    ]:
        db.execute(
            f'insert into {P}messages values("A",?,?,?,0,"3000","3000",?)',
            (
                rid,
                msg if role == "user" else "a" + msg,
                role,
                json.dumps({"creationSource": "web", "text": txt}),
            ),
        )
    db.commit()
    return rid


with session(True) as c:
    first = simulated_run(11, "completed")
    assert auto(c, db)
    second = simulated_run(12, "completed")
    assert auto(c, db)
    assert (
        one(c, "select state from notes where source=?", "T3 · " + first)["state"]
        == "归档"
    )
    index_chats(c, db)
    assert one(c, "select 1 from search where ref like '% · u12'")

    def retry(rid):
        return context(c, db, {**arg(1), "run": rid})["text"]

    assert "specific A only" in retry(first)
    assert "specific A only" not in retry(second)
    db.execute(f"update {P}runs set status='rolled_back' where run_id=?", (second,))
    db.commit()
    assert auto(c, db) and not auto(c, db)
    assert not one(c, "select 1 from search where ref like '% · u12'")
    assert (
        one(c, "select state from notes where source=?", "T3 · " + second)["state"]
        == "归档"
    )
    assert (
        one(c, "select state from notes where source=?", "T3 · " + first)["state"]
        == "有效"
    )
    assert "specific A only" in retry(simulated_run(13, "running"))
    assert not retry(simulated_run(14, "running"))
    interrupted = simulated_run(15, "interrupted")
    auto(c, db)
    assert not one(c, "select 1 from notes where source=?", "T3 · " + interrupted)
    assert "specific A only" in retry(simulated_run(16, "running"))
    assert not retry(simulated_run(17, "running"))
    c.rollback()
    db.execute(f"delete from {P}runs where ordinal>=11")
    db.commit()
    print(
        "PASS rewind, previous progress restored, no interrupted task, retry once then deduplicate"
    )

p = subprocess.Popen([sys.executable, "memoryd.py"])
try:
    for _ in range(120):
        if Path(SOCK).exists():
            break
        time.sleep(0.03)
    js = (
        Path("bridge.js").read_text()
        + Path("server.js").read_text()
        + """
  const providers=PROVIDERS;
  const times=[];
  for (const agent of providers){
   for (const n of [5,6]) {
    const input={threadId:'A',runId:agent+n,message:{text:'continue'},providerThread:{nativeThreadRef:{nativeId:'native-'+agent}},modelSelection:{instanceId:agent}};
    const t=performance.now(),hint=await localProjectMemoryTurn(input);
    times.push(performance.now()-t);
    if(n===5&&(!hint.includes('specific A only')||hint.includes('private B'))||n===6&&hint)throw Error(agent+' '+n+' '+hint);
    if(await localProjectMemoryTurn({...input,message:{text:'/compact'}}))throw Error('slash');
   }
  }
  console.log('PASS hooks for 6 simulated providers, unchanged next turns empty, max ms',Math.max(...times).toFixed(2));
  """.replace("PROVIDERS", json.dumps(agents))
    )
    subprocess.run(["node", "--input-type=module", "-e", js], check=True)
    # Change only the service language. Do not rewrite notes or their IDs.
    before = client({"op": "view"})["notes"]
    for lang, label in [("zh-CN", "本地共享记忆"), ("en", "[Local memory")]:
        client(dict(op="config", values={"language": lang}))
        assert client({"op": "status"})["language"] == lang
        sample = client({"op": "preview", "pid": pa, "q": "continue"})
        assert label in sample["text"] and "specific A only" in sample["text"]
        assert client({"op": "view"})["notes"] == before
    try:
        client(dict(op="config", values={"language": "unknown"}))
    except ValueError:
        pass
    else:
        raise AssertionError("Unsupported language accepted")
    assert client({"op": "status"})["language"] == "en"
    print("PASS locale switching, invalid locale rejection and unchanged notes")
    client(dict(op="config", values={"enabled": False}))
    assert not client(arg(7))
    print("PASS one-click pause")
finally:
    p.terminate()
    p.wait(timeout=4)
subprocess.run(
    [
        "node",
        "--input-type=module",
        "-e",
        Path("bridge.js").read_text()
        + Path("server.js").read_text()
        + """
if(await localProjectMemoryTurn({threadId:'A',runId:'offline',message:{text:'continue'},providerThread:{},modelSelection:{instanceId:'codex'}}))throw Error('offline');
console.log('PASS offline fallback')
""",
    ],
    check=True,
)


# Reopen the same fixture under a different OS locale.
subprocess.run(
    [sys.executable, "-c", "from memoryd import *; init(); assert dispatch({'op':'status'})['language']=='en'"],
    env=dict(os.environ, LC_ALL="", LANG="zh_CN.UTF-8", LC_MESSAGES="zh_CN.UTF-8"),
    check=True,
)
print("PASS persisted language after service initialization")
