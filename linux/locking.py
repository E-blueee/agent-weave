"""Use POSIX locks for project memory and monitor state."""
from fcntl import flock, LOCK_SH, LOCK_EX
