"""T3 0.1.15 project-local chat hooks, shared by both desktop targets."""
from pathlib import Path
from json import dumps

HERE = Path(__file__).parent


def source(name):
    return (HERE / name).read_text(encoding="utf8")


def desktop_chat(system):
    web = source('view.cjs').replace('/*EXTRACT*/', dumps(source('extract.js')))
    adapter = (system.DIR / 'chat.cjs').read_text(encoding='utf8')
    return source('main.cjs').replace('/*WEB_CHAT*/', web).replace('/*PLATFORM_CHAT*/', adapter)


def attach_chat(text):
    def patch(old, new):
        nonlocal text
        if text.count(old) != 1:
            raise ValueError('Project Chat hook changed: ' + old[:50])
        text = text.replace(old, new)
    anchor = 'for(let r of t.threads)n.push(e(r,`active`,i));'
    patch(anchor, 'if(!t.collapsed&&window.projectChatV1&&!t.group.isScratch)n.push((0,Z.jsx)(T3ProjectChats,{group:t.group},`project-chats:${t.group.projectKey}`));' + anchor)
    patch('j=()=>e.onNewThread(i)', 'j=ev=>window.projectChatV1&&t3ChatPane?.eligible(i)?t3ChatPane.choose(i,ev?.currentTarget,()=>e.onNewThread(i)):e.onNewThread(i)')
    anchor = '},{id:`copy-path`,label:r({$_hash:`3ca50086601d8df1`'
    patch(anchor, '},...t3ChatPane?.eligible(e)?[{id:"chat-import",label:"导入已有 Chat…"}]:[],{id:`copy-path`,label:r({$_hash:`3ca50086601d8df1`')
    patch('case`new-thread`:An(e);return;case`copy-path`:', 'case`new-thread`:if(window.projectChatV1&&t3ChatPane?.eligible(e))t3ChatPane.choose(e,null,()=>An(e));else An(e);return;case"chat-import":t3ChatPane.choose(e,null,null,true);return;case`copy-path`:')
    return text + '\n;\n' + source('panel.js') + '\n;\n'
