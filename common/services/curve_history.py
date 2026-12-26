"""Index previously collected numbers locally. The UI cannot supply log paths or SQL."""
import contextlib
import json
import re
import sqlite3
import zlib
from pathlib import PurePosixPath
from curve_store import identity, stored_series


@contextlib.contextmanager
def catalog(db):
    with contextlib.closing(sqlite3.connect(db.with_name('curve-index.sqlite'),timeout=2)) as c,c:
        c.execute("""CREATE TABLE IF NOT EXISTS labels(
            fid TEXT PRIMARY KEY, sig TEXT, title TEXT, family TEXT, starred INTEGER DEFAULT 0)""")
        yield c


def describe(path):
    bits=list(PurePosixPath(path).parts[-5:])
    leaf=bits.pop()
    if not re.search(r'^(train|run|output|metrics|log|training|stdout)(\.|$)|tfevents',leaf,re.I):
        bits.append(re.sub(r'\.(?:log|out|txt|csv|jsonl|err)(\.\d+)?$','',leaf,flags=re.I))
    bits=[b[:72] for b in bits if b and b!='/' and b not in ('logs','log','outputs')]
    if not bits:return '未命名','未命名'
    # For optimizer variants (group/train/from0/F/train.log) keep the trial context.
    title=' / '.join(bits[-3:]) if len(bits[-1])<=4 else bits[-1]
    family=next((b for b in reversed(bits[:-1]) if re.search(r'[_-]\d{4,8}(?:$|[_-])',b)),None)
    if len(bits)>=4 and bits[-3] in ('train','probe','eval','test'):
        family=bits[-4]
    return title, family or (bits[-2] if len(bits)>1 else bits[-1])


def remember(c,path,sig):
    fid=identity(path)
    name,family=describe(path)
    c.execute("""INSERT INTO labels(fid,sig,title,family) VALUES(?,?,?,?)
        ON CONFLICT(fid) DO UPDATE SET sig=excluded.sig,title=excluded.title,family=excluded.family,
        starred=CASE WHEN labels.sig=excluded.sig THEN labels.starred ELSE 0 END
        WHERE labels.sig!=excluded.sig OR labels.title!=excluded.title OR labels.family!=excluded.family""",(fid,sig,name,family))


def summary(c,fid):
    # Seek past each metric instead of scanning every training step.
    metrics=[]
    sufficient=False
    prev=''
    while len(metrics)<128:
        row=c.execute('SELECT metric FROM blocks WHERE fid=? AND metric>? ORDER BY metric LIMIT 1',(fid,prev)).fetchone()
        if not row:break
        prev=row[0]
        if len(prev)>256:continue
        metrics.append(prev)
        if not sufficient:
            count=0
            for (blob,) in c.execute('SELECT points FROM blocks WHERE fid=? AND metric=? ORDER BY pos LIMIT 20',(fid,prev)):
                count+=len(json.loads(zlib.decompress(blob))[1])
                if count>=20:
                    sufficient=True
                    break
    return metrics,sufficient


def handle(db,snapshot,req):
    if not db.exists():return {'rows':[]}
    active={identity(j['log']) for j in snapshot.get('items',{}).values() if j.get('log') and j.get('live') is not False}
    action=req.get('archive')
    with contextlib.closing(sqlite3.connect(db.as_uri()+'?mode=ro',uri=True,timeout=2)) as c:
        if action in ('series','star'):
            key=req.get('record')
            if not isinstance(key,str) or not re.fullmatch('[0-9a-f]{64}',key):raise ValueError('无效记录')
            row=c.execute('SELECT sig,pos,seen FROM files WHERE fid=?',(key,)).fetchone()
            if not row or row[0]!=req.get('sig') or key in active:raise ValueError('记录已变化，请刷新历史')
            if action=='series':
                metric=req.get('metric')
                if not isinstance(metric,str) or not 0<len(metric)<=256:raise ValueError('无效指标')
                return stored_series(db,key,metric,row[0],row[1],row[2])
            if type(req.get('value')) is not bool:raise ValueError('无效收藏状态')
            with catalog(db) as meta:
                meta.execute("""INSERT INTO labels VALUES(?,?,'','',?)
                    ON CONFLICT(fid) DO UPDATE SET starred=excluded.starred, sig=excluded.sig,
                    title=CASE WHEN labels.sig=excluded.sig THEN labels.title ELSE '' END,
                    family=CASE WHEN labels.sig=excluded.sig THEN labels.family ELSE '' END""",
                    (key,row[0],int(req['value'])))
            return {'ok':True}
        if action!='list':raise ValueError('不支持的操作')
        if req.get('readonly'):
            names={(identity(p),s['cursor'][0]):(*describe(p),False)
                   for p,s in snapshot.get('streams',{}).items() if s.get('cursor') and s.get('curves')}
            index=db.with_name('curve-index.sqlite')
            if index.exists():
                with contextlib.closing(sqlite3.connect(index.as_uri()+'?mode=ro',uri=True,timeout=2)) as meta:
                    names.update({(f,sig):(n,g,bool(star)) for f,sig,n,g,star in meta.execute('SELECT * FROM labels')})
        else:
            with catalog(db) as meta:
                for p,s in snapshot.get('streams',{}).items():
                    if s.get('cursor') and s.get('curves'):remember(meta,p,s['cursor'][0])
                names={(f,sig):(n,g,bool(star)) for f,sig,n,g,star in meta.execute('SELECT * FROM labels')}
        rows=[]
        for fid,sig,seen in c.execute('SELECT fid,sig,seen FROM files f WHERE EXISTS (SELECT 1 FROM blocks WHERE fid=f.fid) ORDER BY seen DESC,fid'):
            if fid in active:continue
            name,family,star=names.get((fid,sig),('','',False))
            metrics,normal=summary(c,fid)
            if not metrics:continue
            rows.append(dict(record=fid,sig=sig,seen=seen,title=name or '未识别 · '+fid[:7],
                             family=family or '未识别',star=star,short=not normal,unknown=not name,metrics=metrics))
        return {'rows':rows}
