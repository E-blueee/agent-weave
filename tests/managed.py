"""Check isolation of a registered Linux checkout without using the live profile."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from linux.managed import local_entry


def reject():
    try:
        local_entry(repo, home)
    except (OSError, ValueError):
        return
    raise AssertionError("Accepted untrusted launcher")


with tempfile.TemporaryDirectory() as tmp:
    home = Path(tmp)
    repo = home / 'checkout'
    repo.mkdir()
    data = home / '.local/share/agent-weave'
    entry = home / '.local/opt/agent-weave/manager.py'
    assert local_entry(repo, home) is None
    for directory in (data, entry.parent):
        directory.mkdir(parents=True, mode=0o700)
    entry.write_bytes(b'pass')
    entry.chmod(0o600)
    config = data / 'installation.json'
    config.write_text(json.dumps(dict(checkout=str(repo.resolve()),
                                     managerSha256=hashlib.sha256(entry.read_bytes()).hexdigest())))
    config.chmod(0o600)
    assert local_entry(repo, home) == entry
    assert local_entry(home / 'other', home) is None
    entry.chmod(0o666)
    reject()
    entry.chmod(0o600)
    entry.write_bytes(b'changed')
    reject()
    entry.rename(home / 'backup')
    entry.symlink_to(home / 'backup')
    (home / 'backup').write_bytes(b'pass')
    reject()
    config.unlink()
    config.symlink_to(home / "missing")
    reject()
print('PASS Linux profile registration, path, permissions and digest')
