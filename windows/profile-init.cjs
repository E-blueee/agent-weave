// Apply the same portable paths to browser callbacks as to the desktop shortcut.
;(() => {
  const path = require("node:path");
  const fs = require("node:fs");
  const root = path.resolve(process.resourcesPath,"../../../..");
  const home = path.resolve(root,"data/current");
  const app = path.resolve(process.resourcesPath,"../../..");
  if (!fs.existsSync(path.join(home,".t3-personal","t3","userdata","statev2.sqlite"))) throw new Error("Agent Weave data drive unavailable");
  process.env.T3_PERSONAL_DIR=app;
  delete process.env.QODERCN_CONFIG_DIR;
  delete process.env.QODERCN_PERSONAL_ACCESS_TOKEN;
  delete process.env.QODER_PERSONAL_ACCESS_TOKEN;
  const base = path.join(home,".t3-personal");
  const tools = path.join(root,"tools");
  const env = process.env;
  const originalLocal = env.LOCALAPPDATA || path.join(require("node:os").homedir(),"AppData","Local");
  env.T3_QODER_PROFILES = path.join(root,"data","qoder");
  Object.assign(env, {
    USERPROFILE:home, HOME:home, HOMEDRIVE:home.slice(0,2), HOMEPATH:home.slice(2),
    APPDATA:path.join(home,"AppData","Roaming"), LOCALAPPDATA:path.join(home,"AppData","Local"),
    TEMP:path.join(root,"tmp"), TMP:path.join(root,"tmp"),
    T3CODE_HOME:path.join(base,"t3"), TP_PYTHON:path.join(tools,"python","tools","python.exe"),
    TP_SERVICE_DIR:path.join(process.resourcesPath,"weave","services"),
    T3CODE_DISABLE_AUTO_UPDATE:"true", T3CODE_TELEMETRY_ENABLED:"false", DO_NOT_TRACK:"1",
    T3CODE_OTEL_SDK_DISABLED:"true", OTEL_SDK_DISABLED:"true", PYTHONNOUSERSITE:"1",
    PYTHONDONTWRITEBYTECODE:"1", GH_CONFIG_DIR:path.join(tools,"gh-config"),
    GH_NO_UPDATE_NOTIFIER:"1", npm_config_cache:path.join(root,"cache","npm"),
    PIP_CACHE_DIR:path.join(root,"cache","pip")
  });
  delete env.AW_DB;
  const paths = ["python/tools","node","7zip","gh/bin"].map(p=>path.join(tools,p));
  const local = env.T3_PERSONAL_LOCAL || originalLocal;
  env.T3_PERSONAL_LOCAL=local;
  paths.unshift(path.join(local,"T3","Qoder"));
  const codexBin=path.join(local,"OpenAI","Codex","bin");
  if(fs.existsSync(codexBin)){
    const exes=fs.readdirSync(codexBin).map(d=>path.join(codexBin,d,"codex.exe")).filter(f=>fs.existsSync(f));
    exes.sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs);
    if(exes.length)paths.unshift(path.dirname(exes[0]));
  }
  env.PATH = [...new Set([...paths,...(env.PATH||"").split(";")])].join(";");
})();

// Called only after the desktop's parseSafeExternalUrl check. Keep editor
// protocols on Electron's path. Never put web links in a shell or in argv.
function awOpenExternal(url, shell) {
  if (!/^https?:\/\//i.test(url)) return shell.openExternal(url);
  const helper = require("node:path").join(process.resourcesPath, "weave", "open_web.py");
  return new Promise((resolve, reject) => {
    const child = require("node:child_process").spawn(
      process.env.TP_PYTHON, ["-I", "-B", helper],
      {windowsHide: true, stdio: ["pipe", "ignore", "ignore"]}
    );
    child.on("error", reject);
    child.stdin.on("error", reject);
    child.on("close", code => code === 0 ? resolve() : reject(new Error("Web link launch failed")));
    child.stdin.end(url, "utf8");
  });
}
