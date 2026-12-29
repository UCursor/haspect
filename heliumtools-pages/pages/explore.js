(() => {
  'use strict';

  HeliumShell.mountShell({
    activeId: 'explore',
    title: 'Explore Tools',
    subtitle: 'All 24 local creator tools + AI Co-Edit Studio'
  });

  const CATEGORIES = ['All', 'AI Studio', 'Audio', 'Video', 'Design', 'Export'];
  const TONES = ['tone-cobalt', 'tone-emerald', 'tone-magenta', 'tone-violet', 'tone-azure', 'tone-amber', 'tone-teal', 'tone-rose'];
  const NEW_TOOL_IDS = ['mockup', 'social-card', 'color-grade', 'bg-remove', 'lower-thirds', 'voice-fx', 'audio-mixer', 'pixel-dither', 'qr-barcode'];
  const NEW_ONLY_IDS = new Set(NEW_TOOL_IDS.concat(['ai-studio']));
  const STUDIO_HREF = './ai-studio.html';

  const META = {
    'ai-studio': {
      cat: 'AI Studio',
      desc: 'Bidirectional live AI co-editing with ChatGPT, Claude, and Cursor. Send the open project out and pull edits back without leaving the studio.',
      tags: ['ChatGPT', 'Claude', 'Cursor', 'Live bridge']
    },
    captions: {
      cat: 'Audio',
      desc: 'Transcribe speech locally with Whisper AI, 39 caption styles, 14 animations, Arabic/RTL fonts, and alpha export.',
      tags: ['Whisper AI', '39 styles', 'Arabic / RTL']
    },
    'audio-clean': {
      cat: 'Audio',
      desc: 'Clean voice recordings with live EQ, denoise, noise gate, compressor, and broadcast -14 LUFS normalization.',
      tags: ['-14 LUFS', 'Live EQ', 'Denoise']
    },
    'silence-cut': {
      cat: 'Audio',
      desc: 'Automatically jump-cut dead air and awkward pauses from videos or podcasts with EDL, SRT, and media export.',
      tags: ['Auto jump-cut', 'EDL / SRT', 'Waveform']
    },
    waveform: {
      cat: 'Audio',
      desc: 'Extract clean audio tracks from video files or render reactive animated waveform visuals for clips and podcasts.',
      tags: ['Extract audio', 'Reactive bars', 'WebM / WAV']
    },
    'voice-fx': {
      cat: 'Audio',
      desc: 'Shape a voice with local pitch, radio, robot, and telephone effects, plus a live mic chain that stays on this device.',
      tags: ['Pitch', 'Live mic', 'Radio']
    },
    'audio-mixer': {
      cat: 'Audio',
      desc: 'Mix multiple audio tracks, ride levels, and duck music under speech, then export one local file.',
      tags: ['Multi-track', 'Ducking', 'Levels']
    },
    'trim-merge': {
      cat: 'Video',
      desc: 'Precisely trim start/end ranges and stitch multiple video or audio clips together in order with FFmpeg.wasm.',
      tags: ['Multi-clip', 'Reorder', 'MP4 / WAV']
    },
    reframe: {
      cat: 'Video',
      desc: 'Convert landscape 16:9 videos into 9:16 Shorts/Reels, 1:1 square, or 4:5 vertical with crisp blur-fill backgrounds.',
      tags: ['9:16 Shorts', 'Blur fill', '1:1 / 4:5']
    },
    speed: {
      cat: 'Video',
      desc: 'Create smooth slow-motion, timelapses, and custom speed changes with pitch-controlled audio.',
      tags: ['Slow-mo', 'Timelapse', 'Pitch sync']
    },
    collage: {
      cat: 'Video',
      desc: 'Combine 2 to 4 videos or images into side-by-side, stacked vertical, 3-up bento, or 2x2 split-screen layouts.',
      tags: ['2 to 4 slots', 'Audio mix', 'Rounded gaps']
    },
    'color-grade': {
      cat: 'Video',
      desc: 'Grade video with 16 built-in LUTs plus lift, gamma, and gain so the look stays consistent across clips.',
      tags: ['16 LUTs', 'Lift gamma gain', 'Preview']
    },
    'bg-remove': {
      cat: 'Video',
      desc: 'Pull a chroma key or cut a subject to alpha, then export a transparent WebM or PNG for overlays.',
      tags: ['Chroma key', 'Alpha', 'Transparent']
    },
    thumbnail: {
      cat: 'Design',
      desc: 'Build multi-layer graphics with draggable media, custom fonts, snap guides, outlines, and transparent PNG export.',
      tags: ['Multi-layer', 'Custom fonts', 'Alpha PNG']
    },
    timer: {
      cat: 'Design',
      desc: 'Design countdowns, count-ups, and numeric counters with 12 styles, custom text layers, Web Audio ticks, and no-BG WebM export.',
      tags: ['No-BG WebM', 'Layers', '12 styles']
    },
    'progress-bar': {
      cat: 'Design',
      desc: 'Render 13 animated retention progress bar styles standalone with transparent background or burned directly onto video.',
      tags: ['Alpha WebM', 'Standalone', '13 styles']
    },
    'lower-thirds': {
      cat: 'Design',
      desc: 'Build animated lower-third title plates with names, roles, and accents, then export with a transparent background.',
      tags: ['Title plates', 'Alpha', 'Animated']
    },
    mockup: {
      cat: 'Design',
      desc: 'Drop a screenshot into Mac, phone, and browser frames for clean product shots you can export as PNG.',
      tags: ['Mac', 'Phone', 'Browser']
    },
    'social-card': {
      cat: 'Design',
      desc: 'Turn code or a quote into a shareable card with themes, fonts, and a one-click PNG export.',
      tags: ['Code cards', 'Quotes', 'PNG']
    },
    'pixel-dither': {
      cat: 'Design',
      desc: 'Restyle images with Bayer dither, halftone dots, or ASCII, including duotone palettes.',
      tags: ['Bayer', 'Halftone', 'ASCII']
    },
    upscale: {
      cat: 'Export',
      desc: 'Enlarge images and video up to 2x or 4x with Swin2SR AI super-resolution and Local WebAssembly Lanczos-3 + CAS.',
      tags: ['Swin2SR AI', 'Pure WASM', '2x / 4x']
    },
    convert: {
      cat: 'Export',
      desc: 'Transcode video, audio, and images across formats or shrink files down to an exact target MB size.',
      tags: ['Target MB', 'MP4 / WebM', 'WebP / MP3']
    },
    'gif-maker': {
      cat: 'Export',
      desc: 'Convert video segments into crisp palette-optimized forward, reverse, or boomerang looping GIFs.',
      tags: ['Palette GIF', 'Boomerang', 'Custom FPS']
    },
    'frame-grabber': {
      cat: 'Export',
      desc: 'Step frame-by-frame through any video to capture crisp full-resolution stills and contact sheets.',
      tags: ['Full-res PNG', 'Frame step', 'Contact sheet']
    },
    'qr-barcode': {
      cat: 'Export',
      desc: 'Design a styled QR code, set colors and quiet zone, then download a crisp SVG or PNG.',
      tags: ['SVG', 'PNG', 'Styled QR']
    }
  };

  const ORDER = [
    'ai-studio',
    'captions', 'audio-clean', 'silence-cut', 'waveform', 'voice-fx', 'audio-mixer',
    'trim-merge', 'reframe', 'speed', 'collage', 'color-grade', 'bg-remove',
    'thumbnail', 'timer', 'progress-bar', 'lower-thirds', 'mockup', 'social-card', 'pixel-dither',
    'upscale', 'convert', 'gif-maker', 'frame-grabber', 'qr-barcode'
  ];

  const BUNDLES = [
    {
      id: 'podcast',
      title: 'Podcast & Shorts Kit',
      sub: 'Captions, clean voice, jump cuts, 9:16, progress bars',
      tone: 'fld-cobalt',
      kind: 'filter',
      ids: ['captions', 'audio-clean', 'silence-cut', 'reframe', 'progress-bar'],
      front: '5 tools',
      mini: 'Podcast and Shorts'
    },
    {
      id: 'design',
      title: 'Design & Social Kit',
      sub: 'Editor, mockups, quote cards, lower thirds',
      tone: 'fld-magenta',
      kind: 'filter',
      ids: ['thumbnail', 'mockup', 'social-card', 'lower-thirds'],
      front: '4 tools',
      mini: 'Design and social'
    },
    {
      id: 'cinema',
      title: 'Cinema & Retro FX Kit',
      sub: 'Color, cutouts, dither, upscale, GIFs',
      tone: 'fld-violet',
      kind: 'filter',
      ids: ['color-grade', 'bg-remove', 'pixel-dither', 'upscale', 'gif-maker'],
      front: '5 tools',
      mini: 'Cinema and retro FX'
    },
    {
      id: 'ai',
      title: 'AI Co-Edit Studio',
      sub: 'Bidirectional live co-editing with ChatGPT, Claude, and Cursor',
      tone: 'fld-emerald',
      kind: 'link',
      href: STUDIO_HREF,
      front: 'Live co-edit',
      mini: 'ChatGPT, Claude, Cursor'
    }
  ];

  const ALL_TOOLS = ORDER.map((id, i) => {
    const t = HeliumShell.TOOLS.find(x => x.id === id);
    if (!t) return null;
    const meta = META[id] || {};
    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      href: t.href,
      icon: t.icon,
      short: t.desc,
      cat: meta.cat || 'Export',
      tone: TONES[i % TONES.length],
      desc: meta.desc || t.desc,
      tags: meta.tags || [],
      badge: id === 'ai-studio' ? 'coedit' : (NEW_TOOL_IDS.indexOf(id) >= 0 ? 'new' : '')
    };
  }).filter(Boolean);

  let activeCat = 'All';
  let activeBundle = null;
  let newOnly = false;

  const filtersEl = document.getElementById('expFilters');
  const gridEl = document.getElementById('expGrid');
  const searchEl = document.getElementById('expSearch');
  document.getElementById('expPaletteBtn')?.addEventListener('click', () => {
    if (window.HeliumShell && typeof HeliumShell.openPalette === 'function') HeliumShell.openPalette();
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
  });
  const bundlesEl = document.getElementById('expBundles');
  const newOnlyEl = document.getElementById('expNewOnly');
  const bundleLiveEl = document.getElementById('expBundleLive');
  const bundleChipEl = document.getElementById('expBundleChip');
  const bundleClearEl = document.getElementById('expBundleClear');
  const bundleLaunchEl = document.getElementById('expBundleLaunch');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function toolById(id) {
    return HeliumShell.TOOLS.find(t => t.id === id) || null;
  }

  function goStudio(e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const href = (e.currentTarget && e.currentTarget.getAttribute('href')) || STUDIO_HREF;
    HeliumShell.navigateSpa(href);
  }

  function pool() {
    return newOnly ? ALL_TOOLS.filter(t => NEW_ONLY_IDS.has(t.id)) : ALL_TOOLS;
  }

  function renderFilters() {
    const base = pool();
    filtersEl.innerHTML = '';
    for (const cat of CATEGORIES) {
      const count = cat === 'All' ? base.length : base.filter(t => t.cat === cat).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'exp-chip' + (cat === activeCat ? ' active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', cat === activeCat ? 'true' : 'false');
      btn.innerHTML = esc(cat) + ' <span>' + count + '</span>';
      btn.addEventListener('click', () => {
        activeCat = cat;
        renderFilters();
        render();
      });
      filtersEl.appendChild(btn);
    }
  }

  function syncBundleUi() {
    bundlesEl.querySelectorAll('.exp-kit').forEach(el => {
      const on = el.dataset.bundle === activeBundle;
      el.classList.toggle('is-active', on);
      if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const bundle = BUNDLES.find(b => b.id === activeBundle);
    if (!bundle || bundle.kind !== 'filter') {
      bundleLiveEl.hidden = true;
      return;
    }
    bundleChipEl.textContent = bundle.title;
    bundleLiveEl.hidden = false;
  }

  function selectBundle(id) {
    activeBundle = activeBundle === id ? null : id;
    if (activeBundle) activeCat = 'All';
    renderFilters();
    syncBundleUi();
    render();
    if (activeBundle) gridEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function resetAll() {
    searchEl.value = '';
    activeCat = 'All';
    activeBundle = null;
    newOnly = false;
    newOnlyEl.checked = false;
    renderFilters();
    syncBundleUi();
    render();
    searchEl.focus();
  }

  function visibleTools() {
    const q = (searchEl.value || '').trim().toLowerCase();
    const bundle = BUNDLES.find(b => b.id === activeBundle && b.kind === 'filter');
    let list = ALL_TOOLS.filter(t => {
      if (newOnly && !NEW_ONLY_IDS.has(t.id)) return false;
      if (bundle && bundle.ids.indexOf(t.id) < 0) return false;
      if (activeCat !== 'All' && t.cat !== activeCat) return false;
      if (!q) return true;
      const hay = [t.name, t.desc, t.short, t.slug, t.cat].concat(t.tags).join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    if (bundle) {
      list.sort((a, b) => bundle.ids.indexOf(a.id) - bundle.ids.indexOf(b.id));
    }
    return list;
  }

  function render() {
    const q = (searchEl.value || '').trim();
    const list = visibleTools();
    gridEl.innerHTML = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'exp-empty';
      const msg = q
        ? 'No tools matched "' + esc(q) + '"'
        : 'No tools in this view';
      empty.innerHTML = '<span class="ms lg">search_off</span><div>' + msg + '</div><button type="button" class="btn btn-xs" id="expResetBtn">Reset filter</button>';
      gridEl.appendChild(empty);
      document.getElementById('expResetBtn').addEventListener('click', resetAll);
      return;
    }

    const GROUP_ORDER = ['AI Studio', 'Audio', 'Video', 'Design', 'Export'];
    const GROUP_LABELS = {
      'AI Studio': 'AI Co-Edit',
      Audio: 'Audio & Voice',
      Video: 'Video Editing',
      Design: 'Design & Motion',
      Export: 'Export & Utility'
    };

    const THUMBS = {
      'ai-studio': '<rect x="26" y="34" width="66" height="58" rx="9" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="36" y="47" width="44" height="6" rx="3" fill="var(--th-muted)" opacity="0.5"/><rect x="36" y="59" width="32" height="6" rx="3" fill="var(--th-muted)" opacity="0.35"/><rect x="36" y="72" width="36" height="10" rx="5" fill="var(--th-accent)"/><path d="M98 63 H142" stroke="var(--th-accent)" stroke-width="2" stroke-dasharray="4 3"/><circle cx="120" cy="63" r="14" fill="var(--th-accent)"/><text x="120" y="67" text-anchor="middle" font-size="9" font-weight="700" font-family="monospace" fill="#fff">?ai</text><rect x="148" y="28" width="66" height="70" rx="9" fill="var(--th-panel)" stroke="var(--th-accent)" stroke-width="1.5"/><rect x="158" y="38" width="46" height="30" rx="5" fill="var(--th-soft)"/><rect x="158" y="75" width="46" height="5" rx="2.5" fill="var(--th-muted)" opacity="0.45"/><rect x="158" y="85" width="30" height="5" rx="2.5" fill="var(--th-muted)" opacity="0.3"/>',
      captions: '<rect x="28" y="18" width="184" height="90" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="44" y="30" width="152" height="44" rx="6" fill="var(--th-soft)" opacity="0.65"/><rect x="52" y="82" width="40" height="14" rx="4" fill="var(--th-muted)" opacity="0.28"/><rect x="97" y="80" width="48" height="18" rx="5" fill="var(--th-accent)"/><rect x="150" y="82" width="38" height="14" rx="4" fill="var(--th-muted)" opacity="0.28"/>',
      'audio-clean': '<rect x="22" y="22" width="196" height="82" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><path d="M34 63 L42 36 L48 88 L56 42 L62 84 L70 38 L78 82 L86 48 L94 76 L102 44 L110 78 L116 63" fill="none" stroke="var(--th-muted)" stroke-width="2" stroke-linejoin="round"/><line x1="120" y1="30" x2="120" y2="96" stroke="var(--th-accent)" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M124 63 Q138 42 152 63 T180 63 T206 63" fill="none" stroke="var(--th-accent)" stroke-width="2.5" stroke-linecap="round"/><rect x="158" y="30" width="48" height="15" rx="4" fill="var(--th-soft)"/><text x="182" y="40.5" text-anchor="middle" font-size="8" font-weight="700" font-family="monospace" fill="var(--th-accent)">-14 LUFS</text>',
      'silence-cut': '<rect x="22" y="26" width="196" height="74" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><g fill="var(--th-accent)"><rect x="34" y="48" width="5" height="30" rx="2.5"/><rect x="44" y="38" width="5" height="50" rx="2.5"/><rect x="54" y="44" width="5" height="38" rx="2.5"/><rect x="64" y="52" width="5" height="22" rx="2.5"/><rect x="130" y="46" width="5" height="34" rx="2.5"/><rect x="140" y="36" width="5" height="54" rx="2.5"/><rect x="150" y="50" width="5" height="26" rx="2.5"/><rect x="184" y="44" width="5" height="38" rx="2.5"/><rect x="194" y="50" width="5" height="26" rx="2.5"/></g><rect x="76" y="34" width="46" height="58" rx="4" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-dasharray="3 3"/><line x1="76" y1="63" x2="122" y2="63" stroke="var(--th-muted)" stroke-width="1.5"/><rect x="160" y="34" width="18" height="58" rx="4" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-dasharray="3 3"/>',
      waveform: '<rect x="22" y="22" width="196" height="82" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><g fill="var(--th-accent)"><rect x="38" y="57" width="6" height="12" rx="3" opacity="0.4"/><rect x="50" y="47" width="6" height="32" rx="3" opacity="0.65"/><rect x="62" y="36" width="6" height="54" rx="3" opacity="0.85"/><rect x="74" y="49" width="6" height="28" rx="3" opacity="0.7"/><rect x="86" y="30" width="6" height="66" rx="3"/><rect x="98" y="42" width="6" height="42" rx="3" opacity="0.85"/><rect x="110" y="28" width="6" height="70" rx="3"/><rect x="122" y="40" width="6" height="46" rx="3" opacity="0.9"/><rect x="134" y="33" width="6" height="60" rx="3"/><rect x="146" y="48" width="6" height="30" rx="3" opacity="0.7"/><rect x="158" y="38" width="6" height="50" rx="3" opacity="0.85"/><rect x="170" y="51" width="6" height="24" rx="3" opacity="0.6"/><rect x="182" y="45" width="6" height="36" rx="3" opacity="0.75"/><rect x="194" y="56" width="6" height="14" rx="3" opacity="0.4"/></g>',
      'voice-fx': '<rect x="24" y="22" width="192" height="82" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><path d="M36 63 C56 26, 76 100, 96 63 C116 26, 136 100, 156 63 C176 26, 196 100, 204 63" fill="none" stroke="var(--th-muted)" stroke-width="1.8" stroke-dasharray="4 3"/><path d="M36 63 C50 40, 64 86, 78 63 C92 40, 106 86, 120 63 C134 40, 148 86, 162 63 C176 40, 190 86, 204 63" fill="none" stroke="var(--th-accent)" stroke-width="2.6" stroke-linecap="round"/><circle cx="78" cy="63" r="4" fill="var(--th-accent)"/><circle cx="162" cy="63" r="4" fill="var(--th-accent)"/>',
      'audio-mixer': '<rect x="22" y="20" width="196" height="86" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="34" y="34" width="172" height="16" rx="4" fill="var(--th-soft)"/><rect x="38" y="38" width="90" height="8" rx="3" fill="var(--th-accent)"/><rect x="34" y="56" width="172" height="16" rx="4" fill="var(--th-soft)" opacity="0.7"/><path d="M38 64 L78 64 Q90 64 96 69 L126 69 Q132 69 144 64 L200 64" fill="none" stroke="var(--th-ink)" stroke-width="2.2" opacity="0.75"/><rect x="34" y="78" width="172" height="16" rx="4" fill="var(--th-soft)" opacity="0.5"/><rect x="64" y="82" width="110" height="8" rx="3" fill="var(--th-muted)" opacity="0.6"/>',
      'trim-merge': '<rect x="22" y="28" width="196" height="70" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="34" y="46" width="76" height="32" rx="6" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-width="1.5"/><rect x="118" y="46" width="88" height="32" rx="6" fill="var(--th-accent)"/><rect x="42" y="57" width="44" height="6" rx="3" fill="var(--th-accent)" opacity="0.7"/><rect x="128" y="57" width="52" height="6" rx="3" fill="#fff" opacity="0.7"/><line x1="114" y1="34" x2="114" y2="90" stroke="var(--th-ink)" stroke-width="2"/><polygon points="109,34 119,34 114,41" fill="var(--th-ink)"/>',
      reframe: '<rect x="28" y="26" width="184" height="74" rx="8" fill="var(--th-panel)" stroke="var(--th-muted)" stroke-width="1.5" stroke-dasharray="5 4"/><rect x="92" y="14" width="56" height="98" rx="9" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-width="2.2"/><text x="52" y="66" font-size="10" font-weight="700" font-family="monospace" fill="var(--th-muted)">16:9</text><text x="120" y="67" text-anchor="middle" font-size="11" font-weight="700" font-family="monospace" fill="var(--th-accent)">9:16</text>',
      speed: '<rect x="24" y="20" width="192" height="86" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><line x1="40" y1="88" x2="200" y2="88" stroke="var(--th-line)" stroke-width="1"/><line x1="40" y1="62" x2="200" y2="62" stroke="var(--th-line)" stroke-dasharray="3 3"/><line x1="40" y1="36" x2="200" y2="36" stroke="var(--th-line)" stroke-dasharray="3 3"/><path d="M40 84 C74 84, 88 32, 120 32 C152 32, 166 78, 200 44" fill="none" stroke="var(--th-accent)" stroke-width="3" stroke-linecap="round"/><circle cx="120" cy="32" r="5" fill="var(--th-panel)" stroke="var(--th-accent)" stroke-width="2.5"/><circle cx="200" cy="44" r="4" fill="var(--th-accent)"/>',
      collage: '<rect x="34" y="16" width="172" height="94" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="44" y="26" width="90" height="44" rx="6" fill="var(--th-accent)"/><rect x="142" y="26" width="54" height="44" rx="6" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-opacity="0.4"/><rect x="44" y="76" width="52" height="24" rx="5" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-opacity="0.4"/><rect x="104" y="76" width="92" height="24" rx="5" fill="var(--th-muted)" opacity="0.28"/>',
      'color-grade': '<rect x="28" y="20" width="184" height="86" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="38" y="30" width="82" height="66" rx="6" fill="var(--th-muted)" opacity="0.32"/><rect x="120" y="30" width="82" height="66" rx="6" fill="var(--th-accent)" opacity="0.88"/><line x1="120" y1="24" x2="120" y2="102" stroke="var(--th-ink)" stroke-width="2"/><circle cx="120" cy="63" r="8" fill="var(--th-panel)" stroke="var(--th-ink)" stroke-width="1.5"/>',
      'bg-remove': '<defs><pattern id="htChk" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="var(--th-muted)" opacity="0.18"/><rect x="5" y="5" width="5" height="5" fill="var(--th-muted)" opacity="0.18"/></pattern></defs><rect x="34" y="18" width="172" height="90" rx="10" fill="url(#htChk)" stroke="var(--th-line)"/><rect x="86" y="42" width="68" height="44" rx="10" fill="var(--th-accent)"/><circle cx="120" cy="64" r="14" fill="var(--th-panel)"/><circle cx="120" cy="64" r="7" fill="var(--th-accent)" opacity="0.65"/><rect x="100" y="35" width="22" height="8" rx="3" fill="var(--th-accent)"/>',
      thumbnail: '<rect x="54" y="44" width="128" height="64" rx="8" fill="var(--th-muted)" opacity="0.26" stroke="var(--th-line)"/><rect x="44" y="30" width="128" height="64" rx="8" fill="var(--th-panel)" stroke="var(--th-line)" stroke-width="1.5"/><rect x="34" y="18" width="128" height="64" rx="8" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-width="1.8"/><rect x="48" y="31" width="54" height="11" rx="5.5" fill="var(--th-accent)"/><rect x="48" y="49" width="84" height="8" rx="3" fill="var(--th-ink)" opacity="0.75"/><rect x="48" y="61" width="56" height="8" rx="3" fill="var(--th-ink)" opacity="0.45"/>',
      timer: '<rect x="42" y="24" width="156" height="78" rx="12" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="58" y="38" width="124" height="50" rx="8" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-opacity="0.45"/><text x="120" y="72" text-anchor="middle" font-size="27" font-weight="800" font-family="monospace" fill="var(--th-accent)">00:42</text>',
      'progress-bar': '<rect x="28" y="20" width="184" height="86" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="42" y="32" width="156" height="54" rx="6" fill="var(--th-soft)" opacity="0.55"/><rect x="42" y="92" width="156" height="6" rx="3" fill="var(--th-muted)" opacity="0.28"/><rect x="42" y="92" width="102" height="6" rx="3" fill="var(--th-accent)"/><circle cx="144" cy="95" r="5" fill="var(--th-accent)"/>',
      'lower-thirds': '<rect x="26" y="20" width="188" height="86" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="38" y="66" width="6" height="28" rx="2" fill="var(--th-accent)"/><rect x="44" y="66" width="112" height="28" rx="4" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-opacity="0.45"/><rect x="54" y="72" width="62" height="6" rx="3" fill="var(--th-ink)" opacity="0.8"/><rect x="54" y="82" width="44" height="4.5" rx="2.2" fill="var(--th-accent)"/>',
      mockup: '<rect x="38" y="22" width="164" height="72" rx="8" fill="var(--th-panel)" stroke="var(--th-accent)" stroke-width="1.8"/><rect x="46" y="30" width="148" height="54" rx="4" fill="var(--th-soft)"/><rect x="24" y="94" width="192" height="8" rx="4" fill="var(--th-muted)" opacity="0.4"/><rect x="100" y="94" width="40" height="4" rx="2" fill="var(--th-panel)"/>',
      'social-card': '<rect x="34" y="18" width="172" height="90" rx="11" fill="var(--th-panel)" stroke="var(--th-line)"/><circle cx="50" cy="33" r="3" fill="var(--th-muted)" opacity="0.55"/><circle cx="60" cy="33" r="3" fill="var(--th-muted)" opacity="0.55"/><circle cx="70" cy="33" r="3" fill="var(--th-muted)" opacity="0.55"/><rect x="48" y="48" width="64" height="6" rx="3" fill="var(--th-accent)"/><rect x="60" y="62" width="108" height="6" rx="3" fill="var(--th-ink)" opacity="0.65"/><rect x="60" y="76" width="76" height="6" rx="3" fill="var(--th-muted)" opacity="0.5"/><rect x="48" y="90" width="38" height="6" rx="3" fill="var(--th-accent)" opacity="0.65"/>',
      'pixel-dither': '<g><rect x="36" y="22" width="14" height="14" fill="var(--th-accent)"/><rect x="50" y="22" width="14" height="14" fill="var(--th-accent)" opacity="0.8"/><rect x="64" y="22" width="14" height="14" fill="var(--th-accent)" opacity="0.6"/><rect x="78" y="22" width="14" height="14" fill="var(--th-accent)" opacity="0.35"/><rect x="92" y="22" width="14" height="14" fill="var(--th-soft)"/><rect x="120" y="22" width="14" height="14" fill="var(--th-accent)" opacity="0.45"/><rect x="148" y="22" width="14" height="14" fill="var(--th-accent)" opacity="0.85"/><rect x="176" y="22" width="14" height="14" fill="var(--th-accent)"/><rect x="36" y="36" width="14" height="14" fill="var(--th-accent)" opacity="0.75"/><rect x="64" y="36" width="14" height="14" fill="var(--th-accent)" opacity="0.9"/><rect x="92" y="36" width="14" height="14" fill="var(--th-accent)" opacity="0.4"/><rect x="106" y="36" width="14" height="14" fill="var(--th-accent)"/><rect x="134" y="36" width="14" height="14" fill="var(--th-accent)" opacity="0.7"/><rect x="162" y="36" width="14" height="14" fill="var(--th-accent)" opacity="0.3"/><rect x="190" y="36" width="14" height="14" fill="var(--th-accent)"/><rect x="50" y="50" width="14" height="14" fill="var(--th-accent)" opacity="0.6"/><rect x="78" y="50" width="14" height="14" fill="var(--th-accent)"/><rect x="106" y="50" width="14" height="14" fill="var(--th-soft)"/><rect x="120" y="50" width="14" height="14" fill="var(--th-accent)" opacity="0.8"/><rect x="148" y="50" width="14" height="14" fill="var(--th-accent)" opacity="0.45"/><rect x="176" y="50" width="14" height="14" fill="var(--th-accent)" opacity="0.75"/><rect x="36" y="64" width="14" height="14" fill="var(--th-accent)"/><rect x="64" y="64" width="14" height="14" fill="var(--th-accent)" opacity="0.5"/><rect x="92" y="64" width="14" height="14" fill="var(--th-accent)" opacity="0.85"/><rect x="134" y="64" width="14" height="14" fill="var(--th-accent)"/><rect x="162" y="64" width="14" height="14" fill="var(--th-accent)" opacity="0.6"/><rect x="50" y="78" width="14" height="14" fill="var(--th-accent)" opacity="0.8"/><rect x="78" y="78" width="14" height="14" fill="var(--th-soft)"/><rect x="106" y="78" width="14" height="14" fill="var(--th-accent)" opacity="0.65"/><rect x="148" y="78" width="14" height="14" fill="var(--th-accent)" opacity="0.9"/><rect x="190" y="78" width="14" height="14" fill="var(--th-accent)" opacity="0.4"/><rect x="36" y="92" width="14" height="14" fill="var(--th-accent)" opacity="0.4"/><rect x="64" y="92" width="14" height="14" fill="var(--th-accent)"/><rect x="120" y="92" width="14" height="14" fill="var(--th-accent)" opacity="0.55"/><rect x="176" y="92" width="14" height="14" fill="var(--th-accent)"/></g>',
      upscale: '<rect x="28" y="20" width="184" height="86" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><g fill="var(--th-muted)" opacity="0.45"><rect x="40" y="34" width="22" height="22"/><rect x="66" y="34" width="22" height="22" opacity="0.5"/><rect x="92" y="34" width="22" height="22" opacity="0.8"/><rect x="40" y="60" width="22" height="22" opacity="0.65"/><rect x="66" y="60" width="22" height="22"/><rect x="92" y="60" width="22" height="22" opacity="0.4"/></g><rect x="126" y="32" width="74" height="62" rx="8" fill="var(--th-accent)" opacity="0.9"/><text x="163" y="68" text-anchor="middle" font-size="14" font-weight="800" font-family="monospace" fill="#fff">4x</text><line x1="120" y1="18" x2="120" y2="108" stroke="var(--th-ink)" stroke-width="2"/>',
      convert: '<rect x="26" y="24" width="188" height="78" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="42" y="42" width="156" height="14" rx="5" fill="var(--th-muted)" opacity="0.28"/><rect x="42" y="42" width="136" height="14" rx="5" fill="var(--th-muted)" opacity="0.65"/><rect x="42" y="68" width="156" height="14" rx="5" fill="var(--th-soft)"/><rect x="42" y="68" width="52" height="14" rx="5" fill="var(--th-accent)"/><text x="192" y="52.5" text-anchor="end" font-size="8" font-weight="700" font-family="monospace" fill="var(--th-ink)" opacity="0.7">MB</text>',
      'gif-maker': '<rect x="24" y="30" width="54" height="62" rx="7" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="93" y="30" width="54" height="62" rx="7" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-width="1.8"/><rect x="162" y="30" width="54" height="62" rx="7" fill="var(--th-panel)" stroke="var(--th-line)"/><text x="120" y="66" text-anchor="middle" font-size="12" font-weight="800" font-family="monospace" fill="var(--th-accent)">GIF</text><path d="M51 100 Q120 118 189 100" fill="none" stroke="var(--th-accent)" stroke-width="1.8" stroke-linecap="round"/><polygon points="189,100 182,97 184,104" fill="var(--th-accent)"/>',
      'frame-grabber': '<rect x="20" y="28" width="200" height="70" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><rect x="30" y="40" width="46" height="46" rx="5" fill="var(--th-muted)" opacity="0.22"/><rect x="86" y="36" width="68" height="54" rx="7" fill="var(--th-soft)" stroke="var(--th-accent)" stroke-width="2.2"/><rect x="164" y="40" width="46" height="46" rx="5" fill="var(--th-muted)" opacity="0.22"/><circle cx="120" cy="63" r="10" fill="none" stroke="var(--th-accent)" stroke-width="2"/>',
      'qr-barcode': '<rect x="74" y="17" width="92" height="92" rx="10" fill="var(--th-panel)" stroke="var(--th-line)"/><g fill="var(--th-accent)"><rect x="86" y="29" width="22" height="22" rx="3"/><rect x="91" y="34" width="12" height="12" fill="var(--th-panel)"/><rect x="94" y="37" width="6" height="6"/><rect x="132" y="29" width="22" height="22" rx="3"/><rect x="137" y="34" width="12" height="12" fill="var(--th-panel)"/><rect x="140" y="37" width="6" height="6"/><rect x="86" y="75" width="22" height="22" rx="3"/><rect x="91" y="80" width="12" height="12" fill="var(--th-panel)"/><rect x="94" y="83" width="6" height="6"/><rect x="116" y="34" width="8" height="8"/><rect x="116" y="50" width="8" height="8"/><rect x="116" y="66" width="8" height="8"/><rect x="132" y="60" width="8" height="8"/><rect x="146" y="60" width="8" height="8"/><rect x="132" y="76" width="22" height="8"/><rect x="116" y="86" width="10" height="10"/><rect x="144" y="88" width="10" height="8"/></g>'
    };

    function rowEl(t) {
      const a = document.createElement('a');
      a.href = t.href;
      const isFeat = t.id === 'ai-studio' && activeCat === 'All' && !activeBundle && !q;
      a.className = 'exp-card ac-spotlight' + (isFeat ? ' is-featured' : '');
      a.dataset.toolId = t.id;
      const badgeHtml = t.badge === 'new'
        ? '<span class="exp-badge">New</span>'
        : (t.badge === 'coedit' ? '<span class="exp-badge">AI</span>' : '');
      const art = THUMBS[t.id] || '<rect x="84" y="36" width="72" height="54" rx="10" fill="var(--th-soft)" stroke="var(--th-accent)"/>';
      a.innerHTML =
        '<div class="exp-thumb" aria-hidden="true"><svg viewBox="0 0 240 126" xmlns="http://www.w3.org/2000/svg">' + art + '</svg></div>' +
        '<div class="exp-body">' +
          '<div class="exp-title-line">' +
            '<h3 class="exp-name">' + esc(t.name) + '</h3>' +
            badgeHtml +
          '</div>' +
          '<p class="exp-desc">' + esc(t.desc) + '</p>' +
        '</div>';
      return a;
    }

    const grouped = activeCat === 'All' && !activeBundle && !q;
    if (grouped) {
      for (const cat of GROUP_ORDER) {
        const items = list.filter(t => t.cat === cat);
        if (!items.length) continue;
        const sec = document.createElement('section');
        sec.className = 'exp-group';
        sec.innerHTML =
          '<div class="exp-group-head">' +
            '<h3>' + esc(GROUP_LABELS[cat] || cat) + '</h3>' +
            '<span class="exp-group-count">' + items.length + (items.length === 1 ? ' tool' : ' tools') + '</span>' +
          '</div>';
        const rows = document.createElement('div');
        rows.className = 'exp-rows';
        for (const t of items) rows.appendChild(rowEl(t));
        sec.appendChild(rows);
        gridEl.appendChild(sec);
      }
    } else {
      const rows = document.createElement('div');
      rows.className = 'exp-rows';
      for (const t of list) rows.appendChild(rowEl(t));
      gridEl.appendChild(rows);
    }
    if (HeliumShell.wireSpotlights) HeliumShell.wireSpotlights(gridEl);
  }

  const KIT_ICONS = {
    podcast: 'podcasts',
    design: 'palette',
    cinema: 'movie_filter',
    ai: 'terminal'
  };

  function renderBundles() {
    bundlesEl.innerHTML = '';
    for (const bundle of BUNDLES) {
      const el = bundle.kind === 'link' ? document.createElement('a') : document.createElement('button');
      el.className = 'exp-kit';
      el.dataset.bundle = bundle.id;
      if (bundle.kind === 'link') {
        el.href = bundle.href || STUDIO_HREF;
        el.setAttribute('aria-label', bundle.title + ', open bidirectional live AI co-editing');
        el.addEventListener('click', goStudio);
      } else {
        el.type = 'button';
        el.setAttribute('aria-pressed', 'false');
        el.setAttribute('aria-label', bundle.title + ', filter catalog');
        el.addEventListener('click', () => selectBundle(bundle.id));
      }
      el.innerHTML =
        '<span class="exp-kit-ico" aria-hidden="true"><span class="ms sm">' + esc(KIT_ICONS[bundle.id] || 'folder') + '</span></span>' +
        '<span class="exp-kit-txt">' +
          '<span class="exp-kit-title">' + esc(bundle.title) + '</span>' +
          '<span class="exp-kit-meta">' + esc(bundle.front) + '</span>' +
        '</span>';
      bundlesEl.appendChild(el);
    }
  }

  searchEl.addEventListener('input', render);
  searchEl.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const first = gridEl.querySelector('.exp-card');
      if (first) HeliumShell.navigateSpa(first.href);
    } else if (e.key === 'Escape') {
      searchEl.value = '';
      render();
    }
  });
  newOnlyEl.addEventListener('change', () => {
    newOnly = newOnlyEl.checked;
    renderFilters();
    render();
  });
  bundleClearEl.addEventListener('click', () => {
    activeBundle = null;
    syncBundleUi();
    render();
  });
  bundleLaunchEl.addEventListener('click', goStudio);

  document.addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName || '');
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      e.stopImmediatePropagation();
      searchEl.focus();
      searchEl.select();
    } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      searchEl.focus();
    }
  }, true);

  renderBundles();
  renderFilters();
  syncBundleUi();
  render();
})();
