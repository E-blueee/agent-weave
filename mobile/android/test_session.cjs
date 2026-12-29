// Drive the actual keeper without rendering a screen. The supervisor owns all
// dialing and backoff. The keeper only tracks the lifetime of paired sessions.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require(process.argv[2] || "typescript");
const js = ts.transpileModule(fs.readFileSync(path.join(__dirname, "SessionKeeper.tsx"), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const api = {}, listeners = new Set(), observers = new Set(), cleanups = [];
const syncs = [], catalog = Symbol(), entries = new Map(), states = new Map();
const keptSessions = new Set();
let task;
function host(id, phase, props = {}) {
  entries.set(id, { enabled: true, ...props.entry });
  states.set(id, { desired: true, phase, ...props.state });
}
function notify() { for (const fn of observers) fn(); }
function change(state) { for (const fn of listeners) fn(state); }
function expect(held, online) {
  assert.deepEqual([...keptSessions], held);
  assert.deepEqual(syncs.at(-1), [held.length > 0, online]);
}
function get(key) {
  if (typeof key === "function") return key(get);
  return key === catalog ? { entries } : states.get(key);
}
const modules = {
  "effect/reactivity": {
    Atom: { make: fn => fn }, AsyncResult: { getOrElse: (state, fallback) => state ?? fallback() },
  },
  react: {
    useSyncExternalStore: (_, read) => read(),
    useEffect: fn => cleanups.push(fn()),
  },
  "react-native": {
    Platform: { OS: "android" },
    AppState: { addEventListener(type, listener) {
      assert.equal(type, "change");
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    } },
    AppRegistry: { registerHeadlessTask(name, handler) {
      assert.equal(name, "WeaveSession");
      task = handler();
    } },
    NativeModules: { PersonalUpdater: {
      waitForStop: id => id, syncSession: (...args) => syncs.push(args), setEnabled() {},
    } },
  },
  "../../connection/app-state-wakeups": { keptSessions },
  "../../connection/catalog": { environmentCatalog: { catalogValueAtom: catalog, stateAtom: id => id } },
  "../../state/atom-registry": { appAtomRegistry: {
    get, subscribe(key, fn, options) {
      observers.add(fn);
      if (options.immediate) fn(get(key));
      return () => observers.delete(fn);
    },
  } },
};
new Function("exports", "require", "setInterval", js)(
  api, name => modules[name], () => assert.fail("must not race the supervisor with a second retry loop"),
);
assert.equal(task({ id: "headless" }), "headless");
host("not-paired", "offline");
api.SessionKeeper();
expect([], false);
for (const id of ["a", "b", "waiting", "auth", "unsupported", "removed"]) host(id, "connected");
notify();
expect(["a", "b", "waiting", "auth", "unsupported", "removed"], true);
host("a", "backoff");
host("b", "offline");
host("waiting", "backoff", { state: { lastFailure: { reason: "approval-pending" } } });
host("auth", "blocked");
host("unsupported", "offline", { entry: { unsupportedReason: "version" } });
entries.delete("removed");
notify();
change("background");
expect(["a", "b"], false);
for (let i = 0; i < 20; i++) {
  host("a", i % 2 ? "connecting" : "backoff");
  notify();
  expect(["a", "b"], false);
}
host("a", "connected");
host("b", "offline", { entry: { enabled: false } });
host("c", "connected");
notify();
expect(["a", "c"], true);
host("a", "connecting", { state: { desired: false } });
host("c", "offline", { state: { lastFailure: { _tag: "ConnectionBlockedError" } } });
notify();
expect([], false);
host("a", "connected");
notify();
change("active");
expect(["a"], true);
api.setKeepSession(false);
expect([], false);
change("background");
notify();
expect([], false);
api.setKeepSession(true);
expect(["a"], true);
host("a", "available");
notify();
expect([], false);
for (const dispose of cleanups) dispose();
assert.equal(listeners.size + observers.size, 0);
const before = syncs.length;
api.setKeepSession(false);
assert.equal(syncs.length, before);
console.log("PASS Android session ownership, reconnect, multiple hosts, permissions, teardown");
