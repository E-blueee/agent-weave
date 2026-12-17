;if(window.t3Research){const style=document.createElement('style');style.textContent=".rx,.rxBtn,.rxSide{--ink:var(--foreground,#232b37);--dim:var(--muted-foreground,#727983);--bg:var(--popover,#fff);--line:color-mix(in srgb,currentColor 13%,transparent);--tint:color-mix(in srgb,currentColor 5%,transparent);--sea:#087f70;box-sizing:border-box;color:var(--ink);font:13px/1.55 system-ui,sans-serif}\n.dark :is(.rx,.rxBtn,.rxSide){--sea:#63d6bd}\n.rx{position:fixed;inset:40px 6px 8px auto;z-index:85;width:min(435px,96vw);background:var(--bg);box-shadow:0 8px 36px #18152820;border:1px solid var(--line);border-radius:16px;display:flex;flex-direction:column;overflow:hidden}\n.rx.wide{width:min(715px,95vw)}\n.rx.detached{inset:0;width:auto;border:0;border-radius:0}\n@media(prefers-color-scheme:dark){.rx.detached{--ink:#e3e8ee;--dim:#a3acb7;--bg:#1b1f25;--sea:#57c9b3;color-scheme:dark}}\n.rx *{box-sizing:border-box}.rx :is(header,.bar),.rxBtn,.rxSide{display:flex;gap:7px;align-items:center}.rx header{font-size:15px;font-weight:600;padding:11px 14px;border-bottom:1px solid var(--line);flex:none;-webkit-app-region:no-drag}\n.rx .bar{flex-wrap:wrap;margin:6px 0}.rx .flex{flex:1;min-width:0}.rx main{padding:12px 15px 22px;overflow:auto;min-height:0;overscroll-behavior:contain;scrollbar-width:thin;flex:1}\n.rx button,.rxBtn,.rxSide{border:0;background:none;color:inherit;padding:5px 9px;border-radius:8px;cursor:pointer;font-weight:500}\n.rx button{font-size:12px;line-height:1.6}.rx :is(button,summary):hover,.rxBtn:hover,.rxSide:hover{background:var(--tint)}.rx button:disabled{opacity:.43;cursor:default}.rx button.primary{background:var(--sea);color:var(--bg)}.rx .warn,.rxBtn.warn{color:#ca6929}.rx .ok,.rx .selected,.rxBtn.active{color:var(--sea)}\n.rx .card,.rx details{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:9px 0;overflow-wrap:anywhere}.rx summary{cursor:pointer;font-weight:550}.rx small,.rx .hint{font-size:12px;color:var(--dim);font-weight:400}\n.rx input:not([type=checkbox]),.rx textarea,.rx select{border:1px solid var(--line);color:inherit;background:var(--bg);border-radius:8px;padding:7px 9px;min-width:0;max-width:100%;font:inherit}.rx textarea,.rx input:not([type=checkbox]){width:100%;margin:4px 0}.rx select{max-width:100%}.rx input:focus,.rx textarea:focus{outline:1px solid var(--sea)}\n.rx .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(156px,1fr));gap:8px;margin:10px 0}.rx .grid .card{margin:0;min-width:0}.rx .track{height:5px;background:var(--tint);border-radius:5px;margin:7px 0;overflow:hidden}.rx .track div{height:100%;background:var(--sea);border-radius:5px}\n.rx .metric{font-size:19px;font-weight:600;letter-spacing:-.4px;font-variant-numeric:tabular-nums}.rx .row{display:flex;border-radius:8px;align-items:center}.rx .row>button:first-child{flex:1;min-width:0;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}\n.rx .selected{background:color-mix(in srgb,var(--sea) 10%,transparent)}.rx pre{white-space:pre-wrap;font:12px/1.6 ui-monospace,monospace;max-height:48vh;overflow:auto;overflow-wrap:anywhere;margin:6px 0}.rx label{display:flex;align-items:center;gap:6px;padding:4px 0}.rx input[type=checkbox]{accent-color:var(--sea)}\n.rxSide{width:100%;padding:7px 12px;gap:10px;text-align:left}.rxBtn{font-size:12px;flex:none;color:var(--dim);height:27px;gap:4px;padding:0 5px;white-space:nowrap}\n.rx.float{inset:auto;width:auto;max-width:min(420px,90vw);padding:5px;border-radius:9px;z-index:160}.rx.float button{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rx .sticky{position:sticky;top:-12px;background:var(--bg);padding:5px 0;z-index:1}\n@container (max-width:650px){.rxBtn .rxTitle{display:none}}\n[data-rx-target]{outline:2px solid #139887!important;outline-offset:3px}[data-rx-flash]{box-shadow:inset 3px 0 #18ac90;background:#18ac9011}\n\n.rxHidden,[data-rx-head]:not(.rxMore) .rxBtn:not(.rx-toc),[data-rx-head].rxMore .rxTitle{display:none!important}\n[data-rx-head]{flex-shrink:0;-webkit-app-region:no-drag}\n[data-rx-head] .rxBtn{padding:0 5px}\n.rx button:focus-visible,.rxBtn:focus-visible,.rxSide:focus-visible{outline:2px solid var(--sea);outline-offset:1px}\n.rx .row small,.rx .row .hint{font-size:11px;white-space:nowrap;padding-right:6px}\n.rx button.primary:disabled{opacity:.52}\n.rx select{white-space:nowrap;text-overflow:ellipsis}\n\n.rx .rxDash{font-variant-numeric:tabular-nums;container-type:inline-size}\n.rx .rxGpus{display:grid;grid-template-columns:repeat(auto-fit,minmax(70px,1fr));gap:14px;padding:8px 12px;background:var(--tint);border-radius:12px}\n.rx .rxGpus strong{font-size:16px}.rx .rxGpus .track{height:3px;margin:4px 0}\n.rx .rxDash details{padding:8px 10px;font-size:12px;color:var(--dim)}\n.rx .rxDash details[open]{color:var(--ink)}\n.rx .rxDash details>summary{list-style:revert;display:list-item;list-style-position:inside}\n.rx .rxLine{display:flex;gap:6px;align-items:center;min-width:0}\n.rx .rxExp>.rxLine{font-size:15px;margin-bottom:4px}\n.rx .rxBadge{color:var(--sea);background:color-mix(in srgb,var(--sea) 10%,transparent);padding:3px 9px;border-radius:20px;white-space:nowrap;font-size:12px}\n.rx .rxTrend{margin:12px 0 8px;border-top:1px solid var(--line);padding-top:12px}\n.rx .rxTrend .rxMetric{font-weight:600;max-width:60%;padding:5px 8px;min-width:60px}\n.rx .rxSwitch{display:flex;background:var(--tint);border-radius:9px;gap:2px;padding:2px;white-space:nowrap}\n.rx .rxSwitch button{padding:4px 9px}\n.rx .rxSwitch button[aria-pressed=true]{background:var(--bg);color:var(--sea);box-shadow:0 1px 4px #0002;font-weight:600}\n.rx .rxStats{display:grid;grid-template-columns:repeat(3,1fr);margin:13px 0 8px;gap:5px}\n.rx .rxStats>div+div{border-left:1px solid var(--line);padding-left:12px}\n.rx .rxStats strong{font-size:clamp(13px,4cqw,18px);font-weight:600;letter-spacing:-.02em}\n.rx .rxStats>div:first-child strong{color:var(--sea)}\n.rx .rxPane{position:relative;outline-offset:3px;outline-color:var(--sea)}\n.rx .rxPane svg{width:100%;display:block;color:var(--sea);cursor:crosshair;overflow:visible}\n.rx .rxPane text{fill:var(--dim);font:11px system-ui,sans-serif;font-variant-numeric:tabular-nums}\n.rx .rxGridline{stroke:var(--line);stroke-dasharray:3 3}\n.rx .rxTip{position:absolute;pointer-events:none;background:var(--bg);border:1px solid var(--line);border-radius:9px;box-shadow:0 3px 14px #0002;padding:5px 9px;line-height:1.45;white-space:nowrap}\n.rx .rxTip[hidden]{display:none}\n.rx .rxLegend .hint{font-size:11px}\n.rx .rxHistory details,.rx .rxHistory .rxExp{border:0;border-top:1px solid var(--line);border-radius:0;margin:6px 0 0;padding:8px 0 0}\n@container(max-width:320px){.rx .rxStats>div+div{padding-left:5px}.rx .rxSwitch button{padding:4px 6px}.rx .rxTrend>.rxLine{flex-wrap:wrap}}\n@container(max-width:365px){.rx .rxGpus{gap:8px;padding:8px;grid-template-columns:repeat(auto-fit,minmax(58px,1fr))}.rx .rxExp>.hint:first-of-type{font-size:11px}}\n.rx .rxDash .rxMeta{display:flex;gap:2px 10px;flex-wrap:wrap}\n.rx .rxDash .rxMeta span{white-space:nowrap}\n\n.rx .rxTrend>.rxLine{gap:6px;flex-wrap:wrap}\n.rx .rxTrend .rxMetric{width:clamp(90px,35cqw,190px);max-width:100%;font-size:13px}\n.rx .rxTrend .rxSwitch{gap:2px;border-radius:9px}\n.rx .rxTrend .rxSwitch button{font-variant-numeric:tabular-nums;min-width:42px;padding:4px 8px}\n.rx .rxTrend .rxSwitch button[aria-pressed=true],.rx button.rxSmooth[aria-pressed=true]{color:var(--sea);font-weight:600;box-shadow:0 1px 3px #0001}\n.rx .rxTrend button.rxSmooth{border:1px solid var(--line);padding:4px 10px;white-space:nowrap}\n.rx .rxTrend button.rxSmooth[aria-pressed=true]{background:color-mix(in srgb,var(--sea) 10%,transparent);border-color:color-mix(in srgb,var(--sea) 42%,transparent)}\n.rx .rxLegend{flex-wrap:wrap}\n@container(max-width:385px){.rx .rxTrend>.rxLine{gap:4px}.rx .rxTrend .rxSwitch button{padding:4px 6px;min-width:35px}.rx .rxTrend .rxMetric{width:calc(100% - 211px);min-width:85px}.rx .rxTrend button.rxSmooth{padding:4px 7px}}\n.rx .rxPane{touch-action:pan-y;user-select:none;-webkit-user-select:none}\n.rx .rxPane.rxDragging svg{cursor:ew-resize}\n.rx .rxBrushBand{fill:var(--sea);fill-opacity:.16;stroke:var(--sea);stroke-width:1.2;stroke-dasharray:4 2;pointer-events:none}\n.rx .rxBrushBar{display:flex;align-items:center;min-height:28px;gap:5px;font-size:12px;color:var(--dim);font-variant-numeric:tabular-nums}\n.rx .rxZoomHint{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}\n.rx .rxBrushBar button{flex:none;padding:2px 7px;font-size:12px}\n.rx .rxBrushBar button.rxZoomReset{color:var(--sea);background:color-mix(in srgb,var(--sea) 9%,transparent)}\n.rx .rxBrushBar button.rxZoomReset:hover{background:color-mix(in srgb,var(--sea) 18%,transparent)}\n.rx .rxGraph:has(.rxDragging) .rxZoomHint,.rx .rxBrushBar:has(button) .rxZoomHint{color:var(--sea);font-weight:550}\n.rx .rxGraph:has(.rxDragging) .hint{white-space:nowrap}\n\n.rx .rxManage,.rx .rxJoint[aria-pressed=true]{background:color-mix(in srgb,var(--sea) 10%,transparent);color:var(--sea);font-weight:600}\n.rx .rxManage:hover,.rx .rxJoint:hover{background:color-mix(in srgb,var(--sea) 16%,transparent)}\n.rx .rxOrder{padding:4px 10px 7px}\n.rx .rxOrder .bar{margin:0 0 4px}\n.rx .rxOrderRow{display:flex;align-items:center;gap:3px;cursor:grab;padding:3px 0;border-top:1px solid var(--line);user-select:none}\n.rx .rxOrderRow:hover{background:var(--tint)}\n.rx .rxGrip{font-size:17px;color:var(--dim);padding:0 4px}\n.rx .rxOrderRow label{min-width:0;flex:1;cursor:pointer}\n.rx .rxOrderRow input{width:15px;height:15px;margin:0 2px 0 0;flex:none}\n.rx .rxName{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}\n.rx .rxOrderRow button{padding:2px 6px;flex:none}\n.rx .rxOrderRow button:nth-last-child(-n+2){font-size:15px}\n.rx .rxOrderRow.moving{opacity:.48}\n.rx .rxOrderRow.before{box-shadow:inset 0 2px var(--sea)}\n.rx .rxOrderRow.after{box-shadow:inset 0 -2px var(--sea)}\n.rx .rxSaving :is(.rxOrder,.rxClear,.rxManage){pointer-events:none;opacity:.7}\n.rx .rxComparison>.bar{margin:0}\n.rx .rxComparison .rxTrend{margin:5px 0 0;padding-top:9px}\n.rx .rxRunList{margin:10px 0 6px;font-size:12px}\n.rx .rxComparison i{width:9px;height:9px;flex:none;border-radius:50%}\n.rx .rxComparison .rxLine strong,.rx .rxWeight span{flex:none;font-size:12px}\n.rx .rxComparison .rxTip{max-width:98%;width:min(300px,98%);font-size:12px}\n.rx .rxComparison .rxMetric{flex:1;min-width:74px}\n.rx .rxComparison .rxJoint{white-space:nowrap;padding:4px 6px}\n.rx label.rxWeight[hidden]{display:none}\n.rx label.rxWeight{gap:10px;padding-top:8px;color:var(--dim)}\n.rx label.rxWeight input[type=range]{flex:1;accent-color:var(--sea);padding:0;margin:0;height:17px;cursor:pointer}\n.rx .rxLegend button.rxCopy{font-size:11px;padding:2px 5px;color:var(--sea);background:var(--tint)}\n@container(max-width:430px){.rx .rxComparison .rxTrend .rxMetric{flex:1 0 100%;width:100%}.rx .rxComparison .rxTrend>.rxLine>.flex{display:none}.rx .rxComparison .rxTrend>.rxLine{justify-content:space-between}}\n";document.head.append(style)}
;(()=>{
const api=window.t3Research,det=!!document.getElementById('rxDetached')
if(!api||window.rxApp)return
const el=(tag,cls='',txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
const add=(p,...kids)=>{p.append(...kids.filter(x=>x!=null));return p}
const box=(cls,...kids)=>add(el('div',cls),...kids),bar=(...kids)=>box('bar',...kids),hint=t=>el('div','hint',t),strong=t=>el('strong','',t),sp=()=>box('flex'),error=t=>el('div','warn',t)
const btn=(t,fn,cls='')=>{const b=el('button',cls,t);b.type='button';b.onclick=async e=>{e.preventDefault();try{await fn(e)}catch(ex){toast(ex.message)}};return b}
const field=(p,type='text')=>{const n=el('input');n.type=type;n.placeholder=p;return n}
const meter=p=>{let n=box('');n.style.width=Math.max(0,Math.min(100,p))+'%';return box('track',n)}
const words=n=>Number.isFinite(n)?n.toLocaleString():'—'
const time=n=>Number.isFinite(n)?Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m '+Math.floor(n%60)+'s':'—'
const percent=x=>x?.usedPercentage!=null?Math.round(x.usedPercentage)+'%':'—'
let active=null,panel=null,cycle=0,timer,quote,toastNode,refBag=new Map(),pin=null
function toast(t){
 toastNode?.remove();const n=toastNode=el('div','rx float',t);Object.assign(n.style,{bottom:'100px',left:'40%',padding:'10px 14px'});document.body.append(n);setTimeout(()=>n.remove(),3700)
}
function close(){
 cycle++;clearInterval(timer);panel?.rxDispose?.();panel?.remove();panel=null
 if(pin){pin.el.style.marginRight=pin.before;pin=null}
}
async function call(op,a={},thread=active){
 const r=await api.call({env:thread?.env,tid:thread?.tid,op,...a})
 if(r?.error&&op!=='monitor')throw Error(r.error)
 return r
}
const goto=id=>{if(active?.open){active.open(id);close()}else toast('请先打开本地对话')}
function draw(title,wide=false){
 close();const head=el('header'),body=el('main'),actions=bar()
 add(head,strong(title),sp(),actions,det?null:btn('✕',close))
 panel=add(box('rx'+(wide?' wide':'')+(det?' detached':'')),head,body);document.body.append(panel)
 if(!det&&innerWidth>(wide?1560:1150)){
  const root=document.getElementById('root')
  if(root&&root.children.length){pin={el:root,before:root.style.marginRight};root.style.marginRight=(wide?726:446)+'px'}
 }
 return {head,body,actions,id:cycle}
}
function details(title,...nodes){return add(el('details'),el('summary','',title),...nodes)}
// T3 research monitor v3
const formatNum=(n,d=5)=>{
 if(!Number.isFinite(n))return '—'
 if(!n)return '0'
 if(Math.abs(n)<.001||Math.abs(n)>=1e6)return n.toExponential(Math.max(1,d-3)).replace(/\.?0+e/,'e')
 return String(+n.toPrecision(d))
}
const names={'loss/total':'总损失','loss/loss':'总损失','loss':'Loss','loss/rank':'排序损失','grad_norm':'梯度范数','rank0_local_loss':'Rank 0 局部损失','lr':'学习率','learning_rate':'学习率'}
const label=k=>names[k]||k
const clock=sec=>new Date(sec*1000).toLocaleTimeString('zh-CN',{hour12:false})
const fmtDuration=n=>!Number.isFinite(n)?'—':n>=3600?Math.floor(n/3600)+' 小时 '+Math.floor(n/60)%60+' 分钟':n>=60?Math.floor(n/60)+' 分 '+Math.floor(n%60)+' 秒':Math.max(0,Math.floor(n))+' 秒'
const mkSvg=(type,props={},value)=>{
 const n=document.createElementNS('http://www.w3.org/2000/svg',type)
 for(const [k,v] of Object.entries(props))n.setAttribute(k,v)
 if(value!=null)n.textContent=value
 return n
}
function trend(t,pref,id,runs,readSeries){
 const chart=box('rxTrend'),title=box('rxLine'),select=el('select','rxMetric'),controls=box('rxSwitch'),graph=box('rxGraph'),stats=box('rxStats')
 const keys=Object.keys(t.curves).filter(k=>Array.isArray(t.curves[k])&&t.curves[k].some(Number.isFinite))
 if(!keys.length)return hint('等待有效指标')
 const metrics=['loss/total','loss/loss','loss','train/loss','train_loss',...keys]
 if(!keys.includes(pref.key))pref.key=metrics.find(k=>keys.includes(k))
 for(const k of [...new Set(metrics)].filter(k=>keys.includes(k)))select.add(new Option(label(k),k))
 select.setAttribute('aria-label','选择曲线指标');select.value=pref.key
 const smooth=btn('平滑',()=>{pref.smooth=!pref.smooth;paint()},'rxSmooth')
 smooth.title='叠加指数移动平均线，保留原始曲线'
 const amount=field('','range'),number=el('span')
 amount.min=5;amount.max=95;amount.step=5;amount.value=pref.weight??75
 amount.setAttribute('aria-label','平滑程度')
 const adjust=add(el('label','rxWeight'),hint('平滑程度'),amount,number)
 let frame=0
 amount.oninput=()=>{pref.weight=+amount.value;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(chart.isConnected)paint()})}
 amount.onchange=()=>amount.blur()
 const joint=btn('共同区间',()=>{pref.joint=!pref.joint;delete pref.zoom;delete pref.cursor;paint()},'rxJoint')
 joint.title='只显示各实验横轴范围的交集'
 const colors=['#099b89','#5285ee','#d78320','#b262ce']
 const legend=runs?box('rxRunList'):null
 const values=runs?.map(({name},i)=>{
  const swatch=el('i'),txt=el('span','rxName',name),v=strong('—')
  swatch.style.background=colors[i];txt.title=name;legend.append(box('rxLine',swatch,txt,sp(),v));return v
 })
 const cacheKey=()=>runs?JSON.stringify(runs.map(r=>r.t.cursor?.[1])):t.cursor?.[1]
 function combine(series){
  const byX=new Map()
  for(const [i,r] of series.entries()){
   if(!['step','epoch'].includes(r.unit)||r.unit!==series[0].unit||!r.y.length||r.x.length!==r.y.length)return null
   for(let j=0;j<r.x.length;j++){
    const x=r.x[j],y=r.y[j]
    if(!Number.isFinite(x)||!Number.isFinite(y)||(j&&x<=r.x[j-1]))return null
    if(!byX.has(x))byX.set(x,{x,y,ys:[],avgs:[]})
    byX.get(x).ys[i]=y
   }
  }
  const min=pref.joint?Math.max(...series.map(r=>r.x[0])):-Infinity
  const max=pref.joint?Math.min(...series.map(r=>r.x.at(-1))):Infinity
  return [...byX.values()].filter(p=>p.x>=min&&p.x<=max).sort((a,b)=>a.x-b.x)
 }
 function ema(samples){
  const weight=+amount.value/100,prev=[]
  for(const p of samples){
   if(runs)p.ys.forEach((y,i)=>{p.avgs[i]=prev[i]=y*(1-weight)+(prev[i]??y)*weight})
   else p.avg=prev[0]=p.y*(1-weight)+(prev[0]??p.y)*weight
  }
 }

 const periods=[[0,'完整'],[180,'近 180'],[30,'近 30']]
 const tabs=periods.map(([size,title])=>{
  const b=btn(title,()=>{delete pref.zoom;delete pref.cursor;pref.size=size;paint();loadFull()})
  b.title=size?'显示最近 '+size+' 个数据点':'从本次日志的第一条记录开始查看'
  return b
 })
 pref.size??=0
 controls.setAttribute('aria-label','曲线时间范围')
 add(controls,...tabs);add(title,select,sp(),controls,smooth)
 if(runs)title.append(joint)
 add(chart,title,adjust,legend,runs?null:stats,graph)
 let paintWidth=0,loading='',note=''
 async function loadFull(){
  const k=pref.key
  if(!chart.isConnected||pref.zoom||pref.size||loading===k||pref.data?.key===k&&pref.data?.cursor===cacheKey())return
  loading=k
  const ticket=(pref.ticket||0)+1;pref.ticket=ticket
  try{
   const query=seriesId=>readSeries(seriesId,k)
   const series=runs?await Promise.all(runs.map(r=>query(r.key))):null
   const r=runs?series.find(v=>!v?.y?.length)||{...series[0],series,stride:Math.max(...series.map(v=>v.stride||1))}:await query(id)
   if(!chart.isConnected||ticket!==pref.ticket||k!==pref.key)return
   if(r?.y?.length&&r.x.length===r.y.length){
    pref.data={...r,key:k,cursor:cacheKey()};note=''
   }else note=Number.isFinite(r?.pending)?'正在补齐历史 '+r.pending+'% · 暂显示近期数据':'完整记录暂不可用 · 暂显示近期数据'
  }catch{note='历史读取失败 · 暂显示近期数据'}
  finally{if(loading===k)loading=''}
  if(chart.isConnected&&ticket===pref.ticket&&k===pref.key&&!pref.size&&!pref.zoom&&!graph.querySelector(".rxDragging")){paint();restoreCursor()}
 }
 function paint(){
  const k=pref.key,full=!pref.size&&pref.data?.key===k&&(!note||pref.data.cursor===cacheKey())?pref.data:null
  const all=full?.y||t.curves[k],coords=full?.x||t.coords?.[k]||[]
  if(pref.zoom?.key!==k)delete pref.zoom
  const zoom=pref.zoom
  let pts,axis
  select.title=k
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(!zoom&&periods[i][0]===pref.size)))
  joint.setAttribute('aria-pressed',String(!!pref.joint))
  adjust.hidden=!pref.smooth;number.textContent=(amount.value/100).toFixed(2)
  if(zoom){
   const [start,end]=zoom.stack.at(-1)
   ema(zoom.base);pts=zoom.base.slice(start,end+1)
   axis=zoom.axis
  }else if(runs){
   const series=full?.series||runs.map(({t})=>({x:t.coords?.[k]||[],y:t.curves[k],unit:t.axis?.[k]}))
   pts=combine(series)
   if(!pts?.length){
    values.forEach(v=>v.textContent='—')
    paintWidth=graph.clientWidth
    graph.replaceChildren(hint(!pref.size&&!full?(note||'正在读取完整曲线…'):!pts?'部分记录的横轴不连续，无法按真实步数对比。':'所选实验的记录范围没有交集，请取消「共同区间」。'))
    return
   }
   axis=series[0].unit==='epoch'?'Epoch':'Step'
   ema(pts);if(pref.size)pts=pts.slice(-pref.size)
  }else{
  const samples=all.map((y,i)=>({y,x:coords[i],i})).filter(d=>Number.isFinite(d.y))
  ema(samples)
  pts=samples.slice(pref.size?-pref.size:0)
  const unit=full?.unit||t.axis?.[k],step=!!unit&&pts.every((p,i)=>Number.isFinite(p.x)&&(!i||p.x>pts[i-1].x))
  axis=step&&unit!=='index'?(unit==='epoch'?'Epoch':'Step'):'采样点'
  if(!step)for(const p of pts)p.x=p.i+1
  }
  const smoothOn=pref.smooth&&pts.length>1
  smooth.setAttribute('aria-pressed',String(!!smoothOn));smooth.disabled=pts.length<2
  const first=pts[0],last=pts.at(-1)
  let lo=first.y,hi=first.y
  for(const p of pts){lo=Math.min(lo,p.y);hi=Math.max(hi,p.y)}
  const value=(name,v)=>box('',hint(name),el('strong','',formatNum(v,6)))
  stats.replaceChildren(value(zoom?'区间末值':'最新',last.y),value('区间最低',lo),value('区间最高',hi))
  if(runs||smoothOn){
   const include=y=>{lo=Math.min(lo,y);hi=Math.max(hi,y)}
   for(const p of pts){
    if(runs){p.ys.forEach(include);if(smoothOn)p.avgs.forEach(include)}
    else include(p.avg)
   }
  }
  const width=paintWidth=Math.max(226,Math.round(graph.clientWidth||326)),H=width>510?226:181
  const gap=hi-lo||Math.abs(hi)*.1||1,top=hi+gap*.12,bottom=lo-gap*.12
  const ys=Array.from({length:5},(_,i)=>top-(top-bottom)*i/4)
  const decimals=Math.min(8,Math.max(0,Math.ceil(-Math.log10((top-bottom)/4))+1))
  const ticks=ys.map(v=>Math.abs(v)<1e-14?'0':(Math.abs(v)<.001||Math.abs(v)>99999||decimals>6)?formatNum(v,4):String(+v.toFixed(decimals)))
  const L=Math.min(width*.28,Math.max(32,8+6.65*Math.max(...ticks.map(v=>v.length)))),R=width-10,T=12,B=H-29
  const X=x=>first.x===last.x?(R+L)/2:L+(R-L)*(x-first.x)/(last.x-first.x)
  const Y=y=>T+(B-T)*(top-y)/(top-bottom)
  const svg=mkSvg('svg',{viewBox:'0 0 '+width+' '+H,role:'img','aria-label':label(k)+'，'+axis+' '+first.x+' 到 '+last.x+(runs?'，'+runs.length+' 项对比':'，最新 '+last.y)})
  const fillId='fill-'+crypto.randomUUID()
  const gradient=mkSvg('linearGradient',{id:fillId,x1:0,x2:0,y1:0,y2:1})
  gradient.append(mkSvg('stop',{offset:'0%','stop-color':'currentColor','stop-opacity':'.14'}),mkSvg('stop',{offset:'100%','stop-color':'currentColor','stop-opacity':'.005'}))
  svg.append(gradient)
  ys.forEach((v,i)=>{
   svg.append(mkSvg('line',{x1:L,x2:R,y1:Y(v),y2:Y(v),class:'rxGridline'}),mkSvg('text',{x:L-8,y:Y(v)+3.6,'text-anchor':'end'},ticks[i]))
  })
  const n=Math.min(pts.length,Math.max(2,Math.floor((R-L)/(Math.max(String(last.x).length*7,42)+10))))
  let prev=-100
  for(let i=0;i<n;i++){
   const p=pts[Math.round(i*(pts.length-1)/Math.max(1,n-1))],px=X(p.x)
   if(i&&i<n-1&&(px-prev<42||R-px<44))continue
   svg.append(mkSvg('text',{x:px,y:B+18,'text-anchor':n===1?'middle':!i?'start':i===n-1?'end':'middle'},formatNum(p.x,7)));prev=px
  }
  // Preserve ordered extrema in each horizontal bucket. Cursor and statistics use the source series.
  function compact(pts,field){
   const first=pts[0],last=pts.at(-1)
   if(pts.length<=2*(R-L))return pts
   const data=[first]
   for(let i=1;i<pts.length-1;){
    const bucket=Math.floor(X(pts[i].x)),start=i
    let a=i,b=i
    while(i<pts.length-1&&Math.floor(X(pts[i].x))===bucket){
     if(pts[i][field]<pts[a][field])a=i
     if(pts[i][field]>pts[b][field])b=i
     i++
    }
    if(i===start)i++
    data.push(pts[Math.min(a,b)])
    if(a!==b)data.push(pts[Math.max(a,b)])
   }
   data.push(last);return data
  }
  function path(data,field){
   return compact(data,field).map(p=>X(p.x).toFixed(2)+','+Y(p[field]).toFixed(2)).join(' ')
  }
  if(runs){
   for(let i=0;i<runs.length;i++){
    const data=pts.filter(p=>p.ys[i]!=null).map(p=>({x:p.x,y:p.ys[i],avg:p.avgs[i]}))
    const end=data.at(-1)
    values[i].textContent=end?axis+' '+words(end.x)+' · '+formatNum(end.y,6):'—'
    if(!end)continue
    for(const field of smoothOn?['y','avg']:['y']){
     const faint=smoothOn&&field==='y'
     svg.append(mkSvg('polyline',{points:path(data,field),stroke:colors[i],fill:'none','stroke-linejoin':'round','stroke-width':faint?1:1.7,opacity:faint ? .16 : .94}))
    }
    svg.append(mkSvg('circle',{cx:X(end.x),cy:Y(smoothOn?end.avg:end.y),r:3,fill:colors[i]}))
   }
  }else{
  const packed={}
  const points=field=>packed[field]??=(compact(pts,field).map(p=>X(p.x).toFixed(2)+','+Y(p[field]).toFixed(2)).join(' '))
  const stroke=(field,w,opacity)=>mkSvg('polyline',{points:points(field),stroke:'currentColor',fill:'none','stroke-linejoin':'round','stroke-linecap':'round','stroke-width':w,opacity})
  if(pts.length>1)svg.append(mkSvg('polygon',{points:L+','+B+' '+points('y')+' '+R+','+B,fill:'url(#'+fillId+')'}),stroke('y',pts.length>width?1.1:smoothOn?1.25:1.85,smoothOn ? .31 : 1))
  if(smoothOn)svg.append(stroke('avg',2.2,1))
  svg.append(mkSvg('circle',{cx:X(last.x),cy:Y(last.y),r:3.5,fill:'currentColor',stroke:'var(--bg)','stroke-width':1.4}))
  }
  const cross=mkSvg('g',{visibility:'hidden'}),tip=box('rxTip')
  tip.hidden=true;svg.append(cross)
  const pane=box('rxPane',svg,tip)
  pane.tabIndex=0;pane.setAttribute('aria-label','使用左右键查看各点数值')
  let ix=pts.length-1
  function cursor(i){
   ix=Math.min(pts.length-1,Math.max(i,0))
   const p=pts[ix],x=X(p.x),y=Y(p.y)
   cross.setAttribute('visibility','visible')
   cross.replaceChildren(mkSvg('line',{x1:x,x2:x,y1:T,y2:B,stroke:'currentColor','stroke-dasharray':'3 3',opacity:.65}),mkSvg('circle',{cx:x,cy:y,r:4,stroke:'currentColor',fill:'var(--bg)','stroke-width':2}))
   tip.hidden=false;tip.replaceChildren(hint(axis+' '+p.x),strong(formatNum(p.y,8)))
   if(runs){
    tip.replaceChildren(hint(axis+' '+words(p.x)))
    runs.forEach(({name},j)=>{
     const dot=el('i'),txt=el('span','rxName',name);dot.style.background=colors[j]
     tip.append(box('rxLine',dot,txt,sp(),strong(formatNum(p.ys[j],6)+(smoothOn&&p.ys[j]!=null?' / '+formatNum(p.avgs[j],6):''))))
    })
    if(smoothOn)tip.append(hint('原始值 / 平滑值'))
    cross.lastChild.remove()
    p.ys.forEach((v,j)=>cross.append(mkSvg('circle',{cx:x,cy:Y(smoothOn?p.avgs[j]:v),r:3.5,fill:colors[j],stroke:'var(--bg)'})))
   }else if(smoothOn)tip.append(hint('平滑 '+formatNum(p.avg,6)))
   tip.style.left=Math.max(0,Math.min(width-tip.offsetWidth,x>width/2?x-tip.offsetWidth-10:x+10))+'px'
   tip.style.top=Math.max(0,Math.min(B-tip.offsetHeight,y-20))+'px'
  }
  const rail=box('rxBrushBar'),info=el('span','rxZoomHint')
  const summary=(a,b)=>axis+' '+words(pts[a].x)+' – '+words(pts[b].x)
  function navigate(all){
   if(!pref.zoom)return
   if(all||pref.zoom.stack.length<=1)delete pref.zoom
   else pref.zoom.stack.pop()
   delete pref.cursor
   paint();loadFull()
  }
  function railIdle(){
   rail.replaceChildren(info)
   if(zoom){
    info.textContent=summary(0,pts.length-1)
    info.title='已固定该区间，可继续拖动框选。Esc 返回上一层。'
    rail.append(sp())
    if(zoom.stack.length>1)rail.append(btn('上一级',()=>navigate(false)))
    rail.append(btn('重置',()=>navigate(true),'rxZoomReset'))
   }else{
    info.textContent=pts.length>1?'拖动框选放大':'等待更多数据点'
    info.title='按住鼠标左键，横向拖动选择区间。纵轴自动适应区间内的数值。'
   }
  }
  railIdle()
  const band=mkSvg('rect',{class:'rxBrushBand',y:T,height:B-T,visibility:'hidden'})
  svg.append(band)
  pane.setAttribute('aria-label','拖动框选区间，左右键查看数据，按 Esc 返回')
  let drag=null
  const px=e=>{
   const rect=svg.getBoundingClientRect()
   return (e.clientX-rect.left)*width/rect.width
  }
  function nearest(x){
   let a=0,b=pts.length-1
   while(a<b){const m=(a+b)>>1;if(X(pts[m].x)<x)a=m+1;else b=m}
   return a>0&&x-X(pts[a-1].x)<X(pts[a].x)-x?a-1:a
  }
  function hide(){delete pref.cursor;cross.setAttribute('visibility','hidden');tip.hidden=true}
  function preview(x){
   const a=nearest(Math.min(x,drag.x)),b=nearest(Math.max(x,drag.x))
   band.setAttribute('visibility','visible')
   band.setAttribute('x',X(pts[a].x));band.setAttribute('width',Math.max(1,X(pts[b].x)-X(pts[a].x)))
   info.textContent=summary(a,b)+' · '+words(b-a+1)+' 个点'
   return [a,b]
  }
  function clearDrag(){
   if(!drag)return
   const pointer=drag.id;drag=null
   if(pane.hasPointerCapture(pointer))pane.releasePointerCapture(pointer)
   pane.classList.remove('rxDragging')
   band.setAttribute('visibility','hidden')
   railIdle()
   requestAnimationFrame(()=>{if(chart.isConnected)chart.rxResize()})
  }
  pane.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||pts.length<2||drag)return
   const x=px(e),r=svg.getBoundingClientRect(),y=(e.clientY-r.top)*H/r.height
   if(x<L-2||x>R+2||y<T-3||y>B+3)return
   e.preventDefault()
   pane.setPointerCapture(e.pointerId)
   pane.focus({preventScroll:true});hide()
   drag={id:e.pointerId,x}
   pane.classList.add('rxDragging')
   rail.replaceChildren(info,sp(),hint('Esc 取消'))
   preview(x)
  }
  pane.onpointermove=e=>{
   const x=px(e)
   if(drag){if(drag.id===e.pointerId)preview(x);return}
   pref.cursor=[e.clientX,e.clientY]
   cursor(nearest(x))
  }
  pane.onpointerup=e=>{
   if(!drag||e.pointerId!==drag.id)return
   const x=px(e),moved=Math.abs(x-drag.x),[a,b]=preview(x)
   clearDrag()
   if(moved<5||a===b||b-a===pts.length-1){cursor(nearest(x));return}
   const z=pref.zoom??={base:pts,stack:[],axis,stride:full?.stride||1,key:k}
   const start=z.stack.at(-1)?.[0]||0
   z.stack.push([start+a,start+b])
   hide();paint()
   graph.querySelector('.rxPane').focus({preventScroll:true})
  }
  pane.onlostpointercapture=pane.onpointercancel=e=>{if(drag?.id===e.pointerId)clearDrag()}
  pane.onkeydown=e=>{
   if(e.key==='Escape'&&(drag||pref.zoom)){
    e.preventDefault();e.stopPropagation()
    if(drag)clearDrag()
    else{navigate(false);graph.querySelector('.rxPane').focus({preventScroll:true})}
    return
   }
   if(!drag&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault();cursor(e.key==='Home'?0:e.key==='End'?pts.length-1:ix+(e.key==='ArrowLeft'?-1:1))
   }
  }
  pane.onfocus=()=>{if(pane.matches(':focus-visible'))cursor(ix)}
  pane.onpointerleave=()=>{if(!drag)hide()}
  pane.onblur=()=>{clearDrag();hide()}
  const count=zoom||runs?pts.length:full?.count||pts.length
  const footer=box('rxLine rxLegend',hint(smoothOn?'浅色原值 · 深色平滑':'原始值'),sp(),hint(axis+' '+words(first.x)+' – '+words(last.x)+' · '+words(count)+' 个点'))
  const status=zoom?(zoom.stride>1?'超长曲线按区间保留峰谷':''):pref.size?'':full?(full.stride>1?'超长曲线按区间保留峰谷':(full.cursor!==cacheKey()?'正在更新…':'')):(note||'正在读取完整曲线…')
  const copy=btn('复制 CSV',async()=>{
   const headers=runs?runs.map((_,i)=>'run_'+(i+1)):['value']
   const rows=[[axis,...headers].join(',')]
   for(const p of pts)rows.push([p.x,...(runs?runs.map((_,i)=>p.ys[i]??''):[p.y])].join(','))
   try{await navigator.clipboard.writeText(rows.join('\n'));toast('已复制 '+words(pts.length)+' 行原始数值'+(runs?'，各列按图例顺序':''))}
   catch{toast('剪贴板不可用，请在前台窗口重试')}
  },'rxCopy')
  copy.title='复制当前范围的原始数值，超长曲线仅含保留点'+(runs?'。run_1 起按图例顺序，无对应记录留空':'')
  footer.append(copy)
  graph.replaceChildren(rail,pane,footer)
  if(status)graph.append(hint(status))
 }
 select.onchange=()=>{delete pref.zoom;delete pref.cursor;pref.key=select.value;select.blur();note='';paint();loadFull()}
 paint()
 function restoreCursor(){
  if(pref.cursor){
   const [clientX,clientY]=pref.cursor,pane=graph.querySelector(".rxPane")
   if(!pane)return
   const r=pane.getBoundingClientRect()
   if(clientX>=r.left&&clientX<=r.right&&clientY>=r.top&&clientY<=r.bottom)pane.onpointermove({clientX,clientY})
   else delete pref.cursor
  }
 }
 chart.rxResize=()=>{
  if(graph.querySelector(".rxDragging"))return
  if(graph.clientWidth&&Math.abs(graph.clientWidth-paintWidth)>1)paint()
  restoreCursor()
  if(graph.clientWidth)loadFull()
 }
 requestAnimationFrame(()=>{if(chart.isConnected)chart.rxResize()})
 return chart
}
function monitor(){
 const {body,actions,id}=draw('实验监控'), area=box(''),opts=box(''),choices=new Map(),opened=new Set()
 panel.dataset.monitor="1"
 if(!det){
  const pid=field('PID（选填）'),log=field('远端日志绝对路径（选填）'),name=field('实验名称'),res=hint('PID 或日志至少填一项。登记后关联当前对话。')
  const form=details('接入已有实验',name,pid,log,hint('在设置的远端实验根目录下'),res,btn('添加监控',async()=>{
   await call('attach',{pid:pid.value,log:log.value,name:name.value});form.open=false;pid.value=log.value=name.value='';toast('已登记，下一次采样更新')
  },'primary'))
  opts.append(form);actions.append(btn('独立窗口 ↗',async()=>{await call('window');close()}))
 }
 body.append(opts,area)
 const ro=new ResizeObserver(()=>area.querySelectorAll('.rxTrend').forEach(n=>n.rxResize?.()))
 ro.observe(area);panel.rxDispose=()=>ro.disconnect()
 function fold(k,title,...nodes){
  const d=details(title,...nodes)
  d.open=opened.has(k)
  d.ontoggle=()=>{if(d.isConnected)d.open?opened.add(k):opened.delete(k)}
  return d
 }
 let editing=false,saving=false,multi={},revision=0
 function layoutControls(root,live,s,nameOf,readSeries){
  const order=s.layout?.order||[],compare=s.layout?.compare||[]
  const rank=new Map(order.map((k,i)=>[k,i]))
  live.sort(([a],[b])=>(rank.get(a)??Infinity)-(rank.get(b)??Infinity))
  const ids=live.map(x=>x[0]),edit=()=>{editing=!editing;render(s)}
  const count=live.filter(([,j])=>j.live).length
  const toggle=btn(editing?'完成':'排序与对比',edit,'rxManage')
  toggle.setAttribute('aria-expanded',String(editing))
  root.append(bar(strong('个人实验'),hint(count+' 项运行中'+(live.length>count?' · '+(live.length-count)+' 项跟踪':'')),sp(),live.length?toggle:null))
  async function update(change){
   if(saving||!root.isConnected)return
   saving=true;revision++;root.classList.add('rxSaving')
   try{
    const r=await call('monitor',{display:3,layoutChange:change})
    if(!r?.layout)throw Error(r?.error||'未能保存排序')
    if(id!==cycle)return
    s.layout=r.layout;last=null;render(s)
   }catch(e){if(id===cycle){toast(e.message);render(s)}}
   finally{saving=false;root.classList.remove('rxSaving')}
  }
  function move(from,to){
   if(to<0||to>=ids.length||from===to)return
   const next=ids.slice()
   next.splice(to,0,...next.splice(from,1))
   return update({order:next})
  }
  const entries=live.map(([key,j])=>({key,name:String(nameOf(j)),t:s.streams?.[j.log]||{},pid:j.pid}))
  for(const item of entries)if(entries.filter(e=>e.name===item.name).length>1)item.name+=' · '+(item.pid||item.key.slice(-6))
  const selected=compare.map(key=>entries.find(e=>e.key===key)).filter(Boolean)
  if(editing&&live.length){
   const reset=btn('恢复默认',()=>update({order:[]}),'rxResetOrder')
   reset.disabled=!order.length
   const list=box('card rxOrder',bar(hint('拖动排序 · 勾选 2–4 项对比'),sp(),reset))
   let source=-1
   function clean(){
    source=-1;list.classList.remove('rxDragging')
    for(const row of list.querySelectorAll('.rxOrderRow'))row.classList.remove('moving','before','after')
   }
   entries.forEach(({key,name,t},i)=>{
    const check=field('','checkbox'),picked=compare.includes(key)
    check.checked=picked;check.setAttribute('aria-label','对比 '+name)
    const usable=Object.keys(t.curves||{}).some(k=>['step','epoch'].includes(t.axis?.[k]))
    check.disabled=!picked&&(!usable||selected.length>=4)
    check.onchange=()=>update({compare:check.checked?[...compare,key]:compare.filter(v=>v!==key)})
    const grip=el('span','rxGrip','⠿'),text=el('span','rxName',name)
    const title=add(el('label'),check,text)
    title.title=name+(!usable?' · 暂无 Step 或 Epoch 指标':check.disabled?' · 最多同时对比 4 项':'')
    const row=box('rxOrderRow',grip,title)
    row.draggable=true
    for(const [caption,action,to] of [['置顶','置顶',0],['↑','上移',i-1],['↓','下移',i+1]]){
     const b=btn(caption,()=>move(i,to));b.disabled=to<0||to>=ids.length||to===i
     b.title=action;b.setAttribute('aria-label',action+' '+name);row.append(b)
    }
    row.ondragstart=e=>{
     source=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-t3-monitor',String(i))
     list.classList.add('rxDragging');row.classList.add('moving')
    }
    row.ondragover=e=>{
     if(source<0)return
     e.preventDefault();e.dataTransfer.dropEffect='move'
     row.classList.toggle('before',source>i);row.classList.toggle('after',source<i)
    }
    row.ondragleave=e=>{if(!row.contains(e.relatedTarget))row.classList.remove('before','after')}
    row.ondrop=e=>{if(source<0)return;e.preventDefault();const from=source;clean();move(from,i)}
    row.ondragend=clean;list.append(row)
   })
   root.append(list)
  }
  if(!selected.length){multi={};return}
  const signature=JSON.stringify(selected.map(r=>[r.key,r.t.cursor?.[0]]))
  if(multi.sig!==signature)multi={sig:signature}
  const card=box('card rxComparison',bar(strong('实验对比'),hint(selected.length+' / 4'),sp(),btn('清空对比',()=>update({compare:[]}),'rxClear')))
  root.append(card)
  if(selected.length<2){card.append(hint('在「排序与对比」再选一项实验。'));return}
  const first=selected[0].t
  const keys=Object.keys(first.curves||{}).filter(k=>['step','epoch'].includes(first.axis?.[k])&&selected.every(({t})=>t.axis?.[k]===first.axis[k]&&t.curves?.[k]?.some(Number.isFinite)))
  if(!keys.length){card.append(hint('没有同名且横轴一致的指标，请更换实验。'));return}
  card.append(trend({...first,curves:Object.fromEntries(keys.map(k=>[k,first.curves[k]]))},multi,null,selected,readSeries))
 }
 function render(s){
  const requests=new Map()
  function readSeries(seriesId,metric){
   const key=JSON.stringify([seriesId,metric])
   if(requests.has(key))return requests.get(key)
   const request=call('monitor',{display:3,seriesId,metric}).finally(()=>requests.delete(key))
   requests.set(key,request)
   return request
  }
  const stale=Date.now()/1000-(s.stamp||0)>32
  const root=box('rxDash')
  root.append(bar(el('span',s.error||stale?'warn':'ok',s.error||(stale?'等待采样 · 缓存数据':'● SSH 在线')),sp(),hint('每 10 秒更新 · '+(s.stamp?clock(s.stamp):'尚未采样'))))
  const grid=box('grid'),strip=box('rxGpus')
  for(const [idx,name,util,mem,total,temp] of s.gpu||[]){
   strip.append(box('',hint('GPU '+idx),strong(util+'%'),meter(+util)))
   grid.append(box('card',strong('GPU '+idx+' · '+name.replace('NVIDIA ','')),bar(el('span','metric',util+'%'),sp(),hint(temp+' °C')),meter(+util),hint((mem/1024).toFixed(1)+' / '+(total/1024).toFixed(1)+' GiB 显存')))
  }
  if(s.stamp&&!s.gpu?.length)root.append(error('GPU 采样不可用'))
  const rows=box('card')
  for(const [k,p] of [['CPU',s.cpu],['内存',s.ram?100*s.ram[0]/s.ram[1]:null],...Object.entries(s.disk||{}).map(([p,[a,b]])=>['磁盘 '+p,100*a/b])]){
   rows.append(bar(hint(k),sp(),strong(p==null?'—':p.toFixed(1)+'%')),meter(p||0))
  }
  root.append(strip,fold('resources','整机资源 · 显存、温度、CPU 和磁盘',grid,rows))
  const list=Object.entries(s.items||{}),live=list.filter(([,j])=>j.live!==false),past=list.filter(([,j])=>j.live===false).sort((a,b)=>(b[1].ended||0)-(a[1].ended||0))
  layoutControls(root,live,s,nameOf,readSeries)
  if(!live.length)root.append(hint('暂无运行中的个人实验。'))
  function nameOf(j){
   if(j.manual||!j.log)return j.name||j.pid||'已登记实验'
   const a=j.log.split('/'),file=a.at(-1)
   return (/^(?:train|run|output|metrics|log|training|stdout)(?:\.|$)|tfevents/i.test(file)?a.at(-2):file)||j.name
  }
  function notice(j){return j.notice&&j.notice!=='PID 已退出或不在个人目录'?j.notice:''}
  function card(key,j){
   const t=j.sharedLog?{}:s.streams?.[j.log]||{},c=box('card rxExp')
   if(j.live!==false)c.append(box('rxLine',strong(nameOf(j)),sp(),el('span','rxBadge',j.live?'运行中':'日志跟踪')))
   c.append(box('hint rxMeta',...[j.gpu?.length?'GPU '+j.gpu.join(' / '):'',j.pid&&'PID '+(j.pids||[j.pid]).join(' / '),j.age!=null?'运行 '+fmtDuration(j.age):''].filter(Boolean).map(text=>el('span','',text))))
   if(notice(j))c.append(error(notice(j)))
   if(j.sharedLog)c.append(hint('此日志已被其他进程使用，旧实验不展示新数据。'))
   if(t.progress&&t.progress[1]>0){const [a,b,u]=t.progress;c.append(bar(strong((u==='step'?'Step':u)+' '+words(a)+' / '+words(b)),sp(),strong((100*a/b).toFixed(2)+'%')),meter(100*a/b))}
   const extra=Object.entries(t.values||{}).filter(([k])=>!t.progress||![t.progress[2],'total_'+t.progress[2]+'s',t.progress[2]+'s','done','total'].includes(k))
   const info=extra.filter(([k])=>k!=='epochs'||!t.values.epoch).map(([k,v])=>k==='epoch'?'Epoch '+v+(t.values.epochs?' / '+t.values.epochs:''):k+' '+v)
   if(j.live!==false&&(t.eta||t.remaining!=null))info.push('预计剩余 '+(t.eta||fmtDuration(t.remaining)))
   if(info.length)c.append(hint(info.join(' · ')))
   if(t.curves&&Object.keys(t.curves).length){
    if(!choices.has(key)||choices.get(key).sig!==t.cursor?.[0])choices.set(key,{sig:t.cursor?.[0]})
    c.append(trend(t,choices.get(key),key,null,readSeries))
   }
   if(j.log)c.append(fold('log'+key,j.sharedLog?'日志路径':j.live===false?'日志快照':'实时日志',hint(j.log),j.sharedLog?null:el('pre','',t.tail?.join('\n')||'暂无日志文字')))
   else c.append(hint('未定位到日志，可按 PID 补充日志路径。'))
   const tools=bar()
   if(j.tid)tools.append(btn('关联对话 ↗',()=>det?call('focus',{tid:j.tid}):goto(j.tid),'ok'))
   if(!det&&!j.manual&&j.live)tools.append(btn(j.log?'关联到当前对话':'补充日志 / 关联',()=>{
    const form=opts.querySelector('details'),fields=form.querySelectorAll('input')
    form.open=true;fields[0].value=j.name;fields[1].value=j.pid;fields[2].value=j.log||''
    fields[2].focus();form.scrollIntoView({block:'nearest'})
   },'ok'))
   if(!det&&j.manual)tools.append(btn('取消登记',async()=>{await call('detach',{id:key});toast('已取消登记，实验进程未改变')}))
   if(tools.childElementCount)c.append(tools)
   return c
  }
  for(const [key,j] of live)root.append(card(key,j))
  if(past.length){
   const count=past.filter(([,j])=>notice(j)).length
   const old=fold('past','最近退出或失去跟踪 · '+past.length+' 项')
   old.className='rxHistory'
   if(count)old.firstChild.append(el('span','warn',' · '+count+' 项有提醒'))
   for(const [key,j] of past){
    const d=fold('past'+key,nameOf(j)+(j.ended?' · '+clock(j.ended):'')+(notice(j)?' · '+notice(j):''));old.append(d)
    const populate=()=>{if(d.open&&old.open&&d.children.length===1)d.append(card(key,j))}
    d.addEventListener('toggle',populate);old.addEventListener('toggle',populate);populate()
   }
   root.append(old)
  }
  root.append(hint('只读采集 · 断线保留最近数据，进程退出不代表训练成功。'))
  for(const key of choices.keys())if(!s.items?.[key])choices.delete(key)
  const top=body.scrollTop
  area.replaceChildren(root)
  area.querySelectorAll('.rxTrend').forEach(n=>n.rxResize?.())
  body.scrollTop=top
 }

 let busy=false,last
 async function refresh(){
  if(busy||saving||cycle!==id)return;busy=true;const epoch=revision
  try{const s=await call('monitor',{display:3});const k=JSON.stringify(s.layout)+String(s.stamp)+s.error+(Date.now()/1000-(s.stamp||0)>32);if(id===cycle&&epoch===revision&&!saving&&last!==k&&!area.querySelector("select:focus, input[type=range]:focus, .rxPane:focus-visible, .rxDragging")&&(!getSelection()?.toString()||!area.contains(getSelection()?.anchorNode))){render(s);last=k}}
  catch(e){if(id===cycle){last=null;area.replaceChildren(error(e.message))}}finally{busy=false}
 }
 refresh();timer=setInterval(refresh,5000)
}
if(det){monitor();return}


let lastTid=null,timeline=new Map(),state=new Map(),contexts=new Map()
function getctx(t){return contexts.get(t.tid)?.current}
function current(t){return state.get(t.tid)||t}
async function toc(t){
 const {body,actions,id}=draw('对话目录'),q=field('搜索你的提问','search'),list=box(''),info=hint('读取本地记录…')
 body.append(box('sticky',q,info),list)
 const {rows:initial}=await call('toc',{},t)
 let rows=initial,searchTimer,generation=0
 if(cycle!==id)return
 let reverse=false,jumpId=0
 async function jump(r){
  const job=++jumpId
  const match=()=>Array.from(document.querySelectorAll('[data-message-id]')).find(n=>n.dataset.messageId===r.id)
  let loaded=false,scrolled=false
  for(let i=0;i<55&&cycle===id&&job===jumpId;i++){
   const row=match()
   if(row){row.scrollIntoView({block:'center'});if(innerWidth<1040)close();row.dataset.rxFlash='';setTimeout(()=>row.removeAttribute('data-rx-flash'),2000);mark(r.id);return}
   const target=timeline.get(t.key)
   if(target&&!scrolled){const res=target(r,!loaded);loaded=loaded||res==='loading';scrolled=res===true}
   await new Promise(r=>setTimeout(r,150))
  }
  if(cycle===id&&job===jumpId)toast('历史尚未载入，稍后再点一次')
 }
 function mark(mid){
  const next=list.querySelector('[data-mid="'+CSS.escape(mid)+'"]')
  if(next&&!next.classList.contains('selected')){
   list.querySelector('.selected')?.classList.remove('selected');next.classList.add('selected')
  }
 }
 function render(){
  list.replaceChildren();let group,date,count=0
  for(const r of reverse?[...rows].reverse():rows){

   const day=new Date(r.date).toLocaleDateString('zh-CN')
   if(day!==date){group=details(day);group.open=true;date=day;list.append(group)}
   const label=btn(r.text,()=>jump(r));label.title=new Date(r.date).toLocaleString()+' · '+r.text
   const fork=r.run&&t.fork?btn('分支',async e=>{
    if(e.target.textContent==='确认？'){e.target.disabled=true;await current(t).fork({sourceThreadId:t.tid,runId:r.run});close()}
    else{e.target.textContent='确认？';setTimeout(()=>e.target.textContent='分支',3200)}
   },'ok'):null
   if(fork)fork.title='从该轮回复后继续，原对话保留'
   const item=box('row',label,r.inherited?hint('继承'):fork);item.dataset.mid=r.id;group.append(item);count++
  }
  info.textContent=count+' 条提问 · 已完成的原生轮次支持分支'
  track()
 }
 function track(){
  let n=Array.from(document.querySelectorAll('[data-message-id]')).find(n=>n.dataset.messageRole==='user'&&n.getBoundingClientRect().bottom>70&&n.getBoundingClientRect().top<innerHeight)
  if(n)mark(n.dataset.messageId)
 }
 q.maxLength=512
 q.oninput=()=>{
  clearTimeout(searchTimer)
  const rev=++generation,query=q.value.trim()
  if(!query){rows=initial;render();return}
  info.textContent='搜索完整提问…'
  searchTimer=setTimeout(async()=>{
   if(id!==cycle)return
   try{
    const data=await call('toc',{query},t)
    if(id!==cycle||generation!==rev)return
    rows=data.rows;render()
   }catch(e){if(id===cycle&&rev===generation)info.textContent=e.message}
  },180)
 }
 q.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing&&rows.length===1&&info.textContent!=='搜索完整提问…')jump(rows[0])}
 actions.append(btn('倒序',e=>{reverse=!reverse;e.target.textContent=reverse?'正序':'倒序';render()}))
 render();list.querySelector('.selected')?.scrollIntoView({block:'center'});q.focus({preventScroll:true});timer=setInterval(track,800)
}
async function stats(t){
 const {body,id}=draw('上下文'),data=await call('stats',{},t)
 if(cycle!==id)return
 const mode=await window.localCtxV1?.call({env:t.env,tid:t.tid,op:'read'})
 const now=box('card'),m=data.memory
 body.append(now,box('card',strong(({native:'原生优先',team:'协作',review:'独立复核'})[mode?.mode]||'当前模式未上报'),hint('本对话 · 已压缩 '+data.compacts+' 次 · 已交接 '+data.handoffs+' 次'),hint(m?(data.current?'本轮':'最近一次有记录')+' · 共享记忆 '+words(m[2])+' 条 · 约 '+words(m[0])+' tokens':'没有可用的记忆用量记录')))
 if(data.changes?.length)body.append(details('最近交接 · '+(data.changes[0][0]||'—')+' → '+(data.changes[0][1]||'—'),...data.changes.map(([a,b,ts])=>hint(new Date(ts).toLocaleString()+' · '+(a||'—')+' → '+(b||'—')))))
 const compact=btn('手动压缩',e=>{
  const s=current(t)
  if(s.busy||!s.compactable)return
  if(e.target.textContent==='确认压缩？'){s.compact();close()}else{e.target.textContent='确认压缩？';setTimeout(()=>e.target.textContent='手动压缩',3500)}
 })
 function update(){
  const s=current(t),c=s.ctx
  now.replaceChildren(bar(strong('当前模型 · '+(s.model||'—')),sp(),el('span','metric',percent(c))),meter(c?.usedPercentage),hint(words(c?.usedTokens)+' / '+words(c?.maxTokens)+' tokens · 剩余 '+words(c?.remainingTokens)))
  if(c?.usedPercentage>=80)now.append(error('上下文即将用满，建议交接或压缩'))
  if(c?.maxTokens==null)now.append(hint('提供方未返回完整窗口数据'))
  compact.disabled=s.busy||!s.compactable;compact.title=s.busy?'运行中不可压缩':!s.compactable?'此模型未提供压缩命令':'调用原生 /compact'
 }
 update();timer=setInterval(update,1100)
 body.append(bar(compact,btn('生成交接摘录',async e=>{
  const v=await call('brief',{},t);e.target.disabled=true
  const txt=el('textarea');txt.rows=12;txt.value=v.text
  body.append(txt,bar(btn('复制',async()=>{await navigator.clipboard.writeText(txt.value);toast('已复制')}),btn('插入草稿',()=>{const ctx=getctx(t);if(!ctx?.canEdit)throw Error('当前输入框不可用');ctx.insert(txt.value);close()},'primary')))
 },'primary')),hint('手动压缩可能消耗额度。交接摘录在本地提取最近 8 条消息，支持修改后复制。'))
}
function models(t){
 const out=[]
 for(const p of t.providers||[]){
  if(!p.enabled||p.installed===false)continue
  for(const m of p.models||[]){
   const obj={instanceId:p.instanceId,model:m.slug}
   out.push({label:p.displayName+' · '+m.name,value:obj})
   if(t.selection?.instanceId===p.instanceId&&t.selection?.model===m.slug&&t.selection.options?.length)out.unshift({label:'当前配置 · '+p.displayName+' · '+m.name,value:{...obj,options:t.selection.options}})
  }
 }
 return out
}
function review(t,batch){
 const {body,id}=draw('独立评审',true),all=models(t),q=el('textarea'),opts=box(''),cost=hint(''),history=field('','checkbox'),out=box(''),refs=field('','checkbox')
 const pick=()=>{const n=el('select');n.className='flex';n.add(new Option('选择提供方和模型',''));all.forEach((m,i)=>n.add(new Option(m.label,String(i))));return n}
 const selected=()=>Array.from(opts.querySelectorAll('select')).filter(n=>n.value!=='').map(n=>all[n.value].value)
 let selectedBatch=batch,loading=false,prev='',sending=false
 const submit=btn('开始独立评审',async()=>{
  if(sending)return;sending=true;submit.disabled=true
  try{
   const text=q.value.trim()+(refs.checked?'\n\n'+snips.join('\n\n'):'')
   const res=await call('review',{models:selected(),text,history:history.checked},t);selectedBatch=res.batch;prev='';await refresh()
  }finally{sending=false;update()}
 },'primary')
 function update(){
  const models=selected(),n=models.length,duplicate=new Set(models.map(m=>JSON.stringify(m))).size!==n
  cost.className=duplicate?'warn':'hint'
  cost.textContent=duplicate?'模型配置重复，请更换':n+' 次评审 · 可选汇总另 1 次'
  submit.disabled=sending||duplicate||n<2||!q.value.trim()
 }
 function more(){
  if(opts.childElementCount>=6)return
  const sel=pick(),row=bar(sel,btn('移除',()=>{row.remove();update()}));sel.onchange=update;opts.append(row)
 }
 q.rows=4;q.placeholder='输入同一个评审问题或材料…'
 q.value=getctx(t)?.text()||''
 const snips=(refBag.get(t.tid)||[]).filter(v=>q.value.includes(v.text)).map(v=>v.text)
 for(const s of snips)q.value=q.value.replace(s,'')
 refs.checked=true;q.oninput=update;more();more();update()
 body.append(strong('评审材料'),q,hint('从当前草稿复制，可独立编辑。文件引用包含路径和已选文字，不上传整份文件。'),bar(add(el('label'),history,'附最近 12 条对话摘录'),snips.length?add(el('label'),refs,'附 '+snips.length+' 个引用'):null),opts,bar(btn('＋ 增加模型',more),sp(),cost,submit),hint('各模型在独立会话中接收相同材料。先查看结果，再自行选择汇总模型。'),out)
 if(!all.length)opts.prepend(error('未找到当前项目可选模型'))
 async function refresh(){
  if(loading||cycle!==id)return;loading=true
  try{
   const data=await call('results',{batch:selectedBatch},t)
   if(id!==cycle||!data.rows.length||prev===JSON.stringify(data))return
   selectedBatch=data.batch;prev=JSON.stringify(data);out.replaceChildren()
   const b=el('select')
   for(const [k,v] of data.batches)b.add(new Option(v,k))
   b.value=selectedBatch;b.onchange=()=>{selectedBatch=b.value;prev='';refresh()}
   out.append(bar(strong('结果对照'),b))
   const grid=box('grid');grid.style.gridTemplateColumns='repeat(auto-fit,minmax(min(260px,100%),1fr))'
   out.append(grid)
   for(const r of data.rows){
    const n=box('card',strong(r.summary?'汇总 · '+r.label:r.label),bar(hint(({completed:'已完成',running:'运行中',pending:'等待中',waiting:'等待确认',failed:'失败',interrupted:'已中断',cancelled:'已取消'})[r.status]||r.status),btn('打开 ↗',()=>goto(r.id),'ok')),el('pre','',r.text))
    if(r.summary)out.append(n);else grid.append(n)
   }
   if(data.rows.length>=2&&data.rows.every(r=>!r.summary&&r.status==='completed'&&r.text)){
    const s=pick()
    out.append(bar(s,btn('汇总 · 1 次',async()=>{
     if(!s.value)throw Error('请选择汇总模型')
     await call('summary',{batch:selectedBatch,models:[all[s.value].value]},t);prev='';refresh()
    },'primary')))
   }
  }catch(e){if(id===cycle)out.replaceChildren(error(e.message))}finally{loading=false}
 }
 refresh();timer=setInterval(refresh,4500)
}


const formSelector='[data-chat-composer-form="true"],[data-chat-composer-main-surface="true"]'
function renderChips(t){
 const ctx=getctx(t),n=Array.from(document.querySelectorAll('[data-rx-tid]')).find(v=>v.dataset.rxTid===t.tid)
 const root=n?.closest('[data-chat-composer-form="true"]')||n?.closest(formSelector)
 if(!root||!ctx)return
 let chip=root.querySelector('[data-rx-chips]')
 const bag=refBag.get(t.tid)||[],filtered=bag.filter(x=>ctx.text().includes(x.text))
 if(filtered.length!==bag.length)refBag.set(t.tid,filtered)
 const sig=filtered.map(v=>v.id).join()
 if(chip?.dataset.rxChips===sig)return
 chip?.remove();if(!filtered.length)return
 chip=box('');chip.dataset.rxChips=sig;chip.style.cssText='display:flex;flex-wrap:wrap;gap:5px;padding:4px 10px;max-height:74px;overflow:auto'
 for(const v of filtered){
  const b=btn('↗ '+v.label+'   ×',()=>{const c=getctx(t);if(c?.canEdit)c.remove(v.text);setTimeout(()=>renderChips(t),100)},'rxBtn active')
  b.title='移除引用 · '+v.label;b.style.background='var(--tint)';chip.append(b)
 }
 root.prepend(chip)
}
function cite(v){
 const t=active,ctx=t&&getctx(t)
 if(!ctx?.canEdit||t.tid!==v.tid)throw Error('对话已切换或输入框暂不可用')
 if(!v.path||v.path.length>4096)return
 const label=v.path.split('/').pop().slice(-32)+(v.loc||'')
 const text='【引用 '+v.path+(v.loc||'')+'】'+(v.text?'\n'+v.text.split('\n').map(x=>'> '+x).join('\n'):'')
 if(ctx.text().includes(text))return
 const bag=refBag.get(t.tid)||[]
 bag.push({label,text,id:crypto.randomUUID()});refBag.set(t.tid,bag)
 ctx.insert(text);setTimeout(()=>renderChips(t),180)
}
function selection(e){
 const panel=e.composedPath().find(n=>n?.dataset?.rxFile)
 if(!panel||!active||panel.closest('.tdr-active')||panel.dataset.rxThread&&panel.dataset.rxThread!==active.tid||panel.querySelector('.tdr-active')||e.target.closest('input,textarea,button'))return
 const sel=e.composedPath()[0]?.getRootNode?.()?.getSelection?.()||getSelection()
 const text=sel.toString().trim()
 if(!text||sel.isCollapsed||!sel.rangeCount||text.length>24000)return
 const r=sel.getRangeAt(0),start=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement,end=r.endContainer.nodeType===1?r.endContainer:r.endContainer.parentElement
 const page=start?.closest('[data-t3-page]')?.dataset.t3Page||e.target.closest('[data-t3-page]')?.dataset.t3Page
 const a=start?.closest('[data-line]')?.dataset.line,b=end?.closest('[data-line]')?.dataset.line
 let loc=page?' · 第 '+page+(/pptx$/i.test(panel.dataset.rxFile)?' 张':' 页'):a?' · L'+a+(b&&a!==b?'–'+b:''):''
 const src=panel.__rxSource
 if(!loc&&typeof src==='string'){
  const ix=src.indexOf(text)
  if(ix>=0&&ix===src.lastIndexOf(text)){const first=src.slice(0,ix).split('\n').length;loc=' · L'+first+(text.includes('\n')?'–'+(first+text.split('\n').length-1):'')}
 }
 return {path:panel.dataset.rxFile,tid:active.tid,loc,text}
}
document.addEventListener('pointerdown',e=>{if(!quote?.contains(e.target))quote?.remove()},true)
document.addEventListener('mouseup',e=>{
 if(e.button!==0)return
 const v=selection(e);if(!v)return
 quote?.remove();quote=box('rx float',btn('引用'+v.loc,()=>{cite(v);quote.remove();getSelection().removeAllRanges()},'primary'))
 Object.assign(quote.style,{left:Math.max(5,Math.min(innerWidth-175,e.clientX-35))+'px',top:Math.max(6,e.clientY-53)+'px'})
 document.body.append(quote)
},true)
let drag=null,dropSite=null
function clear(){drag=null;dropSite?.removeAttribute('data-rx-target');dropSite=null}
window.addEventListener('dragstart',e=>{
 clear();if(!active||e.target.closest?.('.rxOrderRow'))return
 const node=e.composedPath().find(n=>n?.dataset?.itemPath)
 if(node&&!node.dataset.itemPath.endsWith('/'))drag={path:node.dataset.itemPath,tid:active.tid}
 else drag=selection(e)
 if(drag&&e.dataTransfer)e.dataTransfer.effectAllowed='copyMove'
},true)
for(const name of ['dragover','drop'])window.addEventListener(name,e=>{
 if(!drag)return
 const form=e.target.closest(formSelector)
 if(!form||form.querySelector('[data-rx-tid]')?.dataset.rxTid!==drag.tid){dropSite?.removeAttribute('data-rx-target');return}
 e.preventDefault();e.stopImmediatePropagation();e.dataTransfer.dropEffect='copy';dropSite=form;form.dataset.rxTarget=''
 if(name==='drop'){try{cite(drag)}catch(ex){toast(ex.message)}clear()}
},true)
window.addEventListener('dragend',clear,true)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!e.target.closest?.('.rxTrend:has(.rxZoomReset,.rxDragging)')&&!document.querySelector('dialog[open]')){e.stopPropagation();close()}},true)
const side=btn('实验监控',monitor,'rxSide')
side.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M3 12h4l3-5 4 10 3-5h4"/></svg>实验监控'
function mount(){
 const footer=document.querySelector('[data-sidebar="footer"]')
 if(footer&&!side.isConnected)footer.prepend(side)
 if(active&&refBag.get(active.tid)?.length)renderChips(active)
}
api.listen?.(goto)
window.rxApp={
 monitor,toc,stats,review,cite,close,
 bind(t){if(!t.tid)return
  if(lastTid&&lastTid!==t.tid&&panel&&!panel.dataset.monitor)close();lastTid=t.tid
  active=t;state.set(t.tid,t)
  for(const n of document.querySelectorAll('[data-rx-ctx]')){if(n.textContent!==percent(t.ctx))n.textContent=percent(t.ctx);n.parentElement.classList.toggle('warn',t.ctx?.usedPercentage>=80)}
  return ()=>{if(state.get(t.tid)===t)state.delete(t.tid);if(active===t)active=null}
 },
 editor(tid,c){
  contexts.set(tid,c)
  const node=[...document.querySelectorAll('[data-rx-tid]')].find(n=>n.dataset.rxTid===tid)
  const form=node?.closest('[data-chat-composer-form]')
  const head=[...document.querySelectorAll('[data-rx-head]')].find(n=>n.dataset.rxHead===tid)
  const layout=()=>{if(!head||!form)return
   const narrow=form.clientWidth<510
   node.classList.toggle('rxHidden',narrow);head.classList.toggle('rxMore',narrow)
  }
  const ro=new ResizeObserver(layout)
  if(form){ro.observe(form);layout()}
  return ()=>{ro.disconnect();if(contexts.get(tid)===c)contexts.delete(tid)}
 },
 register(key,cb){timeline.set(key,cb);return ()=>{if(timeline.get(key)===cb)timeline.delete(key)}},
 invoke(tid,k){const t=state.get(tid);if(!t){toast('请打开已保存的本地对话');return}Promise.resolve(({toc,stats,review})[k](t)).catch(e=>toast(e.message))}
}
mount();setInterval(mount,1500)
})();
