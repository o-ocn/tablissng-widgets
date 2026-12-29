# 项目同步申请单 (AI_HUB_SYNC.md)

> 2026-12-30 · 仅书签站四景上线，数据与同步流程未改。项目归属及索引未变，发布依据与恢复见 [PROJECT_STATE.md](PROJECT_STATE.md)。

> 📌 **统一入口声明**：本项目采用本文件作为向 `AI-Project-Hub` 提交状态同步与索引更新的**标准入口文件**。  
> 存放位置：**必须存放在项目代码工程根目录**。

---

## 一、项目基础信息
- **项目名称**：TablissNG 前端组件 (`tablissng-widgets`)
- **项目物理路径 / 仓库地址**：`C:\Users\oocn\.zcode\workspace\default\tablissng-widgets` / `https://github.com/o-ocn/tablissng-widgets`
- **当前所处阶段**：生产稳定（长期维护）
- **同步申请类型**：
  - [x] 状态增量更新 (State Update)
  - [x] 里程碑/阶段完成 (Milestone Completed)

---

## 二、提议 Hub 变更内容 (Proposed Hub Changes)
- **PROJECT_INDEX.md 拟更新项**：
  - 维护状态：生产稳定（长期维护 · 2026-12-25 `nav.o-ous.com` v8+）
  - 核心特征：覆盖 TablissNG 嵌入组件、GitHub Pages 备用页与独立私密书签导航站 `https://nav.o-ous.com/`（`apps.html` v8+ + `fuyu-nav` 边缘私人门禁，Passkey 优先 + 管理密码兜底，登录后免 2FA 自动读写云端；具备同步防丢、键盘直达、粘贴收藏、触屏防误触与 PWA、JSON/HTML 备份导入、分组折叠/打开全部、沉睡书签体检、3 态主题与极简视图、全子域 `fuyu_theme` 同步与订阅待续纯计数轻角标、分组英文副标题自动匹配与云同步、父域名图标回溯及 `default-fallback.png` 默认兜底）。组件版本、验证与待核实项以项目正式状态为准。
- **Hub 内项目状态指针 / 档案更新**：
  - 详细状态查阅项目根目录 [`PROJECT_STATE.md`](PROJECT_STATE.md)，同步入口为本文件。

---

## 三、对应事实源文件与实测证据
> 📌 **填写原则（写“最近同步摘要”，不写长期固定事实）**：本节只写**本次同步的验证方式与结论**，严禁写入会随时间漂移的固定数字或状态。这类内容一律留在项目唯一事实源 `PROJECT_STATE.md` 中，本文件只保留指向它的指针，避免同步单自身过期。

- **项目唯一事实源**：[`PROJECT_STATE.md`](PROJECT_STATE.md)（已包含完整六大核心支柱）
- **2026-12-25 阶段增量验收（分组英文副标题、自建站/AI 参考归组与父域名图标回溯/默认小猫兜底）**：扩展 `sync-model.js`、`worker/worker.js` 与 `apps.html` 支持分组可选 `en` 英文副标题同步与中文自动匹配，补齐全部自建站专属图标映射并经官方同步接口完成「我的网站」「AI 参考」分组整理；新增 `/favicon.svg` 与安全父域名图标回溯，移除返回 404 灰箭头的 DuckDuckGo 兜底并按所有者确认统一启用自托管 `default-fallback.png` 最终兜底，经 DSH `gpt-6.3-astra` 独立只读复核并采纳探针缓存版本升级建议。全套自动化单元测试、`https://nav.o-ous.com/` 线上登录端到端核验与 GitHub Pages 自动部署流水线均已通过。

---

## 四、安全与合规声明
- [x] 已确认无任何密码、Token、Cookie、API Key、私钥或完整订阅 URL 具体值；
- [x] 已确认无 AI 聊天记录、推理思考过程或操作流水账；
- [x] 变更内容经实际运行验证通过，具备真实性。
