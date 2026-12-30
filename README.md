<p align="center">
  <img src="icon.png" width="72" height="72" alt="织网的小蜘蛛图标">
</p>

<h1 align="center">织网 · ZhiWang</h1>

<p align="center">把 Orca 的用户提示词、批注和后续任务连成一张可回溯的画布。</p>

<p align="center">
  <a href="https://github.com/hurryinnovation/ZhiWang/archive/refs/heads/main.zip">下载 ZIP</a> ·
  <a href="demo/ar/README.md">AR 眼镜协作演示</a> ·
  <a href="docs/DEPLOYMENT.md">部署指南</a> ·
  <a href="docs/USAGE.md">操作手册</a> ·
  <a href="qa/README.md">测试与开发</a>
</p>

[![AR 眼镜工程样机的七个工作单元，展示光学、结构、电控三路并行设计与复测](docs/assets/ar-collaboration.png)](demo/ar/README.md)

**先试用再安装**　[下载离线 HTML](https://github.com/hurryinnovation/ZhiWang/raw/refs/heads/main/demo/ar/Threadboard.html)，保存后双击打开。点击「回放协作过程」查看 15 位 Agent 如何从 60 个轮次中交付任务，再点「织网画布」编辑 105 条关联。图谱、回放与模拟聊天仅在演示中提供，所有数据均为虚构。

## 第一次使用

**已有 `local.zhiwang` 的用户请保留原安装。** 通过 GitHub 直接安装时，发布者会影响插件标识和私有存储。请先看[更新与数据保留](docs/DEPLOYMENT.md#保留现有画布)。

1. [下载并解压源码 ZIP](https://github.com/hurryinnovation/ZhiWang/archive/refs/heads/main.zip)，或使用 GitHub Desktop 克隆仓库。仓库公开，下载无需登录。
2. 启动 Orca Desktop，按[部署指南](docs/DEPLOYMENT.md#本地目录安装)校验并安装包含 `orca-plugin.json` 的目录。也可用 Git [直接安装主分支](docs/DEPLOYMENT.md#直接从-github-安装)。插件运行无需 npm 安装、编译或额外服务。
3. 在 Orca 主区的标签栏点「＋ → 织网」打开画布。点击右侧栏的小蜘蛛图标管理任务、筛选轮次和编辑近期批注。已配置 `织网.zhiwang` 入口时，点「打开画布」即可从侧栏返回主编辑器。

## 画布上可以做什么

![织网插件画布示例，包含两个工作单元成员、一个独立会话及批注连线](docs/assets/preview.png)

| 操作 | 效果 |
| --- | --- |
| 任务清单 | 按工作区管理多级任务，同级拖动排序。截止日期按剩余天数着色，超出上级期限时列出受影响的任务编号。 |
| 界面主题 | 在主画布或辅助侧栏点调色板，选择深色、浅色、电路或手绘。所有工作区共享选择。 |
| 阅读与批注 | 点击原生聊天的提示词、编号、箭头或收起单元中的输入轮次。确认定位后，蓝色未读转为橙色未批注，点「＋」添加批注后变绿。按住 Alt 点击编号可单独切换阅读状态。闭眼按钮可忽略整轮。 |
| 追踪任务 | 每轮可写多条批注，勾选后产生独立输出，可接到其他卡片或同卡轮次的输入。收起分类后通过汇总端口选线。 |
| 整理会话 | 框选同层卡片和单元继续组合。单元在原画布展开，边界跟随内部卡片变化。分类和忽略筛选可向下同步。 |
| 调整布局 | 支持平移、缩放、搜索、小地图和连线避让。自动布局后可单独恢复上一次手动位置及视野。 |

## 兼容性和数据

- 本版 1.3.0 适用于 Windows 上的 Orca Desktop 1.4.324 及以上版本。只导入本机工作区。GitHub 的 v1.0.0 标签仍对应旧版。
- 织网用受信任的本地进程只读查询 Orca 的会话记录。完整历史依赖 Orca 的内部数据结构，降级到 CLI 时会提示读取范围。
- 任务、画布和批注保存在插件私有存储中。仓库和 `织网.zhiwang` 入口文件不包含个人会话或画布数据。
- Windows 桌面端通过本机 Orca CLI 和 Windows 辅助功能定位原生聊天。聊天已关闭时使用「在工作树中恢复」。只有在原会话确认了目标消息后，点击跳转才会标为已读。具体范围见[使用手册](docs/USAGE.md)。

## 代码导览

| 路径 | 作用 |
| --- | --- |
| [orca-plugin.json](orca-plugin.json) | 插件入口、图标和权限 |
| [src/journal.mjs](src/journal.mjs) · [src/sources.mjs](src/sources.mjs) | 读取原生用户提示词，处理 CLI 降级与工作区跳转 |
| [src/navigation.mjs](src/navigation.mjs) · [src/native-chat.mjs](src/native-chat.mjs) · [src/OrcaChat.cs](src/OrcaChat.cs) | 插件和 HTML 演示共用的聊天恢复与轮次定位 |
| [src/worker.mjs](src/worker.mjs) · [src/model.js](src/model.js) | 消息桥和共享存储，按稳定标识恢复编辑 |
| [src/canvas.js](src/canvas.js) · [src/orca.js](src/orca.js) | 画布操作、连线路由与 Orca 界面 |
| [src/sidebar.js](src/sidebar.js) · [src/sidebar.css](src/sidebar.css) | 任务清单、轮次筛选和批注管理 |
| [src/tasks.js](src/tasks.js) · [src/themes.js](src/themes.js) · [src/themes.css](src/themes.css) | 任务日期与存储校验、全局主题 |
| [src/desktop.mjs](src/desktop.mjs) | 复用 Windows 辅助进程，空闲 60 秒后退出 |
| [demo/ar](demo/ar/) | 离线协作图谱、合成会话和独立 HTML 的生成与测试 |
| [qa](qa/) | 浏览器回归、预览和图标生成脚本 |
