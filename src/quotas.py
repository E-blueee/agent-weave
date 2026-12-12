"""Opt-in quota sources. No web server, account keys or automatic sign-ins."""

import json, math, subprocess, sys, time, threading, re
from core import ROOT, options

_lock = threading.Lock()
_cache = {}


def codex():
    p = subprocess.run(
        [sys.executable, str(ROOT / "service/codex_rpc.py")],
        capture_output=True,
        text=True,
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


def qoder():
    import pexpect

    work = ROOT / "usage"
    work.mkdir(mode=0o700, exist_ok=True)
    child = pexpect.spawn(
        "qoderclicn",
        ["--strict-mcp-config", "-i", "/usage"],
        cwd=str(work),
        dimensions=(50, 170),
        encoding="utf-8",
        codec_errors="replace",
        timeout=20,
    )
    try:
        # Never accept a workspace trust prompt or attempt login on behalf of a user.
        child.expect(["Total Duration", "TotalDuration", pexpect.EOF], timeout=20)
        clean_text = re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]", "", child.before)
        return parse_qoder(clean_text)
    finally:
        child.close(force=True)


def sources():
    opts = options()
    return {
        k: v for k, v in [("Codex", codex), ("Qoder", qoder)] if opts.get(k.lower())
    }


def poll():
    while True:
        for label, read in sources().items():
            try:
                item = {
                    "label": label,
                    "meters": read(),
                    "at": int(time.time()),
                    "stale": False,
                }
                serialize(item)
                with _lock:
                    _cache[label] = item
            except Exception:
                with _lock:
                    _cache[label] = dict(
                        _cache.get(label, {"label": label, "meters": [], "at": 0}),
                        stale=True,
                    )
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
        value=" · ".join(summary) or "暂不可用",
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
