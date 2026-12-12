"""Test installation and exact restoration in a temporary profile using a local official archive."""

import json, os, shutil, sqlite3, subprocess, sys, tempfile, time
from pathlib import Path
from contextlib import closing

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base / "src"))
from build import ORIGINAL, digest

if not __debug__:
    sys.exit("Assertions required")
with tempfile.TemporaryDirectory(prefix="weave-check-") as d:
    home = Path(d)
    env = dict(os.environ, HOME=d, PYTHONDONTWRITEBYTECODE="1")
    env.pop("AW_DB", None)
    root = home / ".agent-weave"

    def run(*args, fail=False):
        p = subprocess.run(
            [sys.executable, str(base / "weave.py"), *map(str, args)], env=env
        )
        assert (p.returncode != 0) == fail

    target = home / "app.asar"
    db = home / "desktop.sqlite"
    project = home / "demo"
    project.mkdir()
    with closing(sqlite3.connect(str(db))) as c:
        c.executescript("""CREATE TABLE projection_projects(project_id,title,workspace_root,deleted_at,archived_at);
  CREATE TABLE orchestration_v2_projection_threads(thread_id,project_id,title,deleted_at);
  CREATE TABLE orchestration_v2_projection_runs(thread_id,run_id,provider_instance_id,ordinal,status,requested_at,completed_at,payload_json);
  CREATE TABLE orchestration_v2_projection_turn_items(thread_id,run_id,type,status,updated_at,payload_json);
  CREATE TABLE orchestration_v2_projection_messages(thread_id,run_id,message_id,role,streaming,created_at,updated_at,payload_json);""")
        c.execute(
            "insert into projection_projects values('demo','Demo',?,null,null)",
            (str(project),),
        )
        c.commit()
    before = digest(db)
    target.write_bytes(b"unsupported")
    run("install", target, "--db", db, fail=True)
    assert target.read_bytes() == b"unsupported" and not root.exists()
    shutil.copyfile(sys.argv[1], target)
    run("install", target, "--db", db)
    assert digest(target) != ORIGINAL
    service = root / "service"
    proc = subprocess.Popen([sys.executable, "memoryd.py"], cwd=service, env=env)
    try:
        for _ in range(100):
            if (root / "service.sock").exists():
                break
            time.sleep(0.05)
        subprocess.run(
            [
                sys.executable,
                "-c",
                """from memoryd import *
client(dict(op='sync'))
v=client(dict(op='view'))
assert v['projects'][0]['title']=='Demo'
assert not v['notes'] and not v['config']['inject'] and not v['config']['record']
assert client(dict(op='quota'))==[]
""",
            ],
            cwd=service,
            env=env,
            check=True,
        )
    finally:
        proc.terminate()
        proc.wait(timeout=5)
    assert not list(project.iterdir()) and digest(db) == before
    assert root.stat().st_mode & 0o077 == 0
    assert not (root / "usage").exists()
    assert not (root / "logs/service.log").stat().st_size
    # Simulate a desktop update. Never overwrite an unrecognized install.
    other = home / "modified.asar"
    target.rename(other)
    target.write_bytes(b"updated")
    run("uninstall", fail=True)
    assert target.read_bytes() == b"updated"
    other.replace(target)
    run("uninstall")
    assert digest(target) == ORIGINAL
    print(
        "PASS temporary install, opt-in defaults, unchanged project and DB, byte-for-byte rollback"
    )
