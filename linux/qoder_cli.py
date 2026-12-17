"""The existing Linux profile remains the default unless A/B are configured."""
import re

DEFAULT_PROFILES = ()
USE_DEFAULT_ACCOUNT = True


def usage(folder, env):
    import pexpect, time
    from qoder_network import SlowCheck

    work = folder / "usage"
    work.mkdir(mode=0o700, exist_ok=True)
    child = pexpect.spawn(
        "qoderclicn",
        (["--config-dir", str(folder)] if env else []) + ["--strict-mcp-config", "-i", "/usage"],
        env=env,
        cwd=str(work),
        dimensions=(50, 170),
        encoding="utf-8",
        codec_errors="replace",
        timeout=20,
    )
    try:
        # Never accept a workspace trust prompt or attempt login on behalf of a user.
        check=SlowCheck()
        end=time.monotonic()+20
        while time.monotonic()<end:
            if child.expect(["Total Duration", "TotalDuration", pexpect.EOF, pexpect.TIMEOUT], timeout=.5)!=3:
                break
            check.verify()
        else:
            raise TimeoutError("Usage timeout")
        clean_text = re.sub(r"\x1b\[[0-?]*[ -/]*[@-~]", "", child.before)
        return clean_text
    finally:
        child.close(force=True)
