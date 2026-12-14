# iamjosuho.github.io

GitHub Pages site for Shou-Hao Zhao (Josuho) — personal portfolio & technical blog (`https://josuho.com/`).

## Files

- `index.html` / `en.html`: Bilingual portfolio pages (繁體中文 / English)
- `tokens.css` / `styles.css` / `blog.css` / `main.js`: Shared design system, theme toggle, and `⌘K` command palette
- `posts/*.md`: Markdown source files for the tech blog (繁體中文為主)
- `scripts/build-blog.mjs`: Zero-dependency incremental static blog builder (Node.js built-ins only)
- `.githooks/pre-commit`: Git hook that incrementally compiles changed posts and stages outputs into the same commit
- `blog/`: Generated static blog index & article pages (committed for zero-CI GitHub Pages deployment)
- `rss.xml` / `sitemap.xml`: Auto-generated RSS feed and sitemap

## First-Time Setup (Required for Local & AI Agents)

After cloning this repository, bind the zero-dependency Git `pre-commit` hook once:

```bash
git config core.hooksPath .githooks
```

Verify it is active:

```bash
git config --get core.hooksPath
# Expected: .githooks
```

## Writing & Publishing Tech Blog Posts

1. Create a Markdown file under `posts/<slug>.md` with frontmatter:

```markdown
---
title: 文章標題
date: 2026-12-14
description: 簡短摘要，會顯示在列表頁與社群分享卡片（OG Preview）
tags: [Multi-Agent, Architecture]
draft: false
---

## 第一節

內文支援標準 Markdown、程式碼區塊、表格、引言與自動目錄（TOC）。
```

2. Stage and commit as usual:

```bash
git add posts/<slug>.md
git commit -m "post: add <slug>"
```

The `.githooks/pre-commit` hook will automatically:
- Run `node scripts/build-blog.mjs` in **incremental mode** (only recompiles `.md` files whose SHA-256 hash changed, cleans up deleted/drafted posts, and updates `blog/index.html`, `rss.xml`, `sitemap.xml` when needed).
- Automatically `git add -A blog rss.xml sitemap.xml` into the **same commit**.

### Manual Build Commands

```bash
# Incremental build (only changed posts; cache stored in .git/blog-build-cache.json)
node scripts/build-blog.mjs

# Force full rebuild of all posts and metadata
node scripts/build-blog.mjs --force
```

## Local Preview

Because this is a static site, any simple file server works:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` (portfolio) or `http://localhost:8000/blog/` (tech blog).

## GitHub Pages Deployment

Deployed directly from the default branch (`/ (root)`), no CI/CD workflow required.
Custom domain is configured via `CNAME` (`josuho.com`).
