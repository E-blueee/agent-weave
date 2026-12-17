;// Only recognize an entire, correctly structured review. Never interpret markup.
function tdrParse(props){
 if(!props.text?.trimStart().startsWith("【T3 文档批注】"))return null;
 const lines=props.text.trim().split('\n');
 if(lines[0]!=='【T3 文档批注】'||lines.length<4)return null;
 try{
   const path=JSON.parse(lines[1]),notes=lines.slice(3).map(l=>JSON.parse(l));
   if(typeof path!=='string'||!notes.length||notes.some(n=>typeof n?.位置!=='string'||typeof n?.意见!=='string'))throw Error();
   return {path,notes}
 }catch{return null}
}
function TdrUserMessage(props){
 const parsed=props.review||tdrParse(props);
 if(!parsed)return (0,Z.jsx)(k0,props);
 const {path,notes}=parsed;
   const h=$.createElement;
   return h('section',{'data-user-message-body':'true','data-thread-find-text':'true',className:'tdr-card',style:{maxWidth:'min(100%,31rem)',minWidth:0,lineHeight:1.55,whiteSpace:'normal',overflowWrap:'anywhere'}},
     h('div',{style:{display:'flex',alignItems:'center',gap:8,fontSize:12,marginBottom:6}},
       h('span',{style:{background:'rgba(37,116,224,.12)',color:'var(--foreground)',padding:'2px 7px',borderRadius:6}},'文档批注 · '+notes.length),
       h('strong',{title:path,style:{maxWidth:'18rem',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},path.split(/[\\/]/).pop())),
     notes.map((n,i)=>h('div',{key:i,style:{display:'grid',gridTemplateColumns:'auto 1fr',gap:8,marginTop:6}},
        h('span',{style:{fontSize:12,opacity:.72,lineHeight:'22px'}},(i+1)+' · '+n.位置),
        h('span',{style:{whiteSpace:'pre-wrap'}},n.意见))),
     h('details',{style:{fontSize:12,marginTop:8,opacity:.8}},
      h('summary',{style:{cursor:'pointer'}},props.media?'查看截图、定位与原始请求':'查看定位与原始请求'),props.media,
      h('div',{style:{whiteSpace:'pre-wrap',marginTop:6,maxHeight:240,overflow:'auto'}},props.text)))

}


;/*T3 Research V2*/

;/*T3 Devices V1*/
