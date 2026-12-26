"""Offline approval, transition, and rollback checks in a temporary checkout."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools import version


def reject(error, func, *args):
    try:
        func(*args)
    except error:
        return
    raise AssertionError('Expected a rejection')


assert version.order('0.3.0-dev.2') < version.order('0.3.0-dev.10') < version.order('0.3.0')
assert version.order('0.3.0') < version.order('0.3.1-dev.1')
for invalid in ('v1.2.3', '1.2', '01.2.3', '0.1.0-dev.0', '0.1.0-dev.01', '2.5.0-p14',
                '1.2.3-beta.3', '0.3.0-dev.1-p15', '', None):
    reject(ValueError, version.order, invalid)


with tempfile.TemporaryDirectory() as folder:
    cwd = Path(folder)
    (cwd/'tools').mkdir()
    shutil.copyfile(ROOT/'tools/version.py', cwd/'tools/version.py')
    manifest, mirror = cwd/'versions.json', cwd/'VERSION'
    fixture = dict(channel='public', desktop='0.2.0-beta.9', desktopTargets=['linux', 'windows'],
                   protocol=1, androidSource=dict(version='2.5.0-p10', build=10, protocol=1),
                   other={'keep': True})
    manifest.write_text(json.dumps(fixture))
    mirror.write_text(fixture['desktop'] + '\n')
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')

    def git(*args):
        subprocess.run(['git', *args], cwd=cwd, env=env, check=True)

    def run(*args, fail=False):
        cmd = [sys.executable, '-B', 'tools/version.py', *args]
        proc = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True)
        assert (proc.returncode != 0) == fail, (args, proc.stdout, proc.stderr)
        return proc.stdout

    def files():
        return {p: p.read_bytes() for p in (manifest, mirror)}

    git('init', '-q')
    git('add', 'versions.json', 'VERSION')
    git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid',
        'commit', '-qm', 'legacy versions')
    fixture.update(desktop='0.3.0-dev.1', desktopChannels=['main', 'dev'],
                   androidSource=dict(version='2.5.0-p14', build=14, protocol=1))
    manifest.write_text(json.dumps(fixture))
    mirror.write_text(fixture['desktop'] + '\n')
    original = files()
    run('check', '--base', 'HEAD')
    run('check', '--stable', fail=True)
    result = run('suggest')
    assert all(v in result for v in ('0.3.0-dev.2', 'stable 0.3.0', 'patch 0.3.1', 'minor 0.4.0', 'major 1.0.0'))
    assert 'align 0.3.0-dev.1' in run('suggest', '--target', 'android')
    run('set', '0.3.0', '--target', 'all')
    run('set', '0.3.0', '--target', 'all', '--a', fail=True)
    run('set', '0.3.0', '--target', 'all', '--build', '14', '--approve', fail=True)
    run('set', '0.2.0', '--target', 'desktop', '--approve', fail=True)
    run('set', '0.3.0', '--target', 'desktop', '--build', '15', '--approve', fail=True)
    assert files() == original
    run('set', '0.3.0', '--target', 'all', '--approve')
    run('check', '--stable', '--base', 'HEAD')
    stable = json.loads(manifest.read_bytes())
    assert stable['desktop'] == '0.3.0' == stable['androidSource']['version']
    assert stable['other'] == fixture['other'] and stable['androidSource']['build'] == 15
    assert mirror.read_text() == '0.3.0\n'
    run('set', '0.3.1', '--target', 'android', '--build', '17', '--approve')
    phone = json.loads(manifest.read_bytes())
    assert phone['androidSource'] == dict(version='0.3.1', build=17, protocol=1)
    assert phone['desktop'] == '0.3.0' and mirror.read_text() == '0.3.0\n'
    run('set', '0.3.0', '--target', 'android', '--build', '18', '--approve', fail=True)
    run('set', '0.3.1-dev.1', '--target', 'desktop', '--approve')
    assert json.loads(manifest.read_bytes())['androidSource'] == phone['androidSource']
    run('check')
    mirror.write_text('stale')
    run('check', fail=True)
    run('sync')
    assert mirror.read_text() == 'stale'
    run('sync', '--approve')
    run('check')
    assert mirror.read_text() == '0.3.1-dev.1\n'

    # If the second replace fails, readers must still see a matching pair.
    before = files()
    after = {manifest: b'{}', mirror: b'new'}
    replace = version.replace

    def interrupted(path, data):
        if path == mirror:
            raise OSError('fixture')
        replace(path, data)

    with patch.object(version, 'replace', side_effect=interrupted):
        reject(OSError, version.save, before, after)
    assert files() == before
    mirror.write_bytes(b'concurrent')
    reject(ValueError, version.save, before, after)
    assert files() == {manifest: before[manifest], mirror: b'concurrent'}

print('PASS version suggestions, explicit approval, p14 transition, independent releases and interrupted writes')
