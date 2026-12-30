# 测试与开发

以下命令均从仓库根目录运行。实际用户无需安装这些测试依赖。

## 校验和后台测试

开启 Orca Desktop，在 Orca 的 PowerShell 终端执行。

```powershell
$Orca = $env:ORCA_CLI_COMMAND
if (-not $Orca) { $Orca = (Get-Command orca -ErrorAction Stop).Source }
& $Orca plugin validate . --json
& $Orca plugin check . --json
& $Orca plugin test . --json
```

验证版本为 Orca 1.4.324、Node.js 24。后台测试依赖 `node:sqlite` 和 Orca 提供的 `orca/testing`。插件用例涵盖只读查询、会话筛选、工作树激活、空白聊天误判、原会话和轮次校验、并行查询、辅助进程超时与复用、嵌套单元、编辑器卸载后的已读保存、存储冲突、分页和旧数据恢复。SQLite 测试使用内存或独立的临时数据库。仓库根目录的测试命令还可能发现 demo 用例，建议先安装下方浏览器测试依赖。

## 浏览器测试

安装 Node.js 24 和 Chrome 或 Edge。其他 Chromium 可执行文件可以通过 `ZHIWANG_BROWSER` 指定。

```powershell
npm.cmd ci --prefix qa --ignore-scripts
npm.cmd test --prefix qa
```

浏览器用例在独立上下文中运行，默认使用合成数据和内存存储。覆盖读写、批注确认、忽略恢复、汇总连线、嵌套单元、布局、框选、手势、窄屏和多窗口同步。阅读用例还会在定位期间模拟撤销、重新导入、切换画布、取消拖动、手动标记及页面重载。可运行 `node --test --test-name-pattern="^review " qa/ui.e2e.mjs` 单独复查。测试包含随机种子固定的路径采样。性能数字仅用于观察本机表现。

返回画布的用例分别模拟编辑器卸载、跳转回执晚于存储变化、两种通知均丢失、仅恢复可见性、定位确认前返回以及草稿打开时收到更新。实机按[试用检查](../docs/DEPLOYMENT.md#试用检查)核对活动工作树、原聊天、目标消息与原画布。单独看到正文不足以确认已选中目标轮次。

运行 `node --test --test-name-pattern="task|panel|theme" qa/ui.e2e.mjs` 可复查侧栏的键鼠操作、工作区隔离、多级任务日期与编号、主题同步和连线端点、任务保存失败与冲突、编辑器首次打开和复用。实际安装后还需在 Orca 中验证固定入口能打开主编辑器，任务可跨页面保留，侧栏点击标题只定位，点击箭头阅读后再核实原聊天和轮次。

`npm.cmd run preview --prefix qa` 使用合成数据生成 [预览图](../docs/assets/preview.png)。`npm.cmd run icon --prefix qa` 从插件清单的 SVG 路径生成 PNG、标题图标和矢量稿。两个命令会更新仓库中的图片或界面文件。

## 可选的本机集成测试

仅在当前目录已经作为 Orca 开发插件加载时使用。推荐在单独的测试配置中进行，以免遮盖同名正式插件。开发模式会实时执行源码变更。

- `npm.cmd run integration --prefix qa` 通过开发请求读取真实项目和会话，以数量和标识核验渲染。浏览器的测试修改仅保存在内存。
- `npm.cmd run integration --prefix qa -- --navigate` 还会点击其他工作区中的提示词标题，并在结束时尝试切回开始的工作区。需要存在其他可用会话。
- 正式安装版没有开发请求接口。普通用户无需运行本节命令。

在工作副本中运行过浏览器测试后，建议使用干净克隆或版本标签的 ZIP 部署，避免测试依赖混入安装目录。
