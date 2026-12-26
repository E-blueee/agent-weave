# Runs from stdin, with -IB. Only inspect experiment commands inside personal directories.
import os,stat,shutil,subprocess,json,time,re,base64
from pathlib import Path
ROOTS=tuple(request.get('roots',[]))
def personal(p):
    return os.path.realpath(p).rstrip('/')+'/' if os.path.realpath(p).rstrip('/').startswith(ROOTS) or os.path.realpath(p)+'/' in ROOTS else ''
def logpath(path):
    p=os.path.realpath(path)
    return p if p.startswith(ROOTS) and re.search(r'(\.(log|out|txt|csv|jsonl|err)(\.\d+)?$|events\.out\.tfevents\.)',os.path.basename(p),re.I) else ''
def tail(path,cursor,history=False,limit_bytes=None):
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
        if limit_bytes:limit=min(limit,limit_bytes)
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
def collapse_workers(jobs,manual_pids):
    # Resolve every ancestor before removing any intermediate DDP rank. PID order
    # does not imply parent-before-child order in the /proc listing.
    manual=set(manual_pids)
    groups={}
    for pid,job in jobs.items():
        root=pid
        seen={pid}
        while root not in manual:
            parent=jobs[root]['parent']
            if parent not in jobs:break
            if parent in seen:
                root=pid
                break
            ancestor=jobs[parent]
            if (ancestor['name'],ancestor['cwd'])!=(job['name'],job['cwd']):break
            if jobs[root]['log'] and jobs[root]['log']!=ancestor['log']:break
            seen.add(parent)
            root=parent
        groups.setdefault(root,[]).append(job)
    collapsed=[]
    for root,members in groups.items():
        if len(members)<2:continue
        leader=jobs[root]
        gpu_pids=sorted((j['pid'] for j in members if j['gpu']),key=int)
        leader['gpu']=sorted({gpu for j in members for gpu in j['gpu']})
        if gpu_pids:leader['pids']=gpu_pids
        for j in members:
            if j['pid']!=root:
                collapsed.append(j['key'])
                del jobs[j['pid']]
    return collapsed

def identify_ranks(jobs,commands,now):
    # Argument comparisons stay on the sampled host. Never return command lines.
    candidates={}
    for j in jobs.values():
        path=j['log']
        m=re.fullmatch(r'((?:.*[._-])?rank[._-]?)([0-9]{1,4})(\.(?:log|out|err))',os.path.basename(path),re.I)
        if not m:continue
        base=os.path.join(os.path.dirname(path),m[1]+'0'+m[3])
        j.update(rank=str(int(m[2])),rankBase=base)
        if j['rank']!='0':continue
        # A launcher may pipe another rank through a log filter. Require the
        # run token in both commands and a single differing rank argument.
        token=re.sub(r'[._-]rank[._-]?$','',m[1],flags=re.I)
        args=commands[j['pid']]
        if token==m[1] or token not in args:continue
        for other in jobs.values():
            if other['log'] or (other['name'],other['cwd'])!=(j['name'],j['cwd']):continue
            argv=commands[other['pid']]
            if len(args)!=len(argv) or token not in argv:continue
            diff=[(a,b) for a,b in zip(args,argv) if a!=b]
            if len(diff)!=1:continue
            a,b=diff[0]
            if not re.fullmatch(r'(?:--(?:local[-_])?rank=)?0',a) or not b.startswith(a[:-1]):continue
            rank=b[len(a)-1:]
            if re.fullmatch('[1-9][0-9]{0,3}',rank):
                candidates.setdefault(other['pid'],[]).append((rank,base))
        # Recover a failed piped sibling even on a cold start. Only inspect a
        # current, run-specific sibling inside the usual log allowlist.
        if not re.fullmatch(r'run_[0-9]+_[0-9]+',token):continue
        peer=os.path.join(os.path.dirname(path),m[1]+'1'+m[3])
        try:
            if logpath(peer)!=peer:continue
            block=tail(peer,None,limit_bytes=4096)
            if block['modified']<now-j['age']-5:continue
            data=base64.b64decode(block['delta'])
            if re.search(rb'Shared device is low on memory|CUDA out of memory|CUDAOutOfMemoryError',data,re.I):
                j['peerFailure']='rank 1 日志报告显存不足'
            elif re.search(rb'Traceback \(most recent call last\)',data):
                j['peerFailure']='rank 1 日志报告异常'
        except (ValueError,OSError):pass
    for pid,matches in candidates.items():
        if len(matches)==1:
            rank,base=matches[0]
            jobs[pid].update(rank=rank,rankBase=base)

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
    commands={};jobs=data['jobs'];up=float(read('/proc/uptime').split()[0])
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
            commands[pid]=args
            jobs[pid]=dict(pid=pid,parent=meta[1],key=pid+'-'+meta[19],name=script[:120],cwd=cwd,gpu=gpu.get(pid,[]),log=log,age=int(up-int(meta[19])/os.sysconf('SC_CLK_TCK')))
        except (OSError,ValueError,IndexError):pass
    data['collapsedKeys']=collapse_workers(jobs,req['pids'])
    identify_ranks(jobs,commands,data['t'])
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
