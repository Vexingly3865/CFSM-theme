# CFSM Persona 5 Theme

为 **CF-Server-Monitor** 开发的 **Persona 5（女神异闻录 5 / 心之怪盗团）** 风格第三方 Vue 3 + Vite 主题，严格遵循 `AGENTS.md` 中的 D1 消耗铁律与安全鉴权规范。

## 特性概览

- **Persona 5 视觉风格与角色立绘**：内置 3 套 P5 风格背景图（异世界涩谷夜 / 天鹅绒房间 / 怪盗预告信，后台未设置 `background_image` 时生效，后台背景始终优先）与 6 位怪盗团角色立绘（Joker / Oracle / Panther / Queen / Fox / Mona）及怪盗团徽章，覆盖首页主舞台、卡片 Cut-in、详情页档案立绘、预告信弹窗与加载态；同时支持在主题设置中填写自定义同人图 URL。支持暗黑与亮色双模式，跟随后台 `preferred_theme` 与 `default_language`（中/英双语），兼容站点标题、背景图与自定义 Head/Script。
- **零 D1 额度浪费**：
  - `GET /api/config` 全生命周期仅请求一次并缓存在内存中。
  - 首页仅请求一次 `GET /api/servers`，所有实时刷新走 `wss /api/ws?subscribe=all`（按 1 秒节流批量合并渲染，等宽数字避免抖动）。
  - 首页卡片三网延迟/丢包小图严格复用 `servers[].ping` / `servers[].loss` 窗口数组，绝不逐台查历史。
  - 详情页 `/#/server/:id` 仅调用 `GET /api/server` + `GET /api/history/all?id=&hours=0.167` + `wss /api/ws?subscribe=<id>`，历史曲线与延迟/丢包全部复用该接口。
  - 支持 `visibilitychange` 隐藏断链止损、指数退避重连、`frontend_ws_timeout_minutes` 超时提示、多 `apiBase` 隔离订阅。
- **主题个性化配置**：通过 `POST /api/theme_options` 持久化 P5 默认背景、领衔角色立绘、自定义同人图 URL、立绘显示开关、布局模式（卡片/列表）、主题强调色（Joker 猩红 / Royal 曜金 / Velvet 天鹅绒蓝 / Oracle 赛博青）、卡片密度、漫画网点纹理等选项。

## 本地开发与构建

```bash
npm install
npm run dev
npm run build
```

构建产物位于 `dist/`，严格仅包含 `index.html` 与 `assets/`（相对路径引用）。

## GitHub Pages 自动部署说明

仓库已附带 `.github/workflows/build-pages.yml`：

1. 在仓库 **Settings → Secrets and variables → Actions** 中配置需要的运行时 Secrets（不要写进源码）：
   - `API_BASE`（单站或逗号分隔多站 Worker 地址）
   - `TITLE`（可选兜底标题）
   - `BACKGROUND_IMAGE`（可选兜底背景图）
   - `CSP_API` / `CSP_STATIC`（可选 CSP 域名）
2. 在仓库 **Settings → Actions → General → Workflow permissions** 中开启 **Read and write permissions**（`contents: write`）。
3. 推送 `main` / `master` 或手动触发工作流后，构建产物会**追加提交**到 `dist` 分支并保留触发提交的 commit 说明（不会 force push 抹掉历史）。
4. 在 **Settings → Pages** 中将部署源选择为 `dist` 分支根目录。

## 跨域部署提醒

如将本主题部署在独立域名（如 GitHub Pages）并指向后端 Worker，请在**每个 Worker** 上配置 `CORS_ALLOWED_ORIGINS` 环境变量（纯 origin，多个以逗号分隔，例如 `https://yourname.github.io`）。

## 交付前四种鉴权组合自测清单

在后台管理 `/admin#/admin` 分别切换「公开访问」与「Turnstile」开关后，依次验证：

1. **公开站 + Turnstile 关**：匿名直接加载首页与详情页，WS 正常实时推送。
2. **公开站 + Turnstile 开**：首次验证通过后缓存 `turnstile_verified` 并在后续请求通过 `X-Turnstile-Verified` 复用，刷新页面不再反复弹窗验证。
3. **私有站 + Turnstile 关**：未登录时收到 `401` 自动跳转 `/admin#/admin` 登录；登录后同域靠 Cookie `cfsm_auth`、跨域靠 `token=<jwt>` 正常连接 WS。
4. **私有站 + Turnstile 开**：JWT 与 Turnstile 同时生效，`/api/servers`、`/api/server`、`/api/history/all`、`/api/ws` 均正常，`401`/`403` 处理无刷新死循环。
