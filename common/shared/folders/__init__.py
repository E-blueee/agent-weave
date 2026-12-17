"""Multi-folder project palette for the pinned T3 desktop renderer."""
import json
from pathlib import Path


def folder_source(name):
    return (Path(__file__).parent/name).read_text(encoding='utf8')


def project_palette(text, system):
    def replace_once(old,new):
        nonlocal text
        if text.count(old)!=1:raise ValueError('New project palette hook changed: '+old[:54])
        text=text.replace(old,new)
    start='function Roe(e){let t=J(),'
    replace_once(start,'function Roe(e){const [mfEnv,mfSetEnv]=Q.useState(null);let t=J(),')
    local='Gn=(e,r)=>{let i=[{kind:`action`,value:`action:add-project:${e}:local`'
    replace_once(local,'Gn=(e,r)=>{const mfHere=e===fe&&u===null&&!!window.personalPickProjectFolders&&c.find(x=>x.environmentId===e)?.serverConfig?.environment.platform.os===mfPaths.os;let i=[{kind:`action`,value:`action:add-project:${e}:local`')
    old='title:t({$_hash:`49d1fea9aeb4b81f`,$_tree:`Local folder`}),description:t({$_hash:`ea32f6cc2405afb2`,$_tree:`Browse a folder on disk`})'
    replace_once(old,old.replace('title:t(', 'title:mfHere?`新建项目 · 本地文件夹`:t(').replace('description:t(', 'description:mfHere?`从此电脑选择一个或多个目录`:t('))
    replace_once('await zn(e)}}];Vn(e)!==null&&i.unshift(', 'if(mfHere){mfSetEnv(e);return}await zn(e)}}];Vn(e)!==null&&i[mfHere?"push":"unshift"](')
    git='title:t({$_hash:`feb51d2aa0bc4416`,$_tree:`New project`}),description:'
    replace_once(git,git.replace('title:t(', 'title:mfHere?`新建 Git 仓库`:t('))
    palette='return(0,Z.jsxs)(VJ,{"aria-label":t({$_hash:`80cd3498537b75c5`'
    # Keep T3's own draft navigation, command IDs, permission checks and create/update APIs.
    replace_once(palette,'''if(mfEnv!==null&&mfEnv===fe)return Q.createElement(PersonalCreateFolders,{
      projects:ye,label:c.find(item=>item.environmentId===mfEnv)?.label,back:()=>mfSetEnv(null),
      api:{env:mfEnv,guard:at,id:rc,title:_h,create:async payload=>{
        if(!Re(mfEnv,"orchestration:operate"))throw Error("此环境不允许添加项目。");
        return te(payload)
      },update:U,failure:result=>jc(Pa(result),K),open:(id,value,guard)=>ct(L(mfEnv,id),value,guard),
      openFailed:()=>G.add(z_({type:"warning",title:"已保存，请从侧栏打开项目。"})),close:()=>s(false)}});
      '''+palette)
    adapter = (system.DIR / 'folders.js').read_text(encoding='utf8')
    text += '\n;\n' + adapter + '\n'
    text+=folder_source('model.js')+'\n'+folder_source('create.js')
    text+='\n;{const el=document.createElement("style");el.textContent='+json.dumps(folder_source('create.css'))+';document.head.append(el)}\n'
    return text
