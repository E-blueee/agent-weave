import { RefreshingSnapshots, usePersonalSummary } from "./usePersonalSummary";
import { useLocale } from "gt-react-native";
import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { AppText as Text } from "../../components/ui/AppText";
import { useAppActive } from "../../lib/appState";
import type { EnvironmentUsageStatus } from "../../state/usage";
import { ExperimentPanel } from "./ExperimentPanel";

type Meter = { name: string; unit: "%" | "credits" | "USD"; left: number; cap: number; reset?: number };
type Row = { label: string; meters: Meter[]; at: number; stale: boolean; status: string };
type Snapshot = { at: number; rows: Row[] };

function parseSnapshot(raw?: string): Snapshot | null {
  if (!raw || raw.length > 32768) return null;
  try {
    const data: Snapshot = JSON.parse(raw);
    if (!Number.isSafeInteger(data.at) || !Array.isArray(data.rows) || data.rows.length > 48) return null;
    for (const row of data.rows) {
      if (typeof row.label !== "string" || row.label.length > 32 || !Number.isSafeInteger(row.at) ||
          !Array.isArray(row.meters) || row.meters.length > 8) return null;
      for (const m of row.meters) {
        if (typeof m.name !== "string" || m.name.length > 32 || !["%", "credits", "USD"].includes(m.unit) ||
            !Number.isFinite(m.left) || !Number.isFinite(m.cap) || m.cap <= 0 || m.left < 0 ||
            m.left > m.cap || (m.unit === "%" && m.cap !== 100)) return null;
      }
    }
    return data;
  } catch { return null; }
}

const english: Record<string, string> = {
  "周":"Week", "日":"Day", "当前":"Current", "账户日":"Daily", "套餐":"Plan",
  "组织":"Org", "附加":"Extra", "预算":"Budget", "月":"Month",
};
function numberText(m: Meter) {
  const n = String(Number(m.left.toFixed(2)));
  return m.unit === "USD" ? "$" + m.left.toFixed(2) : n + (m.unit === "%" ? "%" : "");
}

function MachineQuota({ env, zh }: { env: EnvironmentUsageStatus; zh: boolean }) {
  const { raw, unsupported, refresh, failed, busy: pending } = usePersonalSummary(env, 60000);
  const data = useMemo(() => parseSnapshot(raw), [raw]);
  const format = (stamp: number) => new Date(stamp * 1000).toLocaleTimeString(zh ? "zh-CN" : "en-GB",
    { hour: "2-digit", minute: "2-digit", hour12: false });
  const unavailable = unsupported ? (zh ? "电脑端尚未支持额度同步" : "Update the desktop to sync quotas")
    : pending ? (zh ? "正在读取…" : "Loading…")
    : data ? (zh ? "此电脑未配置额度来源" : "No quota sources configured")
    : (zh ? "暂时无法读取电脑端额度" : "Desktop quotas unavailable");
  return (
    <View className="rounded-2xl bg-grouped-card px-4 py-3 gap-3">
      <View className="flex-row items-center gap-2">
        <Text className="flex-1 text-sm font-t3-semibold text-foreground" numberOfLines={1}>{env.label}</Text>
        {data ? <Text className="text-xs text-foreground-muted">{zh ? "同步 " : "Synced "}{format(data.at)}</Text> : null}
        <Pressable accessibilityRole="button" hitSlop={8} disabled={pending}
          onPress={refresh}>
          <Text className="text-sm text-primary">{pending ? "…" : zh ? "刷新" : "Refresh"}</Text>
        </Pressable>
      </View>
      {!data?.rows.length ? <Text className="text-sm text-foreground-muted">{unavailable}</Text> : null}
      {data?.rows.map((row, i) => {
        const stale = row.stale || failed || (row.at > 0 && Date.now()/1000 - row.at > 480);
        const status = row.status === "login" ? (zh ? "未登录" : "Signed out")
          : row.status === "missing" ? (zh ? "未安装" : "Not installed")
          : row.status === "pending" ? (zh ? "查询中" : "Pending") : (zh ? "暂不可用" : "Unavailable");
        return (
          <View key={i} className="flex-row items-center gap-3">
            <View style={{width:"31%"}}>
              <Text className="text-sm font-t3-medium text-foreground" numberOfLines={2}>{row.label}</Text>
              {stale ? <Text className="text-xs text-foreground-muted">{zh ? "旧数据 " : "Stale "}{row.at ? format(row.at) : ""}</Text> : null}
            </View>
            <View className="flex-1 gap-2">
              {row.meters.length === 0 ? <Text className="text-right text-sm text-foreground-muted">{status}</Text> : null}
              {row.meters.map((m, k) => {
                const pct = m.left / m.cap * 100;
                const label = zh ? m.name : (Object.prototype.hasOwnProperty.call(english, m.name) ? english[m.name] : m.name);
                const color = stale ? "#909398" : pct <= 10 ? "#d3594e" : pct <= 25 ? "#c78a20" : "#149780";
                return (
                  <View key={k} className="gap-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="flex-1 text-xs text-foreground-muted" numberOfLines={1}>{label}</Text>
                      <Text className="text-sm font-t3-semibold text-foreground" style={{fontVariant:["tabular-nums"]}}>{numberText(m)}</Text>
                    </View>
                    <View style={{height:4, borderRadius:2, backgroundColor:"rgba(130,140,150,0.18)"}}>
                      <View style={{width:`${pct}%`, backgroundColor:color, height:4, borderRadius:2}} />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function AgentQuotaPanel({ environments, active, refreshing }: {
  environments: readonly EnvironmentUsageStatus[]; active: boolean; refreshing: boolean;
}) {
  const zh = useLocale().startsWith("zh");
  const foreground = useAppActive();
  if (!active || !foreground || !environments.length) return null;
  return (
    <RefreshingSnapshots value={refreshing}>
    <View className="gap-3">
      <ExperimentPanel environments={environments} zh={zh} />
      <Text className="text-lg font-t3-semibold text-foreground">{zh ? "Agent 剩余额度 · 电脑快照" : "Agent quotas · Desktop snapshots"}</Text>
      {environments.map(env => env.isConnected && env.canReadDiagnostics
        ? <MachineQuota key={env.environmentId} env={env} zh={zh} />
        : <Text key={env.environmentId} className="text-sm text-foreground-muted">{env.label} · {!env.isConnected
          ? zh ? "电脑离线" : "Offline"
          : zh ? "需要诊断读取权限" : "Diagnostics permission required"}</Text>)}
    </View>
    </RefreshingSnapshots>
  );
}
