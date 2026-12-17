const xfEditor=Z.useRef(null),xfDest=JSON.stringify([c,x,mn]);
xfEditor.current={dest:xfDest,enabled:!!l&&!Rt&&!$c&&!Ut&&!k&&!E&&!zt&&!$t,insert:quote=>Xo(body=>body+(body?'\n\n':'')+quote+'\n'),stage:(files,opts)=>sd(files,opts)};
const xfEntry=window.T3FileReference&&x&&c&&_===null?Z.createElement(window.T3FileReference,{key:xfDest,env:c,target:xfDest,editor:xfEditor}):null;
const ctxRef=Z.useRef(null),ctxNew=G2();
ctxRef.current={remove:text=>Xo(body=>{
    const i=body.indexOf(text);if(i===-1)return body
    const before=body.slice(0,i),tail=body.slice(i+text.length)
    return (before.endsWith('\n\n')?before.slice(0,-2):before)+(tail.startsWith('\n')?tail.slice(1):tail)
   }),ok:!!l,canEdit:!!l&&!Rt&&!$c&&!Ut&&!k,text:()=>Ce.current||'',insert:quote=>Xo(body=>body+(body?'\n\n':'')+quote+'\n')};
Z.useLayoutEffect(()=>window.rxApp?.editor(x,ctxRef),[x]);let Tu=Z.useMemo(()=>_===null?(0,$.jsxs)($.Fragment,{children:[wu,xfEntry,Z.createElement(RxTools,{tid:x}),Z.createElement(LocalCtxButton,{key:JSON.stringify([c,x,S?.projectId]),env:c,tid:x,project:S?.projectId,ctx:ctxRef,start:ctxNew}),Z.createElement(LocalGoalEntry,{control:localGoalRef,active:ri==='codex'&&!!S?.goal})]}):wu,[wu,ri,_,S?.goal,c,x,S?.projectId,ctxNew,l,Rt,$c,Ut,k,xfDest])
