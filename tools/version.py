"""Plan and validate Agent Weave versions. Only an approved set or sync writes files."""
import argparse
import copy
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
NUMBER = r'(0|[1-9][0-9]*)'
SEMVER = re.compile(rf'{NUMBER}\.{NUMBER}\.{NUMBER}(?:-dev\.([1-9][0-9]*))?')


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def order(value):
    match = isinstance(value, str) and SEMVER.fullmatch(value)
    require(match, 'Expected X.Y.Z or X.Y.Z-dev.N with N starting at 1')
    x, y, z, dev = match.groups()
    return int(x), int(y), int(z), dev is None, int(dev or 0)


def wire_version(spec):
    """Older phones parse the build number from the tag and APK filename."""
    version, build = spec['version'], spec['build']
    require(type(build) is int and 0 < build < 10**9, 'Invalid Android build')
    if version == f'2.5.0-p{build}' and build <= 14:
        return version
    order(version)
    require(build > 14, 'New Android builds must upgrade p14')
    return f'{version}-p{build}'


def validate(spec, mirror=None, *, stable=False):
    require(spec['channel'] == 'public' and spec['desktopTargets'] == ['linux', 'windows']
            and spec['desktopChannels'] == ['main', 'dev'], 'Unexpected desktop targets or channels')
    key = order(spec['desktop'])
    require(not stable or key[3], 'The stable desktop channel requires X.Y.Z')
    if mirror is not None:
        require(mirror.strip() == spec['desktop'], 'VERSION is out of sync with versions.json')
    mobile = spec['androidSource']
    wire_version(mobile)
    require(mobile['build'] >= 14, 'Do not roll back to an older Android source')
    require(type(spec['protocol']) is int and type(mobile['protocol']) is int
            and mobile['protocol'] == spec['protocol'], 'Incompatible mobile protocol')


def compare(old, new):
    # The original public branch predates the shared version scheme.
    previous = old['desktop']
    if re.fullmatch(r'0\.2\.0-beta\.[0-9]+', previous):
        previous = '0.2.0'
    require(order(new['desktop']) >= order(previous), 'Desktop version would decrease')
    a, b = old['androidSource'], new['androidSource']
    wire_version(a)
    if a != b:
        require(b['build'] > a['build'], 'Android versionCode must increase')
        if a['build'] > 14:
            require(order(b['version']) >= order(a['version']), 'Android version would decrease')


def from_git(root, ref):
    require(ref and not ref.startswith('-'), 'Invalid comparison revision')
    commit = subprocess.check_output(['git', 'rev-parse', '--verify', ref + '^{commit}'],
                                     cwd=root, text=True).strip()
    return json.loads(subprocess.check_output(['git', 'show', commit + ':versions.json'], cwd=root))


def suggest(spec, target):
    mobile = spec['androidSource']
    value = spec['desktop']
    if target == 'android':
        print('Next Android versionCode', mobile['build'] + 1)
        if mobile['build'] <= 14 or order(value) > order(mobile['version']):
            print('align', value)
        if mobile['build'] > 14:
            value = mobile['version']
    x, y, z, stable, n = order(value)
    print('dev', f'{x}.{y}.{z + 1}-dev.1' if stable else f'{x}.{y}.{z}-dev.{n + 1}')
    if not stable:
        print('stable', f'{x}.{y}.{z}')
    print('patch', f'{x}.{y}.{z + 1}')
    print('minor', f'{x}.{y + 1}.0')
    print('major', f'{x + 1}.0.0')


def proposed(current, target, version, build):
    order(version)
    new = copy.deepcopy(current)
    if target != 'android':
        new['desktop'] = version
    if target != 'desktop':
        mobile = new['androidSource']
        if mobile['version'] != version or build is not None:
            mobile.update(version=version, build=mobile['build'] + 1 if build is None else build)
    else:
        require(build is None, 'Use --build only with android or all')
    validate(new)
    compare(current, new)
    require(new != current, 'No version change requested')
    return new


def read(path):
    require(not path.is_symlink(), 'Refusing symbolic link ' + path.name)
    return path.read_bytes() if path.exists() else None


def replace(path, data):
    mode = stat.S_IMODE(path.stat().st_mode) if path.exists() else 0o644
    stream = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    temp = Path(stream.name)
    try:
        with stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        temp.chmod(mode)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


def save(before, after):
    """Keep changes local and recover the manifest if writing its mirror fails."""
    applied = []
    try:
        for path, data in after.items():
            if before[path] == data:
                continue
            require(all(read(p) == (after[p] if p in applied else raw)
                        for p, raw in before.items()), 'Concurrent version edit, recheck both files')
            replace(path, data)
            applied.append(path)
    except Exception:
        for path in reversed(applied):
            if read(path) == after[path]:
                replace(path, before[path])
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    check = commands.add_parser('check', help='Validate versions.json and VERSION')
    check.add_argument('--base', help='Compare against a prior Git revision')
    check.add_argument('--stable', action='store_true', help='Require a stable desktop version')
    plan = commands.add_parser('suggest', help='List candidates without modifying any files')
    plan.add_argument('--target', choices=['desktop', 'android'], default='desktop')
    change = commands.add_parser('set', help='Preview or apply an explicitly selected version')
    change.add_argument('version')
    change.add_argument('--target', choices=['all', 'desktop', 'android'], required=True)
    change.add_argument('--build', type=int, help='Override the next Android versionCode')
    sync = commands.add_parser('sync', help='Regenerate VERSION from the manifest')
    for cmd in (change, sync):
        cmd.allow_abbrev = False
        cmd.add_argument('--approve', action='store_true', help='Write the proposed files locally')
    args = parser.parse_args()
    manifest, mirror = ROOT/'versions.json', ROOT/'VERSION'
    before = {path: read(path) for path in (manifest, mirror)}
    current = json.loads(before[manifest])
    if args.command == 'sync':
        validate(current)
    else:
        require(before[mirror] is not None, 'Missing VERSION, use sync')
        validate(current, before[mirror].decode('utf8'), stable=getattr(args, 'stable', False))
    if args.command == 'suggest':
        return suggest(current, args.target)
    if args.command == 'check' and args.base:
        compare(from_git(ROOT, args.base), current)
    new = current
    if args.command == 'set':
        new = proposed(current, args.target, args.version, args.build)
    mobile = new['androidSource']
    print('Linux + Windows', new['desktop'], '| Android', mobile['version'], 'versionCode', mobile['build'])
    if args.command == 'check':
        return
    after = dict(before)
    if new != current:
        after[manifest] = (json.dumps(new, ensure_ascii=False, indent=2) + '\n').encode()
    if args.command == 'sync' or current['desktop'] != new['desktop']:
        after[mirror] = (new['desktop'] + '\n').encode()
    if args.approve:
        save(before, after)
        print('Local files synchronized. Review the diff and update release notes before committing.')
    else:
        print('Preview only. Re-run with --approve after approval.')


if __name__ == '__main__':
    try:
        main()
    except (KeyError, ValueError, TypeError, OSError, subprocess.CalledProcessError) as exc:
        raise SystemExit(f'Version check failed ({exc})')
