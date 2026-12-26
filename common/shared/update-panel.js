// Hosted in the native About route. Never call the upstream application updater.
function AwPersonalUpdates(){
 const h=Rn.createElement;
 const zh=(window.awWorkspaceLanguage?.()||navigator.language).startsWith('zh');
 const L=(cn,en)=>zh?cn:en;
 const [info,set]=Rn.useState({}),[busy,wait]=Rn.useState('status'),[error,warn]=Rn.useState('');
 const request=Rn.useRef(0);
 async function run(op){
  const id=++request.current;
  wait(op);warn('');
  try{
   const data=await window.awPersonalUpdate(op,zh?'zh':'en');
   if(request.current!==id||data.cancelled)return;
   if(data.error)warn(data.error);
   else set(data)
  }catch{if(request.current===id)warn('failed')}
  finally{if(request.current===id)wait('')}
 }
 Rn.useEffect(()=>{
  if(window.awPersonalUpdate)void run('status');
  return()=>{request.current++}
 },[]);
 if(!window.awPersonalUpdate)return null;
 const errors={
  zip:L('此安装来自压缩包。请用 Git 克隆 Agent Weave 公开仓库以启用在线更新。','Use a Git checkout for online updates.'),
  git:L('找不到 Git，请先安装 Git。','Git is required.'),
  origin:L('仓库来源不匹配，已停止。','Unexpected repository. Update stopped.'),
  branch:L('仅正式版 main 和开发版 dev 支持在线更新。','Online updates require the main or dev branch.'),
  unsupported:L('目标版本暂不支持渠道切换。当前渠道已保留。','The target build does not yet support channel switching. Your channel is unchanged.'),
  dirty:L('源码目录有未提交的修改，请先保存到 Git。','Commit or stash your local changes first.'),
  network:L('无法读取公开仓库，请检查 GitHub 连接。','Check your connection to GitHub.'),
  checkout:L('无法核对仓库或版本，请检查本地 Git 状态。','Cannot verify the checkout. Check Git status.'),
  diverged:L('本地有独立提交，无法快进。请先核对差异。','Local commits prevent a fast-forward. Review the differences.'),
  changed:L('版本已变化，请重新检查。','Version changed. Check again.'),
  busy:L('另一个窗口正在更新，请稍后再试。','Another window is updating. Try again later.'),
  launcher:L('请使用安装时的启动器打开 Agent Weave。','Open Agent Weave with the launcher from your installation.'),
  rollback:L('无法验证上一构建，未回退。','Previous build could not be verified.'),
  failed:L('操作失败。请检查安装环境和可用空间，再重新检查。','Check the installation and free disk space, then retry.')
 };
 const status={status:L('正在读取本机版本…','Reading local version…'),check:L('正在检查更新…','Checking for updates…'),
  install:L('正在准备更新，请保持 Agent Weave 打开…','Preparing update. Keep Agent Weave open…'),
  rollback:L('正在核验上一构建…','Verifying previous build…')};
 const short=tag=>tag?.replace(/-[a-f0-9]{10}$/,'')||'—';
 const label=channel=>channel==='dev'?L('开发版 · dev','Development · dev'):L('正式版 · main','Stable · main');
 const other=info.channel==='dev'?'main':'dev';
 const switching=info.target&&info.target!==info.channel&&!error;
 const staged=info.current&&info.running!==info.current;
 const version=(label,tag)=>h('div',{className:'awu-version'},h('span',null,label),h('b',{title:tag},short(tag)),
    tag&&h('code',null,tag.match(/-([a-f0-9]{10})$/)?.[1]));
 function action(op,name,primary=false){
  return h('button',{type:'button',disabled:!!busy,className:primary?'awu-primary':'',onClick:()=>run(op)},name)
 }
 const log=info.changes||AW_PERSONAL_LOG;
 return h('section',{className:'awu','aria-label':L('版本与更新','Version and updates')},
  h('h2',null,L('版本与更新','Version and updates')),
  h('div',{className:'awu-body'},
   h('div',{className:'awu-line'},h('strong',null,'Agent Weave'),h('span',null,info.platform==='windows'?'Windows':info.platform==='linux'?'Linux':'')),
   info.channel&&h('div',{className:'awu-line awu-channel'},
    h('div',null,L('更新渠道','Update channel'),' · ',label(info.channel)),
    switching?action('status',L('取消切换','Cancel switch')):
     action('check-'+other,L('查看','Review ')+label(other))),
   version(L('当前运行','Running'),info.running),
   staged&&version(L('下次启动','Next launch'),info.current),
   info.available&&!error&&version(switching?label(info.target):L('可用更新','Available'),info.version),
   info.previous&&version(L('可回退至','Previous'),info.previous),
   h('div',{role:'status',className:error?'awu-error':'awu-message'},
    busy?(status[busy]||status.check):error?(errors[error]||errors.failed):
    switching?L('确认安装后，本机源码将切换分支。开发版可能不稳定。','Confirming installation switches the local branch. Development builds may be unstable.'):
    info.available?L('新版本已就绪，可下载并安装。','An update is available.'):
    staged?L('已准备好。完成当前任务后，正常退出并重开 Agent Weave 即可生效。','Ready for the next launch. Finish active work before restarting Agent Weave.'):
    info.git===false?errors.zip:info.tip?L('已是最新版本。','Up to date.'):L('仅更新本机 Agent Weave。不会自动重启或迁移会话。','Updates only this computer. No automatic restart or chat migration.')),
   log&&h('details',{key:log},h('summary',null,L('更新日志','Release notes')+(info.changes?' · '+info.version:'')),h('div',null,log)),
   h('div',{className:'awu-buttons'},
    info.git!==false&&!switching&&action('check',L('检查更新','Check for updates'),!info.available||!!error),
    info.available&&!error&&action('install',switching?L('切换渠道并安装','Switch channel and install'):L('下载并安装','Download and install'),true),
    info.previous&&action('rollback',L('回退版本','Roll back')))))
}
