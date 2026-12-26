import { usePersonalSummary } from "./usePersonalSummary";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import Svg, { Line, Polyline } from "react-native-svg";
import { AppText as Text } from "../../components/ui/AppText";
import type { EnvironmentUsageStatus as Host } from "../../state/usage";

type Curve = { x:number[]; y:number[]; count:number; unit:string; metric:string };
type Run = { id:string; title:string; metrics:string[]; sig?:string; short?:boolean; star?:boolean;
  seen?:number; live?:boolean; step?:number; total?:number; unit?:string; eta?:number; curve?:Curve };
type Data = { kind:string; runs?:Run[]; stale?:boolean; at?:number; gpu?:number[][]; curve?:Curve };
function validCurve(c:Curve) {
  return typeof c.metric==="string" && typeof c.unit==="string" && Number.isSafeInteger(c.count)
    && Array.isArray(c.x) && Array.isArray(c.y) && c.x.length>0 && c.x.length<=400
    && c.x.length===c.y.length && c.x.every(Number.isFinite) && c.y.every(Number.isFinite);
}
function decode(raw?:string):Data|null {
  if (!raw || raw.length>262144) return null;
  try {
    const d:Data=JSON.parse(raw);
    if (d.kind==="series") return d.curve && validCurve(d.curve) ? d : null;
    if (d.kind!=="live" && d.kind!=="list") return null;
    if (d.kind==="live" && (!Number.isFinite(d.at) || !Array.isArray(d.gpu)
      || !d.gpu.every(g=>Array.isArray(g) && g.length===4 && g.every(Number.isFinite)))) return null;
    if (!Array.isArray(d.runs) || !d.runs.every(r=>typeof r.id==="string" && typeof r.title==="string"
      && Array.isArray(r.metrics) && r.metrics.every(m=>typeof m==="string")
      && (r.unit===undefined || typeof r.unit==="string") && (!r.curve || validCurve(r.curve)))) return null;
    return d;
  } catch { return null; }
}
function useMonitor(env:Host, body:string, poll:boolean) {
  const { raw, ...status } = usePersonalSummary(env, poll ? 15000 : 0, body);
  const data=useMemo(()=>decode(raw),[raw]);
  return { data, ...status };
}
function Chip({text,on,press}:{text:string;on:boolean;press:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected:on}} onPress={press}
    style={{paddingHorizontal:12,paddingVertical:8,borderRadius:12,backgroundColor:on?"#087f71":"#8797a51c"}}>
    <Text className="text-sm text-foreground" style={on?{color:"white"}:{}}>{text}</Text>
  </Pressable>;
}
const fmt=(v:number)=>String(+v.toPrecision(5));
function Chart({c,zh}:{c:Curve;zh:boolean}) {
  const a=c.x[0]!, b=c.x[c.x.length-1]!, low=Math.min(...c.y), high=Math.max(...c.y);
  const points=c.y.map((v,i)=>[4+312*(c.x[i]!-a)/(b-a||1),high===low?58:110-104*(v-low)/(high-low)].join(",")).join(" ");
  return <View className="gap-1">
    <View className="flex-row items-center gap-2">
      <Text className="flex-1 text-sm text-foreground-muted" numberOfLines={1}>{c.metric}</Text>
      <Text className="text-lg font-t3-semibold text-foreground">{fmt(c.y[c.y.length-1]!)}</Text>
    </View>
    <View className="flex-row items-center gap-2">
      <View style={{height:120,justifyContent:"space-between"}}>
        <Text className="text-xs text-foreground-muted">{fmt(high)}</Text>
        <Text className="text-xs text-foreground-muted">{fmt(low)}</Text>
      </View>
      <View style={{flex:1}}>
        <Svg width="100%" height={120} viewBox="0 0 320 116" preserveAspectRatio="none">
          {[6,58,110].map(y=><Line key={y} x1="4" x2="316" y1={y} y2={y} stroke="#8797a54a" strokeDasharray="4 4"/>)}
          <Polyline points={points} fill="none" stroke="#0d9984" strokeWidth={2} strokeLinejoin="round"/>
        </Svg>
      </View>
    </View>
    <Text className="text-xs text-foreground-muted">{c.unit} {a} – {b} · {c.count}{zh?" 点":" points"}{c.count>c.y.length?(zh?" · 已抽样":" · sampled"):""}</Text>
  </View>;
}
function Archived({run,env,zh}:{run:Run;env:Host;zh:boolean}) {
  const [metric,setMetric]=useState(run.metrics[0]);
  const {data,busy,refresh}=useMonitor(env,JSON.stringify({op:"series",id:run.id,sig:run.sig,metric}),false);
  return <View className="gap-2">
    <ScrollView horizontal><View className="flex-row gap-2">{run.metrics.map(m=>
      <Chip key={m} text={m} on={m===metric} press={()=>setMetric(m)}/>)}</View></ScrollView>
    {data?.curve?<Chart c={data.curve} zh={zh}/>:<Pressable onPress={refresh}>
      <Text className="text-sm text-primary">{busy?(zh?"正在加载曲线…":"Loading…"):(zh?"曲线不可用，点此重试":"Curve unavailable · Retry")}</Text>
    </Pressable>}
  </View>;
}
function Monitor({env,zh}:{env:Host;zh:boolean}) {
  const [history,setHistory]=useState(false),[open,setOpen]=useState(""),[search,setSearch]=useState("");
  const [all,setAll]=useState(false),[limit,setLimit]=useState(6);
  const [choice,choose]=useState({id:"",metric:""});
  const {data,busy,unsupported,failed,refresh}=useMonitor(env,JSON.stringify(history?{op:"list"}:{op:"live",...choice}),!history);
  const stale=failed || data?.stale || (!!data?.at && Date.now()/1000-data.at>60);
  const rows=(data?.runs??[]).filter(r=>!history||((all||!r.short||r.star)&&r.title.toLowerCase().includes(search.trim().toLowerCase())));
  return <View className="gap-3">
    <View className="flex-row items-center gap-2">
      <Chip text={zh?"实时":"Live"} on={!history} press={()=>setHistory(false)}/>
      <Chip text={zh?"历史曲线":"History"} on={history} press={()=>setHistory(true)}/>
      <View className="flex-1"/>
      <Pressable onPress={refresh} hitSlop={8}><Text className="text-sm text-primary">{busy?"…":zh?"刷新":"Refresh"}</Text></Pressable>
    </View>
    {!data?<Text className="text-sm text-foreground-muted">{unsupported?(zh?"请更新并重新打开电脑端 Agent Weave":"Update and reopen Agent Weave on the computer")
      :busy?(zh?"正在读取…":"Loading…"):(zh?"暂无监控数据，请检查电脑端采集状态":"Check the desktop experiment collector")}</Text>
    :<>
      {history?<View className="flex-row gap-2 items-center">
        <TextInput value={search} onChangeText={v=>{setSearch(v);setLimit(6)}} placeholder={zh?"搜索实验":"Search runs"} placeholderTextColor="#89939c" className="flex-1 text-foreground" style={{paddingVertical:8}}/>
        <Chip text={zh?"含短实验":"Short runs"} on={all} press={()=>setAll(!all)}/>
      </View>:<>
        <Text className="text-xs text-foreground-muted">{stale?(zh?"采集延迟 · 上次数据 ":"Stale · "):(zh?"每 15 秒刷新 · ":"Every 15 s · ")}{new Date(data.at!*1000).toLocaleString()}</Text>
        <View className="flex-row flex-wrap gap-2">{data.gpu?.map(([id,util,used,cap])=>
          <View key={id} style={{minWidth:"45%",flexGrow:1,backgroundColor:"#8797a514",padding:10,borderRadius:12}}>
            <Text className="text-sm font-t3-semibold text-foreground">GPU {id}　{util}%</Text>
            <Text className="text-xs text-foreground-muted">{(used!/1024).toFixed(1)} / {(cap!/1024).toFixed(1)} GiB</Text>
          </View>)}</View>
      </>}
      {!rows.length?<Text className="text-sm text-foreground-muted">{history?(zh?"没有匹配的历史记录":"No matching runs"):(zh?"未检测到个人实验":"No active runs")}</Text>:null}
      {rows.slice(0,history?limit:rows.length).map(r=><View key={r.id} className="gap-2" style={{borderTopWidth:1,borderColor:"#8797a533",paddingTop:12}}>
        <Pressable disabled={!history} onPress={()=>setOpen(open===r.id?"":r.id)}>
          <Text className="font-t3-semibold text-foreground">{history?(open===r.id?"▾  ":"▸  "):""}{r.star?"★ ":""}{r.title}</Text>
          {history && r.seen?<Text className="text-xs text-foreground-muted">{new Date(r.seen*1000).toLocaleString()}</Text>:null}
        </Pressable>
        {history?(open===r.id?<Archived key={r.sig} run={r} env={env} zh={zh}/>:null):<>
          <Text className="text-sm text-foreground-muted">{stale||!r.live?(zh?"状态待确认":"Unconfirmed"):(zh?"运行中":"Running")}
            {r.total && r.total>0?(" · "+r.unit+" "+r.step+" / "+r.total+" ("+(100*r.step!/r.total).toFixed(1)+"%)"):""}
            {!stale && r.live && r.eta?((zh?" · 剩余约 ":" · ETA ")+Math.ceil(r.eta/60)+" min"):""}</Text>
          {r.metrics.length>1?<ScrollView horizontal><View className="flex-row gap-2">{r.metrics.map(m=>
            <Chip key={m} text={m} on={r.curve?.metric===m} press={()=>choose({id:r.id,metric:m})}/>)}</View></ScrollView>:null}
          {r.curve?<Chart c={r.curve} zh={zh}/>:<Text className="text-xs text-foreground-muted">{zh?"等待指标":"Waiting for metrics"}</Text>}
        </>}
      </View>)}
      {history&&rows.length>limit?<Chip text={zh?"查看更多":"Show more"} on={false} press={()=>setLimit(limit+10)}/>:null}
    </>}
  </View>;
}
export function ExperimentPanel({environments,zh}:{environments:readonly Host[];zh:boolean}) {
  const [expanded,toggle]=useState(false),[host,select]=useState("");
  const env=environments.find(e=>e.environmentId===host)??environments.find(e=>e.isConnected&&e.canReadDiagnostics)??environments[0];
  if(!env)return null;
  return <View className="rounded-2xl bg-grouped-card px-4 py-3 gap-3">
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>toggle(!expanded)} className="flex-row items-center">
      <Text className="flex-1 font-t3-semibold text-lg text-foreground">{zh?"实验监控":"Experiments"}</Text>
      <Text className="text-sm text-primary">{expanded?(zh?"收起  ▴":"Collapse  ▴"):(zh?"查看  ▾":"View  ▾")}</Text>
    </Pressable>
    {expanded?<><ScrollView horizontal><View className="flex-row gap-2">{environments.map(e=>
      <Chip key={e.environmentId} text={e.label} on={e===env} press={()=>select(e.environmentId)}/>)}</View></ScrollView>
      {env.isConnected&&env.canReadDiagnostics?<Monitor key={env.environmentId} env={env} zh={zh}/>:
        <Text className="text-sm text-foreground-muted">{!env.isConnected?(zh?"电脑离线":"Offline"):(zh?"需要诊断读取权限":"Diagnostics permission required")}</Text>}
    </>:null}
  </View>;
}
