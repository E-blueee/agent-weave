"""Use extracted official x64 application directories, never an active profile."""
import os, sys, tempfile, subprocess, json, struct, time
from pathlib import Path
from unittest.mock import patch
from common import bundle
from common.deploy import Installation
from common.targets import ROOT, target

def check_outline(server, root):
    module = server.read(bundle.PREFIX+'FilePreviewPanel-xjqr0wvm.js')
    pdf = server.read(bundle.PREFIX+'PdfViewer-4XCvnpxc.js')
    assert b'Z&&!l&&d&&(/\\.(pptx|docx?|pdf)$/i.test(Z)' in module
    assert bundle.src('ui/pdf-review.js').encode() in pdf
    office = server.read(bundle.PREFIX+'OpenXmlOfficeViewer-ai5rQFji.js')
    for view,transfer in ((pdf,b'n=jl(t)'), (office,b'r.postMessage({type:\x60open\x60')):
        assert bundle.src('ui/review-revision.js').encode() in view
        assert view.index(b'await tdrSourceRevision(t,') < view.index(transfer)
    worker = server.read(bundle.PREFIX+'officePreview.worker-B520FoQq.js')
    source_check = bundle.src('ui/word-source.js').encode()
    assert source_check in office and b'tdrBindWordSource(node,e,A.tdrOriginal,h,m)' in office
    setup = b"globalThis.self={addEventListener(k,f){if(k==='message')this.onmessage=f}};\n"
    subprocess.run(['node','--input-type=module','-'], check=True, timeout=15, cwd=ROOT,
                   input=setup+worker+b'\n'+bundle.src('ui/review-revision.js').encode()+b'\n'
                   +source_check+b'\n'+(ROOT/'tests/office_revision.mjs').read_bytes())
    assert b"'data-t3-page':n+1" in pdf
    assert b'j({...e.data,tdrOriginal})' in office and b'node.tdrReviewVersion=A.tdrOriginal' in office
    assert b"tdrPdfVersions.get(f)" in pdf and b"tdrPdfVersions.get(j)" in pdf
    assert b"tdrBindWordPage(s.current,f.numPages,p+1,d,h)" in pdf
    assert b"el.tdrCheckWordPage=stamp=>tdrCheckWordPage(j,stamp)" in pdf
    for marker in (b'useTmReading(JSON.stringify([r,i,d.threadId,F,x]))',b'Sn=xn&&Kt,Cn=',b'Ba,{tmLine:b,tmRequest:x,',b'function finishMd(',
                   b'window.t3DocReview||(window.t3DocReview={sessions:new Map()})',
                   b'function exitSelection(){cancel();active=false;open=false;clearTip()}',
                   b'claim:()=>{if(session.busy||ac.signal.aborted)return false;'):
        assert marker in module,marker
    settings=server.read(bundle.PREFIX+'SettingsPanels-CjKb4YoN.js')
    assert b'children:[(0,$.jsx)(AwPersonalUpdates,{}),m,C]' in settings
    assert bundle.src('shared/update-panel.js').strip().encode() in settings
    subprocess.run(['node','--input-type=module','--check'], input=settings, check=True, timeout=15)
    assert b'X.createElement(TmOutline,{key:u,root:s,list:c,chunks:n' in module
    assert bundle.src('shared/outline.js').encode() in module
    assert bundle.style('outline.css').encode() in module
    subprocess.run(['node','--input-type=module','--check'], input=module, check=True, timeout=15)
    hooks=server.read(bundle.PREFIX+'diffRendering-DymrpUg7.js')
    assert b'mathRenderingEnabled:R.pipe(W(M(!0)))' in hooks
    assert bundle.src('ui/math-default.js').strip().encode() in hooks
    assert b't3MathDefaultAllowed()' in hooks
    subprocess.run(['node','--input-type=module','--check'], input=hooks, check=True, timeout=15)
    thread=server.read(bundle.PREFIX+'ThreadRouteView-D9vnULoe.js')
    for marker in (b'function tdrPrepareMerge(',b'tdrPrepareMerge(l,n,b,tt.current.length,k.current,Ue,tdrBatch,Tt.length+mt.length)',
                   b'if(!controller.claim())',b'tdrTicket&&tdrAccepted(tdrTicket,on)',b'finally{tdrTicket?.abort()}',
                   b'if(tdrTicket)tdrTicket.fail();if(Tn!==null)',b'if(tdrTicket&&tdrRestore)Bt=tdrRestore'):
        assert marker in thread,marker
    subprocess.run(['node','--input-type=module','--check'], input=thread, check=True, timeout=15)
    subprocess.run(['node','tests/review_dispatch.cjs'], input=thread, cwd=ROOT, check=True, timeout=15)
    assert b'tdrWatch(la,vc,K?.messages,K?.runs)' in thread
    subprocess.run(['node','tests/review_refresh.cjs'], cwd=ROOT, check=True, timeout=15)
    if os.environ.get('JSDOM'):
        # Use the packaged React and Markdown modules from this platform.
        folder = root/'outline-test'
        folder.mkdir()
        (folder/'package.json').write_text('{"type":"module"}')
        for name in ('collapsible-DDFZ63O2','diffRendering-DymrpUg7','preload-helper-WlkEuU2h',
                     'chunkReloadGuard-BvU2sR9c','dialog-i4k-k6YL','observeResize-DG6V1Kf7',
                     'property-information-CCwCWVQl','rolldown-runtime-9C0vUP4u',
                     'ChatMarkdown-DeMNfQ00','katex-0uv3c7de','VoiceInputSetup-CZLMNSrr',
                     'chevron-left-BkEMks1b','composerEventScope-D60U3Abb','filePreview-CRPJcUtX',
                     'globe-CF4idTID','issueTrackers-Ce5x1_sV','lib-CYALCatD','lib-DgFVbBwm',
                     'mic-Cx7oV9kT','pause-IixQiNpT','pencil-C2-rO_dd','play-C3AQWC3a',
                     'purify.es-BiETyXrX','renderTokenLines-CRO6BSge','sideChatPane-430cjoVo',
                     'text-wrap-CIvzGyoZ','type-Lkwr4x1c','useEnvironmentSpeechInput-BvY94hr_',
                     'useFileMetadata-KOjhM_B3','zh-DBzoIcac'):
            (folder/(name+'.js')).write_bytes(server.read(bundle.PREFIX+name+'.js'))
        subprocess.run(['node','tests/thread_order.cjs',str(folder)], input=server.read(bundle.PREFIX+'main-BhaM5q58.js'),
                       cwd=ROOT, check=True, timeout=30)
        for name in ('OfficeFilePreview-CnhARyvF','fileSurfaceChrome-OSkJ3ZO-','readBoundedDocument-CIbgiKab',
                     'filePreview-Ur7Bp_Uw','previewFailureMessages-BN77D-ST'):
            (folder/(name+'.js')).write_bytes(server.read(bundle.PREFIX+name+'.js'))
        (folder/'PdfViewer-4XCvnpxc.js').write_text(
            "import {gR} from './diffRendering-DymrpUg7.js';export default p=>gR().createElement('output',null,p.src)")
        subprocess.run(['node','tests/word_preview.cjs',str(folder)],cwd=ROOT,check=True,timeout=30)
        for engine in ('wps','word'):
            subprocess.run(['node','tests/word_pages.cjs',str(folder),engine],cwd=ROOT,check=True,timeout=30)
        subprocess.run(['node','tests/outline.cjs',str(folder)], cwd=ROOT, check=True, timeout=30)
        for mode in ('fresh','respect','on'):
            subprocess.run(['node','tests/math.cjs',str(folder),mode], cwd=ROOT, check=True, timeout=30)
    return bundle.sha(module+settings+pdf+hooks)


def check_writer(services, system):
    windows = system.NAME == 'windows'
    script, worker = services / 'word-preview.cjs', services / 'word-preview.exe'
    assert (services / 'wps_preview.py').is_file() == (not windows)
    assert script.is_file() == windows
    if windows:
        assert script.read_bytes() == (system.DIR / script.name).read_bytes()
        subprocess.run(['node', '--check', script], check=True, timeout=15)
    if windows and sys.platform == 'win32':
        compiler = Path(os.environ['SystemRoot']) / 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
        assert worker.is_file() == compiler.is_file()
        if worker.is_file():
            # Invalid arguments must stop before any Office activation.
            assert subprocess.run([worker], timeout=15).returncode == 2
    else:
        assert not worker.exists()


def check_windows_portable(src, system, out):
    prefix = (system.DIR / "profile-init.cjs").read_bytes() + b"\n"
    bundle.build(src / "resources", out, system, desktop_prefix=prefix)
    desktop = bundle.Archive(out / "app.asar").read("apps/desktop/dist-electron/main.cjs")
    client = bundle.Archive(out / "server.asar").read(bundle.PREFIX + "main-BhaM5q58.js")
    assert desktop.startswith(prefix)
    assert desktop.count(b"awOpenExternal(externalUrl, electron.shell)") == 1
    assert b"persist:t3-personal-project-chat" in desktop
    assert b"t3-personal.machine-name.v1:" in client
    assert b".agent-weave-desktop" not in desktop + client
    assert (out / "weave/open_web.py").read_bytes() == (system.DIR / "open_web.py").read_bytes()
    check_writer(out / 'weave/services', system)
    for script in (out / "weave/services").glob("*.py"):
        assert b".agent-weave-desktop" not in script.read_bytes()
    if sys.platform == 'win32':
        subprocess.run([sys.executable, '-B', str(system.DIR / 'test_open_web.py')], check=True)
        compiler = Path(os.environ['SystemRoot']) / 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
        if compiler.is_file():
            with tempfile.TemporaryDirectory() as scratch:
                exe = Path(scratch) / 'test-word.exe'
                subprocess.run([compiler, '/nologo', '/platform:x64', '/codepage:65001',
                    '/r:Microsoft.CSharp.dll', '/r:System.Drawing.dll', '/r:System.IO.Compression.dll',
                    '/main:WordWorkerTest', '/out:' + str(exe), system.DIR / 'word_preview.cs',
                    ROOT / 'tests/word_windows_worker.cs'], cwd=compiler.parent, check=True, timeout=60)
                subprocess.run([exe], cwd=scratch, check=True, timeout=15)
    print("PASS Windows portable profile layout and browser integration")


def check_native_branding(deploy, src, first):
    from windows.native_brand import EXE, NAME, LEGACY_NAME, META, executable
    second = deploy.state()['current']
    folder = deploy.release(second)
    info = json.loads((folder / META).read_text(encoding='utf8'))
    assert info['images'] == 7 and info['signed'] is False
    assert info['original'] == bundle.digest(src / EXE) == bundle.digest(folder / EXE)
    assert info['icon'] == bundle.digest(deploy.system.DIR / 'agent-weave.ico')
    assert info['executable'] != info['original']
    assert not (src / NAME).exists()
    runtime = subprocess.check_output([folder / NAME, '--version'], cwd=folder,
        env=dict(os.environ, ELECTRON_RUN_AS_NODE='1'), timeout=15)
    assert runtime.strip().startswith(b'v24.')
    for tag, name in ((second, NAME), (first, EXE)):
        with patch('common.deploy.subprocess.Popen') as spawn:
            deploy.launch(['--test'])
            assert spawn.call_args.args[0] == [str(deploy.releases / tag / name), '--test']
        if tag == second:
            deploy.rollback()
    # A previous native release still has the spaced filename and its old digest.
    legacy = folder / LEGACY_NAME
    (folder / NAME).rename(legacy)
    assert executable(folder, info['version']) == LEGACY_NAME
    legacy.rename(folder / NAME)
    # Windows can briefly keep the just-executed image mapped after --version
    # exits. Retry only opening this disposable copy, never skip the corruption test.
    for attempt in range(51):
        try:
            handle = (folder / NAME).open('ab')
            break
        except PermissionError:
            if attempt == 50:
                raise
            time.sleep(0.1)
    with handle as exe:
        exe.write(b'corrupt')
    try:
        deploy.rollback()
    except ValueError as error:
        assert 'Native package mismatch' in str(error)
    else:
        raise AssertionError('Modified executable accepted')
    assert deploy.state()['current'] == first
    print('PASS native Windows branding, runtime, launcher, rollback and damaged executable')


def smoke(src,platform):
    system=target(platform)
    with tempfile.TemporaryDirectory() as folder:
        root=Path(folder)
        deploy=Installation(system, root)
        deploy.releases.mkdir()
        with patch.dict(os.environ, AW_WINDOWS_NATIVE='0'):
            deploy.stage(src)
        first=deploy.state()['current']
        ver=deploy.release(first)
        if target().NAME == platform:
            from common import retention
            adapter = retention._adapter(deploy)
            signature, _, _ = retention._inventory(ver, adapter.mounts(), True)
            assert retention._read_receipt(deploy, first) == signature, 'Invalid build receipt'
        assert deploy.status()['source']['platform']==platform
        # Pre-split builds don't carry source metadata and remain valid rollbacks.
        (ver/'source.json').unlink()
        assert deploy.status()['current']==first and 'source' not in deploy.status()
        require=bundle.require
        app=bundle.Archive(ver/'resources/app.asar')
        if platform == 'linux':
            icon = app.read('apps/desktop/prod-resources/icon.png')
            assert icon == (system.DIR / 'agent-weave.png').read_bytes()
            assert icon.startswith(b'\x89PNG\r\n\x1a\n') and icon[16:24] == (1024).to_bytes(4, 'big') * 2
        else:
            # Windows takes the taskbar and Alt+Tab icons from this ICO.
            icon = app.read('apps/desktop/prod-resources/icon.ico')
            assert icon == (system.DIR / 'agent-weave.ico').read_bytes()
            assert icon[:6] == b'\x00\x00\x01\x00\x07\x00'
            entries = [struct.unpack_from('<BBBBHHII', icon, 6 + 16 * i) for i in range(7)]
            assert [e[0] for e in entries] == [16, 24, 32, 48, 64, 128, 0]
            assert all(icon[e[7]:e[7] + 8] == b'\x89PNG\r\n\x1a\n' for e in entries)
            assert b"awOpenExternal" not in app.read("apps/desktop/dist-electron/main.cjs")
            assert not (ver / "resources/weave/open_web.py").exists()
            check_windows_portable(src, system, root / "portable")
        server=bundle.Archive(ver/'resources/server.asar') if platform=='windows' else app
        native = app.read('apps/desktop/dist-electron/main.cjs')
        assert b'APP_BASE_NAME = "AgentWeave"' in native
        assert b'displayName: APP_BASE_NAME' in native
        assert b'electronApp.setName(environment.displayName)' in native
        assert b'V1_PROFILE_NAMES = ["T3 Code (Alpha)", "t3code"]' in native
        assert b't3code-v2' in native and b'T3CODE_HOME' in native
        client = 'apps/server/dist/client/'
        assert b'<title>AgentWeave' in server.read(client + 'index.html')
        manifest = json.loads(server.read(client + 'manifest.webmanifest'))
        assert manifest['name'] == manifest['short_name'] == 'AgentWeave'
        icons = ROOT / 'common/icons'
        for entry in manifest['icons']:
            size = entry['sizes'].split('x')[0]
            assert server.read(client + entry['src'].lstrip('/')) == (icons / (size + '.png')).read_bytes()
        assert server.read(client + 'favicon.ico') == (icons / 'favicon.ico').read_bytes()
        assert server.read(client + 'favicon-16x16.png') == (icons / '16.png').read_bytes()
        assert server.read(bundle.PREFIX + 'main-BhaM5q58.js').count(b'children:`AgentWeave`') >= 2
        assert b'awOriginalMessage(e)' in server.read(bundle.PREFIX + 'diffRendering-DymrpUg7.js')
        for locale in ('zh-DBzoIcac.js', 'en-Df6KyymK.js'):
            data = server.read(bundle.PREFIX + locale)
            assert b'AgentWeave' in data and b'T3 Code' not in data and b'T3 Connect' in data
        if platform == 'linux':
            entry = (ver / 't3code.desktop').read_text().splitlines()
            assert 'Name=AgentWeave' in entry and 'Icon=t3code' in entry
            for link in ('.DirIcon', 't3code.png'):
                assert (ver / link).read_bytes() == (icons / '512.png').read_bytes()
            for path in (ver / 'usr/share/icons/hicolor').glob('*/apps/t3code.png'):
                size = path.parents[1].name.split('x')[0]
                assert path.read_bytes() == (icons / (size + '.png')).read_bytes()
        for script in ('main','preload'):
            assert b'aw-personal-update' in app.read('apps/desktop/dist-electron/'+script+'.cjs')
        assert b'tpMemory' in app.read('apps/desktop/dist-electron/main.cjs')
        main=server.read(bundle.PREFIX+'main-BhaM5q58.js')
        assert all(tag in main for tag in [b'T3MachineStrip',b'WorkspaceArchive',b'window.T3FileReference',b'window.rxApp',b'awLanguage'])
        settings=server.read(bundle.PREFIX+'_chat.settings.archived-Bnz_utSQ.js')
        assert b'export function WorkspaceArchive' in main and b'wa-dock' not in main
        assert b'WorkspaceArchive,{scope:m,threadCount:G' in settings
        assert b'unarchiveThread' in settings and b'confirmAndDeleteThread' in settings
        subprocess.run(['node',str(ROOT/'test_archive.cjs')],check=True,timeout=15)
        subprocess.run(['node',str(ROOT/'test_sidebar.cjs')],check=True,timeout=15)
        assert b'personal:pick-project-folders' in app.read('apps/desktop/dist-electron/main.cjs')
        assert b'personalPickProjectFolders' in app.read('apps/desktop/dist-electron/preload.cjs')
        assert b'function PersonalCreateFolders' in main
        hooks=server.read(bundle.PREFIX+'diffRendering-DymrpUg7.js')
        subprocess.run(['node',str(ROOT/'test_picker.cjs'),'--bundle'],
                       input=json.dumps([main.decode(),hooks.decode()]).encode(),check=True,timeout=15)
        runtime=server.read('apps/server/dist/runtimeLayer-C_f5DgFI.mjs')
        assert all(tag in runtime for tag in [b'lgInstallWorker',b'portableHint',b'localMemoryEffect'])
        branded = platform == 'windows' and sys.platform == 'win32' and os.getenv('AW_TEST_WINDOWS_NATIVE') == '1'
        with patch.dict(os.environ, AW_WINDOWS_NATIVE='1' if branded else '0'):
            deploy.stage(src)
        assert deploy.state()['current']!=first
        if branded:
            check_native_branding(deploy, src, first)
        else:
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
        check_writer(services, system)
        for module in ['locking.py','qoder_cli.py','host_runtime.py']:
            assert (services/module).read_bytes()==(system.DIR/module).read_bytes()
        print('PASS '+platform+' includes only its own native picker and service adapters')
        assert b'T3ProjectChats' in main and b't3-project-chat-v1' in desktop
        assert all((services/name).is_file() for name in ('history.py','project_chat.py','qoder_network.py'))
        assert (services/'dock.py').exists()==(platform=='linux')
        return (*normalized(system, main, desktop), check_outline(server, root))

def normalized(system, main, desktop):
    for part in ('native.js','chat.cjs'):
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
