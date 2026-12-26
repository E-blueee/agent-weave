"""Stage and verify independent builds, leaving the active desktop running."""
import argparse
import json
import os
import platform
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from pathlib import Path

from .bundle import build, digest, require
from .targets import ROOT, target
from .branding import brand_linux_entry
from . import maintenance

REPO = "https://github.com/E-blueee/agent-weave.git"

def git(*args):
    return subprocess.check_output(
        ["git", "-C", str(ROOT), *args], text=True, timeout=40,
        env=dict(os.environ, GIT_TERMINAL_PROMPT="0"),
    ).strip()


def source_revision():
    """Allow installation from a ZIP without misidentifying locally edited code."""
    if not (ROOT / ".git").exists():
        return None
    try:
        if not git("status", "--porcelain"):
            return git("rev-parse", "HEAD")
    except (OSError, subprocess.SubprocessError):
        pass
    return None


class Installation:
    def __init__(self, system, base, *, releases=None, upstream=None, entry=None, desktop_prefix=b""):
        self.system = system
        self.base = base
        self.state_file = base / "versions.json"
        self.releases = releases or base / "releases"
        self.upstream = upstream or base / "upstream-0.1.15"
        self.entry = entry or ROOT / "deploy.py"
        self.desktop_prefix = desktop_prefix

    def check_host(self):
        self.system.check_host()
        require(platform.machine().lower() in ("x86_64", "amd64"), "Only x64 is supported")
        require(not self.base.is_symlink() and not self.releases.is_symlink(), "Use a local profile directory")
        self.base.mkdir(exist_ok=True, mode=0o700)
        self.releases.mkdir(exist_ok=True, mode=0o700)

    def original(self, local):
        if self.upstream.exists():
            return self.upstream
        system = self.system
        self.upstream.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=self.upstream.parent) as tmp:
            folder = Path(tmp)
            path = local or folder / system.ARTIFACT
            if local is None:
                url = "https://github.com/pingdotgg/t3code/releases/download/v0.1.15/" + system.ARTIFACT
                subprocess.run([system.CURL, "--proto", "=https", "--proto-redir", "=https",
                                "-fSL", "--retry", "2", "-o", str(path), url], check=True)
            require(path.is_file() and digest(path) == system.CHECKSUM, "Upstream checksum mismatch")
            app = system.unpack(path, folder)
            require((app / system.EXE).is_file(), "Unexpected upstream layout")
            app.rename(self.upstream)
        return self.upstream

    def state(self):
        if not self.state_file.is_file():
            return {}
        return json.loads(self.state_file.read_text(encoding="utf8"))

    def status(self):
        from .updates import current_channel
        info = self.state()
        info["platform"] = self.system.NAME
        info["channel"] = current_channel()
        if info.get("current"):
            folder = self.release(info["current"])
            metadata = folder / "source.json"
            if metadata.is_file():
                info["source"] = json.loads(metadata.read_text(encoding="utf8"))
        return info

    def store(self, info):
        with tempfile.NamedTemporaryFile(mode="w", dir=self.base, delete=False) as tmp:
            json.dump(info, tmp)
            tmp.flush()
            os.fsync(tmp.fileno())
        os.replace(tmp.name, self.state_file)

    def release(self, tag):
        return self._resolve_release(tag)[0]

    def _resolve_release(self, tag):
        require(isinstance(tag, str) and tag and Path(tag).name == tag and tag not in (".", ".."), "Missing release")
        app = self.releases / tag
        require(not app.is_symlink() and (app / self.system.EXE).is_file(), "Release missing")
        checks = json.loads((app / "checks.json").read_text(encoding="utf8"))
        for name in self.system.ARCHIVES:
            require(digest(app / "resources" / name) == checks[name], "Modified build: " + name)
        if self.system.NAME == "windows":
            from windows.native_brand import executable
            return app, executable(app, tag.rsplit("-", 1)[0])
        return app, self.system.EXE

    def stage(self, src):
        require(shutil.which("node"), "Node 24 is required for syntax checks")
        version = json.loads((ROOT / "versions.json").read_text(encoding="utf8"))["desktop"]
        require(version == (ROOT / "VERSION").read_text().strip(), "Version manifest mismatch")
        ver = version + "-" + uuid.uuid4().hex[:10]
        require(Path(ver).name == ver, "Invalid version")
        source = {"platform": self.system.NAME, "commit": source_revision()}
        with tempfile.TemporaryDirectory(dir=self.releases) as tmp:
            app = Path(tmp) / "desktop"
            output = Path(tmp) / "output"
            build(src / "resources", output, self.system, desktop_prefix=self.desktop_prefix)
            shutil.copytree(src, app, symlinks=True)
            if self.system.NAME == "linux":
                brand_linux_entry(app / "t3code.desktop")
            elif self.system.NAME == "windows":
                from windows.native_brand import prepare
                prepare(app, version, self)
            resources = app / "resources"
            for name in self.system.ARCHIVES:
                os.replace(output / name, resources / name)
            (output / "weave").rename(resources / "weave")
            checks = {k: digest(resources / k) for k in self.system.ARCHIVES}
            (app / "checks.json").write_text(json.dumps(checks))
            (app / "source.json").write_text(json.dumps(source), encoding="utf8")
            from .retention import record
            record(self, app, ver)
            app.rename(self.releases / ver)
        self.release(ver)
        self.store({"current": ver, "previous": self.state().get("current")})
        print("Ready for the next launch:", ver)
        # A cleanup failure must not roll back a successfully staged build.
        try:
            report = maintenance.run(self, "cleanup")
            if report["removed"]:
                print("Retired", len(report["removed"]), "old builds")
        except Exception as exc:
            print("Cleanup deferred", type(exc).__name__, file=sys.stderr)

    def rollback(self, *, quiet=False):
        info = self.state()
        self.release(info.get("previous"))
        self.store({"current": info["previous"], "previous": info["current"]})
        if not quiet:
            print("Selected previous build for next launch")

    def command(self, action):
        return [sys.executable, "-B", "-X", "utf8", str(self.entry), action]

    def update(self, check_only=False):
        from .updates import CannotUpdate, perform
        try:
            result = perform(self, "panel-check", None)
            print("Channel:", result["channel"], result["version"], result["tip"])
            if not result["available"]:
                print("Up to date.")
                return
            print("Available:", result["changes"])
            if not check_only and input("Install this update for next launch? [y/N] ").lower() == "y":
                installed = perform(self, "panel-install", result["review"])
                print("Ready for the next launch:", installed["current"])
        except CannotUpdate as exc:
            raise ValueError("Update stopped (%s). Check the repository and clean main/dev branch." % exc) from exc

    def notify(self):
        from .updates import check, current_channel
        channel = current_channel()
        if channel is None:
            return
        stamp = self.base / ("last-check-" + channel)
        if (self.base / "no-check").exists() or (stamp.exists() and time.time() - stamp.stat().st_mtime < 86400):
            return
        result = check(self)
        stamp.touch()
        if result["available"]:
            self.system.notify("Agent Weave %s (%s) is available. Review it in Settings." %
                               (result["version"], result["channel"]))

    def launch(self, extra=()):
        app, executable = self._resolve_release(self.state().get("current"))
        env = dict(os.environ, T3CODE_HOME=str(self.base / "t3"), T3CODE_DISABLE_AUTO_UPDATE="true",
                   TP_PYTHON=self.system.python_exe(), TP_SERVICE_DIR=str(app / "resources/weave/services"))
        env.pop("AW_DB", None)
        # A different transient, private cache per local Electron/server pair.
        env["TP_UPDATE_ENTRY"] = str(self.entry.resolve())
        env["TP_RUNNING_BUILD"] = app.name
        env["TP_MOBILE_RELEASE"] = str(self.base / "mobile-update")
        env["TP_AGENT_QUOTA_DIR"] = tempfile.mkdtemp(prefix=".agent-quotas-", dir=self.base)
        subprocess.Popen([str(app / executable), *extra], cwd=app, env=env)
        if not (self.base / "check-updates").is_file():
            return
        subprocess.Popen(self.command("notify"), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                         stderr=subprocess.DEVNULL)


def main(installation=None):
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=[*maintenance.ACTIONS, "notify", "install", "launch", "rollback", "status", "update", "check", "sync-mobile",
                                       "panel-status", "panel-check", "panel-check-main", "panel-check-dev",
                                       "panel-install", "panel-rollback"])
    parser.add_argument("--expected")
    parser.add_argument("--snapshot", help="Snapshot ID from backup-list")
    parser.add_argument("--destination", type=Path, help="Restore into a new directory")
    parser.add_argument("--artifact", type=Path, help="Local official installer, or pinned APK for sync-mobile")
    parser.add_argument("--target", choices=["linux", "windows"])
    argv = sys.argv[1:]
    split = argv.index("--") if "--" in argv else len(argv)
    args = parser.parse_args(argv[:split])
    extra = argv[split+1:]
    if extra and args.action != "launch":
        parser.error("Extra arguments only supported for launch")
    app = installation or Installation(target(), Path.home() / ".agent-weave-desktop")
    if args.target and args.target != app.system.NAME:
        parser.error("Installer does not match the host operating system")
    app.check_host()
    if args.action in maintenance.ACTIONS:
        with maintenance.guard(app):
            result = maintenance.run(app, args.action, args.snapshot, args.destination)
        print(json.dumps(result, indent=2))
    elif args.action.startswith("panel-"):
        from .updates import respond
        respond(app, args.action, args.expected)
    elif args.action == "install":
        from tools.version import validate
        spec = json.loads((ROOT/"versions.json").read_text(encoding="utf8"))
        validate(spec, (ROOT/"VERSION").read_text(encoding="utf8"))
        src = app.original(args.artifact)
        with maintenance.guard(app):
            maintenance.before_install(app, spec['desktop'])
            app.stage(src)
    elif args.action == "sync-mobile":
        from .protocol.distribute import sync
        sync(app.base, json.loads((ROOT/"versions.json").read_text(encoding="utf8")), args.artifact)
    elif args.action == "status":
        print(json.dumps(app.status(), indent=2))
    elif args.action in ("check", "update"):
        app.update(check_only=args.action == "check")
    elif args.action == "launch":
        with maintenance.guard(app):
            app.launch(extra)
        maintenance.on_launch(app)
    elif args.action == "rollback":
        with maintenance.guard(app):
            app.rollback()
    else:
        app.notify()
