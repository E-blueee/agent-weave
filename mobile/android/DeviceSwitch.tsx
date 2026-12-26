import { AsyncResult } from "effect/reactivity";
import { environmentCatalog } from "../../connection/catalog";
import { appAtomRegistry } from "../../state/atom-registry";
import { useAtomCommand } from "../../state/use-atom-command";
import type { EnvironmentId } from "@t3tools/contracts";
import { useLocale } from "gt-react-native";
import { useEffect, useRef } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { ProjectFolderToggle, type Group } from "./ProjectViewSwitch";
import { AppText as Text } from "../../components/ui/AppText";
import type { WorkspaceEnvironment } from "../../state/workspaceModel";

export type Device = {
  readonly environmentId: EnvironmentId;
  readonly label: string;
  readonly connectionState: WorkspaceEnvironment["connectionState"];
};

const segmenter = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, {granularity:"grapheme"}) : null;

function shortName(label: string) {
  if (!segmenter) return Array.from(label).slice(0,4).join("");
  let name = "", count = 0;
  for (const {segment} of segmenter.segment(label)) {
    name += segment;
    if (++count === 4) break;
  }
  return name;
}

export function deviceChips(devices: readonly Device[], zh: boolean) {
  const used = new Set([zh ? "全部" : "all"]);
  return devices.map((device) => {
    const full = device.label.trim() || (zh ? "未命名设备" : "Unnamed device");
    const base = shortName(full);
    let title = base;
    for (let n=2; used.has(title.toLowerCase()); n++) title=base+"·"+n;
    used.add(title.toLowerCase());
    const online = device.connectionState === "connected";
    const pending = device.connectionState === "connecting" || device.connectionState === "reconnecting";
    const status = online ? (zh ? "在线" : "Online") : pending
      ? (zh ? "连接中" : "Connecting") : (zh ? "未连接" : "Disconnected");
    return {id:device.environmentId, full, title, status, color:online ? "#10ac83" : pending ? "#e7a429" : "#979aa3"};
  });
}

export function DeviceSwitch(props: {
  readonly environments: readonly Device[];
  readonly folders?: readonly Group[] | null | undefined;
  readonly selected: EnvironmentId | null;
  readonly onSelect: (id:EnvironmentId | null) => void;
}) {
  const zh = useLocale().startsWith("zh");
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const width = useRef(0);
  const centers = useRef(new Map<EnvironmentId | null,number>());
  const selected = props.selected;
  const retry=useAtomCommand(environmentCatalog.retryNow,{reportFailure:false});
  const lastRetry=useRef(new Map<EnvironmentId,number>());
  const select=(id:EnvironmentId|null)=>{
    props.onSelect(id);
    if(!id) return;
    const state=AsyncResult.getOrElse(appAtomRegistry.get(environmentCatalog.stateAtom(id)),()=>null);
    if(!state?.desired || state.phase!=="backoff" || state.lastFailure?.reason==="approval-pending") return;
    const now=Date.now();
    if(now-(lastRetry.current.get(id)??0)<4000) return;
    lastRetry.current.set(id,now);
    void retry(id);
  };
  const reveal = (animated: boolean) => {
    const center = centers.current.get(selected);
    if (center !== undefined && width.current > 0) {
      scroll.current?.scrollTo({x:Math.max(0,center-width.current/2), animated});
    }
  };
  useEffect(() => {
    reveal(true);
  }, [selected]);
  if (props.environments.length === 0) return null;
  const all = zh ? "全部" : "All";
  const entries = [
    {id:null, title:all, full:zh?"全部设备":"All devices", status:"", color:""},
    ...deviceChips(props.environments,zh),
  ];
  return (
    <View className="shrink-0 flex-row items-center pt-2 pb-1">
      <ScrollView
        ref={scroll}
        style={{flex:1}}
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator
        onLayout={e=>{width.current=e.nativeEvent.layout.width;reveal(false);}}
        onContentSizeChange={()=>reveal(false)}
        contentContainerStyle={{paddingLeft:16,paddingRight:10,paddingVertical:3,gap:6}}
      >
        {entries.map(({id,title,full,status,color}) => {
          const active = selected===id;
          return (
            <Pressable
              key={id===null?"all":"device:"+id}
              accessibilityRole="button"
              accessibilityLabel={status ? full+" · "+status : full}
              accessibilityState={{selected:active}}
              accessibilityHint={id===null ? undefined : zh ? "长按查看设备全名" : "Hold for the full device name"}
              hitSlop={3}
              onLayout={e=>{
                const box=e.nativeEvent.layout;
                centers.current.set(id,box.x+box.width/2);
                if (active) reveal(false);
              }}
              onPress={()=>select(id)}
              onLongPress={id===null?undefined:()=>Alert.alert(full,status)}
              className={active
                ? "min-h-9 flex-row items-center gap-2 rounded-full bg-primary/10 px-3 py-2"
                : "min-h-9 flex-row items-center gap-2 rounded-full bg-subtle px-3 py-2"}
              style={({pressed})=>({opacity:pressed?0.6:1})}
            >
              {color ? <View style={{width:7,height:7,borderRadius:4,backgroundColor:color}}/> : null}
              <Text numberOfLines={1} className={active ? "text-sm font-t3-medium text-primary" : "text-sm font-t3-medium text-foreground"}>
                {title}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ProjectFolderToggle folders={props.folders} />
    </View>
  );
}

export function projectDeviceName(
  devices: readonly Device[] | undefined,
  refs: readonly {readonly environmentId:EnvironmentId}[],
  zh: boolean,
) {
  if (!devices || devices.length < 2) return null;
  const ids = new Set(refs.map((ref) => ref.environmentId));
  if (ids.size>1) return zh ? ids.size+" 台" : ids.size+" devices";
  return deviceChips(devices,zh).find(device => ids.has(device.id))?.title ?? null;
}
