// Exercise the actual React components and pointer listeners on a virtualized fixture.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const src=name=>readFileSync('common/'+name,'utf8');
const tick=()=>new Promise(requestAnimationFrame);
const until=async test=>{
 for(let i=0;i<80;i++){if(test())return;await tick()}
 throw Error('timeout '+test)
};
module.exports=async function(w,X,app){
 const d=w.document,q=s=>d.querySelector(s),h=X.createElement,Rn=X;
 if(!w.PointerEvent){
  class PointerEvent extends w.MouseEvent{
   constructor(type,init={}){
    super(type,init);
    Object.defineProperties(this,{pointerId:{value:init.pointerId??1},isPrimary:{value:init.isPrimary??true}})
   }
  }
  w.PointerEvent=PointerEvent
 }
 const AW_PERSONAL_LOG='Test';
 const panel=eval(src('shared/update-panel.js')+'\nAwPersonalUpdates');
 const version='1.2.3-0123456789',next='1.3.0-1234567890',calls=[];
 w.awWorkspaceLanguage=()=> 'zh';
 w.awPersonalUpdate=async op=>{
  calls.push(op);
  return {running:version,previous:'1.2.2-aaaaaaaaaa',git:true,platform:'windows',channel:'main',
    ...(op==='check-dev'?{available:true,target:'dev',version:'1.4.0-dev.1'}:{}),
    current:op==='install'?next:version,...(op==='check'?{available:true,version:'1.3.0',changes:'Example <style>'}:{})}
 };
 app.render(h(panel));
 await until(()=>q('.awu-buttons button')&&!q('.awu-buttons button').disabled);
 assert(q('.awu').textContent.includes('当前运行'));
 assert(q('.awu-channel').textContent.includes('正式版 · main'));
 q('.awu-buttons button').click();
 await until(()=>q('.awu-buttons')?.children.length===3);
 assert(!q('.awu style'));
 q('.awu-primary').click();
 await until(()=>q('.awu').textContent.includes('下次启动'));
 assert.deepEqual(calls,['status','check','install']);
 q('.awu-buttons button:last-child').click();
 await until(()=>calls.at(-1)==='rollback'&&!q('.awu').textContent.includes('下次启动')&&!q('.awu-buttons button').disabled);
 q('.awu-channel button').click();
 await until(()=>calls.at(-1)==='check-dev'&&q('.awu-primary')?.textContent.includes('切换渠道并安装'));
 assert.match(q('.awu').textContent,/开发版 · dev/);
 assert.match(q('.awu-primary').textContent,/切换渠道并安装/);
 q('.awu-channel button').click();
 await until(()=>calls.at(-1)==='status'&&!q('.awu').textContent.includes('切换渠道并安装'));
 assert.doesNotMatch(q('.awu').textContent,/切换渠道并安装/);
 const readingHook=eval(src('shared/reader.js')+'\nuseTmReading');
 function Mode({request}){
  const [read,change]=readingHook(JSON.stringify(['file.md',request]));
  return h('button',{onClick:()=>change(!read)},read?'read':'edit')
 }
 app.render(h(Mode,{request:7}));
 await until(()=>q('main').textContent==='read');
 q('main button').click();
 await until(()=>q('main').textContent==='edit');
 app.render(h(Mode,{request:8}));
 await until(()=>q('main').textContent==='read');
 const composer={current:null},tt=()=>composer;
 const chunks=[{text:'Opening'},{text:'Middle'},{text:'Closing'}];
 const tmPreviewSource=()=>chunks;
 const DocBar=eval(src('ui/FilePreviewPanel-8.js')+'\nT3DocBar');
 const ctrl=new Map();
 Object.assign(w.HTMLElement.prototype,{
  setPointerCapture(id){ctrl.set(id,this)},hasPointerCapture(id){return ctrl.get(id)===this},
  releasePointerCapture(id){ctrl.delete(id)}
 });
 const box=(top,height)=>({left:0,top,right:500,bottom:top+height,width:500,height});
 w.Range.prototype.getBoundingClientRect=()=>box(70,20);
 w.Range.prototype.getClientRects=()=>[box(70,20)];
 const thread={threadId:'sample',environmentId:'here'};
 app.render(h('div',{id:'review'},h(DocBar,{path:'doc.md',source:'Opening\nMiddle\nClosing',thread}),
     h('div',{id:'scroll',style:{overflowY:'auto'}})));
 await until(()=>q('.tdr-mode'));
 const root=q('#review'),scroll=q('#scroll');
 Object.defineProperties(scroll,{scrollHeight:{value:900},clientHeight:{value:300}});
 root.getClientRects=()=>[box(0,340)];
 root.getBoundingClientRect=()=>box(0,340);
 q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
 scroll.getBoundingClientRect=()=>box(40,300);
 const page=i=>{
  const row=d.createElement('div');row.setAttribute('data-markdown-find-row',String(i));
  row.textContent=chunks[i].text;row.getBoundingClientRect=()=>box(40,300);
  scroll.replaceChildren(row);return row
 };
 const pointer=(el,type,x,y)=>el.dispatchEvent(new w.PointerEvent('pointer'+type,{
  isPrimary:true,button:0,pointerId:9,bubbles:true,cancelable:true,clientX:x,clientY:y}));
 const click=(el,x,y)=>{pointer(el,'down',x,y);pointer(el,'up',x,y)};
 q('.tdr-mode').click();
 const start=page(0);
 click(start,22,65);
 assert.equal(ctrl.size,0);
 scroll.scrollTop=600;scroll.dispatchEvent(new w.Event('scroll'));
 const end=page(2);
 click(end,390,220);
 assert.equal(q('.tdr-editor').hidden,false);
 assert.match(q('.tdr-info').textContent,/1–3/);
 const input=q('.tdr-input');input.value='test';input.dispatchEvent(new w.Event('input'));
 q('.tdr-save').click();
 page(1);await until(()=>q('.tdr-box'));
 const last=page(2);scroll.scrollTop=400;
 pointer(last,'down',390,290);pointer(root,'move',20,42);
 await tick();await tick();
 assert(scroll.scrollTop<400);
 root.dispatchEvent(new w.WheelEvent('wheel',{deltaY:-300,bubbles:true,cancelable:true}));
 assert(scroll.scrollTop<100);
 page(0);pointer(root,'up',20,65);
 assert.match(q('.tdr-info').textContent,/1–3/);
 assert.equal(ctrl.size,0);
 q('.tdr-x').click();
 click(page(0),12,70);
 root.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert(!q('.tdr-stage').disabled);
 assert.equal(q('.tdr-mode').getAttribute('aria-pressed'),'false');
 assert(!root.classList.contains('tdr-active'));
 assert(q('.tdr-mode').textContent.includes('提出修改要求'));
 assert.match(q('.tdr-count').textContent,/批注 1/);
 assert.equal(q('.tdr-editor').hidden,true);
 assert.equal(q('.tdr-layer').children.length,0);
 console.log('PASS update controls, Markdown reopen, virtual scrollbar, wheel, edge scroll, reverse spans, cancel, single-Escape exit');

 const [revision,bindWordPage,checkWordPage]=eval(src('ui/review-revision.js')+src('ui/pdf-review.js')+'\n[tdrSourceRevision,tdrBindWordPage,tdrCheckWordPage]');
 const bytes=Uint8Array.of(37,80,68,70).buffer;
 const pending=revision(bytes);
 structuredClone(bytes,{transfer:[bytes]});
 const pdfVersion=await pending;
 assert.equal(pdfVersion,await revision(Uint8Array.of(37,80,68,70).buffer));
 const nextVersion=await revision(Uint8Array.of(37,80,68,70,45).buffer);
 assert.notEqual(pdfVersion,nextVersion);
 const sent=[];
 composer.current={attachmentLimitFor:()=>({maxBytes:100000}),getAttachmentTargetKey:()=>1,
   submitDocReview:async (...args)=>sent.push(args)};
 const file='D:/示例/稿件.PDF';
 app.render(h('div',{id:'review'},h(DocBar,{path:file,thread,key:'pdf'}),
     h('div',{id:'scroll',style:{overflowY:'auto'},'data-tdr-pdf':''})));
 await until(()=>q('[data-tdr-pdf]')&&q('.tdr-mode'));
 q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
 scroll.tdrPdfVersion=pdfVersion;
 const canvas=d.createElement('canvas'),pdfPage=d.createElement('div');
 const originalContext=w.HTMLCanvasElement.prototype.getContext;
 let crop;
 w.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},drawImage(...args){crop=args}});
 pdfPage.dataset.t3Page='2';pdfPage.getBoundingClientRect=()=>box(40,300);
 const layer=d.createElement('div');
 layer.textContent='Example';layer.getBoundingClientRect=()=>box(70,20);
 pdfPage.append(canvas,layer);scroll.replaceChildren(pdfPage);
 const dragPdf=()=>{pointer(layer,'down',450,190);pointer(root,'up',0,55)};
 q('.tdr-mode').click();
 dragPdf();assert(q('.tdr-editor').hidden);
 canvas.tdrPdfVersion=pdfVersion;
 dragPdf();assert.match(q('.tdr-info').textContent,/第 2 页/);
 w.HTMLCanvasElement.prototype.getContext=originalContext;
 assert.equal(crop[0],canvas);
 assert.deepEqual(crop.slice(1,5),[0,7.5,270,67.5]);
 const field=q('.tdr-input');
 field.value='revise';field.dispatchEvent(new w.Event('input'));q('.tdr-save').click();
 scroll.replaceChildren();await until(()=>!q('.tdr-box'));
 scroll.append(pdfPage);await until(()=>q('.tdr-box'));
 q('.tdr-count').click();
 q('.tdr-check input').click();
 q('.tdr-count').click();
 scroll.tdrPdfVersion=nextVersion;
 q('.tdr-stage').click();
 await until(()=>q('.tdr-tip').textContent.includes('文档已刷新'));
 assert.equal(sent.length,0);
 scroll.tdrPdfVersion=pdfVersion;
 q('.tdr-stage').click();
 await until(()=>sent.length===1);
 const [owner,submitted,prompt]=sent[0];
 assert.equal(sent[0][3],null);
 assert.equal(owner,thread);assert.equal(submitted,file);
 assert.match(prompt,/\.tex/);
 const note=JSON.parse(prompt.split('\n')[3]);
 assert.equal(note.位置,'第 2 页');assert.equal(note.意见,'revise');
 assert.equal(note.选区摘录,'Example');
 assert.deepEqual(note.左上至右下,['0%','5%','90%','50%']);
 console.log('PASS PDF readiness, virtual pages, reverse selection, revision guard and review dispatch');

 // A page break is part of one selection. Check ordered regions and the
 // actual images passed to the composite, including a virtualized start.
 {
  const proto=w.HTMLCanvasElement.prototype,originalBlob=proto.toBlob;
  const captions=[];
  proto.getContext=function(){return {
   fillRect(){},scale(){},fillText(text){captions.push(text)},
   drawImage:image=>{this.drawnFrom=image.pageId??image.drawnFrom}
  }};
  proto.toBlob=done=>done(new Blob(['test'],{type:'image/png'}));
  const current=()=>[...w.t3DocReview.sessions.get(JSON.stringify(['here','sample'])).values()][0];
  const show=async(path,layout)=>{
   const pdf=h('div',{'data-tdr-pdf':'',style:{overflowY:'auto'}});
   app.render(h('div',{id:'review'},h(DocBar,{path,thread,key:path+layout}),
    path.endsWith('.pdf')?pdf:h('div',{'data-aw-word':'wps','data-tdr-office':''},pdf)));
   await until(()=>q('[data-tdr-pdf]')&&q('.tdr-mode')&&current().path===path);
   q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
   const viewer=q('[data-tdr-pdf]');
   viewer.getBoundingClientRect=()=>box(40,300);
   viewer.tdrPdfVersion=layout;
   if(q('[data-aw-word]'))q('[data-aw-word]').tdrReviewBytes=Uint8Array.of(1,2,3).buffer;
   viewer.replaceChildren();
   q('.tdr-mode').click();
   return viewer
  };
  const place=(viewer,index,top)=>{
   const page=d.createElement('div'),canvas=d.createElement('canvas');
   canvas.pageId=index;canvas.tdrPdfVersion=viewer.tdrPdfVersion;
   canvas.tdrWordSnapshot=()=>({page:index});
   page.dataset.t3Page=String(index);page.getBoundingClientRect=()=>box(top,140);
   page.append(canvas);viewer.append(page);return page
  };
  const save=()=>{
   assert.equal(q('.tdr-editor').hidden,false);
   q('.tdr-input').value='跨页';q('.tdr-input').dispatchEvent(new w.Event('input'));q('.tdr-save').click()
  };
  const viewer=await show('pages.pdf','v1');
  const first=place(viewer,1,40),second=place(viewer,2,200);
  pointer(first,'down',50,110);pointer(root,'move',450,270);
  await until(()=>d.querySelectorAll('.tdr-box').length===2);
  pointer(root,'up',450,270);save();
  const payload=await current().prepare(()=>true);
  const multi=JSON.parse(payload.summary.split('\n')[3]);
  assert.equal(multi.位置,'第 1–2 页');
  assert.deepEqual(multi.分页选区,[
   {页码:1,左上至右下:['10%','50%','90%','100%']},
   {页码:2,左上至右下:['10%','0%','90%','50%']}
  ]);
  assert.deepEqual(payload.snapshot[0].pagePics.map(p=>p.drawnFrom),[1,2]);
  assert.deepEqual(captions,['#1    第 1 页','#1    第 2 页']);
  assert(payload.img?.size);
  current().complete(payload.snapshot);q('.tdr-mode').click();
  second.dataset.t3Page='3';
  pointer(first,'down',50,110);pointer(root,'up',450,270);
  assert(q('.tdr-editor').hidden);assert.match(q('.tdr-tip').textContent,/第 2 页未就绪/);
  second.dataset.t3Page='9';
  pointer(first,'down',50,110);pointer(root,'up',450,270);
  assert(q('.tdr-editor').hidden);assert.match(q('.tdr-tip').textContent,/最多框选 8 页/);
  second.dataset.t3Page='2';
  pointer(first,'down',50,110);
  first.getBoundingClientRect=()=>box(-200,140);
  first.querySelector('canvas').width=0;
  pointer(root,'up',450,270);save();
  assert.deepEqual((await current().prepare(()=>true)).snapshot[0].pagePics.map(p=>p.drawnFrom),[1,2]);
  const word=await show('pages.doc','v2');
  const third=place(word,3,200);
  click(third,450,270);third.remove();
  place(word,2,200);
  const a=place(word,1,40);
  click(a,50,110);save();
  const reverse=(await current().prepare(()=>true)).snapshot[0];
  assert.deepEqual(reverse.wordPages.map(s=>s.page),[1,2,3]);
  assert.deepEqual(reverse.pagePics.map(p=>p.drawnFrom),[1,2,3]);
  assert.deepEqual(reverse.regions[1].rect,[.1,0,.9,1]);
  const checked=[];
  word.tdrPdfVersion='v3';
  word.tdrCheckWordPage=async stamp=>{checked.push(stamp.page);return stamp.page!==2};
  await assert.rejects(current().prepare(()=>true),/排版已变化/);
  assert.deepEqual(checked,[1,2]);
  assert.equal(current().status().notes,1);
  app.render(h('div',{id:'review'}));
  await until(()=>!q('.tdr-mode'));
  proto.getContext=originalContext;proto.toBlob=originalBlob;
  console.log('PASS cross-page PDF/Word, reverse pinned drag, virtualized start, snapshots, page labels, gaps and changed middle page')
 }

 app.render(h('div',{id:'review'},h(DocBar,{path:'D:/示例/稿件.DOCX',thread,key:'docx'}),
     h('div',{id:'office',style:{overflowY:'auto'},'data-tdr-office':''})));
 await until(()=>q('[data-tdr-office]')&&q('.tdr-mode'));
 const docxRoot=q('#review'),office=q('#office');
 Object.defineProperties(office,{scrollHeight:{value:900},clientHeight:{value:300}});
 office.getBoundingClientRect=()=>box(40,300);
 docxRoot.getClientRects=()=>[box(0,340)];
 docxRoot.getBoundingClientRect=()=>box(0,340);
 q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
 const docCanvas=d.createElement('canvas');docCanvas.width=600;docCanvas.height=1200;
 let docCrop;
 w.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},drawImage(...args){docCrop=args}});
 const docPage=d.createElement('div');docPage.dataset.t3Page='1';
 docPage.getBoundingClientRect=()=>({left:60,top:40-office.scrollTop,right:360,bottom:640-office.scrollTop,width:300,height:600});
 const docText=d.createElement('span');docText.textContent='Docx paragraph';
 docText.getBoundingClientRect=()=>({left:80,top:80-office.scrollTop,right:300,bottom:100-office.scrollTop,width:220,height:20});
 docPage.append(docCanvas,docText);office.replaceChildren(docPage);
 office.tdrReviewBytes=Uint8Array.of(80,75,0,17).buffer;
 office.tdrReviewVersion='stable-original';
 office.scrollTop=0;office.dispatchEvent(new w.Event('scroll'));
 q('.tdr-mode').click();
 pointer(docText,'down',100,70);pointer(docxRoot,'up',100,70);
 assert.equal(q('.tdr-editor').hidden,true);
 assert.match(q('.tdr-hint').textContent,/起点已固定/);
 assert.equal(ctrl.size,0);
 office.scrollTop=200;office.dispatchEvent(new w.Event('scroll'));
 pointer(docPage,'down',300,300);pointer(docxRoot,'up',300,300);
 assert.equal(q('.tdr-editor').hidden,false);
 assert.match(q('.tdr-info').textContent,/第 1 页/);
 assert.equal(docCrop[0],docCanvas);
 assert.ok(Math.abs(docCrop[1]-80)<1&&Math.abs(docCrop[2]-60)<1&&Math.abs(docCrop[3]-400)<1&&Math.abs(docCrop[4]-860)<1,docCrop);
 q('.tdr-input').value='改这段';q('.tdr-input').dispatchEvent(new w.Event('input'));q('.tdr-save').click();
 await until(()=>q('.tdr-count').textContent.includes('批注 1'));
 office.scrollTop=0;office.dispatchEvent(new w.Event('scroll'));
 pointer(docPage,'down',100,80);pointer(docxRoot,'move',280,200);
 const wheel=new w.WheelEvent('wheel',{deltaY:120,clientX:280,clientY:200,bubbles:true,cancelable:true});
 docxRoot.dispatchEvent(wheel);
 assert.equal(wheel.defaultPrevented,true);
 assert.equal(office.scrollTop,120);
 office.dispatchEvent(new w.Event('scroll'));
 await tick();
 pointer(docxRoot,'up',280,200);
 assert.equal(q('.tdr-editor').hidden,false);
 assert.match(q('.tdr-info').textContent,/第 1 页/);
 q('.tdr-x').click();
 office.scrollTop=0;office.dispatchEvent(new w.Event('scroll'));
 pointer(docPage,'down',120,90);pointer(docxRoot,'move',200,330);
 await tick();await tick();await tick();
 assert(office.scrollTop>0);
 pointer(docxRoot,'up',200,330);
 assert.equal(q('.tdr-editor').hidden,false);
 assert.match(q('.tdr-info').textContent,/第 1 页/);
 q('.tdr-x').click();
 q('.tdr-mode').click();
 w.HTMLCanvasElement.prototype.getContext=originalContext;
 console.log('PASS DOCX pinned start, scrollbar scroll, wheel drag, edge auto-scroll and cropped region');

 // The bar appears before the new Office worker result. Repacked bytes can
 // change even for the same source. A changed original must still be blocked.
 const closePreview=async()=>{
   app.render(h('div',{id:'review'}));
   await until(()=>!q('.tdr-mode'));
 };
 const showOffice=async()=>{
   app.render(h('div',{id:'review'},h(DocBar,{path:'D:/示例/稿件.DOCX',thread,key:'docx'}),
       h('div',{'data-tdr-office':''})));
   await until(()=>q('[data-tdr-office]')&&q('.tdr-mode'));
   return q('[data-tdr-office]')
 };
 const session=()=>[...w.t3DocReview.sessions.get(JSON.stringify(['here','sample'])).values()][0];
 q('.tdr-count').click();q('.tdr-check input').click();q('.tdr-count').click();
 await closePreview();
 const officeAgain=await showOffice();
 const pendingOffice=session().prepare(()=>true);
 officeAgain.tdrReviewBytes=Uint8Array.of(80,75,0,24).buffer;
 officeAgain.tdrReviewVersion='stable-original';
 assert.match((await pendingOffice).summary,/改这段/);
 officeAgain.tdrReviewVersion='changed-original';
 await assert.rejects(session().prepare(()=>true),/文档已刷新/);
 assert.equal(session().status().notes,1);
 console.log('PASS delayed Office readiness, repacked preview and changed original');

 // Converted Word uses the PDF canvas revision for geometry, but the Word path for edits.
 const wordFile='D:/示例/测试.doc';
 const showWord=()=>app.render(h('div',{id:'review'},h(DocBar,{path:wordFile,thread,key:'doc'}),
    h('div',{'data-aw-word':'wps','data-tdr-office':''},h('div',{'data-tdr-pdf':''}))));
 showWord();
 await until(()=>q('[data-aw-word] [data-tdr-pdf]')&&q('.tdr-mode'));
 const preview=q('[data-tdr-pdf]');
 q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
 q('[data-aw-word]').tdrReviewBytes=Uint8Array.of(1,2,3).buffer;
 preview.tdrPdfVersion=nextVersion;
 preview.append(pdfPage);
 w.HTMLCanvasElement.prototype.getContext=function(){
   return {fillRect(){},drawImage(){},getImageData:()=>({data:Uint8ClampedArray.of(this.pixel,2,3,255)})}
 };
 canvas.pixel=41;
 const viewport={scale:1.25,width:150,height:75,rotation:0};
 bindWordPage(canvas,3,2,viewport,2);
 q('.tdr-mode').click();
 dragPdf();assert(q('.tdr-editor').hidden);
 canvas.tdrPdfVersion=nextVersion;
 const wordBytes=q('[data-aw-word]').tdrReviewBytes;
 delete q('[data-aw-word]').tdrReviewBytes;
 dragPdf();assert(q('.tdr-editor').hidden);
 q('[data-aw-word]').tdrReviewBytes=wordBytes;
 dragPdf();assert.match(q('.tdr-info').textContent,/第 2 页/);
 q('.tdr-input').value='revise';q('.tdr-input').dispatchEvent(new w.Event('input'));q('.tdr-save').click();
 q('.tdr-count').click();q('.tdr-check input').click();q('.tdr-count').click();
 preview.tdrPdfVersion=pdfVersion;
 q('.tdr-stage').click();
 await until(()=>q('.tdr-tip').textContent.includes('排版已变化'));
 assert.equal(sent.length,1);
 // Reopen the same file with a different temporary PDF revision. Page 2
 // isn't visible and must be checked at its original zoom and pixel ratio.
 app.render(h('div',{id:'review'}));
 await until(()=>!q('.tdr-mode'));
 showWord();
 await until(()=>q('[data-aw-word] [data-tdr-pdf]')&&q('.tdr-mode'));
 const fresh=q('[data-tdr-pdf]');
 let renders=0,pixel=42;
 const reopened={numPages:3,async getPage(index){
   assert.equal(index,2);
   return {
     getViewport({scale}){assert.equal(scale,viewport.scale);return viewport},
     render(options){
       assert.deepEqual(options.transform,[2,0,0,2,0,0]);
       assert.equal(options.canvas.width,300);
       assert.equal(options.canvas.height,150);
       options.canvas.pixel=pixel;renders++;
       return {promise:Promise.resolve()}
     }
   }
 }};
 fresh.tdrCheckWordPage=stamp=>checkWordPage(reopened,stamp);
 q('[data-aw-word]').tdrReviewBytes=Uint8Array.of(1,2,3).buffer;
 const waiting=session().prepare(()=>true);
 await tick();
 fresh.tdrPdfVersion=pdfVersion;
 pixel=41;
 assert.match((await waiting).summary,/revise/);
 assert.equal(renders,1);
 pixel=42;renders=0;
 q('[data-aw-word]').tdrReviewBytes=Uint8Array.of(1,2,4).buffer;
 q('.tdr-stage').click();
 await until(()=>q('.tdr-tip').textContent.includes('文档已刷新'));
 assert.equal(renders,0);
 q('[data-aw-word]').tdrReviewBytes=Uint8Array.of(1,2,3).buffer;
 q('.tdr-stage').click();
 await until(()=>q('.tdr-tip').textContent.includes('排版已变化'));
 assert.equal(renders,1);
 assert.equal(sent.length,1);
 pixel=41;
 q('.tdr-stage').click();
 await until(()=>sent.length===2);
 assert.equal(renders,2);
 assert.equal(sent[1][1],wordFile);
 assert.match(sent[1][2],/Example/);
 w.HTMLCanvasElement.prototype.getContext=originalContext;
 console.log('PASS Word reopen, identical page with new PDF, changed source, changed pixels and stale canvas rejection');

 const threadSource=src('ui/ThreadRouteView-30.js');
 const tdrHelpers=eval('(function(){'+threadSource.slice(
   threadSource.indexOf('// Exposed by the real thread composer.'),
   threadSource.indexOf('function RxTools('))+ '\nreturn {tdrPrepareMerge,tdrAccepted,tdrSubmit}})()');
 const {tdrPrepareMerge,tdrAccepted,tdrSubmit}=tdrHelpers;
 app.render(h('div',{id:'review'},h(DocBar,{path:'merge.md',source:'Opening\nTarget\nClosing',thread}),
     h('div',{id:'scroll',style:{overflowY:'auto'}})));
 await until(()=>{
  const sessions=w.t3DocReview.sessions.get(JSON.stringify(['here','sample']));
  return sessions?.size===1&&[...sessions.values()][0].path==='merge.md'
 });
 const mergeRoot=q('#review'),mergeScroll=q('#scroll');
 mergeRoot.getClientRects=()=>[box(0,340)];
 mergeRoot.getBoundingClientRect=()=>box(0,340);
 q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
 mergeScroll.getBoundingClientRect=()=>box(40,300);
 const mergePage=()=>{
  const row=d.createElement('div');row.setAttribute('data-markdown-find-row','0');
  row.textContent='Opening\nTarget\nClosing';row.getBoundingClientRect=()=>box(40,300);
  mergeScroll.replaceChildren(row);return row
 };
 q('.tdr-mode').click();
 const mergeRow=mergePage();
 pointer(mergeRow,'down',30,70);pointer(mergeRoot,'move',180,120);pointer(mergeRoot,'up',180,120);
 await until(()=>!q('.tdr-editor').hidden);
 q('.tdr-input').value='改一下标题';q('.tdr-input').dispatchEvent(new w.Event('input'));
 q('.tdr-save').click();
 await until(()=>q('.tdr-count').textContent.includes('批注 1'));
 const group=w.t3DocReview.sessions.get(JSON.stringify(['here','sample']));
 assert(group&&group.size===1);
 const controller=[...group.values()][0];
 assert.equal(controller.path,'merge.md');
 assert.equal(controller.status().notes,1);
 const sendContext={selectedModelSelection:{instanceId:'pi',model:'gm'},providerAvailable:true,
   multipleModelSelections:null,answeringPendingUserInput:false,shownPendingApprovalIds:[]};
 composer.current={...composer.current,getSendContext:()=>sendContext,validateProviderInput:()=>true};
 const centralThread={id:'sample',environmentId:'here'};
 pointer(mergePage(),'down',30,70);pointer(mergeRoot,'move',140,100);pointer(mergeRoot,'up',140,100);
 await until(()=>!q('.tdr-editor').hidden);
 const draftBlocked=await tdrPrepareMerge(centralThread,'here','idle',0,composer.current,'请润色');
 assert.equal(draftBlocked.blocked,true);
 assert.match(q('.tdr-tip').textContent,/保存或取消当前批注/);
 q('.tdr-input').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.equal(q('.tdr-editor').hidden,true);
 assert.equal(controller.status().notes,1);
 assert.equal(controller.status().draft,false);
 assert.equal(q('.tdr-mode').getAttribute('aria-pressed'),'false');
 assert(!mergeRoot.classList.contains('tdr-active'));
 assert.match(q('.tdr-count').textContent,/批注 1/);
 assert.equal(q('.tdr-stage').hidden,false);
 assert.equal(q('.tdr-stage').disabled,false);
 const runningBlocked=await tdrPrepareMerge(centralThread,'here','running',0,composer.current,'请润色');
 assert.equal(runningBlocked.blocked,true);
 assert.match(q('.tdr-tip').textContent,/请等当前任务/);
 assert.equal(controller.claim(),true);
 const busyBlocked=await tdrPrepareMerge(centralThread,'here','idle',0,composer.current,'请润色');
 assert.equal(busyBlocked.blocked,true);
 assert.match(q('.tdr-tip').textContent,/批注正在提交/);
 controller.release();
 const trimmed=await tdrPrepareMerge(centralThread,'here','idle',0,composer.current,'  请润色这段  ');
 assert(!trimmed.blocked);
 assert.equal(trimmed.merged,'请润色这段\n\n'+trimmed.payload.summary);
 assert(trimmed.payload.summary.startsWith('【T3 文档批注】\n"merge.md"\n'));
 assert(trimmed.payload.summary.includes('"意见":"改一下标题"'));
 assert.equal(trimmed.payload.snapshot.length,1);
 trimmed.ticket.fail();
 assert.match(q('.tdr-tip').textContent,/批注已保留/);
 assert.equal(controller.status().notes,1);
 const emptyText=await tdrPrepareMerge(centralThread,'here','idle',0,composer.current,'   ');
 assert.equal(emptyText.merged,emptyText.payload.summary);
 emptyText.ticket.abort();
 const merged=await tdrPrepareMerge(centralThread,'here','idle',0,composer.current,'请润色这段');
 tdrAccepted(merged.ticket,'central-message');
 assert.equal(controller.status().notes,0);
 assert.equal(merged.ticket.id,'central-message');
 assert.equal(q('.tdr-mode').getAttribute('aria-pressed'),'false');
 assert(!mergeRoot.classList.contains('tdr-active'));
 assert.equal(q('.tdr-stage').hidden,true);
 assert.equal(q('.tdr-count').hidden,true);
 assert.match(q('.tdr-tip').textContent,/已提交给当前 Agent/);
 console.log('PASS side annotations merge into central send, blocked states and single-Escape exit from editor');

 const openDoc=async (path='a.md',source='Opening\nTarget\nClosing')=>{
   await closePreview();
   app.render(h('div',{id:'review'},h(DocBar,{path,source,thread}),
       h('div',{id:'scroll',style:{overflowY:'auto'}})));
   await until(()=>q('.tdr-mode'));
   q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
   q('#scroll').getBoundingClientRect=()=>box(40,300);
   return session()
 };
 const addNote=async msg=>{
   if(q('.tdr-mode').getAttribute('aria-pressed')==='false')q('.tdr-mode').click();
   const row=d.createElement('div');row.dataset.markdownFindRow='0';
   row.textContent='Opening';row.getBoundingClientRect=()=>box(40,300);
   q('#scroll').replaceChildren(row);
   pointer(row,'down',30,70);pointer(q('#review'),'move',180,120);pointer(q('#review'),'up',180,120);
   await until(()=>!q('.tdr-editor').hidden);
   q('.tdr-input').value=msg;q('.tdr-input').dispatchEvent(new w.Event('input'));q('.tdr-save').click()
 };
 await openDoc();
 await addNote('第一条');await addNote('第二条');
 let acknowledge;
 composer.current.submitDocReview=()=>new Promise(resolve=>{acknowledge=resolve});
 q('.tdr-stage').click();
 await until(()=>!!acknowledge);
 await openDoc('b.md');await addNote('另一个文档');
 const reopenedA=await openDoc();
 assert.equal(reopenedA.status().notes,2);
 assert(q('.tdr-stage').disabled);
 assert.equal(reopenedA.claim(),false);
 acknowledge('direct-id');
 await until(()=>q('.tdr-count').hidden);
 assert.equal(reopenedA.status().notes,0);
 assert.equal(reopenedA.status().busy,false);
 assert.equal((await openDoc('b.md')).status().notes,1);
 assert.equal((await openDoc()).status().notes,0);
 await addNote('失败后重试');
 composer.current.submitDocReview=async()=>{throw Error('发送失败')};
 q('.tdr-stage').click();
 await until(()=>q('.tdr-tip').textContent==='发送失败');
 assert.equal(session().status().notes,1);
 assert.equal(session().status().busy,false);

 const central=()=>tdrPrepareMerge(centralThread,'here','idle',0,composer.current,'请处理');
 const late=await central();
 assert.equal(session().status().busy,true);
 assert.equal((await central()).blocked,true);
 await openDoc('b.md');
 tdrAccepted(late.ticket,'central-id');
 assert.equal(session().status().notes,1);
 assert.equal((await openDoc()).status().notes,0);
 await addNote('这是一条新批注');
 tdrAccepted(late.ticket,'central-id');
 assert.equal(session().status().notes,1);
 const retry=await central();
 const backAgain=await openDoc();
 retry.ticket.fail();
 assert.match(q('.tdr-tip').textContent,/未发送成功/);
 assert.equal(backAgain.status().notes,1);
 assert.equal(backAgain.status().busy,false);
 const aborted=await central();
 aborted.ticket.abort();
 assert.equal(backAgain.status().notes,1);
 assert(!q('.tdr-stage').disabled);
 const directApi={...composer.current,hasPendingAttachments:()=>false};
 const afterSend=async(...args)=>{tdrAccepted(args[4].tdr,'ack');throw Error('post-send UI')};
 assert.equal(await tdrSubmit(directApi,afterSend,thread,'a.md','send',null),'ack');
 await assert.rejects(tdrSubmit(directApi,async()=>{},thread,'a.md','send',null),/未确认提交/);
 await openDoc('a.md',null);
 let dispatched=0;
 composer.current.submitDocReview=async()=>++dispatched;
 q('.tdr-stage').click();
 assert.match(q('.tdr-tip').textContent,/等待文档加载/);
 const other=await openDoc('b.md');
 await new Promise(resolve=>setTimeout(resolve,120));
 assert.equal(dispatched,0);
 assert.equal(other.status().notes,1);
 const restored=await openDoc();
 assert.equal(restored.status().notes,1);
 assert(!restored.status().busy);
 console.log('PASS multi-note dispatch, late acknowledgement, remount, failure, retry and other document isolation');
 // Pending edits survive a refresh. Never accept the stale frame just
 // because it is visible until a new set of Word pages has loaded.
 {
   const path='mixed.docx',requests=[];
   let reloads=0;
   const reload=()=>{reloads++};
   composer.current.submitDocReview=async (...args)=>{requests.push(args);return 'sent'};
   const show=async n=>{
     app.render(h('div',{id:'review'},h(DocBar,{path,thread,reload}),
       h('div',{'data-aw-word':'wps','data-tdr-office':'',key:n},h('div',{'data-tdr-pdf':''}))));
     await until(()=>q('[data-aw-word]')&&session().path===path&&!q('[data-aw-word]').tdrReviewBytes);
     q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
     q('[data-aw-word]').tdrReviewBytes=Uint8Array.of(80,75,n).buffer;
     const view=q('[data-tdr-pdf]');
     view.tdrPdfVersion=canvas.tdrPdfVersion=String(n);
     view.append(pdfPage);layer.textContent='Version '+n;
     w.HTMLCanvasElement.prototype.getContext=function(){
       return {fillRect(){},drawImage(){},getImageData:()=>({data:Uint8ClampedArray.of(n,2,3,255)})}
     };
     bindWordPage(canvas,3,2,viewport,2)
   };
   const save=msg=>{
     if(q('.tdr-mode').getAttribute('aria-pressed')==='false')q('.tdr-mode').click();
     dragPdf();assert(!q('.tdr-editor').hidden);
     q('.tdr-input').value=msg;q('.tdr-input').dispatchEvent(new w.Event('input'));q('.tdr-save').click()
   };
   const notify=()=>w.dispatchEvent(new w.CustomEvent('tdr-reload-preview',{
     detail:{key:JSON.stringify(['here','sample']),path}
   }));
   await show(1);save('old text');
   q('.tdr-count').click();q('.tdr-check input').click();q('.tdr-count').click();
   notify();assert.equal(reloads,1);
   q('.tdr-stage').click();
   await until(()=>!session().status().busy);
   assert.equal(requests.length,0);
   assert((await central()).blocked);
   assert.equal(session().status().notes,1);
   await show(2);save('new text');
   q('.tdr-stage').click();
   await until(()=>!session().status().busy);
   assert.equal(requests.length,0);
   assert.equal(session().status().notes,2);
   assert.equal(d.querySelectorAll('.tdr-issue').length,1);
   assert.match(q('.tdr-issue').textContent,/文档已刷新/);
   await openDoc('else.md');
   assert(!q('.tdr-issue'));assert(!session().status().drag);
   await show(2);
   assert.match(q('.tdr-count').textContent,/待核对 1/);
   assert.match(q('.tdr-issue').textContent,/文档已刷新/);
   assert.equal(d.querySelectorAll('.tdr-relocate').length,1);
   q('.tdr-valid').click();
   await until(()=>!session().status().busy);
   assert.equal(requests.length,1);assert.match(requests[0][2],/new text/);
   assert.doesNotMatch(requests[0][2],/old text/);
   assert.equal(session().status().notes,1);
   q('.tdr-relocate').click();
   const revisit=async()=>{
     await openDoc('else.md');
     assert(!session().status().drag);assert(!session().status().notes);
     await show(2);
     assert.match(q('.tdr-count').textContent,/待核对 1/);
   };
   await revisit();
   assert(session().status().drag);
   assert.equal(q('.tdr-mode').getAttribute('aria-pressed'),'true');
   assert(!q('.tdr-hint').hidden);assert.match(q('.tdr-hint').textContent,/重新框选第 1 条/);
   assert(q('.tdr-stage').hidden);
   assert((await central()).blocked);
   q('#review').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   await revisit();
   assert(!session().status().drag);
   assert.equal(q('.tdr-mode').getAttribute('aria-pressed'),'false');
   q('.tdr-count').click();q('.tdr-relocate').click();
   await revisit();
   pointer(layer,'down',450,190);pointer(root,'cancel',450,190);
   assert(!q('.tdr-hint').hidden);assert.match(q('.tdr-hint').textContent,/重新框选第 1 条/);
   dragPdf();
   assert.equal(q('.tdr-input').value,'old text');
   q('.tdr-x').click();
   assert.equal(session().status().notes,1);
   q('.tdr-count').click();q('.tdr-relocate').click();
   dragPdf();assert.equal(q('.tdr-input').value,'old text');
   await revisit();
   assert(session().status().draft);assert(!session().status().drag);
   assert.equal(q('.tdr-input').value,'old text');
   q('.tdr-save').click();assert.equal(session().status().notes,1);
   assert.doesNotMatch(q('.tdr-count').textContent,/待核对/);
   const fixed=await central();
   assert.match(fixed.payload.summary,/old text/);
   assert.match(fixed.payload.summary,/Version 2/);
   assert.doesNotMatch(fixed.payload.summary,/Version 1/);
   tdrAccepted(fixed.ticket,'fixed-id');
   assert.equal(session().status().notes,0);
   q('.tdr-mode').click();dragPdf();
   q('.tdr-input').value='草稿';q('.tdr-input').dispatchEvent(new w.Event('input'));
   notify();await show(3);
   assert.equal(reloads,2);
   assert.equal(q('.tdr-input').value,'草稿');
   q('.tdr-save').click();assert((await central()).blocked);
   // The saved target belongs to one note, even among several invalid ones.
   save('第二个目标');await show(4);
   assert((await central()).blocked);
   assert.equal(d.querySelectorAll('.tdr-relocate').length,2);
   d.querySelectorAll('.tdr-relocate')[1].click();
   await openDoc('else.md');await show(4);
   assert.match(q('.tdr-hint').textContent,/重新框选第 2 条/);
   dragPdf();assert.equal(q('.tdr-input').value,'第二个目标');
   q('.tdr-x').click();
   // A warning is a hint, not a permanent rejection. Restore revision 3
   // and check that only the first note still needs attention.
   await openDoc('else.md');await show(3);
   assert((await central()).blocked);
   assert.equal(d.querySelectorAll('.tdr-issue').length,1);
   assert.match(q('.tdr-issue').parentElement.textContent,/草稿/);
   w.HTMLCanvasElement.prototype.getContext=originalContext;
   console.log('PASS refresh barrier, stale selection, explicit partial send, resume/cancel relocation across documents, preserve pending editor')
 }
 {
   for(let i=1;i<=17;i++){
     const c=await openDoc('many-'+i+'.md'),initial=c.status().generation;
     await addNote('draft '+i);
     assert(c.status().generation>initial)
   }
   const c=await openDoc('many-1.md');
   assert.equal(c.status().notes,1);
   assert.match((await c.prepare(()=>true)).summary,/draft 1/);
   assert.equal((await openDoc('many-17.md')).status().notes,1);
   console.log('PASS no silent eviction after 17 annotated files')
 }
 {
   let loads=0;
   const path='late.md',reload=()=>++loads;
   const render=(epoch,pending,source='Opening\nTarget\nClosing')=>app.render(
     h('div',{id:'review'},h(DocBar,{path,thread,epoch,pending,source,reload}),
       h('div',{id:'scroll',style:{overflowY:'auto'}})));
   await closePreview();render(0,false);await until(()=>q('.tdr-mode'));
   q('.tdr-bar').getBoundingClientRect=()=>box(0,40);
   q('#scroll').getBoundingClientRect=()=>box(40,300);
   await addNote('one');
   const dispatch=target=>w.dispatchEvent(new w.CustomEvent('tdr-reload-preview',{
     detail:{key:JSON.stringify(['here','sample']),path:target}
   }));
   dispatch('other.md');assert.equal(loads,0);
   dispatch(path);assert.equal(loads,1);
   const current=session();
   await assert.rejects(current.prepare(()=>true),/更新预览/);
   render(1,true);await tick();await tick();
   await assert.rejects(current.prepare(()=>true),/更新预览/);
   render(1,false);await tick();await tick();
   const unchanged=await current.prepare(()=>true);
   assert.match(unchanged.summary,/one/);
   dispatch(path);render(2,false,'Changed');await tick();await tick();
   await assert.rejects(current.prepare(()=>true),/文档已刷新/);
   assert.equal(current.status().notes,1);
   console.log('PASS pending Markdown reload, unchanged source, changed revision and unrelated event')
 }
};
