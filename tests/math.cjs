// Check formula rendering defaults with the packaged settings store and renderer.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {JSDOM}=require(process.env.JSDOM);
const {window:w}=new JSDOM('<!doctype html><html><body><main></main></body></html>',{url:'https://example.invalid',pretendToBeVisual:true});
for(const key of ['window','document','localStorage','HTMLElement','Element','Node','SVGElement','MutationObserver','getComputedStyle','location','CustomEvent','AbortController','NodeFilter','requestAnimationFrame','cancelAnimationFrame','self','navigator','DOMParser','Range','KeyboardEvent','Event','MouseEvent','ClipboardEvent'])global[key]=w[key]||global[key];
global.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}};
w.ResizeObserver=global.ResizeObserver;
w.matchMedia=global.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
const [folder,mode='fresh']=process.argv.slice(2);
const stored={language:'zh-CN',mathRenderingEnabled:mode==='on'};
const writes=[];
if(mode==='respect')w.localStorage.setItem('t3.math.defaultOn.v1','1');
(async()=>{
 const load=name=>import(pathToFileURL(path.join(folder,name)).href);
 const diff=await load('diffRendering-DymrpUg7.js');
 const db={
  getClientSettings:async()=>({...stored}),setClientSettings:async settings=>{writes.push(settings)},
  pickFolder:async()=>null,openExternal:async()=>true,openSystemSettings:async()=>true,
  showContextMenu:async()=>null,getRelayTelemetryEnabled:()=>false,getAppBranding:()=>null,
  getPreferredSystemLanguages:()=>['zh-CN'],getClientPlatform:()=>'linux',getSystemLocale:()=>'zh-CN',
  getPrimaryPasteEnabled:()=>false,getPathForFile:()=>'',getConnectionCatalog:async()=>({}),
  getLocalEnvironmentEnabled:()=>false,getDatabaseMigrationProgress:async()=>({}),
  restartAudioService:async()=>{},setNotificationBadge:async()=>{},onNotificationBadgeClear:()=>()=>{},
  revealWindow:async()=>{},getLocalEnvironmentBootstraps:()=>[],getLocalEnvironmentBearerToken:async()=>null,
  getHostEnvironmentId:async()=>null
 };
 w.desktopBridge=db;global.desktopBridge=db;
 diff.ut();
 await diff.pt();
 await new Promise(resolve=>setTimeout(resolve,30));
 const want= mode==='respect' ? false : true;
 assert.equal(diff.mt().mathRenderingEnabled,want,'hydrated math setting');
 assert.equal(w.localStorage.getItem('t3.math.defaultOn.v1'),'1','migration marker');
 if(mode==='fresh'){
  assert.equal(writes.length,1,'one settings write enables math');
  assert.equal(writes[0].mathRenderingEnabled,true);
  assert.equal(writes[0].language,'zh-CN');
 }else assert.equal(writes.length,0,'no settings write');
 const cm=await load('ChatMarkdown-DeMNfQ00.js');
 const X=diff.gR(),root=diff.lR().createRoot(w.document.querySelector('main'));
 const src='原来的简化目标函数为：\n\n\\[\nL_{\\mathrm{old}}\n=\n\\min_k d_3(k)+\\min_k d_6(k)\n\\]\n\n这里的 \\(d_3,d_6\\) 和 \\(X\\) 表示候选轨迹。\n\n选择偏差：\n\n\\[\nP(Y\\mid X,V_6=1)\\neq P(Y\\mid X)\n\\]';
 root.render(X.createElement(diff.st,null,X.createElement(cm.t,{text:src,cwd:'/tmp',renderInsights:true,
  previewMarkdownFences:true,isStreaming:false,streamingId:'m1',lineBreaks:false,skills:[],headingLevelOffset:2})));
 await new Promise(resolve=>setTimeout(resolve,700));
 const main=w.document.querySelector('main'),html=main.innerHTML,text=main.textContent;
 if(mode==='respect'){
  assert.ok(!html.includes('class="katex"'),'math stays off when the user turned it off');
  assert.ok(text.includes('\\min_k')&&text.includes('\\mathrm{old}'),'raw TeX remains');
 }else{
  assert.ok(html.includes('class="katex"'),'KaTeX output missing');
  assert.ok(html.includes('data-markdown-math="display"')&&html.includes('data-markdown-math="inline"'));
  assert.ok(!html.includes('<svg'),'SVG fallback should be replaced');
  assert.ok(!text.includes('\\min_k')&&text.includes('选择偏差'));
 }
 console.log('PASS',mode,'formula rendering, existing-profile default and math toggle');
 process.exit(0);
})().catch(e=>{console.error(e.stack||e);process.exit(1)});
