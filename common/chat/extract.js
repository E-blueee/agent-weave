function extract(expected,preset) {
    const route=location.pathname.match(/^\/(?:g\/[\w-]+\/)?c\/([\w-]{8,100})\/?$/);
    if(location.origin!=='https://chatgpt.com'||!route||route[1]!==expected)return null;
    const excluded='[aria-hidden="true"],[hidden],[inert],aside,nav,[role="dialog"],form,[contenteditable="true"]';
    const visible=el=>el&&!el.closest(excluded)&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
    const stream='[data-testid="stop-button"],[data-testid="stop-generating-button"],main [data-is-streaming="true"]';
    if([...document.querySelectorAll(stream)].some(visible))return {busy:true,stage:'streaming'};
    const messages=[],seen=new Set();
    const turns='[data-testid^="conversation-turn-"],article[data-turn],section[data-turn]';
    const roles='[data-message-author-role="assistant"],[data-message-author-role="user"]';
    const root=document.querySelector('main [data-testid^="conversation-turn-"],main [data-message-author-role]')?.closest('main')||document;
    const candidates=root.querySelectorAll(roles+','+turns);
    for(const node of candidates){
      if(node.closest(excluded))continue;
      const wrapper=node.matches(turns);
      if(wrapper&&(node.querySelector(roles)||node.querySelector(turns)))continue;
      if(!wrapper&&!node.closest('main,[role="main"],'+turns))continue;
      const role=node.getAttribute('data-message-author-role')||node.getAttribute('data-turn');
      if(role!=='assistant'&&role!=='user')continue;
      if(!visible(node)&&![...node.children].some(visible))continue;
      const selector=role==='assistant'?'.markdown,[data-message-content]':'.whitespace-pre-wrap,[data-message-content]';
      let parts=[...node.querySelectorAll(selector)].filter(e=>visible(e)&&!e.parentElement?.closest(selector));
      // A turn can contain buttons and menus. Don't save their labels as a reply.
      if(!parts.length&&wrapper&&!node.hasAttribute('data-message-author-role'))continue;
      if(!parts.length)parts=[node];
      const text=parts.map(x=>(x.innerText||'').trim()).filter(Boolean).join('\n\n');
      const mid=node.getAttribute('data-message-id')||node.querySelector('[data-message-id]')?.getAttribute('data-message-id')||'';
      if(!text||(mid&&seen.has(mid)))continue;
      if(mid)seen.add(mid);
      messages.push({role,text,...(/^[\w-]{8,100}$/.test(mid)?{mid}:{})});
    }
    // Accommodate layouts without legacy data-testid / author attributes.
    // Never use whole-document text. Only read a message whose role can be identified.
    let layout=[];
    const custom=Array.isArray(preset)&&preset.length>0;
    if(!custom&&!messages.length){
      const skip=excluded+',header,footer,[role="navigation"],[role="complementary"],[role="menu"],[role="listbox"],[role="textbox"],[data-testid*="sidebar"]:not(main),[id="sidebar"],[id^="sidebar-"]:not(main),[class~="sidebar"]:not(main),[data-sidebar="sidebar"],[data-slot="sidebar"]';
      const stats=['main','[role="main"]','article','[role="article"]','[data-turn]','[data-turn-id]','[data-message-id]','.markdown','.prose','.whitespace-pre-wrap','.user-message-bubble-color','[aria-label]','[data-testid]','[class*="sr-only"]','iframe','[contenteditable="true"]','[data-message-role]','[data-author]','[data-role]','[class*="markdown"]'];
      layout=stats.map(q=>document.querySelectorAll(q).length);
      const zone='main,[role="main"],[role="log"],[data-testid="conversation-panel"],#thread,#conversation';
      const turn='article,[role="article"],[data-turn],[data-turn-id],[data-message-id],[data-message-role],[data-author="user"],[data-author="assistant"],[data-role="user"],[data-role="assistant"],[data-testid="user-message"],[data-testid="assistant-message"]';
      const userLabel=/^(?:you(?: said)?|user|你(?:说|问)?|您(?:说|问)?|用户)(?:\s*[:：])?$/i;
      const botLabel=/^(?:ChatGPT(?: said|\s*说|\s*回复)?|assistant|助手)(?:\s*[:：])?$/i;
      const labelRole=t=>userLabel.test(t.trim())?'user':botLabel.test(t.trim())?'assistant':'';
      const userBody='.user-message-bubble-color,[class*="user-message-bubble"],[data-testid="user-message"],[data-message-role="user"]';
      const botBody='.markdown,.prose,[class*="markdown-body"],[class*="markdownBody"],[data-testid="assistant-message"],[data-message-role="assistant"]';
      const hint='[class*="sr-only"],[class*="visually-hidden"],h5,h6,[role="heading"]';
      const action='button[aria-label],button[title],button[data-testid],[role="button"][aria-label]';
      const kind=el=>{
        const s=[el.getAttribute('aria-label'),el.getAttribute('title'),el.getAttribute('data-testid')].filter(Boolean).join(' ');
        if(/thumbs.?up|thumbs.?down|good response|bad response|like response|dislike response|good-response|bad-response|read aloud|朗读|赞同|不赞同|好评|差评|回复得好|回复不好|好回答|差回答|点赞|点踩|顶一下|踩一下|有帮助|没有帮助/i.test(s))return 'assistant';
        if(/edit message|edit-message|编辑消息|编辑提示|编辑提问|编辑问题|修改消息/i.test(s))return 'user';
        if(/^(?:copy|复制|copy message|复制消息|copy-turn-action-button|复制回答|复制回复|拷贝)(?:\s|$)/i.test(s))return 'copy';
        return '';
      };
      const roots=[document];
      for(const el of document.querySelectorAll('main *,[role="main"] *')){
        if(el.shadowRoot&&!el.closest(skip))roots.push(el.shadowRoot);
      }
      const data=[];
      for(const scope of roots){
        const within=e=>!e.closest(skip)&&!!(e.closest(zone+','+turn)||scope!==document);
        const marks=new Map();
        for(const el of scope.querySelectorAll(turn+','+userBody+','+botBody+','+hint+','+action)){
          if(!within(el)||el.closest('code,pre'))continue;
          let tag='';
          if(el.matches(turn)){
            for(const name of ['data-turn','data-message-role','data-role','data-author','aria-label']){
              tag=labelRole(el.getAttribute(name)||'');if(tag)break;
            }
          }
          if(!tag&&el.matches(hint)&&!el.closest(botBody+','+userBody))tag=labelRole(el.textContent||'');
          if(!tag&&el.matches(userBody))tag='user';
          if(!tag&&el.matches(action)&&!el.closest(botBody+','+userBody))tag=kind(el);
          if(tag)marks.set(el,tag);
        }
        let copyCount=0;
        for(const v of marks.values())if(v==='copy')copyCount++;
        layout.push(marks.size,copyCount);
        const copies=new Map();
        for(const [el,tag] of marks){
          if(tag!=='copy'||el.closest('pre,code'))continue;
          for(let n=el;n&&n!==scope;n=n.parentElement)copies.set(n,(copies.get(n)||0)+1);
        }
        const assigned=[];
        function capture(box,role){
          if(!box||!within(box)||box.closest(skip)||box.matches(zone)||box.closest('button,[role="button"]'))return false;
          if(assigned.some(n=>n===box||n.contains(box)||box.contains(n)))return true;
          if((copies.get(box)||0)>1)return false;
          if(!visible(box)&&![...box.children].some(visible))return false;
          const selects=role==='user'?userBody+',.whitespace-pre-wrap,[data-message-content]':botBody+',[data-message-content]';
          let chunks=Array.from(box.querySelectorAll(selects)).filter(x=>!x.closest(skip)&&visible(x));
          chunks=chunks.filter(n=>!chunks.some(x=>x!==n&&x.contains(n)));
          if(!chunks.length)chunks=[box];
          const pieces=[];
          for(const part of chunks){
            const clone=part.cloneNode(true);
            for(const x of clone.querySelectorAll(skip+',button,[role="button"],[role="toolbar"],[aria-live],.sr-only,[class*="visually-hidden"],svg,script,style,textarea,input,select,[data-testid*="attachment"],[data-testid*="file-card"]'))x.remove();
            for(const x of clone.querySelectorAll('h5,h6,[role="heading"]'))if(labelRole(x.textContent||''))x.remove();
            for(const x of clone.querySelectorAll('br,p,div,li,section,pre,tr,h1,h2,h3,h4,h5,h6,blockquote'))x.after('\n');
            for(const x of clone.querySelectorAll('td,th'))x.after('\t');
            const txt=(clone.textContent||'').trim().replace(/\n{3,}/g,'\n\n');
            if(txt&&(!labelRole(txt)||part.matches(userBody+','+botBody)))pieces.push(txt);
          }
          const text=pieces.join('\n\n');
          if(!text)return false;
          const mid=box.closest('[data-message-id],[data-turn-id]')?.getAttribute('data-message-id')||box.closest('[data-turn-id]')?.getAttribute('data-turn-id')||'';
          assigned.push(box);data.push({box,role,text,...(/^[\w-]{8,100}$/.test(mid)?{mid}:{})});
          return true;
        }
        for(const [el,tag] of marks){
          if(tag==='copy')continue;
          const container=el.closest(turn);
          if(container&&(copies.get(container)||0)<=1&&capture(container,tag))continue;
          if(el.matches(userBody)&&capture(el,tag))continue;
          for(let n=el.parentElement;n&&!n.matches(zone)&&within(n);n=n.parentElement){
            if((copies.get(n)||0)>1)break;
            if(n.querySelector('form,textarea,[contenteditable="true"]'))break;
            if(n.querySelector(roleBody(tag))&&capture(n,tag))break;
            if(!el.matches(action)&&!n.matches('[role="toolbar"]')&&capture(n,tag))break;
            if(el.matches(action)&&copies.get(n)===1&&n.querySelector('p,li,pre,table,.whitespace-pre-wrap')&&capture(n,tag))break;
          }
        }
        function roleBody(tag){return tag==='user'?userBody+',.whitespace-pre-wrap':botBody}
        for(const el of scope.querySelectorAll(botBody)){
          if(!within(el)||el.closest(userBody+',pre,code')||assigned.some(n=>n.contains(el)))continue;
          if(el.closest(turn)||el.closest(zone)&&(copyCount||assigned.length))capture(el,'assistant');
        }
      }
      data.sort((a,b)=>a.box.compareDocumentPosition(b.box)&4?-1:1);
      for(const {box,...item} of data){
        if(item.mid&&seen.has(item.mid))continue;
        if(item.mid)seen.add(item.mid);
        messages.push(item);
      }
    }
    let shape=[];
    if((!messages.length||!candidates.length)&&document.elementFromPoint){
      // Inspect the central chat scroll region of the explicitly bound conversation.
      const deny='nav,aside,header,footer,form,dialog,[role="navigation"],[role="menu"],[role="dialog"],[role="complementary"],[role="textbox"],[contenteditable="true"],[hidden],[inert],[aria-hidden="true"],[id="sidebar"],[id^="sidebar-"]:not(main),[class~="sidebar"]:not(main),[data-sidebar="sidebar"],[data-slot="sidebar"]';
      const xy=[Math.floor(innerWidth*.57),Math.floor(innerHeight*.5)];
      let hit=document.elementFromPoint(...xy);
      for(let k=0;k<6&&hit?.shadowRoot;k++){
        const next=hit.shadowRoot.elementFromPoint(...xy);if(!next||next===hit)break;hit=next;
      }
      const chain=[];
      for(let e=hit;e&&e!==document.body&&e!==document.documentElement;e=e.parentElement||e.getRootNode().host)chain.push(e);
      const scroll=chain.find(e=>e.clientHeight>innerHeight*.4&&e.clientWidth>innerWidth*.30&&/auto|scroll|overlay/.test(getComputedStyle(e).overflowY));
      const host=scroll||chain.find(e=>e.matches('main,[role="main"],#thread'))||chain.find(e=>e.clientHeight>=innerHeight*.65&&e.clientWidth>innerWidth*.4&&e.clientWidth<innerWidth*.99);
      const tags='DIV SECTION MAIN ARTICLE BUTTON SPAN H1 H2 H3 H4 H5 H6 P UL OL LI PRE CODE TABLE FORM NAV ASIDE HEADER FOOTER IFRAME A SVG BR BLOCKQUOTE STRONG STYLE SCRIPT TEXTAREA HR LABEL'.split(' ');
      const css=e=>typeof e.className==='string'?e.className:'';
      function fingerprint(s){
        if(!s)return 0;
        let v=2166136261;
        for(let i=0;i<s.length;i++)v=Math.imul(v^s.charCodeAt(i),16777619);
        return v>>>0;
      }
      function desc(e,parent){
        const b=e.getBoundingClientRect(),cs=getComputedStyle(e),s=css(e);
        const flags=(e===host?1:0)+(e===hit?2:0)+(e.closest(deny)?4:0)+(e.shadowRoot?8:0)+(e.matches('button,[role="button"]')?16:0)+(e.getAttribute('aria-label')?32:0)+(cs.whiteSpace==='pre-wrap'?64:0)+(cs.justifyContent==='flex-end'?128:0)+(cs.alignItems==='flex-end'?256:0)+(cs.borderRadius&&parseFloat(cs.borderRadius)>=12?512:0)
          +(e.matches(deny)?1024:0)+(e.matches('[inert],[hidden],[aria-hidden="true"]')?2048:0)
          +(e.matches('.sr-only,[class*="visually-hidden"]')?4096:0)
          +(e.matches('button,[role="button"]')?(/复制|copy/i.test(e.getAttribute('aria-label')||'')?8192:/edit|编辑/i.test(e.getAttribute('aria-label')||'')?16384:/thumb|response|赞|踩|朗读|好评|差评/i.test(e.getAttribute('aria-label')||'')?32768:0):0);
        return [parent,tags.indexOf(e.tagName.toUpperCase())+1,fingerprint(s),fingerprint(s.split(/\s+/)[0]),Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height),e.childElementCount,flags];
      }
      const inspect=!messages.length||!custom;
      if(inspect){
        shape=chain.slice(0,25).map(e=>desc(e,-1));
        const walk=(e,parent,depth)=>{
          if(depth>26||shape.length>=950||e.matches('script,style,svg,link,path,meta,template'))return;
          const idx=shape.length;
          shape.push(desc(e,parent));
          if((e!==host&&e.closest(deny))||e.matches('pre,code,button,table,ul,ol,svg,p,iframe,[role="button"]'))return;
          let next=Array.from(e.shadowRoot?.children||e.children);
          if(next.length>12)next=next.slice(0,3).concat(next.slice(-9));
          for(const k of next)walk(k,idx,depth+1);
        };
        if(host)walk(host,-1,0);
        // Anonymous, fixed numeric categories identify matched speaker markers.
        if(host)layout.push(host.closest(deny)?1:0);
      }
      if(host&&!host.closest(deny)&&!messages.length){
        let nodes=Array.from(host.querySelectorAll('*'));
        for(const e of nodes)if(e.shadowRoot)nodes.push(...e.shadowRoot.querySelectorAll('*'));
        const blocked=deny+',button,[role="button"],[role="toolbar"],[role="listbox"],pre,code,svg,textarea,select';
        const candidates=[];
        for(const el of nodes){
          if(el.matches('path,svg,use,script,style')||el.closest(blocked))continue;
          const s=css(el);
          let role=el.getAttribute('data-message-author-role')||el.getAttribute('data-turn');
          if(!role)role=el.matches('.user-message-bubble-color')?'user':el.matches('.markdown.prose')?'assistant':'';
          let picked=el;
          if(!role&&Array.isArray(preset)){
            for(const rule of preset){
              const [kind,hash,mode,tag,up,path,proof]=rule;
              if(!hash||!s||fingerprint(mode?s.split(/\s+/)[0]:s)!==hash||tags.indexOf(el.tagName.toUpperCase())+1!==tag)continue;
              if(proof&&!Array.from(el.querySelectorAll('*')).some(x=>fingerprint(css(x))===proof))continue;
              let p=el;
              for(let j=0;j<up&&p&&p!==host;j++)p=p.parentElement;
              if(!p||p===host||!host.contains(p))continue;
              for(const ix of path)p=p?.children[ix];
              if(!p||p.closest(blocked)||p.querySelector('form,nav,aside,textarea,[contenteditable="true"]'))continue;
              picked=p;role=kind===1?'user':'assistant';break;
            }
          }
          if(!['assistant','user'].includes(role)||candidates.some(x=>x.picked.contains(picked)||picked.contains(x.picked)))continue;
          if(!visible(picked)&&![...picked.children].some(visible))continue;
          if(picked.querySelectorAll('button').length>24)continue;
          candidates.push({role,picked});
        }
        for(const {role,picked} of candidates){
          const clone=picked.cloneNode(true);
          for(const z of clone.querySelectorAll(deny+',button,svg,[role="button"],[role="toolbar"],.sr-only,style,script,textarea,select,input,[data-testid*="attachment"],[data-testid*="file-card"]'))z.remove();
          for(const z of clone.querySelectorAll('br,div,section,p,pre,li,tr,h1,h2,h3,h4,h5,h6,blockquote'))z.after('\n');
          for(const z of clone.querySelectorAll('th,td'))z.after('\t');
          const text=(clone.textContent||'').trim().replace(/\n{3,}/g,'\n\n');
          if(text)messages.push({role,text});
        }
      }
    }
    // Avoid recording one-sided snapshots when the layout has no explicit author markers.
    if(!candidates.length&&!custom&&messages.length&&document.elementFromPoint&&new Set(messages.map(m=>m.role)).size<2)messages.length=0;
    const title=String(document.title||'').replace(/^(?:ChatGPT|OpenAI)\s+[-–—|]\s+/i,'')
      .replace(/\s+[-–—|]\s+(?:ChatGPT|OpenAI)$/i,'').trim().slice(0,96);
    return {messages,title:/^(ChatGPT|OpenAI|New chat|新对话|新聊天)$/i.test(title)?'':title,
      shape,layout,stage:messages.length?'read':candidates.length?'empty':'no_turns'};
  }
