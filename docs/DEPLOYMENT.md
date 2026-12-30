# 织网部署指南

适用于织网 1.0.0 至 1.3.0。以下步骤以 Windows、PowerShell 和 Orca Desktop 1.4.324 为例。

1.3.0 沿用 1.2.1 的插件标识、权限和画布格式，可读取旧任务。新增子任务、截止日期和全局主题。升级和回退前均须备份整个插件数据目录。1.2.x 仅识别顶层任务，编辑清单会丢失下级和日期。回退时请配套使用升级前的数据副本，并单独保留新版备份。回退到 1.1.4 后无法查看任务清单。回退到 1.0.0 时请使用升级前的数据副本，旧版无法识别嵌套单元。

| 你的情况 | 建议 |
| --- | --- |
| 已有织网，画布里有批注 | 先看[保留现有画布](#保留现有画布)，无需为访问仓库重新安装 |
| 想免登录下载，或已有 GitHub Desktop | 下载 ZIP 或克隆仓库，按[本地目录安装](#本地目录安装)操作 |
| 已安装命令行 Git，想跟随主分支 | 可以[直接从 GitHub 安装](#直接从-github-安装) |
| 想验证安装或处理错误 | 查看[首次打开](#首次打开)和[常见问题](#常见问题) |

## 安装前

1. 启动 Orca Desktop，至少打开一个本机项目。插件要求 Orca 1.4.324 或更高版本。运行时不需要单独安装 Node.js、数据库或 Web 服务。
2. [hurryinnovation/ZhiWang](https://github.com/hurryinnovation/ZhiWang) 是公开仓库。下载和安装无需 GitHub 账号。首次安装时，Orca 会要求你在本机确认插件权限。
3. 在 Orca 的 PowerShell 终端运行下面的命令。后续代码块沿用同一窗口的 `$Orca` 变量。

```powershell
$Orca = $env:ORCA_CLI_COMMAND
if (-not $Orca) { $Orca = (Get-Command orca -ErrorAction Stop).Source }
& $Orca --version
& $Orca plugin list --json
```

如果找不到 `orca`，请在 Orca 内新开一个终端再试。如果插件系统处于关闭状态，可在 Orca 设置的「插件」页启用。

## 保留现有画布

**不要先卸载插件。** Orca 卸载时会删除相应插件的私有存储。

- `plugin list` 中若已有 `local.zhiwang`，而且能看到原来的批注，请继续使用此标识。仅把源码存入 GitHub 不会改变当前安装。
- 从本地目录安装通常使用 `local.zhiwang`。从 GitHub 安装时会带上仓库发布者名称。不同的插件标识拥有各自的存储，两个安装渠道之间不会自动迁移画布。
- 请以实际返回的 `pluginKey` 为准。如需更换安装渠道，先保留原安装和备份，避免同时启用两份处理 `.zhiwang` 文件的插件。
- 备份时先在界面中确认修改已保存，退出 Orca，再复制当前 Orca 用户数据目录的 `plugins-data/<pluginKey>` 到受保护的本地位置。Windows 默认配置下可以在 `%APPDATA%\orca\plugins-data` 查找。自定义配置请以 `ORCA_USER_DATA_PATH` 为准。备份可能含私人批注和草稿，请勿提交到 Git。
- `织网.zhiwang` 是打开画布的入口。单独备份该文件不会保留批注。跨设备使用还依赖原始 Orca 工作区和消息标识。

## 本地目录安装

### 1. 获取源码

**下载 ZIP**　[下载主分支 ZIP](https://github.com/hurryinnovation/ZhiWang/archive/refs/heads/main.zip)，解压到长期保留的位置。打开解压后的 `ZhiWang-main`，确认能看到 `orca-plugin.json` 和 `src`。安装时选择这一层目录。

**使用 GitHub Desktop**　如果希望以后通过 Pull 获取更新，可选择 **File → Clone repository → URL**，填入下面的地址，选择本地目录并克隆。可参考 [GitHub Desktop 克隆说明](https://docs.github.com/en/desktop/adding-and-cloning-repositories/cloning-and-forking-repositories-from-github-desktop)。

```text
https://github.com/hurryinnovation/ZhiWang.git
```

需要固定版本时可[下载 v1.0.0 ZIP](https://github.com/hurryinnovation/ZhiWang/archive/refs/tags/v1.0.0.zip)。该标签保留了发布时的文档，其中的仓库登录步骤可跳过。最新说明见[在线部署指南](https://github.com/hurryinnovation/ZhiWang/blob/main/docs/DEPLOYMENT.md)。

### 2. 校验并安装

在同一个 PowerShell 窗口中执行，按提示输入克隆或解压后的目录路径。直接输入路径即可，不用加引号。

```powershell
$Project = Read-Host '织网仓库根目录'
Set-Location -LiteralPath $Project
if (-not (Test-Path -LiteralPath '.\orca-plugin.json' -PathType Leaf)) {
    throw '当前目录缺少 orca-plugin.json，请检查解压层级'
}
& $Orca plugin validate . --json
if ($LASTEXITCODE -ne 0) { throw '清单校验失败，请停止安装' }
& $Orca plugin inspect . --json
if ($LASTEXITCODE -ne 0) { throw '无法检查插件，请停止安装' }
& $Orca plugin install . --json
```

若返回 `approval_required`，请按下文的[权限确认](#权限确认)操作。若返回 `ok: true`，直接进入[首次打开](#首次打开)。

## 直接从 GitHub 安装

如果已经从本地目录安装，请跳过本节。首次安装也可以在 Orca 的 PowerShell 终端通过命令行 Git 读取公开主分支。显式指定 `@main`，省略分支可能选中旧标签。请先完成上方[安装前](#安装前)的准备步骤。

```powershell
git ls-remote --exit-code https://github.com/hurryinnovation/ZhiWang.git refs/heads/main
if ($LASTEXITCODE -ne 0) { throw '无法读取主分支，请检查网络和仓库地址，或使用 ZIP 安装' }
& $Orca plugin install 'hurryinnovation/ZhiWang@main' --json
```

如果找不到 `git` 或命令行意外要求登录，直接使用上面的 ZIP 安装流程即可。不要在仓库地址、脚本或聊天消息中填写密码或访问令牌。

## 权限确认

织网包含 `trusted-worker`，在本机以当前用户权限运行 Node.js 代码。第一次安装时可能返回退出码 3 和 `approval_required`。此时 Orca 正在等待确认。

1. 核对来源、插件名称、版本和权限。本地来源应是你刚选择的文件夹，远程来源应是 `hurryinnovation/ZhiWang`。
2. 了解下表中的访问范围。确认信任该版本后，复制 Orca 本次输出里 `error.data.command` 给出的完整命令运行。若终端无法直接识别 `orca`，可把命令开头的 `orca` 换为 `& $Orca`，保留其余参数。
3. 不要沿用旧版本的指纹。若出现 `approval_stale`，重新检查来源和权限，再使用新返回的命令。

| 授权 | 织网的用途 |
| --- | --- |
| `workspace:read` | 枚举本机项目、工作区和当前上下文 |
| `workspace:write` | 用户点击时打开对应工作区、可识别的终端或整页入口。该权限在 Orca 中还允许其他工作区操作 |
| `agent:read` | 读取当前代理信息，接收状态变化 |
| `history:read` | 辅助匹配终端会话的历史元数据 |
| `storage:own` | 保存自定义批注、别名、草稿、连线、工作单元和视野 |

为取得完整的用户提示词，后台还会以只读模式查询本机 `agent-session-domain.db`。它筛选当前会话版本、顶层可见的用户消息，图片和文件使用占位符。该数据库的结构可能随 Orca 版本改变。若读取失败，会尝试 Orca CLI 近期记录并在画布提示。CLI 降级和终端会话每次最多读取最近 100 条记录，工具记录也占额度。织网不会把导入的会话正文上传到 GitHub。

## 首次打开

在 Orca 标签栏选择「＋ → 织网」打开主画布，点击右侧栏的小蜘蛛图标打开任务清单与辅助工具。也可以运行以下命令查看插件标识，然后打开面板。

```powershell
$Installed = (& $Orca plugin list --json | ConvertFrom-Json).result.plugins |
    Where-Object { $_.pluginKey -like '*.zhiwang' }
$Installed | Select-Object pluginKey, name, version, status, needsReconsent
```

下面以本地安装为例。远程安装请将 `$PluginKey` 设为上一步输出的实际值。

```powershell
$PluginKey = 'local.zhiwang'
& $Orca plugin open $PluginKey --panel board --json
```

要从侧栏「打开画布」或点标题定位轮次，请将仓库根目录中的 `织网.zhiwang` 复制到一个本机 Orca 工作区的根目录。已有同名文件时保留原文件即可。若仓库本身已是 Orca 工作区，无需复制。建议只保留一个常用入口。

### 试用检查

- 给任务设置 3 天后截止，子任务设为明天，孙任务设为 7 天后，检查最末一级的日期右侧列出两级编号。调整顶层日期后检查编号提示，再撤销并重开。
- 在侧栏切换四种主题，核对主编辑器跟随、连线端点不偏移，重开后恢复最后选择。

- 在侧栏新增两项任务，勾选其中一项，拖动手柄排序。切换工作区后再返回，检查完成状态与顺序。点轮次标题定位到主画布，确认未读计数不变。
- 点击「导入项目」，切换左上角的工作区。首次导入有用户提示词的会话会生成卡片。
- 点击「未读」展开轮次，点击原生聊天的提示词。确认原聊选中了那条消息，返回画布检查该轮已转为橙色「未批注」且出现「＋」。点「＋」写一条批注，勾选确认输出，再从批注的右侧端口连到另一轮的左侧端口。
- 在工作树 A 的主编辑器中选择工作树 B 的画布，打开 B 的未读轮次。确认选中目标消息后，点 Orca 左上角「返回」。检查活动工作树恢复为 A，画布仍显示 B，刚读的轮次已转为「未批注」，其余轮次和缩放不变。
- 重开面板检查批注和连线。在右侧织网面板选择其他本机 Git 工作树，点击一条已关闭原生聊天的提示词。核对主窗口的工作树、原聊天标签、当前消息和可见正文。再点同一聊天的另一轮编号，确认能在原标签内定位。仅看到空白的 Codex Chat 表明尚未成功。

更多操作见[使用手册](USAGE.md)。

织网 1.3.0 在 Windows 上使用随插件附带的辅助功能适配器。已关闭的历史聊天通过「在工作树中恢复」打开。运行时需能使用本地 Windows PowerShell 和辅助功能，更新前请核对安装来源。

### 返回画布时的同步

按 [Orca 插件编写指南](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md)，切换标签可能卸载编辑器，`panels.post` 也不保证送达。织网在首次载入前订阅 `storage.onDidChange`，载入结束、画布重新可见、窗口恢复焦点或收到 [`workspace.changed`](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-host-api.md#events) 时合并检查当前画布的版本。版本相同就跳过重新导入。有未保存的编辑、对话框或拖动时延后同步。

只有后台确认定位并写入成功，才能凭当前点击的标识补收结果。后台在内存中最多保留 128 条定位凭据，只接受 120 秒内且版本匹配的记录，不保存提示词。迟到的原始响应不会重复修改轮次。

## 更新与回退

1. 先按[保留现有画布](#保留现有画布)备份。通过 GitHub Desktop 本地安装的用户，须先对**实际安装来源目录**执行 Fetch origin / Pull origin。若来源是手动解压的目录，先将该目录的插件源码更新到目标版本。
2. 运行以下命令。`$PluginKey` 沿用「首次打开」中核对的值。本地安装会重新复制原来的来源目录，Git 版本标签安装会检查新版本标签。
3. 如果要求重新授权，请先核对变更。更新后检查状态并打开画布。

```powershell
& $Orca plugin update $PluginKey --json
& $Orca plugin list --json
```

需要回退时，先保留当前数据备份。使用与原安装相同的来源和插件标识，选择以前验证过的版本重新安装。若 Orca 拒绝降级或报告数据版本不兼容，请保留备份并停止写入，避免使用卸载来强制替换。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| GitHub 返回 404 或 `git_auth_failed` | 核对网络、仓库地址和版本标签。命令行访问失败时可直接下载 ZIP，选择本地目录安装。 |
| `plugin_system_disabled` | 在 Orca 设置中启用插件系统。 |
| `pending`、`needsReconsent` 或 `disabled` | 核对插件标识，执行 `& $Orca plugin enable $PluginKey --json`，根据本次权限提示处理。 |
| 画布没有卡片 | 切换到有聊天记录的本机工作区，刷新项目，检查「添加卡片 → 恢复隐藏卡片」。空会话与远程工作区会被跳过。 |
| 看不到原来的批注 | 核对工作区、插件标识及登录的系统用户。先回到原安装查看，避免卸载。 |
| 侧栏无法展开整页 | 使用标签栏「＋ → 织网」，检查 `织网.zhiwang` 是否位于工作区根目录。 |
| 加载失败或历史不完整 | 检查版本和降级提示，运行 `& $Orca plugin logs $PluginKey --json`。分享日志前请移除私人信息。 |

[返回首页](../README.md) · [测试及开发](../qa/README.md)
