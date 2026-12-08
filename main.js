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

  const commands = isZh
    ? [
        { label: '前往：Always-on Multi-Agent Platform', hint: 'Featured', action: () => scrollToId('platform') },
        { label: '前往：代表系統與專案', hint: 'Systems', action: () => scrollToId('systems') },
        { label: '前往：工作經歷', hint: 'Experience', action: () => scrollToId('experience') },
        { label: '前往：技術能力與學歷', hint: 'Stack', action: () => scrollToId('stack') },
        { label: '前往：聯絡方式', hint: 'Contact', action: () => scrollToId('contact') },
        { label: '複製 Email (josuho.tw@gmail.com)', hint: 'Copy', action: copyEmail },
        { label: '切換深色 / 淺色主題', hint: 'Theme', action: toggleTheme },
        { label: '切換至 English 版本', hint: 'EN', action: () => { window.location.href = 'en.html'; } },
        { label: '開啟 GitHub', hint: '↗', action: () => window.open('https://github.com/iamjosuho', '_blank') },
        { label: '開啟 LinkedIn', hint: '↗', action: () => window.open('https://www.linkedin.com/in/shou-hao-zhao-a4987b111', '_blank') },
      ]
    : [
        { label: 'Go to Always-on Multi-Agent Platform', hint: 'Featured', action: () => scrollToId('platform') },
        { label: 'Go to Selected Systems', hint: 'Systems', action: () => scrollToId('systems') },
        { label: 'Go to Experience', hint: 'Experience', action: () => scrollToId('experience') },
        { label: 'Go to Capabilities & Education', hint: 'Stack', action: () => scrollToId('stack') },
        { label: 'Go to Contact', hint: 'Contact', action: () => scrollToId('contact') },
        { label: 'Copy Email (josuho.tw@gmail.com)', hint: 'Copy', action: copyEmail },
        { label: 'Toggle Dark / Light Theme', hint: 'Theme', action: toggleTheme },
        { label: 'Switch to 繁體中文', hint: 'ZH', action: () => { window.location.href = 'index.html'; } },
        { label: 'Open GitHub', hint: '↗', action: () => window.open('https://github.com/iamjosuho', '_blank') },
        { label: 'Open LinkedIn', hint: '↗', action: () => window.open('https://www.linkedin.com/in/shou-hao-zhao-a4987b111', '_blank') },
      ];

  let selectedIndex = 0;
  let filteredCommands = [...commands];

  function scrollToId(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
});
