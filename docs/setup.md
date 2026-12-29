# Setup guide

[Back to the README](../README.md) · [中文版](setup.zh-CN.md)

[Installation notes](#installation-notes) · [Word on Windows](#word-previews-on-windows) · [Word on Linux](#word-previews-on-linux) · [Memory](#memory-and-history) · [Qoder](#qoder-and-balances) · [Chat and devices](#chat-reviews-and-devices) · [Remote experiments](#remote-experiments) · [Checks](#checks)

## Installation notes

The installer downloads the pinned release and verifies hashes before patching. For a first install from local media use `./install.sh install --artifact /path/to/T3-Code-x86_64.AppImage` or `.\install.ps1 -Action install -Artifact C:\Downloads\T3-Code-0.1.15-x64.exe`. Stop on a hash mismatch. Each retained build needs additional disk space.

The new launcher uses `~/.agent-weave-desktop/t3` for T3 data. Sign in locally and try an empty project first. The previous [Linux in-place installer](../weave.py) is kept for existing users. Follow the [original instructions](https://github.com/E-blueee/agent-weave/blob/66698eed0c0806d617758255ad68bd73dcac5cc4/README.md) for that installation and its removal. The new build does not migrate its database or require its systemd unit.

## Word previews on Windows

Both installed and portable builds support DOC and DOCX. Complete first-run setup for Microsoft Word or WPS Writer and check the Windows defaults for each extension. The installer uses the 64-bit .NET Framework C# compiler. If it is missing, the installer reports that the helper is unavailable.

The toolbar identifies the actual renderer as “Microsoft Word · Native” or “WPS · Native”. The viewer prefers the registered handler for the extension and tries Word first for an unknown association. If the preferred COM registration is missing it tries the other writer. WPS needs independent COM instances and page support.

The writer opens a temporary read-only copy of the saved document and provides page metafiles or images directly. Weave loads visible pages and neighbors on demand, with scrolling, zoom and cross-page review. Choose **Compatibility** for text selection via temporary PDF. This also runs if native rendering fails. If neither works, DOCX falls back to the built-in viewer and DOC shows a diagnostic. Check fonts and pagination locally.

Each session uses a private desktop and a managed writer instance. Switching or closing the preview ends its session and removes temporary files. It leaves existing windows, associations and the system default printer alone. Network printers can stall page rendering. For documents that do not require printer metrics, the private Word instance may use a local virtual device for layout. This does not print or create a PDF in native mode.

Use trusted documents only. The helper disables automation macros, restricts link updates and rejects DOCX files with external resources such as templates. A private desktop isolates windows. Office still runs with your user privileges. The input limit is 50 MiB and native view supports up to 500 pages. Reopen the document in the same conversation to resume review. Native and compatibility views read the source again before submission. Changed or unreadable content keeps the notes pending.

From the checkout, run this optional test against a trusted Windows build and synthetic fixtures. It uses a simulated IPC sender and the real local helper to check reopening, cancellation, compatibility export and cleanup. Keep fixtures, profiles and generated files out of Git.

```powershell
node tests/word_windows_live.cjs "build\resources" "fixture.docx" "fixture.doc"
```

## Word previews on Linux

Linux checks the default handler separately for DOC and DOCX. With WPS Writer as the default and the adapter installed, the viewer shows “WPS · Native”. Local WPS opens a read-only copy in an offline sandbox and draws pages directly without a PDF. Weave handles scrolling, zoom and region selection. Page numbers, positions and optional crops target the original Word document. This view has no WPS editing ribbon or selectable text layer.

The native viewer loads visible pages and their neighbors on demand. Each temporary 144 DPI page image is removed after reading. Closing or switching previews ends the isolated session. Choose “Compatibility” for text selection. This mode also opens automatically if native rendering fails. WPS or LibreOffice Writer streams a temporary PDF to the viewer and exits, releasing the temporary filesystem. Closing or switching previews revokes the preview URL. Reopening or refreshing the document runs layout again.

You can reopen a file in the same window and conversation to submit pending annotations. Submission waits up to 12 seconds for the preview to load. If it times out, your notes stay available for retry. If you switch modes, switch back to the one used to make the selection before sending.

Native and compatibility previews check the appearance of selected pages. All Word previews, including the built-in DOCX viewer, reread the original file without using the browser cache before sending. If the read fails or the contents have changed, your notes stay pending. Retry after restoring access, or refresh an edited document and select again. A successful submission clears only the notes sent.

Drag forward or backward across up to eight consecutive pages in Word or PDF. Each page has its own coordinates and a page label on the optional screenshot. Wait for missing pages to load or split longer sections into several notes.

The sidebar and chat composer check the document and batch before sending and enforce the same screenshot size limit. Changing documents or notes during dictation processing or attachment import cancels the combined send and preserves the draft. Messages sent without notes cannot pick up notes from a later preview. Only accepted notes are cleared. Opening a seventeenth annotated file no longer evicts earlier notes. Pending annotations live in window memory only, so submit them before closing the window or restarting.

The preview refreshes after the task finishes, retaining any new notes. After a disconnect, Weave waits for confirmation that the task finished. If positions are stale, select a new region from the annotation list. Switching away and back restores the warnings and the note being repositioned. The editor keeps the original comment and replaces its position only when saved. Press Esc to cancel and keep the original note. You can also submit just the verified items from the list and resolve the rest later.

- Both engines need bubblewrap with `--size` and user namespaces. The input limit is 50 MiB. Native mode supports up to 500 pages and allows 45 seconds to open and 15 seconds per page. Compatibility conversion times out after 60 seconds.
- For WPS, install Linux WPS Writer in its standard location, xdg-utils, Xvfb, xauth, dbus-run-session, fontconfig and system Python 3 with pip. Complete WPS first-run setup, set Writer as the default for both formats and run [linux/setup-word-preview.sh](../linux/setup-word-preview.sh) as the desktop user. This installs pywpsrpc 2.3.3 in user storage if a matching wheel exists. It leaves file associations and existing WPS sessions alone.
- When the WPS adapter is missing or the default is unknown, Writer from LibreOffice can provide a labeled fallback. Failed conversion falls back to the built-in DOCX viewer or a DOC error.

WPS selects fonts and missing-glyph substitutes itself. The sandbox reads system and standard user fonts and Fontconfig rules, plus a limited set of East Asian text, paper, print and official-document font preferences. It leaves personal templates, accounts, plug-ins and macros out and disables external link updates. LibreOffice uses its own fallback rules. Match WPS versions and fonts across devices. Unsaved edits, external content and custom templates may affect layout.

For an optional compatibility preview regression check, export a fresh PDF of the same trusted, saved document in local WPS. Run `node tests/word_fidelity.cjs source.docx wps-export.pdf` from the repository root. DOC also works. The test uses Poppler command-line tools to compare fonts, text positions, page counts and per-page pixels at 96, 144 and 192 DPI. Normal previews need no companion PDF. Keep personal documents and reference exports out of the repository.

## Memory and history

Start with one rule under **Memory**. Recording, automatic injection, cross-project retrieval and CLI polling are off by default. Choose what to enable in settings. The desktop starts the local worker over standard input and output. It does not require a listening port.

Merge optional keys into `~/.agent-weave-desktop/memory/options.json` and restart when idle. On eligible Linux projects, `"markers": true` allows writing a hidden project ID. With recording and markers on, `"documents": true` permits indexing selected Markdown files. Windows uses path mapping.

From a recognized project root, invoke the helpers in the selected build’s `resources/weave/services` directory by absolute path. Use Python 3 with `-B -X utf8`. Run `history.py list`, then `history.py read ID --start 1 --limit 8` or `history.py search ID "keyword"`. Use `project_chat.py list` for explicitly saved web conversations. These read commands do not call a model.

## Qoder and balances

Install [Qoder CLI](https://qoder.com.cn/cli) on the computer running the provider. Sign in there. From this checkout run the following commands, using `python` if needed on Windows.

~~~sh
qoderclicn login
python3 tools/qoder_acp.py --check
~~~

Open **Settings → Providers → Add provider → Show more → Use local command**. Use the printed absolute `commandPath`. Enter each `commandArgs` item separately, in order. The default is `--acp`. For another executable pass `--cli`. A separate profile uses `--config-dir` with an existing directory. The [helper](../tools/qoder_acp.py) only tests initialization. It does not verify model access, create a chat or edit T3 settings. Keep its output private.

Enable only the sources you use. Example settings for two separately authenticated Qoder profiles follow.

~~~json
{"codex":true,"qoder":true,"qoderProfiles":["A","B"]}
~~~

Place the local profiles under `~/.agent-weave-desktop/qoder/A` and `B` or set `T3_QODER_PROFILES` to their parent. Install `pexpect` for Linux or `pywinpty` for Windows in the launcher’s Python environment. Linux also supports a single default CLI account. Optional `"claude": true` checks login status only. For a trusted compatible budget API, use `"budgets":[{"label":"Budget A","base":"https://example.org","keyEnv":"TP_QUOTA_A"}]`. Replace the placeholder endpoint. Keep the actual key in a dedicated local environment variable, outside the repository. Other processes launched from the same environment may inherit it.

## Chat, reviews and devices

- Project Chat uses a separate sandboxed web session. You may need to sign in again. Authentication, page layout and lazy loading can limit access to earlier turns. Only text loaded in a confirmed conversation can be saved.
- Independent review requires `websocket-client` and a working local T3 CLI in the T3 home’s `bin` directory. Review, synthesis, side chats, goal rounds, document requests and some compaction operations can consume credits.
- Set up [T3 remote access](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md) separately. Keep the project host online. Review permissions on both ends. The patch does not synchronize databases or share credentials.

## Remote experiments

Create `~/.agent-weave-desktop/monitor/remote.json` only if needed. Set a trusted OpenSSH alias and directories you are authorized to inspect. The examples are placeholders.

~~~json
{"host":"training-alias","roots":["/srv/example/runs/"]}
~~~

Verify the host key and noninteractive SSH access separately. The remote Linux host needs Python 3. While the worker runs, it sends a read-only Python probe over SSH, reads resource and process information and retrieves selected log fragments. Samples are cached locally. Separate the previous cache before switching hosts. Linux users can opt into desktop alerts with `T3_LIVE_ALERTS=yes` and `notify-send`.

## Checks

~~~sh
python3 -B tools/test_gallery.py
python3 -B tools/test_qoder_acp.py
python3 -B -X utf8 test_portable.py
python3 -B -X utf8 test_parity.py
python3 -B -X utf8 test_build.py /path/to/extracted-official-app
~~~

The last test needs an original extracted app folder. The parity test optionally accepts an extracted Linux folder to compare both adapters against one fixture. Offline checks do not establish live pairing, real balances or web sign-in.

Capture screenshots in an isolated demo profile with fictional data. Review all visible text and file metadata before publishing. Run `python3 -B tools/test_gallery.py` to check links, language pairs and PNG chunks.
