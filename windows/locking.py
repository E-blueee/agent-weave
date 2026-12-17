"""One-byte file lock, released by closing the descriptor."""
import msvcrt

LOCK_EX = LOCK_SH = 1


def flock(f, mode):
    f.flush()
    f.seek(0)
    msvcrt.locking(f.fileno(), msvcrt.LK_LOCK, 1)
