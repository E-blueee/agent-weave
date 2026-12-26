"""Local desktop actions. Only the fixed public repository and main are eligible."""
import importlib
import json
import os
import re
import subprocess
from pathlib import Path

from .deploy import ROOT, REPO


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


def clean_main():
    need((ROOT/'.git').exists(), 'zip')
    remote = read_git('remote', 'get-url', 'origin')
    need(remote == REPO, 'origin')
    need(read_git('branch', '--show-current') == 'main', 'branch')
    need(not read_git('status', '--porcelain'), 'dirty')
    return remote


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
                commit=selected.get('commit'), git=(ROOT/'.git').exists())


def check(app, expected=None):
    remote = clean_main()
    # Fetch a pinned object, independent of another process's FETCH_HEAD.
    tip = read_git('ls-remote', '--exit-code', REPO, 'refs/heads/main').split()[0]
    need(re.fullmatch('[0-9a-f]{40}', tip), 'checkout')
    if expected is not None:
        need(expected == tip, 'changed')
    head = read_git('rev-parse', 'HEAD')
    if head != tip:
        read_git('fetch', '--no-tags', REPO, tip)
        need(read_git('merge-base', head, tip) == head, 'diverged')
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
    state.update(tip=tip, version=version, changes=summary[:1800] or log,
                 available=state['commit'] != tip)
    if expected is None or not state['available']:
        return state
    need(remote == clean_main() and head == read_git('rev-parse', 'HEAD'), 'changed')
    if head != tip:
        read_git('merge', '--ff-only', tip)
    need(read_git('rev-parse', 'HEAD') == tip and not read_git('status','--porcelain'), 'changed')
    # Re-enter through the selected installer's new code.
    subprocess.run(app.command('install'), check=True, stdin=subprocess.DEVNULL,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return status(app)


def perform(app, action, expected):
    if action == 'panel-status':
        return status(app)
    if action == 'panel-check':
        return check(app)
    # A second desktop window cannot stage or roll back concurrently.
    lock = importlib.import_module(app.system.NAME+'.locking')
    with (app.base/'desktop-update.lock').open('a+b') as handle:
        lock.flock(handle, lock.LOCK_EX)
        if action == 'panel-install':
            need(expected and re.fullmatch('[0-9a-f]{40}', expected), 'changed')
            return check(app, expected)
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
