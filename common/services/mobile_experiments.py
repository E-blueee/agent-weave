"""Small, allow-listed projections of the desktop collector. No SSH or control RPC."""
import json
import math
from pathlib import Path
import re
import sys
import time
import curve_history
from curve_store import identity

def directory():
    return Path.home()/'.agent-weave-desktop'/'monitor'

def metrics(keys):
    priority = ['loss/total', 'loss/loss', 'loss']
    return sorted((key for key in keys if isinstance(key,str) and 0<len(key)<=100),
                  key=lambda k: priority.index(k) if k in priority else len(priority))[:32]

def curve(data, metric):
    x, y = data.get('x',[]), data.get('y',[])
    if not y or len(x)!=len(y) or not all(math.isfinite(v) for v in x+y):
        return None
    # Preserve extrema and endpoints while keeping mobile plots small.
    indices = {0,len(y)-1}
    stride = math.ceil(len(y)/180)
    for start in range(0,len(y),stride):
        bucket=range(start,min(start+stride,len(y)))
        indices.update((min(bucket,key=y.__getitem__),max(bucket,key=y.__getitem__)))
    indices=sorted(indices)
    return dict(metric=metric,unit=data.get('unit') or 'index',count=data.get('count',len(y)),
                x=[x[i] for i in indices],y=[y[i] for i in indices])

def live(s,req):
    runs = {}
    for key,job in s.get('items',{}).items():
        if job.get('live') is False:continue
        log = job.get('log')
        rid = identity(log or key)
        if rid in runs:
            runs[rid]['live'] |= job.get('live') is True
            continue
        title = curve_history.describe(log)[0] if log else Path(job.get('name') or '—').name
        t = s.get('streams',{}).get(log,{})
        curves=t.get('curves',{})
        keys=metrics(k for k,v in curves.items() if v)
        row=runs[rid]=dict(id=rid,title=title[:128],metrics=keys,live=job.get('live') is True)
        progress=t.get('progress')
        if progress and len(progress)>=3 and progress[1]:
            row.update(step=progress[0],total=progress[1],unit=progress[2],eta=t.get('remaining'))
        if keys:
            m=req.get('metric') if req.get('id')==rid and req.get('metric') in keys else keys[0]
            y=curves[m]
            x=t.get('coords',{}).get(m,[])
            unit=t.get('axis',{}).get(m)
            if not unit or len(x)!=len(y) or None in x or any(a>=b for a,b in zip(x,x[1:])):
                unit='index'
                x=list(range(1,len(y)+1))
            row['curve']=curve(dict(x=x,y=y,unit=unit),m)
    gpu=[]
    for card in s.get('gpu',[])[:32]:
        try:gpu.append([int(card[i]) for i in (0,2,3,4)])
        except (IndexError,TypeError,ValueError):continue
    at=int(s['stamp'])
    return dict(kind='live',gpu=gpu,runs=list(runs.values()),at=at,stale=bool(s.get('error')) or time.time()-at>60)

def read(folder,req):
    op=req['op']
    if op not in ('live','list','series'):raise ValueError()
    f=folder/'snapshot.json'
    if not f.is_file() or f.is_symlink() or f.stat().st_size>32*1024**2:raise ValueError()
    s=json.loads(f.read_text(encoding='utf8'))
    if op=='live':return live(s,req)
    db=folder/'curves.sqlite'
    if op=='list':
        rows=curve_history.handle(db,s,{'archive':'list','readonly':True})['rows']
        runs=[]
        for row in sorted(rows,key=lambda r:not r['star']):
            keys=metrics(row['metrics'])
            if not keys:continue
            title=row['title']
            runs.append(dict(id=row['record'],sig=row['sig'],title=title[:144],short=row['short'],
                             star=row['star'],metrics=keys,seen=row['seen']))
        return dict(kind='list',runs=runs)
    if not re.fullmatch(r'[a-f0-9]{64}',req['id']) or not re.fullmatch(r'\d+-\d+',req['sig']):raise ValueError()
    data=curve_history.handle(db,s,dict(archive='series',record=req['id'],sig=req['sig'],metric=req['metric']))
    return dict(kind='series',curve=curve(data,req['metric']))

if __name__=='__main__':
    try:
        payload=read(directory(),json.loads(sys.stdin.read(1025)))
        out=json.dumps(payload,ensure_ascii=False,allow_nan=False,separators=(',',':'))
        print(out if len(out.encode())<=256*1024 else '{}')
    except Exception:
        print('{}')
