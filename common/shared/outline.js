// The preview virtualizes rows. Use the same Markdown parser and chunk indices as
// its built-in Find, then address each heading by its ordinal within that row.
const tmHeadingSelector='h1,h2,h3,h4,h5,h6';
function tmOutlineRows(chunk,index,definitions,footnotes,math){
 const text=chunk.text;
 if(text.length>131072||!/#(?=[ \t\r\n]|$)|^[ \t>]*[=-]+[ \t]*\r?$/m.test(text))return [];
 const md=bt(text,index,definitions,footnotes);
 const extensions=md.footnotesMode==='omit-seeded'?ui:md.footnotesMode==='omit'?li:fi;
 const tree=gt(st(md.text),{math,breaks:false,escapeHtml:false,insights:false,extensions});
 const result=[];
 function label(n){
  if(n.type==='text')return n.value;
  if(n.tagName==='img')return n.properties?.alt||'';
  if(n.tagName==='br')return ' ';
  if(n.tagName==='svg')return n.properties?.ariaLabel||'';
  return (n.children||[]).map(label).join('');
 }
 let ordinal=0;
 function walk(n){
  if(n.type==='element'&&/^h[1-6]$/.test(n.tagName)){
   const title=label(n).replace(/\s+/gu,' ').trim();
   const order=ordinal++;
   if(title)result.push({title,index,order,level:Number(n.tagName[1])});
  }else for(const child of n.children||[])walk(child)
 }
 walk(tree);
 return result
}

function tmActiveHeading(rows,root,list){
 const state=list?.getState?.();
 if(!root||!state||!rows.length)return -1;
 const top=root.getBoundingClientRect().top+32;
 // Start at the last heading before the virtual viewport, then refine inside it.
 let low=0,high=rows.length;
 while(low<high){
  const mid=(low+high)>>1;
  if(rows[mid].index<state.start)low=mid+1;else high=mid
 }
 let current=low-1,index=-1,headings;
 for(let i=low;i<rows.length;i++){
  const row=rows[i];
  if(row.index!==index){
   index=row.index;
   const el=root.querySelector('[data-markdown-find-row="'+index+'"]');
   if(!el||el.getBoundingClientRect().top>top)break;
   headings=el.querySelectorAll(tmHeadingSelector)
  }
  const h=headings[row.order];
  if(!h||h.getBoundingClientRect().top>top)break;
  current=i
 }
 return current
}

// Bind the loaded chunks to the actual scroll container, even for title-less files.
const tmPreviewChunks=new WeakMap();
function tmPreviewSource(node){
 for(let parent=node;parent;parent=parent.parentElement){
  const chunks=tmPreviewChunks.get(parent);
  if(chunks)return chunks
 }
}
function TmOutline({root,list,chunks,math,definitions,footnotes,line,request}){
 const h=X.createElement, L=awMdLabel;
 const [rows,replace]=X.useState([]),[open,toggle]=X.useState(false),[query,filter]=X.useState('');
 const [current,mark]=X.useState(-1),[error,warn]=X.useState(false);
 const selected=X.useRef(null),bar=X.useRef(null),input=X.useRef(null),button=X.useRef(null),ticket=X.useRef(0);
 X.useEffect(()=>{
  const el=root.current;
  if(!el)return;
  tmPreviewChunks.set(el,chunks);
  return()=>tmPreviewChunks.delete(el)
 },[root,chunks]);
 // A chat link can target any line. Keep the reader and reveal the matching
 // block, falling back to its virtual row for ambiguous or formatted text.
 const revealed=X.useRef(null);
 X.useEffect(()=>{
  if(!line||line<2||!chunks.length||!list.current)return;
  const id=JSON.stringify([request,line]);
  if(revealed.current===id)return;
  let offset=line-1,index=0,stop=false;
  while(index<chunks.length-1){
   const length=chunks[index].text.split('\n').length;
   if(offset<length)break;
   offset-=length;index++
  }
  const normalize=s=>s.replace(/^[\s>#-]+/,'').replace(/[\s*_~`]/g,'');
  const match=normalize(chunks[index].text.split('\n')[offset]||'');
  async function reveal(){
   await new Promise(requestAnimationFrame);
   if(stop||!list.current)return;
   await list.current.scrollToIndex({index,viewPosition:0,animated:false});
   for(let n=0;n<12&&!stop;n++){
    await new Promise(requestAnimationFrame);
    if(stop)return;
    const el=root.current?.querySelector('[data-markdown-find-row="'+index+'"]');
    if(!el)continue;
    revealed.current=id;
    const nodes=match?Array.from(el.querySelectorAll(tmHeadingSelector+',p,li,tr,pre')).filter(e=>normalize(e.textContent)===match):[];
    if(nodes.length===1)nodes[0].scrollIntoView({block:'start',behavior:'instant',container:'nearest'});
    return
   }
  }
  reveal().catch(()=>{});
  return()=>{stop=true}
 },[request,line,root,list,chunks]);
 X.useEffect(()=>{
  let timer,index=0;
  selected.current=null;warn(false);
  const found=[];
  function scan(){
   const start=performance.now();
   while(index<chunks.length){
    const i=index++;
    // Malformed chunks cannot disable reading, editing or other chapters.
    try{found.push(...tmOutlineRows(chunks[i],i,definitions,footnotes,math))}
    catch{continue}
    if(performance.now()-start>7&&index<chunks.length){timer=setTimeout(scan,1);return}
   }
   replace(found);
   if(!found.length)toggle(false)
  }
  scan();
  return()=>{clearTimeout(timer);ticket.current++}
 },[chunks,math,definitions,footnotes]);
 X.useLayoutEffect(()=>{
  const el=root.current;
  if(!el||!rows.length)return;
  let frame;
  function update(){
   if(!frame)frame=requestAnimationFrame(()=>{
    frame=0;
    const pick=selected.current;
    if(pick&&pick.heading.isConnected&&Math.abs(pick.heading.getBoundingClientRect().top-pick.top)<2)return;
    selected.current=null;
    mark(tmActiveHeading(rows,el,list.current))
   })
  }
  const resize=new ResizeObserver(()=>{
   bar.current?.style.setProperty('--outline-height',Math.max(92,el.clientHeight-14)+'px');
   update()
  });
  resize.observe(el);
  el.addEventListener('scroll',update,true);
  update();
  return()=>{el.removeEventListener('scroll',update,true);resize.disconnect();cancelAnimationFrame(frame)}
 },[rows,root,list]);
 function close(restore=false){
  toggle(false);filter('');
  if(restore)button.current?.focus({preventScroll:true})
 }
 X.useLayoutEffect(()=>{
  if(!open)return;
  input.current?.focus({preventScroll:true});
  bar.current?.querySelector('[aria-current="location"]')?.scrollIntoView({block:'nearest',container:'nearest'});
  function outside(e){if(!bar.current?.contains(e.target))close()}
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('focusin',outside,true);
  return()=>{
   document.removeEventListener('pointerdown',outside,true);
   document.removeEventListener('focusin',outside,true)
  }
 },[open]);
 async function jump(i){
  const row=rows[i],api=list.current;
  if(!row||!api)return;
  close(true);warn(false);
  const id=++ticket.current;
  try{
   await api.scrollToIndex({index:row.index,viewPosition:0,animated:false});
   for(let n=0;n<15;n++){
    await new Promise(requestAnimationFrame);
    if(ticket.current!==id)return;
    const el=root.current?.querySelector('[data-markdown-find-row="'+row.index+'"]');
    const heading=el?.querySelectorAll(tmHeadingSelector)[row.order];
    if(!heading)continue;
    heading.scrollIntoView({block:'start',behavior:'instant',container:'nearest'});
    selected.current={heading,top:heading.getBoundingClientRect().top};
    mark(i);
    if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
     heading.animate?.([{backgroundColor:'color-mix(in srgb, currentColor 12%, transparent)'},{backgroundColor:'transparent'}],{duration:950});
    return
   }
  }catch{}
  if(ticket.current===id)warn(true)
 }
 if(!rows.length)return null;
 const term=query.trim().toLowerCase();
 const visible=open?rows.map((row,i)=>i).filter(i=>rows[i].title.toLowerCase().includes(term)):[];
 const depth=open?rows.reduce((level,row)=>Math.min(level,row.level),6):1;
 function keys(ev){
  if(!open||ev.nativeEvent.isComposing)return;
  ev.stopPropagation();
  if(ev.key==='Escape'){ev.preventDefault();close(true);return}
  if(ev.key==='Enter'&&ev.target===input.current){ev.preventDefault();if(visible.length)void jump(visible[0]);return}
  if(!['ArrowUp','ArrowDown'].includes(ev.key))return;
  ev.preventDefault();
  const items=Array.from(bar.current.querySelectorAll('.tm-section'));
  const pos=items.indexOf(ev.target);
  (ev.key==='ArrowDown'?(items[pos+1]||input.current):(pos<0?items.at(-1):items[pos-1]||input.current))?.focus()
 }
 function icon(path){
  return h('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:path}))
 }
 const title=L('目录','Contents');
 function step(delta,label){
  return h('button',{type:'button',title:label,'aria-label':label,disabled:!rows[current+delta],onClick:()=>jump(current+delta)},icon(delta<0?'M6 15l6-6 6 6':'M6 9l6 6 6-6'))
 }
 return h('nav',{className:'tm-outline',ref:bar,'aria-label':title,onKeyDown:keys},
  h('button',{type:'button',className:'tm-contents','aria-expanded':open,onClick:()=>open?close():toggle(true)},
   icon('M4 6h.1M4 12h.1M4 18h.1M8 6h12M8 12h9M8 18h12'),h('strong',null,title),
   h('span',{title:rows[current]?.title},error?L('跳转失败，请重试','Could not jump. Retry.'):rows[current]?.title||L('文档开头','Document start')),
   h('small',null,(current>=0?(current+1)+' / ':'')+rows.length)),
  step(-1,L('上一节','Previous section')),step(1,L('下一节','Next section')),
  open&&h('div',{className:'tm-chapters'},
   h('input',{type:'search',ref:input,placeholder:L('搜索标题','Search headings'),'aria-label':L('搜索标题','Search headings'),value:query,onChange:e=>filter(e.target.value)}),
   h('div',{className:'tm-sections',key:query},visible.length?visible.map(i=>{
    const row=rows[i];
    return h('button',{type:'button',className:'tm-section',key:i,title:row.title,
     'aria-current':i===current?'location':undefined,style:{paddingInlineStart:12+14*(row.level-depth)},onClick:()=>jump(i)},
     h('span',null,row.title))
   }):h('p',{role:'status'},L('没有匹配的标题','No matching headings')))))
}
