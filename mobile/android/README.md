# Build AgentWeave for Android

[Install and update / 手机端安装和更新](../README.md)

The Android display name is `AgentWeave`. Use `common/icons/512.png` for the launcher, shortcuts and in-app mark. Keep the transparent launch drawable and zero-duration transition. Show the first themed frame without waiting for cached rows. Keep the package ID, signing key and `agent_weave-` APK filename prefix for upgrades.

1. Use a disposable T3 Code v0.1.15 source tree. Install the upstream dependencies, use the preview variant (`com.t3tools.t3code.preview`) and turn off Expo OTA updates. In `apps/mobile` run Android prebuild. Remove `signingConfig signingConfigs.debug` only from the generated release block, replacing it with `// Offline signing after assembly`.
2. Use a verified Linux T3 Code 0.1.15 installation for the offline PowerPoint viewer. Set `AW_ANDROID_UPSTREAM` to the extracted directory containing `resources/app.asar`. Defaults are `~/.local/opt/agent-weave/upstream-0.1.15`, then `~/.agent-weave-desktop/upstream-0.1.15`.
3. Set `androidSource` in the repository's `versions.json`. Gradle and Expo use `version` as the visible version, e.g. `0.3.0` or `0.3.0-dev.1`. Increase `build` (Android `versionCode`) for every release, including previews. Keep it above 14 and all earlier builds. Apply both overlays to a fresh tree from the same clean AgentWeave commit.

~~~sh
python3 -B mobile/shared/apply.py /path/to/disposable-t3-source
python3 -B mobile/android/apply_android.py /path/to/disposable-t3-source
~~~

4. Run TypeScript checks and assemble the ARM64 release in the patched upstream tree. Keep builds and credentials outside the repository. Sign locally with the existing Android key. Verify upgrade, pairing, background reconnect, update checks and absence of private data. Test with `AW_MOBILE_TREE` set to the patched source root, and `TS` and `JSDOM` set to their installed module paths.

~~~sh
python3 -B tests/preview.py
python3 -B mobile/android/release.py /path/to/agent_weave-x.y.z-pN-arm64.apk /path/to/trusted-previous.apk /path/to/android-sdk/build-tools/37.0.0
~~~

5. The command verifies the APK against the latest trusted build and produces a SHA-256 file offline. Only for an approved public release, append `--publish --notes /path/to/notes.md` using authenticated GitHub CLI. The signed APK's source marker and clean checkout must match the public branch tip. Stable releases use `main`. Versions containing `-dev.` use `dev` and are marked as prereleases for manual installation. The script checks every uploaded asset before publishing the draft. Verify the anonymous download and digest afterwards.

The update feed keeps the `-pN` suffix for p11–p14. For example, version `0.3.0` with build 15 uses tag `android-0.3.0-p15` and file `agent_weave-0.3.0-p15-arm64.apk`. A preview with build 16 would use `android-0.3.1-dev.1-p16` and `agent_weave-0.3.1-dev.1-p16-arm64.apk`. Legacy `x.y.z-pN` labels remain valid when N matches the build. Never move a published tag.

For upgrade testing, cancel installation once, reopen the app, then finish the upgrade. The app uses a different installer URI per build. At startup it removes only recognized APKs at or below the installed build in its private `personal-update` cache. Verify that newer APKs, partial downloads and browser downloads survive.

## 安卓构建与发布

Android 显示名为 `AgentWeave`。桌面图标、快捷方式和应用内标志共用 `common/icons/512.png` 近景图，启动时保留透明占位图，淡出时间为零。主题就绪即显示界面，列表缓存随后加载。为兼容旧版覆盖升级，保留原包名、签名和 APK 文件名前缀 `agent_weave-`。

在一次性的 T3 Code v0.1.15 源码副本中配置预览渠道并关闭 OTA。为离线幻灯片预览准备校验过的 Linux 原版程序。调整 `versions.json` 的 `androidSource`，递增构建号，在同一干净的公开源码提交上执行以上两层补丁。构建 ARM64 APK，在仓库外用原密钥签名，验证覆盖安装、重连和更新。

手机显示 `version`，Android 按 `build` 判断是否升级。正式版和预发布版共用递增的构建号。比如 `0.3.0` 第 15 次构建使用标签 `android-0.3.0-p15` 和文件 `agent_weave-0.3.0-p15-arm64.apk`，保证 p14 可识别。旧版名已有 `-pN` 时不重复追加。

`release.py` 默认离线校验并生成摘要和适用的增量包。经批准发布时追加 `--publish --notes 发布说明.md`。签名 APK 内记录的提交、本地干净检出和公开分支最新提交必须一致。正式版取 `main`，带 `-dev.` 的版本取 `dev` 并标记为预发布，供手动安装。已有标签不能复用。上传后核对匿名下载与摘要。不要上传密钥、个人配置或用户数据。

验收时先取消一次安装，重开应用后再完成升级。每个构建号使用独立的安装地址。应用启动时读取系统已安装的构建号，只清理应用私有 `personal-update` 缓存中可识别的同版及更早的安装包。确认待安装的更高版本、断点续传文件和浏览器下载的文件仍然保留。

### 后台连接验收

在「设置 → 关于」开启后台保持连接。仅在本次使用中成功连接过且仍启用的电脑参与保持。回前台时通过原会话检查响应，保留订阅，最多等待 6 秒。断线后由原连接管理器重试。网络在线时保活会话的单次退避最长 30 秒，网络恢复事件丢失时每 60 秒允许一次离线重试。手动断开、取消配对、授权受阻和关闭开关均不再保持对应连接。划掉应用停止后台服务。

设置 `AW_MOBILE_TREE` 后，`tests/preview.py` 会在临时目录运行上游连接测试和新增的延迟、断网及多设备用例。模拟器或实机验收时，检查 WebSocket 连接编号、收发字节与前台服务。先切后台超过 45 秒并多次返回，再测试断网超过一分钟后留在后台恢复。单看界面最终显示「已连接」无法判断原连接是否保留。

## Android delta updates / Android 增量更新

For stable releases supply the last public, signed ARM64 APK as `previous`. The tool creates and replays an AWD1 patch and includes it only below 80% of the full APK size. Keep the full APK and checksum for legacy clients, skipped releases and recovery. The optional asset is named `agent_weave-X.Y.Z-pN-arm64-from-pM-BASESHA256.awd`. The client checks the base APK and patch hashes, then checks the target against the full release asset, package, build and installed signing identity.

AWD1 is a gzip stream with a header (ASCII AWD1, raw SHA-256 of base and target, byte sizes of base and target) and commands. All integers use four bytes, big endian. Byte 1 copies an offset and length from the installed file, byte 2 supplies a length and literal bytes, byte 0 ends the stream. Files are limited to 240 MiB and at most one million operations. Keep this format compatible with p19. Use a new extension for incompatible changes.

正式版的 `previous` 传上一版正式签名 APK。发布工具生成补丁并逐字节回放，体积低于整包 80% 才随整包发布。补丁文件名包含底包构建号和完整 SHA-256。客户端只对匹配的单 APK 安装应用补丁，失败时自动回退整包。用户主动停止则暂停，保留断点。

Run `python3 -B mobile/android/test_delta.py` and `python3 -B mobile/android/test_release.py`. Compile `test_apk_delta.kt` and `test_update_files.kt` alongside the two updater Kotlin files on the mobile classpath. Run `com.t3tools.t3code.preview.Test_apk_deltaKt` first without arguments, then with the previous APK, target APK and AWD1 patch to verify cross-language reconstruction. Only the compiled classes and Kotlin standard library are needed at runtime.

## Linux build cache maintenance / Linux 构建缓存清理

Run `python3 -B tools/android_cache.py` to preview disposable files under `~/.cache/t3-android-preview/tmp`. A weekly user timer can run the same command with `--apply`. Only recognized Metro entries, Node compile caches and Kotlin daemon logs untouched for 30 days qualify. A busy or locked workspace is skipped. To coordinate with scheduled cleanup, builds can hold a shared lock with `flock -s "$HOME/.cache/t3-android-preview" your-build-command`.

运行 `python3 -B tools/android_cache.py` 预览，用户级定时任务可每周追加 `--apply` 执行清理。只处理上述临时目录中至少 30 天未读写的 Metro 缓存、Node 编译缓存和 Kotlin 守护进程日志。检测到构建占用或目录上锁时会跳过。SDK、Gradle 依赖、源码、签名材料、APK 和模拟器数据均保留。
