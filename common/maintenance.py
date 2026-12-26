"""Maintenance for one installed profile. Never inspect other users or checkouts."""
import contextlib
import datetime
import errno
import time
import importlib
import subprocess
import sys
from pathlib import Path

from .snapshots import Snapshots, linked, require

ACTIONS = ('backup', 'backup-list', 'backup-migration', 'verify-backup', 'restore-backup',
           'accept-migration', 'cleanup-preview', 'cleanup', 'maintenance')


@contextlib.contextmanager
def guard(app):
    # The update UI already holds desktop-update.lock while it starts the installer.
    # This independent lock also protects standalone installs, rollbacks and timers.
    lock = importlib.import_module(app.system.NAME + '.locking')
    path = app.base / 'profile-maintenance.lock'
    if path.is_symlink() or path.exists():
        require(not linked(path) and path.is_file(), 'Invalid maintenance lock')
    with path.open('a+b') as stream:
        # msvcrt.LK_LOCK gives up after ten attempts even on a healthy long capture.
        deadline = time.monotonic() + 300
        while True:
            try:
                lock.flock(stream, lock.LOCK_EX)
                break
            except OSError as exc:
                if (app.system.NAME != 'windows' or exc.errno not in (errno.EACCES, errno.EAGAIN)
                        or time.monotonic() >= deadline):
                    raise
                time.sleep(0.25)
        yield


def before_install(app, version):
    previous = app.state().get('current')
    if previous:
        app.release(previous)
        old_major = previous.split('.')[0]
        migration = old_major.isdigit() and old_major != version.split('.')[0]
        repo = Snapshots(app)
        if migration and any(e['pinned'] and e['build'] == previous for e in repo.entries):
            migration = False
        info = repo.save('migration' if migration else 'update')
        if info:
            print('Verified profile snapshot', info['id'], 'pinned' if info['pinned'] else '')


def run(app, action, ident=None, destination=None):
    from .retention import prune
    if action in ('cleanup-preview', 'cleanup'):
        return prune(app, apply=action == 'cleanup')
    repo = Snapshots(app)
    if action == 'backup-list':
        return repo.summary()
    if action in ('backup', 'backup-migration'):
        return repo.save('migration' if action == 'backup-migration' else 'manual')
    if action == 'accept-migration':
        repo.accept(ident)
        return repo.summary()
    if action == 'verify-backup':
        return repo.restore(ident)
    if action == 'restore-backup':
        require(destination is not None, 'Specify --destination NEW_FOLDER')
        return repo.restore(ident, Path(destination))
    require(action == 'maintenance', 'Unexpected action')
    today = datetime.date.today()
    fresh = any(not e['pinned'] and datetime.date.fromtimestamp(e['time']) == today
                for e in repo.entries)
    backup = None if fresh else repo.save('daily')
    return {'snapshot': backup, 'cleanup': prune(app, apply=True)}


def on_launch(app):
    # A host timer can run maintenance independently of a GUI session.
    if (app.base / 'maintenance-timer').exists():
        return
    try:
        subprocess.Popen(app.command('maintenance'), stdin=subprocess.DEVNULL,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                         creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    except OSError:
        print('Unable to start background maintenance', file=sys.stderr)
