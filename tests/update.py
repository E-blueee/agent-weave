import hashlib, json, sys, tempfile
from pathlib import Path
from unittest.mock import patch
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from common.deploy import Installation, REPO
from common.protocol.distribute import sync
from common.targets import target

with tempfile.TemporaryDirectory() as tmp:
    base=Path(tmp)
    for name in ('linux','windows'):
        installer=Installation(target(name),base)
        with patch('common.deploy.git',side_effect=[REPO,'','main','','same','same']) as git:
            installer.update(check_only=True)
            assert git.call_args_list[3].args==('fetch','--no-tags',REPO,'refs/heads/main')
        with patch('common.deploy.git',side_effect=[REPO,'','main','','new','old','log','']) as git, \
                patch('builtins.input',return_value='y'), patch('subprocess.run') as build:
            installer.update()
            assert git.call_args_list[-1].args==('merge','--ff-only','new')
            build.assert_called_once()
        with patch('common.deploy.git',return_value='https://example.invalid/other.git') as git:
            try:installer.update()
            except ValueError:pass
            else:raise AssertionError('untrusted source')
            assert git.call_count==1
    spec=json.loads((root/'versions.json').read_text())
    assert spec['channel']=='public'
    if spec['android'] is None:
        try:sync(base,spec)
        except ValueError:pass
        else:raise AssertionError('unpublished APK offered')
    src=spec['androidSource']
    spec['android']=dict(src,tag='android-'+src['version'])
    fake=base/'demo.apk'
    fake.write_bytes(b'fixture')
    spec['android'].update(size=7,sha256=hashlib.sha256(fake.read_bytes()).hexdigest())
    try:sync(base,{**spec,'channel':'other'},fake)
    except ValueError:pass
    else:raise AssertionError('foreign channel accepted')
    sync(base,spec,fake)
    meta=base/'mobile-update/manifest.json'
    old=meta.read_bytes()
    with patch('subprocess.run',side_effect=AssertionError('unexpected network')):
        sync(base,spec)
    for change in (dict(build=src['build']-1),dict(build=src['build']+1,sha256='c'*64),dict(protocol=999)):
        other={**spec,'android':{**spec['android'],**change}}
        try:sync(base,other,fake)
        except ValueError:pass
        else:raise AssertionError('should fail closed')
        assert meta.read_bytes()==old
    archive=next(meta.parent.glob('release-*.zip'))
    archive.write_bytes(b'corrupt')
    try:sync(base,spec)
    except ValueError:pass
    else:raise AssertionError('corrupt archive accepted')
    assert meta.read_bytes()==old
print('PASS public repository, source-only mode, mobile transfer, version and digest protection')
