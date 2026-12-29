// Only document bytes cross the bridge. No caller-selected paths, URLs or commands.
;if (process.platform === 'linux' || process.platform === 'win32') {
  const {ipcMain} = require('electron')
  const {spawn, execFile} = require('node:child_process')
  const {existsSync, readdirSync, readFileSync, realpathSync, statSync} = require('node:fs')
  const home = require('node:os').homedir()
  const active = new Map()

  // LibreOffice fallback only. WPS must see its own fontconfig rules unchanged.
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

  // Query the association on each open. Never execute a desktop entry or its arguments.
  async function defaultWriter(kind,signal) {
    const mime = kind === 'doc' ? 'application/msword' :
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    const query = type => new Promise(resolve => {
      execFile('/usr/bin/xdg-mime',['query','default',type],
        {timeout:2500,maxBuffer:4096,signal,killSignal:'SIGKILL'},
        (err,out)=>resolve(err ? null : out.trim().toLowerCase()))
    })
    let id = await query(mime)
    // Kylin also registers vendor-specific MIME types. Never override an explicit
    // standard association, including a different or unsupported editor.
    if (id === '' && !signal.aborted)
      id = await query(kind === 'doc' ? 'application/wps-office.doc' : 'application/wps-office.docx')
    if (['wps-office-wps.desktop','wps-office-prometheus.desktop','wps.desktop','kingsoft-wps.desktop'].includes(id)) return 'wps'
    if (['libreoffice-writer.desktop','org.libreoffice.writer.desktop'].includes(id)) return 'libreoffice'
    return null
  }

  // Reconstruct only layout preferences. Never copy session data, paths, macros,
  // network/update settings, plug-ins, or the complete Kingsoft profile.
  function writerPrefs(settings) {
    const section = settings.split(/^\[6\.0\][ \t]*\r?$/m)[1]?.split(/^\[/m)[0]
    if (!section || !/^common\\AcceptedEULA=true\r?$/m.test(section)) return
    const flags = new Set(['ApplyFarEastFontsToAscii','ConvertHighAnsiToFarEast','MapPaperSize',
      'PrintHiddenText','PrintFieldCodes','PrintDrawingObjects','PrintBackgrounds','PrintBackgroundsEx',
      'PrintDraft','PrintComments','HighQualityPrinting','SnapToGrid','ShowHyphens','OfficialModeFontReplace'])
    const face = /^OfficialModeFontReplace(?:HeiTi|KaiTi|FangSong|XiaoBiaoSong|Latin|PageNumber)Font$/
    const lines = new Map()
    for (const line of section.split(/\r?\n/)) {
      const entry = /^wps\\Application%20Settings\\([A-Za-z]+)=(.{1,256})$/.exec(line)
      if (!entry) continue
      const [,key,value] = entry
      // Qt can encode Chinese names as a sequence of \xNNNN escapes.
      if ((flags.has(key) && /^(?:[01]|true|false)$/.test(value)) ||
          (face.test(key) && /^(?:[\p{L}\p{N} _().-]|\\x[0-9A-Fa-f]{1,4})+$/u.test(value)))
        lines.set(key,line)
    }
    return ['[6.0]','common\\AcceptedEULA=true',...lines.values(),''].join('\n')
  }

  // Do not start the user's GUI or share D-Bus, X11, the profile or networking.
  function wpsCommand(ext, native = false) {
    const worker = process.resourcesPath+'/weave/services/wps_preview.py'
    const modules = home+'/.local/share/agent-weave/word-runtime'
    const config = home+'/.config/Kingsoft/Office.conf'
    const needed = [worker,modules+'/pywpsrpc/rpcwpsapi.so',config,'/opt/kingsoft/wps-office/office6/wps',
      '/usr/bin/xvfb-run','/usr/bin/Xvfb','/usr/bin/dbus-run-session','/usr/bin/xauth']
    if (!needed.every(existsSync)) return
    let prefs
    try { prefs = writerPrefs(readFileSync(config,'utf8')) } catch { return }
    if (!prefs) return
    const locale = process.env.LC_ALL || process.env.LANG
    const lang = /^[a-z]{2,3}_[A-Z]{2}\.utf-?8$/i.test(locale) ? locale : 'zh_CN.UTF-8'
    // Exiting PID 1 tears down just this private session, including Writer.
    const args = ['--die-with-parent','--unshare-all','--as-pid-1','--new-session','--clearenv',
      '--ro-bind','/usr','/usr','--symlink','usr/bin','/bin','--symlink','usr/lib','/lib',
      '--symlink','usr/lib64','/lib64','--proc','/proc','--dev','/dev','--tmpfs','/run',
      '--size','536870912','--tmpfs','/tmp','--dir','/tmp/home','--dir','/tmp/.X11-unix',
      '--ro-bind','/opt/kingsoft','/opt/kingsoft','--ro-bind',worker,'/worker.py',
      '--ro-bind',modules,'/modules','--setenv','PYTHONPATH','/modules',
      '--file','3','/aw-wps-session','--file',native?'4':'0','/tmp/input.'+ext,
      '--setenv','LANG',lang,'--setenv','HOME','/tmp/home','--setenv','USER','preview',
      '--setenv','PATH','/usr/bin:/bin','--chdir','/tmp']
    for (const path of ['/etc/passwd','/etc/group','/etc/fonts','/etc/ld.so.cache','/etc/machine-id','/etc/dbus-1','/etc/X11',
                        '/etc/alternatives','/etc/localtime'])
      if (existsSync(path)) args.push('--ro-bind',path,path)
    // Keep per-user fontconfig substitutions at their usual relative locations.
    // A linked directory must not expose an unrelated part of the host.
    for (const rel of ['.local/share/fonts','.fonts','.config/fontconfig/fonts.conf',
                       '.config/fontconfig/conf.d','.fonts.conf','.fonts.conf.d']) {
      const path = home+'/'+rel
      if (!existsSync(path)) continue
      try {
        if (realpathSync(path) !== path) continue
        const st = statSync(path)
        if (rel.endsWith('.conf') ? st.isFile() : st.isDirectory())
          args.push('--ro-bind',path,'/tmp/home/'+rel)
      } catch { /* optional path unavailable */ }
    }
    // Page mode reserves stdin/stdout for the private request/response pipe.
    if (!native) args.push('/bin/sh','-c','"$@" </dev/null >/dev/null && exec cat input.pdf','--')
    args.push('dbus-run-session','--','xvfb-run','-a','-s',
      native?'-dpi 144 -screen 0 2160x1440x24 -nolisten tcp':'-dpi 96 -screen 0 1440x960x24 -nolisten tcp',
      '/usr/bin/python3','-B','-s','/worker.py','/tmp/input.'+ext)
    if (native) args.push('--pages')
    return {args,prefs}
  }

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
    return !event.sender.isDestroyed?.() && event.senderFrame && event.senderFrame === event.sender.mainFrame &&
      /^t3code:\/\/app(?:\/|$)/.test(event.senderFrame.url)
  }
  // One read-only document per live preview. Requests are serialized because
  // Writer's RPC objects belong to a single thread. A malformed or late frame
  // must never be mistaken for a different page.
  async function openPages(wps,bytes,signal,stop,windows) {
    // Windows uses the same bounded page protocol. Its private Office worker
    // accepts a length-prefixed document on stdin instead of bwrap file handles.
    const child = windows
      ? require(process.resourcesPath+'/weave/services/word-preview.cjs')(windows,signal)
      : spawn('/usr/bin/bwrap',wps.args,{env:{PATH:'/usr/bin:/bin'},signal,
        stdio:['pipe','pipe','ignore','pipe','pipe'],killSignal:'SIGKILL'})
    const queue = []
    let timer, size = 0, offset = 0, body, firstRender = true
    const header = Buffer.alloc(4)
    const start = () => {
      if (signal.aborted || !queue.length) return
      const {page} = queue[0]
      // Word can initialize its printer driver on the first EMF, including
      // when reopening at a page other than page 1. Keep Linux limits intact.
      let timeout = page ? 15000 : 45000
      if (windows) timeout = !page ? 60000 : firstRender ? 75000 : 20000
      timer = setTimeout(stop,timeout)
      if (page) {
        firstRender = false
        child.stdin.write((page===-1?'pdf':String(page))+'\n')
      }
    }
    const request = page => new Promise(resolve => {
      if (signal.aborted || queue.length >= 16) return resolve(null)
      queue.push({page,resolve})
      if (queue.length === 1) start()
    })
    signal.addEventListener('abort',()=>{
      clearTimeout(timer)
      for (const item of queue.splice(0)) item.resolve(null)
      body = null
    },{once:true})
    child.once('error',stop)
    child.once('close',stop)
    for (const stream of [child.stdin,child.stdout,...(windows?[]:[child.stdio[3],child.stdio[4]])]) stream.on('error',stop)
    child.stdout.on('data',chunk=>{
      if (signal.aborted) return
      if (!queue.length) return stop()
      if (!body) {
        const used = chunk.copy(header,offset,0,4-offset)
        offset += used
        if (offset < 4) return
        chunk = chunk.subarray(used)
        size = header.readUInt32BE()
        const limit = queue[0].page===-1 ? 96*1024*1024 : queue[0].page ? 24*1024*1024 : 16384
        if (!size || size > limit) return stop()
        body = Buffer.allocUnsafe(size)
        offset = 0
      }
      if (offset + chunk.length > size) return stop()
      offset += chunk.copy(body,offset)
      if (offset !== size) return
      if (queue[0].page===-1) {
        if (body.toString('ascii',0,5)!=='%PDF-' || !/%%EOF\s*$/.test(body.toString('ascii',Math.max(0,size-1024)))) return stop()
      } else if (queue[0].page) {
        if (size < 45 || body.toString('hex',0,16) !== '89504e470d0a1a0a0000000d49484452') return stop()
        const w = body.readUInt32BE(16), h = body.readUInt32BE(20)
        if (!w || !h || w*h > 20000000 || w > 8192 || h > 8192) return stop()
      }
      clearTimeout(timer)
      queue.shift().resolve(body)
      offset = 0
      body = null
      start()
    })
    const ready = request(0)
    if (windows) {
      const length = Buffer.alloc(4)
      length.writeUInt32BE(bytes.byteLength)
      child.stdin.write(length)
      child.stdin.write(bytes)
    } else {
      child.stdio[3].end(wps.prefs)
      child.stdio[4].end(bytes)
    }
    const frame = await ready
    if (!frame || signal.aborted) return null
    const {pages,engine,preferred} = JSON.parse(frame.toString('utf8'))
    if (windows) {
      if (!['word','wps'].includes(engine) || !['word','wps',null].includes(preferred)) return null
      if (windows.pdf) {
        const pdf = await request(-1)
        return pdf ? {pdf,engine,preferred} : null
      }
    }
    if (!Array.isArray(pages) || !pages.length || pages.length > 500 ||
        !pages.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isInteger(n)&&n>0&&n<=3000)))
      return null
    return {pages,engine,preferred,read:n=>Number.isInteger(n)&&n>0&&n<=pages.length ? request(n) : null}
  }
  ipcMain.handle('aw-word-page',async(event,id,n)=>{
    if (!trusted(event) || typeof id !== 'string' || id.length > 64) return null
    const key = event.sender.id+':'+id
    const owner = active.get(key)
    if (!owner?.read) return null
    const page = await owner.read(n)
    return active.get(key)===owner && trusted(event) ? page : null
  })
  ipcMain.on('aw-word-cancel', (event,id) => {
    if (trusted(event) && typeof id === 'string' && id.length <= 64) active.get(event.sender.id+':'+id)?.()
  })
  ipcMain.handle('aw-word-preview', async (event,id,bytes,kind,mode) => {
    if (!trusted(event) || typeof id !== 'string' || id.length > 64 ||
        !(bytes instanceof Uint8Array) || bytes.length > 50*1024*1024) return null
    const header = Buffer.from(bytes.subarray(0,8)).toString('hex')
    const ext = header === 'd0cf11e0a1b11ae1' ? 'doc' : header.startsWith('504b0304') ? 'docx' :
      header.startsWith('7b5c727466') ? 'rtf' : null
    if (!ext) return null
    const key = event.sender.id+':'+id
    if (active.has(key) || active.size >= 3) return null
    const controller = new AbortController()
    const {signal} = controller
    // Free a cancelled slot synchronously. A new preview can reuse the same id
    // before the old child closes or the old handler reaches its finally block.
    const release = () => {
      if (active.get(key) !== stop) return
      active.delete(key)
      event.sender.removeListener('destroyed',stop)
      event.sender.removeListener('render-process-gone',stop)
      event.sender.removeListener('did-navigate',stop)
    }
    const stop = () => { release(); controller.abort() }
    active.set(key,stop)
    event.sender.once('destroyed',stop)
    event.sender.once('render-process-gone',stop)
    event.sender.once('did-navigate',stop)
    try {
      if (process.platform==='win32') {
        if ((kind!=='doc' && kind!=='docx') || (ext!=='doc' && ext!=='docx') ||
            (mode!=='pages' && mode!=='pdf' && mode!==undefined)) return null
        const windows = {ext,kind,pdf:mode!=='pages'}
        try {
          const view = await openPages(null,bytes,signal,stop,windows)
          if (!view || signal.aborted || !trusted(event)) return null
          if (windows.pdf) return view
          stop.read = view.read
          return {engine:view.engine,preferred:view.preferred,pages:view.pages}
        } catch { return null }
      }
      const preferred = await defaultWriter(kind === 'doc' || kind === 'docx' ? kind : ext,signal)
      if (signal.aborted || !trusted(event)) return null
      const native = mode === 'pages'
      const wps = preferred === 'wps' ? wpsCommand(ext,native) : null
      if (native && wps) {
        try {
          const view = await openPages(wps,bytes,signal,stop)
          if (!view || signal.aborted || !trusted(event)) return null
          stop.read = view.read
          return {engine:'wps',preferred,pages:view.pages}
        } catch { return null }
      }
      const args = wps?.args || command(ext)
      if (!args) return null
      const engine = wps ? 'wps' : 'libreoffice'
      const child = spawn('/usr/bin/bwrap',args,{env:{PATH:'/usr/bin:/bin'},signal,
        stdio:['pipe','pipe','ignore','pipe'],timeout:60000,killSignal:'SIGKILL'})
      return await new Promise(resolve => {
        const chunks = []
        let size = 0
        child.on('error',()=>resolve(null))
        child.stdout.on('data',chunk=>{
          if (signal.aborted) return
          size += chunk.length
          if (size > 96*1024*1024) stop()
          else chunks.push(chunk)
        })
        child.on('close',code=>{
          const pdf = !signal.aborted && code === 0 && size <= 96*1024*1024 && trusted(event) ? Buffer.concat(chunks) : null
          resolve(pdf?.toString('ascii',0,5) === '%PDF-' ? {pdf,engine,preferred} : null)
        })
        for (const stream of [child.stdin,child.stdio[3],child.stdout]) stream.on('error',stop)
        child.stdio[3].end(wps?.prefs || fonts)
        child.stdin.end(bytes)
      })
    } finally {
      if (!stop.read) stop()
    }
  })
}
