"""Exercise a WAL-backed profile and restore in a disposable directory."""
import contextlib
import datetime
import json
import os
from pathlib import Path
import sqlite3
import sys
import tempfile
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common.deploy import Installation
from common.targets import target
from common import maintenance
from common.snapshots import Snapshots, BLOCK, select

def rejects(operation, exception=ValueError):
    try:
        operation()
    except exception:
        return
    raise AssertionError('Expected refusal')

def day(n):
    return int(datetime.datetime(2026, 8, n, 10).timestamp())

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    app = Installation(target(), root)
    app.check_host()
    data = root / 't3/userdata'
    data.mkdir(parents=True)
    attachments = data / 'attachments'
    attachments.mkdir()
    (attachments/'sample.log').write_bytes(b'uploaded log')
    (attachments/'sample.db').write_bytes(b'ordinary attachment')
    (data/'logs').mkdir()
    (data/'logs/debug.log').write_bytes(b'skip')
    memory = root/'memory'
    (memory/'backups').mkdir(parents=True)
    (memory/'backups/external').write_text('separate')
    (memory/'config.json').write_text('{}')
    (data/'settings.json').write_text('{}')
    if os.name == 'posix':
        (data/'foreign').symlink_to(root/'memory/config.json')
    blob = os.urandom(BLOCK * 3)
    (attachments/'sample').write_bytes(blob)
    db = sqlite3.connect(str(data/'statev2.sqlite'))
    db.execute('pragma journal_mode=wal')
    db.execute('create table messages(body text)')
    db.execute("insert into messages values('committed')")
    db.commit()
    db.execute("insert into messages values('pending')")
    with maintenance.guard(app), patch('common.snapshots.time.time',return_value=day(1)):
        from common.snapshots import atomic
        def fail_index(path, data):
            if path.name == 'catalog.json':
                raise OSError('no space')
            atomic(path, data)
        with patch('common.snapshots.atomic', side_effect=fail_index):
            rejects(lambda: maintenance.run(app, 'backup'), OSError)
        assert not list(Snapshots(app).objects.iterdir())
        first = maintenance.run(app, 'backup-migration')
        assert first['pinned'] and first['new_bytes'] > len(blob)
        repo = Snapshots(app)
        rejects(lambda: repo.accept(first['id']))
        out = root/'check'
        repo.restore(first['id'], out)
        assert (out/'memory/config.json').read_text() == '{}'
        assert not (out/'memory/backups').exists()
        assert not (out/'t3/userdata/logs').exists()
        assert not (out/'t3/userdata/foreign').exists()
        assert (out/'t3/userdata/attachments/sample.log').read_bytes() == b'uploaded log'
        assert (out/'t3/userdata/attachments/sample.db').read_bytes() == b'ordinary attachment'
        with contextlib.closing(sqlite3.connect(str(out/'t3/userdata/statev2.sqlite'))) as rd:
            assert rd.execute('select * from messages').fetchall() == [('committed',)]
        rejects(lambda: repo.restore(first['id'], data))
        db.rollback()
        assert repo.save()['new_bytes'] == 0
        (attachments/'sample').write_bytes(b'x'+blob[1:])
        changed = repo.save()
        assert changed['new_bytes'] < BLOCK + 4096 and len(repo.entries) == 2
        assert maintenance.run(app, 'maintenance')['snapshot'] is None
        assert len(repo.summary()) == 2
    db.close()
    first_block = repo.entries[0]['files']['t3/userdata/attachments/sample']['blocks'][0]
    for n in range(2, 10):
        with patch('common.snapshots.time.time',return_value=day(n)):
            repo.save('daily')
    assert len(repo.entries) == 8 and repo.find(first['id'])['pinned']
    with patch('common.snapshots.time.time',return_value=day(18)):
        rejects(lambda: repo.accept(first['id']))
        assert repo.find(first['id'])['pinned']
    with patch('common.snapshots.time.time',return_value=day(10)):
        assert repo.block(first_block).exists()
        repo.accept(first['id'])
        assert not repo.block(first_block).exists()
    assert all(not e['pinned'] for e in repo.entries)
    prior = repo.index.read_bytes()
    dbpath = data/'statev2.sqlite'
    dbpath.rename(data/'saved')
    rejects(repo.save)
    dbpath.touch()
    rejects(repo.save)
    dbpath.unlink()
    (data/'saved').rename(dbpath)
    assert repo.index.read_bytes() == prior
    with patch('common.snapshots.atomic',side_effect=OSError('no space')):
        (data/'settings.json').write_text('{"new":1}')
        rejects(repo.save,OSError)
    assert repo.index.read_bytes() == prior
    repo.restore()
    block = repo.block(repo.entries[-1]['files']['t3/userdata/attachments/sample']['blocks'][1])
    saved = block.read_bytes()
    block.write_bytes(saved[:6])
    rejects(lambda: repo.restore(destination=root/'bad'))
    assert not (root/'bad').exists()
    rejects(repo.save)
    assert repo.index.read_bytes() == prior
    block.write_bytes(saved)
    repo.index.write_bytes(prior.replace(b'"count":', b'"count":9', 1))
    rejects(lambda: Snapshots(app))
    repo.index.write_bytes(prior)
    if os.name == 'posix':
        (root/'monitor').symlink_to(root/'memory')
        rejects(repo.save)
    rejects(lambda: maintenance.run(app,'accept-migration','unknown'))
    rejects(lambda: maintenance.run(app,'restore-backup'))

print('PASS online WAL snapshot, block reuse, restore, seven days, pinned migration, failure safety')
