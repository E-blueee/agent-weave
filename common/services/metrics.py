import struct,base64,re,math,json,csv
def fields(buf):
    def varint():
        nonlocal pos
        n=0
        for i in range(10):
            b=buf[pos];pos+=1;n|=(b&127)<<(i*7)
            if b<128:return n
        raise ValueError
    pos=0
    while pos<len(buf):
        key=varint();k=key>>3;t=key&7
        if t==0:yield k,varint();continue
        n={1:8,5:4}.get(t) if t!=2 else varint()
        if n is None or pos+n>len(buf):raise ValueError
        yield k,buf[pos:pos+n];pos+=n
def records(buf):
    pos=0
    while pos+16<=len(buf):
        n=struct.unpack_from('<Q',buf,pos)[0]
        if n>1048576 or n<9 or buf[pos+12]!=9:pos+=1;continue
        if pos+16+n>len(buf):break
        try:
            e=dict(fields(buf[pos+12:pos+12+n]))
            for k,v in fields(e.get(5,b'')):
                if k!=1:continue
                item=dict(fields(v));name=item[1].decode()
                if 2 in item:val=struct.unpack('<f',item[2])[0]
                elif 8 in item:
                    t=dict(fields(item[8]));raw=t.get(4,t.get(5,t.get(6)))
                    val=struct.unpack({1:'<f',2:'<d'}[t[1]],raw)[0]
                else:continue
                yield {name:val,'step':e.get(2,0)}
        except (TypeError,KeyError,IndexError,ValueError,struct.error):pass
        pos+=16+n
    return pos
number=r'[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?'
kv=re.compile(r'(?i)\b([\w./-]*(?:loss|lr|accuracy|acc|score|auc|ndcg|precision|recall|f1|mAP|iou|learning_rate|epoch|step|iter|total|completed|progress|pdms)[\w./-]*)[\]"\x27 ]*(?:[=:]|\s)\s*('+number+')')
def lines(data,header,path='',archive=False):
    for l in data.splitlines()[0 if archive else -600:]:
        if len(l)>8192:continue
        if l.startswith('{'):
            try:
                obj=json.loads(l)
                if isinstance(obj,dict):
                    for k,v in list(obj.items()):
                        if isinstance(v,dict):obj.update({k+'/'+a:b for a,b in v.items()})
                    yield obj;continue
            except ValueError:pass
        if header and ',' in l:
            try:yield dict(zip(next(csv.reader([header])),next(csv.reader([l]))));continue
            except (csv.Error,StopIteration):pass
        o=dict(kv.findall(l))
        pair=re.search(r'\bstep\s+(\d+)\s+(\d+)\s+loss\s*\[([^]]+)\]',l,re.I)
        if pair:
            a,b=int(pair[1]),int(pair[2])
            if 0<a<=b:
                o.update(step=a,total_steps=b)
                elapsed=re.search(r'\belapsed\s+('+number+')',l)
                if elapsed:o['eta_seconds']=float(elapsed[1])*(b-a)/a
            values=[v.strip() for v in pair[3].split(',')]
            keys=('total','sim','im','current','future','rank') if '/unify_1214/' in path and len(values)==6 else list(range(len(values)))
            for k,v in zip(keys,values[:12]):
                if re.fullmatch(number,v):o['loss/'+str(k)]=float(v)

        for m in re.finditer(r'(?i)\b(?:(epoch|step|iter(?:ation)?)\s*[:=]?\s*\[?)?(\d+)\s*/\s*(\d+)\b',l):
            a,b=map(int,m.groups()[1:])
            if a<=b and b:o.update(done=a,total=b,unit=(m[1] or 'step').lower())
        m=re.search(r'(?i)(?:eta\s*[=:]?\s*|<)(\d{1,3}:\d\d(?::\d\d)?)',l)
        if m:o['eta']=m[1]
        if o:yield o
def update(s,p,l,now,archive=False):
    if l.get('missing'):s['missing']=True;return
    s.pop('missing',None)
    s['format']=3
    if s.get('cursor') and (s['cursor'][0]!=l['cursor'][0] or l['start']<s['cursor'][1]):s.clear()
    s.update(format=3,cursor=l['cursor'],modified=l['modified'])
    buf=base64.b64decode(l['delta'])
    if not buf:return
    if 'tfevents.' in p:
        it=records(buf);rows=[]
        while True:
            try:rows.append(next(it))
            except StopIteration as e:
                s['cursor'][1]=l['start']+e.value;break
    else:
        data=re.sub(r'\x1b\[[0-9;]*[mK]','',buf.decode(errors='replace'))
        data=re.sub(r'(?i)(?:(?<!\S)\S*(?:password|secret|token|api[_-]?key|authorization|cookie)\S*.*|https?://\S+)','[已隐藏]',data)
        s['tail']=(s.get('tail',[])+[a[-280:] for a in data.splitlines()[-14:] if a.strip()])[-14:]
        if re.search('out of memory|OutOfMemoryError|CUDA error|Traceback \\(most recent call last\\)|\\bloss\\s*[:=]?\\s*(?:nan|inf)\\b',data,re.I):s['alert']='日志出现异常，请核查'
        rows=lines(data,l['header'],p,archive)
    for row in rows:
        metrics=s.setdefault('values',{})
        # Preserve the actual x coordinate, only when reported by the same log record.
        axis=None
        for name in (('window_steps',) if 'planned_windows' in row else ())+('optimizer_steps','global_step','step','iter','iteration','window_steps','epoch'):
            try:x=float(row[name])
            except (KeyError,TypeError,ValueError,OverflowError):continue
            if math.isfinite(x) and x>=0:
                axis=('epoch' if name=='epoch' else 'step',x);break
        if axis is None and 'done' in row and row.get('unit') in ('epoch','step','iteration','iter'):
            try:
                x=float(row['done'])
                if math.isfinite(x):axis=('epoch' if row['unit']=='epoch' else 'step',x)
            except (ValueError,TypeError,OverflowError):pass
        if 'window_steps' in row and 'planned_windows' in row:
            row['step'],row['total_steps']=row['window_steps'],row['planned_windows']
        elif 'optimizer_steps' in row:row['step']=row['optimizer_steps']
        if isinstance(row.get('learning_rates'),list):
            for i,lr in enumerate(row['learning_rates'][:3]):row['lr' if not i else 'group'+str(i+1)+'/lr']=lr
        for k,v in row.items():
            k=str(k).lower()[:70]
            if k=='eta' and re.fullmatch(r'\d{1,3}:\d\d(?::\d\d)?',str(v)):s['eta']=v
            if k=='unit' and v in ('epoch','step','iter','iteration'):s['unit']=v
            try:v=float(v)
            except (TypeError,ValueError,OverflowError):continue
            if not math.isfinite(v):continue
            if k=='eta_seconds' and v>=0:s['reported_remaining']=round(v)
            if k in ('epochs','step','epoch','iter','iteration','global_step','total','total_steps','max_steps','total_epochs','max_epochs','done','completed','progress','current','epoch_total','step_total'):
                metrics[k]=v
            elif re.search(r'grad_norm|loss|^val[./_]|lr$|learning_rate|accuracy|acc$|precision|score|auc|ndcg|recall|f1|map$|iou|pdms',k):
                curves=s.setdefault('curves',{})
                if k not in curves and len(curves)>=12:continue
                if k.startswith('__') or k in ('constructor','prototype'):continue
                coords=s.setdefault('coords',{})
                xs=coords.setdefault(k,[])
                unit=s.setdefault('axis',{});u=axis[0] if axis else None
                x=axis[1] if axis else None
                ys=curves.setdefault(k,[])
                if ys and unit.get(k)!=u:xs[:]=[None]*len(ys)
                unit[k]=u
                if x is not None and xs and xs[-1] is not None and x<xs[-1]:
                    # Repeated batches per epoch or a restart: don't invent a continuous step scale.
                    if u=='step' and not archive:ys.clear();xs.clear()
                    else:xs[:]=[None]*len(ys)
                xs.append(x);ys.append(v)
                if not archive:del xs[:-180];del ys[:-180]
        for unit,done,total in [('step',['global_step','step','iter','iteration'],['max_steps','total_steps','step_total']),('epoch',['epoch'],['max_epochs','total_epochs','epoch_total']), (s.get('unit','step'),['done','completed','current','step','epoch'],['total'])]:
            a=next((metrics[k] for k in done if k in metrics),None)
            b=next((metrics[k] for k in total if k in metrics),None)
            if a is not None and b and 0<=a<=b:
                s['progress']=[a,b,unit];break
    if 'progress' in s:
        a,b,u=s['progress'];last=s.get('base')
        if not last or last[0]>a or last[2]!=u:s['base']=[a,now,u]
        elif last[0]<a and now>last[1]:s['remaining']=round((b-a)*(now-last[1])/(a-last[0]))

    if 'reported_remaining' in s:s['remaining']=s['reported_remaining']
