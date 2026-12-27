/* Helium Tools - Shared Left Sidebar Navigation & Common Utilities */
(() => {
  'use strict';

  const TOOLS = [
    { group: 'Suite', id: 'home', name: 'Home', href: './index.html', icon: 'apps', desc: 'All tools', color: '#a78bfa' },

    { group: 'Audio & Text', id: 'captions', name: 'Auto Captions', href: './captions.html', icon: 'subtitles', desc: 'Subtitles & styles', color: '#f59e0b' },
    { group: 'Audio & Text', id: 'audio-clean', name: 'Audio Cleaner', href: './audio-clean.html', icon: 'tune', desc: 'EQ, gate & LUFS', color: '#10b981' },
    { group: 'Audio & Text', id: 'silence-cut', name: 'Silence Cutter', href: './silence-cut.html', icon: 'content_cut', desc: 'Jump-cut pauses', color: '#f43f5e' },
    { group: 'Audio & Text', id: 'waveform', name: 'Waveform', href: './waveform.html', icon: 'graphic_eq', desc: 'Extract & visualize', color: '#06b6d4' },

    { group: 'Video', id: 'trim-merge', name: 'Trim & Merge', href: './trim-merge.html', icon: 'movie_filter', desc: 'Cut & join clips', color: '#6366f1' },
    { group: 'Video', id: 'reframe', name: 'Reframer', href: './reframe.html', icon: 'aspect_ratio', desc: '9:16 / 1:1 / 4:5 crop', color: '#a855f7' },
    { group: 'Video', id: 'speed', name: 'Speed Changer', href: './speed.html', icon: 'fast_forward', desc: 'Slow-mo & ramps', color: '#84cc16' },
    { group: 'Video', id: 'collage', name: 'Video Collage', href: './collage.html', icon: 'view_quilt', desc: 'Split-screen grids', color: '#d946ef' },

    { group: 'Design', id: 'progress-bar', name: 'Progress Bar', href: './progress-bar.html', icon: 'linear_scale', desc: 'Animated bars', color: '#3b82f6' },
    { group: 'Design', id: 'timer', name: 'Timers & Counters', href: './timer.html', icon: 'timer', desc: 'Count down, up & numbers', color: '#fb923c' },
    { group: 'Design', id: 'thumbnail', name: 'Image Editor', href: './thumbnail.html', icon: 'layers', desc: 'Multi-layer editor', color: '#ec4899' },

    { group: 'Tools', id: 'convert', name: 'Convert & Shrink', href: './convert.html', icon: 'swap_horiz', desc: 'Format & compress', color: '#14b8a6' },
    { group: 'Tools', id: 'gif-maker', name: 'GIF Maker', href: './gif-maker.html', icon: 'gif_box', desc: 'Looping GIFs', color: '#eab308' },
    { group: 'Tools', id: 'upscale', name: 'Upscaler', href: './upscale.html', icon: 'auto_fix_high', desc: 'Sharpen & enlarge', color: '#818cf8' },
    { group: 'Tools', id: 'frame-grabber', name: 'Frame Grabber', href: './frame-grabber.html', icon: 'photo_camera', desc: 'Save video stills', color: '#38bdf8' }
  ];

  const LOGO_SVG = `<img src="./shared/logo.png" width="24" height="24" alt="" aria-hidden="true" />`;

  function buildSidebar(activeId) {
    const rail = document.createElement('aside');
    rail.className = 'ht-rail';
    rail.setAttribute('aria-label', 'Helium Tools navigation');

    let navHtml = '';
    let lastGroup = '';
    for (const t of TOOLS) {
      if (t.group !== lastGroup) {
        lastGroup = t.group;
        navHtml += `<div class="ht-rail-group">${t.group}</div>`;
      }
      const cls = t.id === activeId ? 'ht-rail-link active' : 'ht-rail-link';
      navHtml += `<a class="${cls}" href="${t.href}" style="--tool-accent:${t.color};" data-name="${t.name.toLowerCase()} ${t.desc.toLowerCase()}" title="${t.name}"><span class="ht-ico-pill"><span class="ms sm">${t.icon}</span></span><span class="ht-label">${t.name}</span></a>`;
    }

    rail.innerHTML = `
      <div class="ht-rail-head">
        <a class="ht-brand" href="./index.html">${LOGO_SVG}<span>Helium Tools</span></a>
        <button id="htCollapseBtn" type="button" class="btn btn-ghost btn-icon" title="Collapse sidebar" aria-label="Collapse sidebar">
          <span class="ms sm">dock_to_left</span>
        </button>
      </div>
      <div class="ht-rail-search">
        <input id="htRailSearch" type="search" placeholder="Jump to tool…" aria-label="Filter tools" />
      </div>
      <nav class="ht-rail-nav">${navHtml}</nav>
      <div class="ht-rail-foot">
        <a href="https://github.com/UCursor/helium-tools" target="_blank" rel="noopener" title="MIT License · GitHub"><span class="ht-foot-text">MIT · GitHub</span><span class="ms sm" style="display:none">code</span></a>
        <a href="https://github.com/UCursor/helium-tools/blob/main/THIRD_PARTY_NOTICES.md" target="_blank" rel="noopener" class="ht-foot-text">Notices</a>
      </div>
    `;
    return rail;
  }

  let activeServiceId = 'suite';

  const SLUG_MAP = { thumbnail: 'image_editor' };

  function sanitizeSlug(s) {
    const key = String(s || activeServiceId || 'file').toLowerCase();
    if (SLUG_MAP[key]) return SLUG_MAP[key];
    return key.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'file';
  }

  function randomHex(len = 4) {
    try {
      const bytes = new Uint8Array(Math.ceil(len / 2));
      crypto.getRandomValues(bytes);
      return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').slice(0, len);
    } catch {
      return Math.floor(Math.random() * Math.pow(16, len)).toString(16).padStart(len, '0');
    }
  }

  function makeFilename(service, ext) {
    const slug = sanitizeSlug(service || activeServiceId);
    const cleanExt = String(ext || 'bin').toLowerCase().replace(/^\.+/, '').replace(/[^a-z0-9]/g, '') || 'bin';
    return `heliumtools_${slug}_0x${randomHex(4)}.${cleanExt}`;
  }

  function ensureHeliumFilename(filename) {
    const raw = String(filename || '');
    if (/^heliumtools_[a-z0-9_]+_0x[0-9a-f]+\.[a-z0-9]+$/i.test(raw)) return raw;
    const m = raw.match(/\.([a-z0-9]+)$/i);
    const ext = m ? m[1].toLowerCase() : 'bin';
    return makeFilename(activeServiceId, ext);
  }

  function mountShell({ activeId, title, subtitle, actionsHtml = '' }) {
    activeServiceId = sanitizeSlug(activeId || 'suite');
    const root = document.getElementById('ht-app') || document.body;
    const existingChildren = Array.from(root.childNodes);

    const layout = document.createElement('div');
    layout.className = 'ht-layout';
    if (localStorage.getItem('ht-rail-collapsed') === '1') {
      layout.classList.add('rail-collapsed');
    }
    if (localStorage.getItem('ht-right-collapsed') === '1') {
      layout.classList.add('right-collapsed');
    }
    const savedTheme = localStorage.getItem('ht-theme') || 'dark';
    if (savedTheme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }

    const rail = buildSidebar(activeId);
    const scrim = document.createElement('div');
    scrim.className = 'ht-scrim';

    const main = document.createElement('div');
    main.className = 'ht-main';

    const content = document.createElement('main');
    content.className = 'ht-page';
    for (const node of existingChildren) content.appendChild(node);
    const hasRightPanel = Boolean(content.querySelector('.ht-workspace > :nth-child(2)'));

    if (title) {
      const topbar = document.createElement('header');
      topbar.className = 'ht-topbar';
      topbar.innerHTML = `
        <div class="ht-topbar-left">
          <button id="htMobMenuBtn" type="button" class="btn btn-ghost btn-icon ht-mob-menu" aria-label="Open tools menu">
            <span class="ms">menu</span>
          </button>
          <h1 class="ht-topbar-title">${title}</h1>
          ${subtitle ? `<span class="ht-topbar-sub">${subtitle}</span>` : ''}
        </div>
        <div class="ht-topbar-right">
          ${actionsHtml}
          <a class="btn btn-xs" href="https://github.com/UCursor/helium-tools" target="_blank" rel="noopener" title="Star Helium Tools on GitHub" aria-label="Star Helium Tools on GitHub" style="height:32px;padding:0 12px;border-radius:12px;">
            <span class="ms sm" style="color:var(--amber);">star</span>
            <span class="ht-star-label">Star on GitHub</span>
          </a>
          <div class="ht-seg" id="htThemeSeg" role="group" aria-label="Color theme" style="padding:2px;border-radius:12px;">
            <button type="button" data-theme-val="light" class="${savedTheme === 'light' ? 'active' : ''}" style="height:26px;padding:0 9px;border-radius:9px;display:inline-flex;align-items:center;gap:4px;" title="Light Mode">
              <span class="ms sm">light_mode</span><span class="ht-star-label">Light</span>
            </button>
            <button type="button" data-theme-val="dark" class="${savedTheme !== 'light' ? 'active' : ''}" style="height:26px;padding:0 9px;border-radius:9px;display:inline-flex;align-items:center;gap:4px;" title="Dark Mode">
              <span class="ms sm">dark_mode</span><span class="ht-star-label">Dark</span>
            </button>
          </div>
          ${hasRightPanel ? `<button id="htRightCollapseBtn" type="button" class="btn btn-ghost btn-icon ht-right-toggle" title="Toggle right sidebar (])" aria-label="Toggle right sidebar"><span class="ms sm">dock_to_right</span></button>` : ''}
        </div>
      `;
      main.appendChild(topbar);
    }

    main.appendChild(content);

    layout.appendChild(rail);
    layout.appendChild(scrim);
    layout.appendChild(main);

    root.innerHTML = '';
    root.appendChild(layout);

    // Light / Dark Mode segmented switch
    const themeSeg = document.getElementById('htThemeSeg');
    if (themeSeg) {
      themeSeg.addEventListener('click', e => {
        const b = e.target.closest('button[data-theme-val]');
        if (!b) return;
        const val = b.dataset.themeVal;
        themeSeg.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
        if (val === 'light') {
          document.documentElement.setAttribute('data-theme', 'light');
          try { localStorage.setItem('ht-theme', 'light'); } catch {}
          toast('Light mode');
        } else {
          document.documentElement.removeAttribute('data-theme');
          try { localStorage.setItem('ht-theme', 'dark'); } catch {}
          toast('Dark mode');
        }
      });
    }

    // Collapse toggle (left sidebar)
    const colBtn = document.getElementById('htCollapseBtn');
    if (colBtn) {
      colBtn.title = 'Collapse sidebar ([)';
      colBtn.onclick = () => {
        const collapsed = layout.classList.toggle('rail-collapsed');
        try { localStorage.setItem('ht-rail-collapsed', collapsed ? '1' : '0'); } catch {}
        window.dispatchEvent(new Event('resize'));
      };
      document.addEventListener('keydown', e => {
        if (e.key === '[' && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
          e.preventDefault();
          colBtn.click();
        }
      });
    }

    // Collapse toggle (right inspector sidebar)
    const rightBtn = document.getElementById('htRightCollapseBtn');
    const syncRightBtn = () => {
      if (!rightBtn) return;
      const isCol = layout.classList.contains('right-collapsed');
      rightBtn.classList.toggle('active', isCol);
      rightBtn.setAttribute('aria-pressed', isCol ? 'true' : 'false');
      rightBtn.title = isCol ? 'Expand right sidebar (])' : 'Collapse right sidebar (])';
    };
    if (rightBtn) {
      syncRightBtn();
      rightBtn.onclick = () => {
        const collapsed = layout.classList.toggle('right-collapsed');
        try { localStorage.setItem('ht-right-collapsed', collapsed ? '1' : '0'); } catch {}
        syncRightBtn();
        window.dispatchEvent(new Event('resize'));
      };
      document.addEventListener('keydown', e => {
        if (e.key === ']' && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
          e.preventDefault();
          rightBtn.click();
        }
      });
    }

    // Mobile drawer toggle
    const mobBtn = document.getElementById('htMobMenuBtn');
    if (mobBtn) mobBtn.onclick = () => layout.classList.toggle('mob-open');
    scrim.onclick = () => layout.classList.remove('mob-open');

    // Track recently used tool (for Command Palette quick access)
    if (activeId && activeId !== 'home') {
      try {
        const prev = JSON.parse(localStorage.getItem('ht-recent') || '[]').filter(x => x !== activeId);
        prev.unshift(activeId);
        localStorage.setItem('ht-recent', JSON.stringify(prev.slice(0, 5)));
      } catch {}
    }

    // Quick tool filter
    const search = document.getElementById('htRailSearch');
    if (search) {
      search.oninput = () => {
        const q = search.value.trim().toLowerCase();
        rail.querySelectorAll('.ht-rail-link').forEach(a => {
          a.hidden = Boolean(q && !a.dataset.name.includes(q));
        });
      };
    }

    // Bind suite-wide Ctrl+K / Cmd+K Command Palette once
    if (!window.__htCmdkBound) {
      window.__htCmdkBound = true;
      document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          openCommandPalette();
        }
      });
    }
  }

  let cmdkBackdrop = null;
  function closeCommandPalette() {
    if (cmdkBackdrop) { cmdkBackdrop.remove(); cmdkBackdrop = null; }
  }
  function openCommandPalette() {
    if (cmdkBackdrop) { closeCommandPalette(); return; }
    let recentIds = [];
    try { recentIds = JSON.parse(localStorage.getItem('ht-recent') || '[]'); } catch {}

    const actions = [
      { kind: 'action', id: 'act-theme', name: 'Toggle Light / Dark Mode', desc: 'Switch workspace appearance', icon: 'contrast', group: 'Quick', run: () => {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        const btn = document.querySelector(`#htThemeSeg button[data-theme-val="${isLight ? 'dark' : 'light'}"]`);
        if (btn) btn.click();
      }},
      { kind: 'action', id: 'act-rail', name: 'Toggle Left Sidebar', desc: 'Shortcut: [', icon: 'dock_to_left', group: 'Quick', run: () => {
        const btn = document.getElementById('htCollapseBtn');
        if (btn) btn.click();
      }},
      { kind: 'action', id: 'act-gh', name: 'Star on GitHub', desc: 'UCursor/helium-tools', icon: 'star', group: 'Quick', run: () => {
        window.open('https://github.com/UCursor/helium-tools', '_blank', 'noopener');
      }}
    ];

    cmdkBackdrop = document.createElement('div');
    cmdkBackdrop.className = 'ht-cmdk-backdrop';
    cmdkBackdrop.setAttribute('role', 'dialog');
    cmdkBackdrop.setAttribute('aria-modal', 'true');
    cmdkBackdrop.setAttribute('aria-label', 'Command palette');
    cmdkBackdrop.innerHTML = `
      <div class="ht-cmdk-dialog">
        <div class="ht-cmdk-row">
          <span class="ms sm" style="color:var(--muted);">search</span>
          <input id="htCmdkInp" type="text" placeholder="Jump to any tool or action..." autocomplete="off" />
          <kbd style="font-family:var(--font-mono);font-size:10px;color:var(--muted);border:1px solid var(--line);padding:2px 6px;border-radius:5px;">ESC</kbd>
        </div>
        <div class="ht-cmdk-list" id="htCmdkList"></div>
        <div class="ht-cmdk-foot"><span>↑ ↓ navigate · Enter run</span><span>Ctrl K anywhere</span></div>
      </div>
    `;
    cmdkBackdrop.addEventListener('click', e => { if (e.target === cmdkBackdrop) closeCommandPalette(); });
    document.body.appendChild(cmdkBackdrop);

    const inp = cmdkBackdrop.querySelector('#htCmdkInp');
    const listEl = cmdkBackdrop.querySelector('#htCmdkList');
    let sel = 0;
    let items = [];

    const render = () => {
      const q = (inp.value || '').trim().toLowerCase();
      const recentTools = !q ? recentIds.map(id => TOOLS.find(t => t.id === id)).filter(Boolean) : [];
      const toolMatches = TOOLS.filter(t => !q || (t.name + ' ' + t.desc + ' ' + t.group).toLowerCase().includes(q));
      const actMatches = actions.filter(a => !q || (a.name + ' ' + a.desc).toLowerCase().includes(q));

      items = [...recentTools, ...toolMatches.filter(t => !recentTools.includes(t)), ...actMatches];
      sel = Math.min(sel, Math.max(0, items.length - 1));

      if (!items.length) {
        listEl.innerHTML = `<div style="padding:22px;text-align:center;color:var(--muted);font-size:12px;">No matching tools or actions</div>`;
        return;
      }

      let html = '';
      let idx = 0;
      const emit = (item, label) => {
        const cls = 'ht-cmdk-item' + (idx === sel ? ' selected' : '');
        html += `<button type="button" class="${cls}" data-i="${idx}"><span class="ms sm">${item.icon}</span><span>${item.name}<small>${item.desc}</small></span><span class="ht-cmdk-tag">${label}</span></button>`;
        idx++;
      };
      if (recentTools.length) {
        html += `<div class="ht-cmdk-sec">Recent</div>`;
        recentTools.forEach(t => emit(t, 'Recent'));
      }
      const restTools = toolMatches.filter(t => !recentTools.includes(t));
      if (restTools.length) {
        html += `<div class="ht-cmdk-sec">Tools</div>`;
        restTools.forEach(t => emit(t, t.group));
      }
      if (actMatches.length) {
        html += `<div class="ht-cmdk-sec">Actions</div>`;
        actMatches.forEach(a => emit(a, 'Action'));
      }
      listEl.innerHTML = html;
      listEl.querySelectorAll('.ht-cmdk-item').forEach(btn => {
        btn.addEventListener('click', () => runItem(items[Number(btn.dataset.i)]));
      });
    };

    const runItem = item => {
      if (!item) return;
      closeCommandPalette();
      if (item.run) item.run();
      else if (item.href) window.location.href = item.href;
    };

    inp.addEventListener('input', () => { sel = 0; render(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closeCommandPalette(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, items.length); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + Math.max(1, items.length)) % Math.max(1, items.length); render(); }
      else if (e.key === 'Enter' && items[sel]) { e.preventDefault(); runItem(items[sel]); }
    });
    render();
    inp.focus();
  }

  let toastTimer = 0;
  function toast(msg, isError = false) {
    let el = document.getElementById('ht-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ht-toast';
      el.className = 'ht-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('err', Boolean(isError));
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), isError ? 4200 : 2400);
  }

  // Real CDN Libraries (lazy-loaded): Lenis smooth scroll + canvas-confetti export burst
  const REDUCED_MOTION = () => Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let confettiLoad = null;
  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  function initLenis() {
    if (REDUCED_MOTION() || window.innerWidth <= 820) return;
    loadScriptOnce('https://cdn.jsdelivr.net/npm/lenis@1.1.20/dist/lenis.min.js')
      .then(() => {
        if (typeof window.Lenis !== 'function' || window.__htLenis) return;
        const lenis = new window.Lenis({ duration: 1.05, smoothWheel: true, touchMultiplier: 1.2 });
        window.__htLenis = lenis;
        function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
        requestAnimationFrame(raf);
      })
      .catch(() => {});
  }

  function microBurst() {
    if (REDUCED_MOTION()) return;
    if (typeof window.confetti === 'function') {
      window.confetti({
        particleCount: 28,
        spread: 58,
        startVelocity: 26,
        origin: { y: 0.88 },
        colors: ['#ffffff', '#d4d4d8', '#737373', '#f59e0b'],
        ticks: 110,
        disableForReducedMotion: true
      });
      return;
    }
    if (!confettiLoad) {
      confettiLoad = loadScriptOnce('https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js')
        .then(() => {
          if (typeof window.confetti === 'function') {
            window.confetti({
              particleCount: 28,
              spread: 58,
              startVelocity: 26,
              origin: { y: 0.88 },
              colors: ['#ffffff', '#d4d4d8', '#737373', '#f59e0b'],
              ticks: 110,
              disableForReducedMotion: true
            });
          }
        })
        .catch(() => {});
    }
  }

  initLenis();

  function saveBlob(blob, filename) {
    const finalName = ensureHeliumFilename(filename);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    microBurst();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return finalName;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = (s % 60).toFixed(1).padStart(4, '0');
    return `${m}:${r}`;
  }

  function fmtBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(2)} MB`;
  }

  function wireDropzone(el, input, onFiles) {
    if (!el || !input) return;
    el.addEventListener('click', e => { if (!e.target.closest('button, label, input')) input.click(); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => {
      if (input.files && input.files.length) onFiles(Array.from(input.files));
      input.value = '';
    });
    let depth = 0;
    el.addEventListener('dragenter', e => { e.preventDefault(); depth++; el.classList.add('drag'); });
    el.addEventListener('dragover', e => e.preventDefault());
    el.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) el.classList.remove('drag'); });
    el.addEventListener('drop', e => {
      e.preventDefault();
      depth = 0;
      el.classList.remove('drag');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        onFiles(Array.from(e.dataTransfer.files));
      }
    });
  }

  window.HeliumShell = { TOOLS, mountShell, openCommandPalette, toast, saveBlob, makeFilename, fmtTime, fmtBytes, wireDropzone, LOGO_SVG };
})();
