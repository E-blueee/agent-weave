// Run under Node with the same TypeScript compiler as the mobile workspace.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require(process.argv[2] || "typescript");
const mod = {};
const js = ts.transpileModule(fs.readFileSync(path.join(__dirname,"UpdateTransfer.ts"),"utf8"),{
  compilerOptions: {target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
}).outputText;
const timers = new Map();
let timeout = false;
new Function("exports","setTimeout","clearTimeout",js)(mod,(cb,ms)=>{
  const token={};
  timers.set(token,ms);
  if(ms!==30000 || timeout) setImmediate(()=>{if(timers.delete(token))cb();});
  return token;
},token=>timers.delete(token));
const {parseRelease,download,InvalidRelease,Offline,readWithRetry}=mod;
const size=51152870, chunk=196608;
const meta={build:6,size,chunk,sha256:"a".repeat(64)};
const release=parseRelease(JSON.stringify(meta));
const controller=new AbortController();
const signal=controller.signal;
const ok=()=>{};
const attempts=[], writes=[];
const payload=i=>Buffer.alloc(Math.min(chunk,size-(i-1)*chunk),i%256).toString("base64");
async function run(){
  assert.throws(()=>parseRelease("{}"),InvalidRelease);
  let active=0,peak=0;
  const finished=[],ordered=[];
  await download({...release,size:chunk*8},0,signal,async i=>{
    peak=Math.max(peak,++active);
    await new Promise(res=>setTimeout(res,i===1?20:1));
    active--;finished.push(i);return payload(i);
  },async(pos,bytes)=>{
    const i=pos/chunk+1;ordered.push(i);assert.equal(bytes,payload(i));return pos+chunk;
  },ok);
  assert.equal(peak,3);assert.notEqual(finished[0],1);
  assert.deepEqual(ordered,[1,2,3,4,5,6,7,8]);
  console.log("PASS bounded concurrent download and ordered writes");
  const put=async(pos,data)=>{
    const i=1+pos/chunk;
    assert.equal(data,payload(i));writes.push(i);
    return pos+Buffer.byteLength(data,"base64");
  };
  // Disconnect at 2%, exhaust retries, re-open and resume with two transient failures.
  const read=async i=>{attempts.push(i);if(i===8)throw Error("lost");return payload(i);};
  await assert.rejects(download(release,0,signal,read,put,ok),Offline);
  assert.deepEqual(writes,[1,2,3,4,5,6,7]);
  assert.equal(attempts.filter(i=>i===8).length,6);
  let missed=0;
  await download(release,7*chunk,signal,async i=>{
    if(i===8 && missed++<2)throw Error("retry");
    return payload(i);
  },put,ok);
  assert.deepEqual(writes,Array.from({length:261},(_,i)=>i+1));
  assert.equal(missed,3);
  await assert.rejects(download(release,0,signal,async()=>"bad",put,ok),InvalidRelease);
  await assert.rejects(download(release,3,signal,read,put,ok),/Invalid offset/);
  let writesFailed=0;
  await assert.rejects(download(release,0,signal,read,async()=>{writesFailed++;throw Error("disk");},ok),/disk/);
  assert.equal(writesFailed,1);
  timeout=true;
  let hung=0;
  await assert.rejects(readWithRetry(()=>{hung++;return new Promise(()=>{});},1,signal,ok),Offline);
  assert.equal(hung,6);
  timeout=false;
  const cancel=readWithRetry(()=>new Promise(()=>{}),1,signal,ok);
  controller.abort();
  await assert.rejects(cancel,/Canceled/);
  assert.equal(timers.size,0);
  console.log("PASS: 2% disconnect, retries, resume through 261 chunks, malformed data, invalid offset, disk failure, timeout, cancel");
}
run().catch(e=>{console.error(e);process.exitCode=1;});
