"""Only the main and dev branches of the fixed public repository are eligible."""
import importlib
import json
import os
import re
import subprocess
from pathlib import Path

from .deploy import ROOT, REPO

CHANNELS = ('main', 'dev')


class CannotUpdate(Exception):
    pass


def need(ok, code):
    if not ok:
        raise CannotUpdate(code)


def read_git(*args):
    remote = args[0] in ('ls-remote', 'fetch')

    def run(*options):
        return subprocess.check_output(
            ['git', '-C', str(ROOT), *options, *args], encoding='utf8', errors='replace',
            env=dict(os.environ, GIT_TERMINAL_PROMPT='0', GCM_INTERACTIVE='Never', GH_PROMPT_DISABLED='1'),
            stdin=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60).strip()

    try:
        return run()
    except FileNotFoundError:
        raise CannotUpdate('git')
    except (subprocess.SubprocessError, OSError):
        raise CannotUpdate('network' if remote else 'checkout')


def current_channel():
    if (ROOT/'.git').exists():
        try:
            branch = read_git('branch', '--show-current')
            if branch in CHANNELS:
                return branch
        except CannotUpdate:
            pass  # ZIP installs and machines without Git must still allow local rollback.
    return None


def clean_channel():
    need((ROOT/'.git').exists(), 'zip')
    need(read_git('remote', 'get-url', 'origin') == REPO, 'origin')
    channel = read_git('branch', '--show-current')
    need(channel in CHANNELS, 'branch')
    need(not read_git('status', '--porcelain', '--untracked-files=all'), 'dirty')
    return channel


def local_tip(branch):
    return read_git('branch', '--list', '--format=%(objectname)', branch)


def remote_tip(branch, local):
    # Fetch the pinned object, never another process's FETCH_HEAD.
    ref = 'refs/heads/' + branch
    row = read_git('ls-remote', '--exit-code', REPO, ref).split()
    need(len(row) == 2 and row[1] == ref and re.fullmatch('[0-9a-f]{40}', row[0]), 'checkout')
    tip = row[0]
    if local != tip:
        read_git('fetch', '--no-tags', REPO, tip)
        if local:
            need(read_git('merge-base', local, tip) == local, 'diverged')
    return tip


def notes(text):
    return re.split(r'(?m)^## ', text, maxsplit=2)[1:2]


def status(app):
    state = app.state()
    tag = state.get('current')
    selected = {}
    if tag and Path(tag).name == tag and tag not in ('.', '..'):
        meta = app.releases/tag/'source.json'
        if meta.is_file():
            selected = json.loads(meta.read_text(encoding='utf8'))
    return dict(platform=app.system.NAME, current=tag, previous=state.get('previous'),
                commit=selected.get('commit'), git=(ROOT/'.git').exists(), channel=current_channel())


def check(app, expected=None, target=None):
    channel = clean_channel()
    target = target or channel
    need(target in CHANNELS, 'branch')
    switching = target != channel
    head = read_git('rev-parse', 'HEAD')
    local = local_tip(target) if switching else head
    tip = remote_tip(target, local)
    review = f'{channel}:{target}:{tip}'
    if expected is not None:
        need(expected == review, 'changed')
    if switching:
        remote_tip(channel, head)  # Don't hide unpublished work on the current branch.
        spec = json.loads(read_git('show', tip+':versions.json'))
        need(spec.get('desktopChannels') == list(CHANNELS), 'unsupported')
    # A different channel or a later release may omit a platform-specific launcher.
    try:
        entry = app.entry.resolve().relative_to(ROOT.resolve()).as_posix()
    except ValueError:
        pass  # Launchers outside the checkout are unaffected by Git updates.
    else:
        need(read_git('ls-tree', '--name-only', tip, '--', entry) == entry, 'unsupported')
    version = read_git('show', tip+':VERSION')
    need(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.-]+)?', version), 'checkout')
    state = status(app)
    previous = state['commit'] or head
    log = ''
    if previous != tip and re.fullmatch('[0-9a-f]{40}', previous):
        try:
            log = read_git('log', '-8', '--format=%s', previous+'..'+tip)[:1300]
        except CannotUpdate:
            pass
    changelog = notes(read_git('show', tip+':CHANGELOG.md'))
    summary = changelog[0].partition('\n')[2].strip() if changelog and changelog[0].splitlines()[0].strip()==version else ''
    need(channel == clean_channel() and head == read_git('rev-parse', 'HEAD'), 'changed')
    state.update(tip=tip, version=version, changes=summary[:1800] or log, review=review,
                 target=target, available=switching or head != tip or state['commit'] != tip)
    if expected is None or not state['available']:
        return state
    if switching:
        need(local_tip(target) == local, 'changed')
        args = (target,) if local else ('-c', target, tip)
        read_git('switch', '--no-overwrite-ignore', *args)
    try:
        need(clean_channel() == target and read_git('rev-parse', 'HEAD') == (local or tip), 'changed')
        if local and local != tip:
            read_git('merge', '--ff-only', '--no-overwrite-ignore', tip)
        need(read_git('rev-parse', 'HEAD') == tip and clean_channel() == target, 'changed')
        # Re-enter through the selected installer's new code.
        subprocess.run(app.command('install'), check=True, stdin=subprocess.DEVNULL,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        # Return to the original channel only if the user has not edited either checkout.
        if (switching and clean_channel() == target and local_tip(channel) == head
                and read_git('rev-parse', 'HEAD') in (local, tip)):
            read_git('switch', '--no-overwrite-ignore', channel)
        raise
    return status(app)


def perform(app, action, expected):
    if action == 'panel-status':
        return status(app)
    if action == 'panel-check':
        return check(app)
    if action in ('panel-check-main', 'panel-check-dev'):
        return check(app, target=action.split('-')[-1])
    # A second desktop window cannot stage or roll back concurrently.
    lock = importlib.import_module(app.system.NAME+'.locking')
    with (app.base/'desktop-update.lock').open('a+b') as handle:
        lock.flock(handle, lock.LOCK_EX)
        if action == 'panel-install':
            # A rolled-back desktop sends just the SHA. It may update its own
            # channel only. check() still verifies the branch and remote tip.
            if expected and re.fullmatch('[0-9a-f]{40}', expected):
                channel = clean_channel()
                expected = f'{channel}:{channel}:{expected}'
            need(expected and re.fullmatch('(main|dev):(main|dev):[0-9a-f]{40}', expected), 'changed')
            return check(app, expected, expected.split(':')[1])
        from .maintenance import guard
        with guard(app):
            need(action == 'panel-rollback' and expected and app.state().get('previous') == expected, 'changed')
            app.rollback(quiet=True)
            return status(app)


def respond(app, action, expected):
    try:
        result = perform(app, action, expected)
    except CannotUpdate as exc:
        result = {'error': str(exc)}
    except Exception:
        result = {'error': 'rollback' if action == 'panel-rollback' else 'failed'}
    print(json.dumps(result))
