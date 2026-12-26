"use strict";
const zh=location.hash!=="#en",t=(cn,en)=>zh?cn:en;
document.documentElement.lang=zh?"zh":"en";
const el=selector=>document.querySelector(selector);
const statusBox=el("#status"), toolbar=el("header"),notes=el("#notes");
const retry=el("#reload"),prev=el("#prev"),next=el("#next");
prev.setAttribute("aria-label",t("上一页","Previous slide"));
next.setAttribute("aria-label",t("下一页","Next slide"));
retry.textContent=t("重新加载","Reload");
retry.onclick=()=>location.reload();
let worker,seq=0,index=0,target=null,running=false,stopped=false;
const pages=[],visible=new Set(),pending=new Map();
function close(){
  stopped=true;
  worker?.terminate();
  for(const waiter of pending.values()) waiter.finish(null);
  pending.clear();
}
function fail(message){
  if(stopped)return;
  close();
  toolbar.hidden=true;
  el("main").replaceChildren();
  statusBox.hidden=false;
  statusBox.textContent=message;
  retry.hidden=false;
}
window.addEventListener("pagehide",close);
function call(method,input,transfer=[]) {
  return new Promise((resolve,reject)=>{
    const id=++seq;
    const timeout=setTimeout(()=>fail(t("预览超时，请重新加载或使用其他应用打开。","Preview timed out. Reload or open in another app.")),45000);
    pending.set(id,{finish:msg=>{
      clearTimeout(timeout);
      pending.delete(id);
      if(msg?.ok)resolve(msg.value);
      else reject(Error("Slide rendering failed"));
    }});
    worker.postMessage({id,method,input},transfer);
  });
}
async function rasterize({asset,blob,size}) {
  const url=URL.createObjectURL(blob);
  try {
    const img=new Image();
    img.src=url;
    await img.decode();
    const w=size?.width||img.naturalWidth,h=size?.height||img.naturalHeight;
    const scale=Math.min(1,1800/Math.max(w,h));
    return {asset,bitmap:await createImageBitmap(img,{resizeWidth:Math.max(1,Math.round(w*scale)),resizeHeight:Math.max(1,Math.round(h*scale))})};
  } catch { return {asset}; }
  finally { URL.revokeObjectURL(url); }
}
async function render(i){
  const p=pages[i];
  const scale=Math.min(2048/Math.max(p.width,p.height),Math.sqrt(2500000/(p.width*p.height)));
  const args={index:i,density:scale};
  let picture=await call("paint",args);
  if(picture.kind!=="painted")throw Error();
  if(picture.vectors.length) {
    picture.bitmap.close();
    const vectors=[];
    for(const request of picture.vectors) vectors.push(await rasterize(request));
    await call("vectors",vectors,vectors.flatMap(v=>v.bitmap?[v.bitmap]:[]));
    picture=await call("paint",args);
    if(picture.kind!=="painted")throw Error();
  }
  const bitmap=picture.bitmap;
  try {
    if(stopped||!visible.has(i)) return;
    const canvas=document.createElement("canvas");
    canvas.width=bitmap.width;
    canvas.height=bitmap.height;
    canvas.getContext("2d").drawImage(bitmap,0,0);
    p.figure.replaceChildren(canvas);
    p.canvas=canvas;
  } finally {bitmap.close()}
}
// Render sequentially. Off-screen slides keep their dimensions, not their pixels.
async function schedule(){
  if(running||stopped)return;
  running=true;
  try {
    while(!stopped) {
      const targets=Array.from(visible).filter(i=>!pages[i].canvas&&!pages[i].failed);
      if(!targets.length)return;
      const i=targets.sort((a,b)=>Math.abs(a-index)-Math.abs(b-index))[0];
      try{ await render(i) }
      catch{
        pages[i].failed=true;
        pages[i].figure.textContent=t("本页无法渲染","Unable to display slide");
      }
    }
  } finally {running=false}
}
function indicator(){
  if(!pages.length)return;
  const center=window.innerHeight*.25;
  const ids=Array.from(visible);
  if(ids.length)index=ids.reduce((a,b)=>{
    const distance=i=>{const r=pages[i].section.getBoundingClientRect();return Math.max(0,r.top-center,center-r.bottom)};
    return distance(a)<=distance(b)?a:b;
  });
  if(target!==null)index=target;
  else if(window.scrollY<3)index=0;
  else if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3)index=pages.length-1;
  el("#pages").textContent=(index+1)+" / "+pages.length;
  const old=document.querySelector("section[aria-current]");
  if(old!==pages[index].section){
    old?.removeAttribute("aria-current");
    pages[index].section.setAttribute("aria-current","page");
  }
  prev.disabled=index===0;
  next.disabled=index===pages.length-1;
}
// At the end of a short deck several slides share the same scroll position.
// Keep the selected page until the user scrolls again.
function jump(delta){
  if(!pages[index+delta])return;
  target=index+delta;
  pages[target].section.scrollIntoView({block:"start"});
  indicator();
}
for(const event of ["touchmove","wheel","keydown"])addEventListener(event,()=>{target=null},{passive:true});
prev.onclick=()=>jump(-1);
next.onclick=()=>jump(1);
function show(slides) {
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) {
      const i=Number(entry.target.dataset.id),p=pages[i];
      if(entry.isIntersecting)visible.add(i);
      else {
        visible.delete(i);
        if(p.canvas){p.canvas.width=p.canvas.height=0;p.canvas.remove();p.canvas=null}
      }
    }
    indicator();schedule();
  },{rootMargin:"80px 0px"});
  for (const [i,slide] of slides.entries()){
    const {width,height}=slide;
    if(!(width>0&&height>0&&Number.isFinite(width+height)))throw Error();
    const section=document.createElement("section"),label=document.createElement("label"),figure=document.createElement("figure");
    label.textContent=t("第 "+(i+1)+" 页","Slide "+(i+1))+(slide.hidden?t(" · 已隐藏"," · Hidden"):"");
    figure.dataset.id=String(i);
    figure.style.aspectRatio=width+" / "+height;
    figure.textContent="…";
    section.append(label,figure);
    if(slide.notes){
      notes.hidden=false;
      const article=document.createElement("article");
      article.textContent=slide.notes;
      article.hidden=true;
      section.append(article);
    }
    pages.push({section,figure,width,height});
    el("main").append(section);
    observer.observe(figure);
  }
  let showNotes=false;
  notes.textContent=t("显示备注","Show notes");
  notes.onclick=()=>{
    showNotes=!showNotes;
    for (const a of document.querySelectorAll("article"))a.hidden=!showNotes;
    notes.textContent=showNotes?t("隐藏备注","Hide notes"):t("显示备注","Show notes");
    jump(0);
  };
  statusBox.hidden=true;
  toolbar.hidden=false;
  addEventListener("scroll",indicator,{passive:true});
  indicator();
}
async function openDeck(){
  statusBox.textContent=t("正在读取幻灯片…","Opening slides…");
  const response=await fetch("/slides.pptx",{cache:"no-store"});
  if(response.status===413)return fail(t("演示文稿过大。预览最多支持 64 MB、500 页，解压后不超过 256 MB。","Preview limit: 64 MB, 500 slides and 256 MB uncompressed."));
  if(!response.ok)throw Error();
  const bytes=await response.arrayBuffer();
  worker=new Worker("/assets/presentation.worker-v-nwFV9a.js",{type:"module"});
  worker.onerror=()=>fail(t("无法启动预览，请更新 Android 系统 WebView 或使用其他应用打开。","Cannot start the viewer. Update Android System WebView or open in another app."));
  worker.onmessage=({data})=>pending.get(data.id)?.finish(data);
  const slides=await call("open",{bytes},[bytes]);
  if(!slides?.length||slides.length>500)throw Error();
  show(slides);
}
openDeck().catch(()=>fail(t("无法预览，请确认文件是完整、未加密的 PPTX。","Cannot preview. Check that this is a complete, unencrypted PPTX file.")));
