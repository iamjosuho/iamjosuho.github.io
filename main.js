/* ============================================================
   Josuho — Craft Interactions (Theme, Live Clock, Topology, ⌘K)
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const isZh = (root.lang || '').toLowerCase().startsWith('zh');

  // 1. Theme Persistence (defaults to Obsidian Dark)
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'light' || savedTheme === 'dark') {
    root.setAttribute('data-theme', savedTheme);
  } else {
    root.setAttribute('data-theme', 'dark');
  }

  const toggleTheme = () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    showToast(
      next === 'dark'
        ? (isZh ? '已切換至深色模式' : 'Switched to Obsidian Dark')
        : (isZh ? '已切換至淺色模式' : 'Switched to Warm Alabaster')
    );
  };

  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  // 2. Live Taipei Clock (GMT+8)
  const clockEl = document.getElementById('taipei-clock');
  const updateClock = () => {
    if (!clockEl) return;
    try {
      const now = new Date();
      const fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Taipei',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      clockEl.textContent = `${fmt.format(now)} TPE`;
    } catch {
      clockEl.textContent = 'GMT+8 TPE';
    }
  };
  updateClock();
  setInterval(updateClock, 1000);

  // 3. Linear-style Card Spotlight Hover
  document.querySelectorAll('.craft-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    });
  });

  // 4. Interactive Always-on Multi-Agent Platform Inspector
  const nodes = document.querySelectorAll('.topo-node');
  const inspTitle = document.getElementById('inspector-title');
  const inspDesc = document.getElementById('inspector-desc');
  const inspMetricVal = document.getElementById('inspector-metric-val');
  const inspMetricLabel = document.getElementById('inspector-metric-label');

  const selectNode = (node) => {
    nodes.forEach((n) => n.classList.remove('active'));
    node.classList.add('active');
    if (inspTitle) inspTitle.textContent = node.dataset.title || '';
    if (inspDesc) inspDesc.textContent = node.dataset.desc || '';
    if (inspMetricVal) inspMetricVal.textContent = node.dataset.metricVal || '';
    if (inspMetricLabel) inspMetricLabel.textContent = node.dataset.metricLabel || '';
  };

  nodes.forEach((node) => {
    node.addEventListener('click', () => selectNode(node));
  });

  // 5. Copy Email Helper
  const copyEmail = async () => {
    const email = 'josuho.tw@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
      showToast(isZh ? `已複製 ${email}` : `Copied ${email}`);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };

  document.querySelectorAll('[data-copy-email]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      copyEmail();
    });
  });

  // 6. Toast Helper
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  // 7. Command Palette (⌘K / Ctrl+K)
  const cmdBackdrop = document.getElementById('cmd-backdrop');
  const cmdInput = document.getElementById('cmd-input');
  const cmdList = document.getElementById('cmd-list');
  const cmdTrigger = document.getElementById('cmd-trigger');
  const rootPrefix = document.body.dataset.root || '';
  const homePage = isZh ? `${rootPrefix}index.html` : `${rootPrefix}en.html`;

  const commands = isZh
    ? [
        { label: '前往：技術筆記 (Tech Blog)', hint: 'Blog', action: () => { window.location.href = `${rootPrefix}blog/`; } },
        { label: '前往：Always-on Multi-Agent Platform', hint: 'Featured', action: () => scrollToId('platform') },
        { label: '前往：代表系統與專案', hint: 'Systems', action: () => scrollToId('systems') },
        { label: '前往：工作經歷', hint: 'Experience', action: () => scrollToId('experience') },
        { label: '前往：技術能力與學歷', hint: 'Stack', action: () => scrollToId('stack') },
        { label: '前往：聯絡方式', hint: 'Contact', action: () => scrollToId('contact') },
        { label: '複製 Email (josuho.tw@gmail.com)', hint: 'Copy', action: copyEmail },
        { label: '切換深色 / 淺色主題', hint: 'Theme', action: toggleTheme },
        { label: '切換至 English 版本', hint: 'EN', action: () => { window.location.href = `${rootPrefix}en.html`; } },
        { label: '開啟 GitHub', hint: '↗', action: () => window.open('https://github.com/iamjosuho', '_blank') },
        { label: '開啟 LinkedIn', hint: '↗', action: () => window.open('https://www.linkedin.com/in/shou-hao-zhao-a4987b111', '_blank') },
      ]
    : [
        { label: 'Go to Tech Blog (繁中)', hint: 'Blog', action: () => { window.location.href = `${rootPrefix}blog/`; } },
        { label: 'Go to Always-on Multi-Agent Platform', hint: 'Featured', action: () => scrollToId('platform') },
        { label: 'Go to Selected Systems', hint: 'Systems', action: () => scrollToId('systems') },
        { label: 'Go to Experience', hint: 'Experience', action: () => scrollToId('experience') },
        { label: 'Go to Capabilities & Education', hint: 'Stack', action: () => scrollToId('stack') },
        { label: 'Go to Contact', hint: 'Contact', action: () => scrollToId('contact') },
        { label: 'Copy Email (josuho.tw@gmail.com)', hint: 'Copy', action: copyEmail },
        { label: 'Toggle Dark / Light Theme', hint: 'Theme', action: toggleTheme },
        { label: 'Switch to 繁體中文', hint: 'ZH', action: () => { window.location.href = `${rootPrefix}index.html`; } },
        { label: 'Open GitHub', hint: '↗', action: () => window.open('https://github.com/iamjosuho', '_blank') },
        { label: 'Open LinkedIn', hint: '↗', action: () => window.open('https://www.linkedin.com/in/shou-hao-zhao-a4987b111', '_blank') },
      ];

  let selectedIndex = 0;
  let filteredCommands = [...commands];

  function scrollToId(id) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.location.href = `${homePage}#${id}`;
    }
  }

  function renderCommands() {
    if (!cmdList) return;
    cmdList.innerHTML = '';
    filteredCommands.forEach((cmd, idx) => {
      const li = document.createElement('li');
      li.className = `cmd-item${idx === selectedIndex ? ' selected' : ''}`;
      li.innerHTML = `<span>${cmd.label}</span><span class="kbd">${cmd.hint}</span>`;
      li.addEventListener('click', () => {
        closeCmd();
        cmd.action();
      });
      li.addEventListener('mouseenter', () => {
        selectedIndex = idx;
        renderCommands();
      });
      cmdList.appendChild(li);
    });
  }

  function openCmd() {
    if (!cmdBackdrop) return;
    cmdBackdrop.classList.add('open');
    if (cmdInput) {
      cmdInput.value = '';
      filteredCommands = [...commands];
      selectedIndex = 0;
      renderCommands();
      setTimeout(() => cmdInput.focus(), 10);
    }
  }

  function closeCmd() {
    if (!cmdBackdrop) return;
    cmdBackdrop.classList.remove('open');
  }

  if (cmdTrigger) cmdTrigger.addEventListener('click', openCmd);
  if (cmdBackdrop) {
    cmdBackdrop.addEventListener('click', (e) => {
      if (e.target === cmdBackdrop) closeCmd();
    });
  }

  if (cmdInput) {
    cmdInput.addEventListener('input', () => {
      const q = cmdInput.value.trim().toLowerCase();
      filteredCommands = commands.filter(
        (c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)
      );
      selectedIndex = 0;
      renderCommands();
    });
  }

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdBackdrop && cmdBackdrop.classList.contains('open')) {
        closeCmd();
      } else {
        openCmd();
      }
      return;
    }

    if (!cmdBackdrop || !cmdBackdrop.classList.contains('open')) return;

    if (e.key === 'Escape') {
      closeCmd();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredCommands.length) {
        selectedIndex = (selectedIndex + 1) % filteredCommands.length;
        renderCommands();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredCommands.length) {
        selectedIndex = (selectedIndex - 1 + filteredCommands.length) % filteredCommands.length;
        renderCommands();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCommands[selectedIndex]) {
        const chosen = filteredCommands[selectedIndex];
        closeCmd();
        chosen.action();
      }
    }
  });

  // 8. Blog Index: Tag Filter & Instant Search
  const tagFilters = document.getElementById('blog-tag-filters');
  const blogSearch = document.getElementById('blog-search-input');
  const postCards = Array.from(document.querySelectorAll('.post-card[data-tags]'));
  const blogEmpty = document.getElementById('blog-empty');

  if (postCards.length) {
    let activeTag = 'all';
    const applyBlogFilter = () => {
      const q = (blogSearch ? blogSearch.value : '').trim().toLowerCase();
      let visibleCount = 0;
      postCards.forEach((card) => {
        const tags = (card.dataset.tags || '').toLowerCase().split(',').filter(Boolean);
        const searchBlob = (card.dataset.search || '').toLowerCase();
        const tagMatch = activeTag === 'all' || tags.includes(activeTag);
        const queryMatch = !q || searchBlob.includes(q);
        const show = tagMatch && queryMatch;
        card.style.display = show ? '' : 'none';
        if (show) visibleCount += 1;
      });
      if (blogEmpty) blogEmpty.style.display = visibleCount === 0 ? '' : 'none';
    };

    if (tagFilters) {
      tagFilters.addEventListener('click', (e) => {
        const btn = e.target.closest('.tag-pill');
        if (!btn) return;
        activeTag = (btn.dataset.tag || 'all').toLowerCase();
        tagFilters.querySelectorAll('.tag-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        applyBlogFilter();
      });
    }

    if (blogSearch) {
      blogSearch.addEventListener('input', applyBlogFilter);
    }
  }

  // 9. Blog Article: Copy Code Block
  document.querySelectorAll('.code-copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const block = btn.closest('.code-block');
      const code = block ? block.querySelector('pre code') : null;
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code.textContent || '');
        const prev = btn.textContent;
        btn.textContent = isZh ? '已複製' : 'Copied';
        showToast(isZh ? '已複製程式碼' : 'Code copied');
        setTimeout(() => { btn.textContent = prev; }, 1600);
      } catch {
        showToast(isZh ? '複製失敗' : 'Copy failed');
      }
    });
  });

  // 10. Blog Article: Sticky TOC Active Heading
  const tocLinks = Array.from(document.querySelectorAll('.toc-list a[href^="#"]'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    const headings = tocLinks
      .map((a) => document.getElementById(a.getAttribute('href').slice(1)))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            tocLinks.forEach((a) => {
              a.classList.toggle('active', a.getAttribute('href') === `#${id}`);
            });
          }
        });
      },
      { rootMargin: '-80px 0px -70% 0px', threshold: 0 }
    );
    headings.forEach((h) => observer.observe(h));
  }

  // 11. Blog Article: Image Lightbox (Click to Zoom)
  const proseImages = Array.from(document.querySelectorAll('.prose img'));
  if (proseImages.length) {
    const lightbox = document.createElement('div');
    lightbox.className = 'img-lightbox';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', isZh ? '圖片放大檢視' : 'Image zoom viewer');
    lightbox.innerHTML = `
      <button type="button" class="img-lightbox-close" aria-label="${isZh ? '關閉' : 'Close'}">
        <span>ESC</span>
        <span aria-hidden="true">×</span>
      </button>
      <button type="button" class="img-lightbox-nav prev" aria-label="${isZh ? '上一張圖片' : 'Previous image'}">‹</button>
      <figure class="img-lightbox-dialog">
        <img class="img-lightbox-img" src="" alt="" />
        <figcaption class="img-lightbox-bar">
          <span class="img-lightbox-caption"></span>
          <span class="img-lightbox-counter"></span>
        </figcaption>
      </figure>
      <button type="button" class="img-lightbox-nav next" aria-label="${isZh ? '下一張圖片' : 'Next image'}">›</button>
    `;
    document.body.appendChild(lightbox);

    const lbImg = lightbox.querySelector('.img-lightbox-img');
    const lbCaption = lightbox.querySelector('.img-lightbox-caption');
    const lbCounter = lightbox.querySelector('.img-lightbox-counter');
    const lbClose = lightbox.querySelector('.img-lightbox-close');
    const lbPrev = lightbox.querySelector('.img-lightbox-nav.prev');
    const lbNext = lightbox.querySelector('.img-lightbox-nav.next');

    let currentIdx = -1;
    let lastTrigger = null;

    const renderLightbox = (idx) => {
      currentIdx = (idx + proseImages.length) % proseImages.length;
      const target = proseImages[currentIdx];
      const src = target.currentSrc || target.getAttribute('src') || '';
      const alt = target.getAttribute('alt') || '';

      lbImg.src = src;
      lbImg.alt = alt;
      lbImg.classList.toggle('is-svg', /\.svg(\?|#|$)/i.test(src));

      lbCaption.textContent = alt;
      lbCaption.style.display = alt ? '' : 'none';

      const multi = proseImages.length > 1;
      lbPrev.hidden = !multi;
      lbNext.hidden = !multi;
      lbCounter.textContent = multi ? `${currentIdx + 1} / ${proseImages.length}` : '';
      lbCounter.style.display = multi ? '' : 'none';
    };

    const openLightbox = (idx, triggerEl) => {
      lastTrigger = triggerEl || null;
      renderLightbox(idx);
      lightbox.classList.add('open');
      document.body.style.overflow = 'hidden';
      lbClose.focus();
    };

    const closeLightbox = () => {
      if (!lightbox.classList.contains('open')) return;
      lightbox.classList.remove('open');
      document.body.style.overflow = '';
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    };

    proseImages.forEach((img, idx) => {
      img.setAttribute('tabindex', '0');
      img.setAttribute('role', 'button');
      const alt = img.getAttribute('alt');
      img.setAttribute(
        'aria-label',
        isZh
          ? (alt ? `放大檢視圖片：${alt}` : '放大檢視圖片')
          : (alt ? `Zoom image: ${alt}` : 'Zoom image')
      );
      img.addEventListener('click', () => openLightbox(idx, img));
      img.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(idx, img);
        }
      });
    });

    lbClose.addEventListener('click', closeLightbox);
    lbImg.addEventListener('click', closeLightbox);
    lbPrev.addEventListener('click', (e) => {
      e.stopPropagation();
      renderLightbox(currentIdx - 1);
    });
    lbNext.addEventListener('click', (e) => {
      e.stopPropagation();
      renderLightbox(currentIdx + 1);
    });
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft' && proseImages.length > 1) {
        renderLightbox(currentIdx - 1);
      } else if (e.key === 'ArrowRight' && proseImages.length > 1) {
        renderLightbox(currentIdx + 1);
      }
    });
  }
});
