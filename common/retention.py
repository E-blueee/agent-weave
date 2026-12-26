"""Opt-in release retention. Caller holds the installation's maintenance lock."""
import hashlib
from importlib import import_module
import json
import os
from pathlib import Path
import re
import stat
import sys

from .bundle import digest

TAG = re.compile(r'[0-9]+\.[0-9]+\.[0-9]+(?:-(?:dev|beta)\.[0-9]+)?-[a-f0-9]{10}')
PRIVATE = re.compile(r'(?:^|/)(?:user[- ]?data|\.git|\.env(?:\..*)?|credentials|sessions|profiles|'
                     r'cookies|local storage|(?:settings|remote|auth|tokens|.*\.local)\.json|'
                     r'.*\.(?:db|sqlite3?|log|key|pem|jks|jsonl|bak|apk)(?:-[a-z]+)?)(?:/|$)', re.I)
INVALID = (OSError, ValueError, RuntimeError, TypeError, KeyError, IndexError, ImportError, AttributeError)


def _need(condition):
    if not condition:
        raise ValueError('Unrecognised release')


def _local(path):
    info = path.lstat()
    _need(info.st_uid == os.getuid() if os.name == 'posix' else
          not getattr(info, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)
    return info


def _directory(path):
    _need(stat.S_ISDIR(_local(path).st_mode))
    if path.resolve() != path.absolute():
        # Windows TEMP can contain a DOS short name. Allow an alias only
        # after checking every ancestor for junctions and other redirects.
        _need(os.name == 'nt' and '..' not in path.parts)
        for parent in path.absolute().parents:
            _need(stat.S_ISDIR(_local(parent).st_mode))
        _need(path.samefile(path.resolve(strict=True)))


def _adapter(app):
    host = {'linux': 'linux', 'win32': 'windows'}.get(sys.platform)
    _need(host and app.system.NAME == host)
    _directory(app.base)
    _directory(app.releases)
    return import_module(host + '.build_refs')


def _inventory(folder, mounts, hash_files):
    """Fingerprint the whole package and never follow a user-controlled link."""
    _directory(folder)
    device = folder.stat().st_dev
    tree = {}
    hashes = {}
    size = 0

    def visit(path):
        nonlocal size
        _need(path.absolute() not in mounts)
        info = _local(path)
        _need(info.st_dev == device)
        name = path.relative_to(folder).as_posix()
        _need(not PRIVATE.search(name))
        mode = info.st_mode
        tree[name] = (mode, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns)
        if stat.S_ISDIR(mode):
            for child in path.iterdir():
                visit(child)
        elif stat.S_ISLNK(mode):
            # The Linux AppImage contains relative icon and library aliases.
            target = os.readlink(path)
            _need(sys.platform == 'linux' and not os.path.isabs(target)
                  and folder.absolute() in path.resolve(strict=True).parents and path.is_file())
            hashes[name] = target
        else:
            _need(stat.S_ISREG(mode) and info.st_nlink == 1)
            size += info.st_size
            if hash_files:
                hashes[name] = digest(path)

    visit(folder)
    # Renaming a staged directory changes its own ctime. Bind the receipt to
    # its inode and file contents, independently of its temporary pathname.
    data = [device, tree['.'][1], sorted((k, v[0], hashes.get(k)) for k, v in tree.items())]
    signature = hashlib.sha256(json.dumps(data).encode()).hexdigest()
    return signature, tree, size


def _receipt(app, tag):
    return app.base / 'build-receipts' / (tag + '.sha256')


def record(app, folder, tag):
    """Record a freshly staged build only. No retroactive trust of legacy builds."""
    try:
        adapter = _adapter(app)
        _need(TAG.fullmatch(tag) and folder.name == 'desktop'
              and folder.parent.parent == app.releases and not (app.releases / tag).exists())
        mounts = adapter.mounts()
        _need(app.releases.absolute() not in mounts)
        signature, _, _ = _inventory(folder, mounts, True)
        _need((folder / app.system.EXE).is_file() and
              (folder / 'resources/weave/services').is_dir())
        source = json.loads((folder / 'source.json').read_text(encoding='utf8'))
        checks = json.loads((folder / 'checks.json').read_text(encoding='utf8'))
        _need(source['platform'] == app.system.NAME and set(checks) == set(app.system.ARCHIVES))
        receipt = _receipt(app, tag)
        receipt.parent.mkdir(mode=0o700, exist_ok=True)
        _directory(receipt.parent)
        with receipt.open('x', encoding='ascii') as handle:
            handle.write(signature)
        return True
    except INVALID:
        # An unrecorded build is always kept, even when this was a transient
        # error. An optional cleanup feature must never prevent installation.
        return False


def _read_receipt(app, tag):
    path = _receipt(app, tag)
    _directory(path.parent)
    info = _local(path)
    _need(stat.S_ISREG(info.st_mode) and info.st_size == 64 and info.st_nlink == 1)
    return path.read_text(encoding='ascii')


def _keep(app):
    state = app.state()
    keep = {state.get('current'), state.get('previous')}
    _need(len(keep) == 2 and all(isinstance(tag, str) and TAG.fullmatch(tag) for tag in keep))
    for name in ('current', 'previous'):
        link = app.releases.parent / name
        if link.is_symlink():
            keep.add(link.resolve(strict=True).name)
    return keep


def _remove(folder, tree):
    # No recursive deletion of unknown files. Late arrivals block rmdir.
    for name, expected in reversed(list(tree.items())):
        path = folder / name
        info = _local(path)
        _need((info.st_mode, info.st_ino) == expected[:2])
        if stat.S_ISDIR(info.st_mode):
            path.rmdir()
        else:
            _need((info.st_size, info.st_mtime_ns, info.st_ctime_ns) == expected[2:])
            path.unlink()


def prune(app, *, apply=False):
    """Preview by default. Protect the selected and fallback builds before all else."""
    skipped = {}
    report = dict(apply=apply, candidates=[], removed=[], skipped=skipped, bytes=0)
    try:
        adapter = _adapter(app)
        if not app.state().get('previous'):
            skipped['*'] = 'no-rollback-pair'
            return report
        keep = _keep(app)
        tags = []
        for path in sorted(app.releases.iterdir()):
            tag = path.name
            if not TAG.fullmatch(tag):
                continue
            if tag in keep:
                skipped[tag] = 'selected'
            elif not _receipt(app, tag).is_file():
                skipped[tag] = 'unmanaged'
            else:
                tags.append(tag)
        if not tags:
            return report
        for key in ('current', 'previous'):
            app.release(app.state()[key])  # A damaged fallback must stop pruning.
        mounts = adapter.mounts()
        _need(app.releases.absolute() not in mounts)
        active = adapter.active(tags)
        _need(isinstance(active, set))
    except INVALID:
        skipped['*'] = 'verification-unavailable'
        return report
    for tag in tags:
        if tag in active:
            skipped[tag] = 'in-use'
            continue
        folder = app.releases / tag
        try:
            expected = _read_receipt(app, tag)
            signature, tree, size = _inventory(folder, mounts, True)
            _need(signature == expected)
            app.release(tag)
            _need(_keep(app) == keep)
            if apply:
                # Hashing the archives can take seconds. Check processes,
                # mount points and the tree again immediately before removal.
                active_now = adapter.active([tag])
                _need(isinstance(active_now, set))
                if tag in active_now:
                    skipped[tag] = 'in-use'
                    continue
                current = adapter.mounts()
                _need(app.releases.absolute() not in current and
                      _inventory(folder, current, False)[1] == tree)
                _need(_keep(app) == keep and _read_receipt(app, tag) == expected)
                _remove(folder, tree)
                report['removed'].append(tag)
            report['candidates'].append(tag)
            report['bytes'] += size
            if apply:
                _receipt(app, tag).unlink()
        except INVALID:
            skipped[tag] = 'unverified-or-changed'
    return report
