"""Display names for the pinned desktop. Keep protocol and storage identities stable."""
import json
import re
from pathlib import Path

NAME = 'AgentWeave'
CLIENT = 'apps/server/dist/client/'
ASSETS = CLIENT + 'assets/'
MAIN = 'apps/desktop/dist-electron/main.cjs'
ICONS = Path(__file__).resolve().parent / 'icons'
# Legacy profile directories and native executable names are migration inputs.
PRODUCT = re.compile(r'T3 Code(?! (?:\(Dev\)|\(Alpha\)|\(Beta\)\.exe)|\.(?:exe|app)\b)')
SHORT = re.compile(
    r'(?<![\w$])T3(?= (?:threads?|servers?|Server|home|team|tool|desktop|settings|process|'
    r'system footprint|operations|requests|stops|project file|could|environment[s]?)\b| 主目录| ホーム| 홈|-Home|-hemkatalog(?:en)?\b)', re.ASCII)
CATALOG = re.compile(r'(?:de|en|es|fr|ja|ko|pl|pt-BR|ru|sv|zh)-[\w-]+\.js')
# Only match the serialized strings in locale chunks, never minified identifiers.
VALUE = re.compile(r"""`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'""")
LABEL = re.compile(r'(?<![\w$])T3(?![\w$]|[ -](?:Chat|Connect|Tools)\b|-Mode-Limit)', re.ASCII)


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('Unexpected upstream branding hook ' + old)
    return text.replace(old, new)


def words(text):
    return re.sub(r'\b([Aa]) AgentWeave\b', r'\1n AgentWeave', text)


def display(text):
    return words(SHORT.sub(NAME, PRODUCT.sub(NAME, text)))


def localized(match):
    return LABEL.sub(NAME, match.group().replace('T3 Code', NAME).replace('T3-Code-', NAME + '-'))


def native_labels(text):
    text = display(text).replace('T3-Code-', NAME + '-')
    # The pinned upstream labels every regular build "Beta". Keep its stage
    # metadata independent of the window title, app menu and About panel.
    text = once(text, 'displayName: `${APP_BASE_NAME} (${stageLabel})`',
                'displayName: APP_BASE_NAME')
    text = once(text, 'electronApp.setName(`${environment.branding.baseName} ${environment.branding.stageLabel}`)',
                'electronApp.setName(environment.displayName)')
    for term in ('directorio de', 'home', 'katalog domowy', 'katalogu domowego',
                 'katalogiem domowym', 'каталог', 'каталогом'):
        text = text.replace(term + ' T3', term + ' ' + NAME)
    return text


def wordmarks(text):
    # Both lockups render the old initials as an SVG followed by a separate word.
    for props in ('className:`h-3 w-auto shrink-0 text-foreground`,"aria-hidden":!0',
                  '"aria-label":`T3`,className:`h-[1cap] w-auto shrink-0`'):
        text = once(text, '(0,Z.jsx)(BS,{' + props + '})',
                    '(0,Z.jsx)(`img`,{src:`/apple-touch-icon.png`,alt:``,className:`size-5 shrink-0 self-center`})')
    if text.count('children:`Code`') != 2:
        raise ValueError('Unexpected upstream wordmarks')
    return text.replace('children:`Code`', 'children:`AgentWeave`')


def messages(text, native):
    # For uncompiled messages keep the original translation lookup key, changing
    # only the fallback text. Precompiled messages already carry a stable $_hash.
    if native:
        pattern = r'\bmsg\("([^"\\]*T3[^"\\]*)"\)'
    else:
        pattern = r'\b[\w$]+\(`([^`\\$]*T3[^`\\$]*)`\)'
    return {display(s): s for s in re.findall(pattern, text) if display(s) != s}


def lookup(text, keys, native):
    table = json.dumps(keys, ensure_ascii=True, sort_keys=True)
    helper = ('function awOriginalMessage(s){return typeof s==="string"&&s.includes("AgentWeave")'
              '?(' + table + ')[s]??s:s}\n')
    if native:
        marker = 'function hashMessageTree(tree, { context, maxChars, requiresReview, $_hash }) {'
        return once(text, marker, helper + marker + '\n\ttree = awOriginalMessage(tree);')
    marker = 'function Ur(e,t){let n=t;return n.$_hash==null?Br({source:'
    return once(text, marker + 'e,', helper + marker + 'awOriginalMessage(e),')


def brand_archive(archive, changes, *, desktop, renderer):
    def read(name):
        return changes[name] if name in changes else archive.read(name)

    if desktop:
        native = read(MAIN).decode()
        branded = native_labels(native)
        if 'APP_BASE_NAME = "AgentWeave";' not in branded:
            raise ValueError('Missing desktop brand')
        changes[MAIN] = lookup(branded, messages(native, True), True).encode()
        changes['package.json'] = read('package.json').replace(b'"description": "T3 Code ', b'"description": "AgentWeave ')
    if not renderer:
        return

    for file in ('index.html', 'epub-preview.html', 'manifest.webmanifest'):
        name = CLIENT + file
        text = display(read(name).decode())
        changes[name] = text.encode()
    # Pre-sized variants of the approved app icon keep both manifests accurate.
    for file, size in [('apple-touch-icon.png', 180), ('icon-192x192.png', 192),
                       ('icon-512x512.png', 512), ('favicon-16x16.png', 16),
                       ('favicon-32x32.png', 32), ('assets/t3-black-web-apple-touch-180-CkNIZSlO.png', 180)]:
        changes[CLIENT + file] = (ICONS / f'{size}.png').read_bytes()
    changes[CLIENT + 'favicon.ico'] = (ICONS / 'favicon.ico').read_bytes()

    keys = {}
    for file in archive.entry(ASSETS.rstrip('/'))['files']:
        if not file.endswith('.js'):
            continue
        name = ASSETS + file
        data = read(name)
        if b'T3' not in data:
            continue
        original = data.decode()
        if CATALOG.fullmatch(file):
            text = VALUE.sub(localized, original)
            if file.startswith('en-'):
                text = words(text)
        else:
            text = display(original)
            if file.startswith('SettingsPanels-'):
                text = text.replace(r'T3 \u670d\u52a1', NAME + r' \u670d\u52a1')
                text = text.replace("T3's automatic restart", NAME + "'s automatic restart")
            if file == 'main-BhaM5q58.js':
                text = wordmarks(text)
            text = text.replace('children:`T3`', 'children:`AgentWeave`')
            text = text.replace('`t3code`,`T3`,`blue`', '`t3code`,`AgentWeave`,`blue`')
            text = text.replace('name=T3%20Code&', 'name=AgentWeave&').replace(
                'connectorName=T3%20Code&', 'connectorName=AgentWeave&')
            if text != original:
                keys.update(messages(original, False))
        if text != original:
            changes[name] = text.encode()
    engine = ASSETS + 'diffRendering-DymrpUg7.js'
    changes[engine] = lookup(read(engine).decode(), keys, False).encode()

    # The local server emits HTML before the renderer loads and after sign-in.
    # Keep its API names, provider prompts, tokens and command examples unchanged.
    server = 'apps/server/dist/server-Ie9T7x7j.mjs'
    text = read(server).decode().replace('<strong>T3</strong> Code', '<strong>AgentWeave</strong>')
    for label in ('Starting T3 Code', 'Return to T3 Code', 'Returning to T3 Code', 'T3 Code</title>',
                  'Open T3 Code using the pairing URL', 'title:`T3 Code`', 'title:`T3 Code $'):
        text = text.replace(label, label.replace('T3 Code', NAME))
    changes[server] = text.encode()
