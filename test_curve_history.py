"""Offline regression checks, never uses the user's active database."""
from contextlib import closing
import tempfile,sqlite3,sys,zlib,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent/'common'/'services'))
from curve_store import identity,offsets,read_curve
from curve_history import handle,catalog,remember

with tempfile.TemporaryDirectory() as work:
    db=Path(work)/'curves.sqlite'
    offsets(db)
    logs=['/test/family/train/from0/B/train.log','/test/family/train/from0/C/train.log','/test/smoke.log','/test/old.log']
    with closing(sqlite3.connect(db)) as c,c,catalog(db) as labels:
        for i,p in enumerate(logs):
            n=5 if i==2 else 40
            fid=identity(p)
            c.execute("INSERT INTO files VALUES(?,?,?,?)",(fid,'s',100,1000-i))
            data=zlib.compress(json.dumps([list(range(n)),[i]*n]).encode())
            c.execute("INSERT INTO blocks VALUES(?,?,?,?,?)",(fid,'loss',100,'step',data))
            if i<3:remember(labels,p,'s')
    snapshot={'items':{'run':dict(log=logs[0],live=True)},'stamp':1,
              'streams':{logs[0]:{'cursor':['s',100], 'curves':{'loss':[0]}}}}
    def request(action,**kw):return handle(db,snapshot,dict(archive=action,**kw))
    rows=request('list')['rows']
    assert len(rows)==3 and rows[0]['family']=='family' and not rows[0]['short']
    assert rows[1]['short'] and rows[2]['unknown']
    ref=dict(record=rows[0]['record'],sig='s')
    assert request('series',metric='loss',**ref)['y']==[1]*40
    assert request('star',value=True,**ref)['ok'] and request('list')['rows'][0]['star']
    assert request('star',value=False,**ref)['ok'] and not request('list')['rows'][0]['star']
    assert read_curve(db,snapshot,'run','loss')['count']==40
    for record,sig in [(identity(logs[0]),'s'),('../log','s'),(ref['record'],'outdated')]:
        try:request('series',metric='loss',record=record,sig=sig)
        except ValueError:pass
        else:raise AssertionError('Expected active, invalid or replaced record to be rejected')
    print('PASS live isolation, metric query, short and unknown, groups, favorites, stale and invalid references')
