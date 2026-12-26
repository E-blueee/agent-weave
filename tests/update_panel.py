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
    (origin/'versions.json').write_text('{"desktopChannels":["main","dev"]}')
    git(origin,'add','versions.json')
    first=publish('1.2.0')
    repo=base/'client'
    git(base,'clone','-q',str(origin),str(repo))
    entry=base/'fixture.py'
    entry.write_text('import sys, pathlib\npathlib.Path(__file__).with_suffix(".out").write_text(sys.argv[1])')
    app=Installation(target(),base/'profile',entry=entry)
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
        git(origin,'switch','-qc','dev')
        (origin/'versions.json').write_text('{}')
        git(origin,'add','versions.json')
        publish('0.3.0-dev.1')
        refuses('unsupported','panel-check-dev')
        (origin/'versions.json').write_text('{"desktopChannels":["main","dev"]}')
        git(origin,'add','versions.json')
        dev=publish('0.3.0-dev.2')
        with patch.object(app, 'entry', repo/'windows'/'portable.py'):
            refuses('unsupported','panel-check-dev')
        preview=updates.perform(app,'panel-check-dev',None)
        assert preview['channel']=='main' and preview['target']=='dev' and preview['available']
        assert git(repo,'branch','--show-current')=='main'
        assert preview['review']=='main:dev:'+dev and preview['version']=='0.3.0-dev.2'
        (repo/'dirty').touch()
        refuses('dirty','panel-install',preview['review'])
        (repo/'dirty').unlink()
        with patch.object(app,'command',return_value=[sys.executable,'-c','raise SystemExit(1)']):
            try:updates.perform(app,'panel-install',preview['review'])
            except subprocess.CalledProcessError:pass
            else:raise AssertionError('failed channel install accepted')
        assert git(repo,'branch','--show-current')=='main'
        assert updates.perform(app,'panel-install',preview['review'])['channel']=='dev'
        assert entry.with_suffix('.out').read_text()=='install'
        refuses('changed','panel-install',preview['review'])
        assert updates.check(app)['tip']==dev
        with patch.object(app,'release',return_value=app.releases/'old'):
            assert app.status()['channel']=='dev'
        # The old panel after rollback sends a bare SHA, even on dev.
        legacy=publish('0.3.0-dev.3')
        assert updates.perform(app,'panel-check',None)['tip']==legacy
        entry.with_suffix('.out').unlink()
        (repo/'dirty').touch()
        refuses('dirty','panel-install',legacy)
        (repo/'dirty').unlink()
        refuses('changed','panel-install',third)  # main tip cannot switch a legacy UI.
        refuses('changed','panel-install',dev)    # stale dev tip
        assert git(repo,'rev-parse','HEAD')==dev and not entry.with_suffix('.out').exists()
        assert updates.perform(app,'panel-install',legacy)['channel']=='dev'
        assert git(repo,'rev-parse','HEAD')==legacy and entry.with_suffix('.out').read_text()=='install'
        latest=publish('0.3.0-dev.4')
        with patch.object(app.system,'notify') as alert:
            app.notify()
            app.notify()
            assert alert.call_count==1 and 'dev' in alert.call_args.args[0]
        with patch('builtins.input',return_value='n'):
            app.update()
        assert git(repo,'rev-parse','HEAD')==legacy
        entry.with_suffix('.out').unlink()
        with patch('builtins.input',return_value='y'):
            app.update()
        assert git(repo,'rev-parse','HEAD')==latest and entry.with_suffix('.out').read_text()=='install'
        stable=updates.perform(app,'panel-check-main',None)
        assert updates.perform(app,'panel-install',stable['review'])['channel']=='main'
        assert git(repo,'rev-parse','HEAD')==third
        git(repo,'switch','-qc','experiment')
        refuses('branch','panel-check')
        refuses('branch','panel-install',latest)
        git(repo,'switch','-q','dev')
        git(repo,'-c','user.name=Fixture','-c','user.email=demo@example.invalid','commit','--allow-empty','-qm','local')
        unpublished=git(repo,'rev-parse','HEAD')
        publish('0.3.0-dev.5')
        refuses('diverged','panel-check')
        refuses('diverged','panel-install',latest)
        refuses('diverged','panel-check-main')
        assert git(repo,'rev-parse','HEAD')==unpublished
        git(repo,'switch','-q','main')
        refuses('diverged','panel-check-dev')
        git(repo,'remote','set-url','origin','https://example.invalid/invalid.git')
        refuses('origin','panel-check')
print('PASS local Git check, pinned upgrade, dirty and changed source, build failure, retry and rollback')
print('PASS reviewed main/dev switches, CLI, notifications, selected entry, diverged branches and failed switches')
