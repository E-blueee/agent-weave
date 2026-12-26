"""Kylin/Linux x86_64 AppImage packaging and launcher defaults."""
import os
import re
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


def brand_entry(app):
    from common.branding import ICONS, NAME as display_name
    entry = app / "t3code.desktop"
    if entry.is_file() and not entry.is_symlink():
        text = entry.read_text(encoding="utf8")
        text = re.sub(r'^Name=T3 Code(?: \(Beta\))?$', 'Name=' + display_name, text, flags=re.M)
        text = re.sub(r'^Comment=T3 Code', 'Comment=' + display_name, text, flags=re.M)
        entry.write_text(text, encoding="utf8")
    # Both .DirIcon and t3code.png reference the hicolor tree. Keep the
    # upstream icon ID and relative links, but never write through a symlink.
    root = app.resolve()
    for size in (16, 22, 24, 32, 48, 64, 128, 256, 512):
        icon = root / "usr/share/icons/hicolor" / f"{size}x{size}/apps/t3code.png"
        if icon.resolve() != icon or not icon.is_file():
            raise ValueError("Unexpected Linux icon path: " + str(icon))
        icon.write_bytes((ICONS / f"{size}.png").read_bytes())


def python_exe():
    return sys.executable


def notify(message):
    if shutil.which("notify-send"):
        subprocess.run(["notify-send", "AgentWeave", message])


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
