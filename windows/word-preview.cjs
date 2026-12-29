// A new working directory and a private Office session per document.
// Never ShellExecute a file association or take a command/path from IPC.
const {spawn} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

// Office and the in-box runtime need the user's Windows profile and system
// paths, not the desktop's agent tokens, provider settings or Node options.
const environment = new Set([
  'ALLUSERSPROFILE','APPDATA','COMMONPROGRAMFILES','COMMONPROGRAMFILES(X86)','COMMONPROGRAMW6432',
  'COMPUTERNAME','COMSPEC','HOMEDRIVE','HOMEPATH','LOCALAPPDATA','NUMBER_OF_PROCESSORS',
  'OS','PATH','PATHEXT','PROCESSOR_ARCHITECTURE','PROGRAMDATA','PROGRAMFILES','PROGRAMFILES(X86)',
  'PROGRAMW6432','PUBLIC','SESSIONNAME','SYSTEMDRIVE','SYSTEMROOT','TEMP','TMP','USERDOMAIN',
  'USERNAME','USERPROFILE','WINDIR'
])

module.exports = function startWriter({ext,kind,pdf}, signal) {
  const worker = path.join(__dirname,'word-preview.exe')
  if (signal.aborted || !['doc','docx'].includes(ext) || !['doc','docx'].includes(kind) ||
      !fs.existsSync(worker)) throw Error('Word preview unavailable')
  const env = Object.fromEntries(Object.entries(process.env).filter(([k])=>environment.has(k.toUpperCase())))
  const temp = fs.realpathSync.native(os.tmpdir())
  const cwd = fs.mkdtempSync(path.join(temp,'aw-word-'))
  const clean = () => {
    if (path.dirname(cwd)===temp && path.basename(cwd).startsWith('aw-word-'))
      fs.rm(cwd,{recursive:true,force:true,maxRetries:10,retryDelay:120},()=>{})
  }
  let child, timer
  try {
    child = spawn(worker,[ext,kind,pdf?'pdf':'pages'],{
      cwd,env,windowsHide:true,stdio:['pipe','pipe','ignore']
    })
  } catch (error) {
    clean()
    throw error
  }
  // A clean EOF lets the worker restore Office options and release COM.
  // If RPC has stalled, only kill this helper. Its kernel job contains only
  // Office processes proven to belong to the new, non-interactive desktop.
  const stop = () => {
    child.stdin.end()
    timer = setTimeout(()=>child.kill(),3000)
    timer.unref()
  }
  signal.addEventListener('abort',stop,{once:true})
  child.once('close',()=>{
    signal.removeEventListener('abort',stop)
    clearTimeout(timer)
    clean()
  })
  return child
}
