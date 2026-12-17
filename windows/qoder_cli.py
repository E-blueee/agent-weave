"""Read usage with a Windows pseudo-terminal, one explicit account at a time."""
import json
import re
import shutil
import subprocess
import threading
import time

DEFAULT_PROFILES = ("A", "B")
USE_DEFAULT_ACCOUNT = False


def usage(folder, env):
    from winpty import PtyProcess
    from qoder_network import SlowCheck
    exe = shutil.which("qoderclicn.exe")
    if not exe:
        raise FileNotFoundError("Qoder CLI unavailable")
    work=folder/"usage"
    work.mkdir(exist_ok=True)
    args=[str(exe),"--config-dir",str(folder)]
    check=subprocess.run([*args,"status","--output","json"],env=env,cwd=work,
        stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=20,creationflags=subprocess.CREATE_NO_WINDOW)
    if not json.loads(check.stdout).get("logged_in"):
        return None
    # Only open Qoder's built-in usage screen. Never answer login or workspace trust prompts.
    child=PtyProcess.spawn([*args,"--strict-mcp-config","-i","/usage"],cwd=str(work),env=env,dimensions=(50,170))
    text=[]
    raw=""
    def consume():
        try:
            while child.isalive() and len(text)<400:
                block=child.read(4096)
                if not block:break
                text.append(block)
        except (EOFError,OSError):pass
    reader=threading.Thread(target=consume,daemon=True)
    reader.start()
    try:
        guard=SlowCheck()
        end=time.monotonic()+20
        while time.monotonic()<end:
            time.sleep(.4)
            raw=re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]","","".join(text))
            raw=re.sub(r"\s+","",raw)
            if "TotalDuration" in raw or not reader.is_alive():break
            guard.verify()
        else:
            raise TimeoutError("Usage timeout")
        return raw
    finally:
        if child.isalive():child.terminate(force=True)
        reader.join(timeout=2)
