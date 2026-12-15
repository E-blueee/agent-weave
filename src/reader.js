const awMdLabel = (zh,en) => (window.awWorkspaceLanguage?.() ?? navigator.language).startsWith('zh') ? zh : en;
function TmSwitch({reading,change,readonly}){
 const h=X.createElement;
 function item(on,label,path){
  return h('button',{type:'button','aria-pressed':on===reading,title:on?awMdLabel('阅读排版后的文档','Read formatted document'):readonly?awMdLabel('查看 Markdown 源码','View Markdown source'):awMdLabel('编辑 Markdown 源码 · 自动保存','Edit Markdown source · autosave'),onClick:()=>{if(on!==reading)change(on)}},
   h('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.75,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:path})),label)
 }
 return h('div',{className:'tm-switch',role:'group','aria-label':awMdLabel('Markdown 视图','Markdown view')},item(true,awMdLabel('阅读','Read'),'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14'),item(false,readonly?awMdLabel('源码','Source'):awMdLabel('编辑','Edit'),'M15 5l4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z'))
}
function useTmReading(key){
 const [editing,set]=X.useState(null);
 X.useEffect(()=>{set(old=>old===key?old:null)},[key]);
 const change=X.useCallback(on=>set(on?null:key),[key]);
 return [editing!==key,change]
}
// Restrict replacements to the original, unprocessed chunk. Avoid guessing between duplicates.
function tmLocate(source,chunks,index,block){
 const chunk=chunks[index];if(!chunk||chunk.text.length>131072)return;
 let start=0;
 for(let i=0;i<index;i++)start+=chunks[i].text.length+1;
 const text=chunk.text;
 if(source.slice(start,start+text.length)!==text)return;
 const norm=t=>t.replace(/[\s\u200b]/gu,'');
 const visible=norm(block.textContent);
 if(!visible)return;
 const lines=text.split('\n');
 let pos=0,matches=[];
 const tag=block.tagName.toLowerCase();
 const key=block.closest('table')?'tr':tag;
 for(const line of lines){
  let raw=line.replace(/\r$/,'');
  let comparable=raw.replace(/^\s*(?:>\s*)*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)?/,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1');
  const simple=t=>norm(t).replace(/[*_`~|]/g,'');
  if(simple(visible)&&simple(visible)===simple(comparable)&&(!/^h\d$/.test(key)||raw.trimStart().startsWith('#')))matches.push({start:start+pos,raw});
  pos+=line.length+1
 }
 if(matches.length===1)return matches[0];
 return {start,raw:text.replace(/\r$/,''),chunk:true}
}
async function tmCheckDisk(target,before){
 const {environmentId:id,cwd,relativePath:path}=target;
 if(!p(id,he))throw Error(awMdLabel('当前没有写入权限。','Write access required.'));
 if(yn(id,cwd,path))throw Error(awMdLabel('文件仍有未保存的修改，请等待保存完成后再试。','Wait for unsaved changes to finish.'));
 const atom=W.readFile({environmentId:id,input:{cwd,relativePath:path}});
 const prev=r.get(atom);
 r.refresh(atom);
 for(let i=0;i<120;i++){
  await new Promise(resolve=>setTimeout(resolve,40));
  const state=r.get(atom);
  if(state===prev||state.waiting||state._tag==='Initial')continue;
  if(state._tag!=='Success'||!state.value||state.value.truncated||state.value.readOnly||state.value.exists===false)throw Error(awMdLabel('无法核对磁盘文件。请检查连接和写入权限。','Cannot check the file. Check connection and write access.'));
  if(state.value.contents!==before)throw Error(awMdLabel('文件已有新版本，这次没有写入。请复制修改内容，再打开最新段落。','The file changed. Copy your edits and reopen the paragraph.'));
  return
 }
 throw Error(awMdLabel('检查文件超时，没有写入。请稍后重试。','Timed out checking the file. Nothing written.'))
}
function TmReader({source,chunks,readonly,target,children,onChange,check=tmCheckDisk}){
 const h=X.createElement,[edit,open]=X.useState(null),[draft,type]=X.useState(''),[err,notify]=X.useState(''),[saving,wait]=X.useState(false),[discard,ask]=X.useState(false);
 const dialog=X.useRef(),area=X.useRef(),live=X.useRef(false),latest=X.useRef(),held=X.useRef(false);
 latest.current={source,readonly,onChange,target};
 X.useLayoutEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 X.useLayoutEffect(()=>{
  if(!edit)return;
  const d=dialog.current;d.showModal();area.current.focus();
  const i=edit.focus;area.current.setSelectionRange(i,i);
  if(i>0)area.current.scrollTop=Math.max(0,(edit.raw.slice(0,i).split('\n').length-3)*24);
  return()=>d.close()
 },[edit]);
 const set=(item,focus=0)=>{
  if(readonly||edit||!item)return;
  notify('');ask(false);type(item.raw.replace(/\r\n?/g,'\n'));open({...item,focus,before:source,first:source.slice(0,item.start).split('\n').length})
 };
 const dbl=ev=>{
  if(readonly||edit||ev.target.closest('button,textarea,input,a,dialog,.tdr-active,summary,[role=button]'))return;
  const row=ev.target.closest('[data-markdown-find-row]'),block=ev.target.closest('tr')||ev.target.closest('h1,h2,h3,h4,h5,h6,p,li,pre,blockquote');
  if(!row||!block||!row.contains(block))return;
  const item=tmLocate(source,chunks,Number(row.getAttribute('data-markdown-find-row')),block);
  if(!item)return;
  const label=(window.getSelection()?.toString()||'').trim();
  const focus=label?Math.max(0,item.raw.indexOf(label)):0;
  ev.preventDefault();set(item,focus)
 };
 const changed=edit&&draft!==edit.raw.replace(/\r\n?/g,'\n');
 function cancel(){if(!held.current){if(changed&&!discard)ask(true);else open(null)}}
 async function save(){
  if(!edit||!changed||held.current)return;
  held.current=true;wait(true);notify('');ask(false);
  try{
   const {before,start,raw}=edit;
   if(readonly||before!==source)throw Error(awMdLabel('原文已更新，请复制修改后重新打开。','Source changed. Copy your edits before reopening.'));
   await check(target,before);
   if(!live.current)return;
   const now=latest.current;
   if(now.readonly||before!==now.source||Ji(target)!==Ji(now.target))throw Error(awMdLabel('文件或权限有变化，未写入。','File or permissions changed. Nothing written.'));
   const end=start+raw.length;
   let row=0,breaks=raw.match(/\r\n|\r|\n/g)||[];
   const nl=before.match(/\r\n|\n|\r/)?.[0]||'\n';
   const pad=edit.append&&before.length?(/(\r?\n){2}$/.test(before)?'':before.endsWith('\n')?nl:nl+nl):'';
   const next=before.slice(0,start)+pad+draft.replace(/\n/g,()=>breaks[row++]||nl)+before.slice(end);
   now.onChange(next,before);
   open(null)
  }catch(e){notify(e.message||awMdLabel('写入失败，请复制草稿后重试。','Write failed. Copy your draft and retry.'))}
  finally{held.current=false;wait(false)}
 }
 return h('div',{className:'tm-read',onDoubleClick:dbl},children,
  !readonly&&h('div',{className:'tm-hint'},h('span',null,awMdLabel('双击正文即可修改','Double-click to edit')),h('button',{type:'button',onClick:()=>set({start:source.length,raw:'',append:true})},awMdLabel('＋ 追加段落','＋ Add paragraph'))),
  edit&&h('dialog',{className:'tm-edit',ref:dialog,'aria-label':awMdLabel('修改 Markdown','Edit Markdown'),onCancel:e=>{e.preventDefault();cancel()},onKeyDown:e=>{e.stopPropagation();if(!e.nativeEvent.isComposing&&(e.ctrlKey||e.metaKey)&&['s','Enter'].includes(e.key)){e.preventDefault();void save()}}},
   h('header',null,h('b',null,edit.append?awMdLabel('追加段落','Add paragraph'):edit.chunk?awMdLabel('编辑所在区块','Edit block'):awMdLabel('修改正文','Edit text')),h('small',null,awMdLabel('第 ','Line ')+edit.first+awMdLabel(' 行起 · Markdown',' · Markdown'))),
   h('textarea',{ref:area,value:draft,'aria-label':awMdLabel('段落内容','Paragraph'),disabled:saving,rows:Math.min(13,Math.max(4,draft.split('\n').length+2,Math.ceil(draft.length/39))),onChange:e=>{type(e.target.value);ask(false)}}),
   err&&h('div',{role:'alert',className:'tm-error'},err),
   h('footer',null,h('small',null,discard?awMdLabel('放弃未保存的修改？','Discard unsaved edits?'):awMdLabel('Ctrl + S 保存','Ctrl + S to save')),h('button',{type:'button',disabled:saving,onClick:cancel},discard?awMdLabel('放弃修改','Discard'):awMdLabel('取消','Cancel')),h('button',{type:'button',className:'tm-ok',disabled:saving||!changed,onClick:save},saving?awMdLabel('正在核对…','Checking…'):awMdLabel('保存修改','Save changes')))))
}
