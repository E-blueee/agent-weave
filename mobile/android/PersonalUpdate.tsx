import * as Application from "expo-application";
import { useLocale } from "gt-react-native";
import { useEffect, useRef, useState } from "react";
import { DeviceEventEmitter, Linking, NativeModules, Platform, Pressable, Switch, View } from "react-native";
import { AppText as Text } from "../../components/ui/AppText";
import { StarLink } from "./StarPrompt";
import { checkRelease, releasesPage, type Delta, type Release } from "./Releases";
import { setKeepSession, useKeepSession } from "./SessionKeeper";

const updater = NativeModules.PersonalUpdater as {
  download(version:string,build:number,size:number,digest:string,delta:Delta|null):Promise<boolean>;
  install(build:number):Promise<"permission"|"opened">;
  cancel():void;
};
const sizeLabel = (bytes:number) => bytes<1048576 ? Math.ceil(bytes/1024)+" KB" : (bytes/1048576).toFixed(1)+" MB";
export function PersonalUpdate() {
  const zh = useLocale().startsWith("zh");
  const keep = useKeepSession();
  const [offer,setOffer] = useState<Release | null>(null);
  const [ready,setReady] = useState(false);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState("");
  const job = useRef<AbortController | null>(null);
  const t = (cn:string,en:string) => zh ? cn : en;
  const mounted = useRef(false);
  useEffect(()=>{
    mounted.current=true;
    return () => {
      mounted.current=false;
      if (job.current) { job.current.abort(); updater?.cancel(); job.current=null; }
    };
  },[]);
  if (Platform.OS !== "android" || !updater) return null;
  const full = (bytes:number) => t("完整包 ","Full APK ")+sizeLabel(bytes);
  const patch = (bytes:number) => t("增量包 ","Patch ")+sizeLabel(bytes);
  const run = async () => {
    if (job.current) {
      job.current.abort();
      updater.cancel();
      setStatus(t("已停止，可再次点击重试。","Stopped. Tap again to retry."));
      return;
    }
    const ctrl = job.current = new AbortController();
    const active = () => job.current===ctrl && !ctrl.signal.aborted;
    let phase = "check";
    const listeners:{remove():void}[]=[];
    const unsubscribe = () => listeners.splice(0).forEach(l=>l.remove());
    ctrl.signal.addEventListener("abort",unsubscribe);
    setBusy(true);
    try {
      if (!offer) {
        setStatus(t("正在检查更新…","Checking for updates…"));
        const installed=Number(Application.nativeBuildVersion);
        const r = await checkRelease(ctrl,installed);
        if (!active()) return;
        if (!r) { setStatus(t("暂无公开的安卓版","No Android releases yet"));return; }
        if (r.build <= installed) {
          setStatus(t("已是最新版本","Up to date"));return;
        }
        setOffer(r);
        setStatus(r.delta ? t("优先下载增量包，无法使用时自动下载完整包。","Uses the patch first. If needed, the full APK downloads automatically.") : "");
        return;
      }
      if (!ready) {
        phase="download";
        setStatus(t("正在连接 GitHub…","Connecting to GitHub…"));
        let downloading="";
        listeners.push(DeviceEventEmitter.addListener("WeaveUpdatePhase",(step:string)=>{
          if (!active()) return;
          downloading="";
          switch (step) {
            case "checking": setStatus(t("正在核对当前安装版本…","Checking the installed app…")); break;
            case "delta": if (offer.delta) downloading=t("正在下载","Downloading ")+patch(offer.delta.size); break;
            case "applying": setStatus(t("正在用增量包合成安装包…","Applying patch…")); break;
            case "fallback": downloading=t("增量更新不可用，正在下载","Patch unavailable. Downloading ")+full(offer.size); break;
            case "full": downloading=t("正在下载","Downloading ")+full(offer.size); break;
            case "verifying": setStatus(t("正在校验安装包和签名…","Verifying package and signature…")); break;
          }
          if (downloading) setStatus(downloading+"…");
        }));
        listeners.push(DeviceEventEmitter.addListener("WeaveDownload",(percent:number)=>{
          if (active() && downloading) setStatus(downloading+" · "+percent+"%");
        }));
        await updater.download(offer.version,offer.build,offer.size,offer.digest,offer.delta??null);
        unsubscribe();
        if (!active()) return;
        setReady(true);
      }
      phase="install";
      const result=await updater.install(offer.build);
      if (!active()) return;
      setStatus(result==="permission" ? t("允许安装此来源的应用后，请返回并点「安装更新」。","Allow installs from this app, then return and tap Install.")
        : t("请在系统安装界面确认更新。","Confirm the update in the system installer."));
    } catch(error) {
      if (job.current!==ctrl) return;
      if (phase==="check") setStatus(t("检查未完成，请重试或打开发布页。","Check incomplete. Retry or open Releases."));
      else if (ctrl.signal.aborted) return;
      else if (phase==="install") {setReady(false);setOffer(null);setStatus(t("未能打开安装器，请重新检查。","Installer unavailable. Check again."));}
      else if ((error as {code?:string}).code==="INVALID") {
        setOffer(null);setStatus(t("安装包校验失败，已取消安装。","Verification failed. Installation cancelled."));
      } else setStatus(t("下载中断，请点击重试。","Download interrupted. Tap to retry."));
    } finally {
      ctrl.signal.removeEventListener("abort",unsubscribe);
      unsubscribe();
      if (job.current===ctrl) {job.current=null;setBusy(false);}
    }
  };
  return <>
    <View className="gap-3 rounded-[24px] bg-grouped-card p-4">
      <Text className="text-base font-t3-medium text-foreground">AgentWeave · {t("手机端更新","Android updates")}</Text>
      {offer && !ready && <Text className="text-sm text-foreground-muted">
        {offer.version+" · "+(offer.delta ? patch(offer.delta.size)+" · " : "")+full(offer.size)}
      </Text>}
      {!!(status || !offer) && <Text className="text-sm text-foreground-muted">{status || t("从 GitHub 获取签名安装包，无需连接电脑。","Get signed updates from GitHub without a computer.")}</Text>}
      <Pressable accessibilityRole="button" onPress={()=>void run()} className="rounded-xl bg-subtle px-3 py-3">
        <Text className="text-center text-base font-t3-medium text-primary">{busy?t("停止","Stop"):ready?t("安装更新","Install"):offer?t("下载并安装","Download and install"):t("检查更新","Check for updates")}</Text>
      </Pressable>
      <Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(releasesPage).catch(()=>{if(mounted.current) setStatus(releasesPage);})}>
        <Text className="text-center text-sm text-primary">{t("打开 GitHub 发布页","Open GitHub Releases")}</Text>
      </Pressable>
    </View>
    <View className="gap-2 rounded-[24px] bg-grouped-card p-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-t3-medium text-foreground">{t("后台保持连接","Stay connected in background")}</Text>
        <Switch value={keep} onValueChange={setKeepSession} accessibilityLabel={t("后台保持连接","Stay connected in background")}/>
      </View>
      <Text className="text-sm text-foreground-muted">{t("连接电脑后在后台保持连接，断网后自动重试。会显示常驻通知，可能增加耗电。划掉应用即可停止。","Keeps connected desktops active and retries after network loss. Shows a notification and may use more battery. Swipe the app away to stop.")}</Text>
    </View>
    <View className="gap-3 rounded-[24px] bg-grouped-card p-4">
      <Text className="text-base font-t3-medium text-foreground">{t("支持 AgentWeave","Support AgentWeave")}</Text>
      <Text className="text-sm text-foreground-muted">{t("如果 AgentWeave 对你有帮助，欢迎在 GitHub 上给我们一个 Star！","If AgentWeave helps you, consider giving us a star on GitHub!")}</Text>
      <StarLink />
    </View>
  </>;
}
