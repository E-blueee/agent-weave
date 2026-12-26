"""Compatibility entry for an existing Windows portable app/manage.py shortcut."""
from functools import lru_cache
import os
from pathlib import Path
import sys
import traceback

repo = Path(__file__).resolve().parents[1]
root = repo.parent
app = root / "app"
tools = root / "tools"
home = root / "data/current"
base = home / ".t3-personal"


def validate():
    # A disconnected profile volume must not turn into a new empty installation.
    if sys.platform != "win32" or repo.name.lower() != "repo":
        raise RuntimeError("Expected Windows portable repo/")
    for path in (app / "manage.py", tools / "python/tools/python.exe",
                 base / "versions.json", base / "t3/userdata/statev2.sqlite"):
        if not path.is_file():
            raise RuntimeError("Missing portable component: " + str(path))


def configure():
    import winreg
    # Browser callbacks may inherit the portable profile instead of the host's.
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
                        r"Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders") as key:
        local = Path(winreg.QueryValueEx(key, "Local AppData")[0])
    codex = max((local / "OpenAI/Codex/bin").glob("*/codex.exe"),
                key=lambda exe: exe.stat().st_mtime, default=None)
    paths = [local / "T3/Qoder", tools / "python/tools", tools / "node", tools / "7zip",
             tools / "gh/bin", Path(os.environ["SYSTEMROOT"]) / "System32"]
    if codex:
        paths.insert(0, codex.parent)
    os.environ.update(
        HOME=str(home), USERPROFILE=str(home), HOMEDRIVE=home.drive, HOMEPATH=str(home)[len(home.drive):],
        LOCALAPPDATA=str(home / "AppData/Local"), APPDATA=str(home / "AppData/Roaming"),
        TEMP=str(root / "tmp"), TMP=str(root / "tmp"),
        PYTHONNOUSERSITE="1", PYTHONDONTWRITEBYTECODE="1",
        T3CODE_HOME=str(base / "t3"), T3_PERSONAL_DIR=str(app), T3_PERSONAL_LOCAL=str(local),
        T3_QODER_PROFILES=str(root / "data/qoder"), GH_CONFIG_DIR=str(tools / "gh-config"),
        GH_NO_UPDATE_NOTIFIER="1", T3CODE_TELEMETRY_ENABLED="false", DO_NOT_TRACK="1",
        T3CODE_OTEL_SDK_DISABLED="true", OTEL_SDK_DISABLED="true",
        npm_config_cache=str(root / "cache/npm"), PIP_CACHE_DIR=str(root / "cache/pip"),
        PATH=os.pathsep.join([*map(str, paths), os.environ["PATH"]]),
    )
    for name in ("AW_DB", "GH_TOKEN", "GITHUB_TOKEN", "QODERCN_CONFIG_DIR",
                 "QODERCN_PERSONAL_ACCESS_TOKEN", "QODER_PERSONAL_ACCESS_TOKEN"):
        os.environ.pop(name, None)
    return local


@lru_cache(maxsize=1)
def profile():
    validate()
    local = configure()
    sys.path.insert(0, str(repo))
    from common.deploy import Installation
    from common.targets import target
    return local, Installation(
        target("windows"), base, releases=app / "releases",
        upstream=root / "data/.t3-personal/upstream-0.1.15",
        entry=Path(__file__).resolve(),
        desktop_prefix=Path(__file__).with_name("profile-init.cjs").read_bytes() + b"\n",
    )


def __getattr__(name):
    # Older local account tools import these directly from portable.
    if name in ("local", "installation"):
        return profile()[0 if name == "local" else 1]
    raise AttributeError(name)


def main():
    try:
        _, installation = profile()
        from common.deploy import main as deploy
        if len(sys.argv) == 1:
            sys.argv.append("launch")
        deploy(installation)
    except Exception:
        if sys.stderr is not None or sys.platform != "win32":
            raise
        import ctypes
        path = root / "logs/launch-new.log"
        path.parent.mkdir(exist_ok=True)
        with path.open("a", encoding="utf8") as log:
            traceback.print_exc(file=log)
        ctypes.windll.user32.MessageBoxW(0, str(path), "Agent Weave", 16)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
