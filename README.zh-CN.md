# Agent Weave

[英文版](README.md) · Linux x64 预览版 · MIT

让不同智能体接手同一个项目时，都能看到你认可的项目约定。Agent Weave 是面向 [T3 Code](https://github.com/pingdotgg/t3code) 特定桌面版本的非官方补丁，支持简体中文和英文。仓库只提供补丁源码，不包含原版客户端、账号、聊天库或预置的个人记忆。

**切换语言**　打开「记忆管理 → 设置 → 界面语言」。本地服务会保存选择，补丁界面、额度卡片和记忆提示模板会随之切换。已有笔记、项目名称和 T3 原生界面保持原样。

[接入 Qoder](#接入-qoder) · [安装补丁](#安装) · [数据边界](#数据边界)

## 补丁效果

以下示意图使用虚构项目和模拟额度。为演示记忆功能，示例中已开启自动记录和自动加载。

**项目记忆**　选中「开发文档」后，可以看到置顶的排版规则和当前任务。关于 PDF 导出的技术决策还在等待确认。

![记忆管理中选中了「开发文档」，三张记忆卡片分别显示版本、自动提供次数和确认状态](docs/images/zh-CN/project-memory.png)

<details>
<summary>展开查看新智能体接手时会加载哪些记忆</summary>

提问「继续完善文档导出，接下来需要测试什么？」时，本地预览选中了两条记忆，其中一条提醒接手的智能体为重复标题补充锚点测试。待确认的 PDF 导出决策没有进入上下文。预览过程不调用模型。

![深色模式下的加载预览，命中排版规则和当前任务两条记忆，合计约 257 个词元](docs/images/zh-CN/context-preview.png)

</details>

**项目拖拽与额度**　蓝线标出松开鼠标后「阅读笔记」将插入的位置。点击左下角的额度卡片，可以查看各资源池的余额和重置时间。「示例接口」和「文档服务」演示如何显示自定义 JSON 数据源。

![侧栏中正把「阅读笔记」拖到「界面组件」上方，右侧展开了四个示例数据源的额度卡片](docs/images/zh-CN/sidebar-quotas.png)

## 用一个项目试用

1. 安装后在左下角打开「记忆管理」，选一个测试项目，新增一条无敏感信息的规则，例如「示例代码统一使用四空格缩进」。
2. 在设置中开启「自动加载与按需查询」，用预览检查相关问题会带上哪些记录。选中内容会随问题一起发给当前模型。
3. 切换智能体后，检查加载详情。系统按项目、会话和记录版本去重，同一会话的下一轮可能没有新增内容。
4. 在 T3 把项目排序设为手动，用鼠标拖动侧栏项目标题，到插入线处松开。额度卡片需要另行启用数据源。

## 安装

只支持 **Linux x64 桌面版 0.1.15 的特定构建**。请使用可信来源、自己拥有且可写的解包副本。正在运行的 AppImage 挂载点只读。不要使用 root，也不要跳过哈希检查。即使版本号相同，重新打包后也可能不兼容。

支持的原始 `resources/app.asar` 的 SHA-256 为

```text
88ccd374d1c2edd27ff44a2f123f86e6095775698c90b9fb4b09e56422b1b8ef
```

已测试 Python 3.8、具备 FTS5 和 JSON1 的 SQLite、Node.js 24。无需安装 npm 依赖。先启动一次原版生成 v2 数据库，然后彻底退出桌面端，备份程序和个人数据。在补丁源码目录执行以下命令，先替换两个示例路径。`check` 只在临时目录构建和验证。

```sh
APP="/path/to/extracted/resources/app.asar"
DB="/path/to/userdata/statev2.sqlite"
python3 weave.py check "$APP"
python3 weave.py install "$APP" --db "$DB"
python3 "$HOME/.agent-weave/service/memoryd.py"
```

保持终端运行，打开刚刚打过补丁的桌面副本。开启按需查询后，也可在项目根目录使用 `~/.agent-weave/service/recall "关键词"`。

如需登录后自动启动，先用 Ctrl+C 结束前台服务，再执行以下命令。请确保用户服务的 PATH 能找到 Python 和选用的 CLI。

```sh
mkdir -p ~/.config/systemd/user
cp agent-weave.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now agent-weave.service
```

## 接入 Qoder

T3 可以通过 [ACP 协议](https://docs.qoder.com/cli/acp)把 Qoder 作为本地智能体接入。这项功能可以单独使用。安装补丁时的 `--qoder` 参数只负责查询额度。

1. 在运行 T3 提供方的电脑上安装 [Qoder 中国版命令行工具](https://qoder.com.cn/cli)，使用自己的账号登录。在本仓库根目录运行以下命令。

   ```sh
   qoderclicn login
   python3 tools/qoder_acp.py --check
   ```

2. 打开 T3「设置 → 提供方 → 添加提供方 → 显示更多」，选择本地 ACP 命令。请确保选择的运行环境与安装命令行工具的环境一致。
3. 可执行文件填写工具输出的 `commandPath` 绝对路径。将 `commandArgs` 里的每一项按顺序单独添加为一个参数。默认配置只需添加 `--acp`。无需填写账号密码或令牌。进入下一步，将实例命名为 Qoder 并添加。
4. 在测试项目中选择 Qoder，发送一句简短问题验证模型访问权限。这一步可能消耗额度。需要共享项目记忆时，再开启「自动加载与按需查询」。

[接入工具源码](tools/qoder_acp.py)用于生成表单填写示例，不会改写 T3 设置。加上 `--check` 后，工具会启动命令行客户端并检查 ACP 握手，不创建对话，也不向模型发送问题。握手成功只能确认协议可用，无法确认套餐权限。输出包含本机路径，请勿公开。

<details>
<summary>其他版本、独立账号与排错</summary>

- 默认命令已在中国版 1.1.109 上验证。若使用其他支持 ACP 的版本，可通过 `--cli` 指定命令名或绝对路径。例如可执行文件名为 `qoder` 时，运行 `python3 tools/qoder_acp.py --cli qoder --check`。
- 如需添加第二个独立实例，请先确认客户端支持 `--config-dir`，再用独立目录登录。把工具输出的三个参数分行填入 T3。补丁的可选额度查询仍读取中国版默认账号。

  ```sh
  profile="$HOME/.qoder-profile-b"
  mkdir -p -m 700 "$profile"
  qoderclicn --config-dir "$profile" login
  python3 tools/qoder_acp.py --config-dir "$profile" --check
  ```

- 去掉 `--check` 可只生成配置。若握手超时，请核对可执行文件，确认在相同系统用户和配置目录下完成登录，并核对版本是否支持 ACP。如果能对话但看不到额度，请检查额度查询开关和用户服务的命令搜索路径。

</details>

## 选配功能

以下参数按需加在安装命令末尾，默认全部关闭。

| 参数 | 作用 |
| --- | --- |
| `--markers` | 为主目录下符合条件的项目写入 `.agent-project-id`，通过 UUID 识别目录改名或迁移。建议让 Git 忽略该文件。复制项目时注意分配独立标识。 |
| `--documents` | 配合标识和自动记录，在本机索引项目里部分 Markdown 文件的片段，包括 README、STATUS 和进度文档。 |
| `--codex` | 通过已登录的 Codex CLI 查询限额。 |
| `--qoder` | 在单独的工作目录调用已登录的 Qoder 中国版 CLI 查询用量。需安装 Python 的 pexpect 包。遇到信任提示或输出格式变化时可能无法获取。 |

启用的 CLI 数据源约每三分钟查询一次，可能访问相应服务商。界面刷新时读取本地快照。其他数据源可自行写入仅当前用户可读的 `~/.agent-weave/quotas.json`，将示例中的 `0` 换成快照的 Unix 秒时间戳。请勿写入认证信息。

```json
[{"label":"示例","at":0,"meters":[{"name":"每日","cap":100,"left":75,"unit":"%"}]}]
```

单位支持 `%`（上限 100）、`USD` 和 `credits`。每个额度项可选填 `reset`，单位也是 Unix 秒。

## 数据边界

- 服务以只读方式打开 T3 数据库，同步项目名与路径。记忆数据库、Markdown 导出、日志和备份保存在 `~/.agent-weave`。本机通过 Unix 套接字通信。同一系统用户的其他进程可以读到这些数据，补丁没有另行加密。
- 默认关闭自动记录、加载和跨项目检索。即使关闭加载，本机服务仍可能收到问题片段来判断是否需要处理。开启自动记录后会处理后续完成的任务，增量索引对话片段。没有提供导入其他客户端账号或历史库的功能。
- 加载后，选中的记录会进入模型上下文。映射模式和标识模式的预算分别约为 500 和 1,500 个词元，仅用作估算。历史内容可能过时或含有不可信指令，敏感词过滤也可能漏检。请勿存放密码、令牌或不允许发给模型的材料。
- 暂停后停止新的记忆加载。已发给模型的内容、来源文件、原对话、搜索索引和备份可能仍然存在。补丁不添加遥测，T3 和所选 CLI 仍按各自的数据政策工作。

## 恢复与测试

完全退出桌面端，停止前台进程。若使用用户服务，执行 `systemctl --user disable --now agent-weave.service`。再从源码目录执行 `python3 weave.py uninstall`。程序核对备份和已安装文件的哈希后恢复原版，遇到其他版本会拒绝覆盖。记忆、设置、用户服务文件和项目标识会保留。复用数据重新安装时需保持数据库路径和标识模式一致。

```sh
python3 tools/test_qoder_acp.py
python3 src/test_quota.py
python3 src/verify.py
python3 src/bench.py
python3 test_install.py "$APP"
```

最后一项需要未修改的受支持原版文件。测试使用临时目录和模拟数据，涵盖多智能体切换、重复加载、跨项目隔离、暂停、安装和还原。拒绝未知文件和拒绝覆盖其他版本是预期结果。测试不会启动真实图形桌面或请求真实账号额度。

采用 [MIT 许可证](LICENSE)，保留原始代码定位片段的上游署名。项目与 T3 官方无隶属关系。参见[上游商标政策](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md)。
