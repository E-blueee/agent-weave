"""Use extracted official x64 application directories, never an active profile."""
import sys, tempfile, subprocess, json
from pathlib import Path
from common import bundle
from common.deploy import Installation
from common.targets import ROOT, target

def smoke(src,platform):
    system=target(platform)
    with tempfile.TemporaryDirectory() as folder:
        root=Path(folder)
        deploy=Installation(system, root)
        deploy.releases.mkdir()
        deploy.stage(src)
        first=deploy.state()['current']
        ver=deploy.release(first)
        assert deploy.status()['source']['platform']==platform
        # Pre-split builds don't carry source metadata and remain valid rollbacks.
        (ver/'source.json').unlink()
        assert deploy.status()['current']==first and 'source' not in deploy.status()
        require=bundle.require
        app=bundle.Archive(ver/'resources/app.asar')
        server=bundle.Archive(ver/'resources/server.asar') if platform=='windows' else app
        native = app.read('apps/desktop/dist-electron/main.cjs')
        assert b'APP_BASE_NAME = "Agent Weave"' in native
        assert b'V1_PROFILE_NAMES = ["T3 Code (Alpha)", "t3code"]' in native
        assert b't3code-v2' in native and b'T3CODE_HOME' in native
        client = 'apps/server/dist/client/'
        assert b'<title>Agent Weave' in server.read(client + 'index.html')
        assert json.loads(server.read(client + 'manifest.webmanifest'))['name'] == 'Agent Weave'
        assert server.read(bundle.PREFIX + 'main-BhaM5q58.js').count(b'children:`Agent Weave`') >= 2
        assert b'awOriginalMessage(e)' in server.read(bundle.PREFIX + 'diffRendering-DymrpUg7.js')
        for locale in ('zh-DBzoIcac.js', 'en-Df6KyymK.js'):
            data = server.read(bundle.PREFIX + locale)
            assert b'Agent Weave' in data and b'T3 Code' not in data and b'T3 Connect' in data
        if platform == 'linux':
            assert 'Name=Agent Weave' in (ver / 't3code.desktop').read_text()
            assert app.read('apps/desktop/prod-resources/icon.png') == (system.DIR / 'agent-weave.png').read_bytes()
        assert b'tpMemory' in app.read('apps/desktop/dist-electron/main.cjs')
        main=server.read(bundle.PREFIX+'main-BhaM5q58.js')
        assert all(tag in main for tag in [b'T3MachineStrip',b'WorkspaceArchive',b'window.T3FileReference',b'window.rxApp',b'awLanguage'])
        assert b'personal:pick-project-folders' in app.read('apps/desktop/dist-electron/main.cjs')
        assert b'personalPickProjectFolders' in app.read('apps/desktop/dist-electron/preload.cjs')
        assert b'function PersonalCreateFolders' in main
        hooks=server.read(bundle.PREFIX+'diffRendering-DymrpUg7.js')
        subprocess.run(['node',str(ROOT/'test_picker.cjs'),'--bundle'],
                       input=json.dumps([main.decode(),hooks.decode()]).encode(),check=True,timeout=15)
        runtime=server.read('apps/server/dist/runtimeLayer-C_f5DgFI.mjs')
        assert all(tag in runtime for tag in [b'lgInstallWorker',b'portableHint',b'localMemoryEffect'])
        deploy.stage(src)
        assert deploy.state()['current']!=first
        deploy.rollback()
        assert deploy.status()['current']==first
        damaged=root/'damaged'
        (damaged/'resources').mkdir(parents=True)
        (damaged/'resources/app.asar').write_bytes(b'unsupported')
        try:deploy.stage(damaged)
        except ValueError:pass
        else:raise AssertionError('invalid archive accepted')
        assert deploy.state()['current']==first
        for key,expected in system.ARCHIVES.items():require(bundle.digest(src/'resources'/key)==expected,key)
        print('PASS '+platform+' archive, stage, rollback and refusal on unexpected inputs')
        adapter=(system.DIR/'folders.js').read_text(encoding='utf8').encode()
        native=(system.DIR/'native.js').read_text(encoding='utf8').encode()
        desktop=app.read('apps/desktop/dist-electron/main.cjs')
        assert main.count(adapter)==1 and desktop.count(native)==1
        other=target('linux' if platform=='windows' else 'windows')
        assert (other.DIR/'folders.js').read_text(encoding='utf8').encode() not in main
        assert (other.DIR/'native.js').read_text(encoding='utf8').encode() not in desktop
        services=ver/'resources/weave/services'
        for module in ['locking.py','qoder_cli.py','host_runtime.py']:
            assert (services/module).read_bytes()==(system.DIR/module).read_bytes()
        print('PASS '+platform+' includes only its own native picker and service adapters')
        assert b'T3ProjectChats' in main and b't3-project-chat-v1' in desktop
        assert all((services/name).is_file() for name in ('history.py','project_chat.py','qoder_network.py'))
        assert not (services/'dock.py').exists()
        return normalized(system, main, desktop)

def normalized(system, main, desktop):
    for part in ('native.js',):
        raw=(system.DIR/part).read_text(encoding='utf8').encode()
        assert desktop.count(raw)==1
        desktop=desktop.replace(raw,b'')
    return bundle.sha(main.replace((system.DIR/'folders.js').read_text(encoding='utf8').encode(),b'')),bundle.sha(desktop)

if __name__=='__main__':
    renderers={}
    for path in sys.argv[1:]:
        source=Path(path).resolve()
        platform='windows' if (source/'resources/server.asar').exists() else 'linux'
        renderers[platform]=smoke(source,platform)
    if len(renderers)>1:
        assert len(set(renderers.values()))==1,renderers
        print('PASS identical shared renderer and desktop code',next(iter(renderers.values())))
