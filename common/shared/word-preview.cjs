// Only document bytes cross the bridge. No caller-selected paths, URLs or commands.
;if (process.platform === 'linux') {
  const {ipcMain} = require('electron')
  const {spawn} = require('node:child_process')
  const {existsSync, readdirSync} = require('node:fs')
  const home = require('node:os').homedir()
  const active = new Map()

  // Use installed fonts first, then a compatible face for the same script/style.
  // Keep these substitutions local to this preview, including for legacy DOC.
  const families = [
    [['宋体','SimSun','新宋体','NSimSun'], ['SimSun','FZShuSong-Z01','STSong','Noto Serif CJK SC','Source Han Serif SC','CESI_SS_GB18030']],
    [['黑体','SimHei'], ['SimHei','FZHei-B01','Noto Sans CJK SC','Source Han Sans SC']],
    [['等线','DengXian','微软雅黑','Microsoft YaHei'], ['Noto Sans CJK SC','Source Han Sans SC']],
    [['楷体','KaiTi','楷体_GB2312'], ['KaiTi','FZKai-Z03','STKaiti']],
    [['仿宋','FangSong','仿宋_GB2312'], ['FangSong','FZFangSong-Z02','STFangsong']],
    [['Times New Roman'], ['Liberation Serif','Nimbus Roman']]
  ]
  const family = name => '<family>'+name+'</family>'
  const fonts = '<fontconfig><dir>/usr/share/fonts</dir><dir>/local-fonts</dir>'+
    '<dir>/user-fonts</dir><dir>/legacy-fonts</dir><cachedir>/tmp/fonts</cachedir>'+
    families.flatMap(([names, alternatives]) => names.map(name =>
      '<alias binding="strong">'+family(name)+'<accept>'+
      alternatives.filter(x=>x!==name).map(family).join('')+'</accept></alias>')).join('')+'</fontconfig>'

  function command(ext) {
    const args = ['--die-with-parent','--unshare-all','--new-session','--clearenv',
      '--symlink','usr/bin','/bin','--symlink','usr/lib','/lib','--symlink','usr/lib64','/lib64',
      '--proc','/proc','--dev','/dev','--size','536870912','--tmpfs','/tmp','--chdir','/tmp',
      '--setenv','HOME','/tmp/home','--setenv','USER','preview','--setenv','LANG','C.UTF-8',
      '--setenv','PATH','/usr/bin:/bin','--setenv','FONTCONFIG_FILE','/fonts.conf',
      '--file','3','/fonts.conf','--file','0','/tmp/input.'+ext]
    const mount = (path, target) => args.push('--ro-bind',path,target)
    let office = '/usr/lib/libreoffice/program/soffice'
    if (existsSync(office)) {
      mount('/usr','/usr')
      for (const file of ['/etc/ld.so.cache','/etc/libreoffice','/etc/papersize'])
        if (existsSync(file)) mount(file,file)
    } else {
      // On older Kylin, the optional headless build needs a newer libc. Expose
      // a matching local runtime only inside the namespace, never to the app.
      const lo = home+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/libreoffice-headless/libreoffice'
      const base = home+'/.local/share/flatpak/runtime/org.freedesktop.Platform/x86_64'
      if (!existsSync(lo+'/program/soffice') || !existsSync(base)) return null
      const runtime = readdirSync(base).filter(x=>/^\d+\.\d+$/.test(x)).sort().reverse()
        .map(x=>base+'/'+x+'/active/files').find(x=>existsSync(x+'/bin/sh'))
      if (!runtime) return null
      mount(runtime,'/usr')
      mount(runtime+'/etc','/etc')
      mount(lo,'/lo')
      args.push('--setenv','LD_LIBRARY_PATH','/lo/program:/usr/lib/x86_64-linux-gnu')
      office = '/lo/program/soffice'
      mount('/usr/share/fonts','/usr/share/fonts')
    }
    for (const [path,target] of [[home+'/.local/share/fonts','/user-fonts'],[home+'/.fonts','/legacy-fonts'],
                                ['/usr/local/share/fonts','/local-fonts']])
      if (existsSync(path)) mount(path,target)
    return args.concat('/bin/sh','-c','"$@" >/dev/null && cat input.pdf','--',office,
      '-env:UserInstallation=file:///tmp/profile','--headless','--norestore','--convert-to','pdf:writer_pdf_Export','/tmp/input.'+ext)
  }

  function trusted(event) {
    return event.senderFrame && event.senderFrame === event.sender.mainFrame &&
      /^t3code:\/\/app(?:\/|$)/.test(event.senderFrame.url)
  }
  ipcMain.on('aw-word-cancel', (event,id) => {
    if (trusted(event)) active.get(event.sender.id+':'+id)?.kill('SIGKILL')
  })
  ipcMain.handle('aw-word-preview', async (event,id,bytes) => {
    if (!trusted(event) || typeof id !== 'string' || id.length > 64 ||
        !(bytes instanceof Uint8Array) || bytes.length > 50*1024*1024) return null
    const header = Buffer.from(bytes.subarray(0,8)).toString('hex')
    const ext = header === 'd0cf11e0a1b11ae1' ? 'doc' : header.startsWith('504b0304') ? 'docx' :
      header.startsWith('7b5c727466') ? 'rtf' : null
    if (!ext) return null
    const key = event.sender.id+':'+id
    const args = command(ext)
    if (!args || active.has(key) || active.size >= 3) return null
    const child = spawn('/usr/bin/bwrap',args,{env:{PATH:'/usr/bin:/bin'},
      stdio:['pipe','pipe','ignore','pipe'],timeout:60000,killSignal:'SIGKILL'})
    active.set(key,child)
    const stop = () => child.kill('SIGKILL')
    event.sender.once('destroyed',stop)
    try {
      return await new Promise(resolve => {
        const chunks = []
        let size = 0
        child.on('error',()=>resolve(null))
        child.stdout.on('data',chunk=>{
          size += chunk.length
          if (size > 96*1024*1024) stop()
          else chunks.push(chunk)
        })
        child.on('close',code=>{
          const pdf = code === 0 && size <= 96*1024*1024 ? Buffer.concat(chunks) : null
          resolve(pdf?.toString('ascii',0,5) === '%PDF-' ? pdf : null)
        })
        for (const stream of [child.stdin,child.stdio[3],child.stdout]) stream.on('error',stop)
        child.stdio[3].end(fonts)
        child.stdin.end(bytes)
      })
    } finally {
      active.delete(key)
      event.sender.removeListener('destroyed',stop)
    }
  })
}
