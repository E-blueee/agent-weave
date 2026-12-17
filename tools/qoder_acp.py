#!/usr/bin/env python3
"""Print one local T3 ACP provider description. Never edit a live T3 profile."""

import argparse
import json
import os
from pathlib import Path
import queue
import threading
import shutil
import subprocess
import sys
import tempfile
import time


def provider(command, profile=None):
    executable = shutil.which(command)
    if not executable:
        raise ValueError("Qoder CLI not found. Use --cli with an executable path.")
    args = ["--acp"]
    if profile:
        folder = Path(profile).expanduser().resolve()
        if not folder.is_dir():
            raise ValueError("Choose an existing, separate CLI profile directory.")
        args = ["--config-dir", str(folder), *args]
    return {
        "driver": "acpRegistry",
        "displayName": "Qoder (alternate)" if profile else "Qoder",
        "enabled": True,
        "config": {
            "source": "local",
            # Keep symlinks so CLI updates can replace the versioned target.
            "commandPath": os.path.abspath(executable),
            "commandArgs": args,
        },
    }


def check(config, timeout=15):
    """Perform only ACP initialization. No session, prompt or permission grant."""
    request = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {"protocolVersion": 1, "clientCapabilities": {}},
    }
    with tempfile.TemporaryDirectory(prefix="weave-acp-") as work:
        proc = subprocess.Popen(
            [config["commandPath"], *config["commandArgs"]],
            cwd=work, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )
        try:
            proc.stdin.write((json.dumps(request) + "\n").encode())
            proc.stdin.flush()
            deadline = time.monotonic() + timeout
            buf = b""
            # Windows select() cannot watch an anonymous subprocess pipe.
            blocks = queue.Queue()
            def read_pipe():
                total = 0
                try:
                    while total <= 1048576:
                        part = os.read(proc.stdout.fileno(), 8192)
                        if not part:
                            break
                        total += len(part)
                        blocks.put(part)
                except (ValueError, OSError):
                    pass
                finally:
                    blocks.put(b"")
            reader = threading.Thread(target=read_pipe, daemon=True)
            reader.start()
            while time.monotonic() < deadline:
                try:
                    block = blocks.get(timeout=max(0, deadline - time.monotonic()))
                except queue.Empty:
                    break
                if not block:
                    break
                buf += block
                if len(buf) > 1048576:
                    break
                while b"\n" in buf:
                    line, buf = buf.split(b"\n", 1)
                    try:
                        reply = json.loads(line)
                    except (ValueError, UnicodeError):
                        continue
                    if not isinstance(reply, dict) or reply.get("id") != 1:
                        continue
                    result = reply.get("result")
                    if (reply.get("jsonrpc") == "2.0" and isinstance(result, dict)
                            and result.get("protocolVersion") == 1
                            and isinstance(result.get("agentCapabilities"), dict)):
                        return
                    raise ValueError("The CLI did not accept ACP version 1.")
            raise ValueError("No ACP initialize response. Check the CLI version and login.")
        finally:
            try:
                proc.stdin.close()
            except BrokenPipeError:
                pass
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
            proc.stdout.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cli", default="qoderclicn", help="CLI executable name or path")
    ap.add_argument("--config-dir", help="Optional separate Qoder profile")
    ap.add_argument("--check", action="store_true", help="Start the CLI to verify ACP v1")
    args = ap.parse_args()
    try:
        entry = provider(os.path.expanduser(args.cli), args.config_dir)
        if args.check:
            check(entry["config"])
            print("ACP v1 handshake OK. Account access and credits were not tested.", file=sys.stderr)
        print(json.dumps(entry, indent=2))
    except (OSError, ValueError) as exc:
        ap.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
