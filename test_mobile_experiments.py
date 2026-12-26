"""Offline tests for the phone's read-only experiment view."""
from contextlib import closing
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import time
import zlib
sys.path.insert(0,str(Path(__file__).resolve().parent/'common/services'))
from curve_store import offsets,identity
from mobile_experiments import read

with tempfile.TemporaryDirectory() as folder:
    root=Path(folder)
    log='/private/path/Trial 01/train.log'
    fid=identity(log)
    steps=list(range(1,10001))
    values=[2.0]*len(steps)
    values[214],values[215]=0,10
    db=root/'curves.sqlite'
    offsets(db)
    with closing(sqlite3.connect(db)) as c,c:
        c.execute('INSERT INTO files VALUES(?,?,?,?)',(fid,'1-2',5,100))
        c.execute('INSERT INTO blocks VALUES(?,?,?,?,?)',(fid,'loss',5,'step',zlib.compress(json.dumps([steps,values]).encode())))
    job=dict(log=log,live=True,tid='PRIVATE',pid='PRIVATE')
    stream=dict(curves={'score':[1,2],'loss':[2,1]},cursor=['1-2',5],tail='PRIVATE',
                axis={'loss':'step'},coords={'loss':[20,21]},progress=[21,100,'step'])
    snap=dict(items={'a':job,'b':job},stamp=time.time(),streams={log:stream},gpu=[['0','PRIVATE',51,512,4096,69]])
    def save(): (root/'snapshot.json').write_text(json.dumps(snap))
    save()
    live=read(root,dict(op='live'))
    assert len(live['runs'])==1 and live['runs'][0]['curve']['x']==[20,21] and not live['stale']
    assert read(root,dict(op='live',id=fid,metric='score'))['runs'][0]['curve']['y']==[1,2]
    assert read(root,dict(op='list'))['runs']==[]
    job['live']=False
    snap['error']='PRIVATE'
    save()
    assert read(root,dict(op='live'))['stale']
    rows=read(root,dict(op='list'))['runs']
    assert len(rows)==1 and rows[0]['title']=='Trial 01'
    assert 'private' not in json.dumps([live,rows]).lower()
    req=dict(op='series',id=fid,sig='1-2',metric='loss')
    c=read(root,req)['curve']
    assert c['count']==10000 and len(c['x'])<=362
    assert (c['x'][0],c['x'][-1],min(c['y']),max(c['y']))==(1,10000,0,10)
    for change in [dict(op='star'),dict(id='../'),dict(sig='1-3'),dict(op='attach')]:
        try:read(root,{**req,**change})
        except ValueError:pass
        else:raise AssertionError(change)
    assert not (root/'curve-index.sqlite').exists()
    print('PASS live, DDP grouping, privacy, history, read-only, bounds, stale snapshots')
