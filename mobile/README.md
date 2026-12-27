# AgentWeave Android

[下载签名 APK / Download APK](https://github.com/E-blueee/agent-weave/releases) · [Build and release guide](android/README.md)

## 安装与更新

- ARM64 Android，应用名 `AgentWeave`，包名 `com.t3tools.t3code.preview`。在 GitHub Releases 选择最新正式版的 `agent_weave-…-arm64.apk`。升级时直接覆盖安装以保留配对，签名不同的包不能覆盖。
- 可直接覆盖升级到 [0.3.3-p19](https://github.com/E-blueee/agent-weave/releases/tag/android-0.3.3-p19)。若旧版内更新时系统提示已安装相同版本，请用浏览器下载该版本的 APK 后打开，无需卸载。p18 起，启动时会清理应用缓存中已安装的包，保留待装新版和断点续传文件。浏览器下载的文件由你管理。
- p11 起进入「设置 → 关于 → 手机端更新 → 检查更新」。手机直接读取 GitHub 的最近 100 个 Release，选择构建号最高的正式 Android 包。无需登录 GitHub 或连接电脑。p10 及以前只会询问配对电脑，请先从 GitHub 手动覆盖升级一次。
- 后续即使显示版本从 `2.5.0-p14` 变为 `0.3.0`，仍按构建号递增升级。例如更新页显示 `0.3.0-p15`，安装后「关于」显示 `0.3.0`。预发布版需手动安装。
- 升级到 p19 仍需下载一次整包。此后若有匹配补丁，应用会优先下载增量包，用手机上已安装的 APK 合成完整安装包，无需保留历史下载。跨版本或补丁不可用时会自动下载整包，流量受限时可点「停止」。手动安装只需下载 `.apk`，无需打开 `.awd`。
- 下载支持断点续传，校验大小、SHA-256、包名、版本递增及签名。首次安装可能需要允许当前应用安装 APK，返回后点「安装更新」，由系统请求确认。
- 访问电脑资源仍需配对。开启「后台保持连接」后，连接期间会显示常驻通知。设备断网、系统休眠或应用被强制停止时仍可能断线。
- p14 在登录后的设置首页显示可选的 GitHub Star 提示，每版最多一次，5 秒自动关闭。Android 12 及以上同时虚化标题、列表与导航栏。选择「不再提醒」会跨版本生效，仍可在「关于」中手动访问项目。

## Install and update

Install the latest signed ARM64 APK from GitHub Releases over the existing app to keep your pairings. On p11 and later use **Settings → About → Android updates → Check for updates**. For p10 and earlier, upgrade manually once. Updates require access to GitHub but no account or paired desktop. Access to desktop resources still requires pairing. The optional Star prompt appears only on the signed-in Settings page.

Install [0.3.3-p19](https://github.com/E-blueee/agent-weave/releases/tag/android-0.3.3-p19) over the existing app. If the installer reports the same version when updating from an older build, download the APK in a browser and open it. Since p18, the app removes installed packages from its private cache and preserves pending upgrades, resumable transfers and browser downloads. Updates follow the Android build number. For example, p14 can discover a stable build labeled `0.3.0-p15` and show `0.3.0` in About after installation. Prereleases require manual installation.

Upgrading to p19 requires one full download. Later, a matching patch can rebuild the signed APK from the installed app. You can delete previous downloads. Missing or invalid patches fall back to the full download. Tap Stop to pause. For manual installs choose the `.apk` file and ignore `.awd`.

**Source history** · The p11, p12 and p14 APKs shipped before their source was integrated here. Their original release tags point to older source snapshots. This directory contains the p14 implementation and updated build tools. Subsequent releases must identify the public source commit in the signed APK.

**历史标签** · p11、p12、p14 安装包早于本次源码整合发布，旧标签的源代码快照仍是旧版。从 p15 开始，签名包记录对应的公开源码提交。

## 手机端 Agent 剩余额度

适用 T3 Code 0.1.15 和 Android 预览版 2.5.0。电脑安装 AgentWeave 后正常重启，手机在「用量 → 限制」顶部查看，可用原有环境筛选器选择电脑。T3 的原生订阅限制、费用和 token 统计保留。此功能不传输记忆数据。

## 数据流

- 电脑主进程每 30 秒读取现有额度缓存。按当前启动实例使用独立私有目录，原子写入额度投影，正常退出时清理。文件中仅含额度来源显示名称、额度窗口、剩余量、上限、单位、时间及有限状态。来源名称会展示给有权查看诊断的设备，请勿用个人信息命名。
- 已配对设备使用原有受 diagnostics:read 保护的 server.getUsageSummary，增加可选 agentQuotaOnly 和 agentQuotaJson。仅请求额度时在读取普通统计前直接返回缓存。无需新的监听端口或移动端供应商凭据。旧请求保持原状。老服务器缺少返回字段时提示升级。
- 手机仅在打开该页面且应用处于前台时订阅，约 60 秒读一次，可按电脑手动刷新。刷新只取电脑最近一次缓存，不强制访问供应商。缓存文件超过 120 秒视为不可用，来源报告过期或单项采样超过 8 分钟标记旧数据。
- Windows 和 Linux 使用同一个公共补丁。新版本上游的编译产物发生变更时，必须核对服务端代码及权限映射，再更新指纹。勿跳过匹配检查。

## 开发验证

在仓库根目录运行以下命令。移动端使用一次性上游源码副本，保留现有签名和构建配置。构建与分发文件均放在仓库之外。

~~~sh
node test_mobile_quota.cjs
python3 -B test_portable.py
python3 -B test_parity.py /path/to/extracted-linux-app
python3 -B mobile/shared/apply.py /path/to/disposable-t3-source
~~~

按现有 Android 预览版流程构建，使用同一预览版密钥签名。用隔离的桌面实例验证配对设备的诊断权限、筛选、金额、刷新、不可用状态。不要连接生产数据库执行测试。

## Android 聊天首页

- 从 0.3.0（p15）起，在「按项目查看」中长按对话，选择上移或下移。首页和侧栏都使用对话所属电脑保存的排序。已配对的 Windows、Linux 端升级到 0.3.0 即可同步。移动前请保持连接并确认有对话操作权限。
- In 0.3.0 (build 15), long-press an active conversation in a project to move it up or down. Both the home page and the drawer use the same order as paired desktops on 0.3.0.

2.5.0-p5 默认按项目显示。列表切换移至聊天首页右上角的漏斗菜单，选择「切换到列表」或「按项目查看」。该菜单和「设置 → 实验功能 → 简洁侧边栏（按项目分组）」共用本机偏好，升级保留先前明确选择的视图。

- 顶部「全部」和各台已启用电脑的按钮共用原有环境筛选，长按查看完整设备名与连接状态。简称取手机端设备名的前四个字符，重名时附序号。绿色表示已连接，橙色表示连接中，灰色表示未连接。设备较多时可横向滚动。筛选使用环境 ID，切换时取消项目筛选，其余视图偏好不变。
- 多台设备时，项目旁显示来源简称。跨设备合并的项目显示设备数量。点项目名可折叠，在有权限时使用加号新建对话。「全部收起」和「全部展开」仅修改当前筛选范围内可见的项目。
- 置顶对话、稍后处理、已搞定和搜索保留原行为。项目按手机端最近活动排列。切换设备只筛选视图，不迁移对话、文件或运行中的任务。

在仓库根目录运行以下命令可测试两种视图和不同筛选范围下的展开状态。参数传入本地 TypeScript 模块目录的绝对路径。

~~~sh
node mobile/android/test_project_view.cjs /path/to/node_modules/typescript
~~~

## 旧版兼容

p10 及以前的桌面分发协议、`publish.py` 和分块传输测试仅为兼容旧客户端保留。新版下载与发布步骤见 [Android 构建说明](android/README.md)。版本记录在根目录 `versions.json` 的 `androidSource` 中，`android` 为旧电脑分发项。

## Android 2.5.0-p7

旧版电脑分发路径中，p6 支持暂停、最多五次失败重试及同一电脑同一安装包的断点续传。从 p7 开始最多预取三个分块，按原顺序写入。读取失败时退回单块传输，成功后逐步恢复并行。签名、摘要、软件包和版本校验保留。

重连初期缩短前两次短暂故障后的等待，持续故障维持原有退避。点选处于重试等待的设备可以提前重试，四秒内重复点按只触发一次。处于审批、已连接或被禁用的设备不会被该动作强制重连。多台设备同时恢复时，项目列表首次合并等待窗口调为 300 毫秒，补齐窗口调为 750 毫秒。实际建连仍取决于网络和设备状态。

## Android 2.5.0-p8 · 实验监控

在「用量 → 限制 → 实验监控」点「查看」，选择已连接且配置过实验监控的电脑。电脑端需安装配套版本并重启 T3。关闭电脑端独立监控窗口不会终止采集，退出 T3 后手机需要等这台电脑的 T3 再次上线。

- 实时页每 15 秒读取一次桌面快照，展示 GPU、显存、个人训练进度和最近一段曲线。数据延迟时显示快照时间。收起、切走或进入后台后暂停轮询。
- 历史页默认隐藏未收藏的短实验，支持搜索、按需展开和切换指标。长曲线按区间保留极值和首尾，原始曲线仍在电脑端。
- 权限沿用已配对设备的 diagnostics:read。授权设备可查看实验名称、指标和状态。手机不会直接连接 SSH，不提供实验控制、文件读取或写入收藏的接口，也不返回原始日志、命令和连接凭据。

## Android 2.5.0-p9 · PowerPoint 预览

在项目文件树、对话文件链接或聊天附件中打开 .pptx。支持上下滚动、上一页和下一页、双指缩放、显示或隐藏演讲者备注。预览为静态画面，系统分享功能保留。

- 复用 T3 原有的授权文件下载通道。Android 在应用缓存中创建预览副本，离开预览时释放。工作区文件仍需要对应设备的文件读取权限。
- 预览组件在本机运行，WebView 只接收临时文稿和内置资源。不会把文稿传到在线 Office 服务。内置字体包含简体中文，未嵌入的特殊字体可能发生替换。
- 支持完整、未加密的 PPTX，最多 64 MiB、500 张幻灯片、12,000 个压缩包条目，解压后合计最多 256 MiB。实际传输还受 T3 原有文件大小限制。旧版 .ppt、动画和视频播放不在支持范围内。
- 在隔离构建目录先应用 apply.py 和 android/apply_android.py。打包会校验原版 T3 Code 0.1.15 的 ASAR 和 LICENSE，再提取本地渲染依赖及许可。运行 test_pptx.cjs 时传入 jsdom 模块目录可检查翻页、懒加载、备注、资源释放及错误提示。

## Android 2.5.0-p10 · 与原版整合

- 在「用量 → 限制」下拉，原版照常刷新，定制面板同时重读电脑快照和展开的监控。额度快照按设备展示，不能与下方原生账号额度相加。切去聊天等其他标签后停止定时刷新，返回时保留展开状态。
- 在聊天首页再次点击当前电脑可尝试重连，保留已选项目。换到另一台电脑才清空项目筛选。项目视图中「工作中」分区开关显示为不可用，切回列表会恢复先前的设置。
- 「关于」统一显示 Android 实际安装的版本号。当时的 p10 通过配对电脑更新，PPTX 识别复用原版 Office 分类，并兼容被误标为 ZIP 的幻灯片。
- 在「设置 → 环境」中，单台电脑重试时间无效时仅略过该时间，保留其他电脑和故障详情。
- 增量构建已跟踪共享连接逻辑和协议源码。修改这些文件后应确认 Gradle 重新执行 `createBundleReleaseJsAndAssets`，再校验安装包。
