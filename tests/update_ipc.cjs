// The renderer may request a fixed action only. Confirmation and the reviewed
// revision come from the main process, never a renderer-supplied command.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const commands=[];
let handle,approved=false;
const frame={url:'t3code://app/settings/about'},event={senderFrame:frame,sender:{mainFrame:frame,isDestroyed:()=>false}};
const main={
 ipcMain:{handle(channel,fn){assert.equal(channel,'aw-personal-update');handle=fn}},
 dialog:{showMessageBox:async()=>({response:approved?1:0})},
 BrowserWindow:{fromWebContents:()=>({})}
};
const env={TP_PYTHON:process.execPath,TP_UPDATE_ENTRY:require.resolve('../deploy.py'),TP_RUNNING_BUILD:'demo'};
const mock={execFile(file,args,options,done){
 assert.equal(file,env.TP_PYTHON);
 assert.equal(options.shell,undefined);
 commands.push(args);
 done(null,JSON.stringify({tip:'a'.repeat(40),available:true,version:'1.0.1',previous:'old'}))
}};
vm.runInNewContext(fs.readFileSync('common/shared/update-ipc.cjs','utf8'),{
 process:{env},require:key=>key==='electron'?main:key==='node:child_process'?mock:require(key)
});
(async()=>{
 assert.equal((await handle({...event,senderFrame:{...frame}},'status')).error,'forbidden');
 assert.equal((await handle(event,'shell')).error,'forbidden');
 assert.equal((await handle(event,'install')).error,'changed');
 assert.equal(commands.length,0);
 assert.equal((await handle(event,'check')).running,'demo');
 assert((await handle(event,'install')).cancelled);
 assert.equal(commands.length,1);
 approved=true;
 await handle(event,'install','zh');
 assert.deepEqual(Array.from(commands[1].slice(-3)),['panel-install','--expected','a'.repeat(40)]);
 await handle(event,'rollback');
 assert.deepEqual(Array.from(commands[2].slice(-3)),['panel-rollback','--expected','old']);
 console.log('PASS desktop updater IPC scope, confirmation, argument isolation and cancellation');
})().catch(e=>{console.error(e);process.exitCode=1});
