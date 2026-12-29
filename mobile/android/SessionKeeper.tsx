import { AsyncResult, Atom } from "effect/reactivity";
import { useEffect, useSyncExternalStore } from "react";
import { AppRegistry, AppState, NativeModules, Platform } from "react-native";
import { keptSessions } from "../../connection/app-state-wakeups";
import { environmentCatalog } from "../../connection/catalog";
import { appAtomRegistry } from "../../state/atom-registry";

const native = Platform.OS === "android" ? NativeModules.PersonalUpdater : null;
if (native) AppRegistry.registerHeadlessTask("WeaveSession", () =>
  ({ id }: { id: string }) => native.waitForStop(id));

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

// Observe the supervisor even when no screen is rendering. Its display state
// "reconnecting" also covers a live handshake, which retryNow would interrupt.
const sessionsAtom = Atom.make((get) => {
  const catalog = get(environmentCatalog.catalogValueAtom);
  const sessions = new Map<string, boolean>();
  for (const [id, entry] of catalog.entries) {
    if (!entry.enabled || entry.unsupportedReason !== undefined) continue;
    const state = AsyncResult.getOrElse(get(environmentCatalog.stateAtom(id)), () => null);
    if (!state?.desired || state.lastFailure?.reason === "approval-pending" ||
        state.lastFailure?._tag === "ConnectionBlockedError") continue;
    switch (state.phase) {
      case "connected":
        sessions.set(id, true);
        break;
      case "connecting":
      case "offline":
      case "backoff":
        sessions.set(id, false);
        break;
    }
  }
  return sessions;
});

export function SessionKeeper() {
  useEffect(() => {
    if (!native) return;
    const sync = () => {
      const sessions = appAtomRegistry.get(sessionsAtom);
      for (const id of keptSessions) {
        if (!enabled || !sessions.has(id)) keptSessions.delete(id);
      }
      let online = false;
      // Only a successful connection can enroll a host. Never reconnect a
      // disabled, removed, blocked or unrelated host from a stale snapshot.
      if (enabled) {
        for (const [id, connected] of sessions) {
          if (connected) {
            keptSessions.add(id);
            online = true;
          }
        }
      }
      native.syncSession(keptSessions.size > 0, online);
    };
    const unsubscribe = appAtomRegistry.subscribe(sessionsAtom, sync, { immediate: true });
    const unlisten = subscribe(sync);
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") sync();
    });
    return () => {
      sub.remove();
      unlisten();
      unsubscribe();
      keptSessions.clear();
      native.syncSession(false, false);
    };
  }, []);
  return null;
}
