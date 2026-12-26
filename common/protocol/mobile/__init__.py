"""Extend only the existing diagnostics:read-protected usage RPC."""
from pathlib import Path
import hashlib

ROOT = Path(__file__).resolve().parent

def quota_edits(a):
    patch = {}
    for name,digest,edits in [
        ("src-BEASriXP.mjs", "62560e41e2d87f41cf8eab6ef34ab4df5318481fe190a0588d43b2c006091f1a", [
            ("ifRevision:g(L)", "ifRevision:g(L),agentQuotaOnly:g(w),agentUpdatePart:g(_),agentExperiment:g(j)"),
            ("scanDurationMs:z", "scanDurationMs:z,agentQuotaJson:g(j),agentUpdateData:g(j),agentExperimentJson:g(j)"),
        ]),
        ("server-Ie9T7x7j.mjs", "893ca969a14209c6d15619ecc7ef1c50e944f000572c6e7a4745cbe32845174a", [
            ("readSummary:L(`UsageService.readSummary`)(function*(e){",
             "readSummary:L(`UsageService.readSummary`)(function*(e){if(e.agentQuotaOnly===true){if(typeof e.agentExperiment==='string')return yield*jh(()=>tpExperimentResponse(e));return tpQuotaResponse(e);}"),
        ]),
    ]:
        key = 'apps/server/dist/'+name
        data = a.read(key)
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Unsupported usage RPC bundle "+name)
        code = data.decode()
        for old,new in edits:
            if code.count(old) != 1:
                raise ValueError("Changed usage hook "+name)
            code = code.replace(old,new)
        if name.startswith("server-"):
            for f in ("snapshot.cjs","server.mjs"):
                code += "\n"+(ROOT/f).read_text(encoding="utf8")
        patch[key] = code.encode()
    return patch
