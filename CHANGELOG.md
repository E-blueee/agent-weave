# Changes

## Unreleased

- Linux 和 Windows 支持 DOC、DOCX 原生预览、兼容预览和跨页框选。提交批注前重新读取原文。原文变化或读取失败时保留批注并阻止提交，成功后仅清除本次发送的批注。
- Linux and Windows support native and compatibility previews for DOC and DOCX with selections across pages. The viewer rereads the source before sending. Changed or unavailable files keep annotations pending. A successful send clears only the annotations it included.

## Android 0.3.4 p20

- 开启「后台保持连接」后，切回应用时优先复用现有连接。短暂断网后在后台自动重试，修复重试等待时间异常和后台服务过早停止的问题。
- With “Stay connected in background” on, the app reuses active sessions when you return and retries in the background after a network interruption. This release fixes excessive retry delays and early service shutdown.

## Android 0.3.3 p19

- 手机端从 p19 开始支持增量更新。升级到 p19 需要完整 APK。之后有匹配补丁时，用已安装的应用还原新版，再校验摘要、包名、构建号和签名。补丁不可用时自动下载整包，手动停止会保留下载进度。
- Upgrade to p19 with the full APK. Subsequent updates can use a matching patch. The app verifies the reconstructed APK and automatically falls back to the full download when necessary. Pausing preserves the transfer.

## Android 0.3.2 p18

- 为每个构建号使用独立的安装地址，减少系统安装器误认旧包的风险。启动后按实际安装版本回收应用内更新包，保留待安装的新版、断点续传文件和浏览器下载。
- Each build gets a distinct installer URI. On launch, the app removes installed APKs from its update cache and preserves newer packages, partial transfers and browser downloads.

## Android 0.3.1 p17

- 取消开屏图标和淡出动画。主题就绪后直接显示界面，无需等待对话列表加载完成。保留桌面、快捷方式及应用内的蜘蛛图标。
- Android shows the first themed screen without a launch logo, fade or wait for the conversation list. Launcher, shortcut and in-app icons remain unchanged.

## Android 0.3.0 p16

- Android 使用 AgentWeave 名称和蜘蛛图标，覆盖桌面、快捷方式、开屏和应用内标志。可从 p15 直接升级，桌面版保持不变。
- Android now uses the AgentWeave name and spider icon in the launcher, shortcuts, splash screen and app. Install over p15 to keep pairings. The desktop release is unchanged.

## 0.3.0

- 在 Windows 和 Linux 的项目侧栏拖动对话，或在 Android 的项目视图长按对话选择上移或下移。已配对的设备通过对话所属电脑同步顺序，重新连接后也能看到。旧桌面端已有的手动排序会在该组尚未设置共享顺序时导入。
- 桌面更新可选择正式版或开发版，保留上一个构建供回退。用户数据备份按块去重。Android 构建号为 15，支持从 p14 覆盖安装。
- Drag a conversation within its project on Windows or Linux, or long-press it on Android to move it up or down. Paired devices read the order from the host, including after reconnecting. Existing desktop preferences seed folders that have no shared order.
- Switch desktop update channels and keep the previous build for rollback. Backups deduplicate unchanged blocks. Android build 15 upgrades p14 in place.

## 0.3.0-dev.1

- 桌面端从同一公开仓库获取更新。开发版跟随 dev，正式版跟随 main。两个平台各自保留上一构建。
- Windows 窗口使用 Agent Weave 图标。Android p14 源码纳入共同维护，手机直接从 GitHub Releases 获取签名包。
- Desktop updates follow dev or main in one repository. Each host can roll back independently. Windows uses the Agent Weave window icon.
- Integrate the Android p14 feature set, including GitHub updates, background connections and the signed-in Settings prompt.

## 0.2.0-beta.9

- Check for desktop updates in Settings → About, read the release notes, stage the next launch or roll back to the previous build. Updates are fast-forward only from the `main` branch of this repository.
- Navigate rendered Markdown by heading, search the full outline, scroll long documents across screens and open chat links in reading mode. LaTeX formulas render by default; the appearance switch still controls later changes.
- Select PDF, Word and PowerPoint regions in the project preview and send comments with page coordinates, available text and optional cropped images. Scroll with the wheel, near an edge or by dragging the scrollbar while a selection stays anchored. Press Escape once to leave selection mode.
- Leave explicit project memory requests to the local memory service, and remind agents to keep project files unchanged unless a file edit was requested. Finished turns produce compact handoff notes, and the experiment monitor keeps a searchable history of collected curves.
- After a T3 server restart, goal mode treats the automatic restart continuation as the same round and continues with the next round when it finishes.
- The experiment monitor merges the DDP ranks of one run into one card and reports missing ranks, rank log errors and out-of-memory failures.
- Add the Android source, the paired desktop update protocol and the mobile experiment view. This channel publishes source only: `sync-mobile` reports an unsupported release until a mobile release is configured in `versions.json`.

## 0.1.3 maintenance

- Organize translations, feature mappings and protocol documentation. Keep the existing desktop feature set.
- Exercise builds and rollback on Windows and Linux, then compare shared output in CI.
