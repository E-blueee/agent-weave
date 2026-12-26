"""Exercise the preview updater against a local Git fixture. No credentials or real installs."""
import json, os, subprocess, sys, tempfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import updates
from common.deploy import Installation
from common.targets import target


def git(root, *args):
    return subprocess.check_output(['git','-C',str(root),*args],text=True).strip()


def publish(version):
    (origin/'VERSION').write_text(version+'\n')
    (origin/'CHANGELOG.md').write_text('# Demo\n\n## '+version+'\n\n- Local test\n')
    git(origin,'add','VERSION','CHANGELOG.md')
    git(origin,'-c','user.name=Fixture','-c','user.email=demo@example.invalid','commit','-qm','demo')
    return git(origin,'rev-parse','HEAD')


def refuses(code, op, expected=None):
    try:
        updates.perform(app,op,expected)
    except updates.CannotUpdate as exc:
        assert str(exc)==code, str(exc)
    else:
        raise AssertionError(code)


def check_credentials():
    failed = subprocess.CalledProcessError(128, 'git')
    for op in ('ls-remote', 'fetch'):
        args = [op, updates.REPO, 'refs/heads/main']
        with patch.object(subprocess, 'check_output', return_value='tip\n') as run:
            assert updates.read_git(*args) == 'tip'
            assert run.call_count == 1
            assert run.call_args.args[0] == ['git', '-C', str(updates.ROOT), *args]
            env = run.call_args.kwargs['env']
            assert (env['GIT_TERMINAL_PROMPT'], env['GCM_INTERACTIVE'], env['GH_PROMPT_DISABLED']) == ('0','Never','1')
        with patch.object(subprocess, 'check_output', side_effect=failed) as run:
            try:
                updates.read_git(*args)
            except updates.CannotUpdate as exc:
                assert str(exc) == 'network'
            else:
                raise AssertionError('failed remote read accepted')
            assert run.call_count == 1
    with patch.object(subprocess, 'check_output', side_effect=failed) as run:
        try:
            updates.read_git('merge', '--ff-only', 'tip')
        except updates.CannotUpdate as exc:
            assert str(exc) == 'checkout'
        else:
            raise AssertionError('failed merge accepted')
        assert run.call_count == 1


check_credentials()
print('PASS noninteractive Git reads, failed remote reads and merges report clear errors')
with tempfile.TemporaryDirectory() as folder:
    base=Path(folder)
    origin=base/'upstream'
    origin.mkdir()
    git(origin,'init','-q')
    git(origin,'symbolic-ref','HEAD','refs/heads/main')
    first=publish('1.2.0')
    repo=base/'client'
    git(base,'clone','-q',str(origin),str(repo))
    app=Installation(target(),base/'profile')
    app.check_host()
    for tag in ('old','current'):
        d=app.releases/tag
        d.mkdir()
        (d/'source.json').write_text(json.dumps({'commit':first}))
    app.store({'current':'current','previous':'old'})
    with patch.object(updates,'REPO',git(repo,'remote','get-url','origin')),patch.object(updates,'ROOT',repo):
        assert not updates.check(app)['available']
        second=publish('1.2.1')
        check=updates.check(app)
        assert check['tip']==second and check['available'] and 'Local test' in check['changes']
        assert git(repo,'rev-parse','HEAD')==first
        (repo/'untracked').touch()
        refuses('dirty','panel-install',second)
        (repo/'untracked').unlink()
        third=publish('1.2.2')
        refuses('changed','panel-install',second)
        assert git(repo,'rev-parse','HEAD')==first
        # Stub only the installer command, leaving real Git and file locks in place.
        with patch.object(app,'command',return_value=[sys.executable,'-c','raise SystemExit(1)']):
            try:updates.perform(app,'panel-install',third)
            except subprocess.CalledProcessError:pass
            else:raise AssertionError('failed build accepted')
        assert app.state()['current']=='current' and updates.check(app)['available']
        assert git(repo,'rev-parse','HEAD')==third
        with patch.object(app,'command',return_value=[sys.executable,'-c','pass']) as install:
            updates.perform(app,'panel-install',third)
            install.assert_called_once_with('install')
        refuses('changed','panel-rollback','surprise')
        with patch.object(app,'release') as verify:
            updates.perform(app,'panel-rollback','old')
            verify.assert_called_once_with('old')
            assert app.state()=={'current':'old','previous':'current'}
        git(repo,'remote','set-url','origin','https://example.invalid/invalid.git')
        refuses('origin','panel-check')
print('PASS local Git check, pinned upgrade, dirty and changed source, build failure, retry and rollback')
