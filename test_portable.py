"""Offline smoke tests. No live profile, remote host or model calls."""
import os, sys, tempfile, subprocess, sqlite3, json
from pathlib import Path
SRC=Path(__file__).resolve().parent
from common.bundle import copy_services
from common.targets import target
subprocess.run([sys.executable, '-B', str(SRC/'test_progress.py')],check=True,timeout=15)
for test in ('tests/memory_policy.cjs','test_picker.cjs','common/shared/folders/test.cjs','common/shared/folders/test-create.cjs'):
    subprocess.run(['node',str(SRC/test)],check=True,timeout=15)
with tempfile.TemporaryDirectory() as folder:
    root=Path(folder)
    from common.deploy import Installation
    from unittest.mock import patch
    for name in ('linux','windows'):
        system=target(name)
        entry=root/name/'entry.py'
        instance=Installation(system,root/name,entry=entry)
        with patch('common.deploy.git',side_effect=[
            'https://github.com/E-blueee/agent-weave.git','','main','','new','old','summary',''
        ]), patch('builtins.input',return_value='y'), patch('subprocess.run') as reinstaller:
            instance.update()
            reinstaller.assert_called_once_with([sys.executable,'-B','-X','utf8',str(entry),'install'],check=True)
    assert Installation(target(),root).command('install')[-2]==str(SRC/'deploy.py')
    print('PASS update reuses the selected installation entry')
    service=root/'services'
    copy_services(service, target())
    home=root/'sample'
    home.mkdir()
    env=dict(os.environ,HOME=str(home),USERPROFILE=str(home),T3CODE_HOME=str(home/'t3'))
    subprocess.run([sys.executable,'-B','-X','utf8','-c',"""
import os, sys, quotas, importlib
from unittest.mock import patch
sys.path.insert(0, sys.argv[1])
for platform in ('windows','linux'):
    adapter=importlib.import_module(platform+'.qoder_cli')
    with patch.object(quotas, 'qoder_cli', adapter), patch.object(quotas,'qoder',lambda p:p):
        quotas.options=lambda: {}
        assert not quotas.sources()
        quotas.options=lambda: {'qoder':True,'qoderProfiles':['A','B','../other']}
        assert {k:f() for k,f in quotas.sources().items()} == {'Qoder A':'A','Qoder B':'B'}
        quotas.options=lambda: {'qoder':True}
        assert set(quotas.sources())==({'Qoder A','Qoder B'} if platform=='windows' else {'Qoder'})
with patch.dict(os.environ, QODER_PERSONAL_ACCESS_TOKEN='sample',QODERCN_PERSONAL_ACCESS_TOKEN='sample'):
    child=quotas.profile_env('sample')
    assert 'QODER_PERSONAL_ACCESS_TOKEN' not in child and 'QODERCN_PERSONAL_ACCESS_TOKEN' not in child
    assert child['QODERCN_CONFIG_DIR']=='sample'
print('PASS opt-in quota sources and separate A/B profile environments')
""",str(SRC)],cwd=service,env=env,check=True,timeout=15)
    project=home/'test'
    project.mkdir()
    db=home/'t3/userdata/statev2.sqlite'
    db.parent.mkdir(parents=True)
    c=sqlite3.connect(db)
    c.executescript("""CREATE TABLE projection_projects(project_id,title,workspace_root,deleted_at,archived_at);
CREATE TABLE orchestration_v2_projection_threads(thread_id,project_id,title,deleted_at,payload_json,fork_run_ids_json);
CREATE TABLE orchestration_v2_projection_runs(thread_id,run_id,provider_instance_id,ordinal,status,requested_at,completed_at,payload_json);
CREATE TABLE orchestration_v2_projection_turn_items(thread_id,run_id,type,status,updated_at,payload_json);
CREATE TABLE orchestration_v2_projection_messages(thread_id,run_id,message_id,role,streaming,created_at,updated_at,payload_json);
INSERT INTO orchestration_v2_projection_threads VALUES('t','a','Example',null,'{}','[]');
INSERT INTO orchestration_v2_projection_messages VALUES('t',null,'m','user',0,0,0,'{"text":"Example"}');""")
    c.execute("INSERT INTO projection_projects VALUES('a','Demo',?,null,null)",(str(project),))
    c.commit();c.close()
    original=db.read_bytes()
    def invoke(name,items,args=()):
        data=''.join(json.dumps(x)+'\n' for x in items)
        result=subprocess.run([sys.executable,'-B','-X','utf8',str(service/name),*args],input=data.encode(),stdout=subprocess.PIPE,env=env,timeout=15,check=True)
        return [json.loads(l) for l in result.stdout.splitlines()]
    sync,view,quota=invoke('worker.py',[dict(op='sync'),dict(op='view'),dict(op='quota')])
    assert sync=={'ok':True} and view['projects'][0]['title']=='Demo' and not quota,(sync,view,quota)
    assert not view['config']['inject'] and not view['config']['record']
    ctx=invoke('worker.py',[dict(op='context',tid='t',q='hi',run='r',agent='test')],['context'])
    assert not ctx[0].get('text') and not ctx[0].get('error'),ctx
    assert invoke('backend.py',[dict(op='toc',tid='t')])[0]['rows'][0]['text']=='Example'
    assert invoke('backend.py',[dict(op='monitor')])==[{}]
    assert 'error' in invoke('backend.py',[dict(op='attach',pid='1')])[0]
    assert db.read_bytes()==original and not list(project.iterdir())
    print('PASS memory, empty context, quotas, contents, disabled monitor, original data unchanged')

    # A memory request must neither create project files nor edit existing instructions.
    guide=project/'AGENTS.md'
    guide.write_bytes(b'Existing project instructions\n')
    rule='每次发布前先检查示例'
    question=rule+'（把这一条加入项目记忆中）'
    assert invoke('worker.py',[dict(op='config',values={'record':True,'inject':True})])==[{'ok':True}]
    c=sqlite3.connect(db)
    c.execute("insert into orchestration_v2_projection_runs values('t','r','test',1,'completed',0,'2099',?)",
              (json.dumps(dict(userMessageId='m')),))
    c.execute("update orchestration_v2_projection_messages set run_id='r',payload_json=? where message_id='m'",
              (json.dumps(dict(text=question,creationSource='web')),))
    c.commit();c.close()
    sync,view=invoke('worker.py',[dict(op='sync'),dict(op='view')])
    assert sync=={'ok':True}
    note,=[x for x in view['notes'] if x['kind']=='规则']
    assert note['body']==rule and note['pid']==view['projects'][0]['id'] and not note['share']
    assert guide.read_bytes()==b'Existing project instructions\n' and list(project.iterdir())==[guide]
    guide.unlink()
    assert invoke('worker.py',[dict(op='sync')])==[{'ok':True}]
    assert not list(project.iterdir())
    print('PASS worker saves to local project memory and leaves project files untouched')
