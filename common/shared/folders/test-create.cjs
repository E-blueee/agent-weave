const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path')
const load=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const model=os=>Function(load('../../../'+os+'/folders.js')+'\n'+load('model.js')+'\n'+load('create.js')+
 ';return {mfCollect,mfParent:d=>mfPaths.parent(d),mfPlan,mfSubmit,mfProjectTitle}')()
const {mfCollect,mfParent,mfPlan,mfSubmit,mfProjectTitle}=model('windows')
const pick=['D:\\Lab\\项目','C:\\Data','D:\\Refs']
const old={workspaceRoot:'D:\\',environmentId:'win',id:'D',trackedFolders:[{path:'C:\\Already',name:'Already'}]}
const projects=[old,{...old,environmentId:'remote',workspaceRoot:pick[0]}]
let writes=[],opens=[],released=0,closed=0
const fake={env:'win',guard:()=>({[Symbol.dispose](){released++}}),id:()=>'new',title:path.win32.basename,
  create:async data=>{writes.push(data);return {_tag:'Success',value:{id:'new'}}},
  update:async data=>{writes.push(data);return {_tag:'Success'}},
  open:async id=>opens.push(id),close:()=>closed++,failure:()=> 'test failure'}
;(async()=>{
 assert.equal(mfParent('D:\\'),"")
 assert.equal(mfParent('D:\\Lab'),'D:\\')
 assert.equal(mfParent('D:\\Lab\\项目'),'D:\\Lab')
 let pending=mfCollect([],pick.slice(0,1)).paths
 const all=mfCollect(pending,[...pick.slice(1),'c:/data/'])
 assert.deepEqual(all.paths,pick)
 assert.ok(all.warning)
 const plan=mfPlan(all.paths,projects,'win')
 assert.equal(writes.length,0)
 await mfSubmit(plan,fake)
 assert.deepEqual(writes,[{environmentId:'win',input:{projectId:'new',title:'项目',
   workspaceRoot:pick[0],createWorkspaceRootIfMissing:false,defaultModelSelection:null,
   trackedFolders:[{path:pick[1],name:'Data'},{path:pick[2],name:'Refs'}]}}])
 old.title='现有项目'
 const append=mfPlan(['D:\\','C:\\Data','C:\\Already'],projects,'win')
 assert.equal(mfProjectTitle(append,fake,'新的名称'),'现有项目')
 await mfSubmit(append,fake,'新的名称')
 assert.deepEqual(writes[1],{environmentId:'win',input:{projectId:'D',
   trackFolders:[{path:'C:\\Data',name:'Data'}]}})
 await mfSubmit(mfPlan(['d:/'],projects,'win'),fake)
 assert.equal(writes.length,2)
 assert.deepEqual(opens,['new','D','D'])
 assert.ok(mfPlan([pick[0],'D:\\Lab'],projects,'win').error)
 assert.ok(mfPlan(['D:\\'],[{...old,archivedAt:123}],'win').error)
 await assert.rejects(mfSubmit(plan,{...fake,create:async()=>({_tag:'Failure'})}),/test failure/)
 assert.equal(released,4)
 assert.equal(closed,3)
 await assert.rejects(mfSubmit(plan,fake,'  '),/请输入项目名称/)
 assert.equal(writes.length,2)
 {
 const {mfParent,mfCollect,mfPlan,mfSubmit}=model('linux')
 assert.equal(mfParent('/home/demo/'),'/home')
 assert.equal(mfParent('/home'),'/')
 assert.equal(mfParent('/'),'')
 const linux=mfCollect([],['/home/demo','/srv/A','/srv/a','/srv/A/','C:/other','/srv/../etc'])
 assert.deepEqual(linux.paths,['/home/demo','/srv/A','/srv/a'])
 const planLinux=mfPlan(linux.paths,projects,'linux')
 assert.deepEqual(planLinux.input.trackedFolders,[{name:'A',path:'/srv/A'},{name:'a',path:'/srv/a'}])
 assert.ok(mfPlan(['/home/demo','/'],[],'linux').error)
 assert.ok(mfPlan(['/home/demo','/home'],[],'linux').error)
 assert.ok(mfPlan(['C:/other'],[],'linux').error)
 const previous={...old,environmentId:'linux',workspaceRoot:'/home/demo',trackedFolders:[{name:'A',path:'/srv/A'}]}
 const added=mfPlan(linux.paths,[previous],'linux')
 assert.deepEqual(added.change.input.trackFolders,[{name:'a',path:'/srv/a'}])
 console.log('PASS Linux native paths, case-sensitive duplicates, parent folders and incremental append')
 const linuxWrites=[]
 await mfSubmit(planLinux,{...fake,env:'linux',title:path.posix.basename,create:async data=>{
   linuxWrites.push(data);return {_tag:'Success',value:{id:'new'}}
 }})
 assert.equal(linuxWrites[0].input.title,'demo')
 assert.equal(linuxWrites[0].environmentId,'linux')
 }
 const switched=mfPlan([pick[1],pick[0]],projects,'win')
 assert.equal(mfProjectTitle(switched,fake,null),'Data')
 assert.equal(mfProjectTitle(switched,fake,'自定义'),'自定义')
 await mfSubmit(plan,fake,'  跨盘 · 课题 01  ')
 assert.deepEqual(writes[2].input,{...writes[0].input,title:'跨盘 · 课题 01'})
 console.log('PASS title defaults, custom Chinese title, whitespace validation, root switching, existing title retained')
 console.log('PASS multi-folder create is one request, explicit append, no duplicates, navigation, guard cleanup and failure handling')
})().catch(e=>{console.error(e);process.exitCode=1})
