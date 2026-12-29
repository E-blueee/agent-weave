// OfficeFilePreview's original component remains available for password prompts,
// oversized files, hosts without a converter, and other Office formats.
import {t as awReadWord} from './readBoundedDocument-CIbgiKab.js'
const awWordPdf = l.lazy(() => {
  const href = new URL('./PdfViewer-DVb1-JAg.css',import.meta.url).href
  if (![...document.styleSheets].some(s => s.href === href))
    document.head.append(Object.assign(document.createElement('link'),{rel:'stylesheet',href}))
  return import('./PdfViewer-4XCvnpxc.js')
})
function f(props) {
  if (!window.awWordPreview || (props.kind !== 'doc' && props.kind !== 'docx'))
    return l.createElement(awOriginalOffice,props)
  return l.createElement(awWord,{...props,key:JSON.stringify([props.src,props.kind,props.sizeBytes])})
}
function awWord(props) {
  const [mode,setMode] = l.useState('auto')
  // Unmount the old view before changing engines. A late page or URL must
  // never be attached to a different document, even on a rapid switch back.
  return l.createElement(awWordView,{...props,key:mode,mode,setMode})
}
function awWordView(props) {
  const [result,setResult] = l.useState(null)
  const {src,sizeBytes,kind,mode,setMode} = props
  const bridge = window.awWordPreview
  const direct = mode==='auto' && typeof bridge.page==='function'
  const en = document.documentElement.lang.startsWith('en')
  l.useEffect(() => {
    const controller = new AbortController()
    const id = crypto.randomUUID()
    let url, pending = false, live = false
    async function load() {
      const source = await awReadWord(src,controller.signal,50*1024*1024,
        {sizeBytes,cache:bridge.windows?'no-store':undefined})
      if (controller.signal.aborted) return
      pending = true
      const {pdf,engine,preferred,pages} = await bridge.convert(id,new Uint8Array(source),kind,direct?'pages':'pdf') || {}
      pending = false
      if (controller.signal.aborted) return
      if (direct && pages?.length) {
        live = true
        if (engine!=='wps' && engine!=='word') throw Error('conversion')
        setResult({id,source,engine,preferred,pages})
        return
      }
      if (!pdf?.byteLength) throw Error('conversion')
      url = URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}))
      setResult({url,source,engine,preferred})
    }
    load().catch(error => {
      if (controller.signal.aborted) return
      if (direct && (pending || error?.message==='conversion')) setMode('fallback')
      else setResult({error:true,large:error?.code==='document-too-large'})
    })
    return () => {
      controller.abort()
      if (pending || live) bridge.cancel(id)
      if (url) URL.revokeObjectURL(url)
    }
  },[src,sizeBytes,kind,direct,setMode])
  const notice = text => l.createElement('div',{className:'m-auto p-4 text-sm text-muted-foreground',role:'status'},text)
  const status = text => l.createElement('div',{role:'status',className:'shrink-0 px-3 py-1 text-xs text-muted-foreground'},text)
  const check = en ? 'Check the layout before selecting.' : '框选前请核对分页和字体。'
  if (result?.error) {
    if (kind === 'docx') return l.createElement(l.Fragment,null,
      status((en?'Built-in preview · ':'内置预览 · ')+check),l.createElement(awOriginalOffice,props))
    if (result.large) return notice(en?'DOC preview is limited to 50 MiB.':'DOC 预览上限为 50 MiB。')
    if (bridge.windows) return notice(en?'Cannot preview DOC. Check Microsoft Word or WPS Writer and document protection.':
      '无法预览 DOC。请确认文档未加密，且 Microsoft Word 或 WPS 文字已安装并完成首次启动。')
    return notice(en?'Cannot preview DOC. Check the WPS preview adapter or LibreOffice Writer, bubblewrap and document encryption.':
      '无法预览 DOC。请确认文档未加密，检查 bubblewrap 和 WPS 预览组件或 LibreOffice Writer。')
  }
  const loading = notice(mode==='fallback' ? (en?'Opening compatibility preview…':'正在切换至兼容预览…') :
    (en?'Preparing Word preview…':'正在排版 Word 文档…'))
  if (!result) return loading
  const switcher = (label,title,next)=>l.createElement('button',{
    type:'button',className:'rounded border px-1.5 py-1 text-xs hover:bg-muted',title,onClick:()=>setMode(next)
  },label)
  const view = {'data-tdr-office':'','data-aw-word':result.engine,className:'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
    ref:node=>{
      if(!node)return
      node.tdrReviewBytes=result.source
      // A saved edit in another window need not remount the active preview.
      // Reuse the authorized file URL. Never send a file path to the worker.
      if(bridge.windows)node.tdrCheckWordSource=async signal=>{
        const fresh=await awReadWord(src,AbortSignal.any([signal,AbortSignal.timeout(15000)]),
          50*1024*1024,{cache:'no-store'})
        if(fresh.byteLength!==result.source.byteLength)return false
        const a=new Uint8Array(fresh),b=new Uint8Array(result.source)
        for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false
        return true
      }
    }}
  const name = result.engine==='word' ? 'Microsoft Word' : result.engine==='wps' ? (en?'WPS Writer':'WPS 文字') : 'LibreOffice Writer'
  const nativeName = result.engine==='word' ? 'Microsoft Word' : 'WPS'
  if (result.pages) {
    const alternate = bridge.windows && result.preferred && result.preferred!==result.engine
    const tools = l.createElement(l.Fragment,null,
      l.createElement('span',{className:'font-medium'},nativeName+(en?' · Native':' 原生')+
        (alternate?(en?' · Alternate':' · 备用引擎'):'')),
      switcher(en?'Compatibility':'兼容预览',en?'Switch to PDF for text selection':'切换到 PDF 预览，可选择文字','compat'))
    return l.createElement('div',view,l.createElement(AwWordPages,{
      engine:result.engine,pages:result.pages,loadPage:n=>bridge.page(result.id,n),onFailure:()=>setMode('fallback'),en,tools
    }))
  }
  const label = result.preferred === result.engine ? (en?'System default · ':'本机默认排版 · ')+name :
    (en?'Fallback preview · ':'备用预览 · ')+name+' · '+check
  // Anchor edits to the original Word bytes, not the temporary PDF revision.
  return l.createElement('div',view,
    status(mode==='auto'?label:l.createElement(l.Fragment,null,
      (mode==='fallback'?(en?'Native view unavailable · ':'原生预览不可用 · '):'')+
      (en?'Compatibility · ':'兼容预览 · ')+name+' ',
      bridge.windows
        ? switcher(en?'Native view':'原生预览',en?'Retry native preview':'重新打开原生预览','auto')
        : switcher(en?'WPS native':'WPS 原生',en?'Open with WPS':'用 WPS 重新打开','auto'))),
    l.createElement(l.Suspense,{fallback:loading},
      l.createElement(awWordPdf,{src:result.url,title:props.name,isLocalFile:true})))
}
