"""Patch known upstream resources into a new directory only."""
from pathlib import Path
import hashlib, json, shutil, struct, subprocess
from .shared.folders import project_palette
from .chat import attach_chat, desktop_chat
from .shared.workspace import workspace, style, PREFIX
from .targets import target
from .branding import brand_archive
from .protocol.mobile import quota_edits

ROOT = Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(p):
    d=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):d.update(b)
    return d.hexdigest()
def require(ok,msg):
    if not ok:raise ValueError(msg)
def src(f):
    return '\n'+(ROOT/f).read_text(encoding='utf-8')+'\n'

class Archive:
    def __init__(self,path):
        self.path=path
        with path.open('rb') as f:
            _,h,_,n=struct.unpack('<4I',f.read(16))
            self.head=h+8
            self.tree=json.loads(f.read(n))
    def entry(self,name):
        item=self.tree
        for seg in name.split('/'):item=item['files'][seg]
        return item
    def read(self,name):
        item=self.entry(name)
        with self.path.open('rb') as f:
            f.seek(self.head+int(item['offset']))
            return f.read(item['size'])
    def write(self,out,edits):
        off=self.path.stat().st_size-self.head
        for key,value in edits.items():
            meta=self.entry(key)
            info=meta['integrity']
            require(sha(self.read(key))==info['hash'],key)
            meta.update(size=len(value),offset=str(off))
            step=info['blockSize']
            info.update(hash=sha(value),blocks=[sha(value[i:i+step]) for i in range(0,len(value),step)])
            off+=len(value)
        h=json.dumps(self.tree,separators=(',',':'),ensure_ascii=False).encode()
        pad=bytes(-len(h)%4)
        n=len(h)+len(pad)
        with out.open('xb') as dst, self.path.open('rb') as f:
            dst.write(struct.pack('<4I',4,n+8,n+4,len(h))+h+pad)
            f.seek(self.head)
            shutil.copyfileobj(f,dst,1024*1024)
            for value in edits.values():dst.write(value)
        check=Archive(out)
        for key,value in edits.items():require(check.read(key)==value,key)

def desktop(a, system, desktop_prefix):
    prefix='apps/desktop/dist-electron/'
    changes = {prefix+file+'.cjs':a.read(prefix+file+'.cjs')+''.join(src(m) for m in mods).encode()
            for file,mods in [('main',['ui/bridge.cjs','shared/ipc.js','shared/word-preview.cjs','shared/update-ipc.cjs','ui/context.cjs','ui/research.cjs']),
                              ('preload',['shared/pre.js','ui/preload.cjs','shared/folders/preload.cjs','chat/pre.cjs'])]}

    key = prefix + 'main.cjs'
    picker = src('shared/folders/picker.cjs')
    require(picker.count('/*NATIVE_OPTIONS*/') == 1, 'Native folder picker hook')
    picker = picker.replace('/*NATIVE_OPTIONS*/', (system.DIR/'native.js').read_text(encoding='utf8'))
    changes[key] = (desktop_prefix + changes[key] + picker.encode() + desktop_chat(system).encode()
                    + src('protocol/mobile/snapshot.cjs').encode() + src('protocol/mobile/desktop.cjs').encode())
    return changes


def merge_edits(dest, additions):
    overlap = dest.keys() & additions.keys()
    require(not overlap, 'Overlapping T3 patches: ' + ', '.join(sorted(overlap)))
    dest.update(additions)


def research_ui():
    # The standalone monitor uses the same code and stylesheet directly.
    base = src('services/monitor-v6-c81bee4b.js')
    slot = '/*TP_DESKTOP_TOOLS*/'
    require(base.count(slot) == 1, 'Monitor integration point changed')
    css = json.dumps(src('services/monitor-v6-1a61a48d.css'), ensure_ascii=False)
    theme = ";if(window.t3Research){const style=document.createElement('style');style.textContent=" + css + ";document.head.append(style)}"
    return theme + base.replace(slot, src('ui/research.js'))


def ui_module(name):
    code = src('ui/' + name)
    if name in ('ThreadRouteView-30.js', 'continuation.mjs'):
        slot = '/*TP_GOAL_FRAME*/\n'
        require(code.count(slot) == 1, 'Goal integration point changed: '+name)
        code = code.replace(slot, (ROOT/'ui/goal-frame.js').read_text(encoding='utf8'))
    return code


def renderer(a, system):
    key=PREFIX+'main-BhaM5q58.js'
    hooks=workspace(a.read)
    main=hooks[key].decode()
    row='"data-sidebar-row":c,"aria-expanded":h,onClick:g,onContextMenu:_'
    require(main.count(row)==1,'Sidebar hook')
    main=main.replace(row,row+',"data-project-keys":JSON.stringify(i.memberProjects.map(c1)),"data-memory-projects":JSON.stringify(i.memberProjects.map(m=>m.id)),onPointerDown:awStartProjectDrag')
    main+=src('shared/project-drag.js')+src('i18n/locale.js')+'\nwindow.awWorkspaceLanguage=awLanguage.locale;'
    main+=src('shared/picker.js')+src('shared/ui.js').replace('/*MEMORY_THEME*/',src('shared/memory.css'))
    main+=src('shared/quota.js').replace('/*QUOTA_THEME*/',src('shared/quota.css'))+research_ui()
    out=hooks
    out[key]=attach_chat(project_palette(main, system)).encode()
    for name,spec in json.loads(src('ui/hooks.json')).items():
        key=('apps/server/dist/' if name.endswith('.mjs') else PREFIX)+name
        require(key not in out,'Duplicate renderer hook '+key)
        code=a.read(key)
        require(sha(code)==spec['sha256'],'Changed input '+name)
        text=code.decode()
        limit=len(text)
        for left,right,value in reversed(spec['edits']):
            require(0 <= left <= right <= limit, 'Overlapping or invalid edit in '+name)
            limit=left
            if isinstance(value,dict):
                if 'reader' in value:value='pCanWriteMd(id){return p(id,he)}\n'+src('shared/reader.js')+src('shared/outline.js')+style('reader.css')+style('outline.css')+'function '
                elif 'runtime' in value:
                    value=src('ui/bridge.mjs')+ui_module('continuation.mjs')
                else:value=ui_module(value['src'])
            text=text[:left]+value+text[right:]
        if name.endswith('.mjs'):require('let l=[a.context,s,nt,portableHint].filter' in text,'Context mismatch')
        out[key]=text.encode()
    merge_edits(out,quota_edits(a))
    return out

def build(resources, out, system, *, desktop_prefix=b''):
    if isinstance(system, str):
        system = target(system)
    portable = system.NAME == 'windows' and bool(desktop_prefix)
    out.mkdir(parents=True,exist_ok=True)
    for file,expected in system.ARCHIVES.items():
        original=resources/file
        require(original.is_file() and not original.is_symlink() and digest(original)==expected,'Unsupported '+file)
        a=Archive(original)
        changes=desktop(a, system, desktop_prefix) if file=='app.asar' else {}
        if file == system.RENDERER:
            merge_edits(changes,renderer(a, system))
        brand_archive(a, changes, desktop=file == 'app.asar', renderer=file == system.RENDERER)
        if portable:
            system.adapt_portable(changes)
        for name,b in changes.items():
            if not name.endswith(('.js', '.cjs', '.mjs')):continue
            mode='commonjs' if name.endswith('.cjs') else 'module'
            proc=subprocess.run(['node','--input-type='+mode,'--check'],input=b,capture_output=True)
            require(proc.returncode==0,name+' '+proc.stderr[-550:].decode(errors='replace'))
        if file == 'app.asar':
            # Electron reads these for new windows and the Linux URL handler.
            if system.NAME == 'linux':
                changes['apps/desktop/prod-resources/icon.png'] = (system.DIR / 'agent-weave.png').read_bytes()
            elif system.NAME == 'windows':
                changes['apps/desktop/prod-resources/icon.ico'] = (system.DIR / 'agent-weave.ico').read_bytes()
        a.write(out/file,changes)
        print(system.NAME,file,len(changes),'verified')
    copy_services(out/'weave'/'services', system)
    if portable:
        system.portable_services(out/'weave')


def copy_services(dest, system):
    """Use the same service imports in production and offline smoke tests."""
    dest.mkdir(parents=True)
    common_files = json.loads(src("services.json"))
    adapters = ["host_runtime.py", "locking.py", "qoder_cli.py"]
    if system.NAME == "linux":
        adapters.extend(["dock.py", "wps_preview.py"])
    elif system.NAME == "windows":
        adapters.append("word-preview.cjs")
        system.build_word_preview(dest)
    for folder, files in [(ROOT / "services", common_files), (system.DIR, adapters)]:
        for name in files:
            p = folder / name
            require(p.parent == folder and p.is_file() and not p.is_symlink(), name)
            require(not (dest / name).exists(), "Duplicate service: " + name)
            if name.endswith(".py"):
                compile(p.read_bytes(), name, "exec")
            shutil.copyfile(p, dest / name)
