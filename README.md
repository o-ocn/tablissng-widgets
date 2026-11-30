# TablissNG widgets

> [!IMPORTANT]
> ### 🤖 AI 协作者接手必读 (AI Onboarding Guide)
> 本项目采用根目录 **[`PROJECT_STATE.md`](PROJECT_STATE.md)** 作为当前项目状态的**唯一事实源（Single Source of Truth）**。  
> 任何新 AI（ChatGPT / Claude / Codex / Gemini 等）接手前，**必须首先读取 [`PROJECT_STATE.md`](PROJECT_STATE.md) 与 [`AGENTS.md`](AGENTS.md)**，严格遵守 `data/sync.enc.json` 严禁手工篡改原则与全套测试通过要求。

用于 TablissNG 新标签页的独立小组件。

- `index.html`：VPS 监控器
- `search.html`：Apple 风格搜索框
- `shortcuts.html`：分类快捷方式
- `sw.js`：快捷图标长期缓存
- `tabliss/vps-widget.html`：粘贴到 TablissNG 的 VPS 监控器 HTML
- `tabliss/search-widget.html`：粘贴到 TablissNG 自定义 HTML
- `tabliss/shortcuts-widget.html`：粘贴到 TablissNG 自定义 HTML
- `worker/`：快捷方式安全同步服务（Cloudflare Worker + GitHub App）

搜索引擎菜单在搜索框内部横向展开。DeepSeek 和 Gemini 会打开网页版并尝试复制问题，粘贴后由你提交。菜单里的「联想」开关仅用本机最近 20 条普通搜索补全，关闭时清空这份历史。

快捷图标由 Service Worker 缓存在当前浏览器中；VPS 监控器会先恢复上一次成功数据，再在后台请求最新状态。

各组件的有效嵌入地址与最新缓存穿透版本号统一在 `tabliss/` 嵌入文件中单源维护，请直接复制对应文件使用：

- 搜索框嵌入代码：[`tabliss/search-widget.html`](tabliss/search-widget.html)
- 快捷方式嵌入代码：[`tabliss/shortcuts-widget.html`](tabliss/shortcuts-widget.html)
- VPS 监控器嵌入代码：[`tabliss/vps-widget.html`](tabliss/vps-widget.html)

所有快捷方式采用统一数据结构，均支持编辑名称和网址、移动分组、删除并撤销；右键图标还可上传本地图片、填写 HTTPS 图片直链或恢复自动图标。右键空白区域可新增快捷方式，并打开「云端同步」。新设备在「云端同步」中直接输入 Google Authenticator 的六位验证码，之后自动同步。全局累计输错 5 次会锁住新设备配对，可用本机配对工具解除。已有同步口令可作为恢复方式。Worker 加密书签后再写入 GitHub。
