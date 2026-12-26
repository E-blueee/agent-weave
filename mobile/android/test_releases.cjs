const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const ts=require(process.argv[2]||"typescript");
const source=file=>fs.readFileSync(path.join(__dirname,file),"utf8");
const releases={};
let feed;
new Function("exports","fetch",ts.transpileModule(source("Releases.ts"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText)(releases,async (url,options)=>{
  assert.equal(url,"https://api.github.com/repos/E-blueee/agent-weave/releases?per_page=100");
  assert.ok(!options.headers.Authorization);
  return {ok:!!feed,json:async()=>feed};
});
function make(build, label="2.5.0") {
  const version=label+"-p"+build, name="agent_weave-"+version+"-arm64.apk";
  return {tag_name:"android-"+version,draft:false,prerelease:false,assets:[{
    name,size:200,state:"uploaded",digest:"sha256:"+"b".repeat(64),
    browser_download_url:"https://github.com/E-blueee/agent-weave/releases/download/android-"+version+"/"+name
  }]};
}
const {latest,checkRelease}=releases;
assert.equal(latest([]),null);
assert.equal(latest([{...make(11),draft:true},{...make(12),prerelease:true},{...make(13),tag_name:"desktop"}]),null);
assert.equal(latest([make(10),make(12),make(11)]).build,12);
// The unchanged p14 feed parser ranks by versionCode, even when the label drops to 0.3.0.
const stable=make(15,"0.3.0"), preview={...make(16,"0.3.1-dev.1"),prerelease:true};
assert.equal(latest([preview,make(14)]).build,14);
assert.equal(latest([preview,make(14),stable]).version,"0.3.0-p15");
assert.equal(latest([stable,make(14),preview]).build,15);
for(const invalid of [{name:"other.apk"},{digest:null},{size:-1},{size:241*1024*1024},
  {browser_download_url:"https://example.invalid/fake.apk"},{state:"new"}]){
  const row=make(11);
  Object.assign(row.assets[0],invalid);
  assert.throws(()=>latest([row]));
}
assert.doesNotMatch(source("PersonalUpdate.tsx"),/serverEnvironment|agentUpdatePart|useEnvironmentScope/);
(async()=>{
  await assert.rejects(checkRelease(new AbortController()));
  feed=[make(11)];
  assert.equal((await checkRelease(new AbortController())).build,11);
  console.log("PASS independent Android release feed, highest stable build, host, digest, size and error handling");
})().catch(error=>{console.error(error);process.exitCode=1;});
