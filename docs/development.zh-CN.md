# Linux 与 Windows 共同开发规则

[返回首页](../README.zh-CN.md) · [安装与配置](setup.zh-CN.md) · [维护、备份与恢复](maintenance.zh-CN.md) · [版本表](../versions.json) · [发布记录](../CHANGELOG.md)

本文给在任一端开发、接手、验收或发版的人和智能体使用。分支、版本、校验和更新行为来自仓库脚本。分工、交接和实机验收是团队约定，脚本不会替你完成这些检查。

## 1. 一个仓库，两条渠道，各端独立部署

唯一日常开发仓库是 [E-blueee/agent-weave](https://github.com/E-blueee/agent-weave)。`dev` 和 `main` 都公开。私人仓库不参与日常同步，私有配置和个人数据只留在对应设备。

```text
Linux 修改 ──┐                           ┌─ Linux 本机构建与安装
             ├─ dev 集成 → 双端验证 ─────┤
Windows 修改 ┘            ↓ 经批准快进    └─ Windows 本机构建与安装
                         main
                          ├─ 正式渠道可检查更新
                          ├─ 手动运行工作流 → 桌面源码包
                          └─ 可信构建机签名 → Android 正式 APK
```

- 两端围绕同一提交协作。任何一端都可以开发共用功能，按本次任务决定负责人。没有按平台或模型固定分工。
- `dev` 负责集成和抢先验证，`main` 负责正式分发。**合入 main 就会影响正式渠道的检查更新**，即使还没创建 Release。两个渠道都可以安装，推送代码不会替其他电脑安装或重启。
- 传递源码用 Git。每台电脑用自己的启动器、数据目录和本地依赖构建。设备配对负责访问所属主机上的会话及获授权资源，不会自动复制整套记忆库、登录状态或开发目录。
- 在目标机器逐项核对当前分支、源码提交、已选择构建的 `source.commit`、实际运行的构建。构建名末尾是本机生成的随机标识。两台机器的后缀通常不同。上游 T3 版本也与 Agent Weave 显示版本分开。

## 2. 改动应该放在哪里

| 路径 | 职责和边界 |
| --- | --- |
| [common/shared](../common/shared) · [common/ui](../common/ui) · [common/i18n](../common/i18n) | 共用业务规则、渲染与运行时挂接、界面和多语言。排序等跨端算法优先共用一个实现。 |
| [common/services](../common/services) · [common/services.json](../common/services.json) | 记忆、历史、额度、监控等本地服务。新增服务时检查打包清单、入口和失败降级。 |
| [common/protocol](../common/protocol) · [common/chat](../common/chat) | 客户端与主机的通信约定，项目 Chat 接入。兼容老客户端，按设备和项目校验权限。 |
| [common/bundle.py](../common/bundle.py) · [common/deploy.py](../common/deploy.py) · [common/updates.py](../common/updates.py) | 上游资源校验和补丁、安装与启动、渠道检查与快进。运行中的包和解包缓存都不作源码维护。 |
| [linux](../linux) · [windows](../windows) | 平台入口、路径、进程、锁、桌面集成、便携适配。共用功能避免分两份长期维护。 |
| [mobile/shared](../mobile/shared) · [mobile/android](../mobile/android) | 移动端补丁、Android 适配和签名包校验。改通讯或交互时一起检查。 |
| [功能清单](../common/features/catalog.json) · [测试](../tests) · [CI](../.github/workflows/desktop.yml) | 给新功能登记位置和回归场景，分别验证平台行为与共用代码。 |

当前桌面构建使用固定的上游发行包和本仓库的补丁。升级上游时核对两端原包、资源摘要、锚点和实际功能。锚点不匹配就修适配并补测试，保留拒绝错误输入的检查。旧脚本只按对应旧安装说明维护。

## 3. 接手、并行开发与合并

在实际源码根目录运行下列命令。先检查安装路径、活动会话、其他智能体和当前修改，再决定是否更新。对外贴日志前去掉账号、凭据和私人路径。

```sh
git status --short --branch
git diff --stat
git diff --cached --stat
git log -3 --oneline
git fetch origin
git branch -vv
git log --left-right --oneline HEAD...origin/dev
```

1. **同一目录有其他写入者时**，记录本次要改的文件和测试。落笔前重读目标位置。只提交本次负责的路径或差异块，保留其他人的已暂存、未暂存和未跟踪文件。
2. **当前 dev 干净、仅落后时**，用 `git merge --ff-only origin/dev`。当前是正式安装目录时，先决定是否另用开发检出。不要为了写代码擅自把用户的正式安装换成开发渠道。
3. **两端都有独有功能时**，各自保存工作并审查私密内容，按任务在本地提交。并行任务可用短期分支。以最新 `origin/dev` 为集成基线，逐项合并另一端的提交并复测。语义冲突要展示两边行为和会丢失的功能，再决定取舍。禁止强推、覆盖整个目录、擅自清空工作区。
4. **推送前**，重新获取远端，检查差异、版本、敏感内容和回归结果。远端前进就重新集成。只在授权范围内推送指定分支。另一端按确认的提交拉取和部署，避免各自复制对方的安装包。
5. **只做文档更新时**，检查链接、命令和隐私即可，不改客户端版本或发布物。检查更新按提交判断，文档变更也可能触发可用更新提示。没有运行时代码变动时，通常无需为此重装。

提交中禁止包含真实聊天、记忆内容、私有项目标识、用户数据库、设备配对、账号、签名材料、个人配置、可还原个人环境的日志或私有补丁。用虚构项目和脱敏样例复现问题。需要通用化的本机功能，提取接口与逻辑，保留本机配置边界。

## 4. 如何决定版本

以 [versions.json](../versions.json) 为准。`desktop` 由两端共用，根目录 [VERSION](../VERSION) 是安装器兼容副本。`upstream` 指上游基线，`androidSource.version` 为手机显示版本，`androidSource.build` 是安装升级依据。根协议值与 Android 协议值要一致。

| 变更 | 例子，以 0.3.0 为例 |
| --- | --- |
| 日常提交、只改文档 | 用 Git SHA 区分，不逐次修改版号 |
| 明确交付下一次测试构建 | 修复版可用 `0.3.1-dev.1`，新功能可用 `0.4.0-dev.1`，下一次交付递增尾号 |
| 兼容修复 | `0.3.1` |
| 兼容新增功能 | `0.4.0` |
| 不兼容变更 | `1.0.0`，另备迁移和回退方案 |

桌面单发用 `--target desktop`，手机单发用 `--target android`，计划一起交付再用 `--target all`。每次发布 APK 都递增构建号，包括预发布。已发布到构建 15 时，下一次至少为 16，先检查远端是否已有更高号。不要为桌面单独修复消耗 Android 构建号。

```sh
python3 -B tools/version.py check --base origin/main
python3 -B tools/version.py suggest
python3 -B tools/version.py suggest --target android
python3 -B tools/version.py set 0.3.1 --target desktop
```

Windows 使用 `python` 代替 `python3`。最后一条是示例预览，按实际基线改版号。发布范围确认后才给 `set` 加 `--approve`。检查变更结果，同步说明、两份 README 和 CHANGELOG。`sync` 只用于修复版本表兼容副本。不要移动旧标签或覆盖已发文件。

## 5. 本地与持续集成验证

两端使用 Node.js 24 和带 FTS5、JSON1 的 SQLite。Linux 兼顾 Python 3.8，Windows 使用 Python 3.10+、pythonw 和 7-Zip。CI 使用 Python 3.12。Windows 进程检查依赖 psutil。新测试依赖装在仓库外，避免在线更新因工作区有额外文件而停止。

Linux 在 Bash 中运行，Windows 在 PowerShell 中运行。下例为完整桌面测试，复用已有未修改的对应平台上游目录时可将 `--download` 替换成 `--source "目录"`。

```bash
deps="$(mktemp -d)"
npm install --prefix "$deps" --ignore-scripts --no-audit --no-fund jsdom@30.1.0 typescript@6.0.3
export JSDOM="$deps/node_modules/jsdom"
export TS="$deps/node_modules/typescript"
python3 -B tests/desktop.py --download
```

```powershell
$deps = Join-Path ([System.IO.Path]::GetTempPath()) ([System.Guid]::NewGuid().ToString())
npm.cmd install --prefix $deps --ignore-scripts --no-audit --no-fund jsdom@30.1.0 typescript@6.0.3
$env:JSDOM = Join-Path $deps 'node_modules/jsdom'
$env:TS = Join-Path $deps 'node_modules/typescript'
python -B tests/desktop.py --download
```

- `tests/desktop.py` 覆盖便携安装、版本、快照、清理保护、构建、回退和预览测试，Linux 还跑跨平台比对。CI 分别在 Windows 和 Linux 编译，再比对共用代码摘要。临时目录仅在确认归本轮所有且不再使用后处理。
- 修改记忆或上下文时，至少检查新对话、换智能体、切回原智能体、压缩、关闭自动读取、撤回和项目隔离。确认实际使用的是随包工作进程还是本机兼容服务。不能只测试仓库实现就断言旧服务已更新。
- 修改跨设备功能时，既测双向写入和重连，也测只读、离线和旧端。用测试项目验收，区分服务器接收、另一端显示、重开后保持三个结果。涉及手机源码时设置 `AW_MOBILE_TREE` 指向已应用补丁的上游树，按[手机指南](../mobile/android/README.md)补做集成、签名及升级验证。
- 自动检查通过之后，实机核对本次改动。报告哪些只跑过模拟、哪些在真实设备操作过。未经安排，不重启正在工作的客户端，不终止实验。

## 6. 从 dev 到正式版

1. 合入公开 `dev` 后，核对该提交的 Desktop compatibility。准备正式版时在 `dev` 完成版本、变更记录、兼容性和隐私审查，运行 `python3 -B tools/version.py check --base origin/main --stable`。
2. 只有明确批准正式交付后，才把已验证的提交快进到 `main`。再次核对远端两分支与批准的 SHA。如果 `dev` 已有后续工作，只推进到获批的提交。如 `main` 有独有变更，先回到集成流程。核对 `main` 的工作流。
3. 桌面源码发布需要单独授权。在 [Desktop compatibility](https://github.com/E-blueee/agent-weave/actions/workflows/desktop.yml) 选择 `main` 手动触发，填入已批准的 `release_version`，留空只验证。发布 `vX.Y.Z` 下的 ZIP、TAR.GZ 和 SHA256SUMS。匿名下载，校验摘要和归档内容。这些是补丁源码包。
4. APK 在可信构建机独立生成，使用同一签名身份。正式版取 `main`，预发布取 `dev`。先离线运行 [release.py](../mobile/android/release.py) 校验旧包、新包、来源提交和签名，获批后才加 `--publish --notes`。核对 `android-X.Y.Z-pN`、匿名下载、摘要、更新入口和覆盖安装。手机正常更新只选正式 APK。

## 7. 用户更新、部署与回滚

日常优先使用桌面 **设置 → 关于 → 版本与更新**。切换渠道也在这里完成。命令行的 `check` 和 `update` 跟随当前分支，`update` 会再次询问。在线更新要求官方仓库的干净 Git 检出、支持的分支和可快进的历史。ZIP 安装没有 Git 历史，参考[安装指南](setup.zh-CN.md)。

| 目的 | Linux | Windows PowerShell |
| --- | --- | --- |
| 读取本机状态 | `./install.sh status` | `.\install.ps1 -Action status` |
| 检查当前渠道 | `./install.sh check` | `.\install.ps1 -Action check` |
| 确认后更新并构建 | `./install.sh update` | `.\install.ps1 -Action update` |
| 已手动同步代码，只构建安装 | `./install.sh install` | `.\install.ps1 -Action install` |
| 切回上一构建 | `./install.sh rollback` | `.\install.ps1 -Action rollback` |
| 查看备份和清理预览 | `./install.sh backup-list`、`./install.sh cleanup-preview` | `.\install.ps1 -Action backup-list`、`.\install.ps1 -Action cleanup-preview` |

- 用 `update` 完成在线更新，或在手动同步后运行 `install`，无需重复构建。安装后核对 `current`、`source.commit` 和 `previous`。等任务空闲，正常退出再启动，核实运行版本。回滚仅改变下次启动选择，源码、用户数据和数据库迁移需要分别处理。
- 麒麟已有登记适配的安装保留原启动器、管理器、`kylin.local.json` 和服务映射。Windows 旧便携安装保留 `repo` 同级的 `app`、`tools`、`data` 和原快捷方式，避免误启空配置。
- 复用[现有快照机制](maintenance.zh-CN.md)，迁移前验证恢复点，先恢复到新目录。保留聊天、附件、记忆、项目、账号、配对及现有任务。清理过期构建或备份与删除用户数据分开处理。

## 8. 交接时直接复制

```text
请先读 docs/development.zh-CN.md 和 docs/maintenance.zh-CN.md，核对实际安装与工作区。
本次目标、授权的分支及操作范围为 ______。
另一端已验证的提交为 ______。请给出本机独有改动，先保留，再按需合并。
完成后报告分支和提交、安装与运行版本、回滚点、自动测试、实机验证、未验项及剩余风险。
未经授权不要扩大发布范围、上传个人数据、覆盖独有修改或中断运行中的任务。
```
