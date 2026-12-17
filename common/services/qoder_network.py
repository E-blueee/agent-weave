"""HTTPS health check shared by both quota readers, no credentials or redirects."""
import subprocess
import sys
import time
from host_runtime import PROCESS_FLAGS


def reachable():
    try:
        # TUN accepting a TCP connection says nothing about upstream TLS.
        r = subprocess.run(
            ['curl.exe' if sys.platform == 'win32' else 'curl', '-q', '--silent',
             '--head', '--output', 'NUL' if sys.platform == 'win32' else '/dev/null',
             '--connect-timeout', '2', '--max-time', '3', '--write-out', '%{http_code}',
             'https://gateway.qoder.com.cn/'],
            creationflags=PROCESS_FLAGS, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL, text=True, timeout=4)
        return r.returncode == 0 and (r.stdout.startswith('2') or r.stdout in ('401', '404', '405'))
    except (OSError, subprocess.SubprocessError):
        return False


class NetworkGuard:
    def __init__(self):
        self.paused = False

    def ready(self):
        online = reachable()
        if self.paused and online:
            time.sleep(1)
            online = reachable()
        self.paused = not online
        return online


class SlowCheck:
    def __init__(self):
        self.due = time.monotonic() + 4

    def verify(self):
        if time.monotonic() >= self.due:
            if not reachable():
                raise ConnectionError("Quota gateway unavailable")
            self.due = time.monotonic() + 6
