# 同时维护两端桌面版

[English](maintenance.md) · [双端开发规则](development.zh-CN.md) · [版本表](../versions.json) · [功能入口](../common/features/catalog.json) · [版本记录](../CHANGELOG.md)

在 `dev` 开发。共用逻辑放在 `common/shared`，界面放在 `common/ui`，翻译放在 `common/i18n`，通信约定放在 `common/protocol`。系统适配分别放在 `linux`、`windows`。[Android 源码和签名发布说明](../mobile/android/README.md)随桌面源码维护。用户的登录信息、私有适配和签名密钥只保存在本机。

## 版本决策与发布

[versions.json](../versions.json) 是版本表，`VERSION` 只兼容旧安装器。Windows、Linux 共用桌面版号，日常提交用 Git 提交号区分。只有决定交付新测试包时才增加 `-dev.N`。兼容修复递增补丁号，兼容功能递增次版本号，破坏兼容性时递增主版本号。发布前由维护者确定版本、范围和时间。

```sh
python -B tools/version.py check --base origin/main
python -B tools/version.py suggest
python -B tools/version.py suggest --target android
python -B tools/version.py set 0.3.1 --target all
```

最后一条只预览。首次统一正式版为 `0.3.0`，Android 从 `2.5.0-p14` 过渡时构建号至少为 15，旧手机仍能识别标签里的 `-p15`。单独修复可选 `--target desktop` 或 `--target android`。确认后给 `set` 加 `--approve` 才写文件。`sync` 同样默认预览，仅用于从版本表修复兼容副本。复核差异并更新两份 README 和变更记录。

1. 使用 Node.js 24，将 jsdom@30.1.0 与 typescript@6.0.3 装到仓库外。将 `JSDOM`、`TS` 分别指向两个包的目录。执行 `python -B tests/desktop.py --download`，也可将 `--download` 换为 `--source PATH` 复用未修改的上游解包目录。
2. 推送到 `dev`，在 [Actions](https://github.com/E-blueee/agent-weave/actions/workflows/desktop.yml) 核对版本、两端构建、回滚和共享代码比对。另行验证真实桌面交互。审查变更、隐私和许可后，才能将正式版提交快进到 `main`。
3. 普通推送只做检查。正式发布时，在 `main` 手动运行 Desktop compatibility，填写与版本表一致的 `release_version`，例如 `0.3.0`，留空只测试。工作流核对标签、发布说明、双端构建及草稿文件 SHA-256，发布桌面补丁源码。Android 需在可信机器单独签名、验证并显式发布。

## 数据备份与空间管理

源码由 Git 管理。切换源码前先保存本地独有修改。桌面端在已有安装升级前备份数据，并在启动后后台检查当日备份。长期开机的 Linux 可用用户定时器运行 `./install.sh maintenance`。仅在外部定时器生效后，在数据根目录创建空文件 `maintenance-timer` 跳过启动检查，停用定时器时删除该标记。

- `snapshots-v1` 仅在本机保存聊天数据库、附件、应用设置、配对相关数据、项目上下文、记忆及监控数据。SQLite 使用在线备份，每份快照可独立恢复，按 128 KiB 分块压缩去重。最近七个自然日每天留最后一份，跨主版本升级前额外保护一份。手动迁移前运行 `backup-migration`。快照可能含私密信息，请保护数据目录。工作区源码、系统密钥环、外部账号目录和整机灾备需另行管理。
- `backup` 创建备份，`backup-list` 列出恢复点。`verify-backup` 校验最新备份，可指定 ID。`restore-backup` 仅写入新目录，先核对恢复内容，再在客户端退出后处理实际迁移。迁移验证成功后先运行 `backup`，再用 `accept-migration --snapshot ID` 解除旧快照保护。
- 安装成功及定期维护时保留当前版、上一版和使用中的构建。只清理安装器登记且整树校验通过的旧构建。进程状态不明、旧版未登记或内容有变化时保留。Windows 需在安装器使用的 Python 环境安装 `psutil` 才能自动清理。Android 构建机可每周运行 `python3 -B tools/android_cache.py --apply`，仅清理闲置超过 30 天的指定临时缓存，去掉 `--apply` 可预览。

```sh
./install.sh cleanup-preview
./install.sh backup-list
./install.sh verify-backup --snapshot ID
./install.sh restore-backup --snapshot ID --destination /path/to/new-folder
```

Windows 示例为 `.\install.ps1 -Action restore-backup -Snapshot ID -Destination C:\Recovery\NewFolder`。手动执行 `cleanup` 前先查看 `cleanup-preview`。

## 各端图标

显示名统一为 `AgentWeave`。使用[同一份 SVG](images/agent-weave.svg) 的近景生成 Windows、Linux、Web 和 Android 图标，展开同一画布得到 Android 远景开屏。更换构图时同步调整[生成脚本](../tools/icons.cjs)中的取景范围。

仅在重新生成图标时需要 Node.js 和 `sharp@0.35.6`。在仓库根目录运行 `node tools/icons.cjs`，再用 `node tools/icons.cjs --check` 核对产物。只安装应用时直接使用已提交的图标。

## 可选的 Windows 程序名称和图标

首次安装默认使用保留上游签名的程序。要让 Windows 原生界面显示 AgentWeave 的程序名称、版本和图标，可以在仓库根目录执行以下命令。生成的 `AgentWeave.exe` **没有数字签名**，Windows 可能提示未知发布者。上游签名程序仍保留在构建目录中。

~~~powershell
npm ci --ignore-scripts --prefix windows/branding
$env:AW_WINDOWS_NATIVE = '1'
.\install.ps1 -Action install
Remove-Item Env:\AW_WINDOWS_NATIVE
~~~

后续安装默认沿用当前构建的选择。切换检出目录或依赖锁文件变化后，请重新运行上述 npm 命令。要恢复上游程序，用同样的安装命令并将变量设为 0，或回退到使用上游程序的构建。已有独立打包脚本的便携版请先核对脚本的设置。原生资源打包固定校验上游 EXE 摘要，更换 Electron 运行时时须重新核对资源布局和摘要。

要在完整桌面测试中覆盖 Windows 原生打包，先将 `windows/branding/package*.json` 复制到仓库外的独立空目录。在该目录运行 `npm ci --ignore-scripts`，将 `AW_BRANDING_DEPS` 设为该目录的绝对路径，设置 `AW_TEST_WINDOWS_NATIVE=1`，再按[双端开发规则](development.zh-CN.md)运行测试。测试使用临时构建验证新旧程序选择、回滚和损坏文件拒绝。

## 更新与迁移

桌面更新仅接受干净的官方 Git 检出。切换渠道时，目标分支必须已支持两个渠道。版本回退只改变下一次启动的构建，源码分支保持不变。旧版本仍在运行时，请正常退出后再启动。

- Linux 默认保留独立数据目录。已使用旧用户数据的定制安装，可以为自己的源码目录登记本机管理程序。安装器核对路径、所有者、写权限和摘要，详情见 [Linux 适配](../linux/managed.py)。卸载旧路径前先核对符号链接。
- Windows 旧便携版需保留同级的 `app`、`tools`、`data` 和原快捷方式。先备份并核对旧源码中的独有改动，在原便携根目录下的 `repo` 使用干净的新检出。缺少原数据库时安装器会停止。其他安装请按[安装说明](setup.zh-CN.md)检查数据路径。
