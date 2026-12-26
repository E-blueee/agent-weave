"""Offline adapter checks. Optionally use one verified Linux renderer as a shared fixture."""
import json, os, sqlite3, subprocess, sys, tempfile, uuid
from pathlib import Path
from unittest.mock import patch
from common import bundle
from common.chat import desktop_chat
from common.targets import ROOT, target

from test_build import normalized


def chat(root):
    for name in ('linux','windows'):
        env = dict(os.environ, HOME=str(root/name), USERPROFILE=str(root/name), TP_CHROME_DOCK='0')
        subprocess.run(['node',str(ROOT/'test_chat.cjs')],env=env,check=True,
                       input=desktop_chat(target(name)).encode(),timeout=10)


def helpers(root):
    services=root/'services'
    bundle.copy_services(services,target('linux'))
    sys.path.insert(0,str(services))
    import quotas, qoder_network
    guard=qoder_network.NetworkGuard()
    calls=[]
    def failed():
        calls.append('a')
        raise TimeoutError()
    with patch.object(quotas,'sources',return_value={'Qoder A':failed,'Qoder B':lambda:calls.append('b')}), \
         patch.object(qoder_network,'reachable',side_effect=[False,True,False,True,True]), \
         patch.object(qoder_network.time,'sleep'):
        quotas.poll_once(guard)
        quotas.poll_once(guard)
        assert not calls
        quotas.poll_once(guard)
        assert calls==['a'] and guard.paused
    print('PASS offline pause, recovery checks and second account suppression')
    pid=str(uuid.uuid4())
    work=root/'work'
    work.mkdir()
    base=root/'.agent-weave-desktop'
    (base/'memory').mkdir(parents=True)
    home=root/'profile'
    with sqlite3.connect(base/'memory/memory.sqlite') as c:
        c.execute('create table projects(id,t3,root,mode,state)')
        c.execute('insert into projects values(?,?,?,?,?)',('example',pid,str(work),'path','正常'))
    c.close()
    with sqlite3.connect(home/'userdata/statev2.sqlite') as c:
        c.execute('create table projection_projects(project_id,workspace_root,deleted_at,archived_at)')
        c.execute('insert into projection_projects values(?,?,null,null)',(pid,str(work)))
        c.execute('create table orchestration_v2_projection_threads(thread_id,title,updated_at,project_id,deleted_at,archived_at)')
        c.execute("insert into orchestration_v2_projection_threads values('abc','demo',1,?,null,null)",(pid,))
    c.close()
    folder=base/'chats'/pid
    folder.mkdir(parents=True)
    (folder/'sample.json').write_text(json.dumps(dict(project=pid,id='sample',title='demo',updated=1,
        messages=[dict(role='user',text='testing')])),encoding='utf8')
    env=dict(os.environ,HOME=str(root),USERPROFILE=str(root),
             T3CODE_HOME=str(home))
    for name in ('history.py','project_chat.py'):
        def run(cwd):
            return subprocess.run([sys.executable,'-B','-X','utf8',str(services/name),'list'],
                cwd=cwd,env=env,capture_output=True,timeout=5)
        assert b'demo' in run(work).stdout,run(work).stderr
        assert run(root).returncode!=0
    print('PASS history and Chat scoped to current local project')


def compare(path):
    a=bundle.Archive(Path(path)/'resources/app.asar')
    results=[]
    for name in ('windows','linux'):
        system=target(name)
        changes=bundle.desktop(a,system,b'')
        changes.update(bundle.renderer(a,system))
        for key,body in changes.items():
            if key.endswith('.css'): continue
            mode='commonjs' if key.endswith('.cjs') else 'module'
            subprocess.run(['node','--check','--input-type='+mode],input=body,check=True,timeout=30)
        results.append(normalized(system,changes[bundle.PREFIX+'main-BhaM5q58.js'],
                                  changes['apps/desktop/dist-electron/main.cjs']))
    assert results[0]==results[1],results
    print('PASS both adapters on the Linux fixture, matching common renderer and desktop code')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        chat(root)
        (root/"profile/userdata").mkdir(parents=True)
        helpers(root)
    if len(sys.argv)>1:compare(sys.argv[1])
