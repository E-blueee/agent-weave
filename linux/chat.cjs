  function dock(st){
    const helper=path.join(process.resourcesPath,'weave','services','dock.py');
    if(st.dock)return;
    const native=st.win.getNativeWindowHandle().readUInt32LE(0);
    const child=st.dock=spawn('/usr/bin/python3',['-B',helper,String(native),st.token],
      {stdio:['pipe','pipe','ignore'],env:{...process.env,PYTHONPATH:'',PYTHONHOME:''}});
    const fail=()=>errorPanel(st,'无法嵌入 Chrome 窗口，请返回后重试。');
    child.stdin.on('error',fail);child.once('error',fail);child.once('exit',fail);
    child.stdout.once('data',buf=>{
      if(states.get(st.host)!==st)return;
      if(buf.toString().trim()!=='ready'){fail();return}
      clearTimeout(st.deadline);
      tell(st,'show');
      publish(st,'已接入 Chrome · 正在打开原网页');
    });
    bounds(st);
  }
  function chromeConnect(st){
    if(states.get(st.host)!==st)return;
    const sock=st.sock=net.createConnection('/run/user/'+process.getuid()+'/t3-chat-chrome.sock');
    let connected=false,buf='';
    sock.setEncoding('utf8');
    sock.once('connect',()=>{
      if(states.get(st.host)!==st){sock.destroy();return}
      connected=true;tell(st,'create',{url:st.dest});
    });
    sock.on('data',data=>{
      buf+=data;if(buf.length>17000000){sock.destroy();return}
      let end;
      while((end=buf.indexOf('\n'))!==-1){
        const line=buf.slice(0,end);buf=buf.slice(end+1);
        if(states.get(st.host)!==st)return;
        try{
          const m=JSON.parse(line);
          if(m.token!==st.token)continue;
          if(m.kind==='created')dock(st);
          if(m.kind==='state')state(st,m);
          if(m.kind==='snapshot'&&m.serial===st.waiter?.serial)st.waiter?.done(m.result);
          if(m.kind==='closed'||m.kind==='failure')errorPanel(st,'专用 Chat 窗口已关闭。请重新打开项目里的对话。');
        }catch{errorPanel(st,'连接异常，请返回后重试。')}
      }
    });
    sock.on('error',()=>{});
    sock.once('close',()=>{
      if(states.get(st.host)!==st)return;
      if(!connected&&st.tries++<12){
        if(st.tries===1&&!fs.existsSync(socketPath)){
          const chrome=spawn('/usr/bin/google-chrome-stable',['--no-startup-window'],{detached:true,stdio:'ignore'});
          chrome.on('error',()=>{});chrome.unref();
        }
        st.retry=setTimeout(()=>chromeConnect(st),450);return;
      }
      if(!connected){
        clearTimeout(st.deadline);
        dialog.showMessageBox(st.win,{type:'question',buttons:['使用独立网页','取消'],defaultId:1,cancelId:1,
          message:'没有连接到 Agent Weave Project Chat 扩展',detail:'可启用 Chrome 扩展后重试，或使用独立网页。独立网页可能需要单独登录。'})
          .then(({response})=>{
            if(states.get(st.host)!==st)return;
            if(response===0)openView(st);
            else errorPanel(st,'未打开 Chat，请启用扩展后重试。');
          }).catch(()=>errorPanel(st,'无法打开独立网页。'));
        return;
      }
      errorPanel(st,'与 Chrome 的连接已关闭，请重新打开。');
    });
  }
