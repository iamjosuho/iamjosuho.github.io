---
title: 測試文章：驗證 pre-commit 增量編譯流程
date: 2026-12-15
description: 這是一篇用來驗證 Git pre-commit hook 自動增量編譯並收進同一次 commit 的測試文章。
tags: [Test, Workflow]
draft: false
---

## 測試項目

這篇文章只會 `git add posts/test-incremental-hook.md` 後直接 `git commit`，不手動執行建置腳本：

1. 觸發 `.githooks/pre-commit`
2. 增量編譯這篇新文章並更新列表頁、`rss.xml`、`sitemap.xml`
3. 自動把編譯結果加進**同一個 commit**

```bash
git add posts/test-incremental-hook.md
git commit -m "test: verify incremental pre-commit blog hook"
```
