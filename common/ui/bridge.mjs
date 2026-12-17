async function localProjectMemoryCall(input,ms){
  const {execFile}=await import("node:child_process");
  const path=await import('node:path');
  if(!process.env.TP_PYTHON || !process.env.TP_SERVICE_DIR)return {};
  return new Promise(resolve=>{
    const child=execFile(process.env.TP_PYTHON,
      ['-B','-X','utf8',path.join(process.env.TP_SERVICE_DIR,'worker.py'),'context'],
      {timeout:ms,windowsHide:true,maxBuffer:80000},(err,out)=>{
        try{resolve(err?{}:JSON.parse(out))}catch{resolve({})}
      });
    child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify(input)+'\n');
  });
}
