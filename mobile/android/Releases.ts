export const projectPage = "https://github.com/E-blueee/agent-weave";
export const releasesPage = projectPage + "/releases";
const feed = "https://api.github.com/repos/E-blueee/agent-weave/releases?per_page=100";
export type Delta = {fromBuild:number; fromDigest:string; size:number; digest:string};
export type Release = {build:number; version:string; size:number; digest:string; delta?:Delta};
type Asset = {name:string; state:string; size:number; digest:string; browser_download_url:string};

function valid(file:Asset,version:string) {
  return file.state==="uploaded" && Number.isSafeInteger(file.size) &&
    file.size>0 && file.size<=240*1024*1024 && typeof file.digest==="string" &&
    /^sha256:[a-f0-9]{64}$/.test(file.digest) &&
    file.browser_download_url===releasesPage+"/download/android-"+version+"/"+file.name;
}

function matchingDelta(assets:Asset[],apk:Release,installed?:number): Delta | undefined {
  if (installed===undefined || !Number.isSafeInteger(installed) || installed<1 || installed>=apk.build) return;
  const prefix = "agent_weave-"+apk.version+"-arm64-from-p"+installed+"-";
  const candidates = assets.filter(a=>typeof a?.name==="string" && a.name.startsWith(prefix) && a.name.endsWith(".awd"));
  const patch = candidates[0];
  if (candidates.length!==1 || !patch || !valid(patch,apk.version) || patch.size*5>=apk.size*4) return;
  const fromDigest = patch.name.slice(prefix.length,-4);
  if (!/^[a-f0-9]{64}$/.test(fromDigest)) return;
  return {fromBuild:installed,fromDigest,size:patch.size,digest:patch.digest.slice(7)};
}

export function latest(rows:unknown,installedBuild?:number): Release | null {
  if (!Array.isArray(rows)) throw Error("Invalid response");
  let selected: {build:number; version:string; assets:Asset[]} | null = null;
  for (const entry of rows) {
    if (entry?.draft !== false || entry.prerelease !== false || typeof entry.tag_name !== "string") continue;
    const match = /^android-(\d+\.\d+\.\d+-p([1-9]\d{0,8}))$/.exec(entry.tag_name);
    if (!match) continue;
    const build = Number(match[2]);
    if (selected && selected.build >= build) continue;
    selected={build,version:match[1]!,assets:Array.isArray(entry.assets)?entry.assets:[]};
  }
  if (!selected) return null;
  const {build,version,assets}=selected;
  const files = assets.filter(a=>a?.name==="agent_weave-"+version+"-arm64.apk");
  const file = files[0];
  if (files.length!==1 || !file || !valid(file,version)) throw Error("Invalid Android asset");
  const result:Release={build,version,size:file.size,digest:file.digest.slice(7)};
  const delta=matchingDelta(assets,result,installedBuild);
  if (delta) result.delta=delta;
  return result;
}
export async function checkRelease(controller:AbortController,installedBuild?:number) {
  const timer = setTimeout(()=>controller.abort(),20000);
  try {
    const response = await fetch(feed,{signal:controller.signal,headers:{
      Accept:"application/vnd.github+json","Cache-Control":"no-cache","User-Agent":"agent_weave-android"
    }});
    if (!response.ok) throw Error("Release feed unavailable");
    return latest(await response.json(),installedBuild);
  } finally { clearTimeout(timer); }
}
