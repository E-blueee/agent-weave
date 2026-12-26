// Exercise the actual mobile controls with an in-memory preference store. No phone required.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const ts = require(process.argv[2] || "typescript");
const code = fs.readFileSync(path.join(__dirname,"ProjectViewSwitch.tsx"),"utf8");
const compiled = ts.transpileModule(code, {
  compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX},
}).outputText;
let preferences = {threadListCollapsedProjectFolders:["offscreen","b"], deviceName:"test"};
const save = patch => {
  const delta=patch.transform ? patch.transform(preferences) : patch;
  preferences={...preferences,...delta};
};
let locale="zh-CN";
const element=(type,props)=>({type,props});
const imports={
  "../threads/use-thread-list-v2-shelf-preferences":{useThreadListV2ShelfPreferences:()=>({loaded:true,boringSidebarEnabled:preferences.boringSidebarEnabled!==false})},
  "react/jsx-runtime":{jsx:element,jsxs:element},
  "react-native":{View:"View",Pressable:"Pressable"},
  "gt-react-native":{useLocale:()=>locale},
  "../../components/ui/AppText":{AppText:"Text"},
  "../../state/preferences":{saveMobilePreferences:save},
  "../../state/use-atom-command":{useAtomCommand:x=>x},
};
const mod={};
new Function("exports","require",compiled)(mod,key=>{assert.ok(key in imports);return imports[key]});
function render(keys=["a","b"]) {
  const buttons={};
  const walk=node=>{
    if(Array.isArray(node))return node.forEach(walk);
    if(!node?.props)return;
    if(node.type==="Pressable")buttons[node.props.children.props.children]=node.props;
    walk(node.props.children);
  };
  walk(mod.ProjectFolderToggle({
    byProject:preferences.boringSidebarEnabled!==false,
    folders:keys.map(key=>({key,collapsed:preferences.threadListCollapsedProjectFolders.includes(key)}))
  }));
  return buttons;
}
assert.equal(mod.useProjectViewAction().title,"切换到列表");
render()["全部收起"].onPress();
assert.deepEqual(preferences.threadListCollapsedProjectFolders.sort(),["a","b","offscreen"]);
render(["b"])["全部展开"].onPress();
assert.deepEqual(preferences.threadListCollapsedProjectFolders.sort(),["a","offscreen"]);
mod.useProjectViewAction().onPress();
assert.equal(preferences.boringSidebarEnabled,false);
assert.equal(mod.useProjectViewAction().title,"按项目查看");
assert.equal(render([])["全部收起"],undefined);
locale="en";
assert.equal(mod.useProjectViewAction().title,"Group by project");
mod.useProjectViewAction().onPress();
assert.equal(preferences.boringSidebarEnabled,true);
assert.equal(render([])["Collapse all"],undefined);
render()["Collapse all"].onPress();
render()["Expand all"].onPress();
assert.deepEqual(preferences.threadListCollapsedProjectFolders,["offscreen"]);
assert.equal(preferences.deviceName,"test");
console.log("PASS project/list switch, scoped fold/unfold, empty, bilingual, saved preference isolation");
const devices={};
const compiledDevices=ts.transpileModule(fs.readFileSync(path.join(__dirname,'DeviceSwitch.tsx'),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX},
}).outputText;
let selected,alert;
const retries=[];
imports["effect/reactivity"]={AsyncResult:{getOrElse:x=>x}};
imports["../../connection/catalog"]={environmentCatalog:{stateAtom:id=>id}};
imports["../../state/atom-registry"]={appAtomRegistry:{get:id=>({desired:true,phase:id==="1"?"connected":"backoff",lastFailure:id==="3"?{reason:"approval-pending"}:null})}};
imports["../../state/use-atom-command"]={useAtomCommand:()=>id=>retries.push(id)};
imports["react"]={useRef:x=>({current:x}),useEffect:()=>{}};
imports["./ProjectViewSwitch"]=mod;
imports["react-native"].ScrollView="ScrollView";
imports["react-native"].Alert={alert:(...args)=>{alert=args}};
new Function("exports","require",compiledDevices)(devices,key=>{assert.ok(key in imports);return imports[key]});
locale="zh";
const envs=[
  {environmentId:"1",label:"Laptop-Alpha",connectionState:"connected"},
  {environmentId:"2",label:"LAPTOP-Beta",connectionState:"reconnecting"},
  {environmentId:"3",label:"办公室电脑",connectionState:"offline"},
  {environmentId:"4",label:"全部",connectionState:"connected"},
];
const rows=devices.deviceChips(envs,true);
assert.deepEqual(rows.map(x=>x.title),["Lapt","LAPT·2","办公室电","全部·2"]);
assert.deepEqual(rows.map(x=>x.status),["在线","连接中","未连接","在线"]);
const tree=devices.DeviceSwitch({environments:envs,selected:"2",onSelect:id=>{selected=id}});
const tabs=tree.props.children[0].props.children;
assert.equal(tabs.length,5);
assert.equal(tabs[2].props.accessibilityState.selected,true);
tabs[2].props.onLongPress();assert.deepEqual(alert,["LAPTOP-Beta","连接中"]);
tabs[1].props.onPress();assert.equal(selected,"1");
tabs[2].props.onPress();assert.equal(selected,"2");
tabs[2].props.onPress();tabs[3].props.onPress();assert.deepEqual(retries,["2"]);
tabs[0].props.onPress();assert.equal(selected,null);
assert.equal(devices.projectDeviceName(envs,[envs[1],envs[1]],true),"LAPT·2");
assert.equal(devices.projectDeviceName(envs,[envs[0],envs[1]],true),"2 台");
assert.equal(devices.DeviceSwitch({environments:[],selected:null}),null);
console.log("PASS device selection by ID, disambiguation, status, long press, multi-host badge and no devices");
