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
  - 核心特征：新设备在标签页输入 Google Authenticator 六位码完成一次配对，随后自动同步书签。组件版本以项目正式状态为准。
- **Hub 内项目状态指针 / 档案更新**：
  - 详细状态查阅项目根目录 [`PROJECT_STATE.md`](PROJECT_STATE.md)，同步入口为本文件。

---

## 三、对应事实源文件与实测证据
> 📌 **填写原则（写“最近同步摘要”，不写长期固定事实）**：本节只写**本次同步的验证方式与结论**，严禁写入会随时间漂移的固定数字或状态。这类内容一律留在项目唯一事实源 `PROJECT_STATE.md` 中，本文件只保留指向它的指针，避免同步单自身过期。

- **项目唯一事实源**：[`PROJECT_STATE.md`](PROJECT_STATE.md)（已包含完整六大核心支柱）
- **2026-11-30 同步验收**。项目测试全数通过。线上页面与发布源码一致，已配对的 Edge 标签页刷新后仍显示自动同步已开启。新设备六位码配对与错码锁定通过模拟测试，首次新设备生产配对见项目状态。

---

## 四、安全与合规声明
- [x] 已确认无任何密码、Token、Cookie、API Key、私钥或完整订阅 URL 具体值；
- [x] 已确认无 AI 聊天记录、推理思考过程或操作流水账；
- [x] 变更内容经实际运行验证通过，具备真实性。
