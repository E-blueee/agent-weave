from pathlib import Path
"""Opt-in quota sources. No web server, account keys or automatic sign-ins."""

import json, math, os, subprocess, sys, time, threading, re
from host_runtime import PROCESS_FLAGS
import qoder_cli, extra_quota
from qoder_network import NetworkGuard
from core import ROOT, options

_lock = threading.Lock()
_cache = {}


def codex():
    p = subprocess.run(
        [sys.executable, str(Path(__file__).with_name("codex_rpc.py"))],
        capture_output=True,
        text=True, encoding="utf-8",
        creationflags=PROCESS_FLAGS,
        timeout=25,
        check=True,
        cwd=ROOT,
    )
    result = []
    for slot in json.loads(p.stdout).values():
        if not slot:
            continue
        m = slot.get("windowDurationMins")
        result.append(
            dict(
                name={10080: "周", 300: "5h", 1440: "日"}.get(m, "当前"),
                left=max(0, 100 - slot["usedPercent"]),
                cap=100,
                unit="%",
                reset=slot.get("resetsAt"),
            )
        )
    if not result:
        raise ValueError()
    return result


def parse_qoder(text):
    text = re.sub(r"[ ,]", "", text)
    rows = []
    for key, label in [
        ("PlanCreditsUsed", "套餐"),
        ("Add-onCreditsUsed", "附加"),
        ("OrgResourcePackage", "组织"),
    ]:
        match = re.search(key + r":([0-9.]+)/([0-9.]+)", text)
        if match and float(match[2]) > 0:
            rows.append(
                dict(
                    name=label,
                    left=max(0, float(match[2]) - float(match[1])),
                    cap=float(match[2]),
                    unit="credits",
                )
            )
    if not rows:
        raise ValueError()
    return rows


def profile_folder(profile):
    if profile not in ("A", "B"):
        raise ValueError("Unknown Qoder profile")
    path = Path(os.environ.get("T3_QODER_PROFILES", ROOT.parent / "qoder")) / profile
    if not path.is_dir():
        raise FileNotFoundError("Qoder profile unavailable")
    return path


def profile_env(folder):
    env = dict(os.environ, QODERCN_CONFIG_DIR=str(folder), DO_NOT_TRACK="1")
    for key in ("QODERCN_PERSONAL_ACCESS_TOKEN", "QODER_PERSONAL_ACCESS_TOKEN"):
        env.pop(key, None)
    return env


def qoder(profile=None):
    folder = profile_folder(profile) if profile else ROOT
    raw = qoder_cli.usage(folder, profile_env(folder) if profile else None)
    return parse_qoder(raw) if raw is not None else []


def sources():
    opts = options()
    mapping = {"Codex": codex} if opts.get("codex") else {}
    if opts.get("qoder"):
        profiles = opts.get("qoderProfiles", qoder_cli.DEFAULT_PROFILES)
        if not profiles and qoder_cli.USE_DEFAULT_ACCOUNT:
            mapping["Qoder"] = qoder
        if isinstance(profiles, (list, tuple)):
            for profile in profiles:
                if profile in ("A", "B"):
                    mapping["Qoder " + profile] = lambda p=profile: qoder(p)
    if opts.get('claude'):
        mapping['Claude'] = extra_quota.claude
    for profile in (opts.get('budgets') or [])[:10]:
        if not isinstance(profile,dict):
            continue
        label = profile.get('label')
        if isinstance(label,str) and re.fullmatch(r'[\w .-]{1,32}',label) and label not in mapping:
            mapping[label] = lambda p=profile: extra_quota.budget(p)
    return mapping


def poll_once(guard):
    online = None
    for label, read in sources().items():
        is_qoder = label in ('Qoder','Qoder A','Qoder B')
        try:
            if is_qoder:
                if online is None:
                    online = guard.ready()
                if not online:
                    raise ConnectionError()
            value = read()
            item = dict(label=label, meters=[] if isinstance(value,str) else value,
                        at=int(time.time()),stale=False)
            if isinstance(value,str):
                item['status']=value
            serialize(item)
        except Exception as exc:
            if is_qoder and isinstance(exc,(ConnectionError,TimeoutError,subprocess.TimeoutExpired)):
                guard.paused = True
                online = False
            with _lock:
                item = dict(_cache.get(label, dict(label=label,meters=[],at=0)),stale=True)
        with _lock:
            _cache[label] = item


def poll():
    guard=NetworkGuard()
    while True:
        poll_once(guard)
        time.sleep(180)


def clean(s):
    if (
        not isinstance(s, str)
        or not 0 < len(s) <= 32
        or not re.fullmatch(r"[\w .%+-]+", s)
    ):
        raise ValueError()
    return s


def serialize(row):
    label = clean(row["label"])
    meters = []
    summary = []
    for m in row["meters"][:8]:
        name = clean(m["name"])
        unit = m["unit"]
        a, b = float(m["left"]), float(m["cap"])
        if unit not in ("credits", "USD", "%") or not (
            0 <= a <= b and b > 0 and math.isfinite(b)
        ):
            raise ValueError()
        if unit == "%" and b != 100:
            raise ValueError()
        reset = m.get("reset")
        if not isinstance(reset, (int, float)) or not 0 < reset < 1e11:
            reset = None
        meters.append(dict(name=name, left=a, cap=b, unit=unit, reset=reset))
        summary.append(f"{name}余 {a:g} {unit}")
    stamp = int(row["at"])
    return dict(
        label=label,
        meters=meters,
        at=stamp,
        stale=bool(row.get("stale")),
        value=" · ".join(summary) or str(row.get("status") or "暂不可用")[:48],
    )


def snapshot():
    rows = []
    for label in sources():
        with _lock:
            cached = _cache.get(label)
        if cached:
            rows.append(serialize(cached))
        else:
            rows.append(dict(label=label, value="查询中", at=0, stale=False))
    path = ROOT / "quotas.json"
    if path.exists():
        if path.is_symlink() or not path.is_file() or path.stat().st_size > 65536:
            raise ValueError("Invalid quota file")
        try:
            data = json.loads(path.read_text())
            if not isinstance(data, list):
                raise ValueError()
            rows.extend(serialize(row) for row in data[:32])
        except (TypeError, ValueError, KeyError, OverflowError):
            raise ValueError("Invalid quota data")
    return rows
