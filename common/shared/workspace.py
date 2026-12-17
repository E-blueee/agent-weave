"""Desktop renderer hooks for the audited 0.1.15 client. No user data."""
import json
from pathlib import Path

ROOT = Path(__file__).parent
PREFIX = 'apps/server/dist/client/assets/'


def module(name):
    return (ROOT / name).read_text(encoding='utf-8')


def style(name):
    return '\n;{const el=document.createElement("style");el.textContent=' + json.dumps(module(name)) + ';document.head.append(el)}\n'


def workspace(read):
    output = {}
    def edit(anchor, start, length, value):
        nonlocal text
        if text.count(anchor) != 1:
            raise ValueError("Unsupported renderer hook in " + name)
        pos = text.index(anchor) + start
        text = text[:pos] + value + text[pos+length:]

    name = PREFIX + 'main-BhaM5q58.js'
    text = read(name).decode('utf-8')
    edit('ex:Nr,onClearSearch:ai})}),children:Io}),Lo]})}function PG(e', 24, 14, ',(0,Z.jsx)(T3MachineStrip,{filter:mtFilter,clear:()=>{ge();qe(null);if(dt.current)dt.current.scrollTop=0}})]}),children:Io}),(0,Z.jsx)(WorkspaceArchive,{store:t3WorkspaceArchiveState')
    edit('ll`,fixedHeader:(0,Z.jsx)(O7,{className:`z-[1]`,children:(0,Z.jsx)(OH,{hasProje', 24, 33, 's)(O7,{className:`z-[1]`,children:[')
    edit('>0;n.push((0,Z.jsx)(jW,{group:t.group,collapse', 24, 0, 'machines:mtFilter.machines,')
    edit('d:e,variant:a,layout:sn,navigationParent:n??(t', 24, 0, 'mtDevice:(mtFilter.multi.has(e.environmentId+":"+e.projectId)||(!n&&c.size>1))?(0,Z.jsx)(T3MachineTag,{machines:mtFilter.machines,ids:[e.environmentId],mode:"row"}):null,')
    edit('e,t]]:[]})):null,vo=e=>{let t=Am({shiftKey:e?.', 24, 0, 'if(mtFilter.id){const list=pn.length?pn:At;if(list.length===1&&list[0].memberProjects.length===1)return An(list[0]);b&&x(!1);return ng({open:`new-thread-in`})}')
    edit('uteDraftComposer:Ur}=CW(hn,vn,yn),Wr=Rt?GW:Vr,Gr', 24, 2, 't3WorkspaceArchiveState.scope')
    edit('Groups:ue?pn.length===0?[...At,...s.filter(pK)]:pn:null,keepEmptyFold', 24, 23, 'At')
    edit('pr}=nG({projectScopeKey:Jt,scopedProjectKeys:hn,serverConfigs:o,conne', 24, 23, 'mtFilter.id?JSON.stringify([mtFilter.id,Jt]):Jt,scopedProjectKeys:t3WorkspaceArchiveState.scope')
    edit('ue===`pin`);return;case`project-settings`:xn(e', 24, 0, 'workspace-archive`:await t3WorkspaceArchiveState.change(e,true);return;case`')
    edit('ings`}),icon:`settings`}],t,n));if(a._tag!==`Failure`)switch(a.value){case`new-thread`:An(e);return;case`copy-pa', 24, 66, ',...workspaceArchiveMenu(e,Sn)],t,n));if(a._tag!==`Failure`)switch(a.value){case`new-thread`:An(')
    edit(':Dn=t[56];let An=dd(Dn),jn;t[57]!==Sn||t[58]!=', 24, 0, 'mtScope=Q.useMemo(()=>mtFilter.id?(hn??new Set(s.filter(g=>!g.archived).flatMap(vK))):hn,[mtFilter.id,s,hn]),t3WorkspaceArchiveState=useWorkspaceArchive(s,Sn,mtScope,ge),')
    edit(']=(0,Q.useState)(!0),Xe=Lu(),Ze=IF(wK),Qe=IF(CK),[', 24, 4, 'mtFilter.searchIds')
    edit(':h,projectScopeItems:g}=_G(),v=_f(),y=la(),{isMobi', 24, 4, 'mtFilter.view')
    edit('eveal:n}=e,r=J(),i=Il(),{projects:a,serverConf', 24, 0, 'mtFilter=useT3MachineFilter(_G()),')
    edit('(e)===t);return m||h||g}function _G(){let e=(0', 24, 0, module("machines.js") + "\n")
    edit('ing-ring`,children:[y,b,x,T,O]}),t[32]=c,t[33]=T,t[34]', 24, 8, 'e.machines?(0,Z.jsx)(T3MachineTag,{machines:e.machines,ids:i.memberProjects.map(p=>p.environmentId),paths:i.memberProjects}):null,x,T,O]}),t[61]=e.machines,t[62]=i')
    edit('[30]=D,t[31]=O);let k;t[32]!==c||t[33]!==T||t[', 24, 0, '61]!==e.machines||t[62]!==i||t[')
    edit('ction(e){let t=(0,$.c)(61),n=J(),r=Il(),{group:', 24, 1, '3')
    edit('dren:[d,bn,nn,r?gr:null,Cn,Tn,r||!vr(`terminal', 24, 0, 'e.mtDevice,')
    text += "\n" + module("archive.js") + style("machines.css") + style("picker.css")
    output[name] = text.encode('utf-8')

    name = PREFIX + 'ThreadRouteView-D9vnULoe.js'
    text = read(name).decode('utf-8')
    edit('tMenu:le,children:[xe,Se]}),n[79]=le,n[80]=pe,n[8', 24, 3, ',r&&window.T3CurrentMachine?Z.createElement(window.T3CurrentMachine,{id:r,mode:"head"}):null]}),n[84]=r,n[85]=i,n[86]=s')
    edit('e=n[78];let Ce;return n[79]!==le||n[80]!==pe||', 24, 0, '84]!==r||n[85]!==i||n[86]!==s||n[')
    edit('ction(e){let n=(0,Q.c)(84),{activeThreadEnviron', 24, 1, '7')
    edit('Cu,n[609]=wu):wu=n[609];let Tu=wu,Eu=Gt?.replyTo??null,', 24, 9, "const xfEditor=Z.useRef(null),xfDest=JSON.stringify([c,x,mn]);\nxfEditor.current={dest:xfDest,enabled:!!l&&!Rt&&!$c&&!Ut&&!k&&!E&&!zt&&!$t,insert:quote=>Xo(body=>body+(body?'\\n\\n':'')+quote+'\\n'),stage:(files,opts)=>sd(files,opts)};\nconst xfEntry=window.T3FileReference&&x&&c&&_===null?Z.createElement(window.T3FileReference,{key:xfDest,env:c,target:xfDest,editor:xfEditor}):null;\nlet Tu=xfEntry?Z.createElement(Z.Fragment,null,wu,xfEntry):wu")
    output[name] = text.encode('utf-8')

    name = PREFIX + 'ReadOnlyThreadTimeline-CiBrpDmJ.js'
    text = read(name).decode('utf-8')
    edit('[12]=c,t[13]=l):l=t[13],l}var i1=`max-h-64 cur', 24, 0, 'n.environmentId&&n.sourceEnvironmentId&&n.environmentId!==n.sourceEnvironmentId&&window.T3CurrentMachine?(0,Z.jsxs)("span",{className:"flex min-w-0 items-center",children:[l,(0,Z.jsx)(window.T3CurrentMachine,{id:n.environmentId,mode:"source"})]}):')
    output[name] = text.encode('utf-8')

    name = PREFIX + 'FilePreviewPanel-xjqr0wvm.js'
    text = read(name).decode('utf-8')
    edit('13]=Pr):Pr=n[213];let Fr;n[214]!==Mr||n[215]!==Nr||n[216]!==Pr?(Fr=(0,$.jsxs)(`div`,{className:Mr,children:[Nr,Pr]}),n[214]=Mr,n[215]=Nr,n[216]=Pr,n[217]=Fr):Fr=n[217];let Ir;n[218]!==q||n[', 24, 143, "=(0,$.jsxs)(`div`,{className:Mr,onKeyDownCapture:dn&&!Sn&&An?ev=>{if((ev.ctrlKey||ev.metaKey)&&!ev.altKey&&!ev.shiftKey&&ev.key.toLowerCase()==='s'){ev.preventDefault();ev.stopPropagation();Yi.flushMarkdown({environmentId:r,cwd:i,relativePath:F})}}:undefined,children:[Nr,Pr]})")
    edit('ze-3.5`})}):null,On&&En?(0,$.jsx)(Qn,{label:Ha', 24, 0, "En==='markdown'?X.createElement(TmSwitch,{reading:ar,readonly:W||!ot||G.data?.truncated||G.data?.readOnly,change:on=>{or(on);nn(on&&F!==null?{path:F,requestId:x}:null)}}):")
    edit('|n[157]!==le||n[158]!==k?(Or=Dr?(0,$.jsxs)(`di', 24, 0, '||En==="markdown"')
    edit('0)<=67108864,Sn=xn&&Kt&&bn,Cn=mn&&hn&&bn,wn=Xe||', 24, 2, '(bn||b===1)')
    edit('n[44];let Gt=Wt,[Kt,qt]=v(ta,!1,U),[Jt,Xt]=v(na,!0,U),[', 24, 9, 'useTmReading(JSON.stringify([r,i,d.threadId,F])')
    edit('[19]=s,t[20]=g):g=t[20],g}function Va(e){return', 24, 1, "X.createElement(TmReader,{source:a,chunks:h.chunks,target:d,readonly:c,children:g,key:JSON.stringify([n,r,i,o.threadId]),onChange:(next,before)=>{\n   if(c||!pCanWriteMd(n)||yn(n,r,i)||(bn(n,r,i)?.contents??a)!==before)throw Error(awMdLabel('内容或权限有变化，未写入。','Content or permissions changed. Nothing written.'));\n   dn(n,r,i,next);Zi(d,next);Yi.flushMarkdown(d)\n }})")
    edit('dReviewComment}function Ba(e){let t=(0,Q.c)(21', 24, 0, 'pCanWriteMd(id){return p(id,he)}\n' + module("reader.js") + style("reader.css") + "function ")
    edit('.coordinator.flush()}}},change(e,n){let r=t.ge', 24, 0, 'flushMarkdown(e){const a=t.get(Ji(e));if(a&&a.leases>0&&a.coordinator.unconfirmedContents!==null)a.coordinator.flush()},')
    output[name] = text.encode('utf-8')

    return output
