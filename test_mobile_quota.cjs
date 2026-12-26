const fs = require("node:fs"), assert = require("node:assert/strict");
const path = require("node:path"), os = require("node:os");
const script = name => fs.readFileSync(path.join(__dirname,"common/protocol/mobile",name),"utf8");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"t3-quotas-"));
const env={TP_AGENT_QUOTA_DIR:dir};
const file=path.join(dir,"summary.json");
const now=Math.floor(Date.now()/1000);
const rows=[{label:"A 1",at:now,secret:"hide",value:"hide",meters:[
  {name:"周",left:0,cap:100,unit:"%",privateData:"hide"},
  {name:"组织",left:550,cap:600,unit:"credits"},
  {name:"日",left:10,cap:100,unit:"USD"},
  {name:"bad",left:120,cap:100,unit:"%"},
  {name:"bad",left:1,cap:0,unit:"USD"}
]}, {label:"B",value:"未登录",meters:[]}, {label:"do@not.export",value:"hide"}];
const source=script("snapshot.cjs");
const read=new Function("process","tpQuotaFS","tpQuotaPath",source+script("server.mjs").split("\n").slice(2).join("\n")+";return tpQuotaResponse")({env},fs,path);
const start=new Function("require","process","localProjectMemoryCall",source+script("desktop.cjs"));
let quit;
const app={whenReady:()=>Promise.resolve(),on:(name,cb)=>{if(name==="will-quit")quit=cb}};
(async()=>{
 try{
   assert.equal(read({}).agentQuotaJson,"");
   start(k=>k==="electron"?{app}:require(k),{env},async a=>{assert.deepEqual(a,{op:"quota"});return rows});
   await new Promise(r=>setImmediate(r));
   env.TP_MOBILE_RELEASE=dir;
   const part=n=>read({agentUpdatePart:n}).agentUpdateData;
   assert.equal(part(0),"");
   const sha256="a".repeat(64),size=196620,build=2;
   const archive=path.join(dir,"release-"+sha256+".zip");
   const dataBytes=Buffer.alloc(size,91);
   fs.writeFileSync(path.join(dir,"manifest.json"),JSON.stringify({sha256,size,build,secret:"hide"}));
   fs.writeFileSync(archive,dataBytes);
   assert.deepEqual(JSON.parse(part(0)),{sha256,size,build,chunk:196608});
   assert.deepEqual(Buffer.concat([1,2].map(n=>Buffer.from(part(n),"base64"))),dataBytes);
   for(const bad of [3,-1,2.5,"../",Infinity,null])assert.equal(part(bad),"");
   assert.equal(read({agentUpdatePart:1}).agentQuotaJson,"");
   fs.truncateSync(archive,1);
   assert.equal(part(0),"");
   console.log("PASS Android release metadata, chunks, bounds, truncated archive");
   const raw=read({}).agentQuotaJson;
   assert(!raw.includes("hide"));
   const data=JSON.parse(raw);
   assert.equal(data.rows.length,2);
   assert.deepEqual(data.rows[0].meters.map(m=>m.left),[0,550,10]);
   assert.equal(data.rows[1].status,"login");
   fs.writeFileSync(file,JSON.stringify({...data,at:now-130}));
   assert.equal(read({}).agentQuotaJson,"");
   fs.writeFileSync(file,"{");
   assert.equal(read({}).agentQuotaJson,"");
   fs.writeFileSync(file,"x".repeat(33000));
   assert.equal(read({}).agentQuotaJson,"");
   console.log("PASS quota projection, missing, invalid, expired, oversized, zero, multiple windows and signed-out");
 }finally{quit?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
