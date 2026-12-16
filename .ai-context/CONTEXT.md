# CFSM Persona 5 主题 · 双端交接快照

> 最后更新于 2026-12-16 20:28（北京时间，Codex）

## 0. 当前进行中（断点追踪）

- 无。

## 1. 项目与运行环境

- CF-Server-Monitor 的 Persona 5 皇家版第三方主题，使用 Vue 3、Vite、hash 路由。接手先读 [根目录规则](../AGENTS.md) 和 [已确认的决策](DECISIONS.md)，再核对分支、工作区和暂存区。
- 仓库为 `Vexingly3865/CFSM-theme`。`main` 存放主题源码与双端交接记录。最近一次主题代码提交为 `e51dd75`，对应的 `dist` 构建为 `78636c8`。
- CI 使用 Node.js 22。首次安装用 `npm ci`，开发用 `npm run dev`，回归用 `node --test`，构建用 `npm run build`。部署与自测步骤见 [README](../README.md)。

## 2. 核心目录

| 范围 | 入口 |
| --- | --- |
| 页面与路由 | `src/App.vue`、`src/router/index.js`、`src/views/Dashboard.vue`、`src/views/ServerDetail.vue` |
| 总览、卡片和列表 | `src/components/NodeOverview.vue`、`ServerCard.vue`、`SparklineMini.vue`，样式在 `src/styles/dashboard.css` 和 `node-cards.css` |
| 角色主题 | `src/composables/useTheme.js`、`src/utils/p5Assets.js`、`src/utils/serverCharacters.js`、`src/styles/characters.css` 和 `wall.css` |
| 请求与实时数据 | `src/utils/api.js`、`http.js`、`config.js`，以及 `src/composables/useConfig.js`、`useWebSocket.js`、`useServerCardData.js` |
| 资产与汇率 | `src/components/NodeAssets.vue`、`AssetEditor.vue`、`src/utils/assetLedger.js`、`billing.js`、`assetRates.js`、`rateFeed.js` |
| 测试与发布 | `test/`、[发布工作流](../.github/workflows/build-pages.yml) 和 `compat/` 下的 Worker 兼容补丁 |

## 3. 最近进度与验证

- 2026-12-16，Codex 初始化双端互接。根目录追加协作规则，新建当前快照、决策记录和归档目录。原有 CFSM 额度约束保留。
- 以下五次源码提交均为 2026-12-13，按从新到旧排列。
  - `e51dd75` 服务器总览、节点卡片、紧凑列表采用怪盗剪纸风格，适配手机。
  - `9d2ddc1` 详情页整天范围按天显示。
  - `89f49a9` 全屏角色背景、省额度和跨页暂停实时更新。
  - `2ffbc83` 十位怪盗全局主题切换及管理员预览。
  - `b8694e9` 精简选角、线路图表、资产溢价均摊和自动汇率。
- 上次发布通过 38 项回归测试、24 组本地布局检查和四种访问配置的本地联调。验证码服务使用模拟响应。[GitHub Actions 构建](https://github.com/Vexingly3865/CFSM-theme/actions/runs/49119707667)成功，`dist` 文件与当时测试版本一致。未核实线上站点缓存。
- 本次仅提交交接文档，保留全部原有开发规则。已核对文件结构、链接和敏感信息。38 项回归测试及本地兼容版 Worker 的四种鉴权组合复测通过，Turnstile 使用模拟响应。

## 4. Git 状态与注意事项

- 本次提交包含 `AGENTS.md`、`.ai-context/CONTEXT.md`、`.ai-context/DECISIONS.md` 和 `.ai-context/archive/.gitkeep`，无其他待提交改动。用 `git log -1 -- .ai-context/CONTEXT.md` 查看快照对应的提交。
- 两端在同一工作区可以读取未提交的断点。其他克隆需同步 `main` 才能读到已提交的交接记录。归档目录仅在追溯历史时读取。

## 5. 下一步

- 暂无未完成的开发任务。新任务按 [双端规则](../AGENTS.md) 继续，先检查现场再更新断点。
