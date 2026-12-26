import { makeWindow } from "@t3tools/shared/usageFormat";
import { AsyncResult } from "effect/reactivity";
import { createContext, use, useCallback, useEffect, useMemo, useRef } from "react";
import { NativeWorkspaceTabActivityContext } from "../../native/v5-workspace-context";
import { appAtomRegistry } from "../../state/atom-registry";
import { serverEnvironment } from "../../state/server";
import type { EnvironmentUsageStatus } from "../../state/usage";
import { useAtomValueWhileVisible } from "../home/home-route-visibility";

// The native Limits pane owns pull-to-refresh, focus and the environment filter.
// Only read desktop snapshots here. Never initiate a second provider refresh.
export const RefreshingSnapshots = createContext(false);

export function usePersonalSummary(env: EnvironmentUsageStatus, intervalMs: number, body?: string) {
  const tab = use(NativeWorkspaceTabActivityContext);
  const visible = tab?.active ?? true;
  const refreshing = use(RefreshingSnapshots);
  const query = useMemo(() => {
    const { sinceDay, untilDay, timeZone } = makeWindow(1);
    return serverEnvironment.personalQuota({
      environmentId: env.environmentId,
      input: { sinceDay, untilDay, timeZone, agentQuotaOnly: true, provisional: true,
        maxStaleMs: 300000, ...(body === undefined ? {} : { agentExperiment: body }) },
    });
  }, [env.environmentId, body]);
  const state = useAtomValueWhileVisible(query, visible);
  const reply = AsyncResult.getOrElse(state, () => null);
  const raw = body === undefined ? reply?.agentQuotaJson : reply?.agentExperimentJson;
  const unsupported = reply !== null && raw === undefined;
  const refresh = useCallback(() => {
    if (visible && (!tab || tab.isActive()) && !appAtomRegistry.get(query).waiting)
      appAtomRegistry.refresh(query);
  }, [query, visible, tab]);
  const previous = useRef(refreshing);
  useEffect(() => {
    if (refreshing && !previous.current && !unsupported) refresh();
    previous.current = refreshing;
  }, [refreshing, refresh, unsupported]);
  useEffect(() => {
    if (!visible || unsupported || !intervalMs) return;
    const timer = setInterval(refresh, intervalMs);
    return () => clearInterval(timer);
  }, [visible, unsupported, intervalMs, refresh]);
  return { raw, unsupported, refresh, failed: state._tag === "Failure",
    busy: state.waiting || state._tag === "Initial" };
}
