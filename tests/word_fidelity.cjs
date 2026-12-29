// Optional Linux integration check. Supply a trusted Word file and a fresh PDF
// exported independently from the same saved revision in the local WPS GUI.
const assert = require('node:assert/strict')
const {execFileSync} = require('node:child_process')
const {EventEmitter} = require('node:events')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

async function preview(bytes, kind, resourcesPath) {
  const main = new EventEmitter()
  main.handle = (key,fn) => { if (key === 'aw-word-preview') main.open = fn }
  const sender = Object.assign(new EventEmitter(),{id:1, mainFrame:{url:'t3code://app/'}})
  const source = fs.readFileSync(path.join(__dirname,'../common/shared/word-preview.cjs'),'utf8')
  new Function('require','process',source)(
    name => name === 'electron' ? {ipcMain:main} : require(name),
    {platform:process.platform,env:process.env,resourcesPath})
  const result = await main.open({sender,senderFrame:sender.mainFrame},'check',bytes,kind)
  assert.equal(result?.engine,'wps','WPS preview unavailable. Check the default Writer and preview setup.')
  return result.pdf
}

function compare(reference, actual) {
  // Never include document text or pixel data in failure messages.
  const read = (input,tool,...args) => execFileSync(tool,args,{
    input,stdio:'pipe',env:{...process.env,LC_ALL:'C'},maxBuffer:64*1024*1024,timeout:30000
  })
  const boxes = input => read(input,'pdftotext','-q','-bbox-layout','-','-')
    .toString().split('<doc>')[1]
  const fonts = input => read(input,'pdffonts','-').toString().split('\n')
    .slice(2).map(row=>row.replace(/^[A-Z]{6}\+/,'').replace(/\s+\d+\s+\d+\s*$/,'')).sort().join('\n')
  const a = boxes(reference), b = boxes(actual)
  const pages = a?.match(/<page /g)?.length
  assert(pages && pages === b?.match(/<page /g)?.length,'Page count differs or no pages')
  assert(a === b,'Text, bounding boxes or page geometry differ')
  assert(fonts(reference) === fonts(actual),'Embedded fonts differ')
  for (const dpi of [96,144,192]) {
    for (let n=1;n<=pages;n++) {
      const image = input => read(input,'pdftoppm','-q','-f',String(n),'-l',String(n),'-r',String(dpi),'-')
      const expected = image(reference)
      assert(expected.length && expected.equals(image(actual)),'Page '+n+' differs at '+dpi+' DPI')
    }
    console.log('PASS',pages,'pages at',dpi,'DPI')
  }
}

async function run() {
  const [file,pdf] = process.argv.slice(2)
  assert(process.platform === 'linux' && pdf && /\.docx?$/i.test(file),
    'Usage on Linux: node tests/word_fidelity.cjs source.docx wps-export.pdf')
  const resources = fs.mkdtempSync(path.join(os.tmpdir(),'aw-word-test-'))
  try {
    const dir = path.join(resources,'weave/services')
    fs.mkdirSync(dir,{recursive:true})
    fs.copyFileSync(path.join(__dirname,'../linux/wps_preview.py'),path.join(dir,'wps_preview.py'))
    const actual = await preview(fs.readFileSync(file),path.extname(file).slice(1).toLowerCase(),resources)
    compare(fs.readFileSync(pdf),actual)
  } finally {
    fs.rmSync(resources,{recursive:true,force:true})
  }
}
run().catch(error=>{console.error(error.message);process.exitCode=1})
