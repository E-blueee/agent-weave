// Run the patched supervisor against its own fake driver and Effect TestClock.
// All generated code, dependency links and Vitest caches live in a disposable tree.
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { createRequire } = require("node:module");
const { execFileSync } = require("node:child_process");
const upstream = process.argv[2] || process.env.AW_MOBILE_TREE;
if (!upstream) throw Error("Set AW_MOBILE_TREE to the patched Android upstream");
const runtime = path.resolve(upstream, "packages/client-runtime");
const requireRuntime = createRequire(path.join(runtime, "package.json"));
const requireTest = createRequire(requireRuntime.resolve("@effect/vitest"));
const vitest = path.join(path.dirname(requireTest.resolve("vitest/package.json")), "vitest.mjs");
const root = fs.mkdtempSync(path.join(tmpdir(), "aw-session-"));
try {
  fs.copyFileSync(path.join(runtime, "package.json"), path.join(root, "package.json"));
  fs.cpSync(path.join(runtime, "src"), path.join(root, "src"), { recursive: true });
  fs.mkdirSync(path.join(root, "node_modules"));
  const modules = path.join(runtime, "node_modules");
  for (const name of fs.readdirSync(modules).filter(name => !name.startsWith("."))) {
    const dep = fs.realpathSync(path.join(modules, name));
    if (fs.statSync(dep).isDirectory()) fs.symlinkSync(dep, path.join(root, "node_modules", name), "junction");
  }
  const file = path.join(root, "src/connection/supervisor.test.ts");
  let test = fs.readFileSync(file, "utf8");
  for (const [anchor, extra] of [
    ["  readonly networkStatus?: NetworkStatus;", "  readonly keepsSession?: (id: string) => boolean;\n  readonly jitter?: number;"],
    ["        changes: SubscriptionRef.changes(wakeups).pipe(", "        ...(options?.keepsSession ? { keepsSession: options.keepsSession } : {}),"],
  ]) {
    if (test.split(anchor).length !== 2) throw Error("Supervisor test harness changed: " + anchor);
    test = test.replace(anchor, extra + "\n" + anchor);
  }
  const jitter = "nextDoubleUnsafe: () => 1 - Number.EPSILON,";
  if (test.split(jitter).length !== 2) throw Error("Supervisor random fixture changed");
  test = test.replace(jitter, "nextDoubleUnsafe: () => options?.jitter ?? (1 - Number.EPSILON),");
  fs.writeFileSync(file, test + "\n" + fs.readFileSync(path.join(__dirname, "session_runtime_cases.ts"), "utf8"));
  fs.writeFileSync(path.join(root, "vitest.config.mjs"), "export default {test: {environment: 'node'}};\n");
  execFileSync(process.execPath, [vitest, "run", "--config", "vitest.config.mjs", "src/connection/supervisor.test.ts"], {
    cwd: root, stdio: "inherit",
  });
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
