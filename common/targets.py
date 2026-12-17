"""Only import the requested desktop target, including for cross-builds."""
import sys
from importlib import import_module
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def target(name=None):
    if name is None:
        name = {"linux": "linux", "win32": "windows"}.get(sys.platform)
    if name not in ("linux", "windows"):
        raise ValueError("Supported targets: Linux x86_64 and Windows x64")
    return import_module(name + ".build")
