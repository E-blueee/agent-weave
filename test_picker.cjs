// Render the real picker with local stand-ins for T3 0.1.15's React and session hooks.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

let source = ['picker.js', 'ui.js'].map(name => fs.readFileSync(path.join(__dirname, 'common', 'shared', name), 'utf8')).join('\n')
if (process.argv.includes('--bundle')) {
  const [main, lib] = JSON.parse(fs.readFileSync(0, 'utf8'))
  const start = main.indexOf('// Explicit, read-only file references')
  const end = main.indexOf('const { t, pick, locale } = awLanguage;', start)
  assert.ok(start >= 0 && end > start)
  assert.ok(main.includes('Bi as I,') && main.includes('Vi as gi,'))
  assert.ok(lib.includes('Vfn as Bi,') && lib.includes('Qfn as Vi,'))
  // Use the pinned client's real grant/denial hooks with synthetic session states.
  const functions = ['Vfn','Qfn','KZ','rgt','e9'].map(name => {
    const from = lib.indexOf('function '+name+'(')
    const to = lib.indexOf('}', lib.indexOf('return ', from))
    assert.ok(from >= 0 && to > from)
    return lib.slice(from, to+1)
  })
  source = functions.join('\n') + '\nconst I=Vfn, gi=Qfn;\n' + main.slice(start,end) + 'return;})();'
}
const devices = ['windows', 'linux'].map(environmentId => ({environmentId, label: environmentId}))
const projects = devices.map(({environmentId}) => ({environmentId, id: environmentId, workspaceRoot: '/demo'}))
let state, access, online
const window = {}
const Q = {
  lazy() {}, Component: class {}, useEffect() {}, useRef() {},
  useState: () => [state.shift(), () => {}],
  createElement: (type, props, ...children) => ({type, props, children})
}
function permission(id, scope) {
  assert.equal(scope, 'filesystem:read')
  return access.get(id)
}
function session(id) {
  const status = access.get(id)
  if (!status || status === 'pending') return {_tag:'Initial'}
  return {_tag:'Success', value:{authenticated:true, permissions:status === 'granted' ? ['filesystem:read'] : []}}
}
// Expose private helpers only in the test VM. Do not contact a real host.
source = source.replace('window.T3FileReference=Launcher', 'window.helpers={list,read};window.T3FileReference=Launcher')
const requests = []
const base = 'https://remote.invalid/'
vm.runInNewContext(source.replaceAll('import.meta.url', '"file:///test.js"'), {
  window, Q, awLanguage: {pick: (zh, en) => en, locale: () => 'en'},
  URL, File, TextDecoder,
  Of: {listEntries: req => ({req, entries:[{kind:'file',path:'example.md'},{kind:'file',path:'.env'}]})},
  Xi: {createUrl: req => ({req, relativeUrl:'/preview'})},
  vu: async (_, value) => { requests.push(value.req); return {_tag:'Success',value} },
  pc: {preparedConnectionValueAtom: id => id},
  _: {get: id => ({_tag:'Some',value:{httpBaseUrl:base}})},
  ho: (base, path) => new URL(path,base).href,
  fetch: async (url, options) => {
    assert.equal(url, base+'preview')
    assert.equal(options.redirect, 'error')
    return new Response('文件预览\r\nOK')
  },
  nc: () => devices, Ef: () => projects, Lu: () => online,
  WZ: {sessionStateAtom: session}, GZ: {_tag:'Initial'}, L6: {c: () => []},
  RN: (value, select) => select(value), xk: (value, fallback) => value.value ?? fallback(),
  I: (id, scope) => permission(id, scope) === 'granted',
  gi: (id, scope) => permission(id, scope) === 'denied'
})
state = [true]
const dialog = window.T3FileReference({}).children.find(child => typeof child.type === 'function')
function render(env, machine, project = '') {
  state = [machine, project]
  const tree = dialog.type({env})
  const [, selectors, body] = tree.children
  const [device, folder] = selectors.children
  assert.deepEqual(Array.from(device.children[1], option => option.props.value), devices.map(d => d.environmentId).filter(id => id !== env))
  return {disabled: folder.props.disabled, body}
}
for (const [local, remote] of [['windows', 'linux'], ['linux', 'windows']]) {
  online = [local, remote]
  access = new Map([[local, 'granted'], [remote, 'granted']])
  assert.ok(render(local, '').disabled)
  assert.ok(render(local, local, local).disabled)
  assert.equal(render(local, remote).disabled, false)
  assert.equal(render(local, remote, remote).body.props.project.environmentId, remote)
  for (const status of ['denied', 'pending']) {
    access.set(remote, status)
    const {disabled, body} = render(local, remote, remote)
    assert.ok(disabled)
    assert.equal(body.type, 'div')
    assert.equal(body.children[1].children[0] === 'Read access required.', status === 'denied')
  }
  access.set(remote, 'granted')
  online = [local]
  assert.ok(render(local, remote, remote).disabled)
}
console.log('PASS cross-device picker in both directions, pending, denied, offline and revoked access')
;(async () => {
  for (const project of projects) {
    const listing = await window.helpers.list(project, '', '')
    assert.deepEqual(Array.from(listing.entries, e => e.path), ['example.md'])
    const preview = await window.helpers.read(project, 'example.md')
    assert.equal(preview.text, '文件预览\nOK')
    await assert.rejects(window.helpers.read(project, '../private'))
    assert.equal(requests.length, 2)
    const [list, read] = requests.splice(0)
    assert.equal(list.environmentId, project.environmentId)
    assert.equal(read.environmentId, project.environmentId)
    assert.equal(read.input.resource.cwd, project.workspaceRoot)
    assert.equal(read.input.resource.path, 'example.md')
  }
  console.log('PASS simulated project directory listing, filtering, text preview and device routing')
})().catch(error => { console.error(error); process.exitCode=1 })
