# CFSM Persona 5 Theme

为 **CF-Server-Monitor** 开发的 **Persona 5（女神异闻录 5 / 心之怪盗团）** 风格第三方 Vue 3 + Vite 主题，严格遵循 `AGENTS.md` 中的 D1 消耗铁律与安全鉴权规范。

## 特性概览

- **Persona 5 皇家版** 支持十位怪盗团成员、三套内置背景、卡片特写和自定义立绘。站点配置的背景图优先，明暗模式和中英文跟随后台设置。
- **零 D1 额度浪费**：
  - `GET /api/config` 全生命周期仅请求一次并缓存在内存中。
  - 首页仅请求一次 `GET /api/servers`，所有实时刷新走 `wss /api/ws?subscribe=all`（按 1 秒节流批量合并渲染，等宽数字避免抖动）。
  - 首页卡片三网延迟/丢包小图严格复用 `servers[].ping` / `servers[].loss` 窗口数组，绝不逐台查历史。
  - 详情页 `/#/server/:id` 仅调用 `GET /api/server` + `GET /api/history/all?id=&hours=0.167` + `wss /api/ws?subscribe=<id>`，历史曲线与延迟/丢包全部复用该接口。
  - 支持 `visibilitychange` 隐藏断链止损、指数退避重连、`frontend_ws_timeout_minutes` 超时提示、多 `apiBase` 隔离订阅。
- **主题个性化配置**：通过 `POST /api/theme_options` 持久化 P5 默认背景、领衔角色立绘、自定义同人图 URL、立绘显示开关、布局模式（卡片/列表）、主题强调色（Joker 猩红 / Royal 曜金 / Velvet 天鹅绒蓝 / Oracle 赛博青）、卡片密度、漫画网点纹理等选项。

## 封面与服务器角色

首页封面使用管理员保存的角色，未配置或角色 ID 无效时使用 **Joker（雨宫莲）**。封面下沿的三层波浪以不同速度循环，开启系统的「减少动态效果」后会保持静止。

**服务器立绘**　前十台可见服务器各用一位不同的怪盗，超过十台后按同一顺序循环。分组、搜索、布局切换和实时指标更新不改变角色。点击卡片后，详情页沿用该卡片的怪盗。如果多个节点分到同一角色，主题会在本地错开，并用详情链接中的 `thief` 参数保留调整结果，无需额外查询服务器列表。

**临时切换**　启用角色立绘时，所有人都可以点首页封面右下角的左右箭头轮换，也可以点角色代号直接从十人中选择。临时选择仅保留在当前页面内存中，进入详情再返回仍然有效。切换不会写入后台或浏览器存储。刷新页面或在选人面板点击「恢复站点默认」即可还原。

**永久保存**　管理员通过 `/admin#/admin` 登录后，返回主题页打开「主题设置 → 封面角色」。可以直接选人或点「采用当前预览」，再点「保存到服务端」。保存成功后，其他访客下次加载首页时会看到新的默认封面。取消或保存失败不会更改站点默认值。保存内置角色会停用自定义封面并保留图片地址。

| 成员 | 代号 | 成员 | 代号 |
| --- | --- | --- | --- |
| 雨宫莲 | Joker | 坂本龙司 | Skull |
| 高卷杏 | Panther | 摩尔加纳 | Mona |
| 喜多川祐介 | Fox | 明智吾郎 | Crow |
| 新岛真 | Queen | 奥村春 | Noir |
| 佐仓双叶 | Oracle | 芳泽霞 | Violet |

角色代号的小写形式对应 `theme_options.heroCharacter`，例如默认使用 `joker`，佐仓双叶使用 `oracle`。当 `/api/config` 返回 `authorization: true` 时显示主题设置入口。

封面和角色图集来自 [Vexingly3865/blog](https://github.com/Vexingly3865/blog/tree/4c6a5b3ab6f58d6c62645710f38211c85f9018c5/public/Images/persona5)，保留[原项目许可](src/assets/p5/print/LICENSE)。奥村春插画取自 [P5R Wiki · 奥村春](https://wiki.biligame.com/p5r/奥村春)。Persona 5 Royal 及相关角色、图像的权利归各自权利人所有（© ATLUS / SEGA）。发布前请确认素材使用权限。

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
