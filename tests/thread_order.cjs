// Exercise the packaged pointer sensor, folder folding and React subscription
// without opening a user profile. Only layout, thread data and the composer are fakes.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const { JSDOM } = require(process.env.JSDOM);
const { window: w } = new JSDOM("<main></main>", { url: "https://example.invalid", pretendToBeVisual: true });
for (const k of ["window", "document", "localStorage", "HTMLElement", "Element", "Node", "SVGElement",
  "MutationObserver", "getComputedStyle", "location", "CustomEvent", "AbortController", "NodeFilter",
  "requestAnimationFrame", "cancelAnimationFrame", "self"]) global[k] = w[k];
global.ResizeObserver = class { observe() {} disconnect() {} };
w.matchMedia = global.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
const main = readFileSync(0, "utf8");
function between(start, end) {
  const left = main.indexOf(start);
  const right = main.indexOf(end, left);
  assert.ok(left >= 0 && right > left, start);
  return main.slice(left, right);
}
const u_ = () => document, Ap = () => w, h3 = { flushSync: (fn) => fn() };
const Sensor = eval("(" + between("var mR=class{", ",hR={duration:").slice(7) + ")");
const AW = (id) => "folder:" + id, QW = (t) => t.environmentId + ":" + t.id;
const selectedThreadKeys = new Set(), _I = { getState: () => ({ selectedThreadKeys }) };
const thread = (id, environmentId = "local") => ({ id, environmentId, projectId: "p", title: "private-" + id });
const group = (projectKey, threads) => ({ group: { projectKey }, threads });
const all = [..."abcdefghi"].map((id) => thread(id));
let data = [group("one", all), group("two", [thread("a", "remote"), thread("z")])];
// The transport below only accepts the scoped native reorder command. It
// projects the same shell field into independent clients without storage.
const yi = (environmentId, threadId) => ({ environmentId, threadId });
const I1 = ref => data.flatMap(g => g.threads).find(t =>
  t.id === ref.threadId && t.environmentId === ref.environmentId);
const errors = [], writes = [];
const awLanguage = { pick: (_, en) => en }, G = { add: e => errors.push(e) }, z_ = e => e;
let writable = true, reject = false, connected = ["local", "remote"], filtered = false;
const EG = rows => writable && rows.every(t => t.pinnedAt == null);
async function reorder(ref, orderKey) {
  assert.deepEqual(Object.keys(ref).sort(), ["environmentId", "threadId"]);
  assert.match(orderKey, /^0?[a-z]*[b-z]$/);
  if (reject) return { _tag: "Failure" };
  const t = I1(ref);
  writes.push([QW(t), orderKey]);
  t.activeOrderKey = orderKey;
  return { _tag: "Success" };
}
let expanded = false, current = "local:i", options, navigation, external = 0, clicks = 0;
const active = { current: null };
const native = {
  distance: 6, commitReleasePosition: true, onAttach() {},
  onMove: ({ x }) => x > 280,
  onDrop({ x }) { if (x > 280) { external++; return true; } return false; },
  onFinish() { active.current = null; },
};
const rows = () => [...document.querySelectorAll("[data-sidebar-row]")];
const order = () => rows().map((el) => el.dataset.sidebarRow);
const tick = () => new Promise((resolve) => setTimeout(resolve, 15));
const rect = (top, height) => ({ top, bottom: top + height, height, left: 0, right: 280, width: 280 });
function pointer(type, index, x = 100) {
  document.dispatchEvent(new w.PointerEvent(type, {
    pointerId: 1, buttons: type === "pointerup" ? 0 : 1, clientX: x, clientY: 20 + index * 40,
    bubbles: true, cancelable: true,
  }));
}
function start(index) {
  const key = order()[index];
  new Sensor({
    active: key, options, event: { target: rows()[index], pointerId: 1, clientX: 100, clientY: 20 + index * 40 },
    onPending() {}, onStart() { active.current = key; }, onCancel() {}, onAbort() {}, onEnd() {}, onMove() {},
  });
}
async function drag(from, to, x = 100) {
  start(from);
  pointer("pointermove", to, x);
  pointer("pointerup", to, x);
  await tick();
  assert.equal(document.querySelector(".t3-project-ghost,.t3-project-line,.t3-drag-source"), null);
  assert.deepEqual(navigation, order());
}
async function run() {
  const { gR, lR } = await import(pathToFileURL(path.join(process.argv[2], "diffRendering-DymrpUg7.js")).href);
  const Q = gR(), app = lR().createRoot(document.querySelector("main"));
  const chunk = readFileSync(path.join(process.argv[2], "collapsible-DDFZ63O2.js"), "utf8");
  assert.ok(chunk.slice(chunk.lastIndexOf("export{")).includes("Ey as vy,"));
  assert.match(main, /import\{[^}]*vy as Tte,[^}]*\}from"\.\/collapsible-DDFZ63O2\.js"/);
  const Tte = eval(chunk.slice(chunk.indexOf('var Cy=`abcdefghijklmnopqrstuvwxyz`'),
    chunk.indexOf("function Dy(e){let t=2,n=26**t")) + ";Ey");
  const load = () => eval(between("const awFolderOrder =", "function nG(e)") + "\nawThreadOrder");
  let awThreadOrder = load();
  const WW = [], tG = eval("(" + main.match(/function tG\(e,t\)\{[^}]+\}/)[0] + ")");
  const Ste = (groups) => groups, f1 = () => true, Sp = (g) => g, uG = (folder) => folder.threads;
  const fold = eval("((d,E,l)=>{let P=[],f,w,N=[],W=[],U=[],te=[]," +
    between("awGroups=awThreadOrder.useOrdered(", ",ie=new Map;") + ";return [ne,re.map(QW)]})");
  assert.ok(main.includes("awThreadOrder.useSensor(ra,Qn,lt,vt,B,Xe,!!mtFilter.id),ia=h_(qp(mR,awSensor))"));
  function Sidebar() {
    const [folders, keys] = fold(data, new Set(expanded ? ["one"] : []), current);
    const list = Q.useRef(null);
    navigation = keys;
    options = awThreadOrder.useSensor(native, folders, list, active, reorder, connected, filtered);
    Q.useLayoutEffect(() => {
      list.current.getBoundingClientRect = () => rect(0, 800);
      rows().forEach((el, i) => { el.getBoundingClientRect = () => rect(i * 40, 40); });
    });
    return Q.createElement("ul", { ref: list }, folders?.flatMap((folder) => folder.threads.map((t) =>
      Q.createElement("li", { key: QW(t), "data-thread-item": QW(t) },
        Q.createElement("div", { "data-sidebar-parent": AW(folder.group.projectKey),
          "data-sidebar-row": QW(t), onClick() { clicks++; } }, t.title)))));
  }
  async function render() { app.render(Q.createElement(Sidebar)); await tick(); }
  await render();
  const initial = order();
  assert.deepEqual(initial, [...all.slice(0, 6).map(QW), current, "remote:a", "local:z"]);
  start(0);
  pointer("pointermove", 0, 103);
  pointer("pointerup", 0, 103);
  rows()[0].click();
  assert.equal(clicks, 1);
  for (const cancel of [() => document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })),
    () => w.dispatchEvent(new w.Event("blur")), () => pointer("pointercancel", 2)]) {
    start(0);
    pointer("pointermove", 2);
    assert.equal(document.querySelector(".t3-project-line").style.top, "119px");
    cancel();
    assert.equal(document.querySelector(".t3-project-ghost,.t3-project-line"), null);
  }
  await drag(1, 8); // different project
  await drag(1, 3, 400); // original composer action
  assert.equal(external, 1);
  assert.equal(localStorage.length, 0);
  assert.equal(writes.length, 0);
  assert.deepEqual(order(), initial);
  await drag(0, 2);
  assert.equal(writes.length, 9); // freeze the full group, including the folded tail
  rows()[2].click();
  assert.equal(clicks, 1);
  assert.deepEqual(order().slice(0, 3), ["local:b", "local:c", "local:a"]);
  await drag(6, 0); // selected thread temporarily shown past the six-row fold
  assert.deepEqual(order().slice(0, 6), [..."ibcade"].map((id) => "local:" + id));
  assert.equal(order().length, 8);
  assert.equal(writes.length, 10); // subsequent move only writes the moved row
  assert.equal(writes.at(-1)[0], "local:i");
  assert.equal(localStorage.length, 0);
  expanded = true;
  app.render(null);
  await tick();
  awThreadOrder = load(); // remount with a fresh cache and sensor
  await render();
  assert.deepEqual(order(), [...[..."ibcadefgh"].map((id) => "local:" + id), "remote:a", "local:z"]);
  filtered = true;
  data = [group("one", [all[1], all[0]])];
  await render();
  await drag(1, 0);
  filtered = false;
  data = [group("one", [thread("j"), ...all.toReversed()])];
  await render();
  assert.deepEqual(order(), [..."jiacbdefgh"].map((id) => "local:" + id));
  assert.deepEqual(navigation, order());
  assert.equal(errors.length, 0);

  // An old client with a saved preference upgrades once. A second client
  // opening the same threads under a different project key reads host order.
  const legacy = "agent-weave.sidebar-thread-order.v1:";
  const original = [thread("a"), thread("a", "remote"), thread("b")];
  localStorage.setItem(legacy + "three", JSON.stringify(["local:b", "remote:a", "local:a"]));
  const before = writes.length;
  connected = ["local"];
  data = [group("three", [original[0], original[2]])];
  await render();
  assert.equal(writes.length, before);
  data = [group("three", original)];
  await render();
  assert.deepEqual(order(), ["local:b", "remote:a", "local:a"]);
  assert.equal(writes.length, before); // never partially sync a disconnected folder
  connected = ["local", "remote"];
  await render();
  assert.equal(writes.length, before + 3);
  assert.equal(localStorage.getItem(legacy + "three"), null);
  app.render(null);
  await tick();
  localStorage.setItem(legacy + "other", JSON.stringify(["local:a", "local:b"]));
  awThreadOrder = load();
  data = [group("other", structuredClone(original))];
  await render();
  assert.deepEqual(order(), ["local:b", "remote:a", "local:a"]);
  assert.equal(writes.length, before + 3);
  await drag(1, 0);
  assert.equal(writes.at(-1)[0], "remote:a");
  assert.deepEqual(order(), ["remote:a", "local:b", "local:a"]);
  const received = structuredClone(data[0].threads);
  data = [group("three", received.toReversed())];
  await render();
  assert.deepEqual(order(), ["remote:a", "local:b", "local:a"]);
  const count = writes.length;
  const unchanged = order();
  for (const mode of ["denied", "offline", "rejected"]) {
    writable = mode !== "denied";
    connected = mode === "offline" ? ["local"] : ["local", "remote"];
    reject = mode === "rejected";
    await render();
    await drag(0, 2);
    assert.deepEqual(order(), unchanged);
    assert.equal(writes.length, count);
  }
  assert.equal(errors.length, 3);
  assert.equal(localStorage.length, 0);
  // A peer moved a thread while this client was still mounted.
  received[0].activeOrderKey = Tte(null, received[1].activeOrderKey);
  await render();
  assert.deepEqual(order(), ["local:a", "remote:a", "local:b"]);
  assert.equal(writes.length, count);
  data = null; // non-folder mode
  await render();
  assert.deepEqual(navigation, []);
  app.unmount();
  w.close();
  console.log("PASS sidebar thread order, drag/cancel, scoped paired moves, legacy migration, permission failures and reload");
}
run().catch((error) => { console.error(error); process.exit(1); });
