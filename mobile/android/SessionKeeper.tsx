import { useAtomValue } from "@effect/atom-react";
import { useEffect, useSyncExternalStore } from "react";
import { AppRegistry, AppState, NativeModules, Platform } from "react-native";
import { environmentCatalog } from "../../connection/catalog";
import { appAtomRegistry } from "../../state/atom-registry";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import { connectedEnvironmentIdsAtom, environmentPresentations } from "../../state/presentation";

const native = Platform.OS === "android" ? NativeModules.PersonalUpdater : null;
if (native) AppRegistry.registerHeadlessTask("WeaveSession", () =>
  ({id}: {id:string}) => native.waitForStop(id));

let enabled = native?.sessionEnabled !== false;
const listeners = new Set<() => void>();
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => { listeners.delete(onChange); };
}
export function useKeepSession() {
  return useSyncExternalStore(subscribe, () => enabled);
}
export function setKeepSession(value: boolean) {
  enabled = value;
  native?.setEnabled(value);
  listeners.forEach(listener => listener());
}
export function SessionKeeper() {
  const online = useAtomValue(connectedEnvironmentIdsAtom).length > 0;
  const keep = useKeepSession();
  useEffect(() => {
    if (!native) return;
    const sync = () => native.syncSession(online,keep);
    sync();
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") sync();
    });
    return () => sub.remove();
  }, [online,keep]);
  useEffect(() => {
    if (!native || !keep) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => { clearInterval(timer); timer = undefined; };
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") { stop(); return; }
      if (state !== "background" || timer !== undefined) return;
      const ids = appAtomRegistry.get(connectedEnvironmentIdsAtom);
      if (!ids.length) return;
      // Do not let a stale offline report leave the session waiting for
      // foreground activation. Never enable a device or retry an auth error.
      const attempts = new Map(ids.map(id => [id,0]));
      timer = setInterval(() => {
        if (AppState.currentState !== "background") return;
        for (const [id,count] of attempts) {
          const host = appAtomRegistry.get(environmentPresentations.presentationAtom(id));
          if (!host?.entry.enabled || host.connection.awaitingApproval ||
              ["available","error","unsupported"].includes(host.connection.phase)) {
            attempts.delete(id);
            continue;
          }
          if (host.connection.phase === "connected") {
            attempts.set(id,0);
            continue;
          }
          if (count >= 2 || !["offline","reconnecting"].includes(host.connection.phase)) continue;
          attempts.set(id,count+1);
          void runAtomCommand(appAtomRegistry,environmentCatalog.retryNow,id,
            {reportFailure:false}).catch(()=>{});
        }
        if (!attempts.size) stop();
      },12000);
    });
    return () => { sub.remove(); stop(); };
  }, [keep]);
  useEffect(() => () => { native?.syncSession(false,false); }, []);
  return null;
}
