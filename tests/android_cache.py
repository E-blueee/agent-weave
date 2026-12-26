"""Exercise Android cache maintenance against disposable Linux fixtures only."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from unittest.mock import patch

if sys.platform != 'linux':
    print('SKIP Linux-only Android cache maintenance')
    raise SystemExit()

import fcntl

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools import android_cache as cache


def make(name, aged=True):
    p = root / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(b'fixture')
    if aged:
        os.utime(p, (old, old))
    return p


with tempfile.TemporaryDirectory() as temp:
    base = Path(temp).resolve()
    root = base / 'cache'
    old = time.time() - 31 * 86400
    assert cache.maintain(root)['skipped'] == 'missing'
    before = os.umask(0o077)
    try:
        prefix = 'tmp/metro-cache/0a/'
        samples = [
            make(prefix + 'a' * 70),
            make(prefix + 'b' * 70 + '.mp'),
            make('tmp/node-compile-cache/v26.14.0-x64-310b2ce3-1002/2946234e'),
            make('tmp/kotlin-daemon.2026-12-19.12-49-45-604.00.log'),
            make('tmp/metro-file-map-expo-' + 'a' * 32 + '-' + 'e' * 32),
        ]
        protected = [
            make(prefix + 'c' * 70, aged=False),
            make('tmp/aligned-12345.apk'),
            make('tmp/12345.apk'),
            make('tmp/release.jks'),
            make('tmp/unknown.log'),
            make('screen/testhome/settings.json'),
            make('upstream/src/index.tsx'),
            make('sdk/build-tools/aapt2'),
            make('home/.gradle/caches/build-cache-1/' + 'a' * 32),
            make('home/.gradle/caches/modules-2/module.jar'),
            make('downloads/dependency.zip'),
            make('release/app.apk'),
            make(prefix + 'd' * 70),
            make(prefix + 'e' * 70),
            make(prefix + 'f' * 70),
        ]
        os.link(protected[-3], base / 'other')
        os.utime(protected[-2], (time.time(), old))
        protected[-1].chmod(0o666)
        victim = make('outside/' + 'b' * 70)
        (root / 'tmp/metro-cache/0b').symlink_to(victim.parent)
        (root / prefix / ('0' * 70)).symlink_to(victim)
        alias = base / 'alias'
        alias.symlink_to(root)
        assert cache.maintain(alias, True)['skipped'] == 'linked-root'
        with patch.object(cache.build_refs, 'mounts', return_value={root / 'tmp/metro-cache'}):
            assert cache.maintain(root, True)['skipped'] == 'in-use'
        with patch.object(cache.build_refs, 'active', side_effect=PermissionError):
            try:
                cache.maintain(root, True)
            except PermissionError:
                pass
            else:
                raise AssertionError('Pruning after a failed process probe')
        with cache.directory(root) as fd:
            fcntl.flock(fd, fcntl.LOCK_SH)
            assert cache.maintain(root, True)['skipped'] == 'locked'

        # The helper holds a file in the synthetic checkout. Only its inherited
        # descriptor points to the cache. The real process probe should notice.
        with protected[-1].open('rb') as handle:
            child = subprocess.Popen([sys.executable, '-I', '-B', '-c',
                                      'import sys;sys.stdin.buffer.read()'],
                                     stdin=subprocess.PIPE, pass_fds=(handle.fileno(),))
            try:
                # Keep CI hosts' unrelated processes out of the fixture.
                proc = base / 'proc'
                proc.mkdir()
                for name in ('self', str(os.getpid()), str(child.pid)):
                    (proc / name).symlink_to(Path('/proc') / name)
                with patch.object(cache.build_refs, 'PROC', proc):
                    assert cache.maintain(root, True)['skipped'] == 'in-use'
            finally:
                child.communicate(input=b'')
        with patch.object(cache, 'busy', return_value=False):
            preview = cache.maintain(root)
            assert preview['files'] == len(samples) and preview['mode'] == 'preview'
            assert all(p.exists() for p in samples)
        with patch.object(cache, 'busy', side_effect=[False, True]):
            assert cache.maintain(root, True)['skipped'] == 'in-use'
        assert all(p.exists() for p in samples)

        def replace_during_scan(_):
            if check.call_count == 2:
                samples[0].replace(base / 'replaced')
                make(samples[0].relative_to(root))
            return False

        with patch.object(cache, 'busy', side_effect=replace_during_scan) as check:
            result = cache.maintain(root, True)
            assert result['mode'] == 'apply' and result['files'] == len(samples) - 1
        assert samples[0].exists() and not any(p.exists() for p in samples[1:])
        assert all(p.exists() for p in protected) and victim.exists()
        with patch.object(cache, 'busy', return_value=False):
            assert cache.maintain(root, True)['files'] == 1
            assert cache.maintain(root, True)['files'] == 0
    finally:
        os.umask(before)
print('PASS Android cache age, allowlist, preview, locks, active files, links, changed files and repeat runs')
