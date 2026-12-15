"""Build a local overlay for one audited Linux desktop archive."""

import sys, json, hashlib, subprocess, struct, shutil, os
from pathlib import Path
from workspace import workspace

ORIGINAL = "88ccd374d1c2edd27ff44a2f123f86e6095775698c90b9fb4b09e56422b1b8ef"


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as src:
        for chunk in iter(lambda: src.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def entry(path):
    item = tree
    for key in path.split("/"):
        item = item["files"][key]
    return item


def read(path):
    item = entry(path)
    f.seek(8 + h + int(item["offset"]))
    return f.read(item["size"])


def source(file):
    return b"\n" + Path(__file__).with_name(file).read_bytes() + b"\n"


def renderer():
    js = source("ui.js")
    assert js.count(b"/*MEMORY_THEME*/") == 1
    return js.replace(b"/*MEMORY_THEME*/", source("memory.css"))


def quota_renderer():
    js = source("quota.js")
    assert js.count(b"/*QUOTA_THEME*/") == 1
    return js.replace(b"/*QUOTA_THEME*/", source("quota.css"))


def patch():
    runtime = "apps/server/dist/runtimeLayer-C_f5DgFI.mjs"
    js = read(runtime)
    before = b"let l=[a.context,s,nt].filter"
    prefix = b'let awHint=(t||Je||e.resume)?"":yield*localMemoryEffect({...e,message:{...e.message,text:Xe},providerThread:n,handoff:!!(a.context||Ge.length||r.handoffs.length)});'
    assert (
        js.count(before) == 1
        and js.count(b"C=Je?Xe:withInlineContext(l,x)") == 1
        and b"$f(()=>import(" in js
    )
    js = js.replace(before, prefix + b"let l=[a.context,s,nt,awHint].filter")
    # Plain sends normally skip the entire handoff block. Route their first start
    # through it as well, preserving T3's native slash, resume and restart paths.
    route = b"Rt=Ct?makeDeliverySession(ze,It):ze"
    assert js.count(route) == 1
    js = js.replace(route, b"Rt=Ct||(!Je&&!ge&&!Ze)?makeDeliverySession(ze,It):ze")
    out = {runtime: js + source("bridge.js") + source("server.js")}
    for name, extra in [
        ("main", source("bridge.js") + source("ipc.js")),
        ("preload", source("pre.js")),
    ]:
        p = "apps/desktop/dist-electron/" + name + ".cjs"
        out[p] = read(p) + extra
    p = "apps/server/dist/client/assets/main-BhaM5q58.js"
    row = b'"data-sidebar-row":c,"aria-expanded":h,onClick:g,onContextMenu:_'
    out.update(workspace(read))
    assert out[p].count(row) == 1
    hooks = b',"data-project-keys":JSON.stringify(i.memberProjects.map(c1)),"data-memory-projects":JSON.stringify(i.memberProjects.map(m=>m.id)),onPointerDown:awStartProjectDrag'
    out[p] = (
        out[p].replace(row, row + hooks)
        + source("project-drag.js")
        + source("locale.js")
        + b"\nwindow.awWorkspaceLanguage = awLanguage.locale;\n"
        + source("picker.js")
        + renderer()
        + quota_renderer()
    )
    offset = orig.stat().st_size - 8 - h
    for path, b in out.items():
        x = entry(path)
        i = x["integrity"]
        assert hashlib.sha256(read(path)).hexdigest() == i["hash"]
        check = subprocess.run(
            [
                "node",
                "--input-type=" + ("commonjs" if path.endswith(".cjs") else "module"),
                "--check",
            ],
            input=b,
            stderr=subprocess.PIPE,
        )
        if check.returncode:
            raise SystemExit(check.stderr[-600:])
        x["offset"] = str(offset)
        x["size"] = len(b)
        offset += len(b)
        size = i["blockSize"]
        i.update(
            hash=hashlib.sha256(b).hexdigest(),
            blocks=[
                hashlib.sha256(b[j : j + size]).hexdigest()
                for j in range(0, len(b), size)
            ],
        )
    data = json.dumps(tree, ensure_ascii=False, separators=(",", ":")).encode()
    pad = bytes(-len(data) % 4)
    dest = Path(sys.argv[2])
    tmp = dest.with_suffix(".mem-new")
    if dest.exists() or dest.is_symlink():
        sys.exit("Output exists")
    with tmp.open("xb") as g:
        g.write(
            struct.pack(
                "<4I", 4, len(data) + len(pad) + 8, len(data) + len(pad) + 4, len(data)
            )
        )
        g.write(data + pad)
        f.seek(8 + h)
        shutil.copyfileobj(f, g)
        for b in out.values():
            g.write(b)
        g.flush()
        os.fsync(g.fileno())
    with tmp.open("rb") as g:
        for path, b in out.items():
            g.seek(16 + len(data) + len(pad) + int(entry(path)["offset"]))
            assert g.read(len(b)) == b
    os.chmod(tmp, 0o600)
    os.replace(tmp, dest)
    print("verified", len(out), "bundles", dest.stat().st_size)


if __name__ == "__main__":
    if not __debug__ or len(sys.argv) != 3:
        sys.exit("python3 build.py ORIGINAL.asar NEW.asar (assertions required)")
    orig = Path(sys.argv[1])
    if digest(orig) != ORIGINAL:
        sys.exit("Unsupported input. Expected the unmodified 0.1.15 Linux x64 archive.")
    with orig.open("rb") as f:
        _, h, _, n = struct.unpack("<4I", f.read(16))
        tree = json.loads(f.read(n))
        patch()
