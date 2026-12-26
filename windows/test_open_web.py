"""Offline tests for the portable browser launcher. Never start a browser."""
import os
from pathlib import Path
import subprocess
import sys


if __name__ == "__main__":
    script = Path(__file__).with_name("open_web.py")
    # Exercise the native environment replacement in a disposable process,
    # not the test runner or the developer's current shell.
    subprocess.run([sys.executable, "-I", "-B", "-c", """
import ctypes, os, runpy, sys, winreg
from unittest.mock import patch
helper = runpy.run_path(sys.argv[1])
url = "https://example.invalid/wiki/a%20b?one=1&two=2#part"
with patch("os.startfile") as launch:
    for bad in ("file:///tmp", "javascript:0", "http://", "https://a/\\nfoo", "foo"):
        try:
            helper["open_web"](bad)
        except ValueError:
            continue
        raise AssertionError(bad)
    launch.assert_not_called()
    helper["open_web"](url)
    launch.assert_called_once_with(url, "open")
buf = ctypes.create_unicode_buffer(32768)
with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
        r"Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Shell Folders") as key:
    for name, field in (("LOCALAPPDATA", "Local AppData"), ("APPDATA", "AppData")):
        assert ctypes.windll.kernel32.GetEnvironmentVariableW(name, buf, len(buf))
        assert os.path.normcase(buf.value) == os.path.normcase(winreg.QueryValueEx(key, field)[0])
assert not ctypes.windll.kernel32.GetEnvironmentVariableW("TP_TEST_MARKER", buf, len(buf))
""", str(script)], env=dict(os.environ, LOCALAPPDATA="X:/portable", APPDATA="X:/portable",
                            TP_TEST_MARKER="portable"), check=True, timeout=15)
    print("PASS Windows user environment, link integrity and non-web rejection")
