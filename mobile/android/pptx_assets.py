"""Stage the offline slide worker from the pinned T3 0.1.15 Linux distribution."""

import json
import os
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
WORKER = "presentation.worker-v-nwFV9a.js"
CLIENT = "apps/server/dist/client/"
MODULE = re.compile(r'(?:import\(|from)["\x60]\./([\w.-]+\.js)["\x60]')
ASSET = re.compile(r'/assets/([\w.-]+\.(?:wasm|zst))')

# WebView is a second line of defense. Do not let the worker use any URL
# except this build's own WASM and font files, even if the font library changes.
GUARD = """
const tpAssets = new Set(__ALLOW__);
async function tpAssetFetch(input, options) {
  const url = new URL(input instanceof Request ? input.url : input, self.location.href);
  if (url.origin !== self.location.origin || !tpAssets.has(url.pathname) ||
      url.search || url.hash || url.username || url.password)
    throw new Error("Unavailable offline slide resource");
  return self.fetch(url.href, {...options, credentials:"omit", redirect:"error", referrerPolicy:"no-referrer"});
}
"""
NOTICE = """T3 Code 0.1.15 · Agent Weave Android offline presentation viewer
The Android adaptation disables CDN fallback, selects Noto Sans SC for
CJK fallback, and reduces the picture cache and maximum canvas dimensions.
Bundled fonts and WebAssembly files are unmodified. See the accompanying
third-party-licenses.json for original notices, licenses and attribution.

"""


def replace_once(source, before, after):
    if source.count(before) != 1:
        raise ValueError("Unexpected PowerPoint bundle near " + before)
    return source.replace(before, after)


def compact_worker(source):
    if source.count("https://cdn.jsdelivr.net/npm/") != 2 or "Ma({baseUrl:!1})" not in source:
        raise ValueError("Changed font CDN configuration")
    source = source.replace("https://cdn.jsdelivr.net/npm/", "https://appassets.androidplatform.net/disabled/")
    source = source.replace("from cdn.jsdelivr.net:", "from bundled assets:")
    if source.count("fetch(") != 4:
        raise ValueError("Changed PowerPoint asset loading")
    source = source.replace("fetch(", "tpAssetFetch(")
    # Resolve a real SC face *before* fontpack verifies the selected asset.
    # Do not substitute bytes under another font's fingerprint.
    source = replace_once(source, "function oo(e){return $a(e)}",
                          'function oo(e){return $a(e.script?.startsWith("cjk-")?Wr("cjk-sc",false,false):e)}')
    source = replace_once(source, "if(e<=0x8000000)return e;let a=O1(n)",
                          "if(e<=0x1800000)return e;let a=O1(n)")
    source = replace_once(source, "const po=2560,", "const po=1920,")
    return replace_once(source, "Math.sqrt(8294400/(r.width*r.height)),16384/",
                        "Math.sqrt(3145728/(r.width*r.height)),3072/")


def render_assets(archive):
    files = {}
    queue = [WORKER]
    while queue:
        name = queue.pop()
        if name in files:
            continue
        data = archive.read(CLIENT + "assets/" + name)
        if name.endswith(".js"):
            source = data.decode("utf-8")
            if name == WORKER:
                source = compact_worker(source)
            if "CJK_FONT_ASSET_URLS" in source and name != WORKER:
                # Keep all 70 Latin assets. Other CJK font packs would add 20 MiB.
                faces = re.findall(r'"NotoSansSC-Regular\.otf\.zst":\(\)=>new URL\([^)]+\)', source)
                if len(faces) != 1:
                    raise ValueError("Missing Noto Sans SC")
                source = "export const CJK_FONT_ASSET_URLS={" + faces[0] + "};"
            source = re.sub(r'(?m)^//# sourceMappingURL=.*$', '', source)
            queue.extend(MODULE.findall(source))
            queue.extend(ASSET.findall(source))
            files[name] = source.encode()
        else:
            files[name] = data
    allowed = sorted("/assets/" + name for name in files if name.endswith((".zst", ".wasm")))
    if len(files) != 84 or len(allowed) != 77 or not any("NotoSansSC-" in name for name in allowed):
        raise ValueError("Incomplete PowerPoint asset graph")
    files[WORKER] = GUARD.replace("__ALLOW__", json.dumps(allowed)).encode() + files[WORKER]
    return files


def stage_assets(app):
    """Only write into this build's private Android assets/t3slides/assets directory."""
    sys.path.insert(0, str(ROOT))
    try:
        from common.bundle import Archive, digest
        from linux.build import ARCHIVES
    finally:
        sys.path.pop(0)

    upstream = Path.home()/".local/opt/agent-weave/upstream-0.1.15"
    if os.environ.get("AW_ANDROID_UPSTREAM"):
        upstream = Path(os.environ["AW_ANDROID_UPSTREAM"]).expanduser()
    elif not upstream.is_dir():
        upstream = Path.home()/".agent-weave-desktop/upstream-0.1.15"
    path = upstream/"resources/app.asar"
    if digest(path) != ARCHIVES["app.asar"]:
        raise ValueError("Expected the original verified T3 Code 0.1.15 app.asar")
    archive = Archive(path)
    files = render_assets(archive)

    license_file = app.parent.parent/"LICENSE"
    if digest(license_file) != "935d8f2af0c703f9c39517ee57cc4930b19d02d533be930b63f0e82f93614b43":
        raise ValueError("Expected the original T3 Code MIT license")
    files["NOTICE.txt"] = NOTICE.encode() + license_file.read_bytes()
    third = json.loads(archive.read(CLIENT + "third-party-licenses.json"))
    third["entries"] = [entry for entry in third["entries"] if "web" in entry["bundles"]]
    required = {"opencode Office viewers", "@betteroffice/pptx", "@betteroffice/fonts",
                "@betteroffice/fonts-cjk", "@betteroffice/fonts-latin"}
    if required.difference(entry["name"] for entry in third["entries"] if entry.get("noticeText")):
        raise ValueError("Missing PowerPoint dependency licenses")
    files["third-party-licenses.json"] = json.dumps(third, ensure_ascii=False).encode()

    dest = app/"android/app/src/main/assets/t3slides/assets"
    if app.resolve() not in dest.resolve().parents:
        raise ValueError("Assets outside Android build directory")
    dest.mkdir(parents=True, exist_ok=True)
    for name, content in files.items():
        p = dest/name
        if p.is_symlink() or (p.exists() and p.read_bytes() != content):
            raise ValueError("Unexpected edits to staged slide asset " + name)
    for name, content in files.items():
        p = dest/name
        if not p.exists():
            p.write_bytes(content)
    print("Staged offline PowerPoint resources:", len(files), "files,", sum(map(len, files.values())), "bytes")
