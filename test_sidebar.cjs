// Exercise the real sidebar functions with a synthetic T3 locale and device list.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname,name==='locale'?'common/i18n':'common/shared',name+'.js'),'utf8');
let notify, refreshes = 0, chosen;
const ctx = {
  document: {documentElement:{lang:'zh'}}, navigator:{language:'en-US'},
  window: new EventTarget(), Event,
  MutationObserver: class {constructor(fn){notify=fn} observe(){}},
  Q:{
    useSyncExternalStore(subscribe,get){return get()},
    useRef(){return {}}, useLayoutEffect(){},
    createElement(type,props,...children){return {type,props,children}},
  },
};
vm.runInNewContext(read('locale')+'\n'+read('machines')+'\nthis.lang=awLanguage;this.names=t3DeviceNames',ctx);
const storage=new Map();
ctx.window.localStorage={
  getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)
};
ctx.window.addEventListener('aw-language-change',()=>refreshes++);
const lang=ctx.lang;
assert.equal(lang.locale(),'zh-CN');
assert.equal(lang.t('记忆管理'),'记忆管理');
const pairs=[['b','LAPTOP-AB12CDEF'],['a','Studio-pc'],['c','DESKTOP-AB12CDEF'],['d','Studio-pc'],['e','研发机器一号']];
const devices=rows=>ctx.t3MachineMap(new Map(rows),new Map(),['a'],'a');
const machines=devices(pairs), again=devices(pairs.slice().reverse());
assert.equal(machines.get('a').short,'Stud');
assert.equal(machines.get('b').short,'LAPT');
assert.equal(machines.get('e').short,'研发机器');
assert.equal(new Set([...machines.values()].map(d=>d.short)).size,pairs.length);
for(const [id] of pairs) assert.equal(machines.get(id).short,again.get(id).short);
const strip=()=>ctx.T3MachineStrip({filter:{machines,id:null,choose:id=>chosen=id},clear(){}});
assert.equal(strip().children[0].children[1].children[0],'全部');
const device=strip().children[1];
assert.ok(device.props.title.includes(pairs[0][1]));
assert.ok(device.props['aria-label'].includes(pairs[0][1]));
assert.ok(device.props.onContextMenu && device.props.onKeyDown);
assert.equal(machines.get('d').short,'Stud·2');
ctx.names.save('b','  随身电脑二号  ');
const alias=devices(pairs).get('b');
assert.equal(alias.short,'随身电脑');
assert.ok(ctx.t3MachineTitle(alias).includes('LAPTOP-AB12CDEF'));
assert.equal(devices(pairs).get('a').short,'Stud');
ctx.names.save('b','');
assert.equal(devices(pairs).get('b').short,'LAPT');
device.props.onClick();
assert.equal(chosen,'b');
lang.use('en');
assert.equal(strip().children[0].children[1].children[0],'All');
assert.equal(lang.t('记忆管理'),'Memory');
assert.equal(lang.t('科研知识'),'Research knowledge');
assert.equal(lang.t('实验结论'),'Experimental findings');
assert.equal(lang.t('Agent 额度'),'Agent quotas');
lang.use('auto');
assert.equal(lang.locale(),'zh-CN');
ctx.document.documentElement.lang='en-US';
notify();
assert.equal(lang.locale(),'en');
lang.use('zh-CN');
notify();
assert.equal(lang.locale(),'zh-CN');
assert.equal(refreshes,4);
console.log('PASS localized sidebar, stable compact labels, full device identity');
