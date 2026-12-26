"""Apply the Agent Weave Android overlay to a disposable T3 Code 0.1.15 source copy."""
from pathlib import Path
import hashlib
import sys

source = Path(__file__).resolve().parent
root = Path(sys.argv[1]).resolve()
usage = "apps/mobile/src/features/usage/"
changes = [
    ("packages/contracts/src/usage.ts", "ff2c75a23945c73535278562af9c9ff5db0b8353ed920df200cb29764777e103", [
        ("export const UsageSummaryInput = Schema.Struct({", "  agentQuotaOnly: Schema.optional(Schema.Boolean),"),
        ("export const UsageSummary = Schema.Struct({", "  agentQuotaJson: Schema.optional(Schema.String),"),
    ]),
    ("packages/client-runtime/src/state/server.ts", "b89ce0344e88a66cfaf3cc9bd93339acfd8c73828fcdc8a9ddb2c2a06e386ef4", [
        ("    usageSummary: createEnvironmentRpcQueryAtomFamily(runtime, {", """    personalQuota: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: "environment-data:server:personal-quota",
      tag: WS_METHODS.serverGetUsageSummary,
      staleTimeMs: 15000,
      idleTtlMs: 30000,
    }),""", True),
    ]),
    (usage+"UsageRouteScreen.tsx", "dc9760b46ffc4727a6b13733d6bd5c9b6fd61cde65b7ccbafa6b922ca575f754", [
        ('import { ChatGptUsageSummary } from "./ChatGptUsageSummary";', 'import { AgentQuotaPanel } from "./AgentQuotaPanel";'),
        ("              {accessPrompts.length > 0 ? (", """              {showingLimits ? (
                <AgentQuotaPanel environments={selectedEnvironments} active={isFocused} refreshing={limits.refreshing} />
              ) : null}""", True),
    ]),
]
writes = {}
for name, digest, edits in changes:
    path = root/name
    orig = path.read_text(encoding="utf8")
    additions = {
        "packages/contracts/src/usage.ts": [
            ("  agentUpdatePart: Schema.optional(Schema.Number),", "  agentExperiment: Schema.optional(Schema.String),"),
            ("  agentUpdateData: Schema.optional(Schema.String),", "  agentExperimentJson: Schema.optional(Schema.String),"),
            ("  agentQuotaOnly: Schema.optional(Schema.Boolean),", "  agentUpdatePart: Schema.optional(Schema.Number),"),
            ("  agentQuotaJson: Schema.optional(Schema.String),", "  agentUpdateData: Schema.optional(Schema.String),"),
        ],
        "packages/client-runtime/src/state/server.ts": [
            ("    personalQuota: createEnvironmentRpcQueryAtomFamily(runtime, {", """    personalUpdate: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:server:personal-update",
      tag: WS_METHODS.serverGetUsageSummary,
    }),""", True)
        ]
    }.get(name, [])
    updated = orig
    # Upgrade the p9 injected element before stripping the overlay for hash verification.
    if name == usage+"UsageRouteScreen.tsx":
        updated = updated.replace(
            "<AgentQuotaPanel environments={selectedEnvironments} active={isFocused} />",
            "<AgentQuotaPanel environments={selectedEnvironments} active={isFocused} refreshing={limits.refreshing} />")
    for anchor, addition, *before in additions:
        replacement = addition+"\n"+anchor if before else anchor+"\n"+addition
        updated = updated.replace(replacement, anchor)
    for anchor, addition, *before in edits:
        replacement = addition+"\n"+anchor if before else anchor+"\n"+addition
        if updated.count(replacement) == 1:
            updated = updated.replace(replacement,anchor)
        if updated.count(anchor) != 1:
            raise ValueError("Incompatible source: "+name)
    if hashlib.sha256(updated.encode()).hexdigest() != digest:
        raise ValueError("Unexpected changes: "+name)
    for anchor, addition, *before in edits+list(reversed(additions)):
        updated = updated.replace(anchor, addition+"\n"+anchor if before else anchor+"\n"+addition)
    if orig != updated:
        writes[path] = updated
for component in [source/"AgentQuotaPanel.tsx", source/"ExperimentPanel.tsx", source/"usePersonalSummary.ts"]:
    dest = root/usage/component.name
    stamp = dest.with_suffix(dest.suffix+".sha256")
    if dest.exists() and dest.read_bytes() != component.read_bytes():
        if not stamp.exists() or stamp.read_text() != hashlib.sha256(dest.read_bytes()).hexdigest():
            raise ValueError("Edited mobile component")
    writes[dest]=component.read_text(encoding="utf8")
    writes[stamp]=hashlib.sha256(component.read_bytes()).hexdigest()
for path, value in writes.items():
    path.write_text(value, encoding="utf8")
print("Applied mobile quota overlay")
