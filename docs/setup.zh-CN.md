# 配置指南

[返回首页](../README.zh-CN.md) · [English](setup.md)

[安装说明](#安装说明) · [记忆与历史](#记忆与历史) · [接入 Qoder](#接入-qoder-与额度查询) · [聊天与设备](#网页聊天独立评审与设备互联) · [远程实验](#远程实验) · [验证](#验证)

## 安装说明

安装器会下载指定版本，校验哈希后应用补丁。首次安装也可指定本地原包，使用 `./install.sh install --artifact /path/to/T3-Code-x86_64.AppImage` 或 `.\install.ps1 -Action install -Artifact C:\Downloads\T3-Code-0.1.15-x64.exe`。校验失败时请停止安装。每个保留的构建都需要额外磁盘空间。

新版将 T3 数据放入 `~/.agent-weave-desktop/t3`。请在本机登录，先用空项目试用。已使用[旧版 Linux 原位安装器](../weave.py)的用户可按[原说明](https://github.com/E-blueee/agent-weave/blob/66698eed0c0806d617758255ad68bd73dcac5cc4/README.zh-CN.md)维护或卸载原版本。新版不会自动迁移旧数据库，也不依赖原 systemd 服务。

### Linux 的 Word 预览

桌面端使用本机的 LibreOffice Writer 和 bubblewrap（支持 `--size`）在无网络的临时环境中排版 DOC 和 DOCX。优先使用系统 Writer，也能使用本机已有的 Codex 无界面版 LibreOffice 和兼容的用户级 Freedesktop 运行时。只传入文档内容，临时 PDF 在预览中使用，框选仍关联原始文档。未安装宋体时优先尝试方正书宋等宋体类字体。替代字体和排版引擎可能影响分页，最终版式请在原编辑器核对。

本地转换上限为 50 MiB。引擎不可用、文件过大或转换失败时，DOCX 回到原预览器，DOC 提示手动另存为 DOCX。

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
