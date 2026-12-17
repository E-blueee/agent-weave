"""Windows x64 installer packaging and launcher defaults."""
import os
import shutil
import subprocess
import sys
from pathlib import Path

NAME = "windows"
DIR = Path(__file__).resolve().parent
EXE = "T3 Code (Beta).exe"
CURL = "curl.exe"
ARTIFACT = "T3-Code-0.1.15-x64.exe"
CHECKSUM = "810c89eda2f6de55630d0b408b3b80037a04af2be78f3b37ed0a61ed86dc16ed"
ARCHIVES = {
    "app.asar": "8a97d78684dc8fbf646996f03b683481e60795c9991a3ab59e10bd1659e1d205",
    "server.asar": "e0c9ff753abdf81218420c8986fda712ac1501a7c69c26bbd10639d539e93c56",
}
RENDERER = "server.asar"


def check_host():
    if sys.platform != "win32":
        raise RuntimeError("This installer requires Windows")


def unpack(path, folder):
    tool = shutil.which("7z.exe") or str(Path(os.environ["ProgramFiles"]) / "7-Zip/7z.exe")
    if not Path(tool).is_file():
        raise RuntimeError("Install 7-Zip first")
    subprocess.run([tool, "e", str(path.resolve()), "-y", "*/app-64.7z"], cwd=folder, check=True)
    subprocess.run([tool, "x", "app-64.7z", "-y", "-odesktop"], cwd=folder, check=True)
    return folder / "desktop"


def python_exe():
    return str(Path(sys.executable).with_name("python.exe"))


def notify(message):
    import ctypes
    ctypes.windll.user32.MessageBoxW(0, message, "Agent Weave", 64)


def run():
    from common.deploy import main
    main()
