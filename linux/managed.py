"""Route only an explicitly registered checkout to its pinned user-local launcher."""
import hashlib
import json
import os
from pathlib import Path
import stat


def local_entry(root, home):
    data = home / ".local/share/agent-weave"
    config = data / "installation.json"
    if not config.exists() and not config.is_symlink():
        return None
    entry = home / ".local/opt/agent-weave/manager.py"
    for path in (data, config):
        check_private(path)
    registration = json.loads(config.read_text(encoding="utf8"))
    if registration["checkout"] != str(root.resolve()):
        return None
    for path in (entry.parent, entry):
        check_private(path)
    if hashlib.sha256(entry.read_bytes()).hexdigest() != registration["managerSha256"]:
        raise ValueError("Local launcher changed. Review the registration before continuing.")
    return entry


def check_private(path):
    info = path.lstat()
    if (info.st_uid != os.getuid() or info.st_mode & 0o022 or
            not (stat.S_ISDIR(info.st_mode) or stat.S_ISREG(info.st_mode))):
        raise ValueError("Unsafe local installation path")
