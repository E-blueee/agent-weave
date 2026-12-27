const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const ts=require(process.argv[2]||"typescript");
const source=file=>fs.readFileSync(path.join(__dirname,file),"utf8");
const releases={};
let feed;
new Function("exports","fetch",ts.transpileModule(source("Releases.ts"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText)(releases,async (url,options)=>{
  assert.equal(url,"https://api.github.com/repos/E-blueee/agent-weave/releases?per_page=100");
  assert.ok(!options.headers.Authorization);
  return {ok:!!feed,json:async()=>feed};
});
function make(build, label="2.5.0") {
  const version=label+"-p"+build, name="agent_weave-"+version+"-arm64.apk";
  return {tag_name:"android-"+version,draft:false,prerelease:false,assets:[{
    name,size:200,state:"uploaded",digest:"sha256:"+"b".repeat(64),
    browser_download_url:"https://github.com/E-blueee/agent-weave/releases/download/android-"+version+"/"+name
  }]};
}
const {latest,checkRelease}=releases;
assert.equal(latest([]),null);
assert.equal(latest([{...make(11),draft:true},{...make(12),prerelease:true},{...make(13),tag_name:"desktop"}]),null);
assert.equal(latest([make(10),make(12),make(11)]).build,12);
// The unchanged p14 feed parser ranks by versionCode, even when the label drops to 0.3.0.
const stable=make(15,"0.3.0"), preview={...make(16,"0.3.1-dev.1"),prerelease:true};
assert.equal(latest([preview,make(14)]).build,14);
assert.equal(latest([preview,make(14),stable]).version,"0.3.0-p15");
assert.equal(latest([stable,make(14),preview]).build,15);
for(const invalid of [{name:"other.apk"},{digest:null},{size:-1},{size:241*1024*1024},
  {browser_download_url:"https://example.invalid/fake.apk"},{state:"new"}]){
  const row=make(11);
  Object.assign(row.assets[0],invalid);
  assert.throws(()=>latest([row]));
}
assert.doesNotMatch(source("PersonalUpdate.tsx"),/serverEnvironment|agentUpdatePart|useEnvironmentScope/);
const baseHash="a".repeat(64), patchHash="c".repeat(64);
function patchFor(row,from,hash=baseHash){
  const apk=row.assets[0], name=apk.name.replace(".apk","-from-p"+from+"-"+hash+".awd");
  return {...apk,name,size:159,digest:"sha256:"+patchHash,
    browser_download_url:apk.browser_download_url.replace(apk.name,name)};
}
const current=make(19,"0.3.3"), patch=patchFor(current,18);
const rowWith=(...assets)=>({...current,assets:[...assets,...current.assets]});
const upgraded=rowWith(patchFor(current,17),patch);
const full=latest([current]);
const delta={fromBuild:18,fromDigest:baseHash,size:159,digest:patchHash};
assert.deepEqual(latest([upgraded],18),{...full,delta});
assert.equal(latest([upgraded],17).delta.fromBuild,17);
for(const build of [undefined,0,-1,18.5,NaN,"18",16,19,20,Number.MAX_SAFE_INTEGER+1])
  assert.deepEqual(latest([upgraded],build),full);
assert.deepEqual(latest([rowWith(patch,patch)],18),full);
assert.deepEqual(latest([rowWith(patch,patchFor(current,18,"d".repeat(64)))],18),full);
assert.deepEqual(latest([upgraded,make(20)] ,18),latest([make(20)]));
assert.deepEqual(latest([rowWith(patchFor(make(20),18))],18),full);
assert.deepEqual(latest([{...make(20),prerelease:true},upgraded],18),{...full,delta});
for(const invalid of [null,{},patchFor(current,"018"),patchFor(current,18,"a".repeat(63)),
  patchFor(current,18,"A".repeat(64)),patchFor(current,18,"x".repeat(64)),
  ...[0,-1,2.1,"3",160,161,Infinity,2**54].map(size=>({...patch,size})),
  ...[null,"md5:"+patchHash,"sha256:"+patchHash+"a","sha256:"+patchHash.toUpperCase()].map(digest=>({...patch,digest})),
  {...patch,state:"new"},{...patch,browser_download_url:patch.browser_download_url+"?x"},
  {...patch,browser_download_url:patch.browser_download_url.replace("github.com","github.com.evil.invalid")},
  {...patch,browser_download_url:patch.browser_download_url.replace("android-0.3.3-p19","android-0.3.2-p18")}])
  assert.deepEqual(latest([rowWith(invalid)],18),full);
assert.throws(()=>latest([{...upgraded,assets:[patch]}],18));
assert.throws(()=>latest([rowWith(patch,...current.assets)],18));

// Exercise the real component's bridge calls and event subscriptions offline.
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function updateScreen(locale="zh-CN"){
  const events=new Map(), calls=[], hooks=[];
  let index, cleanup, done, unmounted=false;
  const updater={
    download(...args){calls.push(args); return new Promise(resolve=>{done=resolve;});},
    install(build){calls.push(["install",build]); return Promise.resolve("opened");},
    cancel(){calls.push(["cancel"]);},
  };
  const el=(type,props)=>({type,...props});
  const mocks={
    "./Releases":releases,"./SessionKeeper":{useKeepSession:()=>true},
    "expo-application":{nativeBuildVersion:"18"},"gt-react-native":{useLocale:()=>locale},
    "react/jsx-runtime":{jsx:el,jsxs:el},
    "react-native":{Platform:{OS:"android"},NativeModules:{PersonalUpdater:updater},
      DeviceEventEmitter:{addListener:(name,fn)=>{
        assert(!events.has(name));
        events.set(name,fn); return {remove:()=>events.delete(name)};
      }}},
    react:{
      useEffect(fn){if(!cleanup)cleanup=fn();},
      useRef(value){return hooks[index++]??={current:value};},
      useState(value){
        const i=index++;
        if(!(i in hooks)) hooks[i]=value;
        return [hooks[i],next=>{assert(!unmounted); hooks[i]=next;}];
      },
    },
  };
  const ui={};
  new Function("exports","require",ts.transpileModule(source("PersonalUpdate.tsx"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX},
  }).outputText)(ui,name=>mocks[name]??{});
  function render(){index=0;return ui.PersonalUpdate().children[0].children.filter(Boolean);}
  return {
    calls,events,
    text:()=>render().map(node=>node.children).join(" "),
    tap:async()=>{render().find(node=>node.accessibilityRole==="button").onPress();await flush();},
    emit:step=>events.get(typeof step==="number"?"WeaveDownload":"WeaveUpdatePhase")(step),
    finish:async()=>{done(true); await flush(); assert.equal(events.size,0);},
    unmount(){unmounted=true; cleanup();},
  };
}
(async()=>{
  await assert.rejects(checkRelease(new AbortController()));
  feed=[make(11)];
  assert.equal((await checkRelease(new AbortController())).build,11);
  console.log("PASS independent Android release feed, highest stable build, host, digest, size and error handling");
  feed=[upgraded];
  assert.equal((await checkRelease(new AbortController())).delta,undefined);
  assert.deepEqual((await checkRelease(new AbortController(),18)).delta,delta);
  console.log("PASS newest stable release, exact patch base, strict metadata and 80% cap, full-only compatibility");
  const screen=updateScreen();
  await screen.tap();
  assert.match(screen.text(),/增量包 .*完整包 .*自动下载完整包/);
  await screen.tap();
  assert.deepEqual(screen.calls,[[full.version,19,200,full.digest,delta]]);
  screen.emit("checking"); assert.match(screen.text(),/核对/);
  screen.emit("delta"); screen.emit(100); assert.match(screen.text(),/下载增量包 .*100%/);
  screen.emit("applying"); assert.match(screen.text(),/合成安装包/);
  screen.emit("fallback"); screen.emit(12); assert.match(screen.text(),/增量更新不可用，正在下载完整包 .*12%/);
  screen.emit("verifying"); assert.match(screen.text(),/校验安装包和签名/);
  await screen.finish();
  assert.deepEqual(screen.calls[1],["install",19]);
  assert.match(screen.text(),/系统安装界面/);
  for(const unmount of [false,true]){
    const stopped=updateScreen();
    await stopped.tap(); await stopped.tap();
    if(unmount) stopped.unmount(); else await stopped.tap();
    assert.equal(stopped.events.size,0);
    await stopped.finish();
    assert.deepEqual(stopped.calls.slice(1),[["cancel"]]);
  }
  feed=[current];
  const legacy=updateScreen("en");
  await legacy.tap(); await legacy.tap();
  assert.deepEqual(legacy.calls,[[full.version,19,200,full.digest,null]]);
  legacy.emit("full"); legacy.emit(33);
  assert.match(legacy.text(),/Downloading Full APK .*33%/);
  await legacy.finish();
  console.log("PASS update UI, native delta/full arguments, transfer phases, fallback, cancellation and unmount");
})().catch(error=>{console.error(error);process.exitCode=1;});
