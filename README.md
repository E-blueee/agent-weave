# Agent Weave

[简体中文](README.zh-CN.md) · Experimental · Linux x64 · MIT

Keep project decisions available when switching coding agents. Agent Weave adds a memory panel, quota cards and draggable project groups to one specific build of [T3 Code](https://github.com/pingdotgg/t3code). It is an independent, unofficial patch. The desktop application and its assets are not distributed here. The panel and most record-detection rules use Simplified Chinese.

## See the patch in action

These examples use fictional projects and simulated balances. Recording and retrieval have been enabled for the demo.

**Project memory.** In Atlas Docs, a pinned formatting rule and the current task are active. The PDF export decision is still waiting for review.

![Atlas Docs selected in the memory panel, with version numbers, delivery counts and one pending decision](docs/images/project-memory.png)

<details>
<summary>Preview the context a new agent would receive</summary>

The question asks what to test next for Markdown export. The local preview selects two notes, including the unfinished test for duplicate headings. The pending PDF decision stays out. Previewing does not call a model.

![Dark mode preview showing the formatting rule and current task, estimated at 261 tokens](docs/images/context-preview.png)

</details>

**Project order and quotas.** The blue line shows where Paper Trail will land when you release it. Open a quota card to see the available balances and reset times. Demo API and Atlas illustrate custom JSON sources.

![Sidebar with Paper Trail being dragged above Orbit UI, alongside expanded quota cards for four example sources](docs/images/sidebar-quotas.png)

| Feature | How to try it |
| --- | --- |
| Project memory | Open **记忆管理**, choose a project and add a note. Review revisions, inspect delivery history and preview a prompt. |
| Handoff | Enable **自动加载与按需查询**. Relevant notes can follow the project across agents. Unchanged notes are deduplicated within a session. |
| Quotas | Opt into local CLI adapters or supply a small JSON snapshot. A failed query is distinguishable from zero balance. |
| Project order | Choose manual project sorting in T3. Drag the project header with a mouse, then release at the insertion line. |

## Try it safely

Use an **extracted, writable copy** of the upstream Linux x64 0.1.15 desktop app owned by your user. Do not run as root. A running AppImage mount is read-only. Use only trusted upstream files. The only supported `resources/app.asar` has SHA-256

```text
88ccd374d1c2edd27ff44a2f123f86e6095775698c90b9fb4b09e56422b1b8ef
```

The patch depends on exact bundled code. A repack or update can break it even if the displayed version matches. Do not disable the hash check. Tests ran on Python 3.8 with SQLite FTS5 and JSON1, and Node.js 24 on Linux. No npm install is needed.

1. Run the unmodified desktop once to create its v2 database. Quit the desktop completely. Back up the application and your profile.
2. From this source directory, point the variables below at the actual archive and existing T3 database. The check builds and probes a disposable archive without installing.
3. Install and run the local service. Leave it running while using the patched desktop.

```sh
APP="/path/to/extracted/resources/app.asar"
DB="/path/to/userdata/statev2.sqlite"
python3 weave.py check "$APP"
python3 weave.py install "$APP" --db "$DB"
python3 "$HOME/.agent-weave/service/memoryd.py"
```

Reopen the extracted copy. For a first test, add a harmless project rule and preview a related question before enabling injection. In a terminal at the project root, you can also run `~/.agent-weave/service/recall "keyword"` after enabling retrieval.

To start the service at login, stop the foreground process with Ctrl+C and install the optional **user** unit. The service needs Python and any selected CLIs on its own PATH.

```sh
mkdir -p ~/.config/systemd/user
cp agent-weave.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now agent-weave.service
```

## Opt-in features

Append any of these switches to the **install** command.

| Switch | Effect |
| --- | --- |
| `--markers` | Create a hidden `.agent-project-id` UUID in eligible local project folders under your home directory. This helps associate renamed folders. Exclude the marker from version control. A copy may need a new ID. |
| `--documents` | Requires markers and recording. Index excerpts from selected project Markdown files such as README and STATUS. |
| `--codex` | Ask the signed-in Codex CLI for rate limits using its app server. |
| `--qoder` | Run the signed-in Qoder CN CLI usage command in an isolated working directory. Requires Python pexpect. Trust prompts and unexpected formats may prevent updates. |

Quota adapters poll approximately every three minutes and may contact their providers. The panel refreshes a local snapshot. For another provider, write a JSON array to `~/.agent-weave/quotas.json` with private permissions. Replace `0` with the snapshot time in Unix seconds. Never put credentials here.

```json
[{"label":"Example","at":0,"meters":[{"name":"Daily","cap":100,"left":75,"unit":"%"}]}]
```

Supported units are `%` (cap 100), `USD` and `credits`. Each meter may include `reset` in Unix seconds.

## Privacy and scope

- The service opens the T3 database read-only, syncs project names and paths, and keeps its own SQLite database, Markdown exports, logs and backups in `~/.agent-weave`. A local Unix socket connects the service and the desktop. Other processes running as the same OS user can access this data. It is not encrypted by the patch.
- **Recording, injection, cross-project retrieval, file markers, document indexing and CLI polling start off.** The local hook can receive a question excerpt even with injection off. Recording processes subsequent completed turns and incremental message excerpts. It does not migrate provider accounts or import a native chat archive.
- Enabling injection sends selected text with your prompt to the chosen provider. Scope and deduplication reduce repeated context. Estimated budgets are 500 tokens in mapped mode and 1,500 with markers. These are estimates, not billing limits. Treat retrieved text as untrusted. Heuristic filtering can miss secrets.
- Pausing stops future memory delivery. Material already sent, source conversations, indexes and backups may persist. The patch adds no telemetry. Upstream T3 and selected CLIs have their own data policies.

## Restore and test

Quit the app. Stop the foreground process or run `systemctl --user disable --now agent-weave.service` if installed. Then run `python3 weave.py uninstall`. The installer keeps the original archive and verifies the installed hash before restoration. It refuses to overwrite a different update. Local memory, settings, user unit and project markers are retained. Keep the same database and marker mode when reinstalling with retained data.

```sh
python3 src/test_quota.py
python3 src/verify.py
python3 src/bench.py
python3 test_install.py "$APP"
```

The last test needs an **unmodified** supported archive. It exercises a temporary installation, simulated provider routing and rollback without live accounts. Expected negative tests reject an unsupported input and a changed destination. These tests do not launch the graphical desktop or check real account balances.

[MIT license](LICENSE). Upstream attribution is retained for the small integration anchors. T3 Code is referenced for compatibility only. See the [upstream trademark policy](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md).
