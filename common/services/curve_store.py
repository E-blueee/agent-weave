"""Local numeric history; one transaction per contiguous block. No log text stored."""
from pathlib import Path
import sqlite3,hashlib,zlib,json,time,contextlib,math
def identity(p):
    return hashlib.sha256(p.encode()).hexdigest()

def offsets(db):
    with contextlib.closing(sqlite3.connect(db,timeout=1)) as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS files(fid TEXT PRIMARY KEY,sig TEXT,pos INTEGER,seen INTEGER);
        CREATE TABLE IF NOT EXISTS blocks(fid TEXT,metric TEXT,pos INTEGER,unit TEXT,points BLOB,PRIMARY KEY(fid,metric,pos)) WITHOUT ROWID;
        """)
        return {k:[s,n] for k,s,n in c.execute("SELECT fid,sig,pos FROM files")}

def append(db,p,b):
    from metrics import update
    if b.get('missing'):return
    fid=identity(p)
    s={}
    update(s,p,b,time.time(),archive=True)
    sig,end,_=s['cursor']
    with contextlib.closing(sqlite3.connect(db,timeout=1)) as c,c:
        c.execute('BEGIN IMMEDIATE')
        prev=c.execute('SELECT sig,pos FROM files WHERE fid=?',(fid,)).fetchone()
        if b['start']==0 and (end or prev):
            c.execute('DELETE FROM blocks WHERE fid=?',(fid,))
        elif prev!=(sig,b['start']):return
        elif end<=b['start']:return
        for k,y in s.get('curves',{}).items():
            vals=[s['coords'][k],y]
            buf=zlib.compress(json.dumps(vals,separators=(',',':'),allow_nan=False).encode(),2)
            c.execute("INSERT INTO blocks VALUES(?,?,?,?,?)",(fid,k,end,s['axis'][k],buf))
        c.execute('INSERT OR REPLACE INTO files VALUES (?,?,?,?)',(fid,sig,end,int(time.time())))

    if not prev or prev[0]!=sig or b['start']==0:
        try:
            from curve_history import catalog,remember
            with catalog(db) as meta:remember(meta,p,sig)
        except (ImportError,sqlite3.Error,OSError):pass

def read_curve(db,snapshot,key,k):
    if not isinstance(key,str) or not isinstance(k,str):return {}
    j=snapshot.get('items',{}).get(key,{})
    p=j.get('log')
    t=snapshot.get('streams',{}).get(p,{})
    if not p or j.get('sharedLog') or k not in t.get('curves',{}) or not t.get('cursor') or not db.exists():return {}
    return stored_series(db,identity(p),k,t['cursor'][0],t['cursor'][1],snapshot['stamp'])

def stored_series(db,fid,k,sig,limit,stamp):
    with contextlib.closing(sqlite3.connect(db.as_uri()+'?mode=ro',uri=True,timeout=2)) as c:
        c.execute('BEGIN')
        rec=c.execute('SELECT sig,pos FROM files WHERE fid=?',(fid,)).fetchone()
        if not rec or rec[0]!=sig:return {}
        if rec[1]<limit:return {'pending':int(100*rec[1]/max(1,limit))}
        units=set()
        xs=[];ys=[];count=0;stride=1
        for u,b in c.execute("SELECT unit,points FROM blocks WHERE fid=? AND metric=? AND pos<=? ORDER BY pos",(fid,k,limit)):
            x,y=json.loads(zlib.decompress(b))
            if not y:continue
            units.add(u)
            xs.extend(x);ys.extend(y);count+=len(y)
        if not count:return {}
        unit=next(iter(units)) if len(units)==1 else None
        if not unit or any(v is None or (i and v<=xs[i-1]) for i,v in enumerate(xs)):
            xs=list(range(1,count+1));unit='index'
        # For very large files keep both extrema of each interval plus endpoints.
        if count>90000:
            stride=math.ceil(count/36000)
            idx={0,count-1}
            for i in range(0,count,stride):
                r=range(i,min(i+stride,count))
                idx.update([min(r,key=ys.__getitem__),max(r,key=ys.__getitem__)])
            idx=sorted(idx)
            xs=[xs[i] for i in idx];ys=[ys[i] for i in idx]
        return dict(x=xs,y=ys,unit=unit,count=count,stride=stride,stamp=stamp)
