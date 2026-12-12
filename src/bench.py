"""Synthetic, local-only note retrieval performance and relevance check."""

import tempfile, shutil, subprocess, os, sys
from pathlib import Path

if __name__ == "__main__" and "--test" not in sys.argv:
    with tempfile.TemporaryDirectory(prefix="memory-bench-") as d:
        svc = Path(d) / ".agent-weave/service"
        svc.mkdir(parents=True)
        svc.parent.chmod(0o700)
        for f in ["core.py", "engine.py"]:
            shutil.copyfile(Path(__file__).parent / f, svc / f)
        shutil.copyfile(__file__, svc / "bench.py")
        subprocess.run(
            [sys.executable, "bench.py", "--test"],
            cwd=svc,
            env=dict(os.environ, HOME=d),
            check=True,
        )
    sys.exit()
if __name__ != "__main__" or not __debug__:
    raise RuntimeError("Run as a standalone script with assertions enabled")
from engine import *

assert HOME.name.startswith("memory-bench-") and ROOT.parent == HOME
init()
with session(True) as c:
    record(c, "", "规则", "基础规则", "test", "test", pin=1)
    record(c, "", "索引", "讨论多智能体记忆管理方案", "test", "test")
    for i in range(2000):
        record(
            c,
            "",
            "索引",
            "测试进展 · 第%d次文档排版测试，已完成目录和页码核对。示例中标题层级正确，完整日志在测试目录中。"
            % i,
            "test",
            "test",
        )
with session() as c:

    def check(q, expected):
        times = []
        for i in range(12):
            t = time.perf_counter()
            got = matches(c, "A", q)
            times.append(1000 * (time.perf_counter() - t))
            assert len(got) == expected, (len(got), expected)
        print("2002 notes", q, "median ms", round(sorted(times)[6], 2))

    check("继续", 1)
    check("多智能体记忆", 2)
    check("文档排版", 2001)
