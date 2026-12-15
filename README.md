# Agent Weave

[中文版](https://github.com/E-blueee/agent-weave/blob/main/README.zh-CN.md) · Experimental · Linux x64 · MIT

## What can get lost when you switch agents?

When you switch agents in a long [T3 Code](https://github.com/pingdotgg/t3code) thread, you can still scroll through the conversation. The next agent, however, may receive only part of that history. It might know that the table of contents is ready but miss the next step — testing whether duplicate headings get distinct anchors.

**Agent Weave adds shared project memory to T3.** Save decisions, constraints and unfinished work as local notes. With automatic retrieval enabled, Agent Weave can include relevant notes with the next agent’s prompt. You can preview the selection and correct outdated notes without replaying the entire conversation.

This unofficial patch also adds quota cards and draggable project groups. It supports one specific Linux build of T3 Code and includes no desktop binaries or assets.

**Language** · Choose English or Simplified Chinese in **Memory → Settings → Language**. The local service saves your choice for the patch UI, quota cards and memory prompt templates. Existing notes, project names and the rest of T3 keep their original language.

[Connect Qoder](#connect-qoder) · [Install the patch](#try-it-safely) · [Privacy](#privacy-and-scope)

## Work across projects and devices

- **Workspace archive** hides a project and its threads together. Use its context menu to archive and the sidebar archive to restore. This changes the native project archive flag. Check the confirmation when a group spans environments. Uninstalling the patch does not undo the flag.
- **Device filter** groups projects by their registered environment. Select a device name or return to All.
- **Device files** in the composer previews a file from a directly connected, readable project. Select a passage or add a copy as an attachment. Review your draft before sending. Agent links alone do not provide file access. The picker filters common credential paths but cannot detect secrets inside ordinary files. Text previews are limited to 4 MiB, other previews to 24 MiB, and quotes to 24,000 UTF-16 units.
- **Markdown** opens in reading view. Double-click a paragraph to edit, append a paragraph, or switch to source. Paragraph edits check for external changes before saving. Source mode uses the native autosave flow.

These controls use the patch language. Reopen the panel or reload the client if an existing view retains its previous labels. The offline tests use synthetic projects. Live pairing across two machines still needs verification.

## See the patch in action

These examples use fictional projects and simulated balances. Recording and retrieval have been enabled for the demo.

**Project memory.** In Atlas Docs, a pinned formatting rule and the current task are active. The PDF export decision is still waiting for review.

![Atlas Docs selected in the memory panel, with version numbers, delivery counts and one pending decision](docs/images/en/project-memory.png)

<details>
<summary>Preview the context a new agent would receive</summary>

The question asks what to test next for document export. The local preview selects two notes, including the unfinished test for duplicate headings. The pending PDF decision stays out. Previewing does not call a model.

![Dark mode preview showing the formatting rule and current task, estimated at 180 tokens](docs/images/en/context-preview.png)

</details>

**Project order and quotas.** The blue line shows where Paper Trail will land when you release it. Open a quota card to see the available balances and reset times. Demo API and Atlas illustrate custom JSON sources.

![Sidebar with Paper Trail being dragged above Orbit UI, alongside expanded quota cards for four example sources](docs/images/en/sidebar-quotas.png)

| Feature | How to try it |
| --- | --- |
| Project memory | Open **Memory**, choose a project and add a note. Review revisions, inspect delivery history and preview a prompt. |
| Handoff | Enable **Automatic retrieval and manual lookup**. Relevant notes can follow the project across agents. Unchanged notes are deduplicated within a session. |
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

Reopen the extracted copy. For a first test, use a disposable project and add a harmless rule. Enable retrieval, then use **Preview context** to check a sample question before sending anything. In a terminal at the project root, you can also run `~/.agent-weave/service/recall "keyword"` after enabling retrieval.

To start the service at login, stop the foreground process with Ctrl+C and install the optional **user** unit. The service needs Python and any selected CLIs on its own PATH.

```sh
mkdir -p ~/.config/systemd/user
cp agent-weave.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now agent-weave.service
```

## Connect Qoder

T3 can run [Qoder through ACP](https://docs.qoder.com/cli/acp) as a local coding agent. You can use this setup independently of the patch. The optional `--qoder` install switch only polls balances.

1. Install [Qoder CLI for China](https://qoder.com.cn/cli) on the machine running the T3 provider. Sign in with your own account. Run these commands from the repository root.

   ```sh
   qoderclicn login
   python3 tools/qoder_acp.py --check
   ```

2. In T3 open **Settings → Providers → Add provider → Show more → Use local command**. Choose the same environment in which the CLI is installed.
3. Use the absolute executable path printed as `commandPath`. Add each `commandArgs` entry as one argument, in order. For a default profile the only argument is `--acp`. Leave credentials out of the form. Choose **Next**, name the provider **Qoder** and add the instance.
4. Select Qoder in a test project. A short prompt can verify model access and may use credits. Enable retrieval separately if you want to share project notes.

The [setup helper](tools/qoder_acp.py) prints a configuration example for the form. It never edits T3 settings. With `--check`, it starts the CLI and tests ACP initialization without creating a chat or sending a model prompt. A successful handshake does not verify your subscription. Its output contains local paths. Keep it private.

<details>
<summary>Other executables, separate profiles and troubleshooting</summary>

- For a different ACP-compatible build, pass `--cli` with its command name or absolute path. For example, run `python3 tools/qoder_acp.py --cli qoder --check` if that is your executable. The default was tested with Qoder CN CLI 1.1.109.
- To add a second instance with a build supporting `--config-dir`, sign in separately. Use the three printed argument entries individually. The optional balance adapter still reads the default CN profile.

  ```sh
  profile="$HOME/.qoder-profile-b"
  mkdir -p -m 700 "$profile"
  qoderclicn --config-dir "$profile" login
  python3 tools/qoder_acp.py --config-dir "$profile" --check
  ```

- Omit `--check` to print the fields without starting the CLI. If initialization times out, verify the executable, sign in under the same operating system user and profile, and check that this build supports ACP. If the agent works but balances are missing, check the separate polling option and service PATH.

</details>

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
python3 tools/test_qoder_acp.py
python3 src/test_quota.py
python3 src/verify.py
node tools/test_workspace.cjs
python3 src/bench.py
python3 test_install.py "$APP"
```

The last test needs an **unmodified** supported archive. It exercises a temporary installation, simulated provider routing and rollback without live accounts. Expected negative tests reject an unsupported input and a changed destination. These tests do not launch the graphical desktop or check real account balances.

[MIT license](LICENSE). Upstream attribution is retained for the small integration anchors. T3 Code is referenced for compatibility only. See the [upstream trademark policy](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md).
