# TablissNG Widgets 项目状态档案 (PROJECT_STATE.md)

> 📌 **单一事实源声明**：本项目采用本文件作为项目当前状态的**唯一事实源（Single Source of Truth）**。  
> ⚠️ **强制规范**：**必须完整包含以下六大核心支柱（缺少任何一项视为不合格交接）**。任何新 AI 接手前必须首先阅读本文件，完成实质工作后必须就地更新本文件。

---

## 一、项目目标（为什么做 / 终态目标）

- **核心定位与痛点**：
  - 解决个人浏览器新标签页（TablissNG fork）多设备间快捷方式配置漂移、冷启动弱网白屏、应用图标分辨率模糊不均、第三方外链失效及私密书签云端同步安全痛点；
  - 提供轻量、高性能、高度契合 Apple 原生磨砂质感的前端组件体系；
  - 实现每台设备配对一次后的静默同步，以及实时服务器健康状态展示。
- **长期终态目标**：
  - **核心嵌入组件（GitHub Pages 托管）**：
    - **分类快捷方式 (`shortcuts.html` / `tabliss/shortcuts-widget.html`)**：桌面式应用启动台，支持平滑拖拽排序、自定义分组、软删除回收站、端到端自愈迁移与右键定制；
    - **Apple 风格搜索框 (`search.html` / `tabliss/search-widget.html`)**：横向平滑切换多搜索引擎，iframe 紧凑防穿透；
    - **VPS 监控器 (`index.html` / `tabliss/vps-widget.html`)**：跨域展示服务器负载、内存、网络吞吐与健康状态，支持双端高可用熔断备用。
  - **跨端加密同步系统 (`sync-model.js` & `worker/`)**：基于 Cloudflare Worker + GitHub App 架构，书签数据由 Worker 使用 AES-256-GCM 加密后存入 `data/sync.enc.json`，依托 SHA 乐观锁实现冲突预防。
  - **离线韧性与版本化双缓存 (`sw.js`)**：通过 Service Worker 与版本号配对缓存，秒级冷启动并解决弱网白屏。

---

## 二、当前状态（做到哪里 / 运行事实）

- **当前阶段**：长期维护阶段
- **发布分支**：`main`，组件版本以 `tabliss/` 中的嵌入文件为准。
- **核心组件运行事实**：
  - `shortcuts.html` 嵌入地址版本号由 [`tabliss/shortcuts-widget.html`](tabliss/shortcuts-widget.html) 单源维护（当前 `?v=40`，2026-12-23 新增独立网页打开深色卡片模式 `:root.is-standalone`，解决配合 Bonjourr 独立打开时白底白字问题，同时保持 TablissNG 嵌入零滤镜不变）；
  - `vps-widget` 嵌入地址版本号由 [`tabliss/vps-widget.html`](tabliss/vps-widget.html) 单源维护（当前 `?v=11`）；
  - 搜索框嵌入地址版本由 [`tabliss/search-widget.html`](tabliss/search-widget.html) 维护（当前 `?v=17`，仅保留 Google / 百度 / Bing，恢复紧凑菜单宽度，已移除 DeepSeek、Gemini 与本机搜索联想）；
  - VPS 监控组件已全量对齐全新 `US-VMISS-TRI`（`68.68.250.223`）节点，配置主备双端高可用拉取；
  - 新设备在标签页直接输入六位验证码配对一次后自动同步。全局连续错 5 次时锁住新设备配对，由 Windows 工具解锁；旧有私密同步口令作为恢复方式；
  - 线上全部 68 款预设快捷方式已 100% 完成 512×512 Apple 连续平滑圆角高清 PNG 覆盖并全部自托管于 `o-ocn/icons`（零外链、零 `.ico`、零通用占位图）；
  - 单元测试套件持续守护：全套 93 项自动化测试 100% pass（含 `tests/apps-page.test.mjs` 4 项浮屿页与 TOP 5 降序校验）。
- **当前采用方案与架构**：
  - 前端静态页面托管于 GitHub Pages，图标资产由独立图库 [`o-ocn/icons`](https://github.com/o-ocn/icons) 提供 CORS-free 高清直链；
  - 数据模型严格区分预设站点（`ORIGINAL_PRESET_ICONS`）与自定义覆盖（`iconOverrides` / `customSites`），启动时触发无感自愈迁移。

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

- [x] **2026-12-23 配合 Bonjourr 切换：新增 `shortcuts.html` 独立深色卡片模式 (v40)、浮屿美学独立页 `apps.html` 与定制导入配置**：
  - **启动台独立视图 (`v39→v40`)**：为 `shortcuts.html` 新增首帧顶层窗口检测（`window.self === window.top` 添加 `:root.is-standalone`）与纯 CSS 深色渐变居中卡片样式（零 `backdrop-filter` / `filter:`，兼容既有 OOPIF 零滤镜红线），同时保留 TablissNG 嵌入原貌；`tabliss/shortcuts-widget.html` 版本号同步递增至 `?v=40`。
  - **浮屿美学独立应用页 (`apps.html`)**：严格对齐 `o-ous.com` 浮屿视觉规范（复用官方 `proof-paper.png`、`peaks-1920.webp`、`lake-1600.webp` 及日夜宣纸/深黛双令牌，共享 `fuyu_long_scroll_theme` 记忆），将旧版 12 分组重构为 6 大清晰场景（AI 智能 / 效率与网盘 / 影音社交 / 游戏社区 / 购物生活 / 直播与趣味，68 款去重自托管 PNG），内置实时搜索（`/` 快捷键）、横向轻卡片、最上方「最常访问 · TOP 5」按点击次数降序栏与完整「点击排行」（纯本机存储不污染云同步），并 100% 共享既有 `sync-model.js` v3 乐观锁、TOTP 六位码配对凭证与一键预览整理/去重助手（不改动旧 `shortcuts.html` 与 `data/sync.enc.json`；回退基线提交 `42aeeff`）。
  - **Bonjourr 22.3.0 定制配置**：在 `E:\Document\AI-Workspace\tablissng-widgets\bonjourr-config\bonjourr-22.3.0-oocn-2026-12-23.json` 生成单排 6 项透明悬空（风格 A）可一键导入配置，其中「全部应用」指向 `https://o-ocn.github.io/tablissng-widgets/apps.html`。

### 实测验证记录
- **测试命令**：`npm test`
- **实测证据**：**93/93 单元测试全部通过（0 fail, 0 skipped）**：
  - `tests/apps-page.test.mjs`：测试浮屿视觉令牌、云同步键互通、6 大类 68 项去重自托管预设、旧 12 分组一键安全整理与 TOP 5 点击降序算法（4 项子测试 pass）；
  - `tests/pairing.test.mjs`：验证器时间步、配对门禁、原子重放防护、限次、撤销和服务失败回报（8 项子测试 pass）；
  - `tests/shortcuts-features.test.mjs`：测试 Apple 磨砂样式、高清图标解析管道、Google S2 16x16 假兜底过滤、多页滑动、分组拖拽算法、全部预设图标 100% 自托管 PNG 断言、搜索框精简断言与独立深色卡片模式断言（17 项子测试 pass）；
  - `tests/sync-model.test.mjs`：测试 AES-GCM 数据模型、多版本兼容、并发合并冲突解决、站点墓碑与回收站清理（37 项子测试 pass）；
  - `tests/worker.test.mjs`：测试 Cloudflare Worker 鉴权、409 冲突拦截、合法性校验、只读与写入隔离（10 项子测试 pass）；
  - `tests/sw-shell.test.mjs`：Service Worker 外壳缓存版本淘汰策略与时效性验证（17 项子测试 pass）；
  - 静态安全断言：响应与异常显式不回显口令、密钥或私钥内容。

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

### 2. 已尝试但已放弃的方案（★ 严禁后续 AI 重复踩坑）

- **放弃手机管理页与五分钟开窗（v37）**：使用者要求可直接输入验证码。线上复现 Wrangler 打包注入未定义的客户端辅助函数，导致旧管理页停在加载中。Windows 旧工具的 Python urllib 请求在 Workers 域名收到 Cloudflare 1010，改用本机已验证的 Node 客户端。
- **放弃方案 1：带有应用文字排版的官方横版/带字 Logo**  
  - *尝试背景*：部分模型初始检索到带有中文字体字样的图标底图。
  - *失败/放弃原因*：在 48×48 / 64×64 小组件启动台尺寸下视觉极其拥挤局促、重心失衡，统一替换为纯正的官方独立圆角图标主体。
- **放弃方案 2：依赖第三方 Favicon 代理抓取（如 Google S2 或外部 CDN）**  
  - *尝试背景*：早期通过第三方 API 动态获取域名默认 favicon。
  - *失败/放弃原因*：国内访问极易被墙或超时，且 Google S2 对无图标网站会返回不可靠的 16×16 浅灰假球兜底图；现已全面放弃并收拢至 GitHub Pages 自建 `icons` 仓库集中托管。

---

## 五、未完成事项（Bug / 风险 / 待确认）

### 1. 已知缺陷与技术债 (Known Issues)
- 暂无阻塞性 Bug 或遗留技术债。全部 68 款预设快捷方式图标均已自托管为 512×512 PNG。

### 2. 待确认与排查事项 (Open Questions)
- 暂无待确认事项。主力 Edge（`Default` 配置文件，TablissNG 扩展）已核实对齐最新嵌入版本（`search.html?v=17`、`shortcuts.html?v=39`、`/?v=11`）。

### 3. 边界约束与潜在风险
- **绝对禁止手动篡改同步密文**：`data/sync.enc.json` 存储 Worker 加密后的真实书签数据，严禁手工编辑、格式化或清空该文件，所有变更由 Worker 同步流程生成；
- **Public 仓库安全红线**：严禁提交任何个人 API Key、私钥正文或未脱敏配置；
- **Git 历史铁律**：严禁 `git reset --hard`、严禁强推（force push）。遇到远端 Worker 同步提交时，使用 `git fetch` + `git rebase origin/main` 保持线性历史。

---

## 六、下一步计划（从哪里继续 / 具体工作）

1. **后续 AI 接手快速启动**：
   ```bash
   git status
   npm test
   ```
   确认本节所列全套测试通过后展开工作。
2. **日常维护与新图标收录规范**：
   若后续在 `shortcuts.html` 新增预设快捷方式，优先通过 iTunes Search API 查询官方 512×512 原画（无官方 App 时矢量绘制 512×512 Apple 连续平滑圆角透明 PNG），入库至 [`icons`](https://github.com/o-ocn/icons)，同步更新 `shortcuts.html` 字典并递增小组件版本号。

---

## 附录：工程资产与安全规范

### 1. 关键文件与配置清单
| 路径 | 宿主 / 仓库 | 用途说明 |
| :--- | :---: | :--- |
| `index.html` | 本地 / GitHub Pages | VPS 监控器主页面，双端高可用直连，展示 CPU/内存/吞吐 |
| `tabliss/vps-widget.html` | 本地 / GitHub Pages | 宿主 Tabliss 嵌入代码（单源维护版本号参数，详见该文件） |
| `shortcuts.html` | 本地 / GitHub Pages | 快捷方式主页面，内含预设字典、拖拽、回收站与自愈逻辑 |
| `tabliss/shortcuts-widget.html` | 本地 / GitHub Pages | 宿主 Tabliss 嵌入代码（单源维护版本号参数，详见该文件） |
| `sync-model.js` | 本地 / GitHub Pages | 书签数据模型与墓碑合并逻辑 |
| `worker/worker.js` | 本地 / Cloudflare Worker | 跨设备同步后端网关，负责鉴权与 SHA 乐观锁控制 |
| `data/sync.enc.json` | 本地 / GitHub | AES-256-GCM 书签存储密文（严禁人工篡改） |
| `AI_HUB_SYNC.md` | 本地工程根目录 | AI-Project-Hub 标准同步申请入口文件 |

### 2. 安全与凭据管理
- 凭据存储位置：Cloudflare Worker 环境变量与 GitHub App Secrets；
- 红线：严禁在本文档或公开日志中泄露任何真实私钥或未授权配置。

### 3. 所有者偏好合入记录 (2026-10-04；2026-11-30 同步补充)
- **母版来源**：`AI-HUB/templates/OWNER_PREFERENCES.md`，导入版本 `2026-10-04 / v1 (2026-11-17 / 2026-11-27 补充)`；
- **合入位置**：`AGENTS.md` 顶部来源标记与所有者偏好正文章节，保持规则一致性。
