# TablissNG Widgets 项目状态档案 (PROJECT_STATE.md)

> 📌 **单一事实源声明**：本项目采用本文件作为项目当前状态的**唯一事实源（Single Source of Truth）**。  
> ⚠️ **强制规范**：**必须完整包含以下六大核心支柱（缺少任何一项视为不合格交接）**。任何新 AI 接手前必须首先阅读本文件，完成实质工作后必须就地更新本文件。

---

## 一、项目目标（为什么做 / 终态目标）

- **核心定位与痛点**：
  - 解决个人浏览器新标签页（支持 TablissNG fork 嵌入及 Bonjourr 独立入口）多设备间快捷方式配置漂移、冷启动弱网白屏、应用图标分辨率模糊不均、第三方外链失效及私密书签云端同步安全痛点；
  - 提供轻量、高性能、视觉统一的前端组件体系（桌面小组件延续 Apple 磨砂质感，独立全量启动台对齐 `o-ous.com` 浮屿山水/宣纸美学）；
  - 实现每台设备配对一次后的静默同步，以及实时服务器健康状态展示。
- **长期终态目标**：
  - **独立全量启动台 (`apps.html`)**：面向 Bonjourr 等极简新标签页的「全部应用」独立网页，对齐 `o-ous.com` 浮屿视觉体系，按 6 大清晰场景整理全部常用站点，内置实时检索与纯本机高频点击 TOP 5 排行，并与既有云同步数据无缝互通；
  - **核心嵌入组件（GitHub Pages 托管）**：
    - **分类快捷方式 (`shortcuts.html` / `tabliss/shortcuts-widget.html`)**：桌面式应用启动台，支持平滑拖拽排序、自定义分组、软删除回收站、端到端自愈迁移与右键定制；保留 TablissNG 嵌入原貌并兼容独立深色视图；
    - **Apple 风格搜索框 (`search.html` / `tabliss/search-widget.html`)**：横向平滑切换多搜索引擎，iframe 紧凑防穿透；
    - **VPS 监控器 (`index.html` / `tabliss/vps-widget.html`)**：跨域展示服务器负载、内存、网络吞吐与健康状态，支持双端高可用熔断备用。
  - **跨端加密同步系统 (`sync-model.js` & `worker/`)**：基于 Cloudflare Worker + GitHub App 架构，书签数据由 Worker 使用 AES-256-GCM 加密后存入 `data/sync.enc.json`，依托 SHA 乐观锁实现冲突预防。
  - **离线韧性与版本化双缓存 (`sw.js`)**：通过 Service Worker 与版本号配对缓存，秒级冷启动并解决弱网白屏。

---

## 二、当前状态（做到哪里 / 运行事实）

2027-01-02 · 所有者确认日间亮底「方案 A」：将 `apps.html`（`20270102-apps-v15`）中九枚飞白图标的日间容器底色由 `#173433` 深夜墨绿调整为复刻主站 05 号标的浅米径向渐变（`#fff9eb → #eee1c5` + 细描金边 `rgba(182, 151, 92, 0.34)` + `2px` 内边距与 `object-fit: contain`），图标原图零滤镜不变，夜间继续透底零边框。`npm test` 127 项全过，无头 Edge 对实际发布包在 1440px / 390px 昼夜实测 9/9 加载、零报错、零溢出。生产版本 `82bc2884-2a75-484b-80da-550b746ad782` 已全量发布（上一版 `cd4267d3-4c17-4df0-a32b-bdf307c6fe33`，代码回退基线 `a0e617e`）；未改动图标文件、同步协议、门禁或书签密文。

2027-01-02 · 所有者确认飞白方案。apps.html v14 与旧版小窗 v41 对九个自建域使用飞白系列，日间配墨底，夜间透底。旧默认图按域名迁移，保留个人自选图，不写书签密文。127 项测试通过。原导航版本 cf6133a3-4817-47d7-9396-3d70777b644c。生产版本 cd4267d3-4c17-4df0-a32b-bdf307c6fe33 已全量发布。九个图标地址线上逐字节核对通过。发布包配模拟旧书签在日夜五档宽度均命中新图，未读取真实书签。

2026-12-30 · 所有者要求撤回四景展示（87e2ce72）。书签恢复四景前的页面与构建清单，保留原有 A 版导航与同步。 新的整页设计只在本地预览，待所有者确认后方可发布。

- **2026-12-29 · [书签导航](https://nav.o-ous.com/) v13 云山版已上线**。源码 [ab98671](https://github.com/o-ocn/tablissng-widgets/commit/ab98671e159e854349c31b394e62869c73bee72c)，页面标记 `20261229-apps-v13`，`fuyu-nav` 生产版本 `cf6133a3-4817-47d7-9396-3d70777b644c`，流量 100%。按所有者选定的 A 版复用透明山景，取消椭圆与重复英文，突出搜索、当前目录和网站名称，减淡卡片边框与分组操作。常用区根据实际宽度将五张卡片排成一行或 3 + 2，手机双卡横滑，窄屏置顶标识移到图标下，多入口按钮单独排。保留极简模式和原操作入口。
- 本次只改 `apps.html` 的静态标记、样式及 `tests/apps-page.test.mjs`。页面脚本、`sync-model.js?v=44`、登录验证、同步服务和书签数据未改。发布前已快进纳入远端的同步提交至 `b160556`。

- **2026-12-28 导航 v12（通用小组前缀视觉聚拢已上线，`fuyu-nav` Version `0acfb4a7-35d6-470c-8ba9-bdf6a419c22f`）**：`apps.html`（`20261228-apps-v12`）新增全站通用的小组前缀自动识别与视觉聚拢规则（`parseSubgroupPrefix` / `buildSubgroupVisualMeta`），任意大组下使用 `/`、`-`、`·`（含全角变体）命名的小组都会自动弱化前缀、突出用途词，相邻同前缀小组在主区自动收紧间距并配左侧描金引导细线、在左侧目录树与手机端胶囊同步视觉聚组；纯英文/数字无空格连字符词（如 `GPT-4`、`Wi-Fi`、`Self-Hosted`）默认保护不误拆，仅在相邻同前缀成对时聚组；双击行内改名完整保留原始名称，搜索同时支持省略分隔符直搜（如搜「公益站聊天」直接命中「公益站 / 聊天」）；未改动 v4 同步协议、门禁或密文。`npm test` **126/126** 全过，无头 Edge（1440×900 桌面端 + 390×844 移动端）**12/12** 项功能、视觉聚组与零溢出验收全过，线上健康与门禁复核通过。

- **2026-12-27 导航 v11（已验证并发布上线，`fuyu-nav` Version `900fdf59-b3be-490d-ad97-b548c47134d6`）**：`apps.html`（`20261227-apps-v11`）采用更宽的自适应布局，搜索移到主操作区，管理项收进「管理 ▾」菜单；大组、小组、常用区和左侧目录树的收起/折叠按钮统一放在最右端；「管理分组」默认仅保留点击名称改名、拖动排序、项数与 `···` 更多抽屉（英文副标题与排序/并入/新建小组/删除等低频操作收入每行 `···`）。
  - 搜索支持中英文间空格、全半角、跨组多词、英文站名轻微拼写容错和匹配文字 `<mark>` 高亮；新增「最近访问」、常用区显示数量与固定次序布局、网站本地备注与多入口、跨组「场景组合」；新增偏好保存在本机 `fuyu-nav-local-tools-v1`，并已纳入 JSON 备份导出/合并导入与退登/401 隐私清理；未修改 v4 同步协议、门禁、生产书签或 `data/sync.enc.json`。
  - 手动书签检查支持限定多选范围，仅对安全公开 HTTPS 网址发送不带登录态的 `HEAD` 请求（`credentials: "omit"`、`referrerPolicy: "no-referrer"`、`redirect: "manual"`），跳过本地/内网/非 HTTPS/带参数或敏感路径链接，绝不自动删除书签。
  - **验收证据**：`npm test` **125/125** 全部通过；无头 Edge（1440×900 桌面端 + 390×844 移动端）**26/26** 项端到端交互、排版与回归验收全过（0 页面报错、0 控制台报错、0 横向溢出，并人工目检主界面与极简「管理分组」弹窗截图无异常）；`npm run nav:deploy` 发布 `fuyu-nav`（Version `900fdf59-b3be-490d-ad97-b548c47134d6`）后线上复核：`https://nav.o-ous.com/health` 200、`https://tablissng-sync.o-ous.workers.dev/health` 200、未登录 `GET /api/sync` 401、未登录 `GET /` 200 仅返回门禁锁屏页（未泄露应用脚本与私人书签）；如需回退可切回 `0f432aa` 重新部署。

- **当前阶段**：长期维护阶段（2026-12-23 上线浮屿独立全量启动台 `apps.html`，2026-12-24 迭代至 `v5` 私人门禁与 Passkey，2026-12-25 迭代至 `v8` 全面加固与六大新功能及分组英文/图标回溯，**2026-12-27 升级同步协议 `v4` 实现「大组 → 小组」两级结构、极简透明左侧目录树与分组/小组直搜**）
- **发布分支**：`main`，嵌入组件版本以 `tabliss/` 中的嵌入文件为准；书签导航页主入口为 `https://nav.o-ous.com/`（Cloudflare Worker + SQLite Durable Object 私人门禁 `fuyu-nav`），GitHub Pages 备用入口 `https://o-ocn.github.io/tablissng-widgets/apps.html` 继续并行兼容。
- **核心组件与页面运行事实**：
  - **浮屿导航私密书签站 (`apps.html`，`20261225-apps-v8`)**：2026-12-24 正式上线独立自有域名 `https://nav.o-ous.com/`（由 `worker/nav-worker.js` + `worker/nav-auth-do.js` + `worker/passkey-crypto.js` + `worker/nav-wrangler.toml` 托管于 Cloudflare Workers Static Assets `fuyu-nav`）；**整站开启私人门禁**——未登录访问仅展示浮屿双主题锁屏登录页，静态导航页与 `/api/sync` 全部拦截（401 / 302）；支持 **Passkey 通行密钥（1Password / Windows Hello / Apple 密码，ES256/RS256，强绑定 `nav.o-ous.com`）优先 + 管理密码（PBKDF2-SHA256 100k 次迭代 + IPv6 `/64` 与全局防爆破 + DO 故障闭锁 503）兜底**，登录一次签发 90 天 `__Host-fuyu_nav_session`（兼容平滑读取旧 Cookie 名）自动续期会话并支持全端一键下线（`session_epoch`）；登录后通过 Service Binding 同源代理 `/api/sync` 直连 `tablissng-sync`，**彻底免 2FA、前端零令牌暴露、所有修改自动实时上传云端**；**2026-12-25 `v8` 经 DSH 四模型（6.3a / Kimi / Qwen / GLM）独立会诊与交叉核实后完成三大块全量升级**——① **底层与安全加固**：根治云同步 `dirty`/并发编辑/409 覆盖与空文档竞态、15s 超时与断网/切回/跨标签页自动重连、退登/401 清空本机隐私缓存（保留主题）、修复多选按钮 SVG 图标丢失与回收站还原位置/自定义图标及分组管理 `pointercancel` 误提交、门禁新增严格 CSRF + 全端下线 + IPv6 `/64` 与 Passkey 限流 + 随机 `user.id` + HSTS/CSP/Permissions-Policy；② **交互、键盘与移动端/PWA 升级**：搜索 `↑`/`↓`/`Enter`/`Alt+1..9` 直达与别名检索、任意处 `Ctrl+V` 贴入网址自动去 `utm_*` 追踪参数并唤起新增弹窗、网址实时查重跳转、中键计数、弹窗焦点环与滚动锁定、手机端仅抓手起拖防误触（长按卡片出快捷菜单）+ TOP 5 横滑 + 轻量化 PWA（`/manifest.webmanifest`）、TOP 5 支持「总次数 / 近期常用」与置顶/隐藏、10 步 `Ctrl/Cmd+Z` 撤销栈、隐私图标开关；③ **六项实用新功能**：JSON 备份导出与 JSON/浏览器 HTML 书签预览导入、分组一键「打开全部」、可折叠分组（本机记忆）、排行榜扩展「点击排行 / 最近新增 / 沉睡书签（一键全选整理）」、3 态主题（跟随系统 / 白昼 / 夜色）以及「极简直达视图」（支持 `?focus=1`）；
  - **快捷方式小组件 (`shortcuts.html`)**：嵌入地址版本号由 [`tabliss/shortcuts-widget.html`](tabliss/shortcuts-widget.html) 单源维护（当前 `?v=40`，2026-12-23 新增顶层独立打开深色卡片模式 `:root.is-standalone`，零滤镜兼容 TablissNG 嵌入原貌，现作兼容/备用入口保留）；
  - **VPS 监控 (`index.html`) 与搜索框 (`search.html`)**：版本号分别由 [`tabliss/vps-widget.html`](tabliss/vps-widget.html)（`?v=11`，对齐 `US-VMISS-TRI` `68.68.250.223` 主备双端高可用拉取）与 [`tabliss/search-widget.html`](tabliss/search-widget.html)（`?v=17`，仅保留 Google / 百度 / Bing，紧凑宽度）单源维护；
  - **配套 Bonjourr v22.3.0 单排配置与透标资产**：主力 Edge 新标签页已于 2026-12-23 切换为 Bonjourr（原 2026-11-30 TablissNG 嵌入核实转入历史）；已生成单排 6 项风格 A 透明悬空导入配置 `E:\Document\AI-Workspace\tablissng-widgets\bonjourr-config\bonjourr-22.3.0-oocn-2026-12-23.json`（我的主页 / ChatGPT / Gemini / 哔哩哔哩 / VPS 监控 / 全部应用 → `apps.html`），并由配套图库 [`o-ocn/icons`](https://github.com/o-ocn/icons)（提交 `fa58a26`）新增 `icons/bonjourr/` 4 枚 512×512 透标（`fuyu-home.png`、`chatgpt.png`、`vps.png`、`apps.png`）；用户原始导出备份 `e:\Download\IDM\bonjourr-22.3.0 2026-12-23 15_55_19.json` 完整保留未改动；
  - **云端同步与图库底座**：新设备在标签页直接输入六位验证码配对一次后自动同步，全局连续错 5 次锁定新设备配对并由 Windows 工具解锁（旧私密恢复口令仅作恢复用途）；线上全部 68 款预设站点已 100% 完成 512×512 Apple 连续平滑圆角高清 PNG 自托管于 `o-ocn/icons`（零外链、零 `.ico`、零通用占位图）；
  - **自动化守护**：全套 `npm test` **127 项**单元测试 100% 通过（覆盖门禁加固与 Passkey、`apps.html` 全量纯逻辑/v4 两级分组与拼音搜分组/v10 边界加固/v11 搜索容错与本机备注多入口及右侧收展/v12 通用小组前缀聚组断言、订阅待续角标接口边界、v4 同步逐小组合并与回收站 `originalSubgroupId` 互换补全、Worker v4 往返/200 条上限拒绝/v1–v4 旧端回收站小组保护与 426 降级防护、设备配对及 Service Worker 缓存）。
  - **2026-12-27 `v10` 双轮 Codex 独立复核加固、五项零拥挤体验升级与「管理分组」现代重构（`tablissng-sync` Version `c5ffed91-fd8f-4224-8b61-b144be4496b6`，`fuyu-nav` Version `43339faf-ad0c-429c-ada9-4f2d41f3c799`）**：
    - **协议与后端加固 (`sync-model.js?v=44` + `worker/worker.js`)**：回收站条目新增可选 `originalSubgroupId`（两端统一先 `trim()` 再截断 50 字符，空值不写入）；并发合并对同一次删除（`key + deletedAt + originalGroupId`）自动互换补齐 `originalSubgroupId`；Worker `writeWithOptimisticLock` 对旧版 v3 与未带新字段的旧 v4 回写同样自动保留云端 `originalSubgroupId`，并将 `customSites.length > 200` 改为显式 HTTP `400` 拒绝，彻底杜绝静默截断丢书签；
    - **前端 11 项缺陷修复与防数据丢失加固 (`apps.html`，`20261227-apps-v10`)**：修复增删/导入/删空组误刷新未改动分组排序时间、空云端覆盖本机未上传空分组/回收站及空数组误当首次访问回填预设、满 200 条上限恢复/导入/并发合并丢书签或先污染分组、去重/归类丢空自定义大组或丢回收站原小组/原顺序、批量撤销顺序错乱、拖到大组标题误入首个小组、跨组拖拽取消悬停展开计时器、多选全选跳过折叠卡片、删/拆小组清理折叠缓存与重名合并校验；
    - **五项零拥挤体验与「管理分组」弹窗重构**：① 空小组直拖放置 + 拖过折叠大组/小组 420ms 自动展开；② 卡片快捷菜单与批量移动新增「+ 新建小组并移入…」；③ 左侧目录树点击大组自动展开已折叠货架，搜索期间点导航切组自动清搜索；④ 任意单组视图下搜索自动跨全部分组，强命中分组名时回车优先进组；⑤ 双击小组标题行内改名；「管理分组」弹窗（`#reorgModal`）放宽至 640px、顶部收口为单输入框、移除 12 条常驻虚线添加框、默认折叠小组列表（点 `N 小组 ▸` 展开，点 `+ 小组` 按需弹出单个输入框）；
    - **验证证据**：经本机 Codex CLI 两轮高强度只读独立复核（第 2 轮查出 H1–H2 / M1–M5 / L1–L4 共 11 项问题，全部核实并逐一修毕）；`npm test` **120/120** 全过，无头 Edge（1360×900）真实 DOM 实测 **19/19** 全过（0 页面报错、0 控制台报错），线上 `tablissng-sync` 与 `nav.o-ous.com` 健康及门禁验收全绿。
  - **2026-12-27 两级分组（大组 → 小组）、分组/小组直搜与 v4 同步协议升级（`tablissng-sync` Version `e1503ef1-ec66-48c9-ad66-22cda7c4d615`，`fuyu-nav` Version `0dd4b6fc-5d9f-4274-b06f-3269ce405d98`）**：
    - **协议与降级保护 (`sync-model.js?v=43` + `worker/worker.js`)**：升级至 `SITE_MODEL_VERSION = 4`，支持 `groups[].subgroups[]`（每大组最多 12 个小组）与 `site.subgroupId`，将每组 `groupOrder` 上限由 `60` 放宽至 `200` 并自动清理悬空 `subgroupId`；对并发修改实现大组内逐小组合并（并发新增不同小组双端保留、单端删除仍干净清理）；Worker 对写入 v4 云端文档的 v1/v2 客户端及携带 `groups` 的旧版 v3 页面一律返回 HTTP `426`（`SCHEMA_UPGRADE_REQUIRED`）拒绝静默清空层级，对不带 `groups` 的旧版 `shortcuts.html` 自动保留云端小组与未跨组站点的 `subgroupId`；
    - **界面与交互升级 (`apps.html`)**：桌面端（`≥1060px`）启用 208px 极简透明左侧目录树 `#sideTree`（自动隐藏顶栏重复大组标签、支持点击大组/展开小组聚焦与拖拽放置），移动端（`<1060px`）采用顶栏大组胶囊 + 二级小组联动胶囊 `#mobileSubtabs`；右侧内容区直属站点置顶、小组以轻描金眉标 `.subshelf` 分区呈现；搜索栏顶部新增「命中分组」条 `#searchGroupsBar`，支持中文、英文与拼音首字母同时检索大组与小组，保持「默认回车开首个站点 / `Alt+1..9` 严守开站点 / `↑`/`↓` 统一上下切换分组与站点焦点 / 仅命中分组时回车直达」；「管理分组」支持小组增删改排、一键「并入另一大组成为小组」（含防并发撤销）与「拆出为独立大组」，JSON 备份合并导入同步补齐已有大组的缺失小组；
    - **独立复核与实测**：经 DSH `qwen/kimi-k3.1-pro` 只读独立代码复核，采纳并全部修补 5 处实质问题（v1/v2 绕过 426 防降级、并发新增不同小组丢失、多小组拖拽 `.shelf`/`.site-grid` 定位、恢复所有者确认的小猫缺图兜底、JSON 导入合并缺失小组）与 1 处侧栏计数类名；`npm test` **117/117** 全绿，无头 Edge（1280×860 昼/夜与 390×844 移动端）端到端核验 0 报错、0 溢出，线上 `tablissng-sync` 与 `nav.o-ous.com` 健康及门禁验收通过。
  - **2026-12-25 全子域名协同收口、分组英文/自建站/AI 参考整理与图标回溯兜底（`fuyu-nav` Version `28bb8770-6669-4377-8c9e-d77f734912f7`，`tablissng-sync` Version `9a546d6e-a2f7-4a48-8cf8-4914684ffe17`）**：补齐 `/robots.txt`（`Disallow: /`）与全站 `X-Robots-Tag: noindex, nofollow`；将浮屿共享山水装饰资源由 `monitor.o-ous.com` 切至 `icons.o-ous.com/fuyu/20261218/` 彻底解耦，并接入 `.o-ous.com` 根域 `fuyu_theme` Cookie（持久化 `dark/light/system` + `visibilitychange`/`focus` 跨页签实时回同步）实现全站明暗主题同步；新增已登录态 `GET /api/sub-badge`（未登录 `401`，经 Cloudflare 同账号 Service Binding `SUBSCRIPTION_MANAGER` + `INTERNAL_NAV_TOKEN` 内部调用 `sub.o-ous.com/internal/due-summary`，严格仅回传计数 `{ ok, overdueCount, dueSoonCount, totalAttention }`，零金额/零日期/零订阅名外泄），在导航页顶栏展示近 7 天待续轻角标 `#subBadgePill`（点击直达 `https://sub.o-ous.com/`）；同日晚间扩展 `sync-model.js?v=42`、`worker/worker.js` 与 `apps.html` 支持分组可选 `en` 英文副标题同步、常见中文分组自动匹配英文与「管理分组」弹窗内随时新建/手改英文，补齐 `sub`/`monitor`/`vps.monitor`/`ai.monitor`/`rules`/`loon.rules`/`clash.rules`/`cook`/`music.o-ous.com` 全部自建站专属图标映射，并经官方 `PUT /sync` v3 乐观锁置顶新建「我的网站（My Sites）」收齐 9 项常用自建站、新建「AI 参考（AI Reference）」收录「UI 风格图鉴（`https://ui.nite07.com/`）」、补齐全部 11 个分组英文并清理「游戏社区」重复「我的主页」（移入回收站可恢复），云端书签 `90 → 94` 项；随后针对子域名缺图问题新增 `/favicon.svg` 与安全父域名图标回溯（`resolveParentIconOrigins`），移除会返回 404 灰色箭头的 DuckDuckGo 探测，经 DSH `linux-do/gpt-6.3-astra` 独立复核采纳升级 `ICON_PROBE_VERSION = 3` 自动失效旧缓存，并按所有者确认将最终抓不到图标的默认兜底统一为 `https://icons.o-ous.com/icons/default-fallback.png`（「略——!!」小猫），同时将 `site-airef-ui-nite07` 云端图标显式设为 `https://nite07.com/apple-touch-icon.png`（revision `a76ef49f...`，端到端登录核验全绿）。
- **当前采用方案与架构**：
  - 前端静态页面托管于 GitHub Pages，图标资产由独立图库 [`o-ocn/icons`](https://github.com/o-ocn/icons) 提供 `icons.o-ous.com` CORS-free 高清直链；
  - 数据模型严格区分预设站点（`ORIGINAL_PRESET_ICONS`）与自定义覆盖（`iconOverrides` / `customSites`），启动时触发无感自愈迁移；`apps.html` 点击排行独立存放于本机 `localStorage`，不改动 `data/sync.enc.json` 协议。

---

## 三、已完成事项（哪些已验证 / 成果证据）

- [x] **VPS 监控器全面对齐 VMISS-TRI 生产节点 (v10)**：
  - 解决 VPS 换机后组件报“读取失败 / OFFLINE”问题；
  - 彻底清理已退役的 9929 节点旧 IP 与缓存，升级为全新 `US-VMISS-TRI`；
  - 引入双端自动容灾拉取管道：首选 Cloudflare 边缘反代 `https://vps.monitor.o-ous.com`，备用源站 `https://68-68-250-223.sslip.io:8444`；
  - 嵌入代码版本号递增至 `?v=10`，彻底穿透浏览器与 Service Worker 强缓存。
- [x] **2026-11-30 搜索、快捷方式与监控组件更新**：
  - 搜索框恢复 Tab 焦点导航，引擎菜单支持方向键。DeepSeek 和 Gemini 打开官方网页版并尝试复制问题。用户可在引擎菜单开启仅使用本机普通搜索历史的联想。
  - 快捷方式分组滚动区域按整行显示，溢出时直接显示方向控件。嵌入宽度随窄窗口收缩。
  - VPS 速率以紧凑数值显示完整单位，并通过悬停展示精确值。有缓存时请求失败后保留读数并显示采集时间距今多久。
  - 快捷方式公开页面移除了默认同步凭据。本机有未同步编辑时仍由原有 SHA 乐观锁和冲突合并流程处理。
  - GitHub Pages 三个版本的响应与发布源码一致。实际 Edge 新标签页重新打开后加载搜索 v14、快捷方式 v36、VPS v11。
  - 现有 Cloudflare Worker 已轮换同步口令。生产验证确认旧凭据返回 401、新凭据只读请求返回 200。新口令保存在所有者的 Windows 凭据管理器，浏览器设备需重新配对。
  - 本地 Edge 使用模拟服务验证 Tab、引擎切换、两家 AI 网站的跳转与复制、本机联想开关、跨域 iframe 剪贴板与返回状态提示、320 / 390 / 620 px 分组宽度、VPS 断网缓存、首次配对、重载及同步冲突。
- [x] **全分类图标全面对齐 Apple App Store 官方规范 (v33)**：
  - 全量覆盖所有具备 App Store 官方 App 的 52 款应用，全量替换为 Apple 官方 512×512 平滑圆角原画；
  - AI 组（ChatGPT、Claude、DeepSeek、Grok、Gemini、Kimi、智谱清言、通义千问、豆包、腾讯元宝、秘塔写作猫）全量对齐原生圆角视觉。
- [x] **客户端热更新自愈迁移机制**：`shortcuts.html` 启动时比对 `entry.icon !== presetIcon`，自动将旧外链更新为最新官方 PNG 图标，主动失效本地旧缓存并写回加密同步文档。
- [x] **Worker v3 云端存储加密与乐观锁**：AES-GCM 密文、版本升级（v1/v2/v3 兼容）、并发 409 拦截、站点墓碑与回收站全周期管理。

- **2026-11-30 验证器设备配对**：v37 引入 SQLite Durable Object、设备令牌哈希和重放防护。用户已把 TablissNG 条目添加至 Google Authenticator。
- **2026-11-30 v38 直接配对**：所有者同意公开配对入口在连续 5 次错误后锁住新设备。新设备直接在标签页输入六位码，单来源有 10 秒冷却，锁定由 Windows 工具解除。
  - 手机管理页、脚本和旧开窗入口已退役，生产均返回 404。Windows 恢复工具复用 Node 客户端，本机状态读取成功。旧恢复口令的生产只读请求返回 200，不能用于解锁。
  - Wrangler 实际打包产物通过 Miniflare SQLite Durable Object 的并发签发、全局限次、重放、解锁和撤销验收。Edge 模拟验证直接提交、锁定提示、首次只读同步和重载。
  - 发布验收确认 GitHub Pages 的快捷方式 v38、搜索 v15、VPS 监控 v11 均返回 200，页面内容与发布源码一致。实际 Edge 新标签页刷新后继续加载快捷方式 v38，云端同步显示「本机已配对，自动同步已开启」。
- [x] **2026-11-30 搜索框精简与紧凑宽度恢复 (v16→v17)、9 款垂直站点图标重绘 (v39)、规范同步与生产全链路配对实测**：
  - **搜索框 v16→v17**：按所有者要求从 `search.html` 移除 DeepSeek、Gemini、本机「联想」开关与历史存储及剪贴板提示栏，仅保留 Google / 百度 / Bing，启动自动清理旧联想缓存；v17 同步恢复原版紧凑菜单宽度（`--menu-width: calc(var(--bar-h) * 5.2)`、`flex: 1 1 0`），彻底解决三选项撑满整条搜索框并遮挡右侧搜索按钮的问题；`tabliss/search-widget.html` 升至 `?v=17` 并移除 `clipboard-write`。
  - **全量 68 款预设图标 100% 自托管 512×512 PNG (v39)**：将剩余 9 款垂直/论坛/表情站点（`qianmo`、`soushuba`、`laowang`、`keylol`、`tarkov`、`fabiaoqing`、`dbbqb`、`pkdoutu`、`mengma`）全部重绘/重制为 512×512 Apple 连续平滑圆角透明 PNG 入库 [`o-ocn/icons`](https://github.com/o-ocn/icons)（提交 `8aabbc6`，GitHub Pages 与 `icons.o-ous.com` 双端 9/9 字节一致）；`shortcuts.html` 对同名覆盖图标追加 `?v=2` 触发自动热迁移与 SW 缓存穿透，`tabliss/shortcuts-widget.html` 升至 `?v=39`。
  - **规范同步**：将 Hub `OWNER_PREFERENCES.md`（2026-11-17 / 2026-11-27 补充：同范围授权直接执行、外部信息时效复核、Project 与会话复用、工具与界面操作原则）合入项目 `AGENTS.md`。
  - **生产端实测验证**：
    - Worker 私有只读核验：`GET /health` 200、`GET /pair/unlock` 200 (`locked: false`)、`GET /sync`（恢复口令）200；
    - 隔离 Edge 真实生产验证 `search.html?v=16` 与 `search.html?v=17`：菜单仅含 `["Google","百度","Bing"]`，无联想/状态栏；v17 实测 520px 宽下菜单总宽 266px、单项均分 84px、距右侧放大镜留白 132px；
    - 隔离 Edge 真实生产验证全新设备打开 `shortcuts.html?v=39`：右键「云端同步」输入实时六位 TOTP 验证码 → `POST /pair` 201 签发设备令牌 → `GET /sync` 200 自动恢复云端 91 条书签与 14 个分组 → 9 枚新图标全部 512×512 渲染正常 → 同配置重开新标签页 SW 命中秒开且显示「本机已配对，自动同步已开启」→ 点击「停用本机同步」自动调用 `DELETE /pair/device` 撤销测试设备，旧令牌再请求 `/sync` 返回 401，全局配对仍未锁定；
    - 主力 Edge（`Default` 配置文件，TablissNG 扩展）只读核验确认三组件已全部对齐最新嵌入版本（`search.html?v=17`、`shortcuts.html?v=39`、`/?v=11`）。

- [x] **2026-12-23 配合 Bonjourr 切换：新增 `shortcuts.html` 独立深色卡片模式 (v40)、浮屿美学独立页 `apps.html` (v1→v2) 与定制导入配置（提交 `42aeeff`、`16ae7b7`、`c9a736b`；配套 `icons` 提交 `b458f15`、`fa58a26`）**：
  - **启动台独立视图 (`v39→v40`，`42aeeff`)**：为 `shortcuts.html` 新增首帧顶层窗口检测（`window.self === window.top` 添加 `:root.is-standalone`）与纯 CSS 深色渐变居中卡片样式（零 `backdrop-filter` / `filter:`，兼容既有 OOPIF 零滤镜红线），同时保留 TablissNG 嵌入原貌；`tabliss/shortcuts-widget.html` 版本号同步递增至 `?v=40`。
  - **浮屿美学独立应用页 (`apps.html`，`16ae7b7` → `c9a736b` `20261223-apps-v2`)**：严格对齐 `o-ous.com` 浮屿视觉规范（复用官方 `proof-paper.png`、`peaks-1920.webp`、`lake-1600.webp` 及日夜宣纸/深黛双令牌，共享 `fuyu_long_scroll_theme` 记忆），将旧版 12 分组重构为 6 大清晰场景（AI 智能 / 效率与网盘 / 影音社交 / 游戏社区 / 购物生活 / 直播与趣味，68 款去重自托管 PNG），内置实时搜索（`/` 快捷键）、横向轻卡片、最上方「最常访问 · TOP 5」按点击次数降序栏与完整「点击排行」（纯本机存储不污染云同步），并 100% 共享既有 `sync-model.js` v3 乐观锁、TOTP 六位码配对凭证与一键预览整理/去重助手（不改动旧 `shortcuts.html` 与 `data/sync.enc.json`）；**`v2` (`c9a736b`)** 针对主力 Edge 实机反馈补齐多级图标解析与分组名修复：覆盖全部 107 枚个人图库 PNG 的精确/子域名匹配、复用 `tabliss-shortcuts-resolved-icons-v1` 缓存、跳过旧 `default-fallback.png` 与 Google S2 16×16 假地球兜底图、为自建站点异步探测高清图标（主列表、TOP 5、文件夹与点击排行全覆盖），并自动将 `work`/`fun`/原始 `g_*` 分组编号转为可读中文名称。
  - **Bonjourr 22.3.0 定制配置与透标**：在 `E:\Document\AI-Workspace\tablissng-widgets\bonjourr-config\bonjourr-22.3.0-oocn-2026-12-23.json` 生成单排 6 项透明悬空（风格 A）可一键导入配置，其中「全部应用」指向 `https://o-ocn.github.io/tablissng-widgets/apps.html`（`apps.png?v=2`）；原用户备份 `e:\Download\IDM\bonjourr-22.3.0 2026-12-23 15_55_19.json` 未做改动。

- [x] **2026-12-24 浮屿启动台 `apps.html v3` (`20261224-apps-v3`) 本地/局域网服务支持与云端加密写入**：
  - **前端升级（公开仓库零私有 IP）**：`KNOWN_GROUP_META` 新增 `local` →「本地服务」（`Local & LAN`），一键整理分类完整保留该分组；`normaliseUrlForDedup()` 与 `displayDomain()` 由 `u.hostname` 升级为 `u.host`，确保同 IP 不同端口服务独立展示、独立统计 TOP 5 且整理分类时不误判重复；`buildIconCandidates()` 新增 `isPrivateOrLocalHost()` 拦截，不对回环及 RFC 1918 内网地址外发 Google S2 / DuckDuckGo 图标请求；
  - **配套自托管图标与云同步**：在 [`o-ocn/icons`](https://github.com/o-ocn/icons)（提交 `b770e11`）新增 4 枚 512×512 苹果圆角 PNG（`sillytavern.png`、`comfyui.png`、`router.png`、`cardstudio.png`，线上 `icons.o-ous.com` 实测全部 `HTTP 200 image/png`）；经官方 Cloudflare Worker `PUT /sync`（v3 乐观锁）将 7 项本地与局域网服务加密写入 `local` 分组（云端书签 `80 → 87` 项，读回核验通过，原 80 项零改动）。

- [x] **2026-12-24 浮屿导航 `apps.html v4` (`20261224-apps-v4`) 长按拖拽排序、重构「管理分组」与独立子域名 `nav.o-ous.com` 上线**：
  - **长按拖拽排序交互**：引入无第三方依赖的 Pointer Events 拖拽引擎——长按任意网站卡片 ~240ms 即可拖出悬浮幽灵卡完成组内重排或跨组移动（禁用 `img`/`a` 原生拖曳防干扰，短按正常跳转，支持边缘自动滚屏与 `Esc` 取消）；长按分组标题左侧六点手柄/序号区域 ~220ms 即可上下拖拽调整整组顺序，实时更新顶栏分类标签与分组序号并持久化同步至云端；
  - **重构「管理分组」弹窗与书签导航品牌升级**：彻底消除旧弹窗嵌套双滚动条，改为精致单滚动条列表；新增行内「新建分组」输入框（免 `window.prompt` 弹窗）、每行左侧六点手柄拖拽重排、↑/↓/删除、空分组醒目红标与一键「清理空分组」；将低频「仅合并重复网址」与旧版 6 大类整理折叠收入底部 `<details>`「高级整理工具」；页面正式升级为「浮屿导航 / 浮屿 · 书签导航」；
  - **独立子域名 `https://nav.o-ous.com/` 与多来源云同步**：新增 `worker/nav-wrangler.toml` 与 `scripts/prepare-nav-dist.mjs`（`npm run nav:deploy`），将纯净静态产物（`index.html`、`apps.html`、`sync-model.js`、`_headers`）托管至 Cloudflare Workers Static Assets `fuyu-nav`（Version `948764e0`）并自动绑定 Custom Domain `nav.o-ous.com`；同步升级 `tablissng-sync` Worker（Version `aeab9b82`）支持逗号分隔 `ALLOWED_ORIGIN`（`https://o-ocn.github.io,https://nav.o-ous.com`），旧入口零破坏；本机 Bonjourr 定制配置 `bonjourr-22.3.0-oocn-2026-12-23.json` 中「全部应用」已同步指向 `https://nav.o-ous.com/`（原始备份零改动）；
  - **线上与无头浏览器实测证据**：
    - `https://nav.o-ous.com/` 实测 `HTTP 200`（`Cache-Control: public, max-age=0, must-revalidate`，生效 `20261224-apps-v4`），`/sync-model.js` 实测 `HTTP 200`；
    - `https://tablissng-sync.o-ous.workers.dev/sync` 实测双来源 CORS：`OPTIONS` 对 `https://nav.o-ous.com` 与 `https://o-ocn.github.io` 均返回 `204` 并精确回显来源，恶意来源 `https://evil.example.com` 严格返回 `403`；持本机合法只读凭据带 `Origin: https://nav.o-ous.com` 请求 `GET /sync` 返回 `200`（87 项书签）；
    - 无头 Edge 实测访问 `https://nav.o-ous.com/`：控制台 0 报错、6 组拖拽手柄与 68 张卡片渲染正常、图片原生拖拽已禁、「管理分组」弹窗单滚动条与高级折叠生效、行内新建分组与一键「清理空分组」交互通过。

- [x] **2026-12-24 浮屿导航 `apps.html v5` (`20261224-apps-v5`) 整站私人门禁、Passkey 通行密钥、免 2FA 自动读写云端与分组中文名/顺序上云**：
  - **边缘私密门禁与 Passkey 体系 (`fuyu-nav` Version `1d75b4f7`)**：新增 `worker/nav-worker.js`、`worker/nav-auth-do.js`（SQLite Durable Object `NavAuthStore`）、`worker/passkey-crypto.js`（零依赖 WebAuthn ES256/RS256 + CBOR + AAGUID 识别）与 `worker/nav-login-html.js`；配置 `run_worker_first = true` 与 Service Binding `SYNC_SERVICE -> tablissng-sync`；未登录请求彻底拦在锁屏页，登录后签发 90 天 `HttpOnly; Secure; SameSite=Lax` 自动续期会话，所有前端同步直连同源 `/api/sync`，彻底免 2FA 且前端零令牌暴露；初始管理密码（保存于本机 Windows 凭据管理器 `TablissNG Widgets / nav-admin-password`）、`SESSION_SECRET` 与 `SYNC_SECRET` 均经 `wrangler secret put` 加密注入，公开仓库零明文；
  - **分组中文名与顺序云端同步 (`tablissng-sync` Version `e85f397c`)**：升级 `sync-model.js` 与 `worker/worker.js` 支持可选 `groups` / `groupsUpdatedAt` 字段合并与校验，旧版未传 `groups` 的客户端写入时自动保留云端分组名防覆盖；已为云端 87 个书签写入 8 组规范中文分组名（含「网络代理」「本地服务」）；
  - **线上与无头浏览器实测证据**：
    - `npm test` **102/102** 全部通过；
    - 线上 10 项端到端验证通过：未登录 `GET /` 返回锁屏门禁页（不泄露应用）、`GET /api/sync` 返回 `401`、`GET /sync-model.js` 返回 `302`、跨站 POST 返回 `403`；密码登录签发 `HttpOnly; Secure` Cookie；登录后 `GET /api/sync` 免 2FA 直接拉回 87 项书签、`PUT /api/sync` 写回 8 个中文分组并读回核验一致；`POST /api/auth/passkeys/register/options` 返回 `200`（`rpId: nav.o-ous.com`）；退登清空 Cookie；
    - 无头 Edge 实机登录 `https://nav.o-ous.com/`：未登录展示门禁页，密码登录后自动跳回导航页并免 2FA 拉回 87 张卡片与 8 个中文分组（「网络代理」「本地服务」全部正确），顶栏提示「已同步 · 绑指纹」，弹窗正常显示通行密钥绑定与退登入口，控制台 0 报错。

- [x] **2026-12-25 浮屿导航 `apps.html v6` (`20261225-apps-v6`) 全链路性能提速与按钮即时加载反馈（`fuyu-nav` Version `483205c8`，`tablissng-sync` Version `ea0a0deb`）**：
  - **前端加载与渲染提速**：修复 `mountSiteIcon()` 中 `img.loading="lazy"` 写在 `img.src` 之后导致首屏瞬间并发下载 66 张大图（6.36 MB）的缺陷；新增 `<link rel="preconnect">` 与章节 `content-visibility: auto`；消除首次登录空跑 68 项预设图标的问题；改为并行拉取 `/api/sync` 与 `/api/auth/status`，并在云端 `revision` 未变时跳过整页 `renderAll()` 零闪屏重绘；
  - **边缘后端与缓存提速**：`NavAuthStore` 新增原子合并端点 `/challenges/with-passkeys` 与 `/challenges/consume-with-passkey`（削减 Passkey 流程 50% DO 往返），密码登录无失败历史时跳过 `/login-attempts/clear`；`tablissng-sync` 新增 GitHub `If-None-Match` 304 内存缓存；`fuyu-nav` 对 `/sync-model.js?v=41` 启用 `private, max-age=3600`，对已登录主页面改用 `private, no-cache` + `Vary: Cookie`（退出登录发送 `Clear-Site-Data: "cache"` 清空缓存）；
  - **按钮即时交互反馈**：登录页「解锁进入导航」「使用通行密钥一键登录」及管理弹窗「+ 绑定通行密钥」「立即同步」均新增实时旋转加载文案，通行密钥列表缓存复用避免重复闪烁；
  - **实测对比证据**：`npm test` **102/102** 通过；无头 Edge 实测首次冷登录加载完成由 `1,883ms` 降至 **`1,146ms`**、首屏图标下载量由 `6,358 KB` 降至 **`1,459 KB`**（-77%），日常二次打开/刷新由 `>2,000ms` 降至 **`305ms`**（0 KB 图标网络流量，控制台 0 报错，已绑定 1 枚 Passkey 完好无损）。

- [x] **2026-12-25 浮屿导航 `apps.html v7` (`20261225-apps-v7`) 操作效率重塑与滚屏/拖拽流畅度优化（`fuyu-nav` Version `8a9b870c`）**：
  - **卡片零干扰快捷菜单（悬停 `…` + 右键）**：卡片静默时不露多余图标，悬停/聚焦显示左侧 6 点抓手与右上 `…`/编辑按钮，或直接在卡片任意处右键唤出 `#cardQuickMenu`，一键移动至任意分组（支持撤销）、行内「+ 新建分组并移入」、编辑、复制网址或移入回收站；
  - **拖拽引擎与跨组移动重构**：桌面端按住卡片或分组左侧 6 点抓手移动 `>4px` 即刻起拖（0ms 等待，触屏保留 220ms 长按）；拖起卡片时顶部吸顶标签栏自动切换为跨组放置区（拖放到任意分组标签或 `+ 分组` 即可直接跨组或新建分组并移入，免去跨屏滚拖）；拖拽全程使用单 `requestAnimationFrame` 节流与 GPU `transform: translate3d` 位移，并暂停过渡动画与 `content-visibility` 抖动；
  - **顶栏行内 `+ 分组` 与多选批量整理**：顶部分类栏末尾新增 `+ 分组` 行内输入框（免弹窗）；顶栏新增「多选整理」开关，点击卡片支持复选与 `Shift` 区间连选，底部浮动栏 `#batchActionBar` 支持全选、一键批量移动到分组/新建分组并移入、批量移入回收站（整批可一键撤销）；
  - **滚屏/搜索/点击流畅度与图标失败缓存**：移除吸顶栏 `backdrop-filter: blur(6px)`，将 `body::before` 由 `fixed` 改为 `absolute`；搜索输入 `120ms` 防抖且仅做局部重绘并新增 `Ctrl/Cmd+K` 快捷键；点击书签仅就地更新 TOP 5 与对应卡片计数徽章不再重建整页；新增 24h 图标失败探测缓存（`tabliss-shortcuts-failed-icons-v1`）避免重复外探死链；
  - **实测证据**：`npm test` **103/103** 全部通过；无头 Edge 本地冒烟验证全部交互与零控制台报错通过（静默态 `.card-actions`/`.card-drag-handle` `opacity: 0`）；`fuyu-nav` 已部署生效（Version `8a9b870c-bb4f-4eee-95c9-1a4f66c1567d`），线上实测 `https://nav.o-ous.com/` 返回 `20261225-apps-v7`、门禁正常、2 枚通行密钥完好无损。

- [x] **2026-12-25 浮屿导航 `apps.html v8` (`20261225-apps-v8`) 四模型联合会诊后的全面安全加固、体验精修与六大实用新功能（`fuyu-nav` Version `a197fe73`）**：
  - **独立多模型会诊留档**：由 DSH 四模型（`gpt-6.3-astra`、`kimi-k3.1-pro`、`qwen4-max`、`glm-5.4`）独立只读审阅并经源码交叉核实排除误报，完整审查记录留存于 `E:\Document\AI-Workspace\tablissng-widgets\2026-12-25_nav-multi-ai-review\`；
  - **底层 Bug 与门禁安全加固**：修复 `pullCloudSync`/`pushCloudSync` 409 合并与并发编辑清 `dirty` 丢改动风险、空云端/首登失败不误灌预设并支持一键重连、新增 15s 超时与 `online`/`visibilitychange`/跨标签页 `storage` 同步；退登与 401 自动清除全部私密 `localStorage`（保留主题）；修复 `#batchSelectBtn` 切换丢失 SVG 图标、回收站恢复原位与自定义图标、分组管理 `pointercancel` 回滚；边缘门禁新增严格 CSRF（要求 `Origin` 或 `Sec-Fetch-Site: same-origin`）、`__Host-fuyu_nav_session`（无缝兼容旧 Cookie）、`POST /api/auth/logout-all`（`session_epoch` 全端下线）、IPv6 `/64` 限流与全局防爆破、DO 异常闭锁 `503`、Passkey 接口限流、注册随机 `user.id`、未登录隐藏 `passkeyCount`、`/sync-model.js` `Vary: Cookie` 及 HSTS/CSP/Permissions-Policy；
  - **交互、键盘、移动端与 PWA**：搜索支持 `↑`/`↓`/`Enter`/`Alt+1..9` 直达与本机别名检索、屏蔽弹窗与 IME 误触 `/`、任意处 `Ctrl+V` 贴入网址自动去 `utm_*` 追踪参数并唤起新增弹窗、网址实时查重跳转、中键点击计数、弹窗焦点环与滚动锁定；触屏仅从左侧抓手起拖、长按卡片正文 420ms 唤快捷菜单、TOP 5 窄屏横滑与安全区适配、新增轻量化 `/manifest.webmanifest`；TOP 5 支持「总次数 / 近期常用」衰减切换与本机置顶/隐藏、10 步 `Ctrl/Cmd+Z` 撤销栈、7.5s 撤销提示与隐私图标模式开关；
  - **六大新功能落地**：① 本地明文 JSON 备份导出 + JSON/Chrome/Edge HTML 书签预览合并导入；② 分组一键「打开全部」（>4 项二次确认并提醒弹窗拦截）；③ 分组一键折叠与本机状态记忆；④ 排行榜升级三标签洞察面板（点击排行含单条复制/编辑/清零、最近新增、90 天沉睡书签及一键全选整理）；⑤ 3 态主题切换（跟随系统 / 白昼 / 夜色，同步 `<meta name="theme-color">`）；⑥ 「极简直达视图」（`#focusModeBtn` + `?focus=1`）；
  - **实测证据**：`npm test` **105/105** 全通过；无头 Edge 本地实测 11 项 v8 核心交互（多选图标保留、极简模式、3 态主题、折叠分组、键盘搜索、粘贴去参弹框、实时查重、洞察三页、别名检索与 `Ctrl+Z` 撤销）全部通过且控制台 0 报错；`fuyu-nav` 已部署上线（Version `a197fe73-2134-472c-a961-621efa7c4aa1`），线上实测 `https://nav.o-ous.com/` 的 `/health` 200、`/manifest.webmanifest` 200、未登录门禁隔离与 HSTS/CSP/Permissions-Policy 生效、未登录 `/api/auth/status` 保持 `passkeyEnabled: true` 且隐藏 `passkeyCount`、无 Origin POST 返回 `403`、未登录 `/api/sync` 返回 `401`；GitHub Actions `pages build and deployment`（Run `51746758945`，对应 `395eac1`）跑绿，备用入口 `https://o-ocn.github.io/tablissng-widgets/apps.html` 实测 `HTTP 200` 且生效 `20261225-apps-v8`，仓库无草稿或残缺 Releases（0 Tags / 0 Releases）。

- [x] **2026-12-25 子域名协同加固与订阅待续轻角标联动（提交 `0f7d7fc` / `94e798d` / `9ccd7d1`，`fuyu-nav` Version `46fd5b2c-70a5-42c0-8bc3-992fcfbe7141`）**：
  - **隐私与资产解耦**：新增 `GET /robots.txt`（`Disallow: /`）与全站 `X-Robots-Tag: noindex, nofollow`；将 `apps.html` 与锁屏页的 `fuyu/20261218/*` 装饰图切至 `icons.o-ous.com` 自托管，并接入 `.o-ous.com` `fuyu_theme` 跨子域主题 Cookie 同步；
  - **订阅待续轻角标（经 DSH `6.3a` + `Kimi` 双模型复审收敛为纯计数）**：`worker/nav-worker.js` 新增已登录态 `GET /api/sub-badge`，通过 Service Binding `SUBSCRIPTION_MANAGER` + `INTERNAL_NAV_TOKEN` 向 `sub.o-ous.com/internal/due-summary` 拉取纯计数（移除 `nextDueDate`，仅返 `overdueCount` / `dueSoonCount` / `totalAttention`），`apps.html` 展示 `#subBadgePill`；
  - **实测与云端验证**：`npm test` **105/105** 全绿；`fuyu-nav` 部署成功（Version `46fd5b2c-70a5-42c0-8bc3-992fcfbe7141`）；线上实测未登录 `GET /api/sub-badge` 返回 `401`、`GET /robots.txt` 返回 `200` 含 `Disallow: /`、响应头含 `X-Robots-Tag: noindex, nofollow`；GitHub Actions `pages build and deployment`（[Run `51779988535`](https://github.com/o-ocn/tablissng-widgets/actions/runs/51779988535)）跑绿，0 草稿 Releases。

- [x] **2026-12-25 晚间：全分组英文副标题支持、自建网站归组、「AI 参考」分组与父域名图标回溯/默认小猫兜底（提交 `e612dff` / `97f6818` / `af6268e`，`fuyu-nav` Version `28bb8770-6669-4377-8c9e-d77f734912f7`，`tablissng-sync` Version `9a546d6e-a2f7-4a48-8cf8-4914684ffe17`）**：
  - **新建/自定义分组英文副标题全链路支持（`e612dff`）**：扩展 `sync-model.js`（前端缓存版本升至 `?v=42`）与 `worker/worker.js` 支持 `groups[].en` 可选英文副标题并保持旧客户端 100% 兼容；`apps.html` 新增 `guessGroupEn()` + `resolveGroupEn()`（支持常见中文分组与关键词自动匹配、非匹配中文兜底 `Collection`、纯英文名不重复），在「管理分组」新增与行内编辑均开放英文副标题输入框（留空即自动匹配），顶栏 `+ 分组` / 快捷菜单建组 / 导入书签均自动附带英文；
  - **自建站专属图标映射与云端整理（`e612dff` + Worker 自动提交 `93c34ab` / `109ec39`）**：在 `EXTRA_DOMAIN_ICONS` 补齐 `sub.o-ous.com`、`monitor.o-ous.com`、`vps.monitor.o-ous.com`、`ai.monitor.o-ous.com`、`rules.o-ous.com`、`loon.rules.o-ous.com`、`clash.rules.o-ous.com` 全部 200 可达图标；经官方 `PUT /sync` v3 乐观锁置顶新建 `mysite`（「我的网站」/ `My Sites`）收齐 9 项常用自建站（我的主页、浮屿私房菜谱、家庭音乐库、订阅管家、监控枢纽、VPS监控、Gemini监控、规则中心、图标库），新建 `ai_ref`（「AI 参考」/ `AI Reference`）收录「UI 风格图鉴」（`https://ui.nite07.com/`），原「主页」（`Home`）保留阡陌居与老王论坛，「网络代理」（`Network & Proxy`）补齐英文，「游戏社区」内重复「我的主页」安全移入回收站，云端书签 `90 → 94` 项（初始整理 revision `507233a7...`，补设 `ui.nite07.com` 显式图标后 revision `a76ef49f...`）；
  - **子域名图标父域回溯、默认小猫兜底与 DSH `gpt-6.3-astra` 独立复核修补（`97f6818` / `af6268e`）**：针对 `https://ui.nite07.com/` 子域名自身 404 且主域 `https://nite07.com/apple-touch-icon.png` 有 180×180 真实图标的场景，在 `apps.html` 新增 `/favicon.svg` 与安全父域名图标回溯（`resolveParentIconOrigins`，跳过常见共享托管后缀及全局两段式 ccTLD 公共后缀），移除会返回 404 灰色箭头的 DuckDuckGo 探测，彻底抓不到图标时按所有者偏好统一回落至 `https://icons.o-ous.com/icons/default-fallback.png`（「略——!!」小猫，仅在图片本身失败时退回首字母），并采纳 DSH `linux-do/gpt-6.3-astra` 复核建议升级 `ICON_PROBE_VERSION = 3` 自动失效旧占位图缓存；同步将云端 `site-airef-ui-nite07` 显式图标更新为 `https://nite07.com/apple-touch-icon.png` 实现首屏直出；
  - **实测与流水线证据**：`npm test` **108/108** 全通过；线上 `https://nav.o-ous.com/` 端到端登录核验确认未登录门禁正常、已登录首页加载新版 `apps.html`（`ICON_PROBE_VERSION = 3`、`DEFAULT_FALLBACK_ICON` 小猫生效、移除 DuckDuckGo 候选）与 `sync-model.js?v=42`、`/api/sync` 回传 11/11 分组均含 `en` 及 94 条书签且 `site-airef-ui-nite07` 图标为 `https://nite07.com/apple-touch-icon.png`，测试会话已退登清理；GitHub Actions `pages build and deployment`（[Run `51801949812`](https://github.com/o-ocn/tablissng-widgets/actions/runs/51801949812)，对应 `af6268e`）跑绿，仓库无草稿或残缺 Releases（0 Tags / 0 Releases）。

### 实测验证记录
- **v13 验收（2026-12-29）**。发布包在隔离 Edge 使用示例书签验证了 320 至 2560 像素的 17 种宽度、两种主题，无整页横向溢出。搜索与键盘选中、极简、切换主题、三种排序、七档数量、完整排行、分组和小组、折叠、新增、右键与触屏菜单、置顶、多入口、多选、场景及回收站入口均通过相应检查。无登录访问首页与 `/apps.html` 均只显示验证页，健康检查成功，书签及订阅计数接口均返回 401。主力 Edge 已登录实页确认夜色山景、同步状态、订阅角标和五张常用卡片同行，未向生产写入测试数据，未重新登录或实测实体手机。
- **单元测试（`npm test`）**：**127/127 全部通过（0 fail, 0 skipped）**：
  - `tests/nav-auth.test.mjs`：测试 PBKDF2 密码哈希、未登录全站拦截与严格 CSRF 403、`__Host-` Cookie 与旧 Cookie 平滑兼容、全端下线 `session_epoch`、IPv6 `/64` 限流与 DO 故障闭锁 503、未登录隐藏 `passkeyCount`、随机 `user.id`、`/manifest.webmanifest` 与 `Vary: Cookie`、WebAuthn ES256 全闭环与 `TablissSyncModel` 分组中文名/顺序合并（6 项子测试 pass）；
  - `tests/apps-page.test.mjs`：测试浮屿视觉令牌、云同步键互通、6 大类 68 项去重自托管预设、旧 12 分组一键安全整理、TOP 5 降序/近期衰减/置顶隐藏、子域名高清匹配、隐私图标开关、本地/局域网端口隔离、拖拽重排与空分组清理、批量移动/批量删除、v8 去追踪参数/HTML 书签解析/沉睡书签/原位恢复/并发脏标记保护、分组英文副标题自动匹配与自建站图标映射、父域名图标回溯与 `default-fallback.png` 兜底、**v4 搜分组（中/英/拼音首字母）与小组增删并拆/跨小组拖拽回归断言**（13 项子测试 pass）；
  - `tests/pairing.test.mjs`：验证器时间步、配对门禁、原子重放防护、限次、撤销和服务失败回报（8 项子测试 pass）；
  - `tests/shortcuts-features.test.mjs`：测试 Apple 磨砂样式、高清图标解析管道、Google S2 16x16 假兜底过滤、多页滑动、分组拖拽算法、全部预设图标 100% 自托管 PNG 断言、搜索框精简断言与独立深色卡片模式断言（17 项子测试 pass）；
  - `tests/sync-model.test.mjs`：测试 AES-GCM 数据模型、多版本兼容、并发合并冲突解决、站点墓碑与回收站清理、**v4 `subgroups`/`subgroupId`/200 条排序与并发新增不同小组逐小组合并**（40 项子测试 pass）；
  - `tests/worker.test.mjs`：测试 Cloudflare Worker 鉴权、409 冲突拦截、合法性校验、只读与写入隔离、逗号分隔多来源 CORS 白名单拦截、v3 `groups[].en` 往返、**v4 往返、v1/v2/v3 旧客户端 426 防降级与 `shortcuts.html` 透明保留云端小组**（16 项子测试 pass）；
  - `tests/sw-shell.test.mjs`：Service Worker 外壳缓存版本淘汰策略与时效性验证（17 项子测试 pass）；
  - 静态安全断言：响应与异常显式不回显口令、密钥或私钥内容。
- **2026-12-23 渲染、实机截图、线上页面与流水线验证证据**：
  - **无头浏览器实拍与 `v2` 图标实测**：
    - 1440×1080 昼夜双主题渲染与 TOP 5 模拟点击降序预览留存于会话目录 `C:\Users\oocn\.gemini\antigravity\brain\f0f7287b-4961-48a8-a16f-704ba2171570\fuyu_apps_preview.md`（`apps-preview-light.png`、`apps-preview-dark.png`；Bonjourr 透标对比见 `bonjourr_icons_preview.md`、`bonjourr-final-preview.png`）；
    - 无头 Edge 实测 `apps.html v2` 注入截图缺图样本与异常分组：6/6 全部命中高清图标——`DeepSeek API`（512×512）、`Muse`（128×128）、`Anyrouter`（128×128）、`Cloudflare`（512×512）、`哔哩哔哩`（512×512）、`订阅管家`（180×180），顶栏 `work`/`fun`/`g_muqommfz` 正确显示为「效率与网盘」「直播与趣味」「自定义分组」；
  - **主力 Edge 实机截图确认（`v1` 阶段，`media_1798027733791_61716e39.jpg`）**：实证主力 Edge 打开 `https://o-ocn.github.io/tablissng-widgets/apps.html` 已无感继承同域原云同步凭证并拉取云端书签（显示 81 项网站、15 个分组、回收站 11）；同时暴露出 `v1` 自建站点缺图与分组编号未映射问题，已由 `v2` (`c9a736b`) 修复；
  - **线上可访问性与云端流水线**：`https://o-ocn.github.io/tablissng-widgets/apps.html` 实测 `HTTP 200`（114,346 字符，已生效 `20261223-apps-v2`）；GitHub Actions `pages build and deployment` 跑绿（Run `51329849878` 对应 `c9a736b`），仓库无草稿或残缺 Releases；
  - **配套透标线上验活 (`o-ocn/icons` `fa58a26`)**：`fuyu-home.png`（117,557 B）、`chatgpt.png`（51,564 B）、`vps.png`（47,339 B）、`apps.png?v=2`（68,138 B）在 `https://icons.o-ous.com/icons/bonjourr/` 全部实测 `HTTP 200 image/png` 且 PNG 魔数合法，Cloudflare Pages（Run `51293292286`）与 GitHub Pages（Run `51293291128`）双工作流均跑绿。

---

## 四、历史决策（为什么这么做 / 放弃过什么）

### 1. 关键技术决定与原因
- **决定 1：全量采用 Apple App Store 官方 512×512 连续平滑圆角原画（Squircle PNG）**  
  -> **原因**：第三方 Favicon（大多为 16×16 或 32×32）在高分屏磨砂毛玻璃背景下严重模糊发虚；Apple App Store 官方原图为 512×512 超清母版，与 macOS / iPadOS Launchpad 视觉规范完美一致。
- **决定 2：iTunes Search API 按区域隔离获取官方资产**  
  -> **原因**：国内特色应用在 `country=cn` 下返回准确的高清正版原画；国际化应用在 `country=us` 下检索，彻底消除噪音与版本偏差。
- **决定 3：配对版本号参数穿透（`?v=34` / `?v=10`）**  
  -> **原因**：彻底穿透 Service Worker 运行时缓存及浏览器 HTTP 强缓存，用户硬刷新一次即可秒级完成全量图标与脚本升级。
- **决定 4：SHA 乐观并发锁控制**  
  -> **原因**：多台设备同时编辑书签时，后提交者收到 409 冲突，防止无条件覆盖云端新增数据造成书签丢失。
- **决定 5：设备首次配对后自动同步 (v36)**
  -> **原因**：v35 为免输口令将默认凭据放在公开页面，无法保密。v36 改为在每台设备上配对一次，口令由浏览器就地保存。
- **决定 6：VPS 监控双端高可用冗余 (v10)**  
  -> **原因**：优先通过自定义域名 `vps.monitor.o-ous.com` 加速并隐藏源站 IP，备选直连 `sslip.io:8444`，两道防线确保监控永不掉线。
- **决定 7：新建浮屿独立全量启动台 `apps.html`，而非直接改写旧 `shortcuts.html` (2026-12-23)**  
  -> **原因**：彻底保留 `shortcuts.html`（`?v=40`）在 TablissNG iframe 下的零滤镜兼容与原有交互习惯，同时让从 Bonjourr 点开的「全部应用」全屏页与 `o-ous.com` 浮屿系列视觉同源、阅读更舒展，互不互相牵制。
- **决定 8：新页预设收口为 6 大去重场景，对已同步用户的旧分组仅提供「可预览一键整理」而非静默覆写 (2026-12-23)**  
  -> **原因**：原有 12/14 分组过碎且存在重复站点不易定位；但保护已有云端真实书签是底线，不擅自覆盖用户数据，由用户预览前后变化后自行决定是否应用并回写云端。
- **决定 9：「最常访问 · TOP 5」与点击统计纯本机隔离存储 (`fuyu-apps-click-stats-v1`) (2026-12-23)**  
  -> **原因**：每次点击都触发云端写入会产生高频 GitHub 提交与 Worker 乐观锁 409 冲突；纯本机计数零延迟、不影响现有 v3 同步协议。
- **决定 10：Bonjourr 首页精简为单排 6 项 + 风格 A 透明悬空 512×512 PNG (`icons/bonjourr/`) (2026-12-23)**  
  -> **原因**：默认网站圆形/白底 favicon 在 Bonjourr 模糊壁纸上杂乱割裂；去掉分组仅留最高频 5 项 +「全部应用」入口，统一透标画风更耐看。
- **决定 11：`apps.html v2` 采用「107 枚自托管域名优先 + 共享解析缓存 + 异步多级探测」混合找图管道 (2026-12-23)**  
  -> **原因**：`v1` 仅认显式图标地址和预设 key，导致用户同步下来的自建/子域名书签（如 `DeepSeek API`、`Muse`、`Anyrouter`）退化为单字母占位；`v2` 既保证 107 枚已有个人图库资产零外链直出（含子域名继承），又为图库外自建站点提供去假地球的高清图标自动探测与本机缓存。
- **决定 12：`apps.html v8` 坚守平滑兼容红线（保留 `userVerification: "preferred"`、新增本机偏好零污染 v3 同步协议、`__Host-` Cookie 双名平滑升级）(2026-12-25)**  
  -> **原因**：线上已绑定多枚通行密钥且与旧版 `shortcuts.html` 共享 `data/sync.enc.json`；保留 `preferred` 与旧 Cookie 兼容读取可保证升级零锁号、零踢下线；别名/折叠/置顶/极简/隐私图标开关全部存在本机 `localStorage`，不扩改云端 v3 协议，确保旧客户端零冲突。
- **决定 13：分组英文副标题采用 `groups[].en` 可选字段上云 + 常见中文自动匹配/手动可改，并独立设立「我的网站」与「AI 参考」分组 (2026-12-25)**  
  -> **原因**：`groups[].en` 设为可选字段既让多设备跨端保持一致英文副标题，又不破坏旧版未传 `en` 的同步客户端；将 9 个高频自建站集中置顶为「我的网站（My Sites）」减少跨组查找，而把 `ui.nite07.com` 等设计/提示词灵感站点单独归入紧邻 AI 智能的「AI 参考（AI Reference）」分组，避免混杂在日常高频 AI 对话入口中。
- **决定 14：子域名缺图时安全回溯父域名图标并统一以自托管 `default-fallback.png`（「略——!!」小猫）作为最终兜底，同时引入 `ICON_PROBE_VERSION = 3` 缓存版本 (2026-12-25)**  
  -> **原因**：不少独立项目子域名（如 `ui.nite07.com`）未单独部署 favicon 而把高清图标放在主域根路径（`nite07.com/apple-touch-icon.png`）；通过过滤共享托管域名与两段式 ccTLD 公共后缀（如 `.co.uk` / `.com.cn`）可安全回溯主域而不误抓他人站点；最终彻底抓不到图时按所有者偏好回落至自托管小猫图标，并通过探针版本号自动淘汰浏览器里残留的旧占位图缓存。

### 2. 已尝试但已放弃的方案（★ 严禁后续 AI 重复踩坑）

- **放弃 DuckDuckGo `icons.duckduckgo.com/ip3/` 作为缺图站点兜底 (2026-12-25)**：
  - *背景与原因*：经对 `ui.nite07.com` 与不存在域名抓包实测，DuckDuckGo 在目标站点无图标时虽返回 HTTP 404，但响应体仍是一张合法的 48×48 灰色右箭头 PNG 且不带 CORS 响应头；浏览器 `<img>` 会正常解码并触发 `onload`（无法通过 `onerror` 或 canvas 采样识别），导致所有抓不到图标的站点都被劫持显示灰箭头，且永远无法触达自托管默认图。现已彻底移除，改为最终统一回落 `https://icons.o-ous.com/icons/default-fallback.png`（仅在该图本身加载失败时退回首字母）。

- **放弃 HTTPS 页面自动探测局域网 HTTP 书签在线状态 (2026-12-25)**：
  - *背景与原因*：在 `v8` 多模型会诊中曾有提案为所有书签做自动存活检测；经核查，`nav.o-ous.com` 为 HTTPS 站点，前端直接探测 `http://127.0.0.1` / 局域网地址及跨域公网网站会被 Mixed-Content 与 CORS 拦截产生大量假离线误报，故明确放弃。同时经源码交叉核实排除了多模型审查中与现状不符的误报（`sync-model.js` 已内置 30 天回收站/180 天墓碑清理、`passkey-crypto.js` 已恒定时间比对、`.shelf` 已有 `content-visibility: auto`）。

- **放弃手机管理页与五分钟开窗（v37）**：使用者要求可直接输入验证码。线上复现 Wrangler 打包注入未定义的客户端辅助函数，导致旧管理页停在加载中。Windows 旧工具的 Python urllib 请求在 Workers 域名收到 Cloudflare 1010，改用本机已验证的 Node 客户端。
- **放弃方案 1：带有应用文字排版的官方横版/带字 Logo**  
  - *尝试背景*：部分模型初始检索到带有中文字体字样的图标底图。
  - *失败/放弃原因*：在 48×48 / 64×64 小组件启动台尺寸下视觉极其拥挤局促、重心失衡，统一替换为纯正的官方独立圆角图标主体。
- **放弃方案 2：依赖第三方 Favicon 代理抓取（如 Google S2 或外部 CDN）**  
  - *尝试背景*：早期通过第三方 API 动态获取域名默认 favicon。
  - *失败/放弃原因*：国内访问极易被墙或超时，且 Google S2 对无图标网站会返回不可靠的 16×16 浅灰假球兜底图；现已全面放弃并收拢至 GitHub Pages 自建 `icons` 仓库集中托管。
- **放弃方案 3：直接将旧 `shortcuts.html` 作为 Bonjourr「全部应用」长期独立页 (2026-12-23)**  
  - *尝试背景*：先为 `shortcuts.html` 补齐了 `?v=40` 深色卡片独立模式，解决了顶层打开白底白字问题。
  - *替代原因*：旧页多页横滑网格与 12+ 细碎分组在大屏独立网页里仍偏拥挤难找；改由全新浮屿页 `apps.html` 承接独立全量入口，`shortcuts.html?v=40` 保留作为 TablissNG 兼容及备用页。

---

## 五、未完成事项（Bug / 风险 / 待核实 / 恢复办法）

### 1. 已知缺陷与技术债 (Known Issues)
- 暂无阻塞性 Bug。全部 68 款预设快捷方式图标均已自托管为 512×512 PNG；2026-12-27 两级分组（大组 → 小组）、搜分组与 v4 同步协议升级已通过 **117/117** 单元测试、DSH `qwen/kimi-k3.1-pro` 独立代码复核修补、无头 Edge 桌面/移动端实测及线上部署验收。

### 2. 待核实与下一阶段事项 (Open Questions / Unverified)
> 注：2026-11-30 记录的「主力 Edge TablissNG 三组件对齐」属于历史核验结果；主力 Edge 新标签页已于 2026-12-23 切换为 **Bonjourr v22.3.0**。以下环节留待日常使用顺手核验：

- [x] **主力 Edge 首次访问 `https://nav.o-ous.com/` 用管理密码解锁并绑定通行密钥**：用户已在主力 Edge 完成解锁并成功绑定通行密钥（线上 `NavAuthStore` 保持完好无损）。
- [ ] **[待核实] 主力 Edge 与手机真机补验其余功能（旧清单数量随个人收藏变化）**：刷新 `https://nav.o-ous.com/` 登录后确认：① 现有分组（含置顶「我的网站 / My Sites」9 站、「AI 参考 / AI Reference」与自建分组）英文副标题展示与「管理分组」手改英文体验；② `UI 风格图鉴` 正常显示 `NITE` 图标，以及任意彻底无图标站点回落显示「略——!!」小猫默认图（`default-fallback.png`）；③ 手机端订阅近 7 天待续轻角标（桌面已确认显示）、跨子域 `fuyu_theme=system` 昼夜实时同步，以及 `v8` 键盘搜索直达、`Ctrl+V` 贴网址收藏、分组折叠/打开全部、沉睡书签体检、JSON/HTML 备份导入、极简视图与手机端防误触拖拽及添加到主屏幕（PWA）。
- [ ] **[待核实] 主力 Edge Bonjourr 链接更新**：在 Bonjourr 中将「全部应用」链接更新为 `https://nav.o-ous.com/`（或导入已同步的 `bonjourr-22.3.0-oocn-2026-12-23.json`）。

### 3. 边界约束与潜在风险
- **绝对禁止手动篡改同步密文**：`data/sync.enc.json` 存储 Worker 加密后的真实书签数据（Worker 会自动向 `main` 推送 `Sync TablissNG shortcuts` 提交，如 `cd74977`、`baf2fba`），严禁手工编辑、格式化、清空或用旧副本覆盖该文件；
- **Public 仓库安全红线**：严禁提交任何个人 API Key、私钥正文、TOTP 密钥或未脱敏配置；
- **Git 历史铁律**：严禁 `git reset --hard`、严禁强推（force push）。推送前务必先 `git fetch origin main` 并 `git rebase origin/main`（或快进拉取）以保留远端 Worker 的同步提交。

### 4. 恢复起点与具体回退办法
- **只撤回 v13 云山版**。Cloudflare 的 `fuyu-nav` 可回退至 v12 `0acfb4a7-35d6-470c-8ba9-bdf6a419c22f`。源码只需在对齐远端后撤销 `ab98671`，测试通过再发布导航。不要回退同步服务、书签密文或认证存储。
- **仅撤回 2026-12-25 晚间默认小猫兜底与移除 DuckDuckGo（退回 `97f6818`）**：
  - 执行 `git revert af6268e` 并推送 `main`，再运行 `npm run nav:deploy`；不影响云端书签与通行密钥。
- **撤回 2026-12-25 晚间全部功能改动（分组英文副标题、自建站映射、父域名图标回溯与默认小猫兜底；恢复起点：`6b42b9c` / `fuyu-nav` Version `315aedf4-a605-405b-8745-b9f9d7b5014a` / `tablissng-sync` Version `ea0a0deb`）**：
  - 倒序执行 `git revert af6268e 97f6818 e612dff`（**切勿触碰 Worker 自动提交 `93c34ab`/`109ec39`/`42353b4` 中的 `data/sync.enc.json`**）并推送 `main`，再分别运行 `npm run worker:deploy` 与 `npm run nav:deploy`（或在 Cloudflare Workers 直接回滚至对应历史 Version ID）；云端书签中被清理的重复「我的主页」保留在 30 天回收站，新增与移动的条目可在页面管理分组/回收站随时调整，不影响通行密钥。
- **仅撤回 2026-12-25 晚间图标映射与持久化 `fuyu_theme=system` 同步（恢复起点：`b1e67d3` / `fuyu-nav` Version `46fd5b2c-70a5-42c0-8bc3-992fcfbe7141`）**：
  - 执行 `git revert 4512bd2` 并推送 `main`，再运行 `npm run nav:deploy`（或直接在 Cloudflare Workers 回滚 `fuyu-nav` 至 `46fd5b2c-70a5-42c0-8bc3-992fcfbe7141`）；云端书签中新增的 2 条入口可在页面回收站移除，不影响原 88 条书签与通行密钥。
- **仅撤回 2026-12-25 全子域名协同改造与订阅轻角标（恢复起点：`51ee137` / `fuyu-nav` Version `a197fe73-2134-472c-a961-621efa7c4aa1`）**：
  - 倒序执行 `git revert 4512bd2 9ccd7d1 94e798d 0f7d7fc` 并推送 `main`，再运行 `npm run nav:deploy`（或直接在 Cloudflare Workers 回滚 `fuyu-nav` 至 `a197fe73-2134-472c-a961-621efa7c4aa1`）；不影响云端书签密文与通行密钥。
- **仅撤回 `apps.html v8` 全面加固与六大新功能（恢复起点：`ec2403f` / `v7` 代码基线 `6c27b59`）**：
  - 执行 `git revert 395eac1` 并推送 `main`，再运行 `npm run nav:deploy`；云端加密书签（`data/sync.enc.json`）与线上已绑定的通行密钥均不受任何影响。
- **仅撤回 `apps.html v7` 交互与性能改动（退回 `v6` `350fa2b`）**：
  - 执行 `git revert 395eac1 6c27b59` 并推送 `main`，再运行 `npm run nav:deploy`。
- **仅撤回 `apps.html v5` 私人门禁与 Passkey 认证（退回 `v4` `144aff7`）**：
  - 执行 `git revert 3e1b6fc`（若已包含 v6–v8 需一并按倒序 revert `395eac1 6c27b59 350fa2b 3e1b6fc`）并推送 `main`，再分别运行 `npm run worker:deploy` 与 `npm run nav:deploy`；旧地址 `https://o-ocn.github.io/tablissng-widgets/apps.html` 与云端加密书签始终不受影响。
- **仅撤回 `apps.html v4` 长按拖拽与新版分组弹窗（退回 `v3` `feb114e`）**：
  - 按倒序 revert 至 `144aff7` 之前并推送 `main`；如需同步回退 `nav.o-ous.com` 线上页面再运行 `npm run nav:deploy`；如需下线 `nav.o-ous.com` 在 Cloudflare 删除 `fuyu-nav` Worker 即可，不影响 `https://o-ocn.github.io/tablissng-widgets/apps.html`。
- **仅撤回 `apps.html v3` 本地服务端口与分组优化（退回 `v2`）**：
  - 执行 `git revert feb114e` 并推送 `main`；云端本地服务条目可直接在 `apps.html` 删除（移入回收站）或通过官方同步接口恢复。
- **仅撤回 `apps.html v2` 图标探测与分组名修复（退回 `v1`）**：
  - 执行 `git revert c9a736b` 并推送 `main`（严禁覆盖 `data/sync.enc.json`）。
- **撤回整个浮屿独立页 `apps.html`（保留 `shortcuts.html?v=40` 与云端最新书签密文）**：
  - 执行 `git revert c9a736b 16ae7b7` 并推送 `main`。
- **连同 `shortcuts.html?v=40` 独立深色模式一并撤回**：
  - 执行 `git revert c9a736b 16ae7b7 42aeeff` 并推送 `main`（恢复至 `v39` 行为，同时保留期间 Worker 对 `data/sync.enc.json` 的所有提交）。
- **撤回配套 Bonjourr 4 枚透标 (`repo:icons`)**：
  - `repo:icons` 本次改动前基线提交为 `b617fe6`；如需撤回，在 `E:\Document\AI-Workspace\ChatGPT\icons` 执行 `git revert fa58a26 b458f15` 并推送 `main`，不影响既有 107 枚 Web 图标与 2,782 枚 Loon 图标。
- **恢复 Bonjourr 原始配置**：
  - 原始导出备份完整保存在 `e:\Download\IDM\bonjourr-22.3.0 2026-12-23 15_55_19.json`（从未修改），在 Bonjourr 设置 → 导入/导出中直接重新导入即可完全复原。

---

## 六、下一步计划（从哪里继续 / 具体工作）

1. **后续 AI 接手快速启动**：
   ```bash
   git fetch origin main
   git status
   npm test
   ```
   先对齐远端 Worker 可能新增的 `data/sync.enc.json` 提交，确认当前全套测试通过（v13 为 127 项）后再展开改动。
2. **优先完成本阶段 2 项真机待核实闭环**：
   在主力 Edge 与手机真机刷新 `https://nav.o-ous.com/` 目视验收当前分组英文副标题、「我的网站」9 站与「AI 参考」中 `UI 风格图鉴` 的 `NITE` 图标、无图标站点回落小猫默认图、`#subBadgePill` 订阅角标及 `v8` 核心交互/PWA 添加到主屏幕，并确认主力 Edge Bonjourr 中「全部应用」已指向 `https://nav.o-ous.com/`。
3. **日常维护与新图标收录规范**：
   若后续在 `apps.html` / `shortcuts.html` 新增预设快捷方式，优先通过 iTunes Search API 查询官方 512×512 原画（无官方 App 时矢量绘制 512×512 Apple 连续平滑圆角透明 PNG），入库至 [`o-ocn/icons`](https://github.com/o-ocn/icons)，再同步更新前端预设字典与单测（修改 `shortcuts.html` 时同步递增 `tabliss/shortcuts-widget.html` 版本号）；改动 `nav.o-ous.com` 前后端后务必执行 `npm test` 与 `npm run nav:deploy`。

---

## 附录：工程资产与安全规范

### 1. 关键文件与配置清单
| 路径 | 宿主 / 仓库 | 用途说明 |
| :--- | :---: | :--- |
| `apps.html` | 本地 / `nav.o-ous.com` / GitHub Pages | 浮屿私密书签导航主页面（`v8`：6 大类去重、键盘直达、粘贴收藏、折叠/打开全部、三页洞察、备份导入、极简模式与 PWA） |
| `worker/nav-worker.js` | 本地 / Cloudflare Worker (`fuyu-nav`) | `nav.o-ous.com` 边缘私人门禁网关（`__Host-` 会话、全端下线、严格 CSRF、安全头、Passkey 路由与 `/api/sync` 代理） |
| `worker/nav-auth-do.js` | 本地 / Cloudflare SQLite DO (`NavAuthStore`) | 通行密钥元数据、一次性 Challenge 防重放、IPv6 `/64` 与全局防爆破限流、`session_epoch` 强一致存储 |
| `worker/passkey-crypto.js` | 本地 / Cloudflare Worker (`fuyu-nav`) | 零依赖 WebAuthn ES256/RS256 签名验签、CBOR 解析与 AAGUID 厂商识别 |
| `worker/nav-login-html.js` | 本地 / Cloudflare Worker (`fuyu-nav`) | `nav.o-ous.com` 未登录锁屏门禁页（3 态主题、PWA 清单与 Passkey/密码双解锁） |
| `worker/nav-wrangler.toml` / `scripts/prepare-nav-dist.mjs` | 本地 / GitHub | `fuyu-nav` 部署配置与静态产物打包脚本（含 `/manifest.webmanifest` 生成） |
| `tests/nav-auth.test.mjs` / `tests/apps-page.test.mjs` | 本地 / GitHub | 门禁安全加固、Passkey 闭环与 `apps.html v8` 交互/纯逻辑/防回退自动化测试 |
| `shortcuts.html` / `tabliss/shortcuts-widget.html` | 本地 / GitHub Pages | TablissNG 快捷方式小组件与独立深色兼容页（单源维护 `?v=40`） |
| `search.html` / `tabliss/search-widget.html` | 本地 / GitHub Pages | Apple 风格紧凑搜索框小组件及宿主嵌入代码（`?v=17`） |
| `index.html` / `tabliss/vps-widget.html` | 本地 / GitHub Pages | VPS 监控器主页面及宿主嵌入代码（`?v=11`，双端高可用直连） |
| `sync-model.js` | 本地 / `nav.o-ous.com` / GitHub Pages | 书签数据模型与墓碑合并逻辑（`shortcuts.html` 与 `apps.html` 共用，v3 协议含 `groups`） |
| `worker/worker.js` | 本地 / Cloudflare Worker (`tablissng-sync`) | 跨设备加密同步后端网关，负责 AES-256-GCM 加解密、TOTP 配对与 SHA 乐观锁控制 |
| `data/sync.enc.json` | 本地 / GitHub | AES-256-GCM 书签存储密文（Worker 自动提交，严禁人工篡改） |
| `AI_HUB_SYNC.md` | 本地工程根目录 | AI-Project-Hub 标准同步申请入口文件 |
| `E:\Document\AI-Workspace\tablissng-widgets\2026-12-25_nav-multi-ai-review\` | 本机工作区（非 Git） | 2026-12-25 DSH 四模型（6.3a / Kimi / Qwen / GLM）独立审查留档（保留 30 天） |
| `E:\Document\AI-Workspace\tablissng-widgets\bonjourr-config\bonjourr-22.3.0-oocn-2026-12-23.json` | 本机工作区（非 Git） | Bonjourr v22.3.0 单排 6 项风格 A 导入配置（原始备份保留于 `e:\Download\IDM\bonjourr-22.3.0 2026-12-23 15_55_19.json`） |

### 2. 安全与凭据管理
- 凭据存储位置：Cloudflare Worker 环境变量与 GitHub App Secrets；
- 红线：严禁在本文档或公开日志中泄露任何真实私钥或未授权配置。

### 3. 所有者偏好合入记录 (2026-10-04；2026-11-30 同步补充)
- **母版来源**：`AI-HUB/templates/OWNER_PREFERENCES.md`，导入版本 `2026-10-04 / v1 (2026-11-17 / 2026-11-27 补充)`；
- **合入位置**：`AGENTS.md` 顶部来源标记与所有者偏好正文章节，保持规则一致性。
