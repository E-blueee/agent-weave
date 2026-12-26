  // This view has its own web session, no T3 preload and no access to other browser tabs.
  function layoutView(st){
    const [w,h]=st.win.getContentSize(), scale=st.host.getZoomFactor();
    const x=Math.min(w,Math.round(st.rect.x*scale));
    const y=Math.max(38,Math.round(st.rect.y*scale));
    st.view.setBounds({x,y,width:Math.max(1,Math.min(w-x,Math.round(st.rect.width*scale))),
      height:Math.max(1,Math.min(h-y,Math.round(st.rect.height*scale)))});
  }
  function disposeView(st){
    const v=st.view;
    if(!st.win.isDestroyed())st.win.contentView.removeChildView(v);
    if(!v.webContents.isDestroyed())v.webContents.close();
    st.view=null;
  }
  async function webSnapshot(st,key){
    const wc=st.view.webContents;
    if(!onKey(st,key)||chatKey(wc.getURL())!==key)return null;
    const source=/*EXTRACT*/;
    const code='('+source+')('+JSON.stringify(key)+',[])';
    let timer;
    try{
      const result=await Promise.race([
        wc.executeJavaScriptInIsolatedWorld(114,[{code}]),
        new Promise(resolve=>{timer=setTimeout(()=>resolve(null),4500)})
      ]);
      return !wc.isDestroyed()&&chatKey(wc.getURL())===key&&onKey(st,key)?result:null;
    }finally{clearTimeout(timer)}
  }
  function openView(st){
    const {WebContentsView}=require('electron');
    const view=st.view=new WebContentsView({webPreferences:{
      sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,
      partition:'persist:agent-weave-desktop-project-chat'
    }});
    const wc=view.webContents;
    wc.setWindowOpenHandler(()=>({action:'deny'}));
    wc.session.setPermissionRequestHandler((_,__,answer)=>answer(false));
    wc.session.setPermissionCheckHandler(()=>false);
    const restrict=(ev,url)=>{
      try{if(new URL(url).protocol==='https:')return}catch{}
      ev.preventDefault();
    };
    wc.on('will-navigate',restrict);
    wc.on('will-redirect',restrict);
    function update(loaded){
      if(states.get(st.host)!==st||wc.isDestroyed())return;
      state(st,{url:wc.getURL(),ready:loaded});
    }
    wc.on('did-start-navigation',(_,url,inPage,main)=>{if(main)update(false)});
    wc.on('did-finish-load',()=>update(true));
    wc.on('did-navigate-in-page',(_,url,main)=>{if(main)update(true)});
    wc.on('render-process-gone',()=>errorPanel(st,'Chat 页面意外退出，请重新打开。'));
    clearTimeout(st.deadline);
    st.win.contentView.addChildView(view);
    layoutView(st);
    wc.loadURL(st.dest).catch(err=>{
      if(err.code!=='ERR_ABORTED')errorPanel(st,'ChatGPT 页面无法加载，请检查网络后重试。');
    });
  }
