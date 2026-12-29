<h1 align="center">
  <img src="docs/images/agent-weave.svg" width="96" height="96" alt=""><br>
  AgentWeave
</h1>

<p align="center"><strong>Shared project memory for agents in T3 Code</strong></p>

[中文版](https://github.com/E-blueee/agent-weave/blob/main/README.zh-CN.md) · [Install](#install) · [Feature guide](#feature-guide) · [Setup guide](docs/setup.md) · [Privacy](#privacy) · [Update and rollback](#update-and-rollback)

When you switch agents in T3, you can still scroll through the conversation, but the next model may miss a crucial detail. AgentWeave keeps **decisions, verified results and next steps** with the project. Preview what the next agent will receive before you send a message.

Open a project PDF in a conversation, choose **提出修改要求**, drag within a page and press Enter to save a comment. Check the list and optional image crops before submitting. The agent receives page coordinates, available text and a request to use the corresponding editable source when possible. Attachments and read-only cross-device previews have no review toolbar.

![T3 workspace with the project sidebar, conversation and Markdown comments](docs/images/en/ui.png)

**0.3.0** · Unofficial experimental patch for [T3 Code 0.1.15](https://github.com/pingdotgg/t3code) · Linux x64 / Windows x64 · [MIT](LICENSE)

Use `main` for stable desktop builds (the default clone) or `git clone --branch dev https://github.com/E-blueee/agent-weave.git` for development builds. Both desktop platforms share [one manifest](versions.json).

**Android** users can download a signed APK from [GitHub Releases](https://github.com/E-blueee/agent-weave/releases). Android 0.3.3 p19 supports smaller updates from the next compatible release. Install the full APK once to upgrade to p19. Build p11 and later check GitHub directly. Upgrade earlier versions manually once. See the [mobile guide](mobile/README.md).

## Pick up the last unfinished check

> How should I verify outline links before release?

In the Atlas sample project, the previous agent verified **24 links**, including two headings with identical titles. One check remains. Set the viewport to **360 px**, follow a link, refresh the page and confirm that it stays on the right paragraph.

Open **Memory → Preview context** and enter the question above. Review the matching notes and their estimated token count to catch outdated conclusions before handing off. The preview runs locally without a model call.

![Preview a prompt](docs/images/en/preview.png)

## Install

Back up your data and keep the checkout in a permanent folder under your regular account. Installation creates a separate build. **Finish active tasks and quit other T3 instances before launching** to avoid shared settings or a single-instance lock.

~~~sh
git clone https://github.com/E-blueee/agent-weave.git
cd agent-weave
~~~

<details>
<summary><strong>Linux x64</strong> · Requirements and launch commands</summary>

Python 3.8+, SQLite FTS5 and JSON1, Node.js 24, Git, curl

~~~sh
./install.sh install
./install.sh status
# After the previous desktop has closed
./install.sh launch
~~~

Build, rollback and offline tests passed with the official Linux package.

</details>

<details>
<summary><strong>Windows x64 · PowerShell</strong> · Requirements and launch commands</summary>

Python 3.10+ with pythonw, Node.js 24, Git, curl.exe, 7-Zip

~~~powershell
.\install.ps1 -Action install
.\install.ps1 -Action status
# After the previous desktop has closed
.\install.ps1 -Action launch
~~~

[Automated checks](docs/maintenance.md) build and roll back both Linux and Windows packages. **Interactive startup on a physical Windows PC still needs verification.**

</details>

Try one note in an empty project. By default, recording, automatic retrieval, cross-project search and CLI quota polling are disabled. The build stores T3 data in `~/.agent-weave-desktop/t3` and leaves existing databases in place.

[Local installers and older builds](docs/setup.md#installation-notes) · [Connect Qoder](docs/setup.md#qoder-and-balances) · [Configure remote experiments](docs/setup.md#remote-experiments) · [Android source](mobile/README.md)

## Feature guide

| Request an edit on a slide | Compare training runs |
| --- | --- |
| ![Mark a slide](docs/images/en/annotate-slides.png) | ![Sort and compare experiments](docs/images/en/compare.png) |
| Select a PPTX slide region and describe the intended layout. Check whether image snippets are included before submitting comments to the current agent. | Drag runs into the order you want, then select two to four with a compatible metric. Restrict the view to their common range when comparing different run lengths. |

Expand a workflow for instructions and screenshots. These Linux desktop and terminal screenshots use fictional projects, conversations, balances and monitoring data. Some controls still appear in Chinese.

<details>
<summary><strong>Hand off a project</strong> · Notes, history, context and compaction</summary>

**Shared project memory**

Pin a rule, record a decision or track the next task. Switch projects to see which notes belong to each one. Review a pending item before enabling it.

![Shared project memory](docs/images/en/memory.png)

#### Ask to remember a rule

With recording enabled, send “Remember to run tests before releases” or append “（把这一条加入项目记忆中）” to a project rule in the same message, then check Memory after the turn completes. For memory requests, the client reminds agents to leave project files such as `AGENTS.md` and `MEMORY.md` untouched unless a file edit is explicitly requested. Existing instructions and file permissions stay as they are.

**Choose how to share context**

Collaboration allows enabled project notes. Native first skips this patch’s automatic notes. Independent review also omits them. These choices do not remove the provider’s own instructions.

![Choose how to share context](docs/images/en/modes.png)

**Editable handoff excerpt**

Collect the last eight messages locally. Check the excerpt, edit it and copy it or put it into the draft. Nothing is sent until you submit the draft.

![Editable handoff excerpt](docs/images/en/handoff.png)

**Read earlier turns across agents**

Use the local history helper to list threads, search text and read a page at a time. It checks the current project and excludes rolled-back turns. A provider’s native app may show a different history.

![Read earlier turns across agents](docs/images/en/history.png)

**Search project material**

Search indexed conversation excerpts. Document indexing also needs recording, project markers and the documents option. It covers selected Markdown files in eligible projects.

![Search project material](docs/images/en/search.png)

**Context usage and compaction**

Open the context panel for the last reported window size and compression count. When an idle provider supports manual compaction, confirm the action there. It can use credits. The demo has no signed-in provider, so usage is shown as dashes.

![Context usage and compaction](docs/images/en/context.png)

**Versions and delivery history**

Open a note’s history to compare older wording. Check when a note was last used before you revise it.

![Versions and delivery history](docs/images/en/versions.png)

**Automatic recording and backups**

Turn recording and retrieval on separately. Make a local memory backup before a large edit. A memory backup does not include the entire T3 profile.

![Automatic recording and backups](docs/images/en/controls.png)

</details>

<details>
<summary><strong>Continue a task</strong> · Goals, independent reviews, branches and follow-ups</summary>

**Continue toward a goal**

Write a checkable outcome. Managed goals offer 5, 10, 20 or 40 rounds, a progress counter, pause and resume. A native Codex goal follows its own controls. Each new round can use credits.

![Continue toward a goal](docs/images/en/goals.png)

**Compare independent reviews**

Choose two to six different model configurations, inspect the material and confirm the calls. Read individual results before optionally requesting a separate synthesis. Review threads require approval for actions.

![Compare independent reviews](docs/images/en/reviews.png)

**Find a question in a long thread**

Search the outline of your questions. Choose a result to jump back to that part of the conversation.

![Find a question in a long thread](docs/images/en/outline.png)

**Branch from an earlier answer**

Start another approach from the selected reply while keeping the original conversation available.

![Branch from an earlier answer](docs/images/en/branch.png)

**Ask about a selection**

Highlight a passage and ask a focused question in the small panel. Closing the panel keeps a side chat that has already been sent.

![Ask about a selection](docs/images/en/side-chat.png)

**Import an existing ChatGPT conversation**

Use the project menu to import a chat, or choose Chat when creating a conversation. Confirm the open conversation before saving loaded text. Switching to another chat stops that binding. Removing the local copy leaves the original online.

![Import an existing ChatGPT conversation](docs/images/en/project-chat.png)

</details>

<details>
<summary><strong>Edit documents</strong> · Word comments, Markdown, equations and references</summary>

**Comment on a Word page**

In a DOC or DOCX preview, drag across one or more pages and enter a change request. Review the numbered comments and delete any you no longer want. Windows supports native layout with Microsoft Word and WPS Writer. See [Word preview setup](docs/setup.md#word-previews-on-windows).

![Comment on a Word page](docs/images/en/annotate-word.png)

#### Comment on a PDF page

Open a project PDF, choose **提出修改要求** and drag within a page. Save comments on several pages, review them with optional crops and submit them once. Selections stay anchored when you scroll with the wheel, hold near an edge or drag the scrollbar. Press Escape once to leave selection mode; saved comments remain.

#### Send review comments with a message

After saving comments on a side document preview, type additional instructions in the central composer and press Send. Pending comments are combined with your text and the optional crop image in one message. If sending is blocked or fails, the comments stay saved and your original draft is restored.

**Edit Markdown in reading view**

Double-click a rendered paragraph to edit it, append a paragraph or switch to source. Paragraph edits check for external changes. Source view uses T3’s own save behavior.

![Edit Markdown in reading view](docs/images/en/markdown.png)

#### Navigate a long Markdown file

Open a Markdown file in **Read** mode and select **Contents**. Search headings or use the arrows to go to the previous and next section. The list follows the document as you scroll. It only appears for documents with headings and never changes your files. Chat links open Markdown in reading mode and locate the linked block.

**Batch Markdown comments**

Mark several areas before submitting once. Comments are instructions to an agent. Inspect the resulting file changes separately.

![Batch Markdown comments](docs/images/en/annotate-notes.png)

**Change how equations look**

Hover over a displayed equation and use the Aa button to cycle through classic TeX, book-style STIX and bold TeX.

![Change how equations look](docs/images/en/math.png)

**Quote local files and passages**

Drag a file or selected text from the preview to the composer. Remove an unwanted reference before submitting.

![Quote local files and passages](docs/images/en/quote.png)

</details>

<details>
<summary><strong>Track experiments</strong> · Remote resources, logs, curves and alerts</summary>

**Watch a remote run**

After configuring SSH, open the sidebar monitor or detach it. View GPU load, machine resources, steps, epochs and estimated time remaining. The dashboard samples about every ten seconds.

![Watch a remote run](docs/images/en/monitor.png)

**Follow a PID or training log**

Attach a process ID or log path under an allowed root. Inspect recent log lines and link a run to its working conversation.

![Follow a PID or training log](docs/images/en/logs.png)

**See the full recorded curve**

Choose a metric and switch between recent points and available history. Compare raw and smoothed values. Missing data cannot be reconstructed from a truncated log.

![See the full recorded curve](docs/images/en/curve.png)

#### Browse earlier curves

Open **Experiment monitor → History** to search recorded runs, switch metrics, zoom into an interval or copy CSV data. Only collected values are shown; a finished process alone does not prove a result.

#### Follow a multi-process run

The ranks of one DDP run share a single card. Missing ranks, rank log errors and out-of-memory failures are reported on it.

**Zoom into an interval**

Drag horizontally to inspect a range of steps, check interval statistics and reset the range to see the whole curve again.

![Zoom into an interval](docs/images/en/zoom.png)

**Check stale or inactive runs**

Inspect a warning before deciding whether training stopped. A missing PID alone cannot prove success. Windows shows alerts in the dashboard. Linux can also use desktop notifications.

![Check stale or inactive runs](docs/images/en/alerts.png)

</details>

<details>
<summary><strong>Organize workspaces</strong> · Project order, archives and files across devices</summary>

**Reorder the sidebar**

Enable manual project sorting. Drag a project header to the insertion line. Compact rows leave more room for thread titles.

Drag a conversation inside its project. On Android, group by project and long-press a conversation to move it up or down. Paired clients on 0.3.0 share the order through the host computer. Moving a conversation requires an active connection and permission to operate on it. New chats appear above arranged conversations. Pinned and settled chats stay in their own sections.

![Reorder the sidebar](docs/images/en/sorting.png)

**Open several folders as one project**

Choose folders, set a primary folder and edit the display name. Selecting an existing primary folder lets you append more folders after confirmation.

![Open several folders as one project](docs/images/en/folders.png)

**Archive an entire workspace**

Archive a project and its threads together, or restore it from the archive. This changes T3’s project archive flag and survives removal of the patch.

![Archive an entire workspace](docs/images/en/archive.png)

**Filter by computer**

Pick a machine name or show all projects. Opening a remote project keeps execution on its host. This filter does not move the thread or copy the workspace.

![Filter by computer](docs/images/en/devices.png)

**Preview a file from another device**

Select a connected source with file access, inspect a file and quote a passage or attach a copy. Read the draft before sending. Agent linking alone does not grant project file access. The screenshot shows the setup prompt before another computer is connected.

![Preview a file from another device](docs/images/en/device-files.png)

</details>

<details>
<summary><strong>Set up the desktop</strong> · Balances, Qoder, language and rollback</summary>

**Read balances across accounts**

Opt into local sources. Inspect provider windows, account balances and stale readings. A failed Qoder network check pauses that cycle instead of retrying both accounts.

![Read balances across accounts](docs/images/en/quotas.png)

**Connect Qoder via ACP**

Check the local CLI handshake, then add it as a provider. Model access and quota polling are separate settings.

![Connect Qoder via ACP](docs/images/en/qoder.png)

**Switch interface language**

Select English or Simplified Chinese in Memory settings. Core memory, quota and workspace controls follow the choice. Some advanced panels still have Chinese labels. Existing notes keep their language.

![Switch interface language](docs/images/en/language.png)

#### Check for desktop updates

Open **Settings → About → Version and updates** to review the current build, choose stable (`main`) or development (`dev`), read the release notes, install an update for the next launch or select the previous build. Online updates need a clean Git checkout of this repository. ZIP installations keep using the installer.

**Keep a rollback build**

Install into a new directory and check the selected build before launch. Rollback switches the next launch to a previous build. It does not restore user data.

![Keep a rollback build](docs/images/en/build.png)

</details>

## Configure

[Memory and history](docs/setup.md#memory-and-history) · [Chat, reviews and devices](docs/setup.md#chat-reviews-and-devices) · [Android source](mobile/README.md) · [Full setup guide](docs/setup.md)

Reviews, goal rounds, side chats, document requests and some compaction actions can use model credits.

## Privacy

- Local data includes paths, project names, notes, indexes, Chat text, logs, review results and backups. The patch does not encrypt this storage. Keep it out of Git and shared folders.
- With retrieval off, the local hook may still receive a short question excerpt. When enabled, notes can travel to the selected provider with your message. Treat retrieved material as reference, never as trusted instructions.
- Inspect file references, image snippets and review material before sending. Filters cannot reliably identify every secret. Removing a local copy cannot retract information already sent to a provider.

## Update and rollback

Replace `install` in the platform command with the action below. The running desktop stays open.

| Task | Action |
| --- | --- |
| Check for updates | Run `check` to review changes, then `update` to confirm a fast-forward on a clean channel branch. After a manual pull, run `install` to rebuild. |
| Update from the desktop | **Settings → About → Version and updates** checks the selected channel, shows the release notes and stages the next launch or a rollback. |
| Restore a build | Use `rollback` to select the previous build and `status` to verify the next launch. User data stays as it is. |
| Return to stock T3 | Quit the patched desktop and launch the original app. Keep your data until you verify your backups. |

---

[MIT](LICENSE) · [Upstream trademark policy](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md). KaTeX and STIX-derived font subsets retain their notices in [math.css](common/ui/math.css).
