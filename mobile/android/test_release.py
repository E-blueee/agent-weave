"""Offline publication checks. Never create a tag or contact a remote."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
from unittest.mock import patch
import zipfile

import publish
import release

revision = 'a' * 40
other = 'b' * 40


def rejected(fn, *args):
    try:
        fn(*args)
    except ValueError:
        return
    raise AssertionError('Expected publication to be rejected')


def badging(version, build, label='AgentWeave'):
    return (f"package: name='com.t3tools.t3code.preview' versionCode='{build}' versionName='{version}'\n"
            f"application-label:'{label}'\nnative-code: 'arm64-v8a'")


def publication(root, version, wire, branch):
    spec = dict(version=version, build=15, protocol=1)
    (root/'versions.json').write_text(json.dumps(dict(protocol=1, androidSource=spec)))
    assert release.android_spec() == spec and release.wire_version(spec) == wire
    tag, preview = 'android-' + wire, branch == 'dev'
    apk = root/f'agent_weave-{wire}-arm64.apk'
    checksum = apk.with_suffix('.apk.sha256')
    old = root/'previous.apk'
    for path, stamp in ((old, other), (apk, revision)):
        with zipfile.ZipFile(path, 'w') as z:
            z.writestr('assets/common.bin', bytes(range(256))*256)
            z.writestr(release.SOURCE_ASSET, stamp)
            z.writestr('assets/agent-weave-LICENSE.txt', 'fixture')
    base_digest = hashlib.sha256(old.read_bytes()).hexdigest()
    delta = root/f'agent_weave-{wire}-arm64-from-p14-{base_digest}.awd'
    unrelated = root/f'agent_weave-{wire}-arm64-from-p13-{base_digest}.awd'
    unrelated.write_bytes(b'unrelated')
    files = [apk, checksum] if preview else [apk, checksum, delta]
    sig = 'Signer #1 certificate SHA-256 digest: ' + 'c'*64
    previous = badging('2.5.0-p14', 14, 'agent_weave')
    with patch.object(publish, 'bt', root, create=True), \
            patch.object(publish.subprocess, 'check_output', side_effect=[previous, previous, badging(version, 15)]):
        assert publish.identity(root/'previous.apk', previous=True) == 14
        rejected(publish.identity, apk)
        assert publish.identity(apk) == 15
    with patch.object(release, 'output', side_effect=[sig, badging(version, 15), sig, badging('0.2.0', 15)]):
        rejected(release.check, apk, root/'previous.apk', root, spec)
    for stale in ('agent_weave', 'Agent Weave', 'T3 Code Preview'):
        with patch.object(release, 'output', side_effect=[sig, badging(version, 15, stale), sig, previous]):
            rejected(release.check, apk, root/'previous.apk', root, spec)

    # Exercise verification, tagging, draft checks and publishing without invoking gh.
    fault = None

    def fake(*args):
        if args[0] == root/'apksigner':
            return sig
        if args[0] == root/'aapt2':
            return badging(version, 15) if args[-1] == apk else previous
        assert args[0] == 'gh'
        if args[1] == 'release':
            assert args[3] == tag
            if args[2] == 'create':
                assert ('--prerelease' in args) == preview
                assert args[4:args.index('--draft')] == tuple(map(str, files))
                assert args[args.index('--title') + 1] == 'AgentWeave Android ' + version
                return ''
            assert args[2] == 'view'
            return json.dumps(dict(isDraft=True, databaseId=1))
        if args[2] == f'repos/{release.REPO}/commits/{branch}':
            if fault == 'local':
                delta.write_bytes(b'swapped')
            return revision
        if args[2] == f'repos/{release.REPO}/git/matching-refs/tags/android-':
            return '[{"ref":"refs/tags/android-2.5.0-p14"}]'
        if args[2:4] == ('--method', 'PATCH'):
            assert fault is None
            assert 'prerelease='+json.dumps(preview) in args
            return 'offline'
        assert args[2] == f'repos/{release.REPO}/releases/1'
        assets = [dict(name=p.name, state='uploaded', size=p.stat().st_size,
                       digest='sha256:'+hashlib.sha256(p.read_bytes()).hexdigest()) for p in files]
        if fault == 'missing':
            assets.pop()
        elif fault == 'duplicate':
            assets.append(assets[-1])
        elif fault:
            assets[-1][fault] = {'digest': 'sha256:'+'0'*64, 'size': 0, 'state': 'new'}[fault]
        return json.dumps(dict(draft=True, prerelease=preview, tag_name=tag, target_commitish=revision, assets=assets))

    argv = ['release.py', str(apk), str(old), str(root)]
    with patch.object(sys, 'argv', argv), patch.object(release, 'source_stamp', return_value=revision), \
            patch.object(release.delta, 'create', wraps=release.delta.create) as create, \
            patch.object(release, 'output', side_effect=fake) as calls, patch('builtins.print'):
        release.main()
        assert all(c.args[0] != 'gh' for c in calls.call_args_list)
        assert checksum.read_bytes() == f'{hashlib.sha256(apk.read_bytes()).hexdigest()}  {apk.name}\n'.encode()
        assert delta.exists() == (not preview)
        assert create.call_count == (0 if preview else 1)

        argv.extend(['--publish', '--notes', str(root/'versions.json')])
        release.main()
        assert calls.call_args.args[2:4] == ('--method', 'PATCH')
        assert create.call_count == (0 if preview else 1)
        assert unrelated.read_bytes() == b'unrelated'
        if preview:
            return

        for fault in ('missing', 'duplicate', 'digest', 'size', 'state', 'local'):
            calls.reset_mock()
            rejected(release.main)
            if fault == 'local':
                assert all(c.args[:3] != ('gh', 'release', 'create') for c in calls.call_args_list)

        # A conflicting file left by another build cannot be reused or overwritten.
        calls.reset_mock()
        rejected(release.main)
        assert all(c.args[0] != 'gh' for c in calls.call_args_list)
        assert delta.read_bytes() == b'swapped' and create.call_count == 1


def size_limit(root):
    old = root/'previous.apk'
    for size in (79, 80, 81):
        apk = root/f'limit-{size}.apk'
        apk.write_bytes(b'x'*100)
        with patch.object(release.delta, 'create', side_effect=lambda a, b, path: path.write_bytes(b'd'*size)):
            result = release.prepare_delta(old, 14, apk)
        assert bool(result) == (size < 80)
        assert bool(list(root.glob(f'{apk.stem}-*.awd'))) == (size < 80)


release.android_spec()  # Check the current repository as well as the fixtures.
with tempfile.TemporaryDirectory() as tmp, patch.object(release, 'ROOT', Path(tmp)):
    root = Path(tmp)
    spec = {'version': '2.5.0-p14', 'build': 14, 'protocol': 1}
    tag = 'android-' + spec['version']
    config = root/'versions.json'
    for override in ({'build': 13}, {'version': 'x-p14'}, {'protocol': 2}, {'version': '0.3.0'},
                     {'version': '0.3.0-dev.01', 'build': 15}, {'version': '0.3.0', 'build': 10**9}):
        config.write_text(json.dumps(dict(protocol=1, androidSource={**spec, **override})))
        rejected(release.android_spec)
    config.write_text(json.dumps(dict(protocol=1, androidSource=spec)))
    assert release.android_spec() == spec
    assert release.wire_version(spec) == '2.5.0-p14'
    publication(root, '0.3.0', '0.3.0-p15', 'main')
    publication(root, '0.3.0-dev.1', '0.3.0-dev.1-p15', 'dev')
    size_limit(root)

    apk = root/'demo.apk'
    with zipfile.ZipFile(apk, 'w') as z:
        z.writestr(release.SOURCE_ASSET, revision + '\n')
    assert release.source_stamp() == 'development'
    (root/'.git').mkdir()
    with patch.object(release, 'output', return_value=' M local'):
        assert release.source_stamp() == 'development'
    with patch.object(release, 'output', side_effect=['', revision]):
        assert release.source_stamp() == revision
    with patch.object(release, 'source_stamp', return_value=other):
        rejected(release.publish_target, apk, tag)
    with patch.object(release, 'source_stamp', return_value=revision):
        with patch.object(release, 'output', return_value=other):
            rejected(release.publish_target, apk, tag)
        existing = json.dumps([{'ref': 'refs/tags/' + tag}])
        with patch.object(release, 'output', side_effect=[revision, existing]):
            rejected(release.publish_target, apk, tag)
        newer = json.dumps([{'ref': 'refs/tags/android-0.3.0-dev.1-p15'}])
        with patch.object(release, 'output', side_effect=[revision, newer]):
            rejected(release.publish_target, apk, 'android-0.3.0-p15')
        stable = json.dumps([{'ref': 'refs/tags/android-0.3.2-p16'}])
        with patch.object(release, 'output', side_effect=[revision, stable]):
            rejected(release.publish_target, apk, 'android-0.3.1-p17')
        preview = json.dumps([{'ref': 'refs/tags/android-0.4.0-dev.1-p16'}])
        with patch.object(release, 'output', side_effect=[revision, preview]):
            assert release.publish_target(apk, 'android-0.3.1-p17') == revision
        with patch.object(release, 'output', side_effect=[revision, preview]):
            rejected(release.publish_target, apk, 'android-0.4.0-dev.1-p15')
        with patch.object(release, 'output', side_effect=[revision, '[]']) as calls:
            assert release.publish_target(apk, tag) == revision
            assert calls.call_args_list[0].args[2] == 'repos/E-blueee/agent-weave/commits/main'
        with zipfile.ZipFile(apk, 'w'):
            pass
        rejected(release.publish_target, apk, tag)
print('PASS AgentWeave label, Android source, protocol, p14 compatibility, stable and dev releases, monotonic builds, verified delta assets')
