"""Explicit local profiles only. Tokens are read from the environment on demand."""
import json
import math
import os
import re
import subprocess
import shutil
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from host_runtime import PROCESS_FLAGS


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def budget(profile):
    url = profile['base'].rstrip('/')
    parsed = urlsplit(url)
    if (parsed.scheme != 'https' or not parsed.hostname or parsed.username is not None
            or parsed.query or parsed.fragment or not re.fullmatch(r'TP_QUOTA_[A-Z0-9_]+',profile['keyEnv'])):
        raise ValueError('Use an HTTPS budget API and a dedicated TP_QUOTA_ variable')
    def info(endpoint):
        req = Request(url + endpoint, headers={'Authorization':'Bearer '+os.environ[profile['keyEnv']]})
        with build_opener(NoRedirect()).open(req, timeout=8) as response:
            return json.loads(response.read(1024*1024))
    item = info('/key/info')['info']
    if item.get('max_budget') is None:
        account = info('/user/info')
        if not account.get('user_id') or account['user_id'] != item.get('user_id'):
            raise ValueError('User mismatch')
        item = account['user_info']
    cost = float(item['spend'])
    cap = float(item['max_budget'])
    if not math.isfinite(cost) or cost < 0 or not math.isfinite(cap) or cap <= 0:
        raise ValueError('Budget unavailable')
    return [dict(name='预算',left=max(0,cap-cost),cap=cap,unit='USD')]


def claude():
    exe=shutil.which('claude')
    if not exe:
        return '未安装'
    p=subprocess.run([exe,'auth','status'],capture_output=True,timeout=12,creationflags=PROCESS_FLAGS)
    return '已登录 · 无额度数据' if json.loads(p.stdout).get('loggedIn') else '未登录'
