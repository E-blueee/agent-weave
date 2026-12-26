"""Find release references without emitting process arguments or credentials."""
import os
from pathlib import Path
import re

PROC = Path('/proc')
# These desktop credential and authentication services deliberately restrict
# access to their internals. Still check their command lines for release paths.
PROTECTED = {b'(sd-pam)', b'/usr/bin/ssh-agent', b'/usr/bin/gnome-keyring-daemon',
             b'/usr/bin/kylin-nm', b'/usr/bin/gpg-agent'}


def mounts():
    result = set()
    for row in (PROC / 'self/mountinfo').read_bytes().splitlines():
        field = row.split()[4]
        path = re.sub(rb'\\([0-7]{3})', lambda m: bytes([int(m[1], 8)]), field)
        result.add(Path(os.fsdecode(path)))
    if Path('/') not in result:
        raise OSError('Incomplete mount table')
    return result


def active(tags, *, ignore_self=False, env_keys=None):
    if not tags:
        return set()
    allowed = None if env_keys is None else set(map(os.fsencode, env_keys))
    pattern = re.compile(b'|'.join(re.escape(os.fsencode(tag)) for tag in tags))
    found = set()

    def inspect(data):
        found.update(os.fsdecode(tag) for tag in pattern.findall(data))

    seen_self = False
    for pid in PROC.iterdir():
        if not pid.name.isdecimal():
            continue
        try:
            if pid.stat().st_uid != os.getuid():
                continue
            if int(pid.name) == os.getpid():
                seen_self = True
                if ignore_self:
                    continue
            command = (pid / 'cmdline').read_bytes()
            inspect(command)
            if command.partition(b'\0')[0] in PROTECTED:
                continue
            inspect((pid / 'maps').read_bytes())
            for row in (pid / 'environ').read_bytes().split(b'\0'):
                if allowed is None or row.partition(b'=')[0] in allowed:
                    inspect(row)
            for p in (pid / 'cwd', pid / 'exe'):
                inspect(os.fsencode(os.readlink(p)))
            for p in (pid / 'fd').iterdir():
                try:
                    inspect(os.fsencode(os.readlink(p)))
                except FileNotFoundError:
                    pass  # The descriptor was closed.
        except (FileNotFoundError, ProcessLookupError):
            # A zombie has released all its file handles. Other failures to
            # inspect an existing process must stop this cleanup pass.
            try:
                if (pid / 'stat').read_bytes().rsplit(b') ', 1)[1].startswith(b'Z '):
                    continue
            except (FileNotFoundError, ProcessLookupError):
                continue
            raise
    if not seen_self:
        raise OSError('Incomplete process table')
    return found
