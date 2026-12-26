
// PDF.js transfers the ArrayBuffer to its worker. Start hashing before that
// transfer and retain only the revision, never a second copy of the document.
const tdrPdfVersions=new WeakMap();
async function tdrPdfRevision(bytes){
 if(bytes.byteLength<=64*1024**2 && globalThis.crypto?.subtle){
   try{
     const hash=await crypto.subtle.digest('SHA-256',bytes);
     return Array.from(new Uint8Array(hash)).join('-')
   }catch{}
 }
 // Without a digest, only allow notes on this exact loaded instance.
 return Symbol('PDF revision')
}
