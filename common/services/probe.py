# Runs from stdin, with -IB. Only inspect experiment commands inside personal directories.
import os,stat,shutil,subprocess,json,time,re,base64
from pathlib import Path
ROOTS=tuple(request.get('roots',[]))
def personal(p):
    return os.path.realpath(p).rstrip('/')+'/' if os.path.realpath(p).rstrip('/').startswith(ROOTS) or os.path.realpath(p)+'/' in ROOTS else ''
def logpath(path):
    p=os.path.realpath(path)
    return p if p.startswith(ROOTS) and re.search(r'(\.(log|out|txt|csv|jsonl|err)(\.\d+)?$|events\.out\.tfevents\.)',os.path.basename(p),re.I) else ''
def tail(path,cursor,history=False):
    p=logpath(path)
    if not p or not stat.S_ISREG(os.stat(p).st_mode):raise ValueError
    fd=os.open(p,os.O_RDONLY|os.O_NONBLOCK|os.O_NOFOLLOW)
    with os.fdopen(fd,'rb') as f:
        s=os.fstat(fd)
        if not stat.S_ISREG(s.st_mode) or os.path.realpath('/proc/self/fd/'+str(fd))!=p:raise ValueError
        sig=str(s.st_dev)+'-'+str(s.st_ino)
        old=cursor[1] if cursor and cursor[0]==sig and cursor[1]<=s.st_size else 0
        limit=262144 if not cursor and p.endswith(('.log','.jsonl')) else 65536
        if history:limit=2097152
        at=old if history else max(old,s.st_size-limit)
        if not history and cursor and cursor[0]==sig and cursor[2]!=s.st_mtime_ns and old==s.st_size:at=max(0,old-65536)
        f.seek(at);b=f.read(limit)
        tb='tfevents.' in p
        if not tb and at>old and b'\n' in b:
            skip=b.find(b'\n')+1
            b=b[skip:];at+=skip
        if not tb and b and (history or b'\n' in b) and not b.endswith(b'\n'):b=b[:b.rfind(b'\n')+1]
        f.seek(0)
        return dict(cursor=[sig,at+len(b),s.st_mtime_ns],start=at,delta=base64.b64encode(b).decode(),modified=s.st_mtime,header=f.readline(4096).decode(errors='replace') if p.lower().endswith('.csv') else '')
def read(p):
    with open(p) as f:return f.read()
def query(key,fields):
    try:return [x.split(', ') for x in subprocess.check_output(['nvidia-smi','--query-'+key+'='+fields,'--format=csv,noheader,nounits'],timeout=3,text=True,stderr=subprocess.DEVNULL).strip().splitlines()]
    except Exception:return []
def sample(req):
    c=list(map(int,read('/proc/stat').splitlines()[0].split()[1:9]))
    m={k:int(v.split()[0]) for k,v in (r.split(':') for r in read('/proc/meminfo').splitlines())}
    data=dict(t=time.time(),ticks=[sum(c),sum(c[3:5])],ram=[m['MemTotal']-m['MemAvailable'],m['MemTotal']],disk={},gpu=[],jobs={})
    for p in ['/',*ROOTS]:
        if os.path.isdir(p):
            d=shutil.disk_usage(p);data['disk'][p]=[d.used,d.total]
    ids={}
    for idx,u,name,util,mem,total,temp in query('gpu','index,uuid,name,utilization.gpu,memory.used,memory.total,temperature.gpu'):
        ids[u]=idx;data['gpu'].append([idx,name,util,mem,total,temp])
    gpu={}
    for pid,u in query('compute-apps','pid,gpu_uuid'):
        if u in ids:gpu.setdefault(pid,[]).append(ids[u])
    jobs=data['jobs'];up=float(read('/proc/uptime').split()[0])
    for pid in sorted(os.listdir('/proc')):
        if not pid.isdigit():continue
        q=Path('/proc')/pid
        try:
            if q.stat().st_uid!=os.getuid():continue
            cwd=personal(os.readlink(q/'cwd'))
            if not cwd:continue
            meta=read(q/'stat').rsplit(')',1)[1].split()
            if meta[0]=='Z':continue
            exe=read(q/'comm').strip()
            if pid not in req['pids'] and not re.search('python|torch|accelerate|train|infer|eval|worker|generate|deepspeed',exe,re.I) and pid not in gpu:continue
            args=(q/'cmdline').read_bytes()[:4096].decode(errors='replace').split('\0')[:18]
            script=next((os.path.basename(a) for a in args if re.fullmatch(r'[\w./-]+\.py',a)),exe)
            if pid not in req['pids'] and pid not in gpu and not re.search('train|torchrun|infer|eval|test|valid|fit|generat|predict|search|benchmark|simulat|extract|cache|rollout|preprocess|finetune|sample|optim|collect',script+' '+' '.join(a for a in args[1:4] if re.fullmatch(r'[\w.-]+',a)),re.I):continue
            log=''
            for f in ('1','2'):
                try:
                    p=os.readlink(q/'fd'/f)
                    if p.startswith('/') and logpath(p):log=logpath(p);break
                except OSError:pass
            jobs[pid]=dict(pid=pid,parent=meta[1],key=pid+'-'+meta[19],name=script[:120],cwd=cwd,gpu=gpu.get(pid,[]),log=log,age=int(up-int(meta[19])/os.sysconf('SC_CLK_TCK')))
        except (OSError,ValueError,IndexError):pass
    for pid,j in list(jobs.items()):
        parent=jobs.get(j['parent'])
        if parent and parent['name']==j['name'] and parent['cwd']==j['cwd'] and pid not in req['pids']:
            parent['gpu']=sorted(set(parent['gpu']+j['gpu']));del jobs[pid]
    logs=dict.fromkeys(req['logs']+[j['log'] for j in jobs.values() if j['log']])
    data['logs']={}
    for p in list(logs)[:24]:
        try:data['logs'][p]=tail(p,req['cursor'].get(p))
        except (ValueError,OSError):data['logs'][p]={'missing':True}
    # One additional bounded history read per poll, and only to repair gaps.
    import hashlib
    data['backfill']={}
    for p,b in data['logs'].items():
        if b.get('missing'):continue
        prev=req.get('offsets',{}).get(hashlib.sha256(p.encode()).hexdigest())
        if b['start']==0 or prev==[b['cursor'][0],b['start']]:continue
        try:data['backfill'][p]=tail(p,prev,True)
        except (OSError,ValueError):continue
        break
    return data
if __name__=='__main__':print(json.dumps(sample(request)))
