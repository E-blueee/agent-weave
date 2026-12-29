// The built-in DOCX worker transfers and repacks its input. Compare the
// original revision captured before transfer, never the repacked ZIP.
function tdrBindWordSource(node,props,original,read,limit){
  if(props.kind!=='docx'){
    delete node.tdrCheckWordSource
    return
  }
  node.tdrCheckWordSource=async signal=>{
    const deadline=AbortSignal.any([signal,AbortSignal.timeout(15000)])
    const fresh=await read(props.src,deadline,props.allowLargeFile?Infinity:limit('docx'),{cache:'no-store'})
    const revision=await tdrSourceRevision(fresh,deadline)
    deadline.throwIfAborted()
    return typeof original==='string' && revision===original
  }
}
