"""Optional native Windows packaging. Keep the original signed runtime for rollback."""
import json
import os
from pathlib import Path
import shutil
import subprocess

from common.bundle import digest, require
from windows.build import DIR, EXE

NAME = "AgentWeave.exe"
LEGACY_NAME = "Agent Weave.exe"
META = "weave-native.json"


def executable(folder, version):
    meta = folder / META
    # A rollback must launch the original file without rewriting its receipt.
    candidates = [folder / name for name in (NAME, LEGACY_NAME) if os.path.lexists(folder / name)]
    if not os.path.lexists(meta) and not candidates:
        return EXE
    require(len(candidates) == 1 and meta.is_file() and not meta.is_symlink(),
            "Incomplete or ambiguous native package")
    exe = candidates[0]
    require(exe.is_file() and not exe.is_symlink(), "Incomplete native package")
    info = json.loads(meta.read_text(encoding="utf8"))
    require(info["version"] == version and digest(exe) == info["executable"],
            "Native package mismatch")
    return exe.name


def prepare(folder, version, installation):
    # Existing portable adapters may already have staged the branded program.
    if executable(folder, version) != EXE:
        return
    mode = os.environ.get("AW_WINDOWS_NATIVE")
    require(mode in (None, "0", "1"), "AW_WINDOWS_NATIVE must be 0 or 1")
    if mode is None:
        current = installation.state().get("current")
        if not current or not (installation.release(current) / META).is_file():
            return
    elif mode == "0":
        return

    node = shutil.which("node")
    package = DIR / "branding"
    deps = Path(os.environ.get("AW_BRANDING_DEPS", package)).resolve()
    require(node and (deps / "node_modules/resedit/package.json").is_file()
            and (deps / "package-lock.json").read_bytes() == (package / "package-lock.json").read_bytes(),
            "Run npm ci --ignore-scripts --prefix windows/branding before native packaging")
    icon = DIR / "agent-weave.ico"
    exe = folder / NAME
    env = dict(os.environ)
    env.pop("NODE_OPTIONS", None)
    result = subprocess.check_output(
        [node, package / "build.mjs", folder / EXE, icon, exe, version, deps],
        env=env, text=True, timeout=120, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    info = json.loads(result)
    require(info["original"] == digest(folder / EXE) and info["icon"] == digest(icon)
            and info["executable"] == digest(exe) and info["version"] == version,
            "Native resource verification failed")
    (folder / META).write_text(json.dumps(info, indent=2), encoding="utf8")
