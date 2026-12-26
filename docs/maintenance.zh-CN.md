# 同时维护两端桌面版

[English](maintenance.md) · [版本表](../versions.json) · [功能入口](../common/features/catalog.json) · [版本记录](../CHANGELOG.md)

在 `dev` 开发。共用逻辑放在 `common/shared`，界面放在 `common/ui`，翻译放在 `common/i18n`，通信约定放在 `common/protocol`。系统适配分别放在 `linux`、`windows`。手机端目录保存 Android 预览版源码和配对电脑的更新协议。本渠道只发布源码，不提供安装包。

1. 同步更新功能入口、VERSION、版本表和变更记录。检查文件中是否残留本地路径、账号信息或凭据。截图使用干净的演示项目。
2. 在装好依赖的目标平台执行 `python -B tests/desktop.py --download`。若已有干净的上游解包目录，可将 `--download` 换为 `--source PATH`。
3. 在 [Actions](https://github.com/E-blueee/agent-weave/actions/workflows/desktop.yml) 核对两端构建与公共产物比对结果。安装和回滚都使用临时目录。桌面交互仍需另行验证。
4. 将通过测试的提交快进到 `main`。只发布已审核的源码、双语说明和截图。
