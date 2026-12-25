"""Kylin/Linux service policy. Only owner-controlled projects can be tagged."""
import os
import subprocess

CLI = "t3"
PROCESS_FLAGS = 0


def project_label(label):
    return label


def may_tag(path):
    return path.stat().st_uid == os.getuid()


def notify_experiment(notice):
    try:
        subprocess.run(["/usr/bin/notify-send", "-a", "Agent Weave 实验监控", "--", "请核查实验", notice], timeout=1)
    except (OSError, subprocess.TimeoutExpired):
        pass
