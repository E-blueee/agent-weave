<h1 align="center">
  <img src="docs/images/agent-weave.svg" width="96" height="96" alt=""><br>
  AgentWeave
</h1>

<p align="center"><strong>为 T3 Code 加入跨智能体的项目记忆</strong></p>

[English](https://github.com/E-blueee/agent-weave/blob/main/README.md) · [安装](#安装) · [功能图解](#功能图解) · [配置指南](docs/setup.zh-CN.md) · [隐私](#隐私) · [更新与回退](#更新与回退) · [双端开发规则](docs/development.zh-CN.md)

在 T3 里切换智能体后，你还能翻到完整对话，接手的模型却可能漏掉关键细节。AgentWeave 把**关键决定、验证结果和下一步任务**保存在项目里。发送前，你可以先看哪些记录会随问题一起交给它。

在对话中打开项目里的 PDF，点击「提出修改要求」，在页面内拖框，填写意见后按 Enter 保存。提交前可在「批注」中检查各条意见并取消附图。Agent 会收到页码、相对位置、可提取的选区文字，以及优先核对可编辑源文件的要求。对话附件和跨设备只读预览不提供此入口。

![T3 工作区中的项目侧栏、对话和 Markdown 批注](docs/images/zh-CN/ui.png)

**0.3.0** · [T3 Code 0.1.15](https://github.com/pingdotgg/t3code) 非官方实验性补丁 · Linux x64 / Windows x64 · [MIT 许可](LICENSE)

桌面正式版使用 `main`，开发版使用 `dev`。安装时默认获取正式版。要试用开发版，首次克隆时使用 `git clone --branch dev https://github.com/E-blueee/agent-weave.git`。两个平台共用[版本表](versions.json)。

**Android** 用户可从 [GitHub Releases](https://github.com/E-blueee/agent-weave/releases) 下载签名 APK。Android 0.3.3 p19 新增增量更新。首次升级到 p19 仍需下载完整 APK，后续有匹配补丁时优先使用增量包。p11 起可直接在手机端检查更新，旧版请先手动覆盖安装一次。详见[手机端指南](mobile/README.md)。

## 换个智能体，接着做上次的检查

> 发布之前如何验证目录链接？

在示例项目 Atlas 里，上一个智能体已经验证了 **24 个链接**，包括两个同名标题。接下来只需在 **360 px** 宽的屏幕上点击目录，刷新后确认页面仍停在正确的段落。

打开 **记忆管理 → 加载预览**，输入上面的问题。预览会列出相关记录和预计用量，方便你在交接前发现过时的结论。这个过程在本机完成，不调用模型。

![加载预览](docs/images/zh-CN/preview.png)

## 安装

请先备份数据，用普通账号把源码保存在长期使用的目录。安装会创建独立构建。**等当前任务结束，完全退出其他 T3 实例后再启动**，以免触发单实例锁或共用桌面设置。

~~~sh
git clone https://github.com/E-blueee/agent-weave.git
cd agent-weave
~~~

<details>
<summary><strong>Linux x64</strong> · 依赖与启动命令</summary>

Python 3.8+、支持 FTS5 和 JSON1 的 SQLite、Node.js 24、Git、curl

~~~sh
./install.sh install
./install.sh status
# 退出原客户端后执行
./install.sh launch
~~~

已使用官方 Linux 安装包验证构建和回退，并完成离线测试。

</details>

<details>
<summary><strong>Windows x64 · PowerShell</strong> · 依赖与启动命令</summary>

含 pythonw 的 Python 3.10+、Node.js 24、Git、curl.exe、7-Zip

~~~powershell
.\install.ps1 -Action install
.\install.ps1 -Action status
# 退出原客户端后执行
.\install.ps1 -Action launch
~~~

[自动测试](docs/maintenance.zh-CN.md)在 Linux 与 Windows 上分别构建并验证回退。**Windows 实机上的交互式启动仍待验证。**

</details>

首次启动后，先用空项目试写一条记忆。自动记录、自动加载、跨项目检索和命令行额度轮询默认关闭。新构建使用 `~/.agent-weave-desktop/t3`，不会自动迁移原数据库。

[本地安装包与旧版说明](docs/setup.zh-CN.md#安装说明) · [接入 Qoder](docs/setup.zh-CN.md#接入-qoder-与额度查询) · [配置远程实验](docs/setup.zh-CN.md#远程实验) · [Android 源码](mobile/README.md)

## 功能图解

| 在幻灯片上提出修改 | 对比多次训练的结果 |
| --- | --- |
| ![演示文稿框选批注](docs/images/zh-CN/annotate-slides.png) | ![排序与多实验对比](docs/images/zh-CN/compare.png) |
| 框选 PPTX 中的图文区域，注明期望的布局。提交给当前智能体前，请核对是否附带局部图片。 | 拖动实验调整顺序，选择 2 至 4 个有可比指标的实验。训练长度不同时，可以只看共同区间。 |

展开下方场景查看操作步骤和截图。所有画面均截自 Linux 客户端或终端，项目、对话、额度和实验监控数据均为演示样例。

<details>
<summary><strong>交接项目</strong> · 共享记忆、原文检索、上下文与压缩</summary>

**共享项目记忆**

在记忆管理里切换项目，固定规则、记录决策或保留下一项任务。核实待确认条目后再启用。

![共享项目记忆](docs/images/zh-CN/memory.png)

#### 让记忆服务记住规则

开启自动记录后，可发送“每次发布前跑测试。（把这一条加入项目记忆中）”或“记住：每次发布前跑测试”，对话轮次完成后在「记忆管理」核对结果。普通对话提到记忆时，客户端会提醒模型使用 T3 记忆管理，未经明确要求不要新建或改写 `AGENTS.md`、`MEMORY.md` 等文件。此提示不改变文件权限，项目已有指令继续生效。

**上下文模式**

协作模式可以附加已启用的项目记忆。原生优先和独立复核会跳过补丁的自动记忆。提供方自身的指令仍然保留。

![上下文模式](docs/images/zh-CN/modes.png)

**可编辑的交接摘录**

在本机提取最近 8 条消息，检查后可修改、复制或插入草稿。插入草稿不会自动发送。

![可编辑的交接摘录](docs/images/zh-CN/handoff.png)

**跨智能体历史**

本地历史工具按当前项目列出对话，支持关键词搜索和分页阅读，排除已回滚的轮次。提供方自己的客户端可能只显示其中一部分。

![跨智能体历史](docs/images/zh-CN/history.png)

**资料检索**

搜索已索引的对话片段。要索引项目文档，还需开启自动记录、项目标识和文档选项。只处理符合条件的项目中指定类型的 Markdown 文件。

![资料检索](docs/images/zh-CN/search.png)

**上下文用量与压缩**

打开上下文面板，查看最近上报的窗口用量与压缩次数。模型空闲且支持手动压缩时，可以在此确认操作。压缩可能消耗额度。图中尚未登录模型账号，因此用量显示为横线。

![上下文用量与压缩](docs/images/zh-CN/context.png)

**记忆版本与加载记录**

从记忆卡片查看旧版本的措辞和加载记录，再决定要不要修改。

![记忆版本与加载记录](docs/images/zh-CN/versions.png)

**自动记录与本地备份**

自动记录与自动加载可以分别开关。大批量修改前可备份记忆库。完整的 T3 用户数据需要另行备份。

![自动记录与本地备份](docs/images/zh-CN/controls.png)

</details>

<details>
<summary><strong>推进任务</strong> · 目标模式、独立评审、分支与追问</summary>

**目标模式**

写清验收条件。托管目标可以选择 5、10、20 或 40 轮，查看当前轮次、暂停、补充答复和继续。原生 Codex 目标沿用自身控制方式。每次续轮都可能消耗额度。

![目标模式](docs/images/zh-CN/goals.png)

**独立评审**

选择 2 至 6 个不同的模型配置，核对材料和调用次数后确认。先看各份结果，再决定是否单独调用模型汇总。评审对话采用需要审批的权限模式。

![独立评审](docs/images/zh-CN/reviews.png)

**对话目录**

搜索自己提过的问题，点选结果即可跳回原文。

![对话目录](docs/images/zh-CN/outline.png)

**对话分支**

从某轮回复后创建分支，尝试另一条思路，原对话仍然保留。

![对话分支](docs/images/zh-CN/branch.png)

**划词追问**

选中一段文字，在小窗中单独追问。关闭小窗后，已经发送的侧聊仍会保留。

![划词追问](docs/images/zh-CN/side-chat.png)

**项目聊天**

在项目菜单中导入已有 ChatGPT 对话，也可以在新建时选择网页聊天。核对当前对话并确认后，才会保存已加载的文字。切换到另一条对话会停止原关联的同步。移除本地副本会保留网页原件。

![项目聊天](docs/images/zh-CN/project-chat.png)

</details>

<details>
<summary><strong>修改文档</strong> · Word 批注、Markdown 编辑、公式与引用</summary>

**Word 框选批注**

在 DOC 或 DOCX 预览中拖出矩形，填写修改要求。可跨页框选、逐条核对并删除多余的批注。Windows 支持 Microsoft Word 和 WPS 文字原生排版，详见[预览配置](docs/setup.zh-CN.md#windows-的-word-预览)。

![Word 框选批注](docs/images/zh-CN/annotate-word.png)

#### PDF 框选批注

打开项目 PDF，点击「提出修改要求」后在页面内拖框。可在不同页分别框选，核对可选截图后一次提交。滚动滚轮、在上下边缘停留或拖动滚动条时，选区会保持并重新计算。按一次 Esc 退出框选状态，已保存的批注仍保留。

#### 批注随消息发送

保存侧边文档的批注后，可以直接在中间输入框补充文字并点击发送，未提交的批注、文字和可选截图会合并为一条消息。发送被阻止或失败时保留批注并恢复原草稿。

**渲染与编辑 Markdown**

双击预览段落进行修改，也能追加新段落或切回源码。段落保存前会检查外部更改，源码模式沿用 T3 原有保存方式。

![渲染与编辑 Markdown](docs/images/zh-CN/markdown.png)

#### Markdown 目录

在右侧打开 Markdown 文件，切到「阅读」，点击正文上方的「目录」即可按层级查找标题。输入关键词后按回车跳转，右侧箭头可直达上一节和下一节。目录栏跟随阅读位置显示当前章节，没有标题时自动隐藏。从对话点击 Markdown 链接时默认打开阅读模式并定位对应区块。目录不会写入原文件。

**Markdown 批量批注**

可以在预览中连续标注多个位置，最后一次性提交。批注会成为智能体的修改指令，完成后还需检查文件改动。

![Markdown 批量批注](docs/images/zh-CN/annotate-notes.png)

**切换公式字体**

鼠标移至独立公式，点击字体按钮，在经典 TeX、书刊 STIX 与加粗 TeX 间切换。

![切换公式字体](docs/images/zh-CN/math.png)

**本地文件与段落引用**

把文件或预览中选取的文字拖到输入框，发送前可以移除不需要的引用。

![本地文件与段落引用](docs/images/zh-CN/quote.png)

</details>

<details>
<summary><strong>跟踪实验</strong> · 远程资源、日志、曲线与异常提醒</summary>

**远端实验概览**

配置 SSH 后，从侧栏打开实验监控，也可使用独立窗口。查看显卡负载、整机资源、步数、训练轮次和预计剩余时间。面板约每 10 秒刷新一次。

![远端实验概览](docs/images/zh-CN/monitor.png)

**接入进程与日志**

在允许的目录内按进程号或日志路径接入实验，查看近期日志，并关联到工作对话。

![接入进程与日志](docs/images/zh-CN/logs.png)

**完整曲线与平滑**

选择指标，切换近期数据和已有的完整历史，对照原始值与平滑曲线。若源日志已被截断，缺失的历史无法凭空恢复。

![完整曲线与平滑](docs/images/zh-CN/curve.png)

#### 历史曲线

进入「实验监控 → 历史曲线」搜索已记录的训练，切换指标、框选缩放区间或复制 CSV。只显示采集到的数值，进程退出本身不代表训练成功。

#### 多进程训练

同一次 DDP 训练的各个 rank 合并显示为一张卡片，并提示缺失的 rank、rank 日志异常或显存不足。

**曲线区间框选**

横向拖动框选一段训练步数，查看区间统计。重置范围后即可返回全程视图。

![曲线区间框选](docs/images/zh-CN/zoom.png)

**异常提醒与退出记录**

先检查日志告警，再判断训练是否停止。进程消失不能证明训练成功。Windows 在面板内显示提醒，Linux 还可选择桌面通知。

![异常提醒与退出记录](docs/images/zh-CN/alerts.png)

</details>

<details>
<summary><strong>管理工作区</strong> · 项目排序、归档与跨设备文件</summary>

**侧栏排序与紧凑布局**

启用手动排序，拖动项目标题到插入线。紧凑布局让侧栏容纳更多对话。

在项目内拖动对话也能调整顺序。手机端在「按项目查看」中长按对话，选择上移或下移。更新到 0.3.0 的配对设备通过对话所属电脑同步顺序。需要连接该电脑并具备操作权限。新对话排在手动排序的对话之前，置顶和已完成的对话仍在各自的分区。

![侧栏排序与紧凑布局](docs/images/zh-CN/sorting.png)

**多目录项目**

同时选择多个文件夹，指定主目录并修改显示名。选择已有主目录时，确认后可追加文件夹。

![多目录项目](docs/images/zh-CN/folders.png)

**工作区归档**

一起收起项目和下面的对话，在归档列表中恢复。这个操作会改变 T3 自身的项目归档状态，移除补丁后仍然生效。

![工作区归档](docs/images/zh-CN/archive.png)

**按电脑筛选**

选择实际机器名，或显示全部项目。远程项目仍在所属电脑上执行。切换筛选不会迁移对话或复制工作区。

![按电脑筛选](docs/images/zh-CN/devices.png)

**跨设备文件预览**

选择已连接且允许读文件的设备和项目，预览后引用选段或添加副本。发送前请核对草稿。单独关联智能体不会授予项目文件访问权。图中是尚未配对其他电脑时的界面。

![跨设备文件预览](docs/images/zh-CN/device-files.png)

</details>

<details>
<summary><strong>管理客户端</strong> · 账号额度、Qoder、语言与版本回退</summary>

**多账号额度**

按需启用额度来源，分别查看不同周期和账号的余额及过期读数。网关异常时，暂停本轮 Qoder 查询，避免两个账号反复重试。

![多账号额度](docs/images/zh-CN/quotas.png)

**接入 Qoder**

先检查本地命令行的 ACP 握手，再将它添加为提供方。模型访问与额度查询分别配置。

![接入 Qoder](docs/images/zh-CN/qoder.png)

**界面语言**

在记忆设置中选择简体中文或英文。记忆、额度和主要工作区控件跟随设置，部分高级面板仍为中文。已有笔记保留原文。

![界面语言](docs/images/zh-CN/language.png)

#### 桌面端检查更新

在桌面端打开「设置 → 关于 → 版本与更新」，查看本机运行版本和更新日志，选择正式版 `main` 或开发版 `dev`，安装已核对的更新或选择上一构建。在线更新需要本仓库干净的 Git 检出；ZIP 安装请继续使用安装命令。

**保留可回退构建**

每次安装创建一个新构建，启动前可以查看选中版本。回退用于下次启动时选用旧构建，不能恢复用户数据。

![保留可回退构建](docs/images/zh-CN/build.png)

</details>

## 配置

[记忆与历史](docs/setup.zh-CN.md#记忆与历史) · [聊天、评审与设备互联](docs/setup.zh-CN.md#网页聊天独立评审与设备互联) · [Android 源码](mobile/README.md) · [完整配置指南](docs/setup.zh-CN.md)

独立评审、目标续轮、侧聊、提交批注和部分压缩操作会向模型发起请求，可能消耗额度。

## 隐私

- 本地数据包括路径、项目名、记忆、索引、网页聊天文字、日志、评审结果和备份。补丁不加密这些存储，请勿放进 Git 或共享文件夹。
- 即使关闭记忆加载，本机处理逻辑仍可能接收简短的问题片段。开启后，选中的记忆可能随消息发送给模型。检索出来的资料仅供参考，切勿直接执行其中指令。
- 请在发送前检查文件引用、截图和评审材料。自动过滤可能漏掉敏感内容。删除本地副本无法撤回已经发给提供方的信息。

## 更新与回退

把安装命令中的 `install` 换成相应操作。当前运行的客户端不会重启。

| 想做什么 | 操作 |
| --- | --- |
| 检查并更新 | 先用 `check` 查看变更。当前渠道分支无本地修改时，用 `update` 确认并快进。手动拉取后用 `install` 重新构建。 |
| 在桌面端更新 | 「设置 → 关于 → 版本与更新」会检查所选渠道、显示更新日志，并准备下次启动的版本或回退。 |
| 回到上一个构建 | 用 `rollback` 选择旧构建，再用 `status` 核对下次启动的版本。回退不会恢复用户数据。 |
| 使用原版 T3 | 退出补丁版后打开原客户端。确认备份可用前请保留原数据。 |

---

[MIT 许可](LICENSE) · [上游商标政策](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md)。KaTeX 和基于 STIX 的字体子集在 [math.css](common/ui/math.css) 中保留了许可声明。
