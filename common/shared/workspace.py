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
    edit('ex:Nr,onClearSearch:ai})}),children:Io}),Lo]})}function PG(e', 24, 0, ',(0,Z.jsx)(T3MachineStrip,{filter:mtFilter,clear:()=>{ge();qe(null);if(dt.current)dt.current.scrollTop=0}})]')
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
    # Use the same fractional order keys and permission-checked command as
    # the native active list. B is WI().reorderActiveThread, Xe the live hosts.
    # Tte is pinOrderKeyBetween, imported by the native client.
    for anchor in ('vy as Tte,', 'reorderActiveThread:B,', 'connectedEnvironmentIds:Xe,optimisticDrop:Ve',
                   'function EG(e,t=!1){return e.every(', 'B:z)(yi(n.environmentId,n.id),t.orderKey)'):
        if text.count(anchor) != 1:
            raise ValueError("Unsupported active thread command: " + anchor)
    # Sort before the six-row fold, so navigation and the visible rows agree.
    folders = 'ne=d===null?null:Ste(d,P,f).map(e=>'
    edit(folders, 0, len(folders),
         'awGroups=awThreadOrder.useOrdered(d===null?null:Ste(d,P,f)),ne=awGroups===null?null:awGroups.map(e=>')
    edit('return{group:e.group,collapsed:t,threads:o?e.threads:', len('return{'), 0, 'awAllThreads:e.threads,')
    sensor = 'let ia=h_(qp(mR,ra)),aa='
    edit(sensor, 0, len(sensor),
         'let awSensor=awThreadOrder.useSensor(ra,Qn,lt,vt,B,Xe,!!mtFilter.id),ia=h_(qp(mR,awSensor)),aa=')
    edit('function nG(e){let t=(0,$.c)(22),', 0, 0,
         '\n' + module('folder-order.js') + '\n' + module('thread-order.js') + '\n')
    text += "\n" + module("archive.js") + style("machines.css") + style("picker.css")
    output[name] = text.encode('utf-8')

    # Add a separate desktop section, keeping T3's own version and license controls.
    name = PREFIX + 'SettingsPanels-CjKb4YoN.js'
    text = read(name).decode('utf-8')
    anchor = 'w=(0,$.jsxs)(c,{children:[m,C]}),e[56]=c'
    edit(anchor, anchor.index('m,C'), 0, '(0,$.jsx)(AwPersonalUpdates,{}),')
    log = (ROOT.parents[1]/'CHANGELOG.md').read_text(encoding='utf8').split('\n## ')[1].strip()
    text += '\nconst AW_PERSONAL_LOG='+json.dumps(log)+';\n'+module('update-panel.js')+style('update-panel.css')
    output[name] = text.encode('utf-8')

    # Keep the native archive route and its thread list, context menu and actions.
    name = PREFIX + '_chat.settings.archived-Bnz_utSQ.js'
    text = read(name).decode('utf-8')
    edit('import{kn as de,pa as fe,ua as C}from"./main-BhaM5q58.js"', 7, 0, 'WorkspaceArchive,')
    edit(',$;return e[6]!==Z||e[7]!==Q?($=(0,E.jsx)(Z,{children:Q})', 0, 2,
         ';Q=(0,E.jsx)(WorkspaceArchive,{scope:m,threadCount:G,Section:S,Row:b,Button:ae,children:Q});let $')
    output[name] = text.encode('utf-8')

    # Composer, timeline and preview are owned by ui/hooks.json.
    return output
