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


def build_word_preview(dest):
    """Build the private COM broker with the in-box .NET Framework compiler."""
    if sys.platform != "win32":
        return
    compiler = Path(os.environ["SystemRoot"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    if not compiler.is_file():
        print("Windows Word preview unavailable: .NET Framework compiler not found", file=sys.stderr)
        return
    source = DIR / "word_preview.cs"
    if source.is_symlink() or not source.is_file():
        raise ValueError("Invalid Word preview source")
    subprocess.run([
        str(compiler), "/nologo", "/optimize+", "/platform:x64", "/target:exe", "/codepage:65001",
        "/r:Microsoft.CSharp.dll", "/r:System.Drawing.dll", "/r:System.IO.Compression.dll",
        "/out:" + str((dest / "word-preview.exe").resolve()), str(source),
    ], cwd=compiler.parent, timeout=60, check=True, creationflags=subprocess.CREATE_NO_WINDOW)


def notify(message):
    import ctypes
    ctypes.windll.user32.MessageBoxW(0, message, "AgentWeave", 64)


def adapt_portable(changes):
    """Preserve existing storage names in the portable build only."""
    for name, data in changes.items():
        if not name.endswith(('.js', '.cjs', '.mjs')):
            continue
        data = data.replace(b'.agent-weave-desktop', b'.t3-personal')
        data = data.replace(b'persist:agent-weave-desktop-project-chat', b'persist:t3-personal-project-chat')
        data = data.replace(b'agent-weave.machine-name.v1:', b't3-personal.machine-name.v1:')
        if name == 'apps/desktop/dist-electron/main.cjs':
            anchor = b'electron.shell.openExternal(externalUrl)'
            if data.count(anchor) != 1:
                raise ValueError('Portable Windows external link hook changed')
            data = data.replace(anchor, b'awOpenExternal(externalUrl, electron.shell)')
        changes[name] = data


def portable_services(folder):
    for path in (folder/'services').glob('*.py'):
        data = path.read_bytes()
        if b'.agent-weave-desktop' in data:
            data = data.replace(b'.agent-weave-desktop', b'.t3-personal')
            compile(data, str(path), 'exec')
            path.write_bytes(data)
    helper = DIR/'open_web.py'
    compile(helper.read_bytes(), str(helper), 'exec')
    shutil.copyfile(helper, folder/'open_web.py')


def run():
    root = DIR.parents[1]
    if DIR.parent.name.lower() == 'repo' and (root/'app/manage.py').is_file():
        from windows.portable import main
    else:
        from common.deploy import main
    main()
