#!/usr/bin/env python3
"""Agent Weave — local build, install and hash-guarded rollback."""

import argparse
import json
import os
from pathlib import Path
import shutil
import sqlite3
import stat
import subprocess
import sys
import tempfile
from contextlib import closing

SRC = Path(__file__).resolve().parent / "src"
sys.path.insert(0, str(SRC))
from build import ORIGINAL, digest

ROOT = Path.home() / ".agent-weave"
STATE = ROOT / "installation.json"
BACKUP = ROOT / "original.asar"
SERVICE = ROOT / "service"
FILES = ["core.py", "engine.py", "memoryd.py", "quotas.py", "codex_rpc.py", "recall"]


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def run(file, *args):
    subprocess.run(
        [sys.executable, str(SRC / file), *map(str, args)], check=True, cwd=SRC
    )


def write_config(path, data):
    with tempfile.NamedTemporaryFile("w", dir=ROOT, delete=False) as f:
        json.dump(data, f, indent=2)
        f.flush()
        os.fsync(f.fileno())
    os.replace(f.name, path)


def check_database(path):
    require(path.is_file(), "Choose an existing v2 desktop database.")
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as db:
        db.execute(
            "select project_id, title, workspace_root, archived_at, deleted_at from projection_projects limit 0"
        )
        required = {
            "threads": "project_id, title, deleted_at",
            "runs": "run_id, provider_instance_id, ordinal, status, requested_at, completed_at, payload_json",
            "turn_items": "run_id, type, status, updated_at, payload_json",
            "messages": "run_id, message_id, role, streaming, created_at, updated_at, payload_json",
        }
        for table, columns in required.items():
            db.execute(
                f"select thread_id, {columns} from orchestration_v2_projection_{table} limit 0"
            )
        db.execute("select json_valid('{}')")
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute("create virtual table example using fts5(value)")


def swap(target, source, expected, desired):
    require(
        target.is_file()
        and not target.is_symlink()
        and target.stat().st_uid == os.getuid(),
        "Archive must be a regular file owned by you",
    )
    before = target.stat()
    require(
        digest(target) == expected,
        "Unexpected desktop archive; refusing to replace it.",
    )
    with tempfile.TemporaryDirectory(dir=target.parent) as stage:
        dest = Path(stage) / "app.asar"
        shutil.copyfile(source, dest)
        os.chmod(dest, stat.S_IMODE(before.st_mode) & 0o777)
        require(digest(dest) == desired, "Copy verification failed")
        after = target.stat()
        require(
            (before.st_ino, before.st_mtime_ns) == (after.st_ino, after.st_mtime_ns),
            "Archive changed during installation",
        )
        os.replace(dest, target)


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ("check", "install"):
        item = commands.add_parser(action)
        item.add_argument("archive", type=Path)
        if action == "install":
            item.add_argument("--db", type=Path, required=True)
            item.add_argument(
                "--markers",
                action="store_true",
                help="Write a UUID file into supported local projects",
            )
            item.add_argument(
                "--documents",
                action="store_true",
                help="Allow local Markdown indexing in marked projects when recording",
            )
            item.add_argument(
                "--codex",
                action="store_true",
                help="Query Codex CLI quota periodically",
            )
            item.add_argument(
                "--qoder",
                action="store_true",
                help="Query Qoder CN CLI usage periodically (requires pexpect)",
            )
    commands.add_parser("uninstall")
    args = parser.parse_args()
    require(__debug__, "Assertions must remain enabled")
    require(
        os.geteuid() != 0,
        "Use a normal user account and an extracted, user-owned installation.",
    )
    if args.action == "uninstall":
        require(STATE.is_file(), "No recorded installation.")
        config = json.loads(STATE.read_text())
        target = Path(config["archive"])
        require(
            BACKUP.is_file() and digest(BACKUP) == ORIGINAL,
            "Backup missing or changed.",
        )
        if digest(target) != ORIGINAL:
            swap(target, BACKUP, config["patched"], ORIGINAL)
        STATE.unlink()
        print("Original archive restored. Local data and project markers retained.")
        return
    require(not args.archive.is_symlink(), "Refusing a symlinked archive")
    target = args.archive.resolve(strict=True)
    require(
        digest(target) == ORIGINAL,
        "Unsupported archive. Use the unmodified Linux x64 0.1.15 build listed in README.",
    )
    if args.action == "install":
        require(not ROOT.is_symlink(), "Refusing a symlinked data directory")
        require(
            not STATE.exists(), "Already installed. Uninstall before changing versions."
        )
        require(
            not args.documents or args.markers, "Document indexing requires --markers"
        )
        db = args.db.expanduser().resolve()
        check_database(db)
        if args.qoder:
            import pexpect
        require(not SERVICE.is_symlink(), "Refusing a symlinked service directory")
        if ROOT.exists():
            require(
                ROOT.stat().st_uid == os.getuid() and not ROOT.stat().st_mode & 0o077,
                "Data directory must be private",
            )
            require(
                BACKUP.exists() and digest(BACKUP) == ORIGINAL,
                "Unrecognized data directory, refusing to overwrite",
            )
            old = json.loads((ROOT / "options.json").read_text())
            require(
                old["database"] == str(db) and old["markers"] == args.markers,
                "Existing data belongs to a different database or project mode",
            )
    with tempfile.TemporaryDirectory(prefix="weave-build-") as work:
        patched = Path(work) / "patched.asar"
        run("build.py", target, patched)
        run("probe.py", patched)
        if args.action == "check":
            return
        ROOT.mkdir(mode=0o700, exist_ok=True)
        if not BACKUP.exists():
            with BACKUP.open("xb") as dest, target.open("rb") as src:
                shutil.copyfileobj(src, dest)
        require(digest(BACKUP) == ORIGINAL, "Backup verification failed")
        SERVICE.mkdir(mode=0o700, exist_ok=True)
        for file in FILES:
            with tempfile.NamedTemporaryFile(dir=SERVICE, delete=False) as out:
                out.write((SRC / file).read_bytes())
            os.replace(out.name, SERVICE / file)
        os.chmod(SERVICE / "recall", 0o700)
        write_config(
            ROOT / "options.json",
            dict(
                database=str(db),
                markers=args.markers,
                documents=args.documents,
                codex=args.codex,
                qoder=args.qoder,
            ),
        )
        sha = digest(patched)
        write_config(STATE, dict(archive=str(target), patched=sha))
        swap(target, patched, ORIGINAL, sha)
        print(
            "Installed. Start the user service as described in README before reopening the desktop."
        )


if __name__ == "__main__":
    main()
