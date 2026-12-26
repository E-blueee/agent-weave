"""Make reproducible public patch archives from a verified desktop release commit."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools.version import SEMVER, compare, from_git, order, validate


def prepare(out):
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=ROOT)

    rev = git('rev-parse', 'HEAD').decode().strip()
    if rev != os.environ.get('GITHUB_SHA', rev):
        raise ValueError('Unexpected checkout')
    version = git('show', rev + ':VERSION').decode().strip()
    spec = json.loads(git('show', rev + ':versions.json'))
    validate(spec, version)
    if not order(version)[3]:
        print('Skipping development version', version)
        return
    if os.environ.get('BEFORE'):
        previous = from_git(ROOT, os.environ['BEFORE'])
        compare(previous, spec)
        if previous['desktop'] == version:
            raise ValueError('Stable version was not advanced')
    for tag in git('tag', '--list', 'v*').decode().splitlines():
        if SEMVER.fullmatch(tag[1:]) and order(tag[1:])[3] and order(tag[1:]) >= order(version):
            raise ValueError('Release version must exceed existing stable tags')
    note = git('show', rev + ':CHANGELOG.md').decode().split('\n## ', 2)[1]
    title, _, body = note.partition('\n')
    if title.strip() != version or not body.strip():
        raise ValueError('Missing stable release notes')
    out.mkdir()
    prefix = 'Agent-Weave-' + version + '-source'
    hashes = []
    for extension in ('tar.gz', 'zip'):
        dest = out / (prefix + '.' + extension)
        git('archive', '--format=' + extension, '--prefix=' + prefix + '/', '-o', str(dest), rev)
        hashes.append(hashlib.sha256(dest.read_bytes()).hexdigest() + '  ' + dest.name)
    (out / 'SHA256SUMS').write_text('\n'.join(hashes) + '\n', encoding='ascii')
    (out / 'notes.md').write_text(
        'Windows and Linux patch source · Windows 与 Linux 补丁源码\n\n'
        + body.strip() + '\n\nCommit ' + rev + '\n', encoding='utf8')
    if 'GITHUB_OUTPUT' in os.environ:
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf8') as stream:
            print('tag=v' + version, file=stream)


if __name__ == '__main__':
    prepare(Path(sys.argv[1]).resolve())
