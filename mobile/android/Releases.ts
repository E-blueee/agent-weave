export const projectPage = "https://github.com/E-blueee/agent-weave";
export const releasesPage = projectPage + "/releases";
const feed = "https://api.github.com/repos/E-blueee/agent-weave/releases?per_page=100";
export type Release = {build:number; version:string; size:number; digest:string};
export function latest(rows:unknown): Release | null {
  if (!Array.isArray(rows)) throw Error("Invalid response");
  let result: Release | null = null;
  for (const entry of rows) {
    if (entry?.draft !== false || entry.prerelease !== false || typeof entry.tag_name !== "string") continue;
    const match = /^android-(\d+\.\d+\.\d+-p([1-9]\d{0,8}))$/.exec(entry.tag_name);
    if (!match) continue;
    const version = match[1]!;
    const build = Number(match[2]);
    if (result && result.build >= build) continue;
    const name = "agent_weave-"+version+"-arm64.apk";
    const file = entry.assets?.find((item:{name:string})=>item.name===name);
    if (!file || file.state!=="uploaded" || !Number.isSafeInteger(file.size) ||
        file.size<1 || file.size>240*1024*1024 || typeof file.digest!=="string" ||
        !/^sha256:[a-f0-9]{64}$/.test(file.digest) ||
        file.browser_download_url!==releasesPage+"/download/"+entry.tag_name+"/"+name) {
      throw Error("Invalid Android asset");
    }
    result={build,version,size:file.size,digest:file.digest.slice(7)};
  }
  return result;
}
export async function checkRelease(controller:AbortController) {
  const timer = setTimeout(()=>controller.abort(),20000);
  try {
    const response = await fetch(feed,{signal:controller.signal,headers:{
      Accept:"application/vnd.github+json","Cache-Control":"no-cache","User-Agent":"agent_weave-android"
    }});
    if (!response.ok) throw Error("Release feed unavailable");
    return latest(await response.json());
  } finally { clearTimeout(timer); }
}
