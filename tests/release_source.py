"""Test desktop release gating and asset checksums entirely offline."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as folder:
    fixture = Path(folder)
    (fixture / "tools").mkdir()
    shutil.copyfile(root / "tools/release_source.py", fixture / "tools/release_source.py")
    env = dict(os.environ, GITHUB_OUTPUT=str(fixture / "output"))
    env.pop("GITHUB_SHA", None)

    def run(*args):
        subprocess.run(args, check=True, cwd=fixture, env=env)

    def prepare(version):
        (fixture / "VERSION").write_text(version)
        (fixture / "versions.json").write_text(json.dumps(dict(desktop=version, channel="public")))
        (fixture / "CHANGELOG.md").write_text("# Changes\n\n## " + version + "\n\nExample\n")
        run("git", "add", "tools", "VERSION", "versions.json", "CHANGELOG.md")
        run("git", "-c", "user.name=Fixture", "-c", "user.email=test@example.invalid",
            "commit", "-qm", "fixture")
        run(sys.executable, "-B", "tools/release_source.py", "dist")

    run("git", "init", "-q")
    (fixture / "untracked").write_text("Not part of the release")
    prepare("1.2.3-dev.1")
    assert not (fixture / "dist").exists() and not (fixture / "output").exists()
    prepare("1.2.3")
    assert (fixture / "output").read_text().strip() == "tag=v1.2.3"
    dist = fixture / "dist"
    sums = (dist / "SHA256SUMS").read_text().splitlines()
    assert len(sums) == 2
    for line in sums:
        digest, name = line.split()
        assert hashlib.sha256((dist / name).read_bytes()).hexdigest() == digest
    with tarfile.open(next(dist.glob("*.tar.gz"))) as tar, zipfile.ZipFile(next(dist.glob("*.zip"))) as z:
        files = [entry.name for entry in tar if entry.isfile()]
        assert sorted(files) == sorted(n for n in z.namelist() if not n.endswith("/"))
        assert len(files) == 4 and all("untracked" not in name for name in files)
print("PASS stable-only desktop source archives, parity and hashes")
