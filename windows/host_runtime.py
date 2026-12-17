"""Windows service policy. Project markers are never written on this platform."""
import re
import subprocess

CLI = "t3.exe"
PROCESS_FLAGS = subprocess.CREATE_NO_WINDOW


def project_label(label):
    reserved = r"(?i)^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)"
    return "_" + label if re.match(reserved, label) else label


def may_tag(path):
    return False


def notify_experiment(notice):
    # Experiment alerts stay in the dashboard on Windows.
    pass
