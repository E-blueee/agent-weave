"""Only temporary installations. No real release or profile is modified."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from unittest.mock import Mock, patch
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import retention
from common.bundle import digest
from common.deploy import Installation
from common.targets import target


def make(app, *, extra=False, legacy=False):
    tag = '0.3.0-dev.7-' + uuid4().hex[:10]
    with tempfile.TemporaryDirectory(dir=app.releases) as temp:
        staged = Path(temp)/'desktop'
        (staged/'resources/weave/services').mkdir(parents=True)
        exe = staged/app.system.EXE
        exe.write_bytes(b'program')
        if os.name == 'posix':
            (staged/'alias').symlink_to(exe.name)
        checks = {}
        for name in app.system.ARCHIVES:
            archive = staged/'resources'/name
            archive.write_bytes(b'archive')
            checks[name] = digest(archive)
        (staged/'checks.json').write_text(json.dumps(checks))
        (staged/'source.json').write_text(json.dumps(dict(platform=app.system.NAME, commit=None)))
        if extra:
            (staged/'account.sqlite').touch()
        if not legacy:
            assert retention.record(app, staged, tag) == (not extra)
        staged.rename(app.releases/tag)
    return tag


def cases(app, adapter):
    root = app.releases
    current, previous, older = make(app), make(app), make(app)
    assert not retention.prune(app, apply=True)['removed']
    app.store(dict(current=current, previous=previous))
    private, legacy = make(app, extra=True), make(app, legacy=True)
    damaged, changed, unknown = make(app), make(app), make(app)
    (root/damaged/'resources/app.asar').write_bytes(b'damaged')
    (root/changed/app.system.EXE).write_bytes(b'changed')
    (root/unknown/'notes.txt').write_text('late personal file')
    mounted, running = make(app), make(app)
    protected = {current,previous,private,legacy,damaged,changed,unknown,mounted,running}
    if os.name == 'posix':
        redirected = make(app)
        secret = app.base/'private'
        secret.write_text('not a build')
        (root/redirected/'alias').unlink()
        (root/redirected/'alias').symlink_to(secret)
        hardlink = make(app)
        os.link(secret, root/hardlink/'other')
        protected.update({redirected, hardlink})
    # Even a clean-looking directory cannot borrow another release's receipt.
    retention._receipt(app, legacy).write_bytes(retention._receipt(app, older).read_bytes())
    original = app.state_file.read_bytes()
    with patch.object(adapter,'mounts',return_value={root/mounted/'resources'}):
        with patch.object(adapter,'active',side_effect=PermissionError):
            result = retention.prune(app, apply=True)
            assert not result['removed'] and result['skipped']['*']=='verification-unavailable'
        with patch.object(adapter,'active',side_effect=ImportError):
            assert not retention.prune(app, apply=True)['removed']
        with patch.object(adapter,'active',return_value={running}):
            dry = retention.prune(app)
            assert not dry['apply'] and dry['candidates']==[older] and not dry['removed'], dry
            assert dry['bytes'] > 0 and (root/older).is_dir()
            assert dry['skipped'][running]=='in-use'
            assert dry['skipped'][private]=='unmanaged'
            assert dry['skipped'][legacy]=='unverified-or-changed'
            done = retention.prune(app, apply=True)
            assert done['apply'] and done['removed']==[older] and done['bytes']==dry['bytes']
            assert not retention._receipt(app, older).exists()
            assert {p.name for p in root.iterdir()} == protected
            assert not retention.prune(app, apply=True)['removed']
            assert app.state_file.read_bytes() == original
            # A broken rollback target blocks the cleanup of unrelated builds.
            fallback = root/previous/'resources/app.asar'
            fallback.write_bytes(b'changed')
            extra = make(app)
            assert not retention.prune(app, apply=True)['removed'] and (root/extra).exists()
            fallback.write_bytes(b'archive')
        with patch.object(adapter,'active',side_effect=[{running},{running,extra}]):
            assert not retention.prune(app, apply=True)['removed'] and (root/extra).exists()
        def late(tags):
            if len(tags)==1:
                (root/extra/'notes.txt').touch()
            return {running}
        with patch.object(adapter,'active',side_effect=late):
            result = retention.prune(app, apply=True)
            assert not result['removed'] and (root/extra/'notes.txt').is_file()
    if os.name=='posix':
        assert secret.read_text() == 'not a build'


with tempfile.TemporaryDirectory() as tmp:
    home=Path(tmp).resolve()
    app=Installation(target(), home/'data', releases=home/'app/releases')
    app.releases.mkdir(parents=True)
    app.base.mkdir()
    adapter=retention._adapter(app)
    cases(app,adapter)
    if sys.platform=='linux':
        token=uuid4().hex
        cwd=home/uuid4().hex
        cwd.mkdir()
        # Hold a subprocess by its input pipe, avoid racing process startup.
        code="import sys; print('ready',flush=True); sys.stdin.readline()"
        with subprocess.Popen([sys.executable,'-B','-c',code],env=dict(os.environ,AW_FIXTURE=token),
                              cwd=cwd,stdin=subprocess.PIPE,stdout=subprocess.PIPE) as child:
            try:
                assert child.stdout.readline().strip()==b'ready'
                pids = [adapter.PROC/str(pid) for pid in (os.getpid(),child.pid)]
                with patch.object(Path, 'iterdir', autospec=True, side_effect=(
                        lambda p, original=Path.iterdir: iter(pids) if p==adapter.PROC else original(p))):
                    assert adapter.active([token,cwd.name])=={token,cwd.name}
                    assert adapter.active([token],env_keys={'PATH'},ignore_self=True)==set()
                assert Path('/') in adapter.mounts()
            finally:
                child.stdin.close()

from windows import build_refs
fake=Mock()
fake.pid=os.getpid()
fake.username.return_value='alice'
fake.exe.return_value='C:/Desktop/app.exe'
fake.cwd.return_value='C:/profile'
fake.cmdline.return_value=['--mode=desktop']
fake.environ.return_value={'PATH':'C:/releases/RETAIN-BUILD'}
fake.open_files.return_value=[]
fake.memory_maps.return_value=[]
psutil=Mock()
psutil.Process.return_value=fake
psutil.process_iter.return_value=[fake]
with patch.dict(sys.modules, psutil=psutil):
    assert build_refs.active(['retain-build','other'])=={'retain-build'}
print('PASS retention preview, protected builds, process and environment use, tampering and races')
