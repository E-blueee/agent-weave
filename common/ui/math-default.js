// Older profiles can still store the upstream default mathRenderingEnabled=false.
// Enable formulas once per profile; later changes to the math toggle are kept.
const t3MathDefaultKey='t3.math.defaultOn.v1';
function t3MathDefaultAllowed(){
 try{return window.localStorage.getItem(t3MathDefaultKey)!=='1'}catch{return true}
}
function t3MathDefaultDone(){
 try{window.localStorage.setItem(t3MathDefaultKey,'1')}catch{}
}
