# 项目同步申请单 (AI_HUB_SYNC.md)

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
  - 维护状态：生产稳定（长期维护）
  - 核心特征：覆盖 TablissNG 嵌入组件与 Bonjourr 配套的浮屿美学独立全量启动台（`apps.html`，6 大场景 + 本机 TOP 5 点击排行 + 同域云同步互通）；新设备用 Google Authenticator 六位码配对一次后自动同步书签。组件版本与待核实项以项目正式状态为准。
- **Hub 内项目状态指针 / 档案更新**：
  - 详细状态查阅项目根目录 [`PROJECT_STATE.md`](PROJECT_STATE.md)，同步入口为本文件。

---

## 三、对应事实源文件与实测证据
> 📌 **填写原则（写“最近同步摘要”，不写长期固定事实）**：本节只写**本次同步的验证方式与结论**，严禁写入会随时间漂移的固定数字或状态。这类内容一律留在项目唯一事实源 `PROJECT_STATE.md` 中，本文件只保留指向它的指针，避免同步单自身过期。

- **项目唯一事实源**：[`PROJECT_STATE.md`](PROJECT_STATE.md)（已包含完整六大核心支柱）
- **2026-12-23 阶段收尾验收**：配合主力 Edge 切换至 Bonjourr 新标签页，新增 `shortcuts.html` 独立深色卡片模式与浮屿美学独立全量应用启动台 `apps.html`（对齐 `o-ous.com` 昼夜双主题、重构 6 大去重分类、内置实时搜索与纯本机「最常访问 · TOP 5」降序排行，并与既有 Worker v3 加密同步及 TOTP 配对完全互通；随后按实机反馈迭代 `v2` 补齐 107 枚个人图库子域名匹配、多级站点图标异步探测与中文分组名回退），并生成单排 6 项 Bonjourr 导入配置（配套 4 枚透明悬空图标已入 `o-ocn/icons`）。全套单元测试通过，无头浏览器双主题与缺图站点实测、主力 Edge 自动继承云同步实机截图及 GitHub Pages 线上构建均已验证；`v2` 强刷后全量图标观感、Bonjourr 单排导入及一键整理回写已如实标为待核实，留待下一阶段验收。

---

## 四、安全与合规声明
- [x] 已确认无任何密码、Token、Cookie、API Key、私钥或完整订阅 URL 具体值；
- [x] 已确认无 AI 聊天记录、推理思考过程或操作流水账；
- [x] 变更内容经实际运行验证通过，具备真实性。
