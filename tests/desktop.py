"""Verify a native desktop package without installing or starting any user application."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from common.deploy import Installation
from common.targets import target
from test_build import smoke


def run(*args):
    subprocess.run(args, check=True, cwd=ROOT, env=dict(os.environ, PYTHON=sys.executable,
                   PYTHONUTF8='1', PYTHONDONTWRITEBYTECODE='1'))


def check(source, platform):
    config = json.loads((ROOT / 'versions.json').read_text(encoding='utf8'))
    assert config['desktop'] == (ROOT / 'VERSION').read_text().strip()
    assert config['desktopTargets'] == ['linux','windows']
    assert config['upstream'] == '0.1.15'
    for paths in json.loads((ROOT/'common/features/catalog.json').read_text()).values():
        for name in paths:
            assert (ROOT/name).exists() and ROOT in (ROOT/name).resolve().parents, name
    run(sys.executable,'-B','test_portable.py')
    run(sys.executable, '-B', 'tools/version.py', 'check')
    for suite in ('version', 'snapshots', 'retention'):
        run(sys.executable, '-B', f'tests/{suite}.py')
    if platform == 'linux':
        run(sys.executable, '-B', 'tests/android_cache.py')
        run(sys.executable, '-B', 'tests/managed.py')
        run(sys.executable, '-B', 'tests/release_source.py')
        run(sys.executable, '-B', 'tools/test_gallery.py')
        run(sys.executable,'-B','test_parity.py',str(source))
    # smoke builds twice, rolls back, rejects damaged input, and checks platform isolation.
    hashes = smoke(source,platform)
    run(sys.executable,'-B','tests/preview.py')
    return hashes


def main():
    if not __debug__:
        raise SystemExit("Run with assertions enabled")
    parser=argparse.ArgumentParser()
    group=parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--source',type=Path,help='Existing unmodified extracted application')
    group.add_argument('--download',action='store_true',help='Use the pinned official installer')
    parser.add_argument('--digest',type=Path)
    args=parser.parse_args()
    system=target()
    system.check_host()
    with tempfile.TemporaryDirectory() as temp:
        source=args.source.resolve() if args.source else Installation(system,Path(temp)).original(None)
        hashes=check(source,system.NAME)
    if args.digest:
        args.digest.write_text(json.dumps(hashes),encoding='utf8')
    print('PASS native',system.NAME,hashes)


if __name__=='__main__':
    main()
