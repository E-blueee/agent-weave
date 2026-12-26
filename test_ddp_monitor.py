"""Replay DDP samples offline without reading a live profile or starting training."""
import base64
import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile
import time

root=Path(__file__).resolve().parent
sys.path[:0]=[str(root/'common/services'),str(root/('windows' if sys.platform=='win32' else 'linux'))]
with tempfile.TemporaryDirectory() as folder:
    folder=str(Path(folder).resolve())
    os.environ['HOME']=os.environ['USERPROFILE']=folder
    os.environ.pop('T3_LIVE_ALERTS',None)
    import backend, monitor
    monitor.match=lambda j:''
    spec=importlib.util.spec_from_file_location('probe',root/'common/services/probe.py')
    probe=importlib.util.module_from_spec(spec)
    probe.request={'roots':[folder+os.sep]}
    spec.loader.exec_module(probe)
    if sys.platform!='linux':
        # The remote reader checks /proc/self/fd on Linux. Replay only its
        # response on other hosts, keeping the real rank and grouping logic.
        # Windows may expand a short temp path when resolving the peer log.
        # Compare paths with native semantics, preserving the fixture's key.
        def fixture_logpath(path):
            p=Path(path)
            return path if p.suffix=='.log' and p.resolve().parent==Path(folder) else ''
        def fixture_tail(path,cursor,limit_bytes=None):
            assert fixture_logpath(path)
            p=Path(path)
            data=p.read_bytes()
            start=cursor[1] if cursor else 0
            if limit_bytes:start=max(start,len(data)-limit_bytes)
            st=p.stat()
            return dict(cursor=[p.name,len(data),st.st_mtime_ns],start=start,
                        delta=base64.b64encode(data[start:]).decode(),modified=st.st_mtime,header='')
        probe.logpath=fixture_logpath
        probe.tail=fixture_tail
    token='run_1234567890_1234'
    def job(rank, pid, run=token, pipe=False):
        log='' if pipe else str(Path(folder)/(run+'.rank'+rank+'.log'))
        return dict(pid=pid,key=pid+'-901',age=30,parent=pid+'1',gpu=[rank],
                    name='train.py',cwd=folder,log=log)
    a=job('0','11')
    b=job('1','12')
    pipe=job('1','12',pipe=True)
    Path(a['log']).write_text('step 512/116800 loss=0.45\n')
    def sample(*rows,old=None,commands=None,regs=None):
        def fetch(req):
            jobs={j['pid']:dict(j) for j in rows}
            cmds=commands or {j['pid']:['python','train.py',(j['gpu'] or ['0'])[0],'full',token] for j in rows}
            hidden=probe.collapse_workers(jobs,req['pids'])
            probe.identify_ranks(jobs,cmds,time.time())
            logs={p:probe.tail(p,req['cursor'].get(p)) for p in {j['log'] for j in rows} if p and Path(p).exists()}
            return dict(ticks=[0,0],jobs=jobs,logs=logs,collapsedKeys=hidden)
        return json.loads(json.dumps(monitor.tick(old or {},regs or {},fetch)))
    def single(s):
        j,=backend.display_snapshot(s,True)['items'].values()
        return j

    # G continues to use the existing shared-parent/shared-log path.
    g=dict(a,parent='77',log=str(Path(folder)/'train.log'))
    assert single(sample(g,dict(b,parent='77',log=g['log'])))['pids']==['11','12']
    # Launcher -> two GPU ranks -> eight CPU loader children. Reproduce the
    # old snapshot with two orphan groups, including the first tick after upgrade.
    launcher=dict(g,pid='100',key='100-1',gpu=[],parent='99')
    ranks=[dict(g,pid=str(i),key=str(i)+'-2',parent='100',gpu=[str(i-101)]) for i in (101,102)]
    loaders=[dict(g,pid=str(i),key=str(i)+'-3',parent=str(101+i%2),gpu=[]) for i in range(201,209)]
    tree=[launcher,*ranks,*loaders]
    old=sample(launcher,*loaders)
    assert len(backend.display_snapshot(old,True)['items'])==3
    for rows in (tree,tree[::-1],tree[2:]+tree[:2]):
        reduced=sample(*rows,old=old)
        j=single(reduced)
        assert j['key']==launcher['key'] and j['pids']==['101','102'] and j['gpu']==['0','1']
        assert j['live'] and j['log']==g['log'] and 'collapsedKeys' not in reduced
        assert len(reduced['items'])==1 and 'pids' not in launcher
    other=dict(launcher,pid='300',key='300-1',parent='89')
    assert len(backend.display_snapshot(sample(*tree,other),True)['items'])==2
    for field,value in [('name','other.py'),('cwd',folder+'/other'),('log',a['log'])]:
        separate=dict(other,parent='100',**{field:value})
        assert len(sample(*tree,separate)['items'])==2
    registered=dict(name='manual',tid='',pid='201',log=g['log'])
    assert sample(*tree,regs={'manual':registered})['items']['manual']['pid']=='201'
    # A recycled worker PID must not erase a previous run with another start tick.
    past=dict(loaders[0],key='201-0')
    assert sample(*tree,old=sample(past))['items']['201-0']['live'] is False
    # H has independent launcher parents and a filtered second rank.
    h=sample(pipe,a,old=sample(pipe))
    j=single(h)
    assert j['live'] and j['pids']==['11','12'] and j['gpu']==['0','1']
    assert j['log']==a['log'] and h['streams'][a['log']]['progress'][:2]==[512,116800]
    assert 'full' not in json.dumps(h)
    # Missing rank in either direction, including a pipe with no visible log.
    for survivor,lost in [(a,'1'),(pipe,'0')]:
        partial=sample(survivor,old=h)
        partial=sample(survivor,old=partial)
        j=single(partial)
        assert j['live'] is None and 'rank '+lost in j['notice'] and j['gpu']==survivor['gpu']
        assert j['log']==a['log'] and a['log'] in partial['streams']
        assert single(sample(old=partial))['live'] is False
    assert single(sample(a,pipe,old=partial))['live']
    # Distinct run tokens, duplicate ranks, and manual entries stay independent.
    assert len(sample(a,job('1','20','other'))['items'])==2
    assert len(sample(a,b,job('1','20'))['items'])==3
    assert len(sample(a,pipe,commands={'11':['0',token],'12':['1','other']})['items'])==2
    assert len(sample(a,b,regs={'manual':dict(name='explicit',tid='',pid='11',log=a['log'])})['items'])==2
    Path(b['log']).write_text('step 512/116800 loss=0.45\n')
    normal=sample(b,a)
    assert single(normal)['live'] and single(normal)['log']==a['log']
    assert len(normal['streams'][a['log']]['curves']['loss'])==1
    Path(b['log']).write_text('Traceback (most recent call last):\nMemoryError: Shared device is low on memory\n')
    assert '显存不足' in single(sample(a))['notice']
    assert 'rank 1' in single(sample(a,b))['notice']
    os.utime(b['log'],(1,1))
    assert single(sample(a))['live']
    print('PASS nested workers, shared logs, per-rank logs, pipes, peer failures, restarts and unrelated jobs')
