import hashlib, json, sys, tempfile
from pathlib import Path
from unittest.mock import patch
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from common.deploy import Installation
from common.protocol.distribute import sync
from common.targets import target

with tempfile.TemporaryDirectory() as tmp:
    base=Path(tmp)
    for name in ('linux','windows'):
        installer=Installation(target(name),base)
        for channel in ('main','dev'):
            tip='a'*40
            pin=f'{channel}:{channel}:{tip}'
            result=dict(channel=channel,version='1.0.0',tip=tip,available=True,changes='Update',review=pin)
            with patch('common.updates.perform',return_value=result) as action, patch('builtins.input',return_value='n'):
                installer.update(check_only=True)
                installer.update()
                assert action.call_count==2
                assert all(c.args==(installer,'panel-check',None) for c in action.call_args_list)
            with patch('common.updates.perform',side_effect=[result,dict(current='staged')]) as action, \
                    patch('builtins.input',return_value='y'):
                installer.update()
                action.assert_called_with(installer,'panel-install',pin)
    spec=json.loads((root/'versions.json').read_text())
    assert spec['channel']=='public'
    if spec['android'] is None:
        try:sync(base,spec)
        except ValueError:pass
        else:raise AssertionError('unpublished APK offered')
    # Legacy paired-desktop transfers predate the new mobile version scheme.
    src=dict(version='2.5.0-p10',build=10,protocol=spec['protocol'])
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
