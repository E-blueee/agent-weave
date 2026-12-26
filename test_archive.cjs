// Check settings scope and machine filters without writing to a user's T3 data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname,'common/shared',name+'.js'),'utf8');
const ctx = { window:{}, yK:p=>p.environmentId+':'+p.projectId };
vm.runInNewContext(source('archive').replace('export function WorkspaceArchive','function WorkspaceArchive')
  + '\n' + source('machines'),ctx);
const members = ['local','remote'].map((environmentId,i)=>({
  id:'same-id', environmentId, workspaceRoot:'/demo/'+environmentId,
  archivedAt:i ? '2026-01-01T00:00:00Z' : null
}));
const refs = members.map(p=>({projectId:p.id,environmentId:p.environmentId}));
const project = {projectKey:'demo',memberProjects:members,memberProjectRefs:refs};
const groups = [project,{...project,isScratch:true}];
const environmentIds = ['local','remote'];
const list = scope => ctx.workspaceSettingsGroups(groups,{environmentIds,...scope});
const both = list({});
assert.equal(both.length,2);
for (const g of both) {
  const i = Number(g.archived);
  assert.equal(g.memberProjects.length,1);
  assert.equal(g.memberProjects[0],members[i]);
  assert.equal(ctx.yK(g.memberProjectRefs[0]),ctx.yK(refs[i]));
}
for (const kind of ['project','checkout']) {
  const subset = list({kind,members:[refs[1]]});
  assert.equal(subset.length,1);
  assert.equal(subset[0].archived,true);
  assert.equal(subset[0].workspaceRoot,'/demo/remote');
}
assert.equal(list({environmentIds:['local']})[0].archived,false);
assert.equal(list({environmentIds:[]}).length,0);
const data = {projectGroups:[project],projects:members,environmentLabelById:new Map(),projectScopeItems:[]};
assert.equal(ctx.t3MachineScope(data,'remote','local').projectGroups[0].archived,true);
assert.equal(members.length,2);
console.log('PASS workspace archive scope, mixed groups and machine filter');
