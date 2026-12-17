# Agent Weave

[中文版](https://github.com/E-blueee/agent-weave/blob/main/README.zh-CN.md) · Experimental · Linux x64 / Windows x64 · MIT

**What gets lost when you switch agents?** You can still scroll through a long T3 Code conversation, but the next model may only see part of it. For example, it may know that the table of contents is ready and miss the last thing you wanted to test — whether identical headings link to the right sections.

Agent Weave gives each project a local notebook. Pin a decision, record a failed approach or keep that unfinished test in view. Preview which notes a prompt would include. When you need the exact wording, look up just the relevant turns across agents.

**0.1.3** adds a shared desktop build for [T3 Code 0.1.15](https://github.com/pingdotgg/t3code), project Chat, document comments, goal controls and a remote experiment monitor. This unofficial patch distributes no T3 binaries, personal projects or provider accounts.

[Install](#install) · [Feature guide](#feature-guide) · [Configure](#configure) · [Privacy](#privacy) · [Update and rollback](#update-and-rollback)

![T3 workspace with the project sidebar, conversation and Markdown comments](docs/images/en/ui.png)

## Feature guide

Explore 36 features in screenshots captured directly from Agent Weave 0.1.3 and the terminal on Linux. Projects, chats, documents, balances, experiment traces and monitor connection states use demo data. Some controls still appear in Chinese.

### Memory and continuity

**Shared project memory**

Pin a rule, record a decision or track the next task. Switch projects to see which notes belong to each one. Review a pending item before enabling it.

![Shared project memory](docs/images/en/memory.png)

<details>
<summary>Preview a prompt</summary>

Enter a sample question to see which notes match and their estimated size. Preview runs locally and does not call a model.

![Preview a prompt](docs/images/en/preview.png)

</details>

<details>
<summary>Versions and delivery history</summary>

Open a note’s history to compare older wording. Check when a note was last used before you revise it.

![Versions and delivery history](docs/images/en/versions.png)

</details>

<details>
<summary>Automatic recording and backups</summary>

Turn recording and retrieval on separately. Make a local memory backup before a large edit. A memory backup does not include the entire T3 profile.

![Automatic recording and backups](docs/images/en/controls.png)

</details>

<details>
<summary>Search project material</summary>

Search indexed conversation excerpts. Document indexing also needs recording, project markers and the documents option. It covers selected Markdown files in eligible projects.

![Search project material](docs/images/en/search.png)

</details>

<details>
<summary>Read earlier turns across agents</summary>

Use the local history helper to list threads, search text and read a page at a time. It checks the current project and excludes rolled-back turns. A provider’s native app may show a different history.

![Read earlier turns across agents](docs/images/en/history.png)

</details>

<details>
<summary>Choose how to share context</summary>

Collaboration allows enabled project notes. Native first skips this patch’s automatic notes. Independent review also omits them. These choices do not remove the provider’s own instructions.

![Choose how to share context](docs/images/en/modes.png)

</details>

<details>
<summary>Context usage and compaction</summary>

Open the context panel for the last reported window size and compression count. When an idle provider supports manual compaction, confirm the action there. It can use credits. The demo has no signed-in provider, so usage is shown as dashes.

![Context usage and compaction](docs/images/en/context.png)

</details>

<details>
<summary>Editable handoff excerpt</summary>

Collect the last eight messages locally. Check the excerpt, edit it and copy it or put it into the draft. Nothing is sent until you submit the draft.

![Editable handoff excerpt](docs/images/en/handoff.png)

</details>

### Conversation tools

<details>
<summary>Find a question in a long thread</summary>

Search the outline of your questions. Choose a result to jump back to that part of the conversation.

![Find a question in a long thread](docs/images/en/outline.png)

</details>

<details>
<summary>Branch from an earlier answer</summary>

Start another approach from the selected reply while keeping the original conversation available.

![Branch from an earlier answer](docs/images/en/branch.png)

</details>

<details>
<summary>Ask about a selection</summary>

Highlight a passage and ask a focused question in the small panel. Closing the panel keeps a side chat that has already been sent.

![Ask about a selection](docs/images/en/side-chat.png)

</details>

**Continue toward a goal**

Write a checkable outcome. Managed goals offer 5, 10, 20 or 40 rounds, a progress counter, pause and resume. A native Codex goal follows its own controls. Each new round can use credits.

![Continue toward a goal](docs/images/en/goals.png)

<details>
<summary>Compare independent reviews</summary>

Choose two to six different model configurations, inspect the material and confirm the calls. Read individual results before optionally requesting a separate synthesis. Review threads require approval for actions.

![Compare independent reviews](docs/images/en/reviews.png)

</details>

<details>
<summary>Import an existing ChatGPT conversation</summary>

Use the project menu to import a chat, or choose Chat when creating a conversation. Confirm the open conversation before saving loaded text. Switching to another chat stops that binding. Removing the local copy leaves the original online.

![Import an existing ChatGPT conversation](docs/images/en/project-chat.png)

</details>

### Projects and devices

<details>
<summary>Open several folders as one project</summary>

Choose folders, set a primary folder and edit the display name. Selecting an existing primary folder lets you append more folders after confirmation.

![Open several folders as one project](docs/images/en/folders.png)

</details>

**Reorder the sidebar**

Enable manual project sorting. Drag a project header to the insertion line. Compact rows leave more room for thread titles.

![Reorder the sidebar](docs/images/en/sorting.png)

<details>
<summary>Archive an entire workspace</summary>

Archive a project and its threads together, or restore it from the archive. This changes T3’s project archive flag and survives removal of the patch.

![Archive an entire workspace](docs/images/en/archive.png)

</details>

<details>
<summary>Filter by computer</summary>

Pick a machine name or show all projects. Opening a remote project keeps execution on its host. This filter does not move the thread or copy the workspace.

![Filter by computer](docs/images/en/devices.png)

</details>

<details>
<summary>Preview a file from another device</summary>

Select a connected source with file access, inspect a file and quote a passage or attach a copy. Read the draft before sending. Agent linking alone does not grant project file access. The screenshot shows the setup prompt before another computer is connected.

![Preview a file from another device](docs/images/en/device-files.png)

</details>

<details>
<summary>Quote local files and passages</summary>

Drag a file or selected text from the preview to the composer. Remove an unwanted reference before submitting.

![Quote local files and passages](docs/images/en/quote.png)

</details>

### Reading and editing

<details>
<summary>Edit Markdown in reading view</summary>

Double-click a rendered paragraph to edit it, append a paragraph or switch to source. Paragraph edits check for external changes. Source view uses T3’s own save behavior.

![Edit Markdown in reading view](docs/images/en/markdown.png)

</details>

<details>
<summary>Comment on a Word page</summary>

In a DOCX preview, drag over a region and enter a change request. Review the numbered comments and delete any you no longer want.

![Comment on a Word page](docs/images/en/annotate-word.png)

</details>

**Mark a slide**

Select a PPTX slide region and describe the intended layout. Check whether image snippets are included before submitting comments to the current agent.

![Mark a slide](docs/images/en/annotate-slides.png)

<details>
<summary>Batch Markdown comments</summary>

Mark several areas before submitting once. Comments are instructions to an agent. Inspect the resulting file changes separately.

![Batch Markdown comments](docs/images/en/annotate-notes.png)

</details>

<details>
<summary>Change how equations look</summary>

Hover over a displayed equation and use the Aa button to cycle through classic TeX, book-style STIX and bold TeX.

![Change how equations look](docs/images/en/math.png)

</details>

### Experiment monitor

<details>
<summary>Watch a remote run</summary>

After configuring SSH, open the sidebar monitor or detach it. View GPU load, machine resources, steps, epochs and estimated time remaining. The dashboard samples about every ten seconds.

![Watch a remote run](docs/images/en/monitor.png)

</details>

<details>
<summary>Follow a PID or training log</summary>

Attach a process ID or log path under an allowed root. Inspect recent log lines and link a run to its working conversation.

![Follow a PID or training log](docs/images/en/logs.png)

</details>

<details>
<summary>See the full recorded curve</summary>

Choose a metric and switch between recent points and available history. Compare raw and smoothed values. Missing data cannot be reconstructed from a truncated log.

![See the full recorded curve](docs/images/en/curve.png)

</details>

<details>
<summary>Zoom into an interval</summary>

Drag horizontally to inspect a range of steps, check interval statistics and reset the range to see the whole curve again.

![Zoom into an interval](docs/images/en/zoom.png)

</details>

**Sort and compare experiments**

Drag runs into the order you want, then select two to four with a compatible metric. Restrict the view to their common range when comparing different run lengths.

![Sort and compare experiments](docs/images/en/compare.png)

<details>
<summary>Check stale or inactive runs</summary>

Inspect a warning before deciding whether training stopped. A missing PID alone cannot prove success. Windows shows alerts in the dashboard. Linux can also use desktop notifications.

![Check stale or inactive runs](docs/images/en/alerts.png)

</details>

### Providers and maintenance

**Read balances across accounts**

Opt into local sources. Inspect provider windows, account balances and stale readings. A failed Qoder network check pauses that cycle instead of retrying both accounts.

![Read balances across accounts](docs/images/en/quotas.png)

<details>
<summary>Connect Qoder via ACP</summary>

Check the local CLI handshake, then add it as a provider. Model access and quota polling are separate settings.

![Connect Qoder via ACP](docs/images/en/qoder.png)

</details>

<details>
<summary>Switch interface language</summary>

Select English or Simplified Chinese in Memory settings. Core memory, quota and workspace controls follow the choice. Some advanced panels still have Chinese labels. Existing notes keep their language.

![Switch interface language](docs/images/en/language.png)

</details>

<details>
<summary>Keep a rollback build</summary>

Install into a new directory and check the selected build before launch. Rollback switches the next launch to a previous build. It does not restore user data.

![Keep a rollback build](docs/images/en/build.png)

</details>

## Install

Use a normal user account. Keep the checkout in a permanent folder. Back up existing data and finish work before switching desktops. Install stages a separate build. **Quit other T3 instances before launch.** Electron may share desktop settings and a single-instance lock.

| Target | Requirements | Validation |
| --- | --- | --- |
| [Linux x64](linux/) | Python 3.8+, SQLite FTS5 and JSON1, Node.js 24, Git, curl | Official Linux archive, build, rollback and offline tests |
| [Windows x64](windows/) | Python 3.10+ with pythonw, Node.js 24, Git, curl.exe, 7-Zip | Shared UI and adapter tests with a Linux fixture. Native Windows launch needs verification. |

~~~sh
git clone https://github.com/E-blueee/agent-weave.git
cd agent-weave
~~~

### Linux

~~~sh
./install.sh install
./install.sh status
# After the previous desktop has closed
./install.sh launch
~~~

### Windows PowerShell

~~~powershell
.\install.ps1 -Action install
.\install.ps1 -Action status
# After the previous desktop has closed
.\install.ps1 -Action launch
~~~

The installer downloads the pinned release and verifies hashes before patching. For a first install from local media use `./install.sh install --artifact /path/to/T3-Code-x86_64.AppImage` or `.\install.ps1 -Action install -Artifact C:\Downloads\T3-Code-0.1.15-x64.exe`. Stop on a hash mismatch. Each retained build needs additional disk space.

The new launcher uses `~/.agent-weave-desktop/t3` for T3 data. Sign in locally and try an empty project first. The previous [Linux in-place installer](weave.py) is kept for existing users. Follow the [original instructions](https://github.com/E-blueee/agent-weave/blob/66698eed0c0806d617758255ad68bd73dcac5cc4/README.md) for that installation and its removal. The new build does not migrate its database or require its systemd unit.

## Configure

### Memory and history

Start with one rule under **Memory**. Recording, automatic injection, cross-project retrieval and CLI polling are off by default. Choose what to enable in settings. The desktop starts the local worker over standard input and output. It does not require a listening port.

Merge optional keys into `~/.agent-weave-desktop/memory/options.json` and restart when idle. On eligible Linux projects, `"markers": true` allows writing a hidden project ID. With recording and markers on, `"documents": true` permits indexing selected Markdown files. Windows uses path mapping.

From a recognized project root, invoke the helpers in the selected build’s `resources/weave/services` directory by absolute path. Use Python 3 with `-B -X utf8`. Run `history.py list`, then `history.py read ID --start 1 --limit 8` or `history.py search ID "keyword"`. Use `project_chat.py list` for explicitly saved web conversations. These read commands do not call a model.

### Qoder and balances

Install [Qoder CLI](https://qoder.com.cn/cli) on the computer running the provider. Sign in there. From this checkout run the following commands, using `python` if needed on Windows.

~~~sh
qoderclicn login
python3 tools/qoder_acp.py --check
~~~

Open **Settings → Providers → Add provider → Show more → Use local command**. Use the printed absolute `commandPath`. Enter each `commandArgs` item separately, in order. The default is `--acp`. For another executable pass `--cli`. A separate profile uses `--config-dir` with an existing directory. The [helper](tools/qoder_acp.py) only tests initialization. It does not verify model access, create a chat or edit T3 settings. Keep its output private.

Enable only the sources you use. Example settings for two separately authenticated Qoder profiles follow.

~~~json
{"codex":true,"qoder":true,"qoderProfiles":["A","B"]}
~~~

Place the local profiles under `~/.agent-weave-desktop/qoder/A` and `B` or set `T3_QODER_PROFILES` to their parent. Install `pexpect` for Linux or `pywinpty` for Windows in the launcher’s Python environment. Linux also supports a single default CLI account. Optional `"claude": true` checks login status only. For a trusted compatible budget API, use `"budgets":[{"label":"Budget A","base":"https://example.org","keyEnv":"TP_QUOTA_A"}]`. Replace the placeholder endpoint. Keep the actual key in a dedicated local environment variable, outside the repository. Other processes launched from the same environment may inherit it.

### Chat, reviews and devices

- Project Chat uses a separate sandboxed web session. You may need to sign in again. Authentication, page layout and lazy loading can limit access to earlier turns. Only text loaded in a confirmed conversation can be saved.
- Independent review requires `websocket-client` and a working local T3 CLI in the T3 home’s `bin` directory. Review, synthesis, side chats, goal rounds, document requests and some compaction operations can consume credits.
- Set up [T3 remote access](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md) separately. Keep the project host online. Review permissions on both ends. The patch does not synchronize databases or share credentials.

### Remote experiments

Create `~/.agent-weave-desktop/monitor/remote.json` only if needed. Set a trusted OpenSSH alias and directories you are authorized to inspect. The examples are placeholders.

~~~json
{"host":"training-alias","roots":["/srv/example/runs/"]}
~~~

Verify the host key and noninteractive SSH access separately. The remote Linux host needs Python 3. While the worker runs, it sends a read-only Python probe over SSH, reads resource and process information and retrieves selected log fragments. Samples are cached locally. Separate the previous cache before switching hosts. Linux users can opt into desktop alerts with `T3_LIVE_ALERTS=yes` and `notify-send`.

## Privacy

- Local data includes paths, project names, notes, indexes, Chat text, logs, review results and backups. The patch does not encrypt this storage. Keep it out of Git and shared folders.
- With retrieval off, the local hook may still receive a short question excerpt. When enabled, notes can travel to the selected provider with your message. Treat retrieved material as reference, never as trusted instructions.
- Inspect file references, image snippets and review material before sending. Filters cannot reliably identify every secret. Removing a local copy cannot retract information already sent to a provider.
- Capture screenshots in an isolated demo profile with fictional data. Review all visible text and file metadata before publishing. Run `python3 -B tools/test_gallery.py` to check links, language pairs and PNG chunks.

## Update and rollback

Use `check` to inspect available changes, `update` for a confirmed fast-forward on a clean main checkout, and `rollback` to select the previous build. Replace the action in the platform command above. Use `install` after a manual pull. Use `status` to verify the selection. These actions do not restart a running desktop. To return to stock T3, quit the patched build and launch your original app. Keep your data until you have verified any backups.

~~~sh
python3 -B tools/test_gallery.py
python3 -B tools/test_qoder_acp.py
python3 -B -X utf8 test_portable.py
python3 -B -X utf8 test_parity.py
python3 -B -X utf8 test_build.py /path/to/extracted-official-app
~~~

The last test needs an original extracted app folder. The parity test optionally accepts an extracted Linux folder to compare both adapters against one fixture. Offline checks do not establish live pairing, real balances or web sign-in.

[MIT](LICENSE) · [Upstream trademark policy](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md). KaTeX and STIX-derived font subsets retain their notices in [math.css](common/ui/math.css).
