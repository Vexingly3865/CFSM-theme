# CFSM Persona 5 Theme

为 **CF-Server-Monitor** 开发的 **Persona 5（女神异闻录 5 / 心之怪盗团）** 风格第三方 Vue 3 + Vite 主题，严格遵循 `AGENTS.md` 中的 D1 消耗铁律与安全鉴权规范。

## 使用方法

在 CFSM 管理后台选择「主题商店 → 自定义主题 URL」，粘贴 `https://github.com/Vexingly3865/CFSM-theme/tree/dist`。点击「预览」，确认后点击「应用自定义」。如果希望固定版本，可将地址末尾的 `dist` 换成该分支的完整构建提交 ID。

## 特性概览

- **Persona 5 皇家版** 支持十位怪盗团成员。红黑配色、漫画网点、卡片立绘和布局均已预设。站点配置的背景图优先，明暗模式和中英文跟随后台设置。
- **监控数据读取方式**
  - `GET /api/config` 全生命周期仅请求一次并缓存在内存中。
  - 首页仅请求一次 `GET /api/servers`，所有实时刷新走 `wss /api/ws?subscribe=all`（按 1 秒节流批量合并渲染，等宽数字避免抖动）。
  - 首页卡片三网延迟/丢包小图严格复用 `servers[].ping` / `servers[].loss` 窗口数组，绝不逐台查历史。
  - 详情页 `/#/server/:id` 仅调用 `GET /api/server` + `GET /api/history/all?id=&hours=0.167` + `wss /api/ws?subscribe=<id>`，历史曲线与延迟/丢包全部复用该接口。
  - 支持 `visibilitychange` 隐藏断链止损、指数退避重连、`frontend_ws_timeout_minutes` 超时提示、多 `apiBase` 隔离订阅。
- **主题设置** 只选择默认封面角色。旧版主题的自定义立绘、颜色、密度和显示开关不再生效。保存时只修改 `heroCharacter`，保留首次读取的其余配置。首页仍可以临时切换卡片或列表视图。

## 延迟、丢包与节点资产

后台「设置 → 显示选项」决定哪些数据可见。打开公开访问时，访客也能看到开启的项目。

- **首页显示节点详情** 开启后，卡片按线路并排显示延迟柱、丢包色带和最近一次读数。支持电信、联通、移动、BGP 和四个自定义节点。绿色丢包格表示无丢包，橙色表示部分丢包，红色表示全丢或超时。无历史窗口时只显示已有的实时读数。详情页延迟图下方的色带与时间轴对齐，点击图例能单独隐藏某条线路。
- **显示价格和显示到期时间** 分别控制费用和日期。点击封面下的「资产明细」查看账单，支持按名称、默认顺序、到期日、价格、余值、溢价、月摊和真实月均排序。可搜索名称、节点 ID、分组和地区，或只看临期及过期节点。隐藏节点不计入汇总。没有设置价格的节点标为未设置，价格为 `0` 或 `-1` 的节点标为免费。
- **直接访问详情页** 时，若后端没有提供显示开关，页面会隐藏价格与到期信息。从首页点击节点进入详情页时，会沿用该站点提供的显示开关。主题仅控制网页展示，接口返回的内容由后端决定。

### 录入收购价和溢价

管理员通过 `/admin#/admin` 登录后回到首页，进入「资产明细 → 编辑资产」。访客只能查看。右上角齿轮仍只用于选择默认封面。

1. 在「收购记录」里搜索或选中节点，也可以从明细行的铅笔图标直接进入。
2. 选择「按收购价回算」，填人民币实付金额和收购日期。首次录入默认今天。主题根据当前续费价格、账期、到期日和汇率回算收购日余值，实付金额减去该余值就是收购溢价。保存后锁定基准，修改实付金额不会受后续续费或汇率变化影响。主动修改收购日期会重新计算基准。
3. 已知溢价、缺少汇率或没有可靠的历史账单时，选择「直接填溢价」。多付填正数，折价填负数。可以连续编辑多台节点，最后点「保存到站点」。清空金额并保存会删除该节点的收购记录。
4. 若某台节点不应参与统计，勾选「不计入资产」。它的续费和溢价都会退出汇总，原记录保留。在「展示和提醒」也可以按节点名称或 ID 批量忽略，调整资产明细、首页汇总、资产等级和提醒天数。关闭明细后管理员仍能从首页进入编辑。

**公开性提醒**　站点会通过 `/api/config` 返回 `theme_options`。收购价、日期、溢价等保存后可能被读取配置的访客看到。关闭展示只隐藏界面。请只保存允许公开的数据。仅愿公开溢价时可直接填溢价，避免录入实际收购价。

### 费用与汇率口径

- **账单费用**　月、季、半年和年付分别按 30、90、180、365 天计算余值，多年付按年数折算。预付多期按实际剩余天数计，未设置到期日或超长期按一个周期的价格计。已到期节点余值为零，续费月均和年化仍保留。一次性买断只贡献余值。年化支出等于基础月均乘以 12。
- **溢价月摊**　收购日至到期日每 30 天算一个月，不足一个月按一个月计。无到期日或超长期按持有时长计。未填收购日期时只统计溢价，不参与月摊。固定期限的未摊溢价按剩余时间比例递减，到期归零。无确定期限时保留全部溢价。
- **真实月均**　基础月均加溢价月摊。**实际剩余价值**等于账单剩余价值加未摊溢价。免费和缺少汇率的节点也计入已录入的人民币溢价。例如账期 360 天、续费价 600 元、收购时剩余 360 天、实付 720 元，溢价 120 元分 12 个月摊销，基础月均 50 元，真实月均 60 元。
- **自动汇率**　启用价格展示时，首页自动向 [Frankfurter](https://frankfurter.dev/) 获取以美元为基准的参考汇率，折算人民币。浏览器缓存 1 小时，页面处于前台时到期更新，资产明细右上角刷新按钮可跳过缓存。页面所列日期为人民币报价日，报价频率由上游数据源决定。展开「参考汇率」可核对原币小计。
- **请求范围**　资产汇率只向 [Frankfurter 固定地址](https://api.frankfurter.dev/v2/rates?base=USD) 发送匿名 GET。不使用 CFSM 请求封装，不附带登录凭证、Cookie、节点或价格信息。浏览器会向该服务暴露访问者的网络地址和站点来源。若 Worker 另设 CSP，需在 `connect-src` 中允许 `https://api.frankfurter.dev`。
- **离线与手动汇率**　请求超时或失败时先沿用旧缓存，没有缓存时使用[欧洲央行 2026 年 12 月 11 日参考值](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html)。缺少汇率的账单保留原币，人民币合计跳过该账单并提示。管理员可在「编辑资产 → 参考汇率」按每单位外币折合人民币手动覆盖，或粘贴带人民币报价的 Frankfurter 数组或 `{"base":"USD","rates":{"CNY":7,"EUR":0.9}}` 格式的数据。手填值优先，清空后保存即可恢复自动报价。刷新或修改汇率均不会改变已锁定的溢价。
- **提醒**　首页默认提前 7 天提醒，允许 0 至 60 天，设为 0 关闭首页提醒。可对单台节点选择明天提醒、本期不再提醒或恢复本机提醒。到期日改变后重新提醒。资产明细始终可筛出过期和 7 天内到期节点。
- **兼容性**　沿用 [LuminaPlus 的资产计算口径](https://github.com/volcano-1025/CFSM-Theme-LuminaPlus/blob/e336b6076f061e808c82c3a0eee23a08a4517983/src/utils/cost.ts)，读取 `costPremiums` 数值和 `{ amount, paidCny, acquiredAt }` 记录、`costIgnoredNodes` 及 `renewalReminderDays`。主站以节点 ID 为键，其他站点用 `site序号:节点ID` 区分。仅保存站点配置时写入 `/api/theme_options`。同一浏览器同源管理标签页会同步已保存的改动。接口按整份配置写入，请避免多台设备同时编辑。

## 封面与服务器角色

首页封面使用管理员保存的角色，未配置或角色 ID 无效时使用 **Joker（雨宫莲）**。封面下沿的三层波浪以不同速度循环，开启系统的「减少动态效果」后会保持静止。

**服务器立绘**　前十台可见服务器各用一位不同的怪盗，超过十台后按同一顺序循环。分组、搜索、布局切换和实时指标更新不改变角色。点击卡片后，详情页沿用该卡片的怪盗。如果多个节点分到同一角色，主题会在本地错开，并用详情链接中的 `thief` 参数保留调整结果，无需额外查询服务器列表。

**临时切换**　所有人都可以点首页封面右下角的左右箭头轮换，也可以点角色代号直接从十人中选择。临时选择仅保留在当前页面内存中，进入详情再返回仍然有效。切换不会写入后台或浏览器存储。刷新页面或在选人面板点击「恢复站点默认」即可还原。

**永久保存**　管理员通过 `/admin#/admin` 登录后回到首页，点右上角齿轮，选择角色并点击「设为默认」。如果正在临时预览某位角色，设置面板会预选该角色。保存成功后，访客下次刷新会看到新的默认封面。关闭面板或保存失败不会改变站点默认值。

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
npm ci
node --test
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

## Turnstile 兼容性

关闭 Turnstile 时，主题不会加载人机验证组件或发送验证头。开启时，主题只读取一次配置。首次受保护请求成功后，如果 Worker 在响应体返回 `turnstile_verified` 或在响应头返回 `X-Turnstile-Verified`，主题会按后端分别缓存该凭证。跨域 Worker 需允许前端读取该响应头。

本地复测的 [CFSM 2.8.8 Beta3](https://github.com/huilang-me/CF-Server-Monitor/blob/9e21fa8c9a804bb2332dcc8ef833cab4f23a2c6c/src/index.js#L298-L346) 只在携带验证令牌的配置请求里签发复用凭证。访客首次打开主题时需要先读取配置才能获得站点公钥，因此原版 Worker 可能在进入详情时再次要求验证。[一次性令牌不能重复使用](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)。要在只读取一次配置的前提下免除重复验证，Worker 需要在首次受保护的数据请求通过验证后返回可复用凭证。

对于上述版本开启全局 Turnstile 的站点，请在 CFSM Worker 源码仓库中检查并应用[凭证复用补丁](compat/CFSM-2.8.8-beta3-turnstile.patch)，重新部署 Worker 后生效。补丁使用原有的验证和签发逻辑，仅在已通过验证并成功响应的主题请求中返回凭证。未启用全局 Turnstile 或已提供复用凭证的后端无需更改。主题构建和发布不会改动 Worker。

## 交付前四种鉴权组合自测清单

在后台管理 `/admin#/admin` 分别切换「公开访问」与「Turnstile」开关后，依次验证：

1. **公开站 + Turnstile 关**：匿名直接加载首页与详情页，WS 正常实时推送。
2. **公开站 + Turnstile 开**：首次验证通过后缓存 `turnstile_verified` 并在后续请求通过 `X-Turnstile-Verified` 复用，刷新页面不再反复弹窗验证。
3. **私有站 + Turnstile 关**：未登录时收到 `401` 自动跳转 `/admin#/admin` 登录；登录后同域靠 Cookie `cfsm_auth`、跨域靠 `token=<jwt>` 正常连接 WS。
4. **私有站 + Turnstile 开**：JWT 与 Turnstile 同时生效，`/api/servers`、`/api/server`、`/api/history/all`、`/api/ws` 均正常，`401`/`403` 处理无刷新死循环。
