"""Open one validated HTTP(S) link from an isolated portable desktop."""
import ctypes
import os
import sys
from urllib.parse import urlsplit


def restore_environment():
    # Change only this short-lived helper. ShellExecute uses the native
    # environment, not Python's cached os.environ or the Electron parent.
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    security = ctypes.WinDLL("advapi32", use_last_error=True)
    userenv = ctypes.WinDLL("userenv", use_last_error=True)
    token = ctypes.c_void_p()
    block = ctypes.c_void_p()
    token_query, token_duplicate = 0x0008, 0x0002
    if not security.OpenProcessToken(ctypes.c_void_p(-1), token_query | token_duplicate,
                                     ctypes.byref(token)):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        if not userenv.CreateEnvironmentBlock(ctypes.byref(block), token, False):
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            if not kernel.SetEnvironmentStringsW(block):
                raise ctypes.WinError(ctypes.get_last_error())
        finally:
            userenv.DestroyEnvironmentBlock(block)
    finally:
        kernel.CloseHandle(token)


def open_web(url):
    if not url.lower().startswith(("https://", "http://")) or any(ord(c) < 32 for c in url):
        raise ValueError("Invalid web link")
    if not urlsplit(url).hostname:
        raise ValueError("Missing host")
    restore_environment()
    os.startfile(url, "open")


if __name__ == "__main__":
    try:
        open_web(sys.stdin.buffer.read().decode("utf-8"))
    except (OSError, ValueError):
        sys.exit(1)
