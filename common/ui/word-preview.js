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
  const [result,setResult] = l.useState(null)
  const {src,sizeBytes,kind} = props
  const en = document.documentElement.lang.startsWith('en')
  l.useEffect(() => {
    const controller = new AbortController()
    const id = crypto.randomUUID()
    let url, pending = false
    async function load() {
      const source = await awReadWord(src,controller.signal,50*1024*1024,{sizeBytes})
      if (controller.signal.aborted) return
      pending = true
      const pdf = await window.awWordPreview.convert(id,new Uint8Array(source))
      pending = false
      if (controller.signal.aborted) return
      if (!pdf?.byteLength) throw Error('conversion')
      url = URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}))
      setResult({url,source})
    }
    load().catch(error => {
      if (!controller.signal.aborted) setResult({error:true,large:error?.code==='document-too-large'})
    })
    return () => {
      controller.abort()
      if (pending) window.awWordPreview.cancel(id)
      if (url) URL.revokeObjectURL(url)
    }
  },[src,sizeBytes])
  const notice = text => l.createElement('div',{className:'m-auto p-4 text-sm text-muted-foreground',role:'status'},text)
  if (result?.error) {
    if (kind === 'docx') return l.createElement(awOriginalOffice,props)
    if (result.large) return notice(en?'DOC preview is limited to 50 MiB.':'DOC 预览上限为 50 MiB。')
    return notice(en?'Cannot preview DOC. Check LibreOffice Writer and bubblewrap, or save as DOCX in WPS.':
      '无法预览 DOC。请确认文档未加密且已安装 LibreOffice Writer 和 bubblewrap，或用 WPS 另存为 DOCX。')
  }
  const loading = notice(en?'Preparing Word preview…':'正在排版 Word 文档…')
  if (!result) return loading
  // Anchor edits to the original Word bytes, not the temporary PDF revision.
  return l.createElement('div',{'data-tdr-office':'',className:'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
    ref:node=>{if(node) node.tdrReviewBytes=result.source}},
    l.createElement(l.Suspense,{fallback:loading},
      l.createElement(awWordPdf,{src:result.url,title:props.name,isLocalFile:true})))
}
