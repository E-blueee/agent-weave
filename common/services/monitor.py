from host_runtime import notify_experiment
from db import *

from metrics import update
import curve_store
archive=D/"curves.sqlite"
import subprocess,uuid,datetime
import locking as fcntl
cfg=load('remote.json',{})
host=cfg.get('host','')
ROOTS=tuple(x.rstrip('/')+'/' for x in cfg.get('roots',[]) if isinstance(x,str) and x.startswith('/') and not set(x.split('/')) & {'.','..'} and x.strip('/') and not x.startswith('//'))
def configured():
    return bool(ROOTS and isinstance(host,str) and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_@.-]{0,200}',host))
def rpc(a):
    with (D/'reg.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        regs=load('registry.json',{})
        if a['op']=='attach':
            if not configured():raise ValueError('请先配置远端实验目录')
            pid=str(a.get('pid') or '').strip();p=(a.get('log') or '').strip()
            if pid and not re.fullmatch('[1-9][0-9]{0,7}',pid):raise ValueError('PID 格式错误')
            if not p and not pid:raise ValueError('请填 PID 或日志')
            if p and (not p.startswith(ROOTS) or '..' in p.split('/') or len(p)>800 or not re.search(r'\.(?:csv|log|jsonl|out|txt|err)(\.\d+)?$|events\.out\.tfevents\.',os.path.basename(p),re.I)):raise ValueError('日志需在个人目录，支持 .log .out .txt .err .csv .jsonl 和 tfevents')

            tid=str(a.get('tid',''))
            if tid and not db().execute('select 1 from '+P+'threads where thread_id=? and deleted_at is null',(tid,)).fetchone():raise ValueError('关联对话不可用')
            same=next((k for k,v in regs.items() if (pid and v['pid']==pid) or (not pid and not v['pid'] and v['log']==p)),None)
            if same:raise ValueError('已经登记，请先取消原登记再修改')
            if len(regs)>=16:raise ValueError('最多同时手动跟踪 16 项')
            tag=uuid.uuid4().hex[:12]
            regs[tag]=dict(name=(a.get('name') or '')[:70],tid=tid,pid=pid,log=p)
        elif a['op']=='detach':regs.pop(a['id'],None)
        else:raise ValueError
        save('registry.json',regs)
        return {'ok':True}
def fetch(req):
    if not configured():raise ValueError('请先配置 SSH 主机和实验根目录')
    req=dict(req,roots=ROOTS)
    args=['ssh' ,'-T','-oBatchMode=yes','-oConnectTimeout=5','-oStrictHostKeyChecking=yes','-oClearAllForwardings=yes','-oUpdateHostKeys=no','-oControlMaster=no','-oControlPath=none','-oForwardAgent=no','-oForwardX11=no',host,'python3 -IB -']
    src='request='+repr(req)+'\n'+Path(__file__).resolve().with_name('probe.py').read_text()
    out=subprocess.run(args,input=src.encode(),capture_output=True,timeout=16,check=True)
    return json.loads(out.stdout.splitlines()[-1])
def match(j):
    if not j.get('cwd'):return ''
    try:
        with db() as d:
            rows=d.execute('select thread_id,updated_at,substr(json_extract(payload_json,"$.input"),1,8192) from '+P+'turn_items where rowid>(select max(rowid)-3600 from '+P+'turn_items) and type="command_execution" order by rowid desc limit 180')
            matches=set();strong=set()
            for tid,ts,cmd in rows:
                if not cmd or 'ssh ' not in cmd or host not in cmd:continue
                tm=datetime.datetime.fromisoformat(ts.replace('Z','+00:00')).timestamp()
                if abs(time.time()-j.get('age',0)-tm)>600:continue
                script=re.escape(j['name'])
                if j['cwd'].rstrip('/') not in cmd or not j['name'].endswith('.py'):continue
                if not re.search(r'(?:python(?:3(?:\.\d+)?)?|torchrun|accelerate launch|bash\s+[^ ]+\.sh\s+\d+)\s+(?:(?:-[uB]|--[\w=-]+)\s+)*(?:\S*/)?'+script+r'(?=\s|$)',cmd):continue
                matches.add(tid)
                if j.get('log') and os.path.basename(j['log']) in cmd:strong.add(tid)
            if strong:matches=strong
            return next(iter(matches)) if len(matches)==1 else ''
    except Exception:return ''
def merge_ranks(items,prev,streams,cursors):
    # Keep one primary stream, never concatenate loss points across workers.
    # A PID plus its start tick ties an observation to the previous sample.
    previous={key:(tag,rank) for tag,j in prev.items() if j.get('live') is not False
              for rank,key in j.get('rankKeys',{}).items() if key}
    groups={}
    for key,j in items.items():
        if j.get('manual'):continue
        if key in previous and not j.get('rankBase') and not j.get('log'):
            tag,rank=previous[key]
            j.update(rank=rank,rankBase=prev[tag]['rankBase'])
        if j.get('rankBase'):
            groups.setdefault((j['rankBase'],j['cwd'],j['name']),[]).append(j)
    absorbed=set()
    for group in groups.values():
        by_rank={j['rank']:j for j in group}
        if len(by_rank)!=len(group) or max(j['age'] for j in group)-min(j['age'] for j in group)>120:continue
        tags={previous[j['key']][0] for j in group if j['key'] in previous}
        if len(tags)>1:continue
        prior=prev[next(iter(tags))] if tags else {}
        expected=prior.get('rankKeys',{})
        if not prior and '0' not in by_rank:continue
        if any(expected.get(r) and expected[r]!=j['key'] for r,j in by_rank.items()):continue
        workers=sorted(group,key=lambda j:int(j['rank']))
        leader=workers[0]
        if len(group)==1 and not prior and not leader.get('peerFailure'):continue
        keys={**expected,**{r:j['key'] for r,j in by_rank.items()}}
        if leader.get('peerFailure'):keys.setdefault('1',None)
        tag=keys['0']
        for j in workers:
            items.pop(j['key'])
            absorbed.add(j['key'])
        # Preserve the card and last primary curve while a worker lingers.
        if '0' not in by_rank:
            leader['log']=prior['log']
            if leader['log'] in cursors:streams.setdefault(leader['log'],cursors[leader['log']])
        leader.update(rankKeys=keys,pids=[j['pid'] for j in workers],
                      gpu=sorted({g for j in workers for g in j['gpu']}),
                      age=max(j['age'] for j in workers),
                      tid=next((j['tid'] for j in workers if j.get('tid')),prior.get('tid','')))
        missing=sorted(set(keys)-set(by_rank),key=int)
        issues=['rank '+r+' 未检测到进程' for r in missing]
        if leader.get('peerFailure'):issues.append(leader['peerFailure'])
        for r,j in by_rank.items():
            if r!='0' and streams.get(j['log'],{}).get('alert'):issues.append('rank '+r+' 日志异常')
        if issues:
            leader['rankNotice']='DDP 异常 · '+' · '.join(issues)
            if missing:leader['live']=None
        items[tag]=leader
    return absorbed

def tick(old,regs,fetcher=fetch):
    cursors=old.get('streams',{})
    req={'pids':[r['pid'] for r in regs.values() if r['pid']],'logs':[r['log'] for r in regs.values() if r['log']],'cursor':{k:v['cursor'] for k,v in cursors.items() if 'cursor' in v and v.get('format')==3}}
    if fetcher is fetch:
        try:req['offsets']=curve_store.offsets(archive)
        except Exception:pass
    x=fetcher(req);now=time.time();x['stamp']=now
    a,b=x['ticks'];c,d=old.get('ticks',[a,b])
    if a>c and b>=d:x['cpu']=round(max(0,100*(1-(b-d)/(a-c))),1)
    elif a==c:x['cpu']=old.get('cpu')
    x['streams']={}
    blocks=x.pop('backfill',{})
    for p,l in x.pop('logs').items():
        if 'offsets' in req and not l.get('missing'):
            b=blocks.get(p,l)
            if b.get('delta') or b.get('start')==0:
                try:curve_store.append(archive,p,b)
                except Exception as err:print('curve archive',type(err).__name__,file=sys.stderr,flush=True)
        s=cursors.get(p,{}) if p in req['cursor'] else {}
        try:update(s,p,l,now)
        except Exception:s['alert']='日志格式异常'
        x['streams'][p]=s
    jobs=x.pop('jobs');prev=old.get('items',{});items=x['items']={}
    for tag,r in regs.items():
        pid=r['pid'];last=prev.get(tag,{})
        j=jobs.get(pid,{})
        if last.get('key') and j.get('key')!=last['key']:j={}
        if j:jobs.pop(pid)
        item={**j,**r,'manual':True,'live':bool(j) if pid else None,'key':j.get('key') or last.get('key'),'name':r['name'] or j.get('name') or os.path.basename(r['log']) or 'PID '+pid,'log':r['log'] or j.get('log') or last.get('log','')}
        items[tag]=item
    for j in jobs.values():
        tag=j['key'];last=prev.get(tag,{})
        retry=not last.get('tid') and now-last.get('checked',0)>90 and j.get('age',0)<3600
        j.update(live=True,tid=match(j) if retry else last.get('tid',''),checked=now if retry else last.get('checked',0))
        items[tag]=j
    absorbed=merge_ranks(items,prev,x['streams'],cursors)
    # An already visible worker joining its launcher is not an ended run.
    absorbed.update(x.pop('collapsedKeys',[]))
    for tag,last in prev.items():
        if tag in absorbed:continue
        if last.get('manual') or tag in items or any(it.get('key')==tag for it in items.values()):continue
        last.setdefault('ended',now)
        if last.get('log') and last['log'] in x['streams']:
            last['reused']=True
        if now-last['ended']<3600 and len(items)<80:
            last['live']=False;items[tag]=last
            p=last.get('log')
            if p and p in cursors:x['streams'].setdefault(p,cursors[p])
    for tag,j in items.items():
        s=x['streams'].get(j.get('log'),{})
        marker=[s.get('progress'),s.get('values',{}).get('step'),s.get('values',{}).get('global_step')]
        prevj=prev.get(tag,{})
        j['progress_at']=prevj.get('progress_at',now) if marker==prevj.get('marker') else now
        j['marker']=marker
        stuck=j['live'] is True and any(v is not None for v in marker) and now-j['progress_at']>900
        notice=s.get('alert') or ('' if j['live'] is False else '日志暂不可读' if s.get('missing') else '日志 15 分钟未更新' if x.get('t',now)-s.get('modified',now)>900 else '进度 15 分钟未变化' if stuck else '')
        if j.get('rankNotice'):notice=' · '.join(filter(None,[j['rankNotice'],notice]))
        j['notice']=notice
        if notice and prev.get(tag,{}).get('notice')!=notice and os.environ.get('T3_LIVE_ALERTS')=='yes':
            notify_experiment(notice)
    return x
def run():
    while True:
        t=time.monotonic()
        try:
            old=load('snapshot.json',{})
            try:x=tick(old,load('registry.json',{}))
            except Exception as e:
                x=load('snapshot.json',{});x.update(error='采样失败，自动重连中 · '+type(e).__name__,attempt=time.time())
            save('snapshot.json',x)
        except Exception as e:print(type(e).__name__,file=sys.stderr,flush=True)
        time.sleep(max(1,10-time.monotonic()+t))
if __name__=='__main__':
    os.umask(0o077)
    if sys.argv[1:]==['daemon']:run()
    else:
        import argparse
        p=argparse.ArgumentParser(description='只读实验监控 · 登记任务')
        for k in ['name','pid','log','tid']:p.add_argument('--'+k,default='')
        print(rpc(dict(vars(p.parse_args()),op='attach')))
