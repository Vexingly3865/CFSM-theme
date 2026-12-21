# CFSM Persona 5 主题 · 双端交接快照

> 最后更新于 2026-12-21 14:20（北京时间，Antigravity）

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
| 月流量 | `src/utils/traffic.js`（用量、剩余、重置日、超量百分比计算），首页卡片/列表 `.p5-card-quota` 区块，详情页 `.p5-quota` 面板 |
| 测试与发布 | `test/`、[发布工作流](../.github/workflows/build-pages.yml) 和 `compat/` 下的 Worker 兼容补丁 |

## 3. 最近进度与验证

- 2026-12-21，Antigravity 将全部 9 位低清内置背景图升级为独立高清 WebP 并优化为原生 `<img>` 渲染，推送 `main` 发布。
  - **独立高清背景图**：新增 `src/assets/p5/print/wall-{joker,panther,skull,mona,fox,queen,oracle,crow,violet}.webp`（16:9 为 `2016×1134`、3:2 为 `1872×1248`，单张约 293–391 KB，按当前角色按需加载；移除旧的 `hero-tech.webp`）；节点卡片小立绘继续沿用轻量 `persona5-atlas-01..03.webp`，奥村春沿用 3K `noir.webp`。
  - **消除 SVG 降采样**：`PageBackdrop.vue` 与 `wall.css` 将背景图从 `<svg><image>` 改为原生 `<img class="p5-wall-img">`，通过百分比定位兼容 `noir.webp` 子画幅裁切并保持原有眼部焦点与镜像规则。
  - **验证结果**：`node --test` 45 项全部通过（含 `test/characters.test.js` 十角色画幅与焦点断言），`npm.cmd run build` 成功；浏览器实测桌面（1440×900）与手机（390×844）下 Joker / Panther / Oracle / Noir / Violet 的清晰度、画幅比例与定位，0 报错、0 溢出。
- 2026-12-21，Antigravity 将首页工具栏搜索框、快捷键 `/`、布局切换器与筛选条改造成 Persona 5 `-14°` 斜切剪纸风格，并推送 `main` 发布（`7169394`，`dist` 为 `7db9b9d`，Actions `#50732731301` 成功）。
  - 修改 `src/styles/dashboard.css`：`.p5-search-wrap` 与 `.p5-layout-switch` 改用 `::before` 的 `-14deg` 平行四边形剪纸轮廓（黑底、白边、硬偏移阴影），内部 `kbd` 改为白底斜切徽章，布局切换按钮倾角对齐 `-14deg` 并带白色偏移影；清除内部 `<input>` 的直角 `:focus-visible` 轮廓，由外层斜切边框承担聚焦高亮。
  - 验证结果：`node --test` 45 项通过，`npm.cmd run build` 成功；浏览器核验桌面（1280px）和手机（390px）单行排布、聚焦高亮、网格/列表切换态，0 控制台错误、0 横向溢出。
- 2026-12-21，Antigravity 在首页怪盗卡片与战术列表新增到期时间展示，并移除卡片上的 IPv4、IPv6 与 Swap，推送 `main` 发布（`2fce8ed`，`dist` 为 `278652f`，Actions `#50732010594` 成功）。
  - **到期时间展示**：`src/utils/billing.js` 新增 `describeExpiry`（支持正常日期、7 天内临期橙色提示、过期红色提示、超长期省略天数与非法/空值处理）；怪盗卡片（网格模式）在底部 `.p5-card-meta` 展示到期日期、剩余/过期天数与自动续费图标（与地区及管理员开启时的收购价/溢价标签共存换行，不遮挡右下角箭头）；战术列表（紧凑模式）在左侧身份区标题下方展示 `.p5-compact-expiry`（桌面和移动端均可见）。
  - **精简信息**：从 `ServerCard.vue` 移除 IPv4、IPv6、Swap 展示（详情页规格区保留不变）。
  - **验证结果**：`node --test` 45 项全部通过（`test/assets.test.js` 新增到期状态分类用例），`npm.cmd run build` 成功；本地预览服在浏览器核验桌面（1280px）和手机（390px）下的怪盗卡片与战术列表（含正常/临期/过期/无到期日及钱包开关开启态），0 控制台错误、0 横向溢出。
- 2026-12-17，Antigravity 改造价格与资产/溢价的管理员切换按钮与展示，并推送 `main` 发布（`2e50601`，`dist` 为 `95a620f`，Actions `#50007875991` 成功）。
  - **管理员页头开关**（`P5Header.vue` + `useConfig.js`）：仅已登录管理员（`sysConfig.authorization === true`）在页头「主题设置」旁看到钱包切换按钮（「显示/隐藏价格与资产」），游客无此按钮且始终不展示价格/资产、不请求 Frankfurter 汇率。按钮默认关闭（防录屏截屏，仅存内存、刷新恢复关闭），点击高亮后在首页与详情页即时展开价格、收购价、溢价与首页「节点资产 / 编辑资产」面板（不受后台 `show_price` 关闭限制）。
  - **收购价与溢价直出**：首页卡片底部（网格模式）展示 `购 ¥xxx` 与红/绿 `溢 +¥xx` / `折 −¥xx` 标签；节点详情页规格区展示「收购价（含日期）」与「收购溢价（含溢价月摊）」；「资产明细」每行补充直接展示「收购价（含日期）」，编辑资产设置页移除已冗余的「向访客显示资产明细」开关。
  - **验证结果**：`node --test` 44 项全部通过（新增 `showBilling`/`toggleAdminBilling` 与登录态价格断言），`npm.cmd run build` 成功；本地双端口预览服（`4178` 游客+`show_price=true`、`4179` 管理员+`show_price=false`）在浏览器实测游客无按钮零露出、管理员默认隐藏 → 点击开启首页展开 → 跳转详情保持开启 → 详情页再次点击即时隐藏，0 控制台错误、0 排版溢出。
- 2026-12-17，Antigravity 新增服务器月流量配额展示并推送 `main` 发布（`d6f2f1d`，`dist` 为 `5e33961`，Actions `#50001226206` 成功）。
  - **首页卡片与紧凑列表**（`ServerCard.vue`）：在网速/运行时间下方新增 `.p5-card-quota` 区块，直接展示月流量进度条（≥80% 橙色预警、≥100% 红色超量，数字保留真实超量百分比）、已用/上限、剩余或超出量（不限量时显示「不限量」），以及下次重置日期与剩余天数（`reset_day=0` 显示「不自动重置」），悬停展示完整计费口径与 UTC 00:00 重置提示。
  - **节点详情页**（`ServerDetail.vue`）：在资源 KPI 下方新增 `.p5-quota` 面板，展示计费口径标签、百分比、进度条、已用/总量、剩余（含超出量）、本月上行/下行分量、下次重置日期与剩余天数。
  - **数据来源与额度**：完全复用 `/api/servers`、`/api/server` 与 WS 增量里的 `net_rx_monthly`、`net_tx_monthly`、`traffic_limit`、`traffic_calc_type`、`reset_day`，增量合并时保护静态配额字段不被空值覆盖，未新增任何网络请求。
  - **验证结果**：`node --test` 43 项全部通过（新增 `test/traffic.test.js` 5 项），`npm.cmd run build` 成功；通过本地模拟接口启动 `dist/` 在浏览器实测桌面（1280px）与手机（390px）的网格卡片、紧凑列表、详情页（正常/预警/超量/不限量）、深浅色及中英文，0 控制台错误、0 横向溢出，并修复了超量百分比被截断为 100% 及详情页流量单位单独换行的问题。**未做**真实后端四种鉴权组合复测（本次未改鉴权/请求路径）。
- 本机 PowerShell 执行策略会拦截 `npm.ps1`，请改用 `npm.cmd`。esbuild 的 postinstall 被 npm 跳过，构建不受影响。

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

- 2026-12-21 本次提交包含高清背景图升级改动（新增 9 张 `wall-*.webp`、删除旧 `hero-tech.webp`，修改 `p5Assets.js`、`PageBackdrop.vue`、`wall.css`、本快照与 `DECISIONS.md`），推送后由 GitHub Actions 自动构建追加到 `dist`。用 `git log -1 -- .ai-context/CONTEXT.md` 查看快照对应的提交。
- 两端在同一工作区可以读取未提交的断点。其他克隆需同步 `main` 才能读到已提交的交接记录。归档目录仅在追溯历史时读取。

## 5. 下一步

- 待用户在真实线上站点验收全部角色高清背景图效果。
- 新任务按 [双端规则](../AGENTS.md) 继续，先检查现场再更新断点。
