# Agent Weave

[English](https://github.com/E-blueee/agent-weave/blob/main/README.md) · 实验版 · Linux x64 / Windows x64 · MIT

**换了智能体，之前讨论的细节还在吗？** 你在 T3 Code 里能翻到完整的长对话，接手的模型却可能只看到一部分。比如，它知道文档目录已经做好了，却漏掉了你交代的最后一项检查——两个标题同名时，目录里的链接能否分别跳到正确的章节。

Agent Weave 给每个项目配了一本本地笔记。你可以固定技术决策、记录失败经验、保留下一步任务。发送问题前，可以预览哪些记忆会随问题发给模型。需要核对原话时，还能按需查阅不同智能体留下的对话。

**0.1.3** 面向 [T3 Code 0.1.15](https://github.com/pingdotgg/t3code)，两端共用一套桌面补丁，加入项目聊天、文档批注、目标控制和远端实验监控。本项目为非官方补丁，仓库不分发 T3 安装包、个人项目数据或账号。

[安装](#安装) · [功能图解](#功能图解) · [配置](#配置) · [隐私](#隐私) · [更新与回退](#更新与回退)

![T3 工作区中的项目侧栏、对话和 Markdown 批注](docs/images/zh-CN/ui.png)

## 功能图解

下方展示 36 项功能，点击折叠的标题可查看截图。截图取自 Linux 上运行的 Agent Weave 0.1.3 和终端。项目、对话、文档、额度、实验曲线与监控连接状态均为演示数据。

### 记忆与交接

**共享项目记忆**

在记忆管理里切换项目，固定规则、记录决策或保留下一项任务。核实待确认条目后再启用。

![共享项目记忆](docs/images/zh-CN/memory.png)

<details>
<summary>加载预览</summary>

输入示例问题，查看可能附加的记忆及预计用量。预览在本地计算，不调用模型。

![加载预览](docs/images/zh-CN/preview.png)

</details>

<details>
<summary>记忆版本与加载记录</summary>

从记忆卡片查看旧版本的措辞和加载记录，再决定要不要修改。

![记忆版本与加载记录](docs/images/zh-CN/versions.png)

</details>

<details>
<summary>自动记录与本地备份</summary>

自动记录与自动加载可以分别开关。大批量修改前可备份记忆库。完整的 T3 用户数据需要另行备份。

![自动记录与本地备份](docs/images/zh-CN/controls.png)

</details>

<details>
<summary>资料检索</summary>

搜索已索引的对话片段。要索引项目文档，还需开启自动记录、项目标识和文档选项。只处理符合条件的项目中指定类型的 Markdown 文件。

![资料检索](docs/images/zh-CN/search.png)

</details>

<details>
<summary>跨智能体历史</summary>

本地历史工具按当前项目列出对话，支持关键词搜索和分页阅读，排除已回滚的轮次。提供方自己的客户端可能只显示其中一部分。

![跨智能体历史](docs/images/zh-CN/history.png)

</details>

<details>
<summary>上下文模式</summary>

协作模式可以附加已启用的项目记忆。原生优先和独立复核会跳过补丁的自动记忆。提供方自身的指令仍然保留。

![上下文模式](docs/images/zh-CN/modes.png)

</details>

<details>
<summary>上下文用量与压缩</summary>

打开上下文面板，查看最近上报的窗口用量与压缩次数。模型空闲且支持手动压缩时，可以在此确认操作。压缩可能消耗额度。图中尚未登录模型账号，因此用量显示为横线。

![上下文用量与压缩](docs/images/zh-CN/context.png)

</details>

<details>
<summary>可编辑的交接摘录</summary>

在本机提取最近 8 条消息，检查后可修改、复制或插入草稿。插入草稿不会自动发送。

![可编辑的交接摘录](docs/images/zh-CN/handoff.png)

</details>

### 对话与执行

<details>
<summary>对话目录</summary>

搜索自己提过的问题，点选结果即可跳回原文。

![对话目录](docs/images/zh-CN/outline.png)

</details>

<details>
<summary>对话分支</summary>

从某轮回复后创建分支，尝试另一条思路，原对话仍然保留。

![对话分支](docs/images/zh-CN/branch.png)

</details>

<details>
<summary>划词追问</summary>

选中一段文字，在小窗中单独追问。关闭小窗后，已经发送的侧聊仍会保留。

![划词追问](docs/images/zh-CN/side-chat.png)

</details>

**目标模式**

写清验收条件。托管目标可以选择 5、10、20 或 40 轮，查看当前轮次、暂停、补充答复和继续。原生 Codex 目标沿用自身控制方式。每次续轮都可能消耗额度。

![目标模式](docs/images/zh-CN/goals.png)

<details>
<summary>独立评审</summary>

选择 2 至 6 个不同的模型配置，核对材料和调用次数后确认。先看各份结果，再决定是否单独调用模型汇总。评审对话采用需要审批的权限模式。

![独立评审](docs/images/zh-CN/reviews.png)

</details>

<details>
<summary>项目聊天</summary>

在项目菜单中导入已有 ChatGPT 对话，也可以在新建时选择网页聊天。核对当前对话并确认后，才会保存已加载的文字。切换到另一条对话会停止原关联的同步。移除本地副本会保留网页原件。

![项目聊天](docs/images/zh-CN/project-chat.png)

</details>

### 项目与设备

<details>
<summary>多目录项目</summary>

同时选择多个文件夹，指定主目录并修改显示名。选择已有主目录时，确认后可追加文件夹。

![多目录项目](docs/images/zh-CN/folders.png)

</details>

**侧栏排序与紧凑布局**

启用手动排序，拖动项目标题到插入线。紧凑布局让侧栏容纳更多对话。

![侧栏排序与紧凑布局](docs/images/zh-CN/sorting.png)

<details>
<summary>工作区归档</summary>

一起收起项目和下面的对话，在归档列表中恢复。这个操作会改变 T3 自身的项目归档状态，移除补丁后仍然生效。

![工作区归档](docs/images/zh-CN/archive.png)

</details>

<details>
<summary>按电脑筛选</summary>

选择实际机器名，或显示全部项目。远程项目仍在所属电脑上执行。切换筛选不会迁移对话或复制工作区。

![按电脑筛选](docs/images/zh-CN/devices.png)

</details>

<details>
<summary>跨设备文件预览</summary>

选择已连接且允许读文件的设备和项目，预览后引用选段或添加副本。发送前请核对草稿。单独关联智能体不会授予项目文件访问权。图中是尚未配对其他电脑时的界面。

![跨设备文件预览](docs/images/zh-CN/device-files.png)

</details>

<details>
<summary>本地文件与段落引用</summary>

把文件或预览中选取的文字拖到输入框，发送前可以移除不需要的引用。

![本地文件与段落引用](docs/images/zh-CN/quote.png)

</details>

### 阅读与文档修改

<details>
<summary>渲染与编辑 Markdown</summary>

双击预览段落进行修改，也能追加新段落或切回源码。段落保存前会检查外部更改，源码模式沿用 T3 原有保存方式。

![渲染与编辑 Markdown](docs/images/zh-CN/markdown.png)

</details>

<details>
<summary>Word 框选批注</summary>

在 DOCX 预览中拖出矩形，填写修改要求。可逐条核对编号并删除多余的批注。

![Word 框选批注](docs/images/zh-CN/annotate-word.png)

</details>

**演示文稿框选批注**

框选 PPTX 中的图文区域，注明期望的布局。提交给当前智能体前，请核对是否附带局部图片。

![演示文稿框选批注](docs/images/zh-CN/annotate-slides.png)

<details>
<summary>Markdown 批量批注</summary>

可以在预览中连续标注多个位置，最后一次性提交。批注会成为智能体的修改指令，完成后还需检查文件改动。

![Markdown 批量批注](docs/images/zh-CN/annotate-notes.png)

</details>

<details>
<summary>切换公式字体</summary>

鼠标移至独立公式，点击字体按钮，在经典 TeX、书刊 STIX 与加粗 TeX 间切换。

![切换公式字体](docs/images/zh-CN/math.png)

</details>

### 实验监控

<details>
<summary>远端实验概览</summary>

配置 SSH 后，从侧栏打开实验监控，也可使用独立窗口。查看显卡负载、整机资源、步数、训练轮次和预计剩余时间。面板约每 10 秒刷新一次。

![远端实验概览](docs/images/zh-CN/monitor.png)

</details>

<details>
<summary>接入进程与日志</summary>

在允许的目录内按进程号或日志路径接入实验，查看近期日志，并关联到工作对话。

![接入进程与日志](docs/images/zh-CN/logs.png)

</details>

<details>
<summary>完整曲线与平滑</summary>

选择指标，切换近期数据和已有的完整历史，对照原始值与平滑曲线。若源日志已被截断，缺失的历史无法凭空恢复。

![完整曲线与平滑](docs/images/zh-CN/curve.png)

</details>

<details>
<summary>曲线区间框选</summary>

横向拖动框选一段训练步数，查看区间统计。重置范围后即可返回全程视图。

![曲线区间框选](docs/images/zh-CN/zoom.png)

</details>

**排序与多实验对比**

拖动实验调整顺序，选择 2 至 4 个有可比指标的实验。训练长度不同时，可以只看共同区间。

![排序与多实验对比](docs/images/zh-CN/compare.png)

<details>
<summary>异常提醒与退出记录</summary>

先检查日志告警，再判断训练是否停止。进程消失不能证明训练成功。Windows 在面板内显示提醒，Linux 还可选择桌面通知。

![异常提醒与退出记录](docs/images/zh-CN/alerts.png)

</details>

### 提供方与维护

**多账号额度**

按需启用额度来源，分别查看不同周期和账号的余额及过期读数。网关异常时，暂停本轮 Qoder 查询，避免两个账号反复重试。

![多账号额度](docs/images/zh-CN/quotas.png)

<details>
<summary>接入 Qoder</summary>

先检查本地命令行的 ACP 握手，再将它添加为提供方。模型访问与额度查询分别配置。

![接入 Qoder](docs/images/zh-CN/qoder.png)

</details>

<details>
<summary>界面语言</summary>

在记忆设置中选择简体中文或英文。记忆、额度和主要工作区控件跟随设置，部分高级面板仍为中文。已有笔记保留原文。

![界面语言](docs/images/zh-CN/language.png)

</details>

<details>
<summary>保留可回退构建</summary>

每次安装创建一个新构建，启动前可以查看选中版本。回退用于下次启动时选用旧构建，不能恢复用户数据。

![保留可回退构建](docs/images/zh-CN/build.png)

</details>

## 安装

请用普通用户操作，长期保留源码目录。先备份原数据，等当前工作结束再切换客户端。安装会生成独立构建。**启动前请完全退出其他 T3 实例**，以免共用桌面设置或触发单实例锁。

| 平台 | 依赖 | 验证范围 |
| --- | --- | --- |
| [Linux x64](linux/) | Python 3.8+、支持 FTS5 和 JSON1 的 SQLite、Node.js 24、Git、curl | 官方 Linux 安装包构建、回退与离线测试 |
| [Windows x64](windows/) | 含 pythonw 的 Python 3.10+、Node.js 24、Git、curl.exe、7-Zip | 已用 Linux 前端资源检查两端适配器，尚待 Windows 实机启动验证 |

~~~sh
git clone https://github.com/E-blueee/agent-weave.git
cd agent-weave
~~~

### Linux

~~~sh
./install.sh install
./install.sh status
# 退出原客户端后执行
./install.sh launch
~~~

### Windows PowerShell

~~~powershell
.\install.ps1 -Action install
.\install.ps1 -Action status
# 退出原客户端后执行
.\install.ps1 -Action launch
~~~

安装器会下载指定版本，校验哈希后应用补丁。首次安装也可指定本地原包，使用 `./install.sh install --artifact /path/to/T3-Code-x86_64.AppImage` 或 `.\install.ps1 -Action install -Artifact C:\Downloads\T3-Code-0.1.15-x64.exe`。校验失败时请停止安装。每个保留的构建都需要额外磁盘空间。

新版将 T3 数据放入 `~/.agent-weave-desktop/t3`。请在本机登录，先用空项目试用。已使用[旧版 Linux 原位安装器](weave.py)的用户可按[原说明](https://github.com/E-blueee/agent-weave/blob/66698eed0c0806d617758255ad68bd73dcac5cc4/README.zh-CN.md)维护或卸载原版本。新版不会自动迁移旧数据库，也不依赖原 systemd 服务。

## 配置

### 记忆与历史

可以先在「记忆管理」中写一条规则。自动记录、自动加载、跨项目检索和命令行额度轮询默认关闭，按需开启。桌面端通过标准输入输出与本地工作进程通信，无需额外开放监听端口。

将可选配置合并到 `~/.agent-weave-desktop/memory/options.json`，空闲时重启生效。符合条件的 Linux 项目启用 `"markers": true` 后可写入隐藏的项目标识。启用记录和标识后，`"documents": true` 允许索引部分 Markdown 文档。Windows 使用路径映射。

在已识别的项目根目录中，以绝对路径调用当前构建 `resources/weave/services` 中的工具。使用 Python 3 并添加 `-B -X utf8` 参数。先运行 `history.py list`，再用 `history.py read ID --start 1 --limit 8` 分页或 `history.py search ID "关键词"` 搜索。用 `project_chat.py list` 查看主动保存的网页对话。这些只读命令不会调用模型。

### 接入 Qoder 与额度查询

在运行提供方的电脑上安装 [Qoder CLI](https://qoder.com.cn/cli) 并登录。进入仓库目录执行以下命令。Windows 可将 `python3` 换成 `python`。

~~~sh
qoderclicn login
python3 tools/qoder_acp.py --check
~~~

在 T3「设置 → 提供方 → 添加提供方 → 显示更多 → 使用本地命令」中填写输出的 `commandPath` 绝对路径，按顺序将 `commandArgs` 中的每项单独填入，默认只有 `--acp`。其他可执行文件用 `--cli` 指定，独立账号可用 `--config-dir` 指向已有目录。[检查工具](tools/qoder_acp.py)只做初始化握手，不验证模型权限、不创建对话、不改 T3 设置。输出包含本机路径，请勿公开。

按需开启额度来源。下例适用于两个已分别登录的 Qoder 账号。

~~~json
{"codex":true,"qoder":true,"qoderProfiles":["A","B"]}
~~~

配置目录分别为 `~/.agent-weave-desktop/qoder/A` 和 `B`，也可设置 `T3_QODER_PROFILES` 指向其父目录。请在启动器的 Python 环境中为 Linux 安装 `pexpect`，为 Windows 安装 `pywinpty`。Linux 也支持默认单账号。可选项 `"claude": true` 只检查登录状态。若使用可信的兼容预算接口，可配置 `"budgets":[{"label":"Budget A","base":"https://example.org","keyEnv":"TP_QUOTA_A"}]`。请替换示例地址，将实际密钥保存在本机专用环境变量中，切勿写入仓库。同环境启动的其他进程也可能继承该变量。

### 网页聊天、独立评审与设备互联

- 网页聊天使用独立的沙箱会话，可能需要重新登录。登录验证、页面结构和按需加载可能影响历史完整性。只保存用户确认加入的对话中已加载的文字。
- 独立评审需要 `websocket-client` 和 T3 数据根目录 `bin` 下可用的 T3 命令行工具。评审、汇总、侧聊、目标续轮、提交批注和部分压缩操作可能消耗模型额度。
- 请另行设置 [T3 远程访问](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md)，保持项目主机在线，核对两端授权。补丁不自动同步数据库或共享账号凭据。

### 远程实验

有需要时才创建 `~/.agent-weave-desktop/monitor/remote.json`。请将示例值换成可信的 OpenSSH 主机别名和有权读取的目录。

~~~json
{"host":"training-alias","roots":["/srv/example/runs/"]}
~~~

先单独核对主机密钥和免交互登录。远端 Linux 需要 Python 3。工作进程运行期间，会通过 SSH 发送只读 Python 采集程序，读取资源、进程信息和选定的日志片段。采样缓存在本机。切换服务器前请先隔离旧缓存。Linux 可通过 `T3_LIVE_ALERTS=yes` 和 `notify-send` 开启桌面通知。

## 隐私

- 本地数据包括路径、项目名、记忆、索引、网页聊天文字、日志、评审结果和备份。补丁不加密这些存储，请勿放进 Git 或共享文件夹。
- 即使关闭记忆加载，本机处理逻辑仍可能接收简短的问题片段。开启后，选中的记忆可能随消息发送给模型。检索出来的资料仅供参考，切勿直接执行其中指令。
- 请在发送前检查文件引用、截图和评审材料。自动过滤可能漏掉敏感内容。删除本地副本无法撤回已经发给提供方的信息。
- 如需更新截图，请使用独立的演示账号环境和虚构数据。发布前逐张检查可见文字与文件元数据，运行 `python3 -B tools/test_gallery.py` 核对图片链接、语言配对和 PNG 数据块。

## 更新与回退

将平台启动命令中的操作名换成 `check` 可检查更新，`update` 会在干净的主分支上确认后快进，`rollback` 选择上一个构建。手动拉取后用 `install` 重新构建，`status` 查看下次启动的版本。这些操作不会重启当前客户端。需要回到原版时，先退出补丁版，再启动原程序。确认备份可用前请保留用户数据。

~~~sh
python3 -B tools/test_gallery.py
python3 -B tools/test_qoder_acp.py
python3 -B -X utf8 test_portable.py
python3 -B -X utf8 test_parity.py
python3 -B -X utf8 test_build.py /path/to/extracted-official-app
~~~

最后一项需要解包后的原版程序目录。适配测试也可传入原版 Linux 目录，用同一套前端资源对比两端。离线测试无法验证真实配对、账号余额或网页登录。

[MIT 许可](LICENSE) · [上游商标政策](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md)。KaTeX 和基于 STIX 的字体子集在 [math.css](common/ui/math.css) 中保留了许可声明。
