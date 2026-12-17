import {renderToString as t3FormulaEngine} from "./katex-0uv3c7de.js";
// A single CSS preference covers the full conversation, including virtualized rows.
const t3FormulaOptions=['tex','book','strong'];
const t3FormulaNames=['经典 TeX','书刊 STIX','加粗 TeX'];
const t3FormulaKey='t3.formula.style.v1';
function t3ApplyFormulaFont(key){
 const i=Math.max(0,t3FormulaOptions.indexOf(key));
 document.documentElement.dataset.t3Formula=t3FormulaOptions[i];
 const name='公式字体 · '+t3FormulaNames[i]+'，点击切换为'+t3FormulaNames[(i+1)%3];
 for(const b of document.querySelectorAll('button.t3-font-choice')){ b.title=name; b.setAttribute('aria-label',name); }
}
if(typeof document!=='undefined'){
 let value;
 try{value=window.localStorage.getItem(t3FormulaKey)}catch{}
 t3ApplyFormulaFont(value);
 window.addEventListener('storage',e=>{if(e.key===t3FormulaKey)t3ApplyFormulaFont(e.newValue)});
}
function t3CycleFormulaFont(e){
 e.stopPropagation();e.preventDefault();
 const i=t3FormulaOptions.indexOf(document.documentElement.dataset.t3Formula);
 const key=t3FormulaOptions[(i+1)%3];
 t3ApplyFormulaFont(key);
 try{window.localStorage.setItem(t3FormulaKey,key)}catch{}
}
function t3FormulaControl(){
 const i=Math.max(0,t3FormulaOptions.indexOf(document.documentElement.dataset.t3Formula));
 const name='公式字体 · '+t3FormulaNames[i]+'，点击切换为'+t3FormulaNames[(i+1)%3];
 return X.createElement('button',{type:'button',className:'t3-font-choice','aria-label':name,title:name,
  onClick:t3CycleFormulaFont,onPointerDown:e=>e.stopPropagation()});
}
// Only typeset math spans already parsed by T3. Preserve the original source,
// selection offsets and the native SVG for unsupported syntax.
function T3FormulaSpan({node,children,...props}){
 const kind=node?.properties?.dataMarkdownMath;
 const tex=node?.children?.[0]?.properties?.ariaLabel;
 if((kind==='display'||kind==='inline')&&node.children.length===1&&node.children[0].tagName==='svg'&&
    typeof tex==='string'&&tex.trim()&&tex.length<=12000){
  try{
   const display=kind==='display';
   const html=t3FormulaEngine(tex,{displayMode:display,output:'html',throwOnError:true,trust:false,strict:'ignore',maxSize:20,maxExpand:1000});
   const formula=X.createElement('span',{...props,className:(props.className||'')+' t3-typeset',dir:'ltr',
    role:'img','aria-label':tex.trim(),dangerouslySetInnerHTML:{__html:html}});
   return display?X.createElement('span',{className:'t3-formula-row'},formula,t3FormulaControl()):formula;
  }catch{}
 }
 return X.createElement('span',props,children);
}
