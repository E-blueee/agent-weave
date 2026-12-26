const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../common/ui/continuation.mjs'), 'utf8');
const turn = new Function('localCtxModeFile', 'localProjectMemoryCall',
  source.slice(source.indexOf('function localMemoryFilePolicy('), source.indexOf('function localMemoryEffect(')) +
  '\nreturn localProjectMemoryTurn;');

(async () => {
  let calls = 0;
  const read = async () => { calls++; return {text:'demo note'}; };
  const input = text => ({message:{text},threadId:'example',providerThread:{},modelSelection:{instanceId:'test'}});
  const request = input('先复核目录。（把这一条加入项目记忆中）');
  for (const mode of ['native', 'review']) {
    const run = turn(async () => mode, read);
    assert.equal(await run(input('检查目录')), '');
    assert.match(await run(request), /除非用户明确要求写文件/);
  }
  assert.equal(calls, 0);
  const team = turn(async () => 'team', read);
  assert.equal(await team(input('/remember demo')), '');
  assert.equal(await team({...request,restartContinuationOfRunId:'prior'}), '');
  assert.equal(calls, 0);
  assert.equal(await team(input('检查目录')), 'demo note');
  assert.match(await team(request), /^demo note\n.*AGENTS\.md、MEMORY\.md.*已有项目指令/);
  assert.match(await team(input('please remember to run tests')), /explicitly requests a file edit/);
  for (const unavailable of [async () => ({}), async () => { throw Error('offline'); }]) {
    const run = turn(async () => 'team', unavailable);
    assert.match(await run(request), /T3 记忆/);
    assert.equal(await run(input('检查目录')), '');
  }
  console.log('PASS memory file guidance, disabled retrieval, offline service, commands and normal turns');
})().catch(error => { console.error(error); process.exitCode = 1; });
