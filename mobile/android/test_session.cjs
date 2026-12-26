// Drive the real component with a deterministic clock and a mock RN lifecycle.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require(process.argv[2] || "typescript");
const js = ts.transpileModule(fs.readFileSync(path.join(__dirname, "SessionKeeper.tsx"), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const api = {}, listeners = new Set(), timers = new Set(), cleanups = [];
const calls = [], syncs = [], ids = Symbol(), hosts = new Map();
let connected = [], task;
function configure(id, phase, enabled = true, awaitingApproval = false) {
  hosts.set(id, { entry: { enabled }, connection: { phase, awaitingApproval } });
}
const AppState = {
  currentState: "active",
  addEventListener(type, listener) {
    assert.equal(type, "change");
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  },
};
const registry = { get: key => key === ids ? connected : hosts.get(key) };
const modules = {
  "@effect/atom-react": { useAtomValue: registry.get },
  react: {
    useSyncExternalStore: (_, read) => read(),
    useEffect: fn => cleanups.push(fn()),
  },
  "react-native": {
    Platform: { OS: "android" }, AppState,
    AppRegistry: { registerHeadlessTask(name, handler) {
      assert.equal(name, "WeaveSession");
      task = handler();
    } },
    NativeModules: { PersonalUpdater: {
      waitForStop: id => id, syncSession: (...args) => syncs.push(args), setEnabled() {},
    } },
  },
  "../../connection/catalog": { environmentCatalog: { retryNow: "retry" } },
  "../../state/atom-registry": { appAtomRegistry: registry },
  "../../state/presentation": {
    connectedEnvironmentIdsAtom: ids,
    environmentPresentations: { presentationAtom: id => id },
  },
  "@t3tools/client-runtime/state/runtime": {
    runAtomCommand(reg, cmd, id) {
      assert.equal(reg, registry);
      assert.equal(cmd, "retry");
      calls.push(id);
      return Promise.resolve();
    },
  },
};
new Function("exports", "require", "setInterval", "clearInterval", js)(
  api, name => modules[name],
  (fn, ms) => { assert.equal(ms, 12000); timers.add(fn); return fn; },
  fn => timers.delete(fn),
);
function change(state) {
  AppState.currentState = state;
  for (const listener of listeners) listener(state);
}
function unmount() {
  for (const fn of cleanups.splice(0)) fn?.();
  assert.equal(listeners.size + timers.size, 0);
}
function tick() { for (const fn of timers) fn(); }
assert.equal(task({ id: "headless" }), "headless");
connected = ["good", "disabled", "waiting", "auth", "obsolete", "removed"];
for (const id of connected) configure(id, "connected");
api.SessionKeeper();
assert.deepEqual(syncs.at(-1), [true, true]);
change("background");
change("background");
assert.equal(timers.size, 1);
tick();
assert.deepEqual(calls, []);
configure("good", "offline");
configure("disabled", "offline", false);
configure("waiting", "offline", true, true);
configure("auth", "error");
configure("obsolete", "unsupported");
hosts.delete("removed");
configure("unrelated", "offline");
tick();
configure("good", "reconnecting");
tick(); tick();
assert.deepEqual(calls, ["good", "good"]);
configure("good", "connected");
tick();
configure("good", "offline");
tick();
change("active");
tick();
assert.equal(timers.size, 0);
assert.deepEqual(calls, ["good", "good", "good"]);
unmount();
api.setKeepSession(false);
api.SessionKeeper();
change("background");
assert.equal(timers.size, 0);
assert.deepEqual(syncs.at(-1), [true, false]);
unmount();
console.log("PASS background heartbeat lifecycle, retry cap, approval, disabled and unrelated hosts");
