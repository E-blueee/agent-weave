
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

// WPS exports new PDF bytes even for identical pages. Keep the PDF revision
// for live canvas checks, and capture only the selected page's visual digest
// for reopening. A note must not retain the canvas or the old PDF document.
function tdrPagePixels(canvas){
 const {width,height}=canvas;
 if(!width||!height)return null;
 const image=canvas.getContext('2d').getImageData(0,0,width,height);
 return tdrPdfRevision(image.data)
}
function tdrBindWordPage(canvas,pages,page,viewport,ratio){
 if(!canvas.closest('[data-aw-word]'))return;
 const {scale,width,height,rotation}=viewport;
 let stamp;
 canvas.tdrWordSnapshot=()=>{
   if(!stamp){
     try{stamp={pages,page,scale,width,height,rotation,ratio,pixels:tdrPagePixels(canvas)}}
     catch{return null}
   }
   return stamp
 }
}
async function tdrCheckWordPage(pdf,stamp){
 if(!stamp||pdf.numPages!==stamp.pages)return false;
 let canvas;
 try{
   const expected=await stamp.pixels;
   if(typeof expected!=='string')return false;
   // The selected page may be virtualized away, or the window resized. Use
   // the exact viewport and display scale at selection time, off screen.
   const page=await pdf.getPage(stamp.page);
   const viewport=page.getViewport({scale:stamp.scale});
   if(viewport.width!==stamp.width||viewport.height!==stamp.height||viewport.rotation!==stamp.rotation)return false;
   const r=stamp.ratio;
   canvas=document.createElement('canvas');
   canvas.width=Math.ceil(viewport.width*r);
   canvas.height=Math.ceil(viewport.height*r);
   await page.render({canvas,viewport,transform:[r,0,0,r,0,0],background:'white'}).promise;
   return expected===await tdrPagePixels(canvas)
 }catch{return false}
 finally{if(canvas)canvas.width=0}
}
