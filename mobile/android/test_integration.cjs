// Exercise the applied Android overlay, using mock atoms and deterministic timers.
const assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path");
const ts=require(process.argv[2]||"typescript");
const src=path.resolve(process.argv[3],"apps/mobile/src");
const read=file=>fs.readFileSync(path.join(src,file),"utf8");
const registry={get:()=>({waiting}),refresh:()=>{requests++}};
const tab={active:true,isActive:()=>tab.active};
let waiting=false,requests=0,visible,refreshing=false,previous,reply,timer,prefs,updates;
const element=(type,props)=>({type,props});
const mocks={
  react:{
    use:ctx=>ctx===tab?tab:refreshing,useEffect:fn=>fn(),useRef:x=>previous??={current:x},
    useMemo:fn=>fn(),useCallback:f=>f,createContext:()=>({}),useContext:()=>({options:prefs,updateOptions:p=>updates.push(p)}),
    useState:f=>[f(),()=>{}]
  },
  "react/jsx-runtime":{jsx:element,jsxs:element},
  "@t3tools/shared/usageFormat":{makeWindow:()=>({})},
  "@t3tools/contracts":{}, "@effect/atom-react":{},
  "../../native/v5-workspace-context":{NativeWorkspaceTabActivityContext:tab},
  "../../state/atom-registry":{appAtomRegistry:registry},
  "../../state/server":{serverEnvironment:{personalQuota:input=>input}},
  "../home/home-route-visibility":{useAtomValueWhileVisible:(_,show)=>{visible=show;return reply}},
  "effect/reactivity":{AsyncResult:{getOrElse:state=>state.value}}
};
function load(file){
  const code=ts.transpileModule(read(file),{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const mod={};
  new Function("exports","require","setInterval","clearInterval",code)(mod,key=>mocks[key]||{},
    (fn,ms)=>{timer={fn,ms}},()=>{});
  return mod;
}
const {useHomeListOptions}=load("features/home/home-list-options.ts");
for(const selected of [null,"a","b"]){
  prefs={selectedEnvironmentId:selected,selectedProjectKey:"existing"};
  updates=[];
  const h=useHomeListOptions(new Set(["a","b"]));
  h.setSelectedEnvironmentId(selected);
  assert.deepEqual(updates,[]);
  const change=selected?"other":"a";
  h.setSelectedEnvironmentId(change);
  assert.deepEqual(updates,[{selectedEnvironmentId:change,selectedProjectKey:null}]);
}
const {usePersonalSummary}=load("features/usage/usePersonalSummary.ts");
function check(body,ms){
  const env={environmentId:"a"};
  const render=()=>{timer=null;return usePersonalSummary(env,ms,body)};
  previous=null;tab.active=true;waiting=false;refreshing=false;requests=0;
  reply={value:{agentQuotaJson:"q",agentExperimentJson:"e"}};
  assert.equal(render().raw,body?"e":"q");
  assert.equal(visible,true);assert.equal(timer.ms,ms);
  timer.fn();assert.equal(requests,1);
  waiting=true;timer.fn();assert.equal(requests,1);waiting=false;
  refreshing=true;render();render();assert.equal(requests,2);
  const late=timer.fn;
  tab.active=false;refreshing=false;render();
  assert.equal(visible,false);assert.equal(timer,null);late();
  refreshing=true;render();assert.equal(requests,2);
  tab.active=true;refreshing=false;render();timer.fn();assert.equal(requests,3);
  reply={value:{}};assert.equal(render().unsupported,true);assert.equal(timer,null);
}
check(undefined,60000);check('{"op":"live"}',15000);
const usage=read("features/usage/UsageRouteScreen.tsx");
assert.equal(usage.match(/<AgentQuotaPanel /g).length,1);
assert.equal(usage.match(/<UsageLimitsSection/g).length,1);
assert.match(usage,/active=\{isFocused\} refreshing=\{limits.refreshing\}/);
const about=read("features/settings/SettingsAboutRouteScreen.tsx");
assert.match(about,/const version = Application.nativeApplicationVersion \?\? Constants.expoConfig/);
assert.equal(about.match(/<PersonalUpdate/g).length,1);
assert.match(read("features/settings/ThreadSettingsSections.tsx"),/disabled=\{grouped \|\|/);
// Keep other machines and the actual failure visible even with a bad retry time.
mocks["gt-i18n"]={mFallback:x=>x,msg:x=>typeof x==="string"?x:()=>""};
mocks["effect/DateTime"]={makeUnsafe:t=>new Date(t),formatIso:d=>d.toISOString()};
const {presentConnectionDiagnosis}=load("../../../packages/client-runtime/src/connection/diagnosis.ts");
for(const retryAt of [null,undefined,NaN,Infinity,-Infinity,1e18,"",1730000000123]){
  const diagnosis=presentConnectionDiagnosis({hostLabel:"Demo",via:"direct",
    state:{network:"offline",phase:"offline",lastFailure:null,retryAt,attempt:1}});
  assert.equal(diagnosis.hops[0].result,"failed");
  const retry=diagnosis.facts.find(([name])=>name==="Next retry");
  if (retryAt===1730000000123) assert.equal(retry[1],new Date(retryAt).toISOString());
  else assert.equal(retry,undefined);
}
console.log("PASS connection diagnosis with valid, missing and invalid retry times");
console.log("PASS same-device retry, changing scope, visibility, late timers, native refresh, unsupported hosts, original panels and version");

const settingsSource=read("features/settings/SettingsRouteScreen.tsx");
assert.doesNotMatch(read("App.tsx"),/SettingsStarPrompt|UpgradeStarNotice/);
assert.match(read("App.tsx"),/<NavigationBackdrop>\s*<Navigation\s[^>]+\/>\s*<\/NavigationBackdrop>/);
assert.match(settingsSource,/function ConfiguredSettingsRouteScreen\(\)[\s\S]+<SettingsStarPrompt>[\s\S]+<\/SettingsStarPrompt>[\s\S]+function LocalSettingsRouteScreen/);
assert.doesNotMatch(settingsSource.split("function LocalSettingsRouteScreen")[1],/SettingsStarPrompt/);
assert.match(read("features/settings/PersonalUpdate.tsx"),/<StarLink \/>/);
console.log("PASS only account-enabled Settings hosts the prompt, About retains a voluntary link");

const spec=require("../../versions.json").androidSource;
const gradle=read("../android/app/build.gradle");
assert.equal(Number(gradle.match(/^\s*versionCode (\d+)\s*$/m)?.[1]),spec.build);
assert.equal(gradle.match(/^\s*versionName "([^"]+)"/m)?.[1],spec.version);
assert.ok(read("../app.config.ts").includes('version: "'+spec.version+'"'));
assert.match(read("../android/app/src/main/assets/agent-weave-source.txt").trim(),/^(development|[a-f0-9]{40})$/);
console.log("PASS Android and Expo versions match the shared manifest, source marker staged");
