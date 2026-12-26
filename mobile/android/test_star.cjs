const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ts = require(process.argv[2] || "typescript");
const project = "https://github.com/E-blueee/agent-weave";
const buildKey = "agent_weave.star.lastBuild", muteKey = "agent_weave.star.dismissed";
const values = new Map(), urls = [], alerts = [];
let loaded=false, signedIn=false, pending=false, focused=true, open=true, page=null;
let locale="zh-CN", online=true, state="active", appListener, readBarrier;
const app = {nativeBuildVersion:"13"};
const store = {
  getItemAsync: async key => {await readBarrier; return values.get(key) ?? null;},
  setItemAsync: async (key,value) => values.set(key,value),
};
const rn = {
  Platform:{OS:"android", Version:34}, Pressable:"Pressable", Modal:"Modal", View:"View", StyleSheet:{},
  Linking:{openURL:async url=>{urls.push(url);if(!online) throw Error();}},
  Alert:{alert:(...args)=>alerts.push(args)},
  AppState:{
    get currentState(){return state;},
    addEventListener:(_,callback)=>{appListener=callback;return {remove(){appListener=null;}};},
  },
};
const el=(type,props)=>({type,...props});
const mocks={
  "expo-application":app, "expo-secure-store":store, "react-native":rn,
  "gt-react-native":{useLocale:()=>locale}, "react/jsx-runtime":{jsx:el,jsxs:el},
  "@clerk/expo":{useAuth:options=>({isLoaded:loaded,isSignedIn:signedIn && !(pending && options.treatPendingAsSignedOut)})},
  "@react-navigation/native":{useIsFocused:()=>focused},
  "../layout/workspace/AndroidWorkspaceTabsProvider":{useAndroidWorkspaceRoot:()=>({settingsOpen:open,settingsPage:page})},
};
const timers=new Map();
let now=0;
const schedule=(fn,ms)=>{timers.set(fn,now+ms);return fn;};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function tick(ms){
  now+=ms;
  for(const [fn,due] of timers) if(due<=now){timers.delete(fn);fn();}
  await flush();
}
function load(file){
  const src=fs.readFileSync(path.join(__dirname,file),"utf8");
  const code=ts.transpileModule(src,{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,
  }}).outputText;
  const exports={};
  new Function("exports","require","setTimeout","clearTimeout",code)(
    exports,name=>mocks[name]??{},schedule,fn=>timers.delete(fn));
  return exports;
}
mocks["./Releases"]=load("Releases.ts");
function mount(){
  let shown=false,active=false,index=0;
  const effects=[];
  const setActive=value=>{ active=value; };
  mocks.react={
    createContext:()=>({Provider:"Provider"}),
    useContext:()=>setActive,
    useLayoutEffect:(fn,deps)=>mocks.react.useEffect(fn,deps),
    useState:()=>[shown,value=>{shown=value;}],
    useEffect:(fn,deps)=>{
      const i=index++, last=effects[i];
      if(last && deps.every((x,j)=>last.deps[j]===x))return;
      last?.cleanup?.();
      effects[i]={deps,cleanup:fn()};
    },
  };
  const api=load("StarPrompt.tsx");
  return {
    render:()=>{index=0;return api.SettingsStarPrompt({children:"settings"}).children;},
    backdrop:()=>{
      const state=mocks.react.useState;
      mocks.react.useState=()=>[active,setActive];
      try {
        const provider=api.NavigationBackdrop({children:"entire navigation"});
        assert.equal(provider.value,setActive);
        return provider.children;
      } finally { mocks.react.useState=state; }
    },
    link:api.StarLink,
    unmount:()=>effects.forEach(e=>e.cleanup?.()),
  };
}
function pressables(node){
  if(Array.isArray(node))return node.flatMap(pressables);
  if(!node || typeof node!=="object")return [];
  return node.type==="Pressable"?[node]:pressables(node.children);
}
(async()=>{
  const ui=mount();
  async function silent(){
    assert.ok(!ui.render()[1]);await tick(800);assert.ok(!ui.render()[1]);
    assert.equal(ui.backdrop().style,undefined);
    assert.equal(values.size,0);
  }
  await silent(); // auth loading
  loaded=true;await silent(); // signed out
  signedIn=true;pending=true;await silent();
  pending=false;page="SettingsAuth";await silent();
  page=null;open=false;await silent();
  open=true;focused=false;await silent();
  focused=true;state="background";await silent();
  state="active";appListener();
  await tick(599);assert.ok(!ui.render()[1]);
  let release;
  readBarrier=new Promise(resolve=>{release=resolve;});
  await tick(1);
  focused=false;ui.render();release();await flush();
  assert.equal(values.size,0,"stale storage read after leaving Settings");
  focused=true;ui.render();await tick(600);
  const [list,modal]=ui.render();
  assert.equal(list,"settings");
  assert.equal(modal.type,"Modal");
  const backdrop=ui.backdrop();
  assert.equal(backdrop.children,"entire navigation");
  assert.deepEqual(backdrop.style.filter,[{blur:5}]);
  assert.equal(backdrop.importantForAccessibility,"no-hide-descendants");
  rn.Platform.Version=30;
  assert.equal(ui.backdrop().style,undefined);
  rn.Platform.Version=34;
  assert.equal(values.get(buildKey),"13");
  assert.deepEqual(urls,[]);
  await tick(4999);assert.ok(ui.render()[1]);
  await tick(1);assert.ok(!ui.render()[1]);
  assert.equal(ui.backdrop().style,undefined);
  assert.equal(ui.backdrop().importantForAccessibility,"auto");
  ui.unmount();
  assert.equal(timers.size,0);
  console.log("PASS signed-in Settings only, pending auth, hidden tab, background, stale read, blur and 5 s timeout");

  const restart=mount();
  restart.render();await tick(800);assert.ok(!restart.render()[1]);restart.unmount();
  app.nativeBuildVersion="14";
  const next=mount();
  next.render();await tick(600);assert.ok(next.render()[1]);
  signedIn=false;assert.ok(!next.render()[1]);assert.equal(next.backdrop().style,undefined);next.unmount();
  signedIn=true;
  app.nativeBuildVersion="15";
  const hidden=mount();
  hidden.render();await tick(600);assert.ok(hidden.render()[1]);
  state="background";appListener();assert.ok(!hidden.render()[1]);
  assert.equal(hidden.backdrop().style,undefined);
  state="active";appListener();await tick(800);assert.ok(!hidden.render()[1]);hidden.unmount();
  app.nativeBuildVersion="16";
  const leaving=mount();
  leaving.render();await tick(600);assert.ok(leaving.render()[1]);
  leaving.unmount();
  assert.equal(leaving.backdrop().style,undefined);
  assert.equal(timers.size,0);
  console.log("PASS navigation blur resets on app background and unmount");
  app.nativeBuildVersion="17";
  const dismiss=mount();
  dismiss.render();await tick(600);
  const mute=pressables(dismiss.render()[1]).find(p=>p.children?.children==="不再提醒");
  mute.onPress();assert.ok(!dismiss.render()[1]);assert.equal(dismiss.backdrop().style,undefined);dismiss.unmount();
  assert.equal(values.get(muteKey),"1");
  app.nativeBuildVersion="18";
  const blocked=mount();
  blocked.render();await tick(800);assert.ok(!blocked.render()[1]);blocked.unmount();
  assert.deepEqual(urls,[]);
  values.clear();
  const link=mount().link;
  online=false;
  link({}).onPress();await flush();assert.equal(alerts[0][1],project);assert.equal(values.size,0);
  online=true;locale="en";let closed=false;
  const button=link({onOpen:()=>{closed=true;}});
  assert.equal(button.children.children,"Open GitHub");
  button.onPress();await flush();
  assert.ok(closed);assert.deepEqual(urls,[project,project]);
  assert.equal(values.get(muteKey),"1");
  assert.equal(mocks["./Releases"].releasesPage,project+"/releases");
  console.log("PASS no repeat after restart, sign-out, permanent opt-out and voluntary GitHub navigation");
})().catch(error=>{console.error(error);process.exitCode=1;});
