// Offline checks using two synthetic devices. No desktop, provider or network calls.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const load = name => fs.readFileSync(__dirname+"/../src/"+name+".js","utf8");
const ctx = vm.createContext({
  window:{}, navigator:{language:"en"},
  Q:{lazy(){},Component:class{}},
  vK:g=>g.memberProjects.map(p=>p.environmentId+":"+p.id)
});
vm.runInContext(["locale","machines","archive","reader"].map(load).join("\n")+"\n"+
  load("picker").replace("import.meta.url","null").replace("window.T3FileReference=Launcher","window.safe=safe"),ctx);
const p = (env,id)=>({environmentId:env,id,workspaceRoot:"/"+id,archived:false});
const group = (key,...items)=>({...items[0],projectKey:key,memberProjects:items,memberProjectRefs:items});
const a=p("a","docs"), b=p("b","docs"), c={...p("b","old"),archived:true};
const groups=[group("pair",a,b),group("old",c)];
const data={projectGroups:groups,projects:[a,b,c],environmentLabelById:new Map(),projectScopeItems:[]};
const scoped=ctx.t3MachineScope(data,"b","a");
assert.equal(scoped.projectGroups[0].memberProjects.length,1);
assert.equal(scoped.projectGroups[0].environmentId,"b");
assert.equal(groups[0].memberProjects.length,2);
assert.deepEqual([...ctx.workspaceArchiveScope(scoped.projectGroups,null)],["b:docs"]);
assert.equal(ctx.workspaceArchiveMenu(groups[0],()=>false).length,0);
assert.equal(ctx.workspaceArchiveMenu(groups[1],()=>true).length,0);
assert.equal(ctx.workspaceArchiveMenu(groups[0],()=>true)[0].label,"Archive workspace…");
vm.runInContext('awLanguage.use("zh-CN")',Object.assign(ctx,{Event:class{},window:{...ctx.window,dispatchEvent(){}}}));
assert.equal(ctx.workspaceArchiveMenu(groups[0],()=>true)[0].label,"归档工作区…");
for(const path of ["../x","/root","a/../b",".ssh/id_rsa","a/.env.dev","a/b.pem","a\\b","C:/x","a/.git/config","a/./b","a/secret.key","a/\u202ereport"])
  assert.equal(ctx.window.safe(path),false,path);
assert.equal(ctx.window.safe("notes/示例.md"),true);
const block={tagName:"P",innerText:"hello",textContent:"hello",closest(){return null}};
const row=ctx.tmLocate("one\nhello",[{text:"one"},{text:"hello"}],1,block);
assert.equal(row.start,4);
assert.equal(row.raw,"hello");
const same=ctx.tmLocate("hello\nhello",[{text:"hello\nhello"}],0,block);
assert.ok(same.chunk);
console.log("Device scope, archive, access, i18n, file paths and paragraph targeting passed");
