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

const res="../android/app/src/main/res/";
assert.match(read("../app.config.ts"),/appName: "AgentWeave"/);
assert.match(read(res+"values/strings.xml"),/name="app_name">AgentWeave<\/string>/);
assert.match(read("components/CompactBrandTitle.tsx"),/WORDMARK_SUFFIX = "AgentWeave"/);
assert.match(read("components/brandAssets.ts"),/require\("\.\/weave-logo\.png"\)/);
assert.match(read(res+"values/weave_icon_colors.xml"),/name="weave_icon_background">#0D1133</);
for (const name of ["ic_launcher","ic_launcher_round","shortcut_icon","shortcut_icon_round"]) {
  const adaptive=read(res+"mipmap-anydpi-v26/"+name+".xml");
  assert.match(adaptive,/@color\/weave_icon_background/);
  assert.match(adaptive,/@drawable\/weave_logo" android:inset="16\.66%"/);
  assert.match(read(res+"mipmap-anydpi/"+name+".xml"),/android:src="@drawable\/weave_logo"/);
}
assert.match(read(res+"drawable/splashscreen_logo.xml"),/@android:color\/transparent/);
assert.doesNotMatch(read(res+"drawable/splashscreen_logo.xml"),/@drawable\//);
assert.ok(!fs.existsSync(path.join(src,res+"drawable-nodpi/weave_splash.png")));
for (const [target,source] of [
  [res+"drawable-nodpi/weave_logo.png","512.png"],
  ["components/weave-logo.png","512.png"],
]) {
  assert.ok(fs.readFileSync(path.join(src,target)).equals(fs.readFileSync(path.join(__dirname,"../../common/icons",source))),target);
}
console.log("PASS AgentWeave label, adaptive and legacy icons, shortcuts and in-app mark");

// Run the installed coordinator with a slow shell cache and home rows still pending.
{
  const app=read("App.tsx");
  const options=app.match(/if \(Platform\.OS === "android"\) \{\s+SplashScreen\.setOptions\([\s\S]*?\n\}(?=\nvoid SplashScreen\.preventAutoHideAsync)/);
  const coordinator=app.match(/function SplashScreenCoordinator\(\) \{[\s\S]*?\n\}/);
  assert.ok(options && coordinator);
  const {splashCanHide}=load("features/home/home-launch-splash.ts");
  function start(OS,isReady) {
    const events=[];
    const bindings={
      Platform:{OS},SplashScreen:{setOptions:o=>events.push(o),hide:()=>events.push("hide")},
      useAppearancePreferences:()=>({isReady}),useAtomValue:()=>false,shellCachesReadAtom:{},
      useLaunchSplashHomeRowsPending:()=>true,launchSplashHomeRowsPending:()=>true,
      useState:x=>[x,()=>{}],useRef:current=>({current}),useEffect:fn=>fn(),
      SPLASH_WAIT_MS:1500,setTimeout:()=>events.push("timer"),splashCanHide,
      settleLaunchSplashHomeRows:()=>events.push("settled"),
    };
    new Function(...Object.keys(bindings),options[0]+"\n"+coordinator[0]+"\nSplashScreenCoordinator();")(...Object.values(bindings));
    return events;
  }
  assert.deepEqual(start("android",false),[{duration:0,fade:false}]);
  assert.deepEqual(start("android",true),[{duration:0,fade:false},"settled","hide"]);
  assert.deepEqual(start("ios",true),["timer"]);
}
console.log("PASS transparent Android launch, no fade or list wait, themed first frame and unchanged iOS timing");

// Run the actual project-view handler and upstream move action against paired
// in-memory hosts. Updating the shell is the only way a fresh view sees a move.
async function testFolderOrder() {
  mocks["@t3tools/shared/pinOrderKey"] = load("../../../packages/shared/src/pinOrderKey.ts");
  mocks["./awFolderOrder"] = load("features/threads/awFolderOrder.js");
  mocks["../../lib/useStableCallback"] = { useStableCallback: f => f };
  const folder = mocks["../threads/FolderThreadOrder"] = load("features/threads/FolderThreadOrder.ts");
  mocks["./threadSort.ts"] = load("../../../packages/client-runtime/src/state/threadSort.ts");
  mocks["./threadSettled.ts"] = { effectiveSnoozed: () => false };
  const order = mocks["../threads/threadOrder"] = load("../../../packages/client-runtime/src/state/threadOrder.ts");
  const id = t => t.environmentId + ":" + t.id;
  const thread = (id, environmentId = "linux", projectId = "p") =>
    ({ id, environmentId, projectId, createdAt: "2026-01-01", archivedAt: null });
  const folders = { groups: [
    { memberProjectRefs: [{ environmentId: "linux", projectId: "p" }, { environmentId: "win", projectId: "w" }] },
    { memberProjectRefs: [{ environmentId: "linux", projectId: "other" }] },
  ] };
  const rows = [..."abcdefg"].map(k => thread(k));
  rows.splice(1, 0, thread("a", "win", "w"));
  const outsider = thread("z", "linux", "other");
  const writes = [], alerts = [];
  let pending = null, fail = false, denied = null;
  const state = new Map([
    ["configs", new Map([["linux", {}], ["win", {}]])],
    ["connected", ["linux", "win"]], ["threads", [outsider, ...rows]],
  ]);
  Object.assign(mocks, {
    "gt-react-native": { msg: x => x }, "../../i18n/messages": { m: x => x },
    "../../lib/scopedEntities": { scopedThreadKey: (env, key) => env + ":" + key },
    "../../state/session": { readEnvironmentScope: env => env !== denied },
    "../../state/use-atom-command": { useAtomCommand: action => action },
    "../../state/atom-registry": { appAtomRegistry: state },
    "../../state/presentation": { connectedEnvironmentIdsAtom: "connected" },
    "../../state/server": { environmentServerConfigsAtom: "configs" },
    "../../state/threads": {
      steadyNavigationThreadShellsAtom: "threads",
      threadEnvironment: { reorderActive: async ({ environmentId, input }) => {
        if (fail) return { _tag: "Failure", cause: "offline" };
        const target = environmentId + ":" + input.threadId;
        assert.equal(pending.assignments.get(target), input.orderKey);
        writes.push(target);
        state.set("threads", state.get("threads").map(t =>
          id(t) === target ? { ...t, activeOrderKey: input.orderKey } : t));
        return { _tag: "Success" };
      } },
    },
    "../../state/thread-order": {
      threadDropBusyAtom: "busy", getPendingThreadOrder: () => pending,
      beginPendingThreadOrder(value) {
        pending = value;
        return {
          isPending: () => !!order.reconcilePendingThreadOrder(pending, state.get("threads")),
          complete() { pending = null; },
          cancel() { pending = null; },
        };
      },
    },
    "../threads/threadListV2": { getThreadListV2OrderedSection: ({ threads }) => [...threads].reverse() },
    "../../components/ui/Dialog": { alert: (...args) => alerts.push(args) },
    "expo-haptics": { impactAsync() {}, ImpactFeedbackStyle: {} },
    "@t3tools/client-runtime/state/thread-undo": { invalidate() {} },
    "effect/Cause": { squash: x => x },
  });
  const { moveThread } = load("features/home/useThreadListActions.ts").useThreadListActions();
  const view = (host = null) => {
    const visible = state.get("threads").filter(t => !host || t.environmentId === host);
    const {positions} = folder.orderFolders(folders, visible, pending);
    return { move: folder.useFolderMove(positions, moveThread, !!host), positions,
      order: positions.get("linux:a").rows.map(id) };
  };
  const start = view();
  assert.equal(start.positions.get("linux:a").canMoveUp, false);
  assert.equal(start.positions.get("linux:g").canMoveDown, false);
  assert.equal(await start.move(rows[0], "up"), false);
  denied = "win";
  assert.equal(await start.move(rows[0], "down"), false);
  denied = null;
  state.set("connected", ["linux"]);
  assert.equal(await start.move(rows[0], "down"), false);
  assert.equal(writes.length, 0);
  state.set("connected", ["linux", "win"]);
  assert.equal(await start.move(rows[0], "down"), true);
  assert.deepEqual(view().order, ["win:a", "linux:a", ...rows.slice(2).map(id)]);
  assert.equal(writes.length, rows.length); // Includes the two folded rows.
  assert.equal(writes.includes("linux:z"), false);
  assert.equal(await start.move(rows[0], "down"), false); // stale menu
  assert.equal(await view().move(rows[0], "up"), true);
  assert.equal(writes.length, rows.length + 1);
  assert.deepEqual(view().order, rows.map(id));
  assert.equal(await view("linux").move(rows[0], "down"), true);
  assert.deepEqual(view().order, ["linux:b", "win:a", "linux:a", ...rows.slice(3).map(id)]);
  fail = true;
  assert.equal(await view().move(rows[0], "up"), false);
  assert.equal(pending, null);
  assert.equal(state.get("busy"), false);
  assert.equal(alerts.length, 3);
  for (const file of ["home/HomeScreen.tsx", "threads/ThreadNavigationSidebar.tsx"]) {
    assert.match(read("features/" + file), /onMoveThread=\{item.item.variant === "folder" \? moveInFolder :/);
  }
  // A long folder must be sorted before its initial six-row cut. Exercise
  // the overlay's move buttons as well as the underlying native fold.
  mocks["./threadInbox.ts"] = mocks["@t3tools/client-runtime/state/thread-inbox"] = { createInboxReturnTracker: () => ({}) };
  mocks["./threadStatus.ts"] = mocks["@t3tools/client-runtime/state/thread-status"] = { resolveThreadListRowStatus: () => "working" };
  mocks["./FolderThreadOrder"] = folder;
  mocks["./threadOrder"] = order;
  mocks["@t3tools/shared/paletteSearch"] = { foldSearchQuery: q => q };
  mocks["@t3tools/client-runtime/state/thread-list"] = {
    ...load("../../../packages/client-runtime/src/state/threadListV2.ts"),
    createMemoizedSettledThreadSorter: () => undefined,
    partitionThreadList: ({ threads }) => ({ activeThreads: threads, pinnedThreads: [] }),
    deriveThreadListShelves: () => ({
      visibleWorkingThreads: [], visibleSnoozedThreads: [], renderedSettledThreads: [],
    }),
  };
  const mobile = load("features/threads/threadListV2.ts");
  const layout = mobile.buildThreadListV2Items({
    threads: [...state.get("threads")].reverse(), searchQuery: "",
    projectFolders: { ...folders, collapsedKeys: new Set(), showAllKeys: new Set() },
  });
  const items = mobile.buildThreadListV2ListItems({
    ...layout, activeReorderEnvironmentIds: new Set(["linux"]), pendingTasks: [], workingShelfEnabled: true,
  }).filter(item => item.type === "v2-thread");
  assert.deepEqual(items.map(item => id(item.item.thread)), [...view().order.slice(0, 6), "linux:z"]);
  assert.equal(items[0].reorderSupported, true);
  assert.equal(items[1].reorderSupported, false);
  assert.deepEqual(items.map(item => item.canMoveUp), [false, true, true, true, true, true, false]);
  assert.deepEqual(items.map(item => item.canMoveDown), [true, true, true, true, true, true, false]);
  console.log("PASS paired Android folder order, hidden rows, device filters, stale views, permissions and failed RPC");
}
testFolderOrder().catch(error => { console.error(error); process.exitCode = 1; });
