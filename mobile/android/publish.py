"""Publish one same-signature preview APK on the local paired desktop only."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zipfile

def certificate(path):
    data = subprocess.check_output([str(bt/'apksigner'), 'verify', '--print-certs', str(path)],text=True)
    matches = re.findall(r'^(?:Signer #\d+|V[0-9.]+ Signer:) certificate SHA-256 digest: ([a-f0-9]{64})$',data,re.M)
    if len(matches)!=1:
        raise ValueError('Expected one verified signer')
    return matches[0]

def identity(path, *, previous=False):
    data = subprocess.check_output([str(bt/'aapt2'), 'dump', 'badging', str(path)],text=True)
    m = re.search(r"^package: name='com\.t3tools\.t3code\.preview' versionCode='(\d+)'",data,re.M)
    if not m:
        raise ValueError('Unexpected Android package')
    if not previous and "application-label:'AgentWeave'" not in data.splitlines():
        raise ValueError('Unexpected Android application label')
    return int(m[1])

def sha(stream):
    h=hashlib.sha256()
    for data in iter(lambda:stream.read(1024*1024),b''):
        h.update(data)
    return h.hexdigest()

if __name__=='__main__':
    os.umask(0o077)
    cli=argparse.ArgumentParser()
    cli.add_argument('apk',type=Path)
    cli.add_argument('trusted_previous_apk',type=Path)
    cli.add_argument('build_tools',type=Path)
    cli.add_argument('folder',type=Path)
    args=cli.parse_args()
    bt=args.build_tools.resolve()
    apk=args.apk.resolve()
    previous=args.trusted_previous_apk.resolve()
    folder=args.folder
    if folder.is_symlink(): raise ValueError('Expected local directory')
    folder.mkdir(mode=0o700,parents=True,exist_ok=True)
    manifest=folder/'manifest.json'
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        work=Path(temp)
        copy=work/'candidate.apk'
        if apk.suffix!='.apk' or not 0<apk.stat().st_size<=240*1024**2: raise ValueError('Invalid APK')
        shutil.copyfile(apk,copy)
        os.utime(copy,(apk.stat().st_mtime,)*2)
        if certificate(copy)!=certificate(previous): raise ValueError('Signer mismatch')
        build=identity(copy)
        if build<=identity(previous, previous=True): raise ValueError('Must increase versionCode')
        with copy.open('rb') as f: digest=sha(f)
        if manifest.exists():
            current=json.loads(manifest.read_text())
            if current['build']>build or (current['build']==build and current['sha256']!=digest):
                raise ValueError('Refusing downgrade or reuse of a published version')
        name='release-'+digest+'.zip'
        with zipfile.ZipFile(work/name,'x',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
            z.write(copy,apk.name)
        with zipfile.ZipFile(work/name) as z,z.open(apk.name) as f:
            if sha(f)!=digest:raise ValueError('Archive integrity check failed')
        size=(work/name).stat().st_size
        if size>240*1024**2:raise ValueError('Archive too large')
        out=apk.with_suffix('.zip')
        if out.exists():
            with out.open('rb') as f,(work/name).open('rb') as g:
                if sha(f)!=sha(g):raise FileExistsError(out)
        else:
            with out.open('xb') as f,(work/name).open('rb') as g:shutil.copyfileobj(g,f)
        (work/'meta').write_text(json.dumps(dict(build=build,sha256=digest,size=size)))
        os.replace(work/name,folder/name)
        os.replace(work/'meta',manifest)
        print('Local build',build,'ZIP',size,'APK SHA-256',digest)
