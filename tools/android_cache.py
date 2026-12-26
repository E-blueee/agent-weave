"""Conservative, user-local Linux maintenance for disposable Android build caches."""
import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import re
import stat
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from linux import build_refs

# Only descend through these exact directory layouts. Never walk the disposable
# checkout, SDK, Gradle home, emulator, downloaded packages or signing outputs.
RULES = (
    (r"tmp", r"metro-file-map-expo-[0-9a-f]{32}-[0-9a-f]{32}"),
    (r"tmp", r"kotlin-daemon\.\d{4}-\d\d-\d\d\.\d\d-\d\d-\d\d-\d{3}\.\d+\.log"),
    (r"tmp", r"metro-cache", r"[0-9a-f]{2}", r"[0-9a-f]{70}(?:\.mp)?"),
    (r"tmp", r"node-compile-cache", r"v\d+\.\d+\.\d+-[a-z0-9_]+-[0-9a-f]{8}-\d+", r"[0-9a-f]{8}"),
)
AGE_DAYS = 30


def busy(root):
    """Avoid disturbing a live build. A broken probe must never permit pruning."""
    if any(m == root or root in m.parents for m in build_refs.mounts()):
        return True
    # This process holds the directory lock. Ignore its own descriptor and
    # check only build variables, so an unrelated shell alias cannot pin a cache.
    return bool(build_refs.active({str(root)}, ignore_self=True, env_keys={
        'ANDROID_HOME', 'ANDROID_SDK_ROOT', 'GRADLE_USER_HOME', 'TMPDIR',
        'NODE_COMPILE_CACHE', 'METRO_CACHE_ROOT', 'JAVA_TOOL_OPTIONS',
    }))


@contextmanager
def directory(name, parent=None):
    fd = os.open(name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
    try:
        info = os.fstat(fd)
        if info.st_uid != os.getuid() or info.st_mode & 0o022:
            raise PermissionError('Unsafe cache ownership or permissions')
        yield fd
    finally:
        os.close(fd)


def eligible(fd, rule, cutoff, chain=()):
    for name in sorted(os.listdir(fd)):
        if not re.fullmatch(rule[0], name):
            continue
        info = os.stat(name, dir_fd=fd, follow_symlinks=False)
        if info.st_uid != os.getuid() or info.st_mode & 0o022:
            continue
        if len(rule) > 1:
            if stat.S_ISDIR(info.st_mode):
                with directory(name, fd) as child:
                    yield from eligible(child, rule[1:], cutoff, chain + (name,))
        elif (stat.S_ISREG(info.st_mode) and info.st_nlink == 1
              and max(info.st_atime, info.st_mtime) < cutoff):
            yield chain + (name,), info, fd


def maintain(root, apply=False):
    import fcntl
    result = dict(mode='apply' if apply else 'preview', days=AGE_DAYS, files=0, bytes=0)
    if root.resolve() != root:
        return dict(result, skipped='linked-root')
    if not root.exists():
        return dict(result, skipped='missing')
    cutoff = time.time() - AGE_DAYS * 86400
    with directory(root) as fd:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return dict(result, skipped='locked')
        if busy(root):
            return dict(result, skipped='in-use')
        candidates = {path: info for rule in RULES for path, info, _ in eligible(fd, rule, cutoff)}
        if not apply:
            return dict(result, files=len(candidates),
                        bytes=sum(i.st_blocks * 512 for i in candidates.values()))
        if not candidates:
            return result
        if busy(root):
            return dict(result, skipped='in-use')
        for rule in RULES:
            for path, info, parent in eligible(fd, rule, cutoff):
                previous = candidates.get(path)
                if (previous is None or not os.path.samestat(previous, info)
                        or previous.st_ctime_ns != info.st_ctime_ns):
                    continue
                # Never remove even an empty directory or a file outside a verified parent.
                os.unlink(path[-1], dir_fd=parent)
                result['files'] += 1
                result['bytes'] += info.st_blocks * 512
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true', help='Remove eligible cache files (default is preview)')
    args = parser.parse_args()
    if sys.platform != 'linux' or os.getuid() == 0:
        parser.error('Use a regular Linux account')
    try:
        result = maintain(Path.home() / '.cache/t3-android-preview', args.apply)
    except OSError as exc:
        print(json.dumps(dict(error=type(exc).__name__)))
        return 1
    print(json.dumps(result))
    return 0


if __name__ == '__main__':
    sys.exit(main())
