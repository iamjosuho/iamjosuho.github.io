---
title: 打造 Always-on Multi-Agent 平台：從單一對話到可觀測的長駐系統
date: 2026-12-14
description: 分享把 AI Agent 從一次性 Demo 推進到生產環境的實戰筆記：任務編排、狀態隔離、權限邊界與可觀測性設計。
tags: [Multi-Agent, Architecture, AI Engineering]
draft: false
---

## 為什麼需要 Always-on 架構？

多數團隊剛開始導入 AI Agent 時，都是從「人觸發一次、模型回一次」的同步對話開始。這種模式在原型階段很快，但一旦要處理**跨系統排程、長耗時非同步任務、或是多角色協作**，很快就會撞上三個瓶頸：

1. **狀態遺失**：對話視窗關掉，脈絡就斷了。
2. **缺乏邊界**：所有工具權限混在同一組 Prompt，難以控管風險。
3. **不可觀測**：失敗時只看到一段模糊的錯誤，無法重現哪一步出了問題。

> Always-on Multi-Agent 的核心不是讓模型「一直跑」，而是把 Agent 當成**可排程、可恢復、可稽核的分散式 Worker** 來設計。

## 核心分層設計

在實務上，我習慣把平台拆成四個職責清楚的層次：

| 層級 | 職責 | 關鍵設計 |
| --- | --- | --- |
| Gateway / Router | 接收 Webhook、排程或使用者指令 | 統一驗簽、限流與事件去重 |
| Orchestrator | 拆解目標、指派子任務、彙整結果 | 狀態機持久化（可斷點續跑） |
| Specialized Agents | 各自只擁有最小必要工具集合 | 唯讀與寫入權限明確分離 |
| Observability | 記錄每次 Tool Call、Token 與延遲 | Trace ID 貫穿整個任務鏈 |

## 最小可行的任務合約

跨 Agent 協作最怕「用自然語言互傳模糊需求」。在進入下一階段前，先定義一份結構化的 Task Envelope，能大幅降低幻覺與重工：

```json
{
  "task_id": "tsk_20261214_001",
  "owner_role": "code-reviewer",
  "scope": ["services/billing/**"],
  "constraints": {
    "max_tool_calls": 12,
    "allow_write": false
  },
  "done_criteria": "輸出結構化風險清單與對應檔案行號"
}
```

### 權限與熔斷機制

- **預設最小權限**：研究型 Agent 只開讀取與檢索工具，不給寫入或部署權限。
- **步數與成本上限**：每個子任務都設定明確的 `max_tool_calls` 與逾時時間，避免無限重試燒光配額。
- **人類確認點（Human-in-the-loop）**：凡涉及外部發信、金流或生產變更，一律先產出 Diff 或摘要等待核准。

## 結語

這篇是技術部落格的第一篇範本文章，你可以直接修改 `posts/always-on-multi-agent-architecture.md` 或新增其他 `.md` 檔。之後只要執行 `git commit`，`pre-commit` hook 就會自動增量編譯有改動的文章並一併收進同一次 commit。
