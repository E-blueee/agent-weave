// Fingerprint the original bytes before transferring them to the renderer.
// For large local files, bound the temporary copy WebCrypto makes per digest.
async function tdrSourceRevision(bytes,signal){
 const subtle=globalThis.crypto?.subtle;
 const block=8*1024**2;
 if(subtle&&bytes?.byteLength){
   try{
     const hash=data=>subtle.digest('SHA-256',data);
     const key=digest=>Array.from(new Uint8Array(digest)).join('-');
     if(bytes.byteLength<=block)return key(await hash(bytes));
     const data=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
     const digests=new Uint8Array(Math.ceil(data.length/block)*32);
     for(let i=0;i<data.length;i+=block){
       signal?.throwIfAborted();
       digests.set(new Uint8Array(await hash(data.subarray(i,i+block))),i/block*32)
     }
     return 'blocks-'+data.length+'-'+key(await hash(digests))
   }catch{signal?.throwIfAborted()}
 }
 // Without a reliable digest, only trust this exact load.
 return Symbol('document revision')
}
