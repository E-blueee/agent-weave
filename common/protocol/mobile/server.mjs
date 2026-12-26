import * as tpQuotaFS from "node:fs";
import * as tpQuotaPath from "node:path";
// Only verified preview builds published to the fixed desktop directory.
function tpMobilePart(part) {
  const chunk = 196608;
  const dir = process.env.TP_MOBILE_RELEASE;
  if (!dir || !Number.isSafeInteger(part) || part < 0 || part > 1280) return "";
  try {
    if (!tpQuotaFS.lstatSync(dir).isDirectory()) return "";
    const file = tpQuotaPath.join(dir, "manifest.json");
    const info = tpQuotaFS.lstatSync(file);
    if (!info.isFile() || info.size > 1024) return "";
    const {build,size,sha256} = JSON.parse(tpQuotaFS.readFileSync(file,"utf8"));
    if (!Number.isSafeInteger(build) || build<1 || build>2100000000 ||
        !Number.isSafeInteger(size) || size<1 || size>240*1024*1024 ||
        typeof sha256!=="string" || !/^[a-f0-9]{64}$/.test(sha256)) return "";
    const archive = tpQuotaPath.join(dir,"release-"+sha256+".zip");
    const st = tpQuotaFS.lstatSync(archive);
    if (!st.isFile() || st.size!==size) return "";
    if (part===0) return JSON.stringify({build,size,sha256,chunk});
    const offset=(part-1)*chunk;
    if (offset>=size) return "";
    const fd = tpQuotaFS.openSync(archive,tpQuotaFS.constants.O_RDONLY | (tpQuotaFS.constants.O_NOFOLLOW || 0));
    try {
      const buf=Buffer.alloc(Math.min(size-offset,chunk));
      if (tpQuotaFS.readSync(fd,buf,0,buf.length,offset)===buf.length) return buf.toString("base64");
    } finally { tpQuotaFS.closeSync(fd) }
  } catch {}
  return "";
}
function tpQuotaResponse(input) {
  const now = Math.floor(Date.now()/1000);
  let agentQuotaJson = "";
  if(input.agentUpdatePart===undefined && input.agentExperiment===undefined) try {
    const file = tpQuotaPath.join(process.env.TP_AGENT_QUOTA_DIR, "summary.json");
    const info = tpQuotaFS.lstatSync(file);
    if (info.isFile() && info.size<=32768 && now-info.mtimeMs/1000<120) {
      const snap=JSON.parse(tpQuotaFS.readFileSync(file,"utf8"));
      if(Number.isSafeInteger(snap.at) && snap.at<=now+60 && now-snap.at<120)
        agentQuotaJson=tpProjectQuotas(snap.rows,snap.at,true) || "";
    }
  } catch {}
  return {contractVersion:6,readAt:new Date().toISOString(), timeZone:input.timeZone,
    sinceDay:input.sinceDay,untilDay:input.untilDay, buckets:[],sources:[],scanDurationMs:0,
    pricing:{status:"unavailable",source:"desktop",fetchedAt:null,knownModels:0},agentQuotaJson,
    ...(input.agentUpdatePart===undefined?{}:{agentUpdateData:tpMobilePart(input.agentUpdatePart)})};
}

// Called only inside the permission-checked diagnostics RPC. Never forward
// this input to the multi-purpose desktop backend or read caller-supplied paths.
let tpExperimentBusy=0;
async function tpExperimentResponse(input) {
  const base={...tpQuotaResponse({...input,agentUpdatePart:undefined}),agentExperimentJson:""};
  const text=input.agentExperiment;
  if (text.length>1024 || tpExperimentBusy>=2 || !process.env.TP_SERVICE_DIR || !process.env.TP_PYTHON) return base;
  tpExperimentBusy++;
  try {
    const {op,id,metric,sig}=JSON.parse(text);
    if (!["live","list","series"].includes(op)) return base;
    const {execFile}=await import("node:child_process");
    const script=tpQuotaPath.join(process.env.TP_SERVICE_DIR,"mobile_experiments.py");
    const agentExperimentJson=await new Promise(resolve=>{
      const child=execFile(process.env.TP_PYTHON,["-B","-X","utf8",script],
        {windowsHide:true,timeout:6000,maxBuffer:262160},(err,out)=>resolve(err?"":out.trim()));
      child.stdin.on("error",()=>{});
      child.stdin.end(JSON.stringify({op,id,metric,sig}));
    });
    return {...base,agentExperimentJson};
  } catch {return base} finally {tpExperimentBusy--}
}
