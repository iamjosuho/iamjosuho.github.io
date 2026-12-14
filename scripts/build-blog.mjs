#!/usr/bin/env node
/**
 * Zero-dependency incremental static blog builder for josuho.com
 *
 * Usage:
 *   node scripts/build-blog.mjs           # Incremental build (only changed posts)
 *   node scripts/build-blog.mjs --force   # Full rebuild
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SITE_URL = 'https://josuho.com';
const SITE_AUTHOR = 'Shou-Hao Zhao (Josuho)';
const POSTS_DIR = path.join(ROOT, 'posts');
const BLOG_DIR = path.join(ROOT, 'blog');
const RSS_PATH = path.join(ROOT, 'rss.xml');
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');

const GIT_DIR = path.join(ROOT, '.git');
const CACHE_PATH =
  fs.existsSync(GIT_DIR) && fs.statSync(GIT_DIR).isDirectory()
    ? path.join(GIT_DIR, 'blog-build-cache.json')
    : path.join(ROOT, '.blog-cache.json');

const FORCE = process.argv.includes('--force');

function sha256(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripQuotes(val) {
  const s = val.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, body: raw };
  }

  const yamlBlock = match[1];
  const body = match[2];
  const data = {};
  let currentKey = null;

  for (const line of yamlBlock.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (/^-\s+/.test(trimmed) && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(stripQuotes(trimmed.replace(/^-\s+/, '')));
      continue;
    }

    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;

    const key = kv[1];
    const val = kv[2].trim();
    currentKey = key;

    if (val === '') {
      data[key] = [];
    } else if (val.startsWith('[') && val.endsWith(']')) {
      data[key] = val
        .slice(1, -1)
        .split(',')
        .map((item) => stripQuotes(item))
        .filter(Boolean);
    } else if (val === 'true') {
      data[key] = true;
    } else if (val === 'false') {
      data[key] = false;
    } else {
      data[key] = stripQuotes(val);
    }
  }

  return { data, body };
}

function estimateReadingMinutes(text) {
  const plain = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_\-\[\]()]/g, ' ');
  const cjkCount = (plain.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const wordCount = (plain.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
  return Math.max(1, Math.ceil(cjkCount / 350 + wordCount / 220));
}

function slugifyHeading(text, usedIds) {
  const base = text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[`~!@#$%^&*()+=[\]{}\\|;:'",.<>/?]/g, '')
    .trim()
    .replace(/\s+/g, '-') || 'section';
  let id = base;
  let n = 2;
  while (usedIds.has(id)) {
    id = `${base}-${n++}`;
  }
  usedIds.add(id);
  return id;
}

function renderInline(text) {
  const codeTokens = [];
  let out = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  out = escapeHtml(out);

  // Images
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    return `<img src="${url}" alt="${alt}" loading="lazy" />`;
  });

  // Links
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const isExternal = /^https?:\/\//i.test(url);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${url}"${attrs}>${label}</a>`;
  });

  // Bold, italic, strikethrough
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');

  out = out.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
  return out;
}

function parseTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const toc = [];
  const usedIds = new Set();

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (/^\s*$/.test(line)) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fence = line.match(/^```([A-Za-z0-9_+-]*)\s*$/);
    if (fence) {
      const lang = fence[1] || 'text';
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing ```
      html.push(
        `<div class="code-block">` +
          `<div class="code-block-head"><span>${escapeHtml(lang)}</span>` +
          `<button type="button" class="code-copy-btn">複製</button></div>` +
          `<pre><code class="language-${escapeHtml(lang)}">${escapeHtml(codeLines.join('\n'))}</code></pre>` +
        `</div>`
      );
      continue;
    }

    // Headings
    const heading = line.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (heading) {
      const level = Math.max(2, heading[1].length); // normalize h1 inside body to h2
      const rawTitle = heading[2].trim();
      const renderedTitle = renderInline(rawTitle);
      const id = slugifyHeading(rawTitle, usedIds);
      if (level === 2 || level === 3) {
        toc.push({ level, id, text: rawTitle.replace(/`([^`]+)`/g, '$1') });
      }
      html.push(`<h${level} id="${escapeHtml(id)}">${renderedTitle}</h${level}>`);
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
      html.push('<hr />');
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      const paragraphs = quoteLines
        .join('\n')
        .split(/\n{2,}/)
        .map((p) => `<p>${renderInline(p.replace(/\n/g, '<br />'))}</p>`)
        .join('');
      html.push(`<blockquote>${paragraphs}</blockquote>`);
      continue;
    }

    // Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(lines[i + 1])
    ) {
      const headers = parseTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && !/^\s*$/.test(lines[i])) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*+]\s+/, ''))}</li>`);
        i += 1;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^```/.test(lines[i]) &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    html.push(`<p>${renderInline(paraLines.join(' '))}</p>`);
  }

  return { html: html.join('\n'), toc };
}

function renderShell({ title, description, canonicalUrl, ogType = 'website', rootPrefix, content }) {
  const fullTitle = `${title} | Shou-Hao Zhao (Josuho)`;
  return `<!DOCTYPE html>
<html lang="zh-TW" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fullTitle)}</title>
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" type="application/rss+xml" title="Shou-Hao Zhao (Josuho) 技術筆記 RSS" href="${SITE_URL}/rss.xml" />
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="theme-color" content="#0C0B0A" />

  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${SITE_URL}/og-preview.svg" />
  <meta property="og:locale" content="zh_TW" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${SITE_URL}/og-preview.svg" />

  <link rel="icon" href="${rootPrefix}favicon.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@1,6..72,400&family=Noto+Sans+TC:wght@400;500;600&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${rootPrefix}tokens.css" />
  <link rel="stylesheet" href="${rootPrefix}styles.css" />
  <link rel="stylesheet" href="${rootPrefix}blog.css" />

  <script>
    (function () {
      var saved = localStorage.getItem('theme');
      if (saved === 'light' || saved === 'dark') {
        document.documentElement.setAttribute('data-theme', saved);
      }
    })();
  </script>
</head>
<body data-root="${rootPrefix}">
  <div class="page-backdrop" aria-hidden="true"></div>

  <header class="site-header">
    <div class="header-inner">
      <a href="${rootPrefix}index.html" class="brand-mark">
        <span class="brand-dot" aria-hidden="true"></span>
        <span>Shou-Hao Zhao</span>
        <span class="mono" style="color: var(--text-muted); font-weight: 400;">/ josuho</span>
      </a>

      <ul class="nav-links">
        <li><a href="${rootPrefix}index.html#platform">Multi-Agent</a></li>
        <li><a href="${rootPrefix}index.html#systems">系統實績</a></li>
        <li><a href="${rootPrefix}index.html#experience">經歷</a></li>
        <li><a href="${rootPrefix}index.html#stack">能力</a></li>
        <li><a href="${rootPrefix}blog/" class="active">技術筆記</a></li>
        <li><a href="${rootPrefix}index.html#contact">聯絡</a></li>
      </ul>

      <div class="header-controls">
        <button type="button" class="cmd-trigger" id="cmd-trigger" aria-label="開啟快捷指令選單">
          <span class="cmd-label">指令</span>
          <span class="kbd">⌘K</span>
        </button>

        <button type="button" class="icon-btn" id="theme-toggle" aria-label="切換深淺主題" title="切換主題">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>
          </svg>
        </button>

        <div class="lang-pill" aria-label="語言切換">
          <a href="${rootPrefix}index.html" class="active">繁</a>
          <a href="${rootPrefix}en.html">EN</a>
        </div>
      </div>
    </div>
  </header>

  <main class="container">
${content}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>© 2026 ${SITE_AUTHOR} · Taipei, Taiwan</div>
      <div>按 <span class="kbd">⌘K</span> 開啟快捷導覽 · <a href="${rootPrefix}rss.xml" style="color: var(--text-secondary);">RSS</a> · <a href="${SITE_URL}" style="color: var(--text-secondary);">josuho.com</a></div>
    </div>
  </footer>

  <div class="cmd-backdrop" id="cmd-backdrop" role="dialog" aria-modal="true" aria-label="快捷指令選單">
    <div class="cmd-dialog">
      <div class="cmd-input-wrap">
        <span class="mono" style="color: var(--text-muted);">›</span>
        <input type="text" class="cmd-input" id="cmd-input" placeholder="輸入指令或章節名稱..." autocomplete="off" />
        <span class="kbd">ESC</span>
      </div>
      <ul class="cmd-list" id="cmd-list"></ul>
      <div class="cmd-footer">
        <span>↑↓ 選擇 · Enter 執行</span>
        <span>josuho.com</span>
      </div>
    </div>
  </div>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script src="${rootPrefix}main.js"></script>
</body>
</html>
`;
}

function renderBlogIndex(posts) {
  const allTags = Array.from(new Set(posts.flatMap((p) => p.tags))).sort((a, b) => a.localeCompare(b));

  const tagButtons = [
    `<button type="button" class="tag-pill active" data-tag="all">全部 (${posts.length})</button>`,
    ...allTags.map((tag) => `<button type="button" class="tag-pill" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`),
  ].join('\n        ');

  const cards = posts
    .map((post) => {
      const searchBlob = `${post.title} ${post.description} ${post.tags.join(' ')}`;
      const tagHtml = post.tags.map((t) => `<span class="post-tag">${escapeHtml(t)}</span>`).join('');
      return `      <a href="${escapeHtml(post.slug)}/" class="post-card craft-card" data-tags="${escapeHtml(post.tags.join(','))}" data-search="${escapeHtml(searchBlob)}">
        <div class="post-card-meta">
          <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>
          <span>·</span>
          <span>約 ${post.readingMinutes} 分鐘閱讀</span>
        </div>
        <h2 class="post-card-title">${escapeHtml(post.title)}</h2>
        <p class="post-card-excerpt">${escapeHtml(post.description)}</p>
        <div class="post-card-footer">
          <div class="post-tags">${tagHtml}</div>
          <span class="post-read-more">閱讀全文 →</span>
        </div>
      </a>`;
    })
    .join('\n');

  const content = `    <section class="blog-hero">
      <div class="blog-hero-top">
        <div>
          <div class="eyebrow"><span class="eyebrow-accent">WRITING /</span> TECH BLOG</div>
          <h1 class="blog-title">工程與架構 <span class="serif-italic">Notes</span></h1>
          <p class="blog-lead">記錄 Multi-Agent 平台、雲端基礎設施、AI 輔助研發流程與工程管理的實戰筆記。</p>
        </div>
        <a href="../rss.xml" class="blog-rss-link">
          <span>RSS Feed</span>
          <span>↗</span>
        </a>
      </div>
    </section>

    <section class="blog-toolbar" aria-label="文章篩選">
      <div class="tag-filters" id="blog-tag-filters">
        ${tagButtons}
      </div>
      <div class="blog-search">
        <span class="blog-search-icon" aria-hidden="true">/</span>
        <input type="search" id="blog-search-input" placeholder="搜尋文章標題或標籤..." aria-label="搜尋文章" />
      </div>
    </section>

    <section class="post-list" aria-label="文章列表">
${cards}
      <div class="blog-empty" id="blog-empty" style="${posts.length ? 'display:none;' : ''}">找不到符合條件的文章。</div>
    </section>`;

  return renderShell({
    title: '技術筆記',
    description: '趙守浩 (Josuho) 的技術部落格：Multi-Agent 平台、雲端架構、GitOps 與工程管理實戰筆記。',
    canonicalUrl: `${SITE_URL}/blog/`,
    rootPrefix: '../',
    content,
  });
}

function renderPostPage(post, rendered, prevPost, nextPost) {
  const tagHtml = post.tags.map((t) => `<span class="post-tag">${escapeHtml(t)}</span>`).join('');
  const hasToc = rendered.toc.length > 0;
  const tocHtml = hasToc
    ? `        <aside class="article-toc" aria-label="文章目錄">
          <div class="toc-title">On this page</div>
          <ul class="toc-list">
            ${rendered.toc
              .map(
                (item) =>
                  `<li class="toc-item-h${item.level}"><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`
              )
              .join('\n            ')}
          </ul>
        </aside>`
    : '';

  const navCards =
    prevPost || nextPost
      ? `      <nav class="article-nav" aria-label="上下篇文章">
        ${
          prevPost
            ? `<a href="../${escapeHtml(prevPost.slug)}/" class="article-nav-card prev">
          <div class="article-nav-label">← 較新文章</div>
          <div class="article-nav-title">${escapeHtml(prevPost.title)}</div>
        </a>`
            : '<div></div>'
        }
        ${
          nextPost
            ? `<a href="../${escapeHtml(nextPost.slug)}/" class="article-nav-card next">
          <div class="article-nav-label">較舊文章 →</div>
          <div class="article-nav-title">${escapeHtml(nextPost.title)}</div>
        </a>`
            : '<div></div>'
        }
      </nav>`
      : '';

  const content = `    <article class="article-wrap">
      <a href="../" class="article-back">← 回到技術筆記列表</a>

      <header class="article-header">
        <div class="article-meta">
          <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>
          <span>·</span>
          <span>約 ${post.readingMinutes} 分鐘閱讀</span>
          <span>·</span>
          <span>${SITE_AUTHOR}</span>
        </div>
        <h1 class="article-title">${escapeHtml(post.title)}</h1>
        ${post.description ? `<p class="article-desc">${escapeHtml(post.description)}</p>` : ''}
        ${tagHtml ? `<div class="post-tags">${tagHtml}</div>` : ''}
      </header>

      <div class="article-grid${hasToc ? '' : ' no-toc'}">
        <div class="prose">
${rendered.html}
        </div>
${tocHtml}
      </div>
${navCards}
    </article>`;

  return renderShell({
    title: post.title,
    description: post.description || post.title,
    canonicalUrl: `${SITE_URL}/blog/${post.slug}/`,
    ogType: 'article',
    rootPrefix: '../../',
    content,
  });
}

function renderRss(posts) {
  const items = posts
    .map((p) => {
      const url = `${SITE_URL}/blog/${p.slug}/`;
      const pubDate = new Date(`${p.date}T00:00:00+08:00`).toUTCString();
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid>${escapeXml(url)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(p.description)}</description>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Shou-Hao Zhao (Josuho) 技術筆記</title>
    <link>${SITE_URL}/blog/</link>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Multi-Agent 平台、雲端架構、GitOps 與工程管理實戰筆記。</description>
    <language>zh-TW</language>
${items}
  </channel>
</rss>
`;
}

function renderSitemap(posts) {
  const today = new Date().toISOString().slice(0, 10);
  const latestBlogDate = posts.length ? posts[0].date : today;
  const postUrls = posts
    .map(
      (p) => `  <url>
    <loc>${SITE_URL}/blog/${escapeXml(p.slug)}/</loc>
    <lastmod>${escapeXml(p.date)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>2026-12-09</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="zh-TW" href="${SITE_URL}/" />
    <xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}/en.html" />
  </url>
  <url>
    <loc>${SITE_URL}/en.html</loc>
    <lastmod>2026-12-09</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
    <xhtml:link rel="alternate" hreflang="zh-TW" href="${SITE_URL}/" />
    <xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}/en.html" />
  </url>
  <url>
    <loc>${SITE_URL}/blog/</loc>
    <lastmod>${escapeXml(latestBlogDate)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
${postUrls}
</urlset>
`;
}

function loadCache() {
  if (FORCE || !fs.existsSync(CACHE_PATH)) {
    return { builderHash: '', indexHash: '', posts: {} };
  }
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
  } catch {
    return { builderHash: '', indexHash: '', posts: {} };
  }
}

function main() {
  fs.mkdirSync(POSTS_DIR, { recursive: true });
  fs.mkdirSync(BLOG_DIR, { recursive: true });

  const builderHash = sha256(fs.readFileSync(__filename, 'utf8'));
  const cache = loadCache();
  const fullRebuild = FORCE || cache.builderHash !== builderHash;

  const mdFiles = fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith('.md'))
    .sort();

  const rawEntries = [];
  for (const file of mdFiles) {
    const filePath = path.join(POSTS_DIR, file);
    const raw = fs.readFileSync(filePath, 'utf8');
    const hash = sha256(raw);
    const defaultSlug = file.replace(/\.md$/, '');
    const cachedByFile = Object.values(cache.posts || {}).find((entry) => entry.file === file);

    if (!fullRebuild && cachedByFile && cachedByFile.hash === hash) {
      if (!cachedByFile.meta.draft) {
        rawEntries.push({
          ...cachedByFile.meta,
          file,
          hash,
          raw: null,
          body: null,
        });
      }
      continue;
    }

    const { data, body } = parseFrontmatter(raw);
    const slug = String(data.slug || defaultSlug).trim();
    const meta = {
      slug,
      title: String(data.title || slug),
      date: String(data.date || new Date().toISOString().slice(0, 10)),
      description: String(data.description || ''),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      draft: Boolean(data.draft),
      readingMinutes: estimateReadingMinutes(body),
    };

    if (!meta.draft) {
      rawEntries.push({ ...meta, file, hash, raw, body });
    }
  }

  // Sort newest first
  rawEntries.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

  const nextCachePosts = {};
  let builtCount = 0;
  let skippedCount = 0;

  for (let idx = 0; idx < rawEntries.length; idx += 1) {
    const post = rawEntries[idx];
    const prevPost = idx > 0 ? rawEntries[idx - 1] : null;
    const nextPost = idx < rawEntries.length - 1 ? rawEntries[idx + 1] : null;
    const navKey = `${prevPost ? `${prevPost.slug}:${prevPost.title}` : ''}|${nextPost ? `${nextPost.slug}:${nextPost.title}` : ''}`;

    const outDir = path.join(BLOG_DIR, post.slug);
    const outFile = path.join(outDir, 'index.html');
    const prevCached = cache.posts?.[post.slug];

    const needsBuild =
      fullRebuild ||
      !prevCached ||
      prevCached.hash !== post.hash ||
      prevCached.navKey !== navKey ||
      !fs.existsSync(outFile);

    if (needsBuild) {
      const body =
        post.body !== null
          ? post.body
          : parseFrontmatter(fs.readFileSync(path.join(POSTS_DIR, post.file), 'utf8')).body;
      const rendered = renderMarkdown(body);
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(outFile, renderPostPage(post, rendered, prevPost, nextPost), 'utf8');
      builtCount += 1;
      console.log(`  [build] blog/${post.slug}/index.html`);
    } else {
      skippedCount += 1;
    }

    nextCachePosts[post.slug] = {
      file: post.file,
      hash: post.hash,
      navKey,
      meta: {
        slug: post.slug,
        title: post.title,
        date: post.date,
        description: post.description,
        tags: post.tags,
        draft: post.draft,
        readingMinutes: post.readingMinutes,
      },
    };
  }

  // Clean up removed / drafted post directories
  const activeSlugs = new Set(rawEntries.map((p) => p.slug));
  let removedCount = 0;
  for (const entry of fs.readdirSync(BLOG_DIR, { withFileTypes: true })) {
    if (entry.isDirectory() && !activeSlugs.has(entry.name)) {
      fs.rmSync(path.join(BLOG_DIR, entry.name), { recursive: true, force: true });
      removedCount += 1;
      console.log(`  [clean] blog/${entry.name}/`);
    }
  }

  // Rebuild index / RSS / sitemap only if list metadata changed or files are missing
  const indexHash = sha256(
    JSON.stringify(
      rawEntries.map(({ slug, title, date, description, tags, readingMinutes }) => ({
        slug,
        title,
        date,
        description,
        tags,
        readingMinutes,
      }))
    )
  );

  const indexFile = path.join(BLOG_DIR, 'index.html');
  const needsIndex =
    fullRebuild ||
    cache.indexHash !== indexHash ||
    !fs.existsSync(indexFile) ||
    !fs.existsSync(RSS_PATH) ||
    !fs.existsSync(SITEMAP_PATH);

  if (needsIndex) {
    fs.writeFileSync(indexFile, renderBlogIndex(rawEntries), 'utf8');
    fs.writeFileSync(RSS_PATH, renderRss(rawEntries), 'utf8');
    fs.writeFileSync(SITEMAP_PATH, renderSitemap(rawEntries), 'utf8');
    console.log('  [build] blog/index.html, rss.xml, sitemap.xml');
  }

  fs.writeFileSync(
    CACHE_PATH,
    JSON.stringify({ builderHash, indexHash, posts: nextCachePosts }, null, 2),
    'utf8'
  );

  if (builtCount === 0 && removedCount === 0 && !needsIndex) {
    console.log(`[blog] Up to date (${skippedCount} posts skipped).`);
  } else {
    console.log(
      `[blog] Done: ${builtCount} built, ${skippedCount} skipped, ${removedCount} removed.`
    );
  }
}

main();
