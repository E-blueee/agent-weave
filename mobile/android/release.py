"""Validate the signed mobile build and optionally publish a verified GitHub draft."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import zipfile

REPO = "E-blueee/agent-weave"
ROOT = Path(__file__).resolve().parents[2]
SOURCE_ASSET = 'assets/agent-weave-source.txt'
sys.path.insert(0, str(ROOT))
from tools.version import order, require, wire_version


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def android_spec():
    versions = json.loads((ROOT/'versions.json').read_text(encoding='utf8'))
    spec = versions['androidSource']
    wire_version(spec)
    require(type(spec['protocol']) is int and type(versions['protocol']) is int
            and spec['protocol'] == versions['protocol'], 'Incompatible mobile protocol')
    return spec


def source_stamp():
    """A source archive or a local edit can build a test APK but cannot publish it."""
    git = ('git', '-C', str(ROOT))
    try:
        if (ROOT/'.git').exists() and not output(*git, 'status', '--porcelain'):
            commit = output(*git, 'rev-parse', 'HEAD')
            if re.fullmatch('[0-9a-f]{40}', commit):
                return commit
    except (FileNotFoundError, subprocess.CalledProcessError):
        pass
    return 'development'


def publish_target(apk, tag):
    commit = source_stamp()
    require(commit != 'development', 'Publish from a clean checkout')
    with zipfile.ZipFile(apk) as archive:
        require(archive.namelist().count(SOURCE_ASSET) == 1 and
                archive.read(SOURCE_ASSET).strip() == commit.encode('ascii'),
                'Rebuild the signed APK from the current source commit')
    branch = 'dev' if '-dev.' in tag else 'main'
    tip = output('gh','api',f'repos/{REPO}/commits/{branch}','--jq','.sha')
    require(commit == tip, f'Build from the current public {branch} commit')
    refs = json.loads(output('gh','api',f'repos/{REPO}/git/matching-refs/tags/android-'))
    require(isinstance(refs, list), 'Unable to verify Android tags')
    build = int(tag.rsplit('-p', 1)[1])
    version = tag[len('android-'):].rsplit('-p', 1)[0]
    for row in refs:
        match = re.fullmatch(r'refs/tags/android-([0-9]+\.[0-9]+\.[0-9]+(?:-dev\.[0-9]+)?)-p([0-9]+)', row['ref'])
        if not match:
            continue
        prior, previous = match[1], int(match[2])
        require(previous < build, 'Increase the Android build above all published builds')
        # A stable hotfix can ship after a preview of the next feature release.
        if previous > 14 and (branch == 'dev' or '-dev.' not in prior):
            require(order(version) >= order(prior), 'Android version would decrease')
    return commit


def check(apk, previous, tools, spec):
    def inspect(path):
        sig = output(tools/'apksigner', 'verify', '--print-certs', path)
        fingerprints = re.findall(r'^(?:Signer #\d+|V[0-9.]+ Signer:) certificate SHA-256 digest: ([a-f0-9]{64})$', sig, re.M)
        require(len(fingerprints) == 1, 'Expected exactly one signer')
        info = output(tools/'aapt2', 'dump', 'badging', path)
        match = re.search(r"^package: name='com\.t3tools\.t3code\.preview' versionCode='(\d+)' versionName='([^']+)'", info, re.M)
        require(match, 'Unexpected Android package')
        return fingerprints[0], int(match[1]), match[2], info

    version, build = spec['version'], spec['build']
    require(apk.name == f'agent_weave-{wire_version(spec)}-arm64.apk' and
            0 < apk.stat().st_size <= 240*1024**2, 'Unexpected APK')
    signer, code, label, info = inspect(apk)
    old, prior, _, _ = inspect(previous)
    require(signer == old and prior < code == build and label == version, 'Signer or version mismatch')
    require("application-label:'AgentWeave'" in info.splitlines() and "native-code: 'arm64-v8a'" in info, 'Unexpected label or ABI')
    with zipfile.ZipFile(apk) as z:
        for name in z.namelist():
            require(not name.endswith(('.p12','.keystore','.jks','.sqlite','.env')), 'Private file in package')
            data = z.read(name)
            require(not re.search(rb'/(?:home|Users)/[^/\s]{1,64}/\.cache/', data), 'Build path in package')
        require('assets/agent-weave-LICENSE.txt' in z.namelist(), 'Missing license')
    return hashlib.sha256(apk.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', type=Path)
    parser.add_argument('previous', type=Path, help='Trusted previous APK')
    parser.add_argument('tools', type=Path, help='Android SDK build-tools directory')
    parser.add_argument('--publish', action='store_true', help='Publish a public release after verification')
    parser.add_argument('--notes', type=Path, help='Public release notes')
    args = parser.parse_args()
    spec = android_spec()
    apk = args.apk
    sha = check(apk,args.previous,args.tools,spec)
    checksum = apk.with_suffix('.apk.sha256')
    content = f'{sha}  {apk.name}\n'
    if checksum.exists():
        require(checksum.read_text() == content,'Conflicting checksum file')
    else:
        with checksum.open('x', newline='\n') as f:
            f.write(content)
    print(content.strip())
    if not args.publish:
        return
    require(spec['build'] > 14, 'Legacy Android packages cannot be republished')
    require(args.notes and args.notes.is_file(),'Provide public release notes')
    tag = 'android-' + wire_version(spec)
    preview = '-dev.' in tag
    base = publish_target(apk, tag)
    output('gh','release','create',tag,str(apk),str(checksum),'--draft','--target',base,
           *(['--prerelease'] if preview else []),
           '--repo',REPO,'--title','AgentWeave Android '+spec['version'],'--notes-file',args.notes)
    draft = json.loads(output('gh','release','view',tag,'--repo',REPO,'--json','databaseId,isDraft'))
    require(draft['isDraft'],'Expected a draft')
    endpoint = f"repos/{REPO}/releases/{draft['databaseId']}"
    data = json.loads(output('gh','api',endpoint))
    assets = {a['name']:a for a in data['assets']}
    require(data['draft'] and data['prerelease'] is preview and data['tag_name']==tag and data['target_commitish']==base and
            set(assets)=={apk.name,checksum.name},'Unexpected draft contents')
    for path in (apk,checksum):
        asset = assets[path.name]
        digest = sha if path==apk else hashlib.sha256(checksum.read_bytes()).hexdigest()
        require(asset.get('digest')=='sha256:'+digest and asset['state']=='uploaded'
                and asset['size']==path.stat().st_size,'Remote file verification failed')
    require(publish_target(apk, tag) == base, 'Source changed during upload')
    print(output('gh','api','--method','PATCH',endpoint,'-F','draft=false',
                 '-F','prerelease='+json.dumps(preview),'-f','make_latest=false','--jq','.html_url'))


if __name__ == '__main__':
    main()
