export type Release = {build:number; size:number; chunk:number; sha256:string};
export type Reader = (part:number, signal:AbortSignal)=>Promise<string|undefined>;
export class Offline extends Error {}
export class InvalidRelease extends Error {}

export function parseRelease(meta:string):Release {
  if (meta.length>512) throw new InvalidRelease();
  let r: Release;
  try { r=JSON.parse(meta); } catch {throw new InvalidRelease();}
  if(!r || !Number.isSafeInteger(r.build)||r.build<=0||r.build>2100000000||
    !Number.isSafeInteger(r.size)||r.size<1||r.size>240*1024*1024||
    r.chunk!==196608||typeof r.sha256!=="string"||!/^[0-9a-f]{64}$/.test(r.sha256)) throw new InvalidRelease();
  return r;
}

function check(signal:AbortSignal) {
  if(signal.aborted) throw Error("Canceled");
}

function wait(ms:number, signal:AbortSignal) {
  check(signal);
  return new Promise<void>((resolve,reject)=>{
    const stop=()=>{clearTimeout(timer);reject(Error("Canceled"));};
    const timer=setTimeout(()=>{signal.removeEventListener("abort",stop);resolve();},ms);
    signal.addEventListener("abort",stop,{once:true});
  });
}

// Retry only idempotent reads. Writes and installer actions never run inside the retry loop.
export async function readWithRetry(read:Reader,part:number,signal:AbortSignal,
  progress:(retry:number)=>void,start=0) {
  const delays=[0,1200,2500,5000,10000,15000];
  for(const [retry,delay] of delays.entries()){
    if(retry<start) continue;
    check(signal);
    progress(retry);
    if(delay) await wait(delay,signal);
    check(signal);
    const attempt=new AbortController();
    const cancel=()=>attempt.abort();
    signal.addEventListener("abort",cancel);
    const timer=setTimeout(cancel,30000);
    try {
      const result=await Promise.race([read(part,attempt.signal),new Promise<never>((_,reject)=>{
        attempt.signal.addEventListener("abort",()=>reject(new Offline()),{once:true});
      })]);
      check(signal);
      if(!attempt.signal.aborted) return result;
    } catch { check(signal); }
    finally { clearTimeout(timer);signal.removeEventListener("abort",cancel); }
  }
  throw new Offline();
}

export async function download(r:Release, offset:number, signal:AbortSignal, read:Reader,
  write:(offset:number,bytes:string)=>Promise<number>, progress:(percent:number,retry:number)=>void){
  if(!Number.isSafeInteger(offset)||offset<0||offset>r.size||(offset!==r.size && offset%r.chunk!==0))
    throw Error("Invalid offset");
  // Small sliding window. Speculative failures can only trigger retries at the head.
  // Fall back to a single read on disconnect and grow after consecutive good writes.
  let width=3, clean=0;
  const pending=new Map<number, Promise<string|undefined|null>>();
  let group=new AbortController();
  const cancel=()=>group.abort();
  check(signal);
  signal.addEventListener("abort",cancel);
  const fill=(head:number)=>{
    for(let i=head;i<head+width && (i-1)*r.chunk<r.size;i++){
      if(pending.has(i)) continue;
      const partSignal=new AbortController();
      const batch=group.signal;
      const stop=()=>partSignal.abort();
      batch.addEventListener("abort",stop);
      const timer=setTimeout(stop,30000);
      const task=Promise.race([
        new Promise<null>(resolve=>partSignal.signal.addEventListener("abort",()=>resolve(null),{once:true})),
        Promise.resolve().then(()=>{check(partSignal.signal);return read(i,partSignal.signal);})
      ]).catch(()=>null).finally(()=>{
        clearTimeout(timer);
        batch.removeEventListener("abort",stop);
      });
      pending.set(i,task);
    }
  };
  try {
    while(offset<r.size) {
      check(signal);
      const part=1+offset/r.chunk;
      const percent=Math.floor(offset*100/r.size);
      progress(percent,0);
      fill(part);
      let bytes=await pending.get(part)!;
      pending.delete(part);
      check(signal);
      if(bytes===null){
        group.abort();pending.clear();group=new AbortController();
        width=1;clean=0;
        bytes=await readWithRetry(read,part,signal,retry=>progress(percent,retry),1);
      }
      check(signal);
      const length=Math.min(r.chunk,r.size-offset);
      if(!bytes || bytes.length!==4*Math.ceil(length/3)) throw new InvalidRelease();
      const next=await write(offset,bytes);
      if(next!==offset+length) throw Error("Incomplete write");
      offset=next;
      check(signal);
      if(++clean>=10 && width<3){width++;clean=0;}
    }
  } finally {
    signal.removeEventListener("abort",cancel);
    group.abort();
  }
}
