"""Optional Windows checks. No deletion without process inspection."""
import os
import re


def mounts():
    # Mounted volumes and junctions are reparse points, rejected by the
    # common tree walk before descending into a directory.
    return set()


def active(tags):
    import psutil
    pattern = re.compile('|'.join(map(re.escape, tags)), re.IGNORECASE)
    found = set()

    def inspect(text):
        found.update(match.lower() for match in pattern.findall(text or ''))

    account = psutil.Process().username().casefold()
    seen_self = False
    for process in psutil.process_iter():
        try:
            if process.username().casefold() != account:
                continue
            seen_self |= process.pid == os.getpid()
            inspect(process.exe())
            inspect(process.cwd())
            for arg in process.cmdline():
                inspect(arg)
            for value in process.environ().values():
                inspect(value)
            for item in process.open_files():
                inspect(item.path)
            for mapping in process.memory_maps():
                inspect(mapping.path)
        except psutil.NoSuchProcess:
            continue
        except psutil.Error as exc:
            raise OSError('Incomplete process scan') from exc
    if not seen_self:
        raise OSError('Incomplete process table')
    return found
