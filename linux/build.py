"""Kylin/Linux x86_64 AppImage packaging and launcher defaults."""
import os
import shutil
import subprocess
import sys
from pathlib import Path

NAME = "linux"
DIR = Path(__file__).resolve().parent
EXE = "AppRun"
CURL = "curl"
ARTIFACT = "T3-Code-x86_64.AppImage"
CHECKSUM = "ae074f49116a0312f14274bbed140e36e91fd1fb4d3ff68795970fe9c27333a9"
ARCHIVES = {"app.asar": "88ccd374d1c2edd27ff44a2f123f86e6095775698c90b9fb4b09e56422b1b8ef"}
RENDERER = "app.asar"


def check_host():
    if sys.platform != "linux" or os.getuid() == 0:
        raise RuntimeError("Run as a regular Linux user")


def unpack(path, folder):
    image = folder / "appimage"
    shutil.copyfile(path, image)
    image.chmod(0o700)
    subprocess.run([str(image), "--appimage-extract"], cwd=folder,
                   stdout=subprocess.DEVNULL, check=True)
    return folder / "squashfs-root"


def python_exe():
    return sys.executable


def notify(message):
    if shutil.which("notify-send"):
        subprocess.run(["notify-send", "Agent Weave", message])


def run():
    from .managed import local_entry
    entry = local_entry(DIR.parent, Path.home())
    if entry:
        args = sys.argv[1:]
        if args[:2] == ["--target", "linux"]:
            args = args[2:]
        os.execv(sys.executable, [sys.executable, "-B", "-X", "utf8", str(entry), *args])
    from common.deploy import main
    main()
