import { useAtomValue } from "@effect/atom-react";
import { AuthDiagnosticsReadScope, type EnvironmentId } from "@t3tools/contracts";
import { makeWindow } from "@t3tools/shared/usageFormat";
import * as Application from "expo-application";
import { useLocale } from "gt-react-native";
import { useEffect, useRef, useState } from "react";
import { NativeModules, Platform, Pressable, View } from "react-native";
import { AppText as Text } from "../../components/ui/AppText";
import { environmentPresentations } from "../../state/presentation";
import { serverEnvironment } from "../../state/server";
import { useEnvironmentScope } from "../../state/session";
import { useAtomCommand } from "../../state/use-atom-command";

import { download, InvalidRelease, Offline, parseRelease, readWithRetry, type Release, type Reader } from "./UpdateTransfer";
const updater = NativeModules.PersonalUpdater as {
  prepare(identity:string,size:number,chunk:number):Promise<number>;
  writePart(identity:string,offset:number, data:string):Promise<number>;
  unpack(identity:string,build:number, sha256:string):Promise<boolean>;
  install(build:number):Promise<"permission"|"opened">;
};
export function PersonalUpdate() {
  const zh = useLocale().startsWith("zh");
  const all = useAtomValue(environmentPresentations.presentationsAtom);
  const hosts = [...all].filter(([,p]) => p.connection.phase === "connected");
  const [selected,setSelected] = useState<EnvironmentId | null>(null);
  const id = selected ?? hosts[0]?.[0] ?? null;
  const allowed = useEnvironmentScope(id,AuthDiagnosticsReadScope);
  const [offer,setOffer] = useState<Release | null>(null);
  const [ready,setReady] = useState(false);
  const [resume,setResume] = useState(false);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState("");
  const controller = useRef<AbortController | null>(null);
  const request = useAtomCommand(serverEnvironment.personalUpdate, {reportFailure:false});
  useEffect(()=>()=>controller.current?.abort(),[]);
  if (Platform.OS !== "android" || !updater) return null;
  const t = (cn:string,en:string) => zh ? cn : en;
  const selectedHost = hosts.find(([key]) => key===id);
  const install = async (r:Release) => {
    const action=await updater.install(r.build);
    setStatus(action==="permission" ? t("请允许此应用安装更新，返回后再点「安装更新」。","Allow installs from this app, then return and tap Install.")
      : t("请在系统安装界面确认更新。","Confirm the update in the system installer."));
  };
  const run = async () => {
    if(controller.current) return;
    const job = controller.current = new AbortController();
    setBusy(true);
    let phase="check";
    let percent=0;
    try {
      if(ready && offer) { phase="install";await install(offer);return; }
      if(!id || !selectedHost || !allowed) return;
      setSelected(id);
      const {sinceDay,untilDay,timeZone}=makeWindow(1);
      const read:Reader = async (part,signal) => {
        const res=await request({environmentId:id,input:{sinceDay,untilDay,timeZone,
          agentQuotaOnly:true,agentUpdatePart:part,provisional:true,maxStaleMs:300000}}, {signal});
        if(res._tag!=="Success") throw new Offline();
        return res.value.agentUpdateData;
      };
      const retryText=(n:number)=>n ? t(" · 正在重连 "," · Retrying ")+n+"/5" : "";
      const meta=await readWithRetry(read,0,job.signal,n=>setStatus(t("正在检查…","Checking…")+retryText(n)));
      if(!meta) {
        setOffer(null);setResume(false);
        setStatus(meta===undefined?t("该电脑尚未支持更新，请先升级并重启电脑端。","Update and restart the desktop first."):
          t("这台电脑还没有发布安装包。","No Android release on this computer."));return;
      }
      const r=parseRelease(meta);
      if(r.build<=Number(Application.nativeBuildVersion)){
        setOffer(null);setResume(false);setStatus(t("已是最新版本","Up to date"));return;
      }
      const identity=(v:Release)=>JSON.stringify([id,v.build,v.sha256,v.size,v.chunk]);
      const key=identity(r);
      phase="storage";
      const offset=await updater.prepare(key,r.size,r.chunk);
      if(job.signal.aborted) throw Error();
      percent=Math.floor(offset*100/r.size);
      setResume(offset>0);
      if(!offer || identity(offer)!==key){
        setOffer(r);
        setStatus(t("发现新版本","Update available")+" · #"+r.build+" · "+(r.size/1048576).toFixed(1)+" MB"+
          (offset ? t(" · 已下载 "," · Downloaded ")+percent+"%" : ""));
        return;
      }
      phase="download";
      await download(r,offset,job.signal,read,async (pos,bytes)=>{
        const next=await updater.writePart(key,pos,bytes);
        percent=Math.floor(next*100/r.size);
        return next;
      },(pct,n)=>setStatus(t("正在下载 ","Downloading ")+pct+"%"+retryText(n)));
      if(job.signal.aborted) throw Error();
      phase="verify";
      setStatus(t("正在校验安装包和签名…","Verifying package and signature…"));
      await updater.unpack(key,r.build,r.sha256);
      setReady(true);
      phase="install";
      if(!job.signal.aborted) await install(r);
    } catch(error) {
      if(phase==="download") setResume(true);
      if(phase==="verify" || error instanceof InvalidRelease){setOffer(null);setResume(false);}
      const saved=t("已保留进度 ","Saved progress ")+percent+"%";
      if(job.signal.aborted) setStatus(phase==="download"?t("已暂停 · ","Paused · ")+saved:t("已取消","Canceled"));
      else if(error instanceof Offline) setStatus(phase==="download"?t("连接中断，","Disconnected. ")+saved:
        t("无法连接这台电脑，请稍后重试。","Cannot reach this computer. Try again later."));
      else if(error instanceof InvalidRelease) setStatus(t("更新数据异常，请重新检查版本。","Invalid update data. Check again."));
      else if(phase==="verify") setStatus(t("安装包校验失败，请重新下载并检查可用空间。","Verification failed. Check free space and download again."));
      else if(phase==="install") setStatus(t("无法打开安装器，请检查安装权限后重试。","Check install permissions and retry."));
      else setStatus(t("无法保存更新，请检查手机可用空间。","Unable to save update. Check free space."));
    } finally {controller.current=null;setBusy(false);}
  };
  const enabled = ready || (allowed && !!selectedHost);
  return (
    <View className="gap-3 rounded-[24px] bg-grouped-card p-4">
      <Text className="text-base font-t3-medium text-foreground">{t("手机端更新","Mobile updates")}</Text>
      <View className="flex-row flex-wrap gap-2">
        {hosts.map(([key,p])=><Pressable key={key} accessibilityRole="button" disabled={busy}
          onPress={()=>{setSelected(key);setResume(false);setStatus("");setOffer(null);setReady(false);}}
          className="rounded-xl bg-subtle px-3 py-2">
          <Text className="text-sm text-foreground">{key===id?"✓ ":""}{p.entry.target.label}</Text>
        </Pressable>)}
      </View>
      <Text className="text-sm text-foreground-muted">{!enabled && !busy && !status ? (!selectedHost?t("请连接提供安装包的电脑。","Connect to the computer providing updates."):t("需要电脑端诊断读取权限。","Diagnostics permission required.")) :
        status || t("从所选电脑检查并下载签名安装包。","Check the selected computer for signed updates.")}</Text>
      <Pressable accessibilityRole="button" disabled={!enabled && !busy}
        onPress={()=>{if(busy)controller.current?.abort();else void run();}}
        className="rounded-xl bg-subtle px-3 py-3">
        <Text className="text-center text-base font-t3-medium text-primary">{busy?t("停止","Stop"):ready?t("安装更新","Install"):offer?(resume?t("继续下载","Resume download"):t("下载并安装","Download and install")):t("检查更新","Check for updates")}</Text>
      </Pressable>
    </View>
  );
}
