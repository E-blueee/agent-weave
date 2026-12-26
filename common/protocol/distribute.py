"""Opt-in, hash-pinned Android release handoff via a paired desktop."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zipfile


def digest(stream):
    h = hashlib.sha256()
    for block in iter(lambda: stream.read(1024*1024), b''):
        h.update(block)
    return h.hexdigest()


def sync(base, versions, artifact=None):
    spec = versions['android']
    if not spec:
        raise ValueError('Unsupported mobile release')
    tag = spec['tag']
    version = spec['version']
    build = spec['build']
    expected = spec['sha256']
    if not (versions['channel']=='public' and spec['protocol']==versions['protocol']
            and re.fullmatch(r'\d+\.\d+\.\d+-p\d+', version)
            and tag=='android-'+version and re.fullmatch('[0-9a-f]{64}',expected)
            and type(build) is int and build>0 and 0<spec['size']<=240*1024**2):
        raise ValueError('Unsupported mobile release')
    folder = base/'mobile-update'
    if folder.is_symlink():
        raise ValueError('Unexpected release directory')
    folder.mkdir(mode=0o700,parents=True,exist_ok=True)
    manifest = folder/'manifest.json'
    if manifest.is_symlink():
        raise ValueError('Unexpected release manifest')
    old = manifest.read_bytes() if manifest.exists() else b'{}'
    current = json.loads(old)
    if current.get('build',0)>build:
        raise ValueError('Refusing a downgrade')
    if current.get('build')==build:
        # The locally signed package may have a different build-path digest.
        if not re.fullmatch('[0-9a-f]{64}',current['sha256']):
            raise ValueError('Invalid existing release')
        archive = folder/('release-'+current['sha256']+'.zip')
        if archive.is_symlink() or archive.stat().st_size!=current['size']:
            raise ValueError('Invalid existing mobile archive')
        with zipfile.ZipFile(archive) as z:
            item, = z.infolist()
            if item.file_size>240*1024**2:
                raise ValueError('Invalid existing mobile archive')
            with z.open(item) as stream:
                if digest(stream)!=current['sha256']:
                    raise ValueError('Existing mobile archive failed validation')
        print('Already serving',version)
        return
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        work=Path(tmp)
        name='T3-Code-Preview-'+version+'-arm64.apk'
        apk=work/name
        if artifact is None:
            subprocess.run(['gh','release','download',tag,'--repo','E-blueee/agent-weave',
                            '--pattern',name,'--dir',str(work)],check=True,timeout=600,
                           env=dict(os.environ,GH_PROMPT_DISABLED='1'))
        else:
            if artifact.is_symlink() or artifact.stat().st_size!=spec['size']:
                raise ValueError('Unexpected APK file')
            shutil.copyfile(artifact, apk)
        with apk.open('rb') as f:
            if apk.stat().st_size!=spec['size'] or digest(f)!=expected:
                raise ValueError('APK digest mismatch')
        package='release-'+expected+'.zip'
        with zipfile.ZipFile(work/package,'x',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
            z.write(apk,name)
        size=(work/package).stat().st_size
        if size>240*1024**2:
            raise ValueError('Mobile release too large')
        with zipfile.ZipFile(work/package) as z, z.open(name) as f:
            if digest(f)!=expected:
                raise ValueError('Invalid archive')
        (work/'next').write_text(json.dumps(dict(build=build,sha256=expected,size=size)),encoding='utf8')
        if (manifest.read_bytes() if manifest.exists() else b'{}')!=old:
            raise RuntimeError('Release changed during download')
        os.replace(work/package,folder/package)
        os.replace(work/'next',manifest)
        print('Now serving',version)
