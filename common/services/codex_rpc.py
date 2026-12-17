import json, subprocess, sys, os
from host_runtime import PROCESS_FLAGS


class App:
    def __init__(self):
        self.p = subprocess.Popen(
            ["codex", "app-server"],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True, encoding="utf-8",
            creationflags=PROCESS_FLAGS,
        )
        self.n = 0
        self.ask(
            "initialize",
            dict(
                clientInfo=dict(name="agent_weave", version="1"),
                capabilities=dict(experimentalApi=True),
            ),
        )
        self.p.stdin.write('{"method":"initialized","params":{}}\n')
        self.p.stdin.flush()

    def ask(self, method, params):
        self.n += 1
        self.p.stdin.write(
            json.dumps(dict(id=self.n, method=method, params=params)) + "\n"
        )
        self.p.stdin.flush()
        for line in self.p.stdout:
            o = json.loads(line)
            if o.get("id") == self.n:
                if "error" in o:
                    raise RuntimeError("Quota request failed")
                return o["result"]
        raise RuntimeError("closed")

    def close(self):
        self.p.stdin.close()
        try:
            self.p.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.p.terminate()


if __name__ == "__main__":
    a = App()
    try:
        r = a.ask("account/rateLimits/read", {})
        print(json.dumps({k: r["rateLimits"].get(k) for k in ["primary", "secondary"]}))
    finally:
        a.close()
