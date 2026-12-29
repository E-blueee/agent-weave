# 配置指南

[返回首页](../README.zh-CN.md) · [English](setup.md)

[安装说明](#安装说明) · [Windows Word](#windows-的-word-预览) · [Linux Word](#linux-的-word-预览) · [记忆与历史](#记忆与历史) · [接入 Qoder](#接入-qoder-与额度查询) · [聊天与设备](#网页聊天独立评审与设备互联) · [远程实验](#远程实验) · [验证](#验证)

## 安装说明

安装器会下载指定版本，校验哈希后应用补丁。首次安装也可指定本地原包，使用 `./install.sh install --artifact /path/to/T3-Code-x86_64.AppImage` 或 `.\install.ps1 -Action install -Artifact C:\Downloads\T3-Code-0.1.15-x64.exe`。校验失败时请停止安装。每个保留的构建都需要额外磁盘空间。

新版将 T3 数据放入 `~/.agent-weave-desktop/t3`。请在本机登录，先用空项目试用。已使用[旧版 Linux 原位安装器](../weave.py)的用户可按[原说明](https://github.com/E-blueee/agent-weave/blob/66698eed0c0806d617758255ad68bd73dcac5cc4/README.zh-CN.md)维护或卸载原版本。新版不会自动迁移旧数据库，也不依赖原 systemd 服务。

## Windows 的 Word 预览

普通版和便携版都支持 DOC、DOCX。先在本机完成 Microsoft Word 或 WPS 文字的首次启动，在 Windows 默认应用中分别确认两个扩展名的关联。安装器在构建时调用 64 位 .NET Framework 的 C# 编译器，无需另装 Office 开发工具。编译器缺失时安装器会提示跳过助手。

顶部显示「Microsoft Word 原生」或「WPS 原生」。预览会优先选择对应扩展名关联的文字处理程序。无法识别关联时，先尝试 Word。缺少对应的 COM 注册时尝试另一款，界面显示实际引擎。需要原生预览的 WPS 版本必须支持独立的 COM 实例和页面接口。

办公软件以只读方式打开当前已保存内容的临时副本，直接提供页面图元或页图。Weave 按需绘制可见页和相邻页，提供滚动、缩放与跨页框选。选择「兼容预览」可通过临时 PDF 选择文字。原生取页失败也会自动走兼容路径。如两种方式均不可用，DOCX 回到内置预览，DOC 显示原因提示。请核对本机字体和分页。

一个预览使用一个独立桌面和受管的办公实例。关闭文档、切换预览或窗口退出时，助手会结束会话并清理临时文件。预览不接管已打开的办公窗口，不更改文件关联或系统默认打印机。网络打印机可能导致取页很慢。未启用打印机度量排版时，助手可在自己的 Word 实例中选用本地虚拟打印机度量，不发起打印。原生取页不生成 PDF。

只预览可信文档。助手强制禁用自动化宏并限制外部链接，拒绝含外部模板等资源的 DOCX。独立桌面隔离窗口，办公软件仍以当前用户权限运行。原文上限 50 MiB，原生预览最多 500 页。重开后可在同一对话提交批注。原生和兼容预览提交前会重新读取文档，原文有变化或无法读取时会保留批注并提示核对。

可在仓库根目录用以下命令验证 Windows 构建。将示例目录换成受信任的本机构建和合成样本。测试通过模拟的桌面消息调用真实助手，验证重开、取消、兼容导出与清理。请勿提交测试文档、办公配置或生成的文件。

```powershell
node tests/word_windows_live.cjs "构建目录\resources" "样本.docx" "样本.doc"
```

## Linux 的 Word 预览

打开 DOC 或 DOCX 时，Linux 桌面端分别查询两种格式的系统默认应用。默认使用 WPS 文字且组件齐全时，顶部显示「WPS 原生」。本机 WPS 在离线隔离环境里只读打开文档副本，直接按页绘制，无需转换 PDF。Weave 显示页面并提供滚动、缩放和框选，批注用页码、位置和可选截图指向原 Word 文件。此模式不含 WPS 编辑工具栏和可选择的文字层。

原生预览按需加载当前页和相邻页。144 DPI 的临时页图在隔离环境中读完即删，关闭或切换预览会结束该文档的隔离会话。需要选择文字时可点「兼容预览」，原生取页失败也会自动切到兼容模式。兼容预览由 WPS 或 LibreOffice Writer 转出临时 PDF，传给预览后退出并释放临时文件。关闭或切换预览会撤销预览链接。重新打开或刷新会重新排版。

切换文档后，在同一窗口和对话中重新打开原文件，可以继续提交未发送的批注。预览还在加载时，提交会等待最多 12 秒。超时后批注仍保留，等加载完成再提交即可。切换预览模式后，请先切回框选时的模式再提交。

提交前，原生和兼容预览会核对框选页的画面。所有 Word 预览（包括内置 DOCX）都会绕过浏览器缓存重新读取原文。如果读取失败或内容变化，批注会保留，不会发给 Agent。请在恢复访问后重试，或刷新已修改的文档并重新框选。提交成功只清除本次发送的批注。

Word 和 PDF 可以正向或反向跨页框选。每条批注最多连续选 8 页，各页分别记录位置，开启附图时会标上页码。缺页时请等预览加载完成，较长的内容可以分成多条批注。

从文档侧栏或聊天输入框提交时，Weave 会核对文档和批次。等待语音转写或附件期间切换文档或改动批注会取消本次合并发送，保留草稿。点击发送时无批注的消息也不会带上后来打开的文档批注。两个入口使用相同的截图大小限制。收到发送成功的确认后只清除已发出的批注。未发送的批注留在当前窗口内存中，不会因批注文档超过 16 份而自动丢弃。关闭窗口或重启客户端前请先提交。

任务结束后预览会刷新，期间新写的批注会保留。断线时会等到重连并确认任务结束。提交时如果部分位置失效，可在批注列表中点「重新框选」。切换文档再返回时，待核对标记和正在重选的条目会恢复。重新画框后会自动填入原意见，保存后才替换旧位置。按 Esc 取消重选会保留原批注。也可从列表中只提交已核对的条目，其余批注留待处理。

- 两种引擎均需要支持 `--size` 和用户命名空间的 bubblewrap。文档上限 50 MiB。原生模式最多 500 页，启动超时 45 秒，单页超时 15 秒。兼容模式转换超时 60 秒。
- WPS 需要标准路径下的 Linux WPS 文字、xdg-utils、Xvfb、xauth、dbus-run-session、fontconfig 和带 pip 的系统 Python 3。首次使用请先自行完成 WPS 初始设置，将 DOC、DOCX 的默认应用设为 WPS，再以普通用户运行 [linux/setup-word-preview.sh](../linux/setup-word-preview.sh)。脚本只在用户目录安装 pywpsrpc 2.3.3，需有匹配的二进制包。不会更换默认应用或接管已打开的 WPS 窗口。
- 默认 WPS 组件缺失或未识别默认应用时，若可用则使用 LibreOffice Writer 并标出备用预览。转换失败时 DOCX 显示内置预览，DOC 显示错误。

WPS 预览由本机 WPS 自行选择字体和缺字替代。隔离环境只读使用系统字体、标准用户字体目录及其 Fontconfig 规则，传入东亚文字、纸张、打印和公文字体等有限排版设置。不会加载个人模板、账号、插件或宏，也不更新外部链接。LibreOffice 备用预览仍有独立的兼容字体规则。不同设备需统一 WPS 版本和字体。未保存的编辑、外链和自定义模板可能影响版面。

验收兼容预览时可在本机 WPS 中打开同一份已保存的可信文档，重新输出 PDF，然后在仓库根目录运行 `node tests/word_fidelity.cjs 原文.docx 本机导出.pdf`，也可用 DOC。该测试需要 Poppler 命令行工具，检查字体、文本位置和页数，并在 96、144、192 DPI 下逐页比对像素。日常预览无需准备 PDF。请勿将私人文档或对照文件提交到仓库。

## 记忆与历史

可以先在「记忆管理」中写一条规则。自动记录、自动加载、跨项目检索和命令行额度轮询默认关闭，按需开启。桌面端通过标准输入输出与本地工作进程通信，无需额外开放监听端口。

将可选配置合并到 `~/.agent-weave-desktop/memory/options.json`，空闲时重启生效。符合条件的 Linux 项目启用 `"markers": true` 后可写入隐藏的项目标识。启用记录和标识后，`"documents": true` 允许索引部分 Markdown 文档。Windows 使用路径映射。

在已识别的项目根目录中，以绝对路径调用当前构建 `resources/weave/services` 中的工具。使用 Python 3 并添加 `-B -X utf8` 参数。先运行 `history.py list`，再用 `history.py read ID --start 1 --limit 8` 分页或 `history.py search ID "关键词"` 搜索。用 `project_chat.py list` 查看主动保存的网页对话。这些只读命令不会调用模型。

## 接入 Qoder 与额度查询

在运行提供方的电脑上安装 [Qoder CLI](https://qoder.com.cn/cli) 并登录。进入仓库目录执行以下命令。Windows 可将 `python3` 换成 `python`。

~~~sh
qoderclicn login
python3 tools/qoder_acp.py --check
~~~

在 T3「设置 → 提供方 → 添加提供方 → 显示更多 → 使用本地命令」中填写输出的 `commandPath` 绝对路径，按顺序将 `commandArgs` 中的每项单独填入，默认只有 `--acp`。其他可执行文件用 `--cli` 指定，独立账号可用 `--config-dir` 指向已有目录。[检查工具](../tools/qoder_acp.py)只做初始化握手，不验证模型权限、不创建对话、不改 T3 设置。输出包含本机路径，请勿公开。

按需开启额度来源。下例适用于两个已分别登录的 Qoder 账号。

~~~json
{"codex":true,"qoder":true,"qoderProfiles":["A","B"]}
~~~

配置目录分别为 `~/.agent-weave-desktop/qoder/A` 和 `B`，也可设置 `T3_QODER_PROFILES` 指向其父目录。请在启动器的 Python 环境中为 Linux 安装 `pexpect`，为 Windows 安装 `pywinpty`。Linux 也支持默认单账号。可选项 `"claude": true` 只检查登录状态。若使用可信的兼容预算接口，可配置 `"budgets":[{"label":"Budget A","base":"https://example.org","keyEnv":"TP_QUOTA_A"}]`。请替换示例地址，将实际密钥保存在本机专用环境变量中，切勿写入仓库。同环境启动的其他进程也可能继承该变量。

## 网页聊天、独立评审与设备互联

- 网页聊天使用独立的沙箱会话，可能需要重新登录。登录验证、页面结构和按需加载可能影响历史完整性。只保存用户确认加入的对话中已加载的文字。
- 独立评审需要 `websocket-client` 和 T3 数据根目录 `bin` 下可用的 T3 命令行工具。评审、汇总、侧聊、目标续轮、提交批注和部分压缩操作可能消耗模型额度。
- 请另行设置 [T3 远程访问](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md)，保持项目主机在线，核对两端授权。补丁不自动同步数据库或共享账号凭据。

## 远程实验

有需要时才创建 `~/.agent-weave-desktop/monitor/remote.json`。请将示例值换成可信的 OpenSSH 主机别名和有权读取的目录。

~~~json
{"host":"training-alias","roots":["/srv/example/runs/"]}
~~~

先单独核对主机密钥和免交互登录。远端 Linux 需要 Python 3。工作进程运行期间，会通过 SSH 发送只读 Python 采集程序，读取资源、进程信息和选定的日志片段。采样缓存在本机。切换服务器前请先隔离旧缓存。Linux 可通过 `T3_LIVE_ALERTS=yes` 和 `notify-send` 开启桌面通知。

## 验证

~~~sh
python3 -B tools/test_gallery.py
python3 -B tools/test_qoder_acp.py
python3 -B -X utf8 test_portable.py
python3 -B -X utf8 test_parity.py
python3 -B -X utf8 test_build.py /path/to/extracted-official-app
~~~

最后一项需要解包后的原版程序目录。适配测试也可传入原版 Linux 目录，用同一套前端资源对比两端。离线测试无法验证真实配对、账号余额或网页登录。

如需更新截图，请使用独立的演示账号环境和虚构数据。发布前逐张检查可见文字与文件元数据，运行 `python3 -B tools/test_gallery.py` 核对图片链接、语言配对和 PNG 数据块。
