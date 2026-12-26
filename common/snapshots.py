"""Private, content-addressed profile snapshots. Call under the installation lock."""
import contextlib
import datetime
import hashlib
import json
import os
from pathlib import Path, PureWindowsPath
import re
import sqlite3
import stat
import tempfile
import time
import uuid
import zlib

BLOCK = 128 * 1024
DAYS = 7
PRIMARY = "t3/userdata/statev2.sqlite"
DATABASES = {PRIMARY, 'memory/memory.sqlite', 'monitor/curves.sqlite'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def linked(path):
    info = path.lstat()
    return stat.S_ISLNK(info.st_mode) or getattr(info, 'st_file_attributes', 0) & 1024


def directory(path):
    path.mkdir(mode=0o700, exist_ok=True)
    require(not linked(path) and path.is_dir(), "Invalid backup directory")
    if os.name == 'posix':
        info = path.stat()
        require(info.st_uid == os.getuid() and not info.st_mode & 0o077,
                "Backup storage must be private")


def atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        temp = Path(stream.name)
        try:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        except BaseException:
            stream.close()
            temp.unlink(missing_ok=True)
            raise
    try:
        temp.replace(path)
        if os.name == 'posix':
            fd = os.open(path.parent, os.O_RDONLY)
            try:
                os.fsync(fd)
            finally:
                os.close(fd)
    finally:
        temp.unlink(missing_ok=True)


def roots(app):
    # Custom launchers can explicitly supply resolved legacy locations.
    override = getattr(app, 'profile_roots', lambda: {})()
    for name in ('t3', 'memory', 'monitor', 'context', 'chats'):
        root = override.get(name, app.base / name)
        if root.is_symlink() or root.exists():
            require(not linked(root) and root.is_dir(), "Invalid profile root: " + name)
            yield name, root


def paths(app):
    for name in ('kylin.local.json', 'kylin-language', 'options.json', 'quotas.json',
                 'registry.json', 'remote.json', 'check-updates', 'no-check'):
        path = app.base / name
        if path.is_file() and not linked(path):
            yield name, path
    for key, root in roots(app):
        start = root / 'userdata' if key == 't3' else root
        if not start.exists():
            continue
        require(not linked(start) and start.is_dir(), "Unsafe profile path")
        def fail(error):
            raise error
        for folder, dirs, files in os.walk(start, onerror=fail):
            here = Path(folder)
            if here == start:
                allow = {
                    't3': {'attachments', 'secrets', 'themes', 'relay-clients', 'clerk'},
                    'memory': {'global', 'projects', 'tasks', 'archive'},
                    'monitor': set(),
                }.get(key)
                if allow is not None:
                    dirs[:] = [d for d in dirs if d in allow]
            attachment = key == 't3' and 'attachments' in here.relative_to(start).parts[:1]
            dirs[:] = sorted(d for d in dirs if (attachment or d not in ('__pycache__', '.git'))
                             and not linked(here / d))
            for name in sorted(files):
                path = here / name
                if not attachment and name.endswith(('-shm', '-wal', '-journal', '.lock', '.tmp', '.log')):
                    continue
                if here == start:
                    if key == 'monitor' and not name.endswith(('.sqlite', '.json')):
                        continue
                    if key == 'memory' and not name.endswith(('.sqlite', '.json')):
                        continue
                    if key == 't3' and (name.startswith(('server-owner.', 'usage-scan-cache-',
                            'usage-summary-cache-')) or name in ('server-runtime.json', 'shell-environment-cache.json')):
                        continue
                if not linked(path) and path.is_file():
                    yield key + '/' + path.relative_to(root).as_posix(), path


@contextlib.contextmanager
def consistent(path, folder, name):
    # SQLite's online backup API includes committed WAL pages. Never copy a live WAL separately.
    if path.suffix in ('.sqlite', '.sqlite3', '.db') and not name.startswith('t3/userdata/attachments/'):
        with tempfile.TemporaryDirectory(dir=folder) as temp:
            snapshot = Path(temp) / 'copy.sqlite'
            until = time.monotonic() + 90
            def progress(*args):
                if time.monotonic() > until:
                    raise TimeoutError('Profile database busy')
            with contextlib.closing(sqlite3.connect(path.resolve().as_uri() + '?mode=ro',
                                                   uri=True, timeout=2)) as db:
                with contextlib.closing(sqlite3.connect(str(snapshot))) as copy:
                    db.backup(copy, pages=1024, progress=progress, sleep=0.1)
                    require(copy.execute('PRAGMA quick_check').fetchone() == ('ok',),
                            'Database quick_check failed')
                    if name in DATABASES:
                        require(copy.execute("SELECT 1 FROM sqlite_master WHERE type='table' "
                                             "AND name NOT GLOB 'sqlite_*' LIMIT 1").fetchone(),
                                "Empty profile database. Keeping existing snapshots.")
            yield snapshot
    else:
        before = path.stat()
        yield path
        after = path.stat()
        if linked(path) or (before.st_ino, before.st_size, before.st_mtime_ns) != (
                after.st_ino, after.st_size, after.st_mtime_ns):
            raise RuntimeError('Profile file changed during backup. Retry later.')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def safe_name(name):
    parts = name.split('/')
    require(all(p and p not in ('.', '..') and ':' not in p and '\\' not in p
                and p.rstrip(' .') == p and not PureWindowsPath(p).is_reserved()
                for p in parts), "Invalid snapshot path")
    return parts


def keys(entries):
    return {k for entry in entries for row in entry['files'].values() for k in row['blocks']}


def select(entries, now):
    keep = []
    dates = set()
    for entry in reversed(entries):
        day = datetime.date.fromtimestamp(entry['time'])
        if entry['pinned'] or (day not in dates and day > datetime.date.fromtimestamp(now)
                              - datetime.timedelta(days=DAYS)):
            keep.append(entry)
            if not entry['pinned']:
                dates.add(day)
    return keep[::-1]


class Snapshots:
    def __init__(self, app):
        self.app = app
        self.root = app.base / 'snapshots-v1'
        self.objects = self.root / 'blocks'
        self.index = self.root / 'catalog.json'
        for path in (self.root, self.objects):
            directory(path)
        self.entries = []
        if self.index.exists() or self.index.is_symlink():
            require(not linked(self.index) and self.index.is_file(), 'Unsafe backup catalog')
            catalog = json.loads(self.index.read_text(encoding='utf8'))
            require(catalog['format'] == 1 and isinstance(catalog['snapshots'], list),
                    'Unknown backup format')
            self.entries = catalog['snapshots']
            require(sha(self.encode(self.entries)) == catalog['digest'], 'Backup catalog damaged')
        elif any(self.objects.iterdir()):
            raise ValueError("Backup catalog missing. Preserve existing blocks for recovery.")

    @staticmethod
    def encode(value):
        return json.dumps(value, sort_keys=True, separators=(',', ':')).encode('utf8')

    def summary(self):
        return [{k: v for k, v in e.items() if k != 'files'} for e in self.entries]

    def block(self, key):
        require(re.fullmatch('[0-9a-f]{64}', key), 'Invalid backup key')
        return self.objects / key

    def read(self, key):
        path = self.block(key)
        require(not linked(path) and path.is_file() and path.stat().st_size <= BLOCK + 4096,
                "Invalid backup block")
        decoder = zlib.decompressobj()
        data = decoder.decompress(path.read_bytes(), BLOCK + 1)
        require(decoder.eof and not decoder.unused_data and len(data) <= BLOCK and sha(data) == key,
                'Backup block damaged')
        return data

    def commit(self, entries):
        old = keys(self.entries)
        live = keys(entries)
        data = self.encode(dict(format=1, snapshots=entries, digest=sha(self.encode(entries))))
        atomic(self.index, data)
        self.entries = entries
        # Only previously catalogued, now unreferenced objects can be reclaimed.
        for k in old - live:
            path = self.block(k)
            if path.is_file() and not linked(path) and path.stat().st_nlink == 1:
                path.unlink()

    def save(self, reason='manual'):
        now = int(time.time())
        require(reason in ('manual', 'daily', 'update', 'migration'), 'Unknown backup type')
        files = {}
        created = set()
        seen = set()
        raw = stored = 0
        old_catalog = self.index.read_bytes() if self.index.exists() else None
        try:
            for name, source in paths(self.app):
                safe_name(name)
                blocks = []
                digest = hashlib.sha256()
                with consistent(source, self.root, name) as path, path.open('rb') as stream:
                    for piece in iter(lambda: stream.read(BLOCK), b''):
                        raw += len(piece)
                        digest.update(piece)
                        key = sha(piece)
                        blocks.append(key)
                        if key in seen:
                            continue
                        target = self.block(key)
                        if not target.exists():
                            data = zlib.compress(piece, 2)
                            atomic(target, data)
                            created.add(key)
                            stored += len(data)
                        require(self.read(key) == piece, 'New snapshot failed validation')
                        seen.add(key)
                files[name] = dict(sha256=digest.hexdigest(), blocks=blocks)
            if self.app.state().get('current') and any(k.startswith('t3/userdata/') for k in files):
                require(PRIMARY in files and files[PRIMARY]['blocks'], 'Existing chat database missing or empty')
            if not files:
                require(not self.entries, 'Profile unavailable. Keeping existing snapshots.')
                return None
            if self.entries:
                require((DATABASES & self.entries[-1]['files'].keys()) <= files.keys(),
                        'Profile database missing. Keeping existing snapshots.')
            entry = dict(id=uuid.uuid4().hex, time=now, reason=reason, pinned=reason == 'migration',
                         build=self.app.state().get('current'), count=len(files),
                         bytes=raw, new_bytes=stored, files=files)
            retained = select(self.entries + [entry], now)
            self.commit(retained)
        except BaseException:
            # The rename may have succeeded even when the directory fsync failed.
            # Reclaim new objects only if the original catalog is still authoritative.
            if not self.index.is_symlink() and (
                    (old_catalog is None and not self.index.exists()) or
                    (old_catalog is not None and self.index.read_bytes() == old_catalog)):
                for key in created - keys(self.entries):
                    self.block(key).unlink(missing_ok=True)
            raise
        return self.summary()[-1]

    def find(self, ident=None):
        if not ident and self.entries:
            return self.entries[-1]
        for entry in self.entries:
            if entry['id'] == ident:
                return entry
        raise ValueError('Snapshot not found')

    def accept(self, ident):
        target = self.find(ident)
        require(ident and target['pinned'], 'Specify a pinned migration snapshot')
        newer = {e['id'] for e in self.entries[self.entries.index(target)+1:] if not e['pinned']}
        entries = [dict(e, pinned=False) if e is target else e for e in self.entries]
        retained = select(entries, int(time.time()))
        replacement = next((e for e in reversed(retained) if e['id'] in newer), None)
        require(replacement, 'Back up the validated profile before accepting migration')
        self.restore(replacement['id'])
        self.commit(retained)

    def restore(self, ident=None, destination=None):
        entry = self.find(ident)
        if destination:
            require(not destination.exists() and not destination.is_symlink(),
                    'Restore only to a new folder')
            with tempfile.TemporaryDirectory(dir=destination.parent) as folder:
                stage = Path(folder) / 'profile'
                stage.mkdir(mode=0o700)
                self._materialize(entry, stage)
                require(not destination.exists() and not destination.is_symlink(), 'Destination changed')
                stage.rename(destination)
        else:
            self._materialize(entry, None)
        return dict(verified=entry['id'], files=len(entry['files']))

    def _materialize(self, entry, destination):
        for name, row in entry['files'].items():
            parts = safe_name(name)
            if destination:
                file = destination.joinpath(*parts)
                file.parent.mkdir(parents=True, exist_ok=True)
                stream = file.open('xb')
            else:
                stream = None
            digest = hashlib.sha256()
            with contextlib.closing(stream) if stream else contextlib.nullcontext():
                for key in row['blocks']:
                    data = self.read(key)
                    digest.update(data)
                    if stream:
                        stream.write(data)
            require(digest.hexdigest() == row['sha256'], 'File digest mismatch')
