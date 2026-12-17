// Rebuild the bilingual UI illustrations with Node 24, rsvg-convert and Noto Sans CJK SC.
// All data below is fictional. No app connection, filesystem input or network requests.
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const out=fileURLToPath(new URL('../docs/images/',import.meta.url));
const ink='#162940', teal='#007563', dim='#55667b', line='#dfe6ec', tint='#ddf5ed', blue='#4559b1', pale='#eff2ff';
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for (const locale of ['en','zh-CN']) {
 const zh=locale==='zh-CN', tr=(a,b)=>zh?b:a;
 const folder=out+locale; mkdirSync(folder,{recursive:true});
 let svg='', no=0;
 function box(x,y,w,h,c='#fff',r=10,stroke='none',extra=''){
   svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+stroke+'" '+extra+'/>';
 }
 function text(x,y,t,size=22,c=ink,bold=false,align='start',max=1080-x){
   const width=[...String(t)].reduce((w,l)=>w+(/[^\x00-\x7f]/.test(l)?1:/[MW@%]/.test(l)?.91:/[il tj1.]/.test(l)?.36:.61),0);
   const s=Math.min(size,Math.floor(max/Math.max(width,1)));
   if(s<15)throw Error('Label too wide '+t+' '+s);
   svg+='<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" font-size="'+s+'" font-weight="'+(bold?700:400)+'" fill="'+c+'">'+escape(t)+'</text>';
 }
 function path(d,c,w=2,extra=''){svg+='<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none" '+extra+'/>'}
 function dot(x,y,c,r=5){svg+='<circle cx="'+x+'" cy="'+y+'" fill="'+c+'" r="'+r+'"/>'}
 function chip(x,y,width,v,bg=tint,c=teal){box(x,y,width,35,bg,9);text(x+width/2,y+24,v,17,c,true,'middle',width-12)}
 function input(x,y,width,label){box(x,y,width,46,'#fff',10,'#c3cedc');text(x+15,y+30,label,20,ink,false,'start',width-40)}
 function rule(y){path('M 321 '+y+' H 1019',line,1)}
 function start(title,section,items,active=0){
  no++;svg='<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="430" viewBox="0 0 1080 430" font-family="Liberation Sans, Noto Sans CJK SC, sans-serif">';
  box(0,0,1080,430,'#ecf1f5',16);box(19,21,1042,395,'#d4dfe6',17);
  box(19,16,1042,395,'white',17,line);box(19,16,1042,62,ink,16);box(19,58,1042,20,ink,0);
  path('M45 39 L54 53 L64 37 L73 51','#55e1c0',5);path('M45 49 L54 35 L64 51 L73 37','#b3beff',4);
  text(91,55,'Agent Weave',24,'white',true);text(292,54,'/   '+section,19,'#c5d6e3',false,'start',470);
  dot(874,47,'#5cdbc0');text(890,54,tr('DEMO','示例'),16,'#bcf3e9',true);text(1027,55,String(no).padStart(2,'0'),21,'#d5e0ee',true,'end',70);
  box(20,78,263,314,'#f6f8fb',0);box(20,377,263,33,'#f6f8fb',15);box(254,364,29,46,'#f6f8fb',0);path('M283 79V410',line,1);
  text(45,125,tr('WORKSPACE','工作区'),16,dim,true);
  items.forEach((t,i)=>{const y=144+56*i,b=i===active;
    if(b){box(34,y,234,47,tint,10);box(34,y+10,4,27,teal,2)}
    if(t.startsWith('+'))text(52,y+30,t,19,teal,true,'start',195);
    else {box(52,y+14,18,18,b?teal:'#c9d4e2',5);path('M57 '+(y+23)+' h8','white',2);text(82,y+31,t,20,b?teal:dim,b,'start',176)}
  });
  text(322,128,title,28,ink,true,'start',703);
 }
 function end(file){
  execFileSync('rsvg-convert',['-o',folder+'/'+file+'.png'],{input:svg+'</svg>'});
 }
 function row(i,a,b,tag,accent=0){
   let y=152+i*78;
   if(accent)box(312,y,723,71,accent===1?'#effaf6':'#f3f5ff',10);else if(i)rule(y-4);
   text(332,y+29,a,21,ink,true,'start',485);text(332,y+55,b,18,dim,false,'start',495);
   if(tag)chip(845,y+17,171,tag,accent===2?pale:tint,accent===2?blue:teal)
 }
 const lab=tr('Atlas Studio','星图工作室'),desk=tr('Desk','书房电脑'),laptop=tr('Notebook','笔记本');
 const memory=tr('Memory','记忆管理'),notes=[lab,tr('Field notes','田野笔记'),tr('Global notes','全局记忆'),tr('Settings','设置')];
 const ruleText=tr('Keep headings in sentence case','标题统一使用句首大写'),task=tr('Check duplicate headings','验证重复标题的跳转位置');
 const convo=tr('Threads','对话'),draft=tr('Export guide','导出指南'),threads=[draft,tr('Search index','搜索索引'),tr('Color palette','配色方案'),tr('+ New thread','+ 新建对话')];
 const proj=tr('Projects','项目'),projects=[lab,tr('Paper Trail','纸上足迹'),tr('Orbit UI','轨道界面'),tr('Archive','工作区归档')];
 const docs=tr('Documents','文档'),files=['guide.md','proposal.docx','launch.pptx','notes.md'];
 const monitor=tr('Experiments','实验监控'),runs=[tr('Overview','概览'),tr('Run A','实验 A'),tr('Run B','实验 B'),tr('Compare','实验对比')];
 const model=tr('Agents','智能体'),agents=['Codex','Qoder A','Qoder B','Claude'];
 const ready=tr('Ready','就绪'),open=tr('Open','打开'),preview=tr('Preview','预览'),restore=tr('Restore','恢复');
 function progress(y,f,c=teal){box(325,y,690,12,'#e3eaf1',6);box(325,y,Math.round(f*690),12,c,6)}
 function chart(both=false,select=false){
  for(let i=0;i<4;i++){const y=206+i*44;path('M375 '+y+'H1015',line,1);text(360,y+6,(1.6-.4*i).toFixed(1),16,dim,false,'end',47)}
  if(select){box(581,200,207,144,'#d5edea',1);path('M581 200V344 M788 200V344',teal,1.5)}
  for(let j=0;j<=(both?1:0);j++){
   let d='';for(let i=0;i<=100;i++){
    let x=375+i*6.4,y=208+108*(1-Math.exp(-i/(22+13*j)))+7*Math.sin(i*.7+j)+4*Math.sin(i*1.86)-j*16;
    d+=(i?' L':'M')+x+' '+y.toFixed(1);if(i===100)dot(x,y,j?blue:teal)
   }path(d,j?blue:teal,3)
  }
  for(let i=0;i<=4;i++)text(375+160*i,375,(i*500).toString(),17,dim,false,'middle',70);
 }
 start(tr('Shared project memory','共享项目记忆'),memory,notes);
 row(0,ruleText,tr('Rule    ·    v2    ·    Pinned','规则    ·    v2    ·    已置顶'),tr('Active','有效'),1);
 row(1,task,tr('Current task    ·    v1','当前任务    ·    v1'),tr('History','历史版本'));
 row(2,tr('Keep diagrams as vectors','图表保留矢量格式'),tr('Decision    ·    Check before use','决策    ·    核对后启用'),tr('Review','待确认'),2);end('memory');
 start(tr('Preview context','预览上下文'),memory,notes);
 input(324,154,690,tr('What should I test before exporting?','导出前还要验证哪些内容？'));
 box(324,218,690,108,'#effaf6');text(346,258,'01    '+ruleText,21,teal,true);text(346,298,'02    '+task,21,teal,true);
 text(324,369,tr('2 notes    ·    Local preview','2 条记忆    ·    本地预览'),19,dim);chip(823,343,193,preview,teal,'white');end('preview');
 start(tr('History across agents','跨智能体历史记录'),convo,threads);
 row(0,'01    Codex',tr('Added anchors to headings.','已为标题生成锚点。'),tr('Turn 1','第 1 轮'));
 row(1,'02    Qoder',tr('Two headings still share one anchor.','两个同名标题的锚点仍然相同。'),tr('Turn 2','第 2 轮'),1);
 row(2,'03    Codex',tr('Try a numbered suffix, then rerun the test.','尝试加上数字后缀，再次测试。'),tr('Turn 3','第 3 轮'));end('history');
 start(tr('Context mode','上下文模式'),convo,threads);
 row(0,tr('Native first','原生优先'),tr('Keep the provider’s own history.','沿用提供方的原生会话历史。'),tr('Selected','已选择'),1);
 row(1,tr('Collaboration','协作'),tr('Use shared notes when retrieval is enabled.','启用自动加载后，可使用共享记忆。'),'');
 row(2,tr('Independent review','独立复核'),tr('Leave out automatic project notes.','不自动附加项目记忆。'),'');end('modes');
 start(tr('Context window','上下文窗口'),convo,threads);
 text(325,196,'74%',44,teal,true);text(475,194,tr('74k of 100k tokens','已使用 7.4 万 / 10 万词元'),22,dim);
 progress(221,.74);text(325,288,tr('Last reported by the provider','提供方最近一次上报的数据'),21,dim);
 chip(325,330,268,tr('Compact manually','手动压缩'),teal,'white');chip(612,330,295,tr('Create handoff excerpt','生成交接摘录'),pale,blue);end('context');
 start(tr('Handoff excerpt','工作交接摘录'),convo,threads);
 box(324,157,691,154,'#f7f9fc',10,line);
 text(345,196,tr('Decision     Keep heading IDs stable.','已决定    保持标题标识稳定。'),21,ink,true);
 text(345,237,tr('Verified      The first link jumps to the right section.','已验证    首个链接能跳转到正确章节。'),20);
 text(345,278,tr('Next            Test the second occurrence of the title.','下一步    检查第二个同名标题的跳转。'),20);
 chip(325,339,185,tr('Copy','复制'));chip(789,339,226,tr('Insert into draft','插入草稿'),teal,'white');end('handoff');
 start(tr('Thread outline','对话目录'),convo,threads);
 input(325,151,688,tr('Search questions    /    export','搜索提问    /    导出'));
 row(1,tr('Which formats can we export?','可以导出哪些格式？'),tr('Question 4','第 4 个问题'),tr('Jump','跳转'),1);
 row(2,tr('Can we export just one chapter?','能否只导出一个章节？'),tr('Question 9','第 9 个问题'),tr('Jump','跳转'));end('outline');
 start(tr('Branch from a reply','从历史回复创建分支'),convo,threads);
 box(324,152,688,57,'#f2f5fa');text(345,189,tr('Reply 06     Start with a single-page export.','第 6 条回复    先做单页导出。'),21,ink,true);
 path('M365 211V333Q365 350 382 350H410M365 247Q365 264 382 264H410',blue,3);
 dot(410,264,blue);dot(410,350,teal);text(437,269,tr('Original    /    Single page','原对话    /    单页导出'),22);text(437,356,tr('Branch    /    Multiple chapters','分支    /    多章节导出'),22,teal,true);
 chip(844,328,165,tr('Branch','创建分支'),teal,'white');end('branch');
 start(tr('Ask about a selection','划词追问'),convo,threads);
 text(325,185,tr('To preserve the original order,','为了保留原有顺序，'),22);
 box(323,200,419,37,'#dbe7ff');text(329,226,tr('append a suffix to duplicate IDs.','给每个重复的标识追加一个后缀。'),22,blue,true);
 box(389,250,623,128,'white',15,'#94a6c1');text(410,286,tr('Side chat','小窗追问'),20,teal,true);text(982,286,'×',23,dim);
 text(410,342,tr('Show a short example.','给我一个简短的例子。'),21);chip(880,317,110,tr('Send','发送'),teal,'white');end('side-chat');
 start(tr('Goal mode','目标模式'),convo,threads);
 text(325,182,tr('Verify every internal link in the guide.','逐个验证指南中的内部链接。'),23,ink,true);
 text(325,232,tr('Round 6 of 20','第 6 轮 / 共 20 轮'),22,teal,true);progress(251,.30);
 text(325,333,tr('Round limit','轮次上限'),20,dim);
 [5,10,20,40].forEach((x,i)=>chip(466+i*84,309,70,''+x,x===20?teal:'#edf2f6',x===20?'white':dim));
 chip(840,309,175,tr('Pause goal','暂停目标'),pale,blue);end('goals');
 start(tr('Independent reviews','多模型独立评审'),convo,threads);
 input(325,153,688,tr('Which links can fail after a rename?','重命名后哪些链接会失效？'));
 ['Codex','Qoder'].forEach((n,i)=>{
  const x=325+350*i;box(x,214,337,100,i?pale:'#ebf8f4');
  text(x+18,249,n,21,i?blue:teal,true);
  text(x+18,290,i?tr('Check the contents page.','检查目录页的链接。'):tr('Check saved bookmarks.','检查已保存的书签。'),20)
 });
 text(325,361,tr('2 reviews    ·    1 optional synthesis','2 次评审    ·    可选 1 次汇总'),19,dim);
 chip(820,335,193,tr('Summarize','汇总意见'),teal,'white');end('reviews');
 start(tr('One project, several folders','多目录项目'),proj,projects);
 input(325,153,688,lab);row(1,'atlas / docs',tr('Primary working folder','主工作目录'),tr('Primary','主目录'),1);
 row(2,'atlas / assets',tr('Additional folder','附加目录'),tr('Make primary','设为主目录'));end('folders');
 start(tr('Drag to reorder','拖动调整项目顺序'),proj,projects,1);
 path('M39 139H260',blue,3);dot(40,139,blue);
 box(343,166,646,49,pale);text(374,199,'01     '+projects[1],23,blue,true);
 text(374,265,'02     '+lab,23);text(374,329,'03     '+projects[2],23);
 path('M930 274V188M913 205L930 188L947 205',blue,4);
 text(344,379,tr('Manual project order','手动项目排序'),18,dim);end('sorting');
 start(tr('Workspace archive','工作区归档'),proj,projects,3);
 row(0,tr('Pocket Almanac','口袋年鉴'),tr('Project and 3 threads','项目及其 3 条对话'),restore,1);
 row(1,tr('Field recordings','野外录音'),tr('Project and 8 threads','项目及其 8 条对话'),restore);
 row(2,tr('Old themes','旧版主题'),tr('Project and 2 threads','项目及其 2 条对话'),restore);end('archive');
 start(tr('Filter by device','按设备筛选'),proj,projects);
 [tr('All','全部'),desk,laptop].forEach((v,i)=>chip(326+188*i,157,174,v,i===1?teal:'#f0f3f8',i===1?'white':dim));
 row(1,lab,draft,desk,1);row(2,projects[2],tr('Button contrast','按钮对比度'),desk);end('devices');
 start(tr('Preview a file on another device','跨设备文件预览'),tr('Device files','跨设备文件'),[desk,laptop],1);
 text(325,178,laptop+'    /    '+lab+'    /    guide.md',19,dim);
 box(325,198,690,107,'#f7f9fc',10,line);
 text(344,237,tr('Section links','章节链接'),22,ink,true);
 box(342,251,464,34,'#dbe7ff');text(349,276,tr('Use stable anchors for published sections.','已发布的章节请使用稳定的锚点。'),20,blue);
 chip(325,337,236,tr('Attach a copy','添加文件副本'));chip(744,337,271,tr('Quote selection','引用选段'),teal,'white');end('device-files');
 start(tr('Quote a local selection','引用本地文件选段'),docs,files);
 box(324,158,692,71,pale);text(340,200,tr('For long reports, include a navigation panel.','长报告应提供章节导航。'),20,blue);
 path('M642 218V265M633 256L642 265L651 256',teal,3);
 box(324,277,692,102,'#fff',13,'#98b1c7');chip(344,289,237,'guide.md    ×');text(347,356,tr('Apply this rule to the export.','将这条规则应用到导出页面。'),20);end('quote');
 start(tr('Import an existing Chat','导入已有网页对话'),tr('Project Chat','项目聊天'),[lab,'ChatGPT',draft],0);
 row(0,tr('Choose a conversation','选择一条对话'),tr('Existing ChatGPT history','从已有的 ChatGPT 历史中选择'),tr('Import','导入'),1);
 row(1,tr('Book layout ideas','图书版式构思'),tr('12 messages saved locally','本机已保存 12 条文字'),tr('Sync now','立即同步'));
 row(2,tr('Remove local copy','移除本机副本'),tr('Keep the original web conversation.','保留网页上的原始对话。'),tr('Remove','移除'),2);end('project-chat');
 start(tr('Edit a rendered paragraph','编辑渲染后的段落'),docs,files);
 text(325,185,tr('A guide to internal links','内部链接指南'),28,ink,true);
 text(325,222,tr('Make it easy to come back to the same place.','让读者下次仍能准确找到这个位置。'),20,dim);
 box(325,247,691,72,'#f5fbf9',8,teal);text(343,290,tr('Keep the anchor stable when a heading changes.','标题变动时，保留原有的锚点。'),20);
 chip(325,341,203,tr('Source','源码'));chip(853,341,163,tr('Save','保存'),teal,'white');end('markdown');
 for(const [i,file,label,content,change] of [
  [1,'word','Word',tr('Quarterly report','季度报告'),tr('Shorten the title.','把标题再精简一些。')],
  [2,'slides','PowerPoint',tr('Product milestones','产品里程碑'),tr('Add the release month.','补充发布月份。')],
  [3,'notes','Markdown',tr('Installation guide','安装指南'),tr('Add a Linux example.','增加一个 Linux 示例。')]]){
  start(label+'   /   '+tr('Area comments','框选批注'),docs,files,i);
  box(325,150,690,163,'#f8fafc',9,line);
  box(346,171,319,68,'#e1efff',4,'#2275d6','stroke-dasharray="6 4" stroke-width="2"');
  text(364,213,content,23,ink,true,'start',280);
  dot(664,171,'#226ecd',15);text(664,177,'1',17,'white',true,'middle',24);
  if(i===2){for(let k=0;k<4;k++)box(349+78*k,286-k*10,57,9+k*10,k===2?teal:'#adcbd5',3)}
  else {box(349,258,305,7,'#dbe2ea',3);box(349,279,224,7,'#dbe2ea',3)}
  box(698,177,299,109,'white',12,'#b7c9db');text(714,208,tr('Comment 1','批注 1'),18,blue,true);text(965,207,'×',20,dim);
  text(714,256,change,19,ink,false,'start',270);
  chip(532,339,277,tr('Submit comments  (1)','提交批注  (1)'),teal,'white');end('annotate-'+file)
 }
 start(tr('Formula typefaces','公式字体切换'),docs,files);
 box(325,153,692,129,'#f7f9fb');
 svg+='<g fill="'+ink+'" font-family="Liberation Serif,serif" font-size="35" font-style="italic"><text x="462" y="232">E =</text><text x="562" y="202">1</text><text x="555" y="254">n</text><text x="627" y="232" font-size="49">∑</text><text x="695" y="232">( yᵢ − xᵢ )²</text></g>';
 path('M545 213H594',ink,2);chip(948,166,55,'Aa',pale,blue);
 [tr('Classic TeX','经典 TeX'),tr('Book STIX','书刊 STIX'),tr('Bold TeX','加粗 TeX')].forEach((v,i)=>chip(324+i*234,330,218,v,i===1?teal:'#eef2f7',i===1?'white':dim));end('math');
 start(tr('Remote experiment monitor','远程实验监控'),monitor,runs);
 dot(330,170,teal);text(347,177,tr('SSH online    ·    10 s','SSH 在线    ·    每 10 秒更新'),19,teal,true);
 chip(810,149,205,tr('Separate window','独立窗口'),pale,blue);
 [72,38,89,63].forEach((val,i)=>{let x=324+i*175;box(x,201,165,85,'#f1f5fa');text(x+17,227,'GPU '+i,16,dim,true);text(x+17,265,val+'%',27,ink,true);box(x+17,276,1.26*val,4,teal,2)});
 text(325,332,runs[1]+'     1,200 / 2,000',21,ink,true);text(1015,332,'60%',21,teal,true,'end',100);progress(354,.60);end('monitor');
 start(tr('Follow a training log','跟踪训练日志'),monitor,runs,1);
 text(325,176,tr('Attach a running experiment','接入已有实验'),20,dim);
 input(325,193,691,'/srv/example/runs/a/train.log');
 box(325,257,691,112,ink);text(350,301,'step   1199       loss   0.642       lr   0.0002',20,'#e0e9f6');
 text(350,342,'step   1200       loss   0.608       lr   0.0002',20,'#66e1c5');end('logs');
 start(tr('Full training curve','完整训练曲线'),monitor,runs,1);chip(324,150,176,tr('Total loss','总损失'));chip(517,150,192,tr('Full history','完整曲线'),teal,'white');chip(824,150,191,tr('Smoothed','平滑'),pale,blue);chart();end('curve');
 start(tr('Zoom into a step range','框选放大训练区间'),monitor,runs,1);text(325,175,tr('Steps 650 – 1,300','第 650 – 1,300 步'),20,teal,true);
 chip(787,148,230,tr('Reset range','重置范围'),pale,blue);chart(false,true);end('zoom');
 start(tr('Reorder and compare runs','实验排序与对比'),monitor,runs,3);chip(325,150,185,runs[1]);chip(525,150,185,runs[2],pale,blue);
 text(1013,175,tr('2 of 4 selected','已选 2 / 4 项'),18,dim,false,'end',230);chart(true);end('compare');
 start(tr('Agent quotas','智能体额度'),model,agents);
 row(0,'Codex',tr('Weekly window','每周窗口'),'68%',1);
 row(1,'Qoder A',tr('Plan credits available','套餐可用额度'),'1,240');
 row(2,'Qoder B',tr('Network check failed. Last known value.','网络检测失败，保留上次读数。'),tr('Stale','待更新'),2);end('quotas');
 start(tr('Connect Qoder through ACP','通过 ACP 接入 Qoder'),model,agents,1);
 row(0,tr('Local command','本地命令'),'qoderclicn',tr('Executable','可执行文件'));
 row(1,tr('Arguments','启动参数'),'--acp',tr('1 argument','1 个参数'),1);
 row(2,tr('Initialize handshake','初始化握手'),tr('No model prompt sent.','不发送模型请求。'),ready);end('qoder');
 start(tr('Build and rollback','构建与回退'),tr('Installation','安装'),[tr('Builds','构建版本'),'Linux','Windows']);
 row(0,'Agent Weave    0.1.3',tr('Selected for the next launch','下次启动时使用'),ready,1);
 row(1,tr('Previous build','上一个构建'),tr('Retained on this device','仍保存在本机上'),tr('Rollback','回退'));
 row(2,tr('Upstream archive','上游安装包'),'T3 Code    0.1.15',tr('SHA-256 verified','哈希校验通过'));end('build');
 start(tr('Memory controls','记忆设置'),memory,notes,3);
 row(0,tr('Automatic recording','自动记录'),tr('Index completed work on this computer.','在本机索引已完成的工作。'),tr('Off','关闭'));
 row(1,tr('Automatic retrieval','自动加载'),tr('Add relevant notes to a prompt.','向提示词中加入相关记忆。'),tr('Off','关闭'));
 row(2,tr('Local backup','本地备份'),tr('Save a copy of the memory database.','保存记忆数据库的本地副本。'),tr('Back up','立即备份'),1);end('controls');
 start(tr('Search project material','检索项目资料'),memory,notes);
 input(324,153,690,tr('Search     /     anchor','搜索    /    锚点'));
 row(1,draft,tr('Anchors should survive a title change.','更新标题后，锚点应继续生效。'),tr('Thread','历史对话'),1);
 row(2,'README.md',tr('Section anchors use a stable identifier.','章节锚点使用稳定的标识。'),tr('Document','项目文档'));end('search');
 start(tr('Interface language','界面语言'),memory,notes,3);
 row(0,tr('Language','语言'),tr('Memory, quotas and workspace controls','记忆、额度和工作区控件'),tr('English','简体中文'),1);
 row(1,tr('Project names','项目名称'),lab,tr('Unchanged','保留原文'));
 row(2,tr('Saved notes','已有记忆'),ruleText,tr('Unchanged','保留原文'));end('language');
 start(tr('Status and alerts','实验状态与提醒'),monitor,runs);
 row(0,runs[1],tr('Last log update was 15 minutes ago.','日志已超过 15 分钟没有更新。'),tr('Check log','检查日志'),2);
 row(1,runs[2],tr('Training log is updating.','训练日志正在更新。'),tr('Running','运行中'),1);
 row(2,tr('Recently inactive','最近退出'),tr('Inspect the final log to confirm completion.','请核对最终日志，确认是否成功完成。'),tr('Expand','展开'));end('alerts');
 start(tr('Compare note revisions','查看记忆版本'),memory,notes);
 row(0,'v2',ruleText,tr('Current','当前版本'),1);
 row(1,'v1',tr('Capitalize all heading words.','标题的每个单词都大写。'),tr('Earlier','历史版本'));
 row(2,tr('Delivery history','加载记录'),tr('Used twice in this project.','当前项目已加载 2 次。'),tr('Inspect','查看'));end('versions');
}
