# 同时维护两端桌面版

[English](maintenance.md) · [版本表](../versions.json) · [功能入口](../common/features/catalog.json) · [版本记录](../CHANGELOG.md)

在 `dev` 开发。共用逻辑放在 `common/shared`，界面放在 `common/ui`，翻译放在 `common/i18n`，通信约定放在 `common/protocol`。系统适配分别放在 `linux`、`windows`。[Android 源码和签名发布说明](../mobile/android/README.md)随桌面源码维护。用户的登录信息、私有适配和签名密钥只保存在本机。

## 版本和发布

1. 在 [versions.json](../versions.json) 中维护桌面版本和 Android 构建信息。`VERSION` 是桌面版本的兼容副本，持续集成会核对两者。开发版使用 `X.Y.Z-dev.N`。准备正式发布时，更新为 `X.Y.Z`，同步更新两个 README 和变更记录。Android 可以独立发版，构建号必须递增。
2. 使用 Node.js 24，将 jsdom@30.1.0 与 typescript@6.0.3 安装到仓库外的临时目录。将环境变量 `JSDOM`、`TS` 分别指向两个包的目录。在目标平台执行 `python -B tests/desktop.py --download`，也可将 `--download` 换为 `--source PATH` 复用未修改的官方解包目录。
3. 推送到 `dev` 后，在 [Actions](https://github.com/E-blueee/agent-weave/actions/workflows/desktop.yml) 核对双端构建、回滚和共享代码比对。另行验证真实桌面交互。审查变更、敏感信息和许可后，再将通过验证的提交快进到 `main`。
4. 公开仓库的 `main` 收到新正式版本号后，工作流会在双端验证通过时打包补丁源码，回读草稿资产核验 SHA-256，再发布版本标签。桌面安装器仍从上游下载经校验的基础程序。Android 在受信任的机器上签名，独立校验和发布，仓库不存放签名密钥。

## 更新与迁移

桌面更新仅接受干净的官方 Git 检出。切换渠道时，目标分支必须已支持两个渠道。版本回退只改变下一次启动的构建，源码分支保持不变。旧版本仍在运行时，请正常退出后再启动。

- Linux 默认保留独立数据目录。已使用旧用户数据的定制安装，可以为自己的源码目录登记本机管理程序。安装器核对路径、所有者、写权限和摘要，详情见 [Linux 适配](../linux/managed.py)。卸载旧路径前先核对符号链接。
- Windows 旧便携版需保留同级的 `app`、`tools`、`data` 和原快捷方式。先备份并核对旧源码中的独有改动，在原便携根目录下的 `repo` 使用干净的新检出。缺少原数据库时安装器会停止。其他安装请按[安装说明](setup.zh-CN.md)检查数据路径。
