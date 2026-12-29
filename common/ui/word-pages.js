// The same page/canvas contract as PdfViewer, with the local writer painting the page.
// Keep the paper boxes in the DOM for continuous scrolling and cross-page
// review. Only the viewport and its neighbours need backing canvases.
function AwWordPages({engine='wps',pages,loadPage,onFailure,en,tools}) {
  const h=l.createElement, view=l.useRef(null), nav=l.useRef(null)
  const [current,setCurrent]=l.useState(1),[percent,setPercent]=l.useState(null)
  const io=l.useRef(null)
  l.useLayoutEffect(()=>{io.current={loadPage,onFailure}})
  const paper=l.useMemo(()=>pages.map((_,i)=>h('div',{key:i,'data-t3-page':i+1,
    'aria-label':en?'Page '+(i+1):'第 '+(i+1)+' 页',
    style:{background:'white',margin:'0 auto 12px',boxShadow:'0 1px 4px #0002'}})),[pages,en])

  l.useLayoutEffect(()=>{
    const root=view.current, boxes=Array.from(root.children)
    const revision=Symbol(engine), format=engine+'-png', resident=new Map(), hashes=new Map(), pending=new Map()
    let wanted=[],dead=false,painting=false,frame=0,serial=Promise.resolve()
    let scale=1,fit=true,top=[],pixels=0,jump=null
    root.tdrPdfVersion=revision
    function failed(){
      if(dead)return
      dead=true
      io.current.onFailure()
    }
    // Share a single RPC queue between display and background review checks.
    // The digest cache retains no page bytes, canvases or document handles.
    function read(n) {
      if(pending.has(n))return pending.get(n)
      const job=serial.then(async()=>{
        if(dead)return
        const bytes=await io.current.loadPage(n)
        if(dead)return
        if(!bytes?.byteLength)throw Error('Word page unavailable')
        const digest=await crypto.subtle.digest('SHA-256',bytes)
        const hash=Array.from(new Uint8Array(digest)).join('-')
        if(hashes.has(n)&&hashes.get(n)!==hash)throw Error('Word page changed')
        hashes.set(n,hash)
        return bytes
      }).finally(()=>pending.delete(n))
      pending.set(n,job)
      serial=job.catch(failed)
      return job
    }
    root.tdrCheckWordPage=async stamp=>{
      if(dead||stamp?.format!==format||stamp.pages!==pages.length||
         !Number.isInteger(stamp.page)||stamp.page<1||stamp.page>pages.length)return false
      const n=stamp.page
      if(stamp.width!==pages[n-1][0]||stamp.height!==pages[n-1][1])return false
      try{
        if(!hashes.has(n))await read(n)
        return !dead&&typeof stamp.hash==='string'&&stamp.hash===hashes.get(n)
      }catch{return false}
    }
    function release(i){
      const canvas=resident.get(i)
      delete canvas.tdrPdfVersion
      delete canvas.tdrWordSnapshot
      canvas.width=canvas.height=0
      canvas.remove()
      resident.delete(i)
    }
    async function paint(){
      if(painting||dead)return
      painting=true
      try{
        while(!dead){
          const i=wanted.find(index=>!resident.has(index))
          if(i===undefined)return
          const n=i+1, bytes=await read(n)
          if(dead||!wanted.includes(i))continue
          const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
          try{
            if(dead||!wanted.includes(i))continue
            const [width,height]=pages[i]
            const stamp={format,page:n,pages:pages.length,width,height,hash:hashes.get(n)}
            const canvas=document.createElement('canvas')
            const ratio=Math.min(1,Math.sqrt(pixels/(image.width*image.height)))
            canvas.width=Math.max(1,Math.round(image.width*ratio))
            canvas.height=Math.max(1,Math.round(image.height*ratio))
            canvas.style.cssText='display:block;width:100%;height:100%'
            canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
            canvas.tdrWordSnapshot=()=>stamp
            canvas.tdrPdfVersion=revision
            resident.set(i,canvas)
            boxes[i].append(canvas)
          }finally{image.close()}
        }
      }catch{failed()}
      finally{painting=false}
    }
    function indexAt(y){
      let i=0
      while(i+1<top.length&&top[i+1]<=y)i++
      return i
    }
    function update(){
      frame=0
      if(dead||!top.length)return
      const y=root.scrollTop, first=indexAt(y+8)
      const last=indexAt(y+root.clientHeight)
      // Near the bottom a requested page may not fit at the very top.
      // Keep the requested page until the user actually scrolls.
      if(jump?.offset!==y)jump=null
      setCurrent(jump?.number??first+1)
      wanted=[]
      for(let i=first;i<=last;i++)wanted.push(i)
      if(last+1<pages.length)wanted.push(last+1)
      if(first>0)wanted.push(first-1)
      // A zoomed-out window may contain many short sheets. Bound all
      // backing stores together and allow small changes without repainting.
      pixels=Math.min(4000000,24000000/wanted.length)
      for(const [i,canvas] of resident)
        if(!wanted.includes(i)||canvas.width*canvas.height>pixels*1.25)release(i)
      paint()
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(update)}
    const widest=Math.max(...pages.map(([width])=>width))
    function resize(next){
      if(dead||!root.clientWidth)return
      const i=indexAt(root.scrollTop+8)
      const anchor=top.length?(root.scrollTop+8-top[i])/scale:0
      const center=(root.scrollLeft+root.clientWidth/2)/root.scrollWidth
      scale=fit?Math.max(1,root.clientWidth-28)/widest:next
      let height=8
      top=pages.map(([width,h],index)=>{
        const box=boxes[index],y=height
        box.style.width=Math.max(1,Math.round(width*scale))+'px'
        const pageHeight=Math.max(1,Math.round(h*scale))
        box.style.height=pageHeight+'px'
        height+=pageHeight+12
        return y
      })
      root.scrollTop=top[i]-8+anchor*scale
      root.scrollLeft=fit?0:center*root.scrollWidth-root.clientWidth/2
      setPercent(fit?null:Math.round(scale*75))
      schedule()
    }
    nav.current={
      jump:n=>{
        if(top[n-1]==null)return
        root.scrollTop=top[n-1]-8
        jump={number:n,offset:root.scrollTop}
        schedule()
      },
      zoom:delta=>{fit=delta===0;resize(Math.max(25,Math.min(300,Math.round(scale*75)+delta))/75)}
    }
    const observer=new ResizeObserver(()=>resize(scale))
    observer.observe(root)
    root.addEventListener('scroll',schedule)
    resize(scale)
    return ()=>{
      dead=true
      nav.current=null
      observer.disconnect()
      root.removeEventListener('scroll',schedule)
      cancelAnimationFrame(frame)
      delete root.tdrPdfVersion
      delete root.tdrCheckWordPage
      for(const i of resident.keys())release(i)
    }
  },[pages,engine])
  const button=(label,text,fn,disabled=false)=>h('button',{
    type:'button',className:'rounded px-1.5 py-1 hover:bg-muted disabled:opacity-40',
    title:label,'aria-label':label,disabled,onClick:fn},text)
  const fitLabel=en?'Fit width':'适合宽度'
  return h(l.Fragment,null,
    h('div',{className:'flex shrink-0 flex-wrap items-center gap-1 border-b px-2 py-1 text-xs'},
      tools,
      button(en?'Previous page':'上一页','‹',()=>nav.current?.jump(current-1),current<=1),
      h('input',{key:current,type:'number',min:1,max:pages.length,defaultValue:current,
        'aria-label':en?'Page number':'页码',className:'rounded border bg-transparent text-center',style:{width:'3.8em'},
        onKeyDown:e=>{
          if(e.key==='Enter'){e.preventDefault();e.stopPropagation();e.currentTarget.blur()}
          if(e.key==='Escape'){e.currentTarget.value=current;e.currentTarget.blur()}
        },
        onBlur:e=>{
          const n=e.target.valueAsNumber
          if(Number.isInteger(n)&&n>=1&&n<=pages.length)nav.current?.jump(n)
          else e.target.value=current
        }}),
      '/ '+pages.length,
      button(en?'Next page':'下一页','›',()=>nav.current?.jump(current+1),current>=pages.length),
      button(en?'Zoom out':'缩小','−',()=>nav.current?.zoom(-10),percent===25),
      button(fitLabel,percent===null?fitLabel:percent+'%',()=>nav.current?.zoom(0)),
      button(en?'Zoom in':'放大','+',()=>nav.current?.zoom(10),percent===300)),
    h('div',{ref:view,'data-tdr-pdf':'',tabIndex:0,'aria-label':en?'Word pages':'Word 页面',
      className:'min-h-0 min-w-0 flex-1 overflow-auto bg-muted/50',
      style:{padding:'8px',overflowAnchor:'none',scrollbarGutter:'stable'}},paper))
}
