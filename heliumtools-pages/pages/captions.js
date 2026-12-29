(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const v = $('video');
  const cv = $('cv');
  const x = cv.getContext('2d');

  // --- Curated Fonts (Normals, Grotesk, Display, Fun/Playful, Editorial/Mono) ---
  const FONTS = [
    { label: 'Style default', value: '' },
    { label: 'Inter (Clean)', value: "'Inter', system-ui, sans-serif" },
    { label: 'Inclusive Sans (Clean)', value: "'Inclusive Sans', 'Inter', sans-serif" },
    { label: 'DM Sans (Clean)', value: "'DM Sans', sans-serif" },
    { label: 'Plus Jakarta Sans (Clean)', value: "'Plus Jakarta Sans', sans-serif" },
    { label: 'Space Grotesk (Grotesk)', value: "'Space Grotesk', sans-serif" },
    { label: 'Bricolage Grotesque (Grotesk)', value: "'Bricolage Grotesque', sans-serif" },
    { label: 'Syne (Grotesk)', value: "'Syne', sans-serif" },
    { label: 'Archivo Black (Grotesk Bold)', value: "'Archivo Black', sans-serif" },
    { label: 'Bebas Neue (Display)', value: "'Bebas Neue', sans-serif" },
    { label: 'Oswald (Display)', value: "'Oswald', sans-serif" },
    { label: 'Anton (Display)', value: "'Anton', sans-serif" },
    { label: 'Bangers (Funny / Comic)', value: "'Bangers', cursive" },
    { label: 'Luckiest Guy (Funny)', value: "'Luckiest Guy', cursive" },
    { label: 'Rubik Bubbles (Funny)', value: "'Rubik Bubbles', cursive" },
    { label: 'Fredoka (Playful)', value: "'Fredoka', sans-serif" },
    { label: 'Comic Neue (Playful)', value: "'Comic Neue', cursive" },
    { label: 'Playfair Display (Serif)', value: "'Playfair Display', Georgia, serif" },
    { label: 'JetBrains Mono (Mono)', value: "'JetBrains Mono', monospace" },
    { label: 'Special Elite (Typewriter)', value: "'Special Elite', monospace" },
    { label: 'Alexandria (Arabic Viral Bold)', value: "'Alexandria', 'Cairo', sans-serif" },
    { label: 'Lalezar (Arabic Chunky Display)', value: "'Lalezar', 'Cairo', sans-serif" },
    { label: 'Changa (Arabic Impact)', value: "'Changa', 'Cairo', sans-serif" },
    { label: 'IBM Plex Arabic (Arabic Clean)', value: "'IBM Plex Sans Arabic', 'Cairo', sans-serif" },
    { label: 'Readex Pro (Arabic Modern)', value: "'Readex Pro', 'Cairo', sans-serif" },
    { label: 'Cairo (Arabic Classic Bold)', value: "'Cairo', 'Inter', sans-serif" },
    { label: 'Tajawal (Arabic Minimal)', value: "'Tajawal', 'Cairo', sans-serif" },
    { label: 'El Messiri (Arabic Stylish)', value: "'El Messiri', 'Cairo', serif" },
    { label: 'Aref Ruqaa (Arabic Calligraphy)', value: "'Aref Ruqaa', serif" }
  ];

  // --- EXACT 39 Style Recipes ('murdered' renamed to 'minded') ---
  const CAP_FONT = "'Inclusive Sans', 'Inter', system-ui, sans-serif";
  const MONO_FONT = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  const makePreset = (cat, cfg) => ({
    cat,
    fill: '#FFFFFF',
    fillGrad: null,
    stroke: '#000000',
    strokeGrad: null,
    sw: 10,
    shadow: 'drop',
    shadowColor: 'rgba(0,0,0,0.65)',
    font: CAP_FONT,
    weight: 800,
    style: 'normal',
    upper: false,
    ls: 0,
    pill: null,
    pillStroke: null,
    ...cfg
  });

  const S = {
    'minded': makePreset('Core', { fillGrad: [[0, '#FFFFFF'], [1, '#FF7676']], strokeGrad: [[0, '#FF0000'], [1, '#FF00C8']], sw: 10, shadow: 'drop', shadowColor: 'rgba(255,0,120,0.45)' }),
    'normal': makePreset('Core', { fill: '#FFFFFF', stroke: '#000000', sw: 10, shadow: 'drop' }),
    'Paper Cutout': makePreset('Editorial', { fill: '#FFFFFF', stroke: '#000000', sw: 6, shadow: 'hard', shadowColor: '#000000' }),
    'Double Ink': makePreset('Editorial', { fill: '#FFFFFF', stroke: '#000000', sw: 12, shadow: 'drop' }),
    'Boxed Duo': makePreset('Editorial', { fill: '#FFFFFF', sw: 0, pill: '#000000', pillStroke: '#FFFFFF' }),
    'Warning Red': makePreset('Impact', { fill: '#FFFFFF', stroke: '#FF1E1E', sw: 10, upper: true, shadow: 'hard', shadowColor: '#7A0000' }),
    'Pure Brutal': makePreset('Impact', { fill: '#FFFFFF', sw: 0, pill: '#000000', pillStroke: '#FFFFFF', upper: true, shadow: 'hard', shadowColor: '#FFFFFF' }),
    'Invert Flash': makePreset('Impact', { fill: '#000000', sw: 0, pill: '#FFFFFF', pillStroke: '#000000', upper: true }),
    'Heavy Block': makePreset('Impact', { fill: '#FFFFFF', stroke: '#000000', sw: 14, upper: true, weight: 900 }),
    'Crimson Core': makePreset('Impact', { fill: '#FF0033', stroke: '#FFFFFF', sw: 8, upper: true }),
    'Bloodline': makePreset('Impact', { fill: '#FFFFFF', strokeGrad: [[0, '#FF0022'], [1, '#66000D']], sw: 10 }),
    'Whisper Light': makePreset('OLED/Minimal', { fill: '#FFFFFF', sw: 0, weight: 400 }),
    'Clean Underline': makePreset('OLED/Minimal', { fill: '#FFFFFF', sw: 0, weight: 800 }),
    'Quiet Bold': makePreset('OLED/Minimal', { fill: '#FFFFFF', sw: 0, weight: 900, ls: -2 }),
    'Blueprint': makePreset('Analog/Retro', { fill: '#FFFFFF', sw: 0, pill: '#0038A8', pillStroke: '#FFFFFF', font: MONO_FONT, upper: true }),
    'Film Burn': makePreset('Analog/Retro', { fill: '#FFFFFF', strokeGrad: [[0, '#FF9E44'], [1, '#FF3B00']], sw: 10 }),
    'Ink Bleed': makePreset('Comic/Halftone', { fill: '#FFFFFF', stroke: '#000000', sw: 13 }),
    'Speech Bubble': makePreset('Comic/Halftone', { fill: '#000000', sw: 0, pill: '#FFFFFF', pillStroke: '#000000', shadow: 'hard', shadowColor: '#000000' }),
    'Zine Cut': makePreset('Comic/Halftone', { fill: '#FFFFFF', sw: 0, pill: '#111111', shadow: 'hard', shadowColor: '#FFFFFF' }),
    'Chunky 3D Extrude': makePreset('Comic/Halftone', { fill: '#FFFFFF', stroke: '#000000', sw: 8, shadow: 'hard', shadowColor: '#000000' }),
    'Ice Glass': makePreset('Material/Chrome', { fillGrad: [[0, '#E0F2FE'], [1, '#FFFFFF']], stroke: '#0369A1', sw: 9 }),
    'Copper Wire': makePreset('Material/Chrome', { fillGrad: [[0, '#FFD1BA'], [0.5, '#B87333'], [1, '#4A2511']], stroke: '#1A0B05', sw: 9 }),
    'Obsidian Gloss': makePreset('Material/Chrome', { fillGrad: [[0, '#52525B'], [0.5, '#111111'], [1, '#000000']], stroke: '#FFFFFF', sw: 5 }),
    'Matte Clay': makePreset('Material/Chrome', { fill: '#E5E5E5', stroke: '#171717', sw: 9, shadow: 'hard', shadowColor: '#171717' }),
    'Frosted Slate': makePreset('Material/Chrome', { fill: '#FFFFFF', sw: 0, pill: '#18181B', pillStroke: '#52525B' }),
    'Bronze Plaque': makePreset('Material/Chrome', { fillGrad: [[0, '#F5D0A9'], [1, '#A97142']], stroke: '#2E1A0B', sw: 10 }),
    'Titanium': makePreset('Material/Chrome', { fillGrad: [[0, '#E2E8F0'], [0.5, '#64748B'], [1, '#334155']], stroke: '#020617', sw: 9 }),
    'Ceramic White': makePreset('Material/Chrome', { fillGrad: [[0, '#FFFFFF'], [1, '#D4D4D8']], stroke: '#000000', sw: 10 }),
    'Crimson Lacquer': makePreset('Material/Chrome', { fillGrad: [[0, '#FF6B81'], [0.5, '#B91C1C'], [1, '#450A0A']], stroke: '#000000', sw: 10 }),
    'Rubber Pop': makePreset('Kinetic', { fill: '#FFFFFF', stroke: '#000000', sw: 11, weight: 900, a: 'Rubber Pop' }),
    'Mask Slide Up': makePreset('Kinetic', { fill: '#FFFFFF', stroke: '#000000', sw: 9, a: 'Mask Slide Up' }),
    'Liquid Glass Pill': makePreset('Material/Chrome', { fill: '#FFFFFF', sw: 0, pill: 'rgba(255,255,255,0.22)', pillStroke: 'rgba(255,255,255,0.75)', shadow: 'drop', shadowColor: 'rgba(0,0,0,0.35)' }),
    'Arabic Royal Gold': makePreset('Editorial', { fillGrad: [[0, '#FFE9A8'], [0.5, '#D4AF37'], [1, '#8A6420']], stroke: '#1A1206', sw: 9, font: "'Alexandria', 'Cairo', sans-serif", weight: 900, shadow: 'drop', shadowColor: 'rgba(0,0,0,0.55)' }),
    'Cyber Split Neon': makePreset('Impact', { fill: '#FFFFFF', strokeGrad: [[0, '#00F0FF'], [1, '#FF2BD6']], sw: 11, upper: true, weight: 900, ls: 1, font: "'Space Grotesk', sans-serif", shadow: 'drop', shadowColor: 'rgba(0,240,255,0.45)' }),
    'Editorial Serif White': makePreset('Editorial', { fill: '#FFFFFF', sw: 0, font: "'Playfair Display', Georgia, serif", style: 'italic', weight: 600, shadow: 'drop', shadowColor: 'rgba(0,0,0,0.45)' }),
    'Cinema Yellow Sub': makePreset('Core', { fill: '#FFEB00', stroke: '#000000', sw: 11, weight: 700, shadow: 'drop', shadowColor: 'rgba(0,0,0,0.65)' }),
    'High-Contrast Boxed': makePreset('Impact', { fill: '#FFFFFF', sw: 0, pill: '#000000', pillStroke: '#FFFFFF', upper: true, weight: 900, ls: 1, shadow: 'hard', shadowColor: '#000000' }),
    'Kinetic Gradient Pop': makePreset('Kinetic', { fillGrad: [[0, '#FFDE59'], [0.5, '#FF6A00'], [1, '#FF2E93']], strokeGrad: [[0, '#7C00FF'], [1, '#00C2FF']], sw: 10, upper: true, weight: 900, shadow: 'drop', shadowColor: 'rgba(255,46,147,0.45)', a: 'Rubber Pop' }),
    'Minimalist Mono': makePreset('OLED/Minimal', { fill: '#FFFFFF', sw: 0, font: MONO_FONT, weight: 600, ls: 2, shadow: 'drop', shadowColor: 'rgba(0,0,0,0.4)' })
  };

  const STYLE_KEYS = Object.keys(S);
  const AN = [
    'None', 'Pop', 'Rubber Pop', 'Mask Slide Up', 'Slide Down',
    'Slide Left', 'Slide Right', 'Fade', 'Zoom Slam', 'Drop',
    'Whip Skew', 'Blur Fade', 'Shake', 'Typewriter'
  ];
  const SAVE_KEY = 'helium-tools-studio-v4';

  // --- App State (zero trigger/highlight words!) ---
  let state = {
    words: [],
    n: 2,
    defStyle: 'normal',
    defFont: '',
    inAnim: 'Pop',
    outAnim: 'Fade',
    revealMode: 'word',
    animDur: 260,
    karaoke: 'scale',
    size: 7,
    posX: 50,
    posY: 78,
    gap: 0.8,
    brkPunct: true,
    outlineMul: 1,
    track: 0,
    caseMode: 'auto'
  };

  let sel = null;
  let styleTarget = 'def';
  let animTarget = 'def';
  let animDir = 'in';
  let mediaName = 'video';
  let loadedFile = null;
  let worker = null;
  let transcribing = false;
  let exporting = false;
  let expBgMode = 'video';
  const expBgSeg = $('expBgSeg');
  if (expBgSeg) {
    expBgSeg.addEventListener('click', e => {
      const b = e.target.closest('button[data-bg]');
      if (!b) return;
      expBgMode = b.dataset.bg;
      expBgSeg.querySelectorAll('button').forEach(btn => btn.classList.toggle('active', btn === b));
      const sw = $('stageWrap');
      if (sw) sw.style.background = expBgMode === 'transparent'
        ? 'repeating-conic-gradient(#141414 0% 25%, #070707 0% 50%) 50% / 18px 18px'
        : '';
      const hint = $('expBgHint');
      if (hint) {
        hint.textContent = expBgMode === 'transparent'
          ? 'Exports transparent alpha WebM (VP9) overlay with no background.'
          : expBgMode === 'chroma'
            ? 'Exports captions over pure #00ff00 green screen for chroma keying.'
            : 'Burns captions onto your video. Choose No BG for transparent alpha WebM overlays.';
      }
      dirty = true;
    });
  }
  let ac = null, dest = null, rec = null;
  let undoStack = [], redoStack = [];
  let previewTime = 0;
  let dirty = true;
  let lastDrawTime = -1;
  let lastActiveTab = 'style';
  let toastTimer = null;
  let saveTimer = null;
  let animHover = null;
  let animHoverStart = 0;
  let lastRenderedBoxes = []; // Hitboxes for canvas drag!
  let activeDrag = null; // { mode: 'global'|'free'|'word', word, startX, startY, origX, origY }
  let activeGuides = { v: null, h: null }; // Active snap guide lines (0..1)
  let txStartTime = 0;

  // --- Helpers ---
  const styleOf = w => w.st || state.defStyle;
  const fmtClock = s => {
    const safe = Number.isFinite(s) && s > 0 ? s : 0;
    return `${Math.floor(safe / 60)}:${(safe % 60).toFixed(1).padStart(4, '0')}`;
  };
  const fmtShort = s => {
    const safe = Number.isFinite(s) && s > 0 ? Math.floor(s) : 0;
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
  };

  function toast(msg, isErr = false) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.toggle('err', isErr);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), isErr ? 4200 : 2200);
  }

  function updateTxSegments(fraction, text, stat = '', isPulse = false) {
    const wrap = $('txProg');
    wrap.hidden = false;
    $('status').textContent = text;
    $('txStat').textContent = stat;
    const segs = $('txSegs').children;
    const filled = Math.floor(Math.max(0, Math.min(1, fraction)) * segs.length);
    for (let i = 0; i < segs.length; i++) {
      segs[i].className = i < filled ? 'done' : (i === filled && isPulse ? 'active' : '');
    }
  }

  let isDemo = false;

  function scheduleSave() {
    if (isDemo) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, _isDemo: false })); } catch {}
    }, 350);
  }

  const PRESET_KEYS = ['n', 'defStyle', 'defFont', 'inAnim', 'outAnim', 'revealMode', 'animDur', 'karaoke', 'size', 'posX', 'posY', 'gap', 'brkPunct', 'outlineMul', 'track', 'caseMode'];

  function loadSaved() {
    // Always start with a clean session on refresh, except explicit #preset=... share links.
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    try {
      const m = location.hash.match(/^#preset=([A-Za-z0-9\-_]+)$/);
      if (!m) return;
      const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '==='.slice((b64.length + 3) % 4);
      const parsed = JSON.parse(decodeURIComponent(escape(atob(pad))));
      if (parsed && typeof parsed === 'object') {
        for (const k of PRESET_KEYS) {
          if (k in parsed) state[k] = parsed[k];
        }
        if (parsed.customStyle && typeof parsed.customStyle === 'object') {
          state.customStyle = parsed.customStyle;
          S['Custom'] = makePreset('Custom', parsed.customStyle);
          if (!STYLE_KEYS.includes('Custom')) STYLE_KEYS.unshift('Custom');
        }
        setTimeout(() => toast('Loaded shared caption preset'), 300);
      }
    } catch {}
  }

  if ($('customFontIn')) {
    $('customFontIn').onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const fam = (file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9 _-]/g, '') || 'CustomFont').trim();
        const buf = await file.arrayBuffer();
        const ff = new FontFace(fam, buf);
        await ff.load();
        document.fonts.add(ff);
        const val = "'" + fam + "', sans-serif";
        if (!FONTS.some(f => f.value === val)) {
          FONTS.push({ label: fam + ' (Custom)', value: val });
          for (const sid of ['fontSel', 'eFont']) {
            if ($(sid)) {
              const opt = document.createElement('option');
              opt.value = val;
              opt.textContent = fam + ' (Custom)';
              $(sid).appendChild(opt);
            }
          }
        }
        state.defFont = val;
        $('fontSel').value = val;
        onChange();
        toast('Loaded font: ' + fam);
      } catch {
        toast('Could not load font file', true);
      }
    };
  }

  function buildCustomStyleRecipe() {
    const useGrad = $('csUseGrad').checked;
    const usePill = $('csUsePill').checked;
    return {
      cat: 'Custom',
      fill: $('csFill').value,
      fillGrad: useGrad ? [[0, $('csFill').value], [1, $('csGrad').value]] : null,
      stroke: $('csStroke').value,
      sw: Number($('csSw').value) || 0,
      pill: usePill ? $('csPill').value : null,
      font: state.defFont || CAP_FONT
    };
  }
  if ($('csApply')) {
    $('csApply').onclick = () => {
      const recipe = buildCustomStyleRecipe();
      state.customStyle = recipe;
      S['Custom'] = makePreset('Custom', recipe);
      if (!STYLE_KEYS.includes('Custom')) STYLE_KEYS.unshift('Custom');
      if ($('eSt') && !Array.from($('eSt').options).some(o => o.value === 'Custom')) {
        const opt = document.createElement('option'); opt.value = 'Custom'; opt.textContent = 'Custom';
        $('eSt').appendChild(opt);
      }
      state.defStyle = 'Custom';
      buildStyleGrid();
      onChange();
      toast('Applied custom style');
    };
  }
  if ($('csCopy')) {
    $('csCopy').onclick = async () => {
      const code = JSON.stringify(buildCustomStyleRecipe(), null, 2);
      try {
        await navigator.clipboard.writeText(code);
        toast('Copied style code');
      } catch {
        toast('Could not copy style code', true);
      }
    };
  }

  if ($('sharePreset')) {
    $('sharePreset').onclick = async () => {
      try {
        const preset = {};
        for (const k of PRESET_KEYS) preset[k] = state[k];
        if (state.defStyle === 'Custom' && state.customStyle) preset.customStyle = state.customStyle;
        const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(preset))))
          .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const url = location.origin + location.pathname + '#preset=' + b64;
        await navigator.clipboard.writeText(url);
        toast('Copied shareable preset link');
      } catch {
        toast('Could not copy preset link', true);
      }
    };
  }

  if ($('clearModels')) {
    $('clearModels').onclick = async () => {
      try {
        stopWorker();
        let removed = 0;
        if ('caches' in window) {
          const keys = await caches.keys();
          for (const k of keys) {
            if (/transformers|huggingface|onnx|whisper/i.test(k)) {
              await caches.delete(k);
              removed++;
            }
          }
        }
        toast(removed ? 'Deleted cached models' : 'No cached models found');
      } catch {
        toast('Could not clear model cache', true);
      }
    };
  }

  function pushUndo() {
    undoStack.push(JSON.stringify(state.words));
    if (undoStack.length > 40) undoStack.shift();
    redoStack.length = 0;
    syncUndoBtns();
  }
  function syncUndoBtns() {
    $('undoBtn').disabled = undoStack.length === 0;
    $('redoBtn').disabled = redoStack.length === 0;
  }
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(JSON.stringify(state.words));
    state.words = JSON.parse(undoStack.pop());
    sel = null; onChange(true);
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(state.words));
    state.words = JSON.parse(redoStack.pop());
    sel = null; onChange(true);
  }

  function sortWords() { state.words.sort((a, b) => a.s - b.s); }

  function groups() {
    const out = [];
    let g = [];
    for (const w of state.words) {
      const p = g[g.length - 1];
      const brkP = state.brkPunct && p && /[.!?؟]$/.test(p.t);
      if (p && (g.length >= state.n || w.solo || p.solo || (w.s - p.e) > state.gap || brkP)) {
        out.push(g);
        g = [];
      }
      g.push(w);
    }
    if (g.length) out.push(g);
    return out;
  }

  function syncCanvasAspect() {
    if (v.videoWidth > 0 && v.videoHeight > 0) {
      cv.width = v.videoWidth;
      cv.height = v.videoHeight;
      cv.style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`;
    } else {
      cv.width = 1280;
      cv.height = 720;
      cv.style.aspectRatio = '16 / 9';
    }
    dirty = true;
  }

  // --- Shared Caption Renderer (exact style recipes + IN & OUT animations + Drag offsets + Guides!) ---
  function buildStopsGradient(ctx, stops, y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    for (const [off, col] of stops) g.addColorStop(off, col);
    return g;
  }

  function applyCase(text, styleObj) {
    if (state.caseMode === 'upper') return text.toUpperCase();
    if (state.caseMode === 'none') return text;
    return styleObj.upper ? text.toUpperCase() : text;
  }

  function fontSpecFor(w, s, fs) {
    const family = (w && w.fn) || state.defFont || s.font;
    return `${s.style || 'normal'} ${s.weight || 800} ${fs}px ${family}`;
  }

  function measureWordText(ctx, text, trackPx) {
    if (!trackPx || text.length <= 1) return ctx.measureText(text).width;
    let total = 0;
    for (const ch of text) total += ctx.measureText(ch).width;
    return total + trackPx * (text.length - 1);
  }

  function drawTrackedText(ctx, text, cx, cy, trackPx, mode) {
    if (!trackPx || text.length <= 1) {
      if (mode === 'stroke') ctx.strokeText(text, cx, cy);
      else ctx.fillText(text, cx, cy);
      return;
    }
    const chars = [...text];
    const widths = chars.map(ch => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + trackPx * (chars.length - 1);
    let cursor = cx - total / 2;
    ctx.save();
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      if (mode === 'stroke') ctx.strokeText(chars[i], cursor, cy);
      else ctx.fillText(chars[i], cursor, cy);
      cursor += widths[i] + trackPx;
    }
    ctx.restore();
  }

  function applyAnimTransform(ctx, animName, p, fs, wd, isOut) {
    // p goes 0 -> 1 during enter (or 1 -> 0 during exit, mirrored smoothly)
    const back = 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;
    const ease = 1 - (1 - p) ** 3;
    const sign = isOut ? -1 : 1;

    switch (animName) {
      case 'Pop':
        ctx.scale(0.68 + 0.32 * back, 0.68 + 0.32 * back);
        ctx.globalAlpha *= Math.min(1, p * 2.1);
        break;
      case 'Rubber Pop': {
        const q = Math.sin(p * 8.5) * (1 - p) * 0.28;
        ctx.scale(1 + q, 1 - q);
        ctx.globalAlpha *= Math.min(1, p * 2.4);
        break;
      }
      case 'Mask Slide Up':
        ctx.beginPath();
        ctx.rect(-wd * 1.25, -fs * 0.95, wd * 2.5, fs * 1.9);
        ctx.clip();
        ctx.translate(0, sign * (1 - ease) * fs * 1.3);
        break;
      case 'Slide Down':
        ctx.translate(0, -sign * (1 - ease) * fs * 0.9);
        ctx.globalAlpha *= ease;
        break;
      case 'Slide Left':
        ctx.translate(-sign * (1 - ease) * fs * 1.6, 0);
        ctx.globalAlpha *= ease;
        break;
      case 'Slide Right':
        ctx.translate(sign * (1 - ease) * fs * 1.6, 0);
        ctx.globalAlpha *= ease;
        break;
      case 'Fade':
        ctx.globalAlpha *= ease;
        break;
      case 'Zoom Slam':
        ctx.scale(1 + (1 - ease) * 0.72, 1 + (1 - ease) * 0.72);
        ctx.globalAlpha *= Math.min(1, p * 2.2);
        break;
      case 'Drop':
        ctx.translate(0, -sign * (1 - back) * fs * 0.9);
        ctx.globalAlpha *= Math.min(1, p * 2.4);
        break;
      case 'Whip Skew':
        ctx.translate(-sign * (1 - ease) * fs * 1.2, 0);
        ctx.transform(1, 0, sign * (1 - ease) * -0.45, 1, 0, 0);
        ctx.globalAlpha *= ease;
        break;
      case 'Blur Fade':
        ctx.globalAlpha *= ease;
        if (typeof ctx.filter === 'string' && p < 0.98) {
          ctx.filter = `blur(${((1 - ease) * 8).toFixed(1)}px)`;
        }
        break;
      case 'Shake': {
        const amt = (1 - p) * Math.sin(p * Math.PI * 3.5) * fs * 0.045;
        ctx.translate(amt, -Math.abs(amt) * 0.25);
        break;
      }
      case 'Typewriter':
        ctx.beginPath();
        ctx.rect(-wd * 0.6, -fs, wd * 1.2 * ease, fs * 2);
        ctx.clip();
        break;
    }
  }

  function drawWord(ctx, opts) {
    const {
      w, s, text, font, wd, cx, cy, fs, t,
      start, end, isActive, forcedAnim, forcedIsOut, previewMode, trackPx = 0
    } = opts;

    const dur = Math.max(0.12, state.animDur / 1000);
    const inName = forcedAnim !== undefined ? forcedAnim : (w.inA || s.a || state.inAnim);
    const outName = forcedAnim !== undefined ? forcedAnim : (w.outA || state.outAnim);

    let p = 1, activeAnim = 'None', isOut = false;
    if (previewMode) {
      if (forcedIsOut) {
        activeAnim = forcedAnim;
        p = Math.max(0, Math.min(1, 1 - (t - start) / Math.max(0.28, dur)));
        isOut = true;
      } else {
        activeAnim = forcedAnim;
        p = Math.max(0, Math.min(1, (t - start) / Math.max(0.28, dur)));
      }
    } else if (typeof end === 'number' && end > start) {
      const span = end - start;
      const eff = Math.min(dur, span * 0.45);
      if (t - start < eff) {
        activeAnim = inName; p = Math.max(0, (t - start) / eff); isOut = false;
      } else if (end - t < eff) {
        activeAnim = outName; p = Math.max(0, (end - t) / eff); isOut = true;
      }
    }

    ctx.save();
    ctx.translate(cx, cy);
    if (activeAnim && activeAnim !== 'None') {
      applyAnimTransform(ctx, activeAnim, p, fs, wd, isOut);
    }

    if (isActive && !previewMode) {
      if (state.karaoke === 'scale') ctx.scale(1.08, 1.08);
      else if (state.karaoke === 'lift') ctx.translate(0, -fs * 0.11);
      else if (state.karaoke === 'glow') {
        ctx.shadowColor = 'rgba(255,255,255,.85)';
        ctx.shadowBlur = fs * 0.36;
      }
    }

    const applyShadow = () => {
      if (!s.shadow || s.shadow === 'none') {
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        return;
      }
      ctx.shadowColor = s.shadowColor || 'rgba(0,0,0,0.65)';
      if (s.shadow === 'hard') {
        const d = Math.max(2, fs * 0.09);
        ctx.shadowBlur = 0; ctx.shadowOffsetX = d; ctx.shadowOffsetY = d;
      } else {
        ctx.shadowBlur = Math.max(3, fs * 0.16);
        ctx.shadowOffsetX = 0; ctx.shadowOffsetY = Math.max(2, fs * 0.09);
      }
    };

    if (s.pill) {
      const pillW = wd, pillH = fs * 1.34, rx = pillH * 0.22;
      ctx.save();
      applyShadow();
      ctx.fillStyle = s.pill;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, rx);
      else ctx.rect(-pillW / 2, -pillH / 2, pillW, pillH);
      ctx.fill();
      if (s.pillStroke) {
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = s.pillStroke;
        ctx.lineWidth = Math.max(1.5, fs * 0.065);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.miterLimit = 2;

    const totalTrack = trackPx + (s.ls || 0) * (fs / 64);

    const strokeW = s.sw ? (s.sw * (fs / 52) * (previewMode ? 1 : state.outlineMul)) : 0;
    if (strokeW > 0.2 && (s.strokeGrad || (s.stroke && s.stroke !== 'none'))) {
      ctx.save();
      applyShadow();
      ctx.strokeStyle = s.strokeGrad ? buildStopsGradient(ctx, s.strokeGrad, -fs * 0.52, fs * 0.52) : s.stroke;
      ctx.lineWidth = strokeW * 1.35;
      drawTrackedText(ctx, text, 0, 1, totalTrack, 'stroke');
      ctx.restore();
    }

    if (s.fill !== 'none') {
      ctx.save();
      if (!(strokeW > 0.2) && !s.pill) applyShadow();
      else ctx.shadowColor = 'transparent';
      ctx.fillStyle = s.fillGrad ? buildStopsGradient(ctx, s.fillGrad, -fs * 0.5, fs * 0.5) : s.fill;
      drawTrackedText(ctx, text, 0, 1, totalTrack, 'fill');
      ctx.restore();
    }

    ctx.restore();
  }

  function drawCaptionGroup(ctx, g, t, W, H, recordBoxes = false, isStaticPreview = false) {
    const ref = H > W ? W * 1.15 : Math.min(W, H);
    let fs = ref * (state.size / 100);
    const trackPx = state.track * (Math.min(W, H) / 720);

    const sourceWords = (state.revealMode === 'word' && !isStaticPreview)
      ? g.filter(w => t >= w.s)
      : g;
    if (!sourceWords.length) return;

    const measureItems = (curFs) => sourceWords.map(w => {
      const s = S[styleOf(w)] || S.normal;
      const text = applyCase(w.t, s);
      const font = fontSpecFor(w, s, curFs);
      ctx.font = font;
      const totalTrack = trackPx + (s.ls || 0) * (curFs / 64);
      const wd = measureWordText(ctx, text, totalTrack) + curFs * (s.pill ? 0.62 : 0.16);
      return { w, s, text, font, wd };
    });

    let items = measureItems(fs);
    // Prevent wide single words from clipping horizontally off-screen
    const maxWd = Math.max(0, ...items.map(it => it.wd));
    if (maxWd > W * 0.88 && maxWd > 0) {
      fs = Math.max(14, fs * ((W * 0.88) / maxWd));
      items = measureItems(fs);
    }

    const lines = [[]];
    let len = 0;
    const gapX = fs * 0.22;
    for (const it of items) {
      if (len + it.wd > W * 0.88 && len > 0) { lines.push([]); len = 0; }
      lines[lines.length - 1].push(it);
      len += it.wd + gapX;
    }

    const blockHalfH = (lines.length * fs * 1.48) / 2;
    const maxLineW = Math.max(0, ...lines.map(l => l.reduce((a, b) => a + b.wd, 0) + gapX * Math.max(0, l.length - 1)));
    const padX = W * 0.04;
    const padY = H * 0.04;
    const baseCX = Math.max(padX + maxLineW / 2, Math.min(W - padX - maxLineW / 2, W * (state.posX / 100)));
    const baseCY = Math.max(padY + blockHalfH, Math.min(H - padY - blockHalfH, H * (state.posY / 100)));
    const capEnd = g[g.length - 1].e + 0.22;

    lines.forEach((line, li) => {
      const total = line.reduce((a, b) => a + b.wd, 0) + gapX * (line.length - 1);
      const rtl = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u0780-\u07BF\u07C0-\u07FF\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(line.map(it => it.text).join(' '));
      let px = Math.max(padX, Math.min(W - padX - total, baseCX - total / 2));
      const baseLineY = baseCY + (li - (lines.length - 1) / 2) * fs * 1.48;

      for (const it of (rtl ? [...line].reverse() : line)) {
        const ox = (it.w.ox || 0) * W / 100;
        const oy = (it.w.oy || 0) * H / 100;
        const wx = Math.max(padX + it.wd / 2, Math.min(W - padX - it.wd / 2, px + it.wd / 2 + ox));
        const wy = Math.max(padY + fs * 0.65, Math.min(H - padY - fs * 0.65, baseLineY + oy));
        const isActive = t >= it.w.s && t < it.w.e;

        if (recordBoxes) {
          lastRenderedBoxes.push({
            word: it.w,
            x: wx - it.wd / 2 - 8,
            y: wy - fs * 0.72,
            w: it.wd + 16,
            h: fs * 1.44
          });
        }

        const entryTime = state.revealMode === 'word' ? it.w.s : g[0].s;
        drawWord(ctx, {
          ...it, cx: wx, cy: wy, fs, t,
          start: isStaticPreview ? t - 1 : entryTime,
          end: isStaticPreview ? t + 10 : capEnd,
          isActive, trackPx
        });

        px += it.wd + gapX;
      }
    });
  }

  function drawGuides(ctx, W, H) {
    if (!activeDrag) return;
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = Math.max(1, Math.min(W, H) / 720 * 1.5);

    // Subtle safe-zone frame while dragging
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.strokeRect(W * 0.08, H * 0.08, W * 0.84, H * 0.84);

    if (activeGuides.v !== null) {
      const gx = W * activeGuides.v;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    if (activeGuides.h !== null) {
      const gy = H * activeGuides.h;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }
    ctx.restore();
  }

  function drawFrame(ctx, W, H, t, forExport = false) {
    if (!forExport) lastRenderedBoxes = [];

    if (expBgMode === 'transparent') {
      ctx.clearRect(0, 0, W, H);
    } else if (expBgMode === 'chroma') {
      ctx.fillStyle = '#00ff00';
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      if (v.videoWidth > 0 && v.videoHeight > 0) {
        const scale = Math.min(W / v.videoWidth, H / v.videoHeight);
        const dw = v.videoWidth * scale, dh = v.videoHeight * scale;
        ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
    }

    const gs = groups();
    let idx = gs.findIndex((g, i) => t >= g[0].s && t < Math.min(g[g.length - 1].e + 0.22, gs[i + 1]?.[0].s ?? 1e9));
    let isStaticPreview = false;
    if (idx < 0 && !v.src && gs.length > 0) {
      idx = sel ? Math.max(0, gs.findIndex(g => g.includes(sel))) : 0;
      isStaticPreview = true;
    }
    if (idx >= 0) drawCaptionGroup(ctx, gs[idx], t, W, H, !forExport, isStaticPreview);
    if (!forExport) drawGuides(ctx, W, H);
  }

  // --- Direct Canvas Dragging (Normal = snap guides, Ctrl = free, Shift = 1 word) ---
  function canvasPoint(e) {
    const r = cv.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * cv.width,
      y: ((e.clientY - r.top) / r.height) * cv.height,
      px: ((e.clientX - r.left) / r.width) * 100,
      py: ((e.clientY - r.top) / r.height) * 100
    };
  }
  function hitWord(pt) {
    for (let i = lastRenderedBoxes.length - 1; i >= 0; i--) {
      const b = lastRenderedBoxes[i];
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) return b.word;
    }
    return null;
  }

  cv.addEventListener('dblclick', e => {
    if (exporting) return;
    const pt = canvasPoint(e);
    const hit = hitWord(pt);
    if (!hit) return;
    const box = lastRenderedBoxes.find(b => b.word === hit);
    if (!box) return;
    e.preventDefault();
    e.stopPropagation();

    const old = document.getElementById('inline-cap-edit');
    if (old) old.remove();

    const r = cv.getBoundingClientRect();
    const scaleX = r.width / cv.width;
    const scaleY = r.height / cv.height;
    const input = document.createElement('input');
    input.id = 'inline-cap-edit';
    input.type = 'text';
    input.dir = 'auto';
    input.value = hit.t;
    input.style.cssText = [
      'position:fixed',
      `left:${Math.round(r.left + box.x * scaleX)}px`,
      `top:${Math.round(r.top + box.y * scaleY)}px`,
      `width:${Math.max(88, Math.round(box.w * scaleX + 12))}px`,
      `height:${Math.max(30, Math.round(box.h * scaleY))}px`,
      'z-index:9999',
      'background:rgba(0,0,0,0.9)',
      'color:#ffffff',
      'border:1px solid rgba(255,255,255,0.65)',
      'border-radius:8px',
      'padding:2px 8px',
      'font:600 15px Inter,system-ui,sans-serif',
      'text-align:center',
      'outline:none',
      'box-shadow:0 8px 24px rgba(0,0,0,0.65)'
    ].join(';');

    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      const next = input.value.trim();
      input.remove();
      if (save && next && next !== hit.t) {
        pushUndo();
        hit.t = next;
        onChange(true);
      }
      dirty = true;
    };

    input.addEventListener('keydown', ke => {
      ke.stopPropagation();
      if (ke.key === 'Enter') finish(true);
      else if (ke.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
    document.body.appendChild(input);
    input.focus();
    input.select();
  });

  cv.addEventListener('pointerdown', e => {
    if (exporting) return;
    const pt = canvasPoint(e);
    const hit = hitWord(pt);
    if (!hit) {
      // Click empty video to Play/Pause!
      if (v.src) v.paused ? v.play() : v.pause();
      return;
    }
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    const mode = e.shiftKey ? 'word' : (e.ctrlKey || e.metaKey) ? 'free' : 'global';
    activeDrag = {
      mode, word: hit,
      startPX: pt.px, startPY: pt.py,
      origX: mode === 'word' ? (hit.ox || 0) : state.posX,
      origY: mode === 'word' ? (hit.oy || 0) : state.posY
    };
    if (mode === 'word') pick(hit, false);
    cv.classList.add('grabbing');
    dirty = true;
  });

  cv.addEventListener('pointermove', e => {
    const pt = canvasPoint(e);
    if (!activeDrag) {
      cv.classList.toggle('can-grab', Boolean(hitWord(pt)));
      return;
    }
    const dx = pt.px - activeDrag.startPX;
    const dy = pt.py - activeDrag.startPY;

    if (activeDrag.mode === 'word') {
      activeDrag.word.ox = Math.max(-45, Math.min(45, Number((activeDrag.origX + dx).toFixed(2))));
      activeDrag.word.oy = Math.max(-45, Math.min(45, Number((activeDrag.origY + dy).toFixed(2))));
      activeGuides = { v: null, h: null };
    } else {
      let nx = Math.max(8, Math.min(92, activeDrag.origX + dx));
      let ny = Math.max(8, Math.min(94, activeDrag.origY + dy));
      activeGuides = { v: null, h: null };

      if (activeDrag.mode === 'global') {
        const snapV = [50, 33.33, 66.67, 10, 90];
        const snapH = [50, 16, 78, 84, 33.33, 66.67];
        for (const s of snapV) { if (Math.abs(nx - s) < 1.8) { nx = s; activeGuides.v = s / 100; break; } }
        for (const s of snapH) { if (Math.abs(ny - s) < 1.8) { ny = s; activeGuides.h = s / 100; break; } }
      }
      state.posX = Number(nx.toFixed(1));
      state.posY = Number(ny.toFixed(1));
      $('posY').value = state.posY;
      $('posYVal').textContent = `${Math.round(state.posY)}%`;
    }
    dirty = true;
  });

  const endDrag = () => {
    if (!activeDrag) return;
    activeDrag = null;
    activeGuides = { v: null, h: null };
    cv.classList.remove('grabbing');
    scheduleSave();
    dirty = true;
  };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  // --- Style & Font Pickers ---
  const styleCanvases = new Map();
  function renderStyleSwatch(canvas, styleKey) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rw = 152, rh = 48;
    if (canvas.width !== rw * dpr || canvas.height !== rh * dpr) { canvas.width = rw * dpr; canvas.height = rh * dpr; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rw, rh);
    const s = S[styleKey];
    const text = s.upper ? styleKey.toUpperCase() : styleKey;
    const fs = Math.min(22, Math.max(12, Math.floor(126 / Math.max(4, text.length * 0.62))));
    const font = fontSpecFor(null, s, fs);
    ctx.font = font;
    const totalTrack = (s.ls || 0) * (fs / 64);
    const wd = measureWordText(ctx, text, totalTrack) + fs * (s.pill ? 0.62 : 0.16);
    drawWord(ctx, { w: { t: text }, s, text, font, wd, cx: rw / 2, cy: rh / 2 + 1, fs, t: 10, start: 0, previewMode: true });
  }

  function buildStyleGrid() {
    const grid = $('styleGrid');
    grid.replaceChildren();
    styleCanvases.clear();
    const q = $('styleSearch').value.trim().toLowerCase();
    const list = STYLE_KEYS.filter(k => !q || k.toLowerCase().includes(q) || S[k].cat.toLowerCase().includes(q));
    const activeStyle = styleTarget === 'def' ? state.defStyle : (sel?.st || '');
    $('styleTargetHint').textContent = styleTarget === 'sel' ? (sel ? `"${sel.t}"` : 'pick a word') : activeStyle;

    for (const key of list) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'style-card' + (activeStyle === key ? ' active' : '');
      const cvs = document.createElement('canvas'); cvs.width = 152; cvs.height = 48;
      renderStyleSwatch(cvs, key);
      styleCanvases.set(key, cvs);
      const lbl = document.createElement('span'); lbl.className = 'card-label'; lbl.textContent = key;
      card.append(cvs, lbl);
      card.onclick = () => {
        if (styleTarget === 'def') state.defStyle = key;
        else if (sel) { pushUndo(); sel.st = key; toast(`"${key}" → "${sel.t}"`); }
        else { toast('Select a word first', true); return; }
        onChange(true);
      };
      grid.append(card);
    }
  }

  // --- Animation Grid (BOTH IN & OUT previews!) ---
  const animCanvases = new Map();
  function buildAnimGrid() {
    const grid = $('animGrid');
    grid.replaceChildren();
    animCanvases.clear();
    const keyProp = animDir === 'in' ? 'inAnim' : 'outAnim';
    const wordProp = animDir === 'in' ? 'inA' : 'outA';
    const active = animTarget === 'def' ? state[keyProp] : (sel?.[wordProp] || '');
    $('animHint').textContent = `${animDir === 'in' ? 'In' : 'Out'}: ${active || 'Auto'}`;

    for (const an of AN) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'anim-card' + (active === an ? ' active' : '');
      const cvs = document.createElement('canvas'); cvs.width = 152; cvs.height = 48;
      const lbl = document.createElement('span'); lbl.className = 'card-label'; lbl.textContent = an;
      card.append(cvs, lbl);
      card.onmouseenter = () => { animHover = an; animHoverStart = performance.now(); };
      card.onmouseleave = () => { if (animHover === an) animHover = null; };
      card.onclick = () => {
        if (animTarget === 'def') state[keyProp] = an;
        else if (sel) { pushUndo(); sel[wordProp] = an; }
        else { toast('Select a word first', true); return; }
        onChange(true);
      };
      animCanvases.set(an, cvs);
      grid.append(card);
    }
    renderAnimPreviews(performance.now());
  }

  function renderAnimPreviews(nowMs) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rw = 152, rh = 48;
    const s = S[state.defStyle] || S.normal;
    const text = applyCase('Helium', s);
    const font = fontSpecFor(null, s, 18);

    for (const [an, canvas] of animCanvases) {
      if (canvas.width !== rw * dpr || canvas.height !== rh * dpr) { canvas.width = rw * dpr; canvas.height = rh * dpr; }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rw, rh);
      ctx.font = font;
      const wd = ctx.measureText(text).width + (s.pill ? 16 : 6);
      // Play smoothly ONLY while hovering over the animation card
      const isHovered = animHover === an && an !== 'None';
      const t = isHovered ? (((nowMs - animHoverStart) / 1000) % 1.05) : (animDir === 'out' ? -0.1 : 10);
      drawWord(ctx, {
        w: { t: text }, s, text, font, wd, cx: rw / 2, cy: rh / 2 + 1, fs: 18,
        t, start: 0,
        forcedAnim: an, forcedIsOut: animDir === 'out', previewMode: true
      });
    }
  }

  // --- Transcript ---
  function renderWords() {
    const box = $('words');
    const q = $('search').value.trim().toLowerCase();
    const prevScroll = box.scrollTop;
    box.replaceChildren();

    const gs = groups();
    const total = state.words.length;
    $('trCount').textContent = total ? `${total} words` : 'Empty';
    const hasMedia = Boolean(v.src);
    $('drop').classList.toggle('hidden', hasMedia || total > 0);
    // Keep Upload video always visible when no video is loaded (even during demo/restored captions!)
    $('replaceBtn').hidden = !hasMedia && total === 0;
    $('replaceLabel').textContent = hasMedia ? 'Replace' : 'Upload video';

    if (!gs.length) {
      const empty = document.createElement('div');
      empty.className = 'tr-empty';
      empty.textContent = hasMedia ? 'Press Transcribe at the bottom right to generate captions.' : 'Upload a video to start.';
      box.append(empty);
      return;
    }

    const now = v.src ? v.currentTime : previewTime;
    for (const g of gs) {
      const capEl = document.createElement('div');
      const isNow = now >= g[0].s && now < g[g.length - 1].e + 0.15;
      capEl.className = 'cap-group' + (isNow ? ' is-now' : '');
      capEl.dir = 'auto';
      const ts = document.createElement('span'); ts.className = 'cap-ts'; ts.textContent = fmtShort(g[0].s);
      capEl.append(ts);

      for (const w of g) {
        const b = document.createElement('button');
        b.type = 'button';
        const cls = ['w-chip'];
        if (w === sel) cls.push('is-sel');
        if (w.st || w.inA || w.outA || w.fn) cls.push('is-ov');
        if (q && w.t.toLowerCase().includes(q)) cls.push('is-hit');
        b.className = cls.join(' ');
        b.textContent = w.t;
        b.onclick = () => pick(w, true);
        capEl.append(b);
      }
      box.append(capEl);
    }
    box.scrollTop = prevScroll;
  }

  function pick(w, seek = true) {
    sel = w;
    $('edit').hidden = !w;
    if (w) {
      $('eText').value = w.t;
      $('eS').value = w.s.toFixed(2);
      $('eE').value = w.e.toFixed(2);
      $('eFont').value = w.fn || '';
      $('eSt').value = w.st || '';
      $('eIn').value = w.inA || '';
      $('eOut').value = w.outA || '';
      if (seek) {
        previewTime = Math.min(w.s + 0.25, w.e);
        if (v.src && v.readyState >= 1) v.currentTime = previewTime;
      }
    }
    dirty = true;
    renderWords();
    buildStyleGrid();
    buildAnimGrid();
  }

  function syncControlsFromState() {
    $('nOut').textContent = state.n === 1 ? '1 word' : `${state.n} words`;
    $('nMinus').disabled = state.n <= 1;
    $('nPlus').disabled = state.n >= 9;
    $('size').value = state.size; $('sizeVal').textContent = `${state.size}%`;
    $('posY').value = state.posY; $('posYVal').textContent = `${Math.round(state.posY)}%`;
    $('gap').value = state.gap; $('gapVal').textContent = `${Number(state.gap).toFixed(1)}s`;
    $('brkPunct').checked = state.brkPunct;
    $('outlineMul').value = state.outlineMul; $('outVal').textContent = `${Number(state.outlineMul).toFixed(1)}×`;
    $('track').value = state.track; $('trackVal').textContent = `${state.track}px`;
    $('animDur').value = state.animDur; $('durVal').textContent = `${state.animDur} ms`;
    $('fontSel').value = state.defFont || '';
    document.querySelectorAll('#revealSeg button').forEach(b => b.classList.toggle('active', b.dataset.r === state.revealMode));
    document.querySelectorAll('#karaokeSeg button').forEach(b => b.classList.toggle('active', b.dataset.k === state.karaoke));
    document.querySelectorAll('#caseSeg button').forEach(b => b.classList.toggle('active', b.dataset.c === state.caseMode));
    document.querySelectorAll('#posQuick button').forEach(b => b.classList.toggle('active', Math.abs(Number(b.dataset.p) - state.posY) <= 4));
  }

  function onChange(rebuild = false) {
    dirty = true;
    scheduleSave();
    syncControlsFromState();
    if (rebuild) { renderWords(); buildStyleGrid(); buildAnimGrid(); }
  }

  // Populate selects
  const fontOpts = FONTS.map(f => `<option value="${f.value}" style="font-family:${f.value || 'inherit'}">${f.label}</option>`).join('');
  $('fontSel').innerHTML = fontOpts;
  $('eFont').innerHTML = fontOpts.replace('Style default', 'Auto font');
  $('eSt').innerHTML = `<option value="">Auto style</option>` + STYLE_KEYS.map(k => `<option value="${k}">${k}</option>`).join('');
  $('eIn').innerHTML = `<option value="">Auto in</option>` + AN.map(a => `<option value="${a}">${a}</option>`).join('');
  $('eOut').innerHTML = `<option value="">Auto out</option>` + AN.map(a => `<option value="${a}">${a}</option>`).join('');

  // --- Wire UI ---
  document.querySelectorAll('.tabs button').forEach(btn => {
    btn.onclick = () => {
      const tab = btn.dataset.tab;
      lastActiveTab = tab;
      document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.pane').forEach(p => p.classList.toggle('active', p.dataset.pane === tab));
      if (tab === 'motion') renderAnimPreviews(performance.now());
    };
  });
  $('goExport').onclick = () => document.querySelector('.tabs button[data-tab="export"]').click();
  $('hdrUpload').onclick = () => $('file').click();
  $('hdrCopy').onclick = async () => {
    const raw = state.words.map(w => w.t).join(' ').trim();
    if (!raw) { toast('No captions to copy', true); return; }
    try {
      await navigator.clipboard.writeText(raw);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = raw;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast('Copied captions');
  };
  $('openLicenses').onclick = () => $('licenseModal').showModal();
  $('closeLicenses').onclick = () => $('licenseModal').close();
  $('licenseModal').addEventListener('click', (e) => { if (e.target === $('licenseModal')) $('licenseModal').close(); });

  document.querySelectorAll('#styleTarget button').forEach(b => {
    b.onclick = () => { styleTarget = b.dataset.t; document.querySelectorAll('#styleTarget button').forEach(x => x.classList.toggle('active', x === b)); buildStyleGrid(); };
  });
  document.querySelectorAll('#animDir button').forEach(b => {
    b.onclick = () => { animDir = b.dataset.d; document.querySelectorAll('#animDir button').forEach(x => x.classList.toggle('active', x === b)); buildAnimGrid(); };
  });
  document.querySelectorAll('#animTarget button').forEach(b => {
    b.onclick = () => { animTarget = b.dataset.t; document.querySelectorAll('#animTarget button').forEach(x => x.classList.toggle('active', x === b)); buildAnimGrid(); };
  });

  $('styleSearch').oninput = buildStyleGrid;
  $('fontSel').onchange = e => {
    state.defFont = e.target.value;
    if (e.target.value) document.fonts.load(`800 32px ${e.target.value}`).then(() => { dirty = true; }).catch(() => {});
    onChange(false);
  };
  $('undoBtn').onclick = undo;
  $('redoBtn').onclick = redo;

  $('nMinus').onclick = () => { if (state.n > 1) { state.n--; onChange(true); } };
  $('nPlus').onclick = () => { if (state.n < 9) { state.n++; onChange(true); } };
  $('brkPunct').onchange = e => { state.brkPunct = e.target.checked; onChange(true); };
  $('gap').oninput = e => { state.gap = +e.target.value; onChange(true); };
  $('size').oninput = e => { state.size = +e.target.value; $('sizeVal').textContent = `${state.size}%`; dirty = true; scheduleSave(); };
  $('posY').oninput = e => { state.posY = +e.target.value; $('posYVal').textContent = `${Math.round(state.posY)}%`; dirty = true; scheduleSave(); };
  $('resetPos').onclick = () => { state.posX = 50; state.posY = 78; onChange(false); };
  $('outlineMul').oninput = e => { state.outlineMul = +e.target.value; $('outVal').textContent = `${Number(state.outlineMul).toFixed(1)}×`; dirty = true; scheduleSave(); };
  $('track').oninput = e => { state.track = +e.target.value; $('trackVal').textContent = `${state.track}px`; dirty = true; scheduleSave(); };
  $('animDur').oninput = e => { state.animDur = +e.target.value; $('durVal').textContent = `${state.animDur} ms`; dirty = true; scheduleSave(); };
  document.querySelectorAll('#revealSeg button').forEach(b => { b.onclick = () => { state.revealMode = b.dataset.r; onChange(false); }; });
  document.querySelectorAll('#posQuick button').forEach(b => { b.onclick = () => { state.posY = +b.dataset.p; onChange(false); }; });
  document.querySelectorAll('#karaokeSeg button').forEach(b => { b.onclick = () => { state.karaoke = b.dataset.k; onChange(false); }; });
  document.querySelectorAll('#caseSeg button').forEach(b => { b.onclick = () => { state.caseMode = b.dataset.c; onChange(true); }; });

  // Word Editor
  $('search').oninput = renderWords;
  if ($('toggleReplace')) {
    $('toggleReplace').onclick = () => {
      const row = $('replaceRow');
      row.hidden = !row.hidden;
      if (!row.hidden) $('replaceWith').focus();
    };
  }
  if ($('replaceAllBtn')) {
    $('replaceAllBtn').onclick = () => {
      const q = $('search').value;
      if (!q) { toast('Type a word to find first', true); return; }
      const rep = $('replaceWith').value;
      const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(esc, 'gi');
      let hits = 0;
      const nextWords = state.words.map(w => {
        const nw = w.t.replace(re, () => { hits++; return rep; });
        return nw === w.t ? w : { ...w, t: nw };
      });
      if (!hits) { toast('No matches found'); return; }
      pushUndo();
      state.words = nextWords;
      onChange(true);
      toast(`Replaced ${hits} match${hits === 1 ? '' : 'es'}`);
    };
  }
  const shiftAllWords = (delta) => {
    if (!state.words.length) return;
    pushUndo();
    const maxDur = v.duration || Infinity;
    state.words.forEach(w => {
      w.s = Math.max(0, Number((w.s + delta).toFixed(2)));
      w.e = Math.max(w.s + 0.05, Number((w.e + delta).toFixed(2)));
      if (isFinite(maxDur)) {
        w.s = Math.min(w.s, Math.max(0, maxDur - 0.05));
        w.e = Math.min(w.e, maxDur);
      }
    });
    sortWords(); onChange(true);
    toast(`Shifted ${delta > 0 ? '+' : ''}${delta.toFixed(1)}s`);
  };
  if ($('shiftBack')) $('shiftBack').onclick = () => shiftAllWords(-0.1);
  if ($('shiftFwd')) $('shiftFwd').onclick = () => shiftAllWords(0.1);
  if ($('tidyTimes')) {
    $('tidyTimes').onclick = () => {
      if (!state.words.length) return;
      pushUndo();
      sortWords();
      const maxDur = v.duration || Infinity;
      for (let i = 0; i < state.words.length; i++) {
        const w = state.words[i];
        w.s = Math.max(0, Number((w.s || 0).toFixed(2)));
        w.e = Math.max(w.s + 0.05, Number((w.e || w.s + 0.3).toFixed(2)));
        if (i < state.words.length - 1 && w.e > state.words[i + 1].s) {
          w.e = Math.max(w.s + 0.05, Number(state.words[i + 1].s.toFixed(2)));
        }
        if (isFinite(maxDur)) {
          w.s = Math.min(w.s, Math.max(0, maxDur - 0.05));
          w.e = Math.min(Math.max(w.s + 0.05, w.e), maxDur);
        }
      }
      onChange(true);
      toast('Tidied caption timings');
    };
  }
  for (const [id, k] of [['eText', 't'], ['eS', 's'], ['eE', 'e'], ['eFont', 'fn'], ['eSt', 'st'], ['eIn', 'inA'], ['eOut', 'outA']]) {
    $(id).onchange = e => {
      if (!sel) return;
      pushUndo();
      if (k === 's') {
        sel.s = Math.max(0, Number((+e.target.value || 0).toFixed(2)));
        sel.e = Math.max(sel.s + 0.05, sel.e);
      } else if (k === 'e') {
        sel.e = Math.max(sel.s + 0.05, Number((+e.target.value || 0).toFixed(2)));
      } else {
        sel[k] = e.target.value;
      }
      sortWords(); onChange(true);
    };
  }
  $('eSolo').onclick = () => { if (!sel) return; pushUndo(); sel.solo = !sel.solo; onChange(true); };
  $('eCap').onclick = () => {
    if (!sel) return;
    pushUndo();
    const grp = groups().find(g => g.includes(sel)) || [sel];
    grp.forEach(w => { w.st = $('eSt').value; w.fn = $('eFont').value; w.inA = $('eIn').value; w.outA = $('eOut').value; });
    toast('Applied to line'); onChange(true);
  };
  $('eReset').onclick = () => {
    if (!sel) return; pushUndo();
    delete sel.st; delete sel.fn; delete sel.inA; delete sel.outA; delete sel.solo; delete sel.ox; delete sel.oy;
    pick(sel, false); scheduleSave();
  };
  $('eDel').onclick = () => { if (!sel) return; pushUndo(); state.words = state.words.filter(w => w !== sel); pick(null); onChange(true); };
  $('add').onclick = () => {
    pushUndo();
    const maxDur = (v.duration && isFinite(v.duration)) ? v.duration : null;
    let base = v.src ? v.currentTime : (state.words.length ? state.words[state.words.length - 1].e + 0.05 : 0);
    let end = base + 0.45;
    if (maxDur !== null) {
      if (base > Math.max(0, maxDur - 0.1)) base = Math.max(0, maxDur - 0.45);
      end = Math.min(maxDur, base + 0.45);
    }
    const w = { t: 'word', s: Number(base.toFixed(2)), e: Number(Math.max(base + 0.05, end).toFixed(2)) };
    state.words.push(w); sortWords(); pick(w); scheduleSave();
  };
  $('clearWords').onclick = () => { if (!state.words.length) return; pushUndo(); state.words = []; pick(null); onChange(true); toast('Cleared'); };

  // Real audio demo synced to waveform gaps (14.4s demo.wav, never persisted across refresh)
  $('dropDemoBtn').onclick = e => {
    e.stopPropagation();
    isDemo = true;
    const phrases = [
      [0.05, 1.25, ['This', 'is', 'Helium', 'Tools.']],
      [1.65, 3.85, ['A', 'bunch', 'of', 'tools', 'made', 'for', 'creators,']],
      [4.35, 7.95, ['fully', 'open', 'source', 'and', 'free', 'to', 'use', 'in', 'your', 'videos', 'and', 'creations.']],
      [8.35, 10.25, ['You', 'are', 'currently', 'in', 'the', 'captions', 'tool,']],
      [10.45, 11.75, ['listening', 'to', 'this', 'for', 'some', 'reason.']],
      [12.35, 13.30, ['Thanks', 'for', 'checking', 'us', 'out.']],
      [13.85, 14.38, ['See', 'ya', 'later.']]
    ];
    const words = [];
    for (const [ps, pe, list] of phrases) {
      const weights = list.map(w => Math.max(2, w.replace(/[^a-z0-9]/gi, '').length));
      const totalW = weights.reduce((a, b) => a + b, 0);
      let cursor = ps;
      for (let i = 0; i < list.length; i++) {
        const dur = ((pe - ps) * weights[i]) / totalW;
        const start = Number(cursor.toFixed(2));
        cursor += dur;
        const end = Number(cursor.toFixed(2));
        words.push({ t: list[i], s: start, e: end });
      }
    }
    state.words = words;
    mediaName = 'helium-tools-demo';
    v.src = './demo.wav';
    v.load();
    ['run', 'play', 'backBtn', 'fwdBtn', 'muteBtn', 'loopBtn'].forEach(id => $(id).disabled = false);
    $('exp').disabled = true;
    $('exp').title = 'Audio-only demo loaded. Upload a video file to export video, or use SRT/VTT/ASS/JSON below.';
    if ($('expMediaHint')) $('expMediaHint').textContent = 'Audio-only demo: video export requires a video upload. Use SRT, VTT, ASS, or JSON below.';
    const fn = $('fileName');
    fn.textContent = 'Demo audio';
    fn.title = 'Demo audio';
    fn.classList.remove('empty');
    $('drop').classList.add('hidden');
    $('replaceBtn').hidden = false;
    $('replaceLabel').textContent = 'Upload video';
    previewTime = 0.25;
    pick(state.words[0], false);
    onChange(true);
    v.play().catch(() => {});
  };

  const MEDIA_EXT_RE = /\.(mp4|mov|webm|mkv|avi|m4v|3gp|mp3|wav|m4a|aac|ogg|flac|opus|weba|wma)$/i;
  const ZIP_EXT_RE = /\.zip$/i;
  function isSupportedMedia(f) {
    if (!f) return false;
    const type = (f.type || '').toLowerCase();
    if (type.startsWith('video/') || type.startsWith('audio/')) return true;
    return MEDIA_EXT_RE.test(f.name || '');
  }
  function isZipFile(f) {
    if (!f) return false;
    const type = (f.type || '').toLowerCase();
    return type === 'application/zip' || type === 'application/x-zip-compressed' || ZIP_EXT_RE.test(f.name || '');
  }

  async function extractMediaFromZip(zipFile) {
    const buf = new Uint8Array(await zipFile.arrayBuffer());
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    // Locate EOCD to read Central Directory (handles Data Descriptors / macOS Finder zips!)
    const entries = [];
    let eocd = -1;
    const minOff = Math.max(0, buf.length - 65557);
    for (let i = buf.length - 22; i >= minOff; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd >= 0) {
      const cdCount = dv.getUint16(eocd + 10, true);
      let cdOff = dv.getUint32(eocd + 16, true);
      for (let i = 0; i < cdCount && cdOff + 46 <= buf.length; i++) {
        if (dv.getUint32(cdOff, true) !== 0x02014b50) break;
        const method = dv.getUint16(cdOff + 10, true);
        const compSize = dv.getUint32(cdOff + 20, true);
        const nameLen = dv.getUint16(cdOff + 28, true);
        const extraLen = dv.getUint16(cdOff + 30, true);
        const commentLen = dv.getUint16(cdOff + 32, true);
        const localOff = dv.getUint32(cdOff + 42, true);
        const name = new TextDecoder().decode(buf.subarray(cdOff + 46, cdOff + 46 + nameLen));
        entries.push({ name, method, compSize, localOff });
        cdOff += 46 + nameLen + extraLen + commentLen;
      }
    } else {
      let pos = 0;
      while (pos + 30 <= buf.length && dv.getUint32(pos, true) === 0x04034b50) {
        const method = dv.getUint16(pos + 8, true);
        const compSize = dv.getUint32(pos + 18, true);
        const nameLen = dv.getUint16(pos + 26, true);
        const extraLen = dv.getUint16(pos + 28, true);
        const name = new TextDecoder().decode(buf.subarray(pos + 30, pos + 30 + nameLen));
        entries.push({ name, method, compSize, localOff: pos });
        pos += 30 + nameLen + extraLen + compSize;
      }
    }

    for (const ent of entries) {
      if (ent.name.startsWith('__MACOSX/') || ent.name.endsWith('/') || !MEDIA_EXT_RE.test(ent.name)) continue;
      if (ent.localOff + 30 > buf.length || dv.getUint32(ent.localOff, true) !== 0x04034b50) continue;
      const lNameLen = dv.getUint16(ent.localOff + 26, true);
      const lExtraLen = dv.getUint16(ent.localOff + 28, true);
      const dataStart = ent.localOff + 30 + lNameLen + lExtraLen;
      const dataEnd = dataStart + ent.compSize;
      if (dataEnd > buf.length) continue;
      const raw = buf.subarray(dataStart, dataEnd);
      let bytes;
      if (ent.method === 0) {
        bytes = raw;
      } else if (ent.method === 8 && typeof DecompressionStream !== 'undefined') {
        const ds = new DecompressionStream('deflate-raw');
        // Stream via Blob to avoid deadlocking on large files
        const decompStream = new Blob([raw]).stream().pipeThrough(ds);
        bytes = new Uint8Array(await new Response(decompStream).arrayBuffer());
      } else {
        throw new Error('Zip compression format is not supported in this browser.');
      }
      const baseName = ent.name.split('/').pop() || ent.name;
      const mime = /\.(mp3)$/i.test(baseName) ? 'audio/mpeg'
        : /\.(wav)$/i.test(baseName) ? 'audio/wav'
        : /\.(m4a|aac)$/i.test(baseName) ? 'audio/mp4'
        : /\.(ogg|opus)$/i.test(baseName) ? 'audio/ogg'
        : /\.(flac)$/i.test(baseName) ? 'audio/flac'
        : /\.(webm|weba)$/i.test(baseName) ? 'video/webm'
        : 'video/mp4';
      return new File([bytes], baseName, { type: mime });
    }
    throw new Error('No video or audio file found inside the zip.');
  }

  let currentBlobUrl = null;
  let cachedPcmKey = '';
  let cachedPcm = null;

  // File load + Drag & Drop
  async function loadFile(f) {
    if (!f || exporting) return;
    if (isZipFile(f)) {
      try {
        toast('Unzipping media...');
        f = await extractMediaFromZip(f);
      } catch (err) {
        toast(err && err.message ? err.message : 'Could not unzip file. Must contain video or audio.', true);
        return;
      }
    }
    if (!isSupportedMedia(f)) {
      toast('File must be a video or audio file.', true);
      return;
    }
    if (transcribing) stopWorker();
    if (currentBlobUrl) { try { URL.revokeObjectURL(currentBlobUrl); } catch {} currentBlobUrl = null; }
    cachedPcmKey = ''; cachedPcm = null;
    mediaName = f.name.replace(/\.\w+$/, '') || 'video';
    loadedFile = f;
    currentBlobUrl = URL.createObjectURL(f);
    v.src = currentBlobUrl;
    v.load();
    const fn = $('fileName');
    fn.textContent = f.name;
    fn.title = f.name;
    fn.classList.remove('empty');
    ['run', 'exp', 'play', 'backBtn', 'fwdBtn', 'muteBtn', 'loopBtn'].forEach(id => $(id).disabled = false);
    $('exp').title = 'Export video with captions';
    if ($('expMediaHint')) $('expMediaHint').textContent = '';
    $('drop').classList.add('hidden');
    $('replaceBtn').hidden = false;
    $('replaceLabel').textContent = 'Replace';
    $('txProg').hidden = true;
    if (isDemo) { isDemo = false; state.words = []; sel = null; }
    dirty = true;
    renderWords();
  }

  $('file').onchange = e => { if (e.target.files[0]) loadFile(e.target.files[0]); e.target.value = ''; };
  $('drop').onclick = e => { if (!e.target.closest('button, label')) $('file').click(); };
  $('drop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } };

  let dragDepth = 0;
  const sw = $('stageWrap');
  sw.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; sw.classList.add('drag'); });
  sw.addEventListener('dragover', e => e.preventDefault());
  sw.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) sw.classList.remove('drag'); });
  sw.addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; sw.classList.remove('drag'); loadFile(e.dataTransfer.files[0]); });

  v.onloadedmetadata = () => {
    syncCanvasAspect();
    if (v.currentTime === 0 && v.duration > 0) v.currentTime = 0.001;
  };
  v.onloadeddata = () => { syncCanvasAspect(); dirty = true; };
  v.oncanplay = () => { dirty = true; };
  v.onseeked = () => { dirty = true; };
  const PLAY_PATH = '<path d="M7 5.5v13l11-6.5z"/>';
  const PAUSE_PATH = '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>';
  const VOL_ON_PATHS = '<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.5a9.5 9.5 0 0 1 0 13"/>';
  const VOL_OFF_PATHS = '<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/>';
  const syncVolIcon = () => { $('volIcon').innerHTML = v.muted || v.volume === 0 ? VOL_OFF_PATHS : VOL_ON_PATHS; };

  v.onplay = () => { $('playIcon').innerHTML = PAUSE_PATH; dirty = true; };
  v.onpause = () => { $('playIcon').innerHTML = PLAY_PATH; dirty = true; };
  v.onended = () => { $('playIcon').innerHTML = PLAY_PATH; dirty = true; };

  // Video Controls
  $('play').onclick = () => { if (!exporting && v.src) v.paused ? v.play() : v.pause(); };
  $('backBtn').onclick = () => { if (!exporting && v.src) { v.currentTime = Math.max(0, v.currentTime - 5); dirty = true; } };
  $('fwdBtn').onclick = () => { if (!exporting && v.src) { v.currentTime = Math.min(v.duration || 0, v.currentTime + 5); dirty = true; } };
  $('rate').onchange = e => { v.playbackRate = +e.target.value; };
  $('loopBtn').onclick = () => { v.loop = !v.loop; $('loopBtn').classList.toggle('on', v.loop); };
  $('muteBtn').onclick = () => { v.muted = !v.muted; syncVolIcon(); };
  $('vol').oninput = e => { v.volume = +e.target.value; v.muted = v.volume === 0; syncVolIcon(); };
  $('fsBtn').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else sw.requestFullscreen?.().catch(() => {});
  };
  $('seek').oninput = e => { if (!exporting && v.duration) { v.currentTime = (e.target.value / 1000) * v.duration; dirty = true; } };
  $('seekBox').addEventListener('pointermove', e => {
    if (!v.duration) return;
    const r = $('seekBox').getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    $('seekTip').style.left = `${frac * 100}%`;
    $('seekTip').textContent = fmtShort(frac * v.duration);
  });

  // --- FAST CHUNKED STREAMING WHISPER WORKER (WebGPU + caching + live chunks!) ---
  const WORKER_SRC = `
    let cancelled = false;
    let cachedAsr = null;
    let cachedKey = '';

    async function hasWebGpu() {
      try {
        if (!self.navigator || !self.navigator.gpu) return false;
        const adapter = await self.navigator.gpu.requestAdapter();
        return Boolean(adapter);
      } catch {
        return false;
      }
    }

    function fmtMb(bytes) {
      return (bytes / 1048576).toFixed(0) + ' MB';
    }

    self.onmessage = async (e) => {
      const msg = e.data;
      if (msg.type === 'cancel') { cancelled = true; return; }
      if (msg.type !== 'start') return;
      cancelled = false;
      try {
        const { audio, model, language, devicePref, task, chunkSec, autoCaps } = msg;
        const isLarge = model === 'medium' || model === 'large-v3-turbo';
        const label = model === 'large-v3-turbo' ? 'Large v3 Turbo'
          : model === 'medium' ? 'Medium'
          : model === 'small' ? 'Small'
          : model === 'base' ? 'Base' : 'Tiny';

        self.postMessage({ type: 'stage', frac: 0.03, text: 'Preparing ' + label + '…', stat: isLarge ? 'first load may take minutes' : '', pulse: true });
        const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
        try {
          if (env && env.backends && env.backends.onnx && env.backends.onnx.wasm) {
            const cores = (self.navigator && self.navigator.hardwareConcurrency) || 2;
            env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, cores - 1)) : 1;
          }
        } catch {}

        // Always use CPU (WASM) with q8: WebGPU stalls/breaks on transformers.js@3.7.2
        let useDevice = 'wasm';
        const dtype = 'q8';
        const key = model + '|' + useDevice + '|' + dtype;
        let activeBackend = useDevice === 'webgpu' ? 'GPU' : 'CPU';

        const fileProg = new Map();
        const fileLoaded = new Map();
        const fileTotal = new Map();
        let lastPost = 0;
        const progress_callback = (p) => {
          if (cancelled || p.status !== 'progress' || typeof p.progress !== 'number') return;
          if (p.file) {
            fileProg.set(p.file, p.progress);
            if (typeof p.loaded === 'number') fileLoaded.set(p.file, p.loaded);
            if (typeof p.total === 'number') fileTotal.set(p.file, p.total);
          }
          const now = Date.now();
          if (now - lastPost < 260) return;
          lastPost = now;
          const vals = Array.from(fileProg.values());
          const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length) / 100 : p.progress / 100;
          const sumL = Array.from(fileLoaded.values()).reduce((a, b) => a + b, 0);
          const sumT = Array.from(fileTotal.values()).reduce((a, b) => a + b, 0);
          const mbStat = sumT > 1048576 ? (' · ' + fmtMb(sumL) + '/' + fmtMb(sumT)) : '';
          self.postMessage({
            type: 'stage',
            frac: Math.min(0.30, 0.04 + avg * 0.26),
            text: 'Loading ' + label + ' (' + activeBackend + ')…',
            stat: Math.round(avg * 100) + '%' + mbStat,
            pulse: true
          });
        };

        if (cachedAsr && cachedKey === key) {
          self.postMessage({ type: 'stage', frac: 0.28, text: label + ' ready (cached)', stat: activeBackend, pulse: true });
        } else {
          try {
            cachedAsr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-' + model + '_timestamped', {
              device: useDevice, dtype, progress_callback
            });
            cachedKey = key;
          } catch (gpuErr) {
            if (useDevice === 'webgpu' && !cancelled) {
              useDevice = 'wasm';
              activeBackend = 'CPU';
              const cpuDtype = 'q8';
              self.postMessage({ type: 'stage', frac: 0.06, text: 'Retrying ' + label + ' on CPU…', pulse: true });
              cachedAsr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-' + model + '_timestamped', {
                device: 'wasm', dtype: cpuDtype, progress_callback
              });
              cachedKey = model + '|wasm|' + cpuDtype;
            } else {
              throw gpuErr;
            }
          }
        }
        if (cancelled) return;

      // Stream configurable silence-aware chunks so words aren't chopped mid-syllable!
        const SR = 16000;
        const cSec = Math.max(8, Math.min(28, Number(chunkSec) || 15));
        const targetLen = cSec * SR;
        const minTail = SR * 0.25;
        const ranges = [];
        let cursor = 0;
        while (cursor < audio.length) {
          if (cursor + targetLen >= audio.length - SR * 1.5) {
            ranges.push([cursor, audio.length]);
            break;
          }
          // Search ±1.5s around cursor + targetLen for lowest-RMS 100ms valley
          const ideal = cursor + targetLen;
          const winStart = Math.max(cursor + SR * 4, ideal - Math.floor(SR * 1.5));
          const winEnd = Math.min(audio.length - SR, ideal + Math.floor(SR * 1.5));
          const frame = Math.floor(SR * 0.1);
          let bestPos = ideal;
          let bestRms = Infinity;
          for (let p = winStart; p + frame <= winEnd; p += Math.floor(frame / 2)) {
            let sum = 0;
            for (let j = p; j < p + frame; j += 4) sum += audio[j] * audio[j];
            const rms = sum;
            if (rms < bestRms) { bestRms = rms; bestPos = p + Math.floor(frame / 2); }
          }
          ranges.push([cursor, bestPos]);
          cursor = Math.max(cursor + SR * 2, bestPos - Math.floor(SR * 0.2));
        }
        const totalChunks = Math.max(1, ranges.length);
        const allWords = [];
        const txTask = task === 'translate' ? 'translate' : 'transcribe';

        let autoLockedLang = null;
        for (let ci = 0; ci < totalChunks; ci++) {
          if (cancelled) return;
          const startSample = ranges[ci][0];
          const endSample = ranges[ci][1];
          if (endSample - startSample < minTail) continue;
          const offsetSec = startSample / SR;
          const chunkDur = (endSample - startSample) / SR;

          const baseFrac = 0.30 + (ci / totalChunks) * 0.70;
          self.postMessage({
            type: 'stage',
            frac: baseFrac,
            text: 'Transcribing chunk ' + (ci + 1) + ' of ' + totalChunks + ' (' + activeBackend + ')',
            stat: allWords.length ? allWords.length + ' words' : (isLarge ? 'working…' : ''),
            pulse: true
          });

          const opts = {
            return_timestamps: 'word',
            task: txTask
          };
          const langAlias = {
            darija: 'arabic',
            'arabic-eg': 'arabic',
            'arabic-lev': 'arabic'
          };
          const resolvedLang = (language && language !== 'auto')
            ? (langAlias[language] || language)
            : autoLockedLang;
          if (resolvedLang) opts.language = resolvedLang;
          const chunkView = audio.subarray(startSample, endSample);
          // Skip silent chunks (zero quality loss, instant speedup on pauses/dead air)
          let cSum = 0;
          const stride = Math.max(1, Math.floor(chunkView.length / 4000));
          let cCnt = 0;
          for (let i = 0; i < chunkView.length; i += stride) {
            cSum += chunkView[i] * chunkView[i];
            cCnt++;
          }
          if (Math.sqrt(cSum / Math.max(1, cCnt)) < 0.003) {
            const cleanWords = allWords.map(({ _rms, ...w }) => w);
            self.postMessage({ type: 'chunk', words: cleanWords, ci: ci + 1, total: totalChunks, backend: activeBackend });
            continue;
          }
          const out = await cachedAsr(chunkView, opts);
          if (cancelled) return;

          const enFix = {
            i: 'I', im: "I'm", ive: "I've",
            dont: "don't", cant: "can't", wont: "won't", didnt: "didn't",
            doesnt: "doesn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't",
            werent: "weren't", havent: "haven't", hasnt: "hasn't", hadnt: "hadn't",
            couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't",
            youre: "you're", youll: "you'll", youve: "you've",
            theyre: "they're", theyll: "they'll", theyve: "they've",
            thats: "that's", whats: "what's", wheres: "where's", theres: "there's", heres: "here's",
            weve: "we've", teh: 'the', hte: 'the', adn: 'and', nad: 'and',
            recieve: 'receive', beleive: 'believe', seperate: 'separate',
            definately: 'definitely', definetly: 'definitely', wierd: 'weird',
            becuase: 'because', becouse: 'because', accomodate: 'accommodate',
            occured: 'occurred', untill: 'until', truely: 'truly',
            goverment: 'government', enviroment: 'environment',
            thier: 'their', freind: 'friend', peopel: 'people', alot: 'a lot'
          };
          const arFix = {
            'انشاءالله': 'إن شاء الله',
            'ماشاءالله': 'ما شاء الله',
            'انشاالله': 'إن شاء الله',
            'هاذا': 'هذا',
            'هاذه': 'هذه',
            'لاكن': 'لكن',
            'الذى': 'الذي',
            'التى': 'التي',
            'الى': 'إلى',
            'اذا': 'إذا'
          };
          const useEnFix = !resolvedLang || resolvedLang === 'english';
          const cleanTok = (s) => {
            let t = (s || '')
              .replace(/<\\|[^|]*\\|>/g, '')
              .replace(/[\\u200B-\\u200F\\uFEFF\\u0640\\uFFFD]/g, '')
              .replace(/[.,!?]{2,}/g, m => m[0])
              .normalize('NFC')
              .trim();
            if (!t) return '';
            const pm = t.match(/^([\\s\\S]*?)([.,!?;:]*)$/);
            const core = pm ? pm[1] : t;
            const punct = pm ? pm[2] : '';
            const low = core.toLowerCase();
            if (useEnFix && enFix[low] && (!resolvedLang ? !/[\\u0600-\\u06FF]/.test(core) : true)) {
              return enFix[low] + punct;
            }
            if (arFix[core]) return arFix[core] + punct;
            return t;
          };

          let chunkWords = (out.chunks || [])
            .map(c => {
              const rawS = Math.max(0, Math.min(chunkDur, c.timestamp?.[0] ?? 0));
              const rawE = Math.max(rawS + 0.05, Math.min(chunkDur, Math.min(rawS + 2.5, c.timestamp?.[1] ?? (rawS + 0.35))));
              return {
                t: cleanTok(c.text),
                s: Number((offsetSec + rawS).toFixed(2)),
                e: Number((offsetSec + rawE).toFixed(2))
              };
            })
            .filter(w => w.t && !/^[\\[(].*[\\])]$/.test(w.t));

          if (!chunkWords.length && out.text) {
            const tokens = cleanTok(out.text).split(/\\s+/).filter(Boolean);
            const dur = Math.max(0.4, (endSample - startSample) / SR);
            const step = dur / Math.max(1, tokens.length);
            chunkWords = tokens.map((t, i) => ({
              t,
              s: Number((offsetSec + i * step).toFixed(2)),
              e: Number((offsetSec + (i + 1) * step).toFixed(2))
            }));
          }

          // Strip repeated multi-word hallucination loops (if same 3-word phrase repeats)
          const seenGrams = new Map();
          const dedupedWords = [];
          for (const w of chunkWords) {
            if (dedupedWords.length >= 2) {
              const g = (dedupedWords[dedupedWords.length - 2].t + ' ' + dedupedWords[dedupedWords.length - 1].t + ' ' + w.t).toLowerCase();
              const cnt = (seenGrams.get(g) || 0) + 1;
              seenGrams.set(g, cnt);
              if (cnt >= 3) break;
            }
            dedupedWords.push(w);
          }
          chunkWords = dedupedWords;

          if (!autoLockedLang && (!language || language === 'auto')) {
            const joined = chunkWords.map(w => w.t).join(' ');
            if (/[\\u0600-\\u06FF]/.test(joined)) autoLockedLang = 'arabic';
          }
          // Seam dedupe only across chunk boundary (keep natural repeated words like "no no")
          const lastEnd = allWords.length ? allWords[allWords.length - 1].e - 0.14 : -1;
          const prevTok = allWords.length ? allWords[allWords.length - 1].t.toLowerCase() : '';
          const fresh = (ci === 0 ? chunkWords : chunkWords.filter(w => w.s >= lastEnd))
            .filter((w, i) => !(ci > 0 && i === 0 && w.t.toLowerCase() === prevTok));

          if (autoCaps === true) {
            const calcLoudness = (sSec, eSec) => {
              const a = Math.max(0, Math.floor(sSec * SR));
              const b = Math.min(audio.length, Math.max(a + 1, Math.ceil(eSec * SR)));
              let sum = 0, peak = 0;
              for (let i = a; i < b; i++) {
                const v = Math.abs(audio[i]);
                sum += v * v;
                if (v > peak) peak = v;
              }
              return { rms: Math.sqrt(sum / Math.max(1, b - a)), peak };
            };
            const freshWithVol = fresh.map(w => ({ w, ...calcLoudness(w.s, w.e) }));
            const allRms = allWords.map(w => w._rms ?? 0).concat(freshWithVol.map(x => x.rms)).filter(x => x > 0.01).sort((a, b) => a - b);
            const medRms = allRms.length ? allRms[Math.floor(allRms.length / 2)] : 0.08;
            const loudThresh = Math.max(0.14, medRms * 1.9);
            for (const item of freshWithVol) {
              item.w._rms = item.rms;
              if (item.rms >= loudThresh || item.peak >= 0.72) {
                item.w.t = item.w.t.toUpperCase();
              }
            }
          }
          allWords.push(...fresh);

          const cleanWords = allWords.map(({ _rms, ...w }) => w);
          self.postMessage({ type: 'chunk', words: cleanWords, ci: ci + 1, total: totalChunks, backend: activeBackend });
        }

        if (!cancelled) self.postMessage({ type: 'done', count: allWords.length, backend: activeBackend });
      } catch (err) {
        if (!cancelled) self.postMessage({ type: 'error', message: err && err.message ? err.message : String(err) });
      }
    };
  `;

  // Default to Tiny on mobile for speed, Base on desktop for better accuracy
  if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
    $('model').value = 'tiny';
  }
  const syncModelWarn = () => {
    const m = $('model').value;
    const w = $('txModelWarn');
    if (w) w.hidden = m !== 'large-v3-turbo';
  };
  $('model').addEventListener('change', syncModelWarn);
  syncModelWarn();

  function finishTx() {
    transcribing = false;
    $('run').disabled = !loadedFile && !v.src;
    $('cancelRun').hidden = true;
  }
  function stopWorker() {
    if (worker) { try { worker.postMessage({ type: 'cancel' }); worker.terminate(); } catch {} worker = null; }
    finishTx();
  }
  $('cancelRun').onclick = () => { stopWorker(); updateTxSegments(0, 'Cancelled', ''); };

  const AGENT_PROMPT = 'Caption my video locally using Helium Tools: https://helium-tools.pages.dev/\nSource: https://github.com/UCursor/helium-tools\nGuide: https://helium-tools.pages.dev/llms.txt';
  const toggleSide = $('toggleSide');
  const studioEl = document.querySelector('.studio');
  if (toggleSide && studioEl) {
    toggleSide.onclick = () => {
      const collapsed = studioEl.classList.toggle('side-collapsed');
      toggleSide.setAttribute('aria-pressed', String(collapsed));
      toggleSide.title = collapsed ? 'Show right sidebar' : 'Hide right sidebar';
      dirty = true;
    };
  }
  const hdrAgents = $('hdrAgents');
  if (hdrAgents) {
    hdrAgents.onclick = async () => {
      try {
        await navigator.clipboard.writeText(AGENT_PROMPT);
        toast('Copied prompt for AI agents');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = AGENT_PROMPT;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        toast('Copied prompt for AI agents');
      }
    };
  }

  async function decodeTo16kMonoMobileSafe(file) {
    const cacheKey = `${file.name}:${file.size}:${file.lastModified}`;
    if (cachedPcm && cachedPcmKey === cacheKey) return cachedPcm.slice();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio API is not supported in this browser.');
    let ctx;
    try {
      ctx = new AC({ sampleRate: 16000 });
    } catch {
      ctx = new AC();
    }
    const normalizePcm = (pcm) => {
      let peak = 0;
      for (let i = 0; i < pcm.length; i += 2) {
        const a = Math.abs(pcm[i]);
        if (a > peak) peak = a;
      }
      if (peak > 0.01 && peak < 0.7) {
        const gain = Math.min(3.5, 0.88 / peak);
        for (let i = 0; i < pcm.length; i++) pcm[i] = Math.max(-1, Math.min(1, pcm[i] * gain));
      }
      return pcm;
    };
    try {
      if (ctx.state === 'suspended') { try { await ctx.resume(); } catch {} }
      const rawBuf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(rawBuf.slice(0));
      if (!decoded || decoded.length === 0) throw new Error('No readable audio track found in this file.');
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const targetLen = Math.max(1, Math.ceil(decoded.duration * 16000));
      let result;
      if (OAC) {
        const off = new OAC(1, targetLen, 16000);
        const src = off.createBufferSource();
        src.buffer = decoded;
        // 80 Hz high-pass filter removes rumble/DC offset for cleaner Whisper speech recognition
        const hp = off.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 80;
        hp.Q.value = 0.707;
        src.connect(hp);
        hp.connect(off.destination);
        src.start(0);
        const rendered = await off.startRendering();
        result = normalizePcm(rendered.getChannelData(0).slice());
      } else {
        const out = new Float32Array(targetLen);
        const ratio = decoded.sampleRate / 16000;
        for (let k = 0; k < decoded.numberOfChannels; k++) {
          const ch = decoded.getChannelData(k);
          for (let i = 0; i < targetLen; i++) {
            out[i] += (ch[Math.min(ch.length - 1, Math.floor(i * ratio))] || 0) / decoded.numberOfChannels;
          }
        }
        result = normalizePcm(out);
      }
      cachedPcmKey = cacheKey;
      cachedPcm = result;
      return result.slice();
    } finally {
      try { await ctx.close(); } catch {}
    }
  }

  async function runMainThreadFallback(audio, model, language) {
    updateTxSegments(0.08, 'Loading model…', '', true);
    const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
    const asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-' + model + '_timestamped', {
      device: 'wasm', dtype: 'q8'
    });
    updateTxSegments(0.45, 'Transcribing…', '', true);
    const langAlias = { darija: 'arabic', 'arabic-eg': 'arabic', 'arabic-lev': 'arabic' };
    const resolvedLang = (language && language !== 'auto') ? (langAlias[language] || language) : null;
    const opts = { return_timestamps: 'word', task: 'transcribe' };
    if (resolvedLang) opts.language = resolvedLang;
    const out = await asr(audio, opts);
    const cleanTok = (s) => (s || '').replace(/<\|[^|]*\|>/g, '').replace(/[\u200B-\u200F\uFEFF]/g, '').normalize('NFC').trim();
    let words = (out.chunks || [])
      .map(c => ({
        t: cleanTok(c.text),
        s: Number((c.timestamp?.[0] ?? 0).toFixed(2)),
        e: Number((c.timestamp?.[1] ?? ((c.timestamp?.[0] ?? 0) + 0.35)).toFixed(2))
      }))
      .filter(w => w.t && !/^[\[(].*[\])]$/.test(w.t));
    if (!words.length && out.text) {
      const tokens = cleanTok(out.text).split(/\s+/).filter(Boolean);
      const dur = Math.max(0.4, audio.length / 16000);
      const step = dur / Math.max(1, tokens.length);
      words = tokens.map((t, i) => ({
        t,
        s: Number((i * step).toFixed(2)),
        e: Number(((i + 1) * step).toFixed(2))
      }));
    }
    state.words = words;
    sortWords();
    onChange(true);
    const secs = Math.max(1, Math.round((Date.now() - txStartTime) / 1000));
    stopWorker();
    updateTxSegments(1, `Done in ${secs}s`, `${words.length} words`);
    toast(`Transcribed ${words.length} words`);
  }

  $('run').onclick = async () => {
    if ((!loadedFile && !v.src) || transcribing) return;
    transcribing = true;
    txStartTime = Date.now();
    $('run').disabled = true;
    $('cancelRun').hidden = false;

    try {
      updateTxSegments(0.02, 'Reading audio…', '', true);
      let fileToTx = loadedFile;
      if (!fileToTx && v.src) {
        const res = await fetch(v.src);
        if (!res.ok) throw new Error('Could not load audio for transcription.');
        const blob = await res.blob();
        fileToTx = new File([blob], (mediaName || 'demo') + '.wav', { type: blob.type || 'audio/wav' });
      }
      const audio = await decodeTo16kMonoMobileSafe(fileToTx);
      if (!transcribing) return; // Cancelled during audio decode
      if (state.words.length > 0 && !isDemo) pushUndo();
      const model = $('model').value;
      const language = $('lang').value;
      const devicePref = $('txDevice') ? $('txDevice').value : 'wasm';
      const chunkSec = $('txChunk') ? Number($('txChunk').value) : 15;
      const task = $('txTask') ? $('txTask').value : 'transcribe';
      const autoCaps = $('txAutoCaps') ? $('txAutoCaps').checked : false;
      let fallbackAudio = audio.slice();
      let triedFallback = false;

      const tryFallback = async (reason) => {
        if (triedFallback || !transcribing) return;
        triedFallback = true;
        try {
          if (worker) { try { worker.terminate(); } catch {} worker = null; }
          if (!fallbackAudio) throw new Error(reason || 'Transcription failed');
          await runMainThreadFallback(fallbackAudio, model, language);
          fallbackAudio = null;
        } catch (fe) {
          fallbackAudio = null;
          stopWorker();
          updateTxSegments(0, 'Failed', '');
          toast((fe && fe.message) || reason || 'Transcription failed on this browser', true);
        }
      };

      try {
        if (!worker) {
          const blobUrl = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
          worker = new Worker(blobUrl, { type: 'module' });
          URL.revokeObjectURL(blobUrl);
        }

        worker.onmessage = e => {
          const m = e.data;
          if (m.type === 'stage') {
            if (m.frac >= 0.30) fallbackAudio = null; // Worker accepted audio; free duplicate RAM
            updateTxSegments(m.frac, m.text, m.stat || '', Boolean(m.pulse));
          } else if (m.type === 'chunk') {
            fallbackAudio = null;
            state.words = m.words;
            sortWords();
            dirty = true;
            if (!window._txRaf) {
              window._txRaf = requestAnimationFrame(() => {
                window._txRaf = 0;
                renderWords();
              });
            }
            updateTxSegments(0.30 + (m.ci / m.total) * 0.70, `Generated ${m.ci}/${m.total}${m.backend ? ' · ' + m.backend : ''}`, `${m.words.length} words`, m.ci < m.total);
          } else if (m.type === 'done') {
            fallbackAudio = null;
            onChange(true);
            const secs = Math.max(1, Math.round((Date.now() - txStartTime) / 1000));
            finishTx();
            updateTxSegments(1, `Done in ${secs}s${m.backend ? ' (' + m.backend + ')' : ''}`, `${m.count} words`);
            toast(`Transcribed ${m.count} words`);
          } else if (m.type === 'error') {
            tryFallback(m.message);
          }
        };
        worker.onerror = err => { tryFallback(err && err.message ? err.message : 'Worker blocked'); };
        worker.postMessage({ type: 'start', audio, model, language, devicePref, task, chunkSec, autoCaps }, [audio.buffer]);
      } catch (we) {
        await tryFallback(we && we.message);
      }
    } catch (err) {
      stopWorker(); updateTxSegments(0, 'Audio error', ''); toast(err && err.message ? err.message : 'Could not decode audio', true);
    }
  };

  // --- Exports ---
  function makeHeliumName(ext) {
    let hex = '';
    try { const b = new Uint8Array(2); crypto.getRandomValues(b); hex = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); }
    catch { hex = Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0'); }
    const cleanExt = String(ext || 'bin').toLowerCase().replace(/^\.+/, '').replace(/[^a-z0-9]/g, '') || 'bin';
    return `heliumtools_captions_0x${hex}.${cleanExt}`;
  }
  function saveBlob(blob, filename) {
    const raw = String(filename || '');
    const finalName = /^heliumtools_[a-z0-9_]+_0x[0-9a-f]+\.[a-z0-9]+$/i.test(raw)
      ? raw
      : makeHeliumName((raw.match(/\.([a-z0-9]+)$/i) || [])[1] || 'bin');
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = finalName; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return finalName;
  }
  const tsFmt = (s, sep) => new Date(Math.max(0, s) * 1000).toISOString().slice(11, 23).replace('.', sep);

  $('srt').onclick = () => {
    const body = groups().map((g, i) => `${i + 1}\n${tsFmt(g[0].s, ',')} --> ${tsFmt(g[g.length - 1].e, ',')}\n${g.map(w => w.t).join(' ')}\n`).join('\n');
    saveBlob(new Blob([body], { type: 'application/x-subrip' }), `${mediaName}.srt`); toast('Downloaded SRT');
  };
  $('vtt').onclick = () => {
    const body = 'WEBVTT\n\n' + groups().map((g, i) => `${i + 1}\n${tsFmt(g[0].s, '.')} --> ${tsFmt(g[g.length - 1].e, '.')}\n${g.map(w => w.t).join(' ')}\n`).join('\n');
    saveBlob(new Blob([body], { type: 'text/vtt' }), `${mediaName}.vtt`); toast('Downloaded VTT');
  };
  const assColor = (hex) => {
    const h = (hex || '#FFFFFF').replace('#', '');
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, 'F');
    return '&H00' + full.slice(4, 6) + full.slice(2, 4) + full.slice(0, 2);
  };
  const assTime = (s) => {
    const cs = Math.max(0, Math.round(s * 100));
    const h = Math.floor(cs / 360000);
    const m = Math.floor((cs % 360000) / 6000);
    const sec = Math.floor((cs % 6000) / 100);
    const rem = cs % 100;
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(rem).padStart(2, '0')}`;
  };
  if ($('ass')) {
    $('ass').onclick = () => {
      const W = v.videoWidth || 1280, H = v.videoHeight || 720;
      const st = S[state.defStyle] || S.normal;
      const ref = H > W ? W * 1.15 : Math.min(W, H);
      const fs = Math.round(ref * (state.size / 100));
      const fontName = ((state.defFont || st.font || 'Inter').split(',')[0]).replace(/['"]/g, '').trim() || 'Inter';
      const primary = assColor(st.fill || '#FFFFFF');
      const outline = assColor(st.stroke || '#000000');
      const borderW = Math.max(0, Math.round((st.sw || 0) * 0.45 * state.outlineMul));
      const px = Math.round(W * (state.posX / 100));
      const py = Math.round(H * (state.posY / 100));
      const header = [
        '[Script Info]',
        'ScriptType: v4.00+',
        `PlayResX: ${W}`,
        `PlayResY: ${H}`,
        '',
        '[V4+ Styles]',
        'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
        `Style: Default,${fontName},${fs},${primary},${primary},${outline},&H00000000,-1,0,0,0,100,100,${state.track || 0},0,1,${borderW},1,5,20,20,20,1`,
        '',
        '[Events]',
        'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'
      ];
      const events = groups().map(g => {
        const txt = g.map(w => w.t).join(' ').replace(/[{}]/g, '').replace(/\n/g, '\\N');
        return `Dialogue: 0,${assTime(g[0].s)},${assTime(g[g.length - 1].e)},Default,,0,0,0,,{\\pos(${px},${py})}${txt}`;
      });
      saveBlob(new Blob([header.concat(events).join('\n')], { type: 'text/plain;charset=utf-8' }), `${mediaName}.ass`);
      toast('Downloaded ASS subtitles');
    };
  }
  $('jsonOut').onclick = () => {
    const payload = { ...state };
    if (state.customStyle) payload.customStyle = state.customStyle;
    saveBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `${mediaName}-helium.json`);
    toast('Saved JSON');
  };
  function parseSubToWords(raw) {
    const clean = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const blocks = clean.split(/\n{2,}/);
    const out = [];
    const toSec = (t) => {
      const m = t.trim().match(/(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/);
      if (!m) return NaN;
      return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4].padEnd(3, '0')) / 1000;
    };
    for (const blk of blocks) {
      const lines = blk.split('\n').map(l => l.trim()).filter(Boolean);
      const tIdx = lines.findIndex(l => l.includes('-->'));
      if (tIdx < 0) continue;
      const [sStr, eStr] = lines[tIdx].split('-->');
      const s = toSec(sStr), e = toSec((eStr || '').trim().split(/\s+/)[0] || '');
      if (!isFinite(s) || !isFinite(e) || e <= s) continue;
      const text = lines.slice(tIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
      const tokens = text.split(/\s+/).filter(Boolean);
      if (!tokens.length) continue;
      const step = (e - s) / tokens.length;
      tokens.forEach((tok, i) => {
        const w = { t: tok, s: Number((s + i * step).toFixed(2)), e: Number((s + (i + 1) * step).toFixed(2)) };
        if (i === tokens.length - 1) w.solo = true;
        out.push(w);
      });
    }
    return out;
  }
  $('jsonIn').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const raw = await f.text();
      if (/\.(srt|vtt)$/i.test(f.name)) {
        const imported = parseSubToWords(raw);
        if (!imported.length) throw new Error('No subtitle cues found');
        pushUndo(); state.words = imported; sel = null; sortWords(); onChange(true);
        toast(`Imported ${imported.length} words from ${f.name}`);
      } else {
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.words)) throw new Error('Invalid project file');
        pushUndo();
        if (parsed.customStyle && typeof parsed.customStyle === 'object') {
          S['Custom'] = makePreset('Custom', parsed.customStyle);
          if (!STYLE_KEYS.includes('Custom')) STYLE_KEYS.unshift('Custom');
        }
        state = { ...state, ...parsed };
        sel = null;
        syncControlsFromState();
        buildStyleGrid();
        onChange(true);
        toast('Project loaded');
      }
    } catch (err) { toast(`Load failed: ${err.message}`, true); }
    e.target.value = '';
  };

  $('exp').onclick = async () => {
    if (!v.src || exporting) return;
    const savedOnSeeked = v.onseeked;
    const savedOnEnded = v.onended;
    const savedLoop = v.loop;
    const savedRate = v.playbackRate;
    const savedMuted = v.muted;
    let exportTimer = 0;
    const restorePlayer = () => {
      if (exportTimer) { clearInterval(exportTimer); exportTimer = 0; }
      v.onseeked = savedOnSeeked;
      v.onended = savedOnEnded;
      v.loop = savedLoop;
      v.playbackRate = savedRate;
      v.muted = savedMuted;
      exporting = false;
      $('exp').disabled = false;
      $('run').disabled = !loadedFile && !v.src;
      $('stop').hidden = true;
      $('expProg').hidden = true;
      syncCanvasAspect();
    };
    try {
      if (!ac) { ac = new AudioContext(); const src = ac.createMediaElementSource(v); dest = ac.createMediaStreamDestination(); src.connect(dest); src.connect(ac.destination); }
      await ac.resume();
      exporting = true;
      $('exp').disabled = true; $('run').disabled = true; $('stop').hidden = false; $('expProg').hidden = false;
      v.pause();
      v.loop = false;
      v.playbackRate = 1;
      v.muted = false;

      const h = +$('res').value, vw = v.videoWidth || 1280, vh = v.videoHeight || 720;
      const scale = h ? h / Math.min(vw, vh) : 1;
      cv.width = Math.round((vw * scale) / 2) * 2;
      cv.height = Math.round((vh * scale) / 2) * 2;

      if (v.currentTime > 0.01) await new Promise(r => { v.onseeked = () => { v.onseeked = savedOnSeeked; r(); }; v.currentTime = 0; });
      drawFrame(x, cv.width, cv.height, 0, true);

      const fps = Math.max(15, Math.min(60, +$('fps').value || 30));
      const vbps = (+$('br').value || 8) * 1e6;
      const candidates = (expBgMode === 'transparent' ? [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8,opus',
        'video/webm'
      ] : [
        'video/mp4;codecs=avc1.640028,mp4a.40.2',
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
      ]).filter(t => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t));
      if (!candidates.length) candidates.push('');

      const canManualFrame = typeof HTMLCanvasElement.prototype.captureStream === 'function';
      const stream = canManualFrame ? cv.captureStream(0) : cv.captureStream(fps);
      const vTrack = stream.getVideoTracks()[0];
      const useManualPush = Boolean(vTrack && typeof vTrack.requestFrame === 'function');
      if (!useManualPush) {
        stream.getTracks().forEach(t => t.stop());
      }
      const activeStream = useManualPush ? stream : cv.captureStream(fps);
      if (dest) dest.stream.getAudioTracks().forEach(t => activeStream.addTrack(t));

      let pickedType = '';
      for (const cand of candidates) {
        try {
          rec = new MediaRecorder(activeStream, { ...(cand ? { mimeType: cand } : {}), videoBitsPerSecond: vbps, audioBitsPerSecond: 128000 });
          pickedType = cand;
          break;
        } catch {}
      }
      if (!rec) throw new Error('MediaRecorder is not supported in this browser.');

      const parts = []; let cancelled = false;
      rec.ondataavailable = e => { if (e.data?.size) parts.push(e.data); };
      rec.onstop = () => {
        activeStream.getTracks().forEach(t => { if (t.kind === 'video') t.stop(); });
        restorePlayer();
        if (!cancelled) {
          const finalType = rec.mimeType || pickedType || 'video/webm';
          const ext = finalType.includes('mp4') ? 'mp4' : 'webm';
          const bgTag = expBgMode === 'transparent' ? '-nobg' : (expBgMode === 'chroma' ? '-chroma' : '');
          saveBlob(new Blob(parts, { type: finalType }), `${mediaName}-captioned${bgTag}.${ext}`);
          toast(`Exported ${mediaName}-captioned${bgTag}.${ext}`);
        } else toast('Export cancelled');
      };
      $('stop').onclick = () => { cancelled = true; v.pause(); if (rec && rec.state !== 'inactive') rec.stop(); };
      v.onended = () => { if (rec && rec.state !== 'inactive') rec.stop(); };

      // Dedicated fps-locked export scheduler (eliminates wasted 60/120/144Hz redraws & tab-hide freeze)
      const intervalMs = 1000 / fps;
      exportTimer = setInterval(() => {
        if (!exporting) return;
        const ct = v.currentTime || 0;
        drawFrame(x, cv.width, cv.height, ct, true);
        if (useManualPush) { try { vTrack.requestFrame(); } catch {} }
        if (v.duration) {
          const pct = Math.min(100, Math.round((ct / v.duration) * 100));
          $('expPct').textContent = `${pct}%`;
          $('expLabel').textContent = `Exporting (${cv.width}×${cv.height})`;
          $('expFill').style.width = `${pct}%`;
        }
      }, intervalMs);

      rec.start(1000);
      await v.play();
    } catch (err) {
      restorePlayer();
      toast(`Export failed: ${err.message}`, true);
    }
  };

  if ($('closeShortcuts')) $('closeShortcuts').onclick = () => $('shortcutsModal').close();
  if ($('shortcutsModal')) $('shortcutsModal').addEventListener('click', e => { if (e.target === $('shortcutsModal')) $('shortcutsModal').close(); });

  // --- Silent Background Keyboard Shortcuts ---
  addEventListener('keydown', e => {
    const tag = e.target?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault(); e.shiftKey ? redo() : undo(); return;
    }
    if (typing) return;
    if (e.key === '?' && $('shortcutsModal')) { e.preventDefault(); $('shortcutsModal').open ? $('shortcutsModal').close() : $('shortcutsModal').showModal(); return; }
    if (e.key === 'Escape') { pick(null); return; }
    if (e.key === ' ' && v.src && !exporting) { e.preventDefault(); v.paused ? v.play() : v.pause(); }
    else if (e.key === 'ArrowLeft' && v.src && !exporting) { e.preventDefault(); v.currentTime = Math.max(0, v.currentTime - 5); dirty = true; }
    else if (e.key === 'ArrowRight' && v.src && !exporting) { e.preventDefault(); v.currentTime = Math.min(v.duration || 0, v.currentTime + 5); dirty = true; }
    else if ((e.key === '[' || e.key === ']') && sel) {
      e.preventDefault(); pushUndo();
      const d = (e.key === '[' ? -0.1 : 0.1) * (e.shiftKey ? 5 : 1);
      sel.s = Math.max(0, Number((sel.s + d).toFixed(2)));
      sel.e = Math.max(sel.s + 0.05, Number((sel.e + d).toFixed(2)));
      sortWords(); pick(sel, false); scheduleSave();
    } else if (e.key === 'Delete' && sel) {
      e.preventDefault(); pushUndo(); state.words = state.words.filter(w => w !== sel); pick(null); onChange(true);
    }
  });

  // --- Smart rAF Loop ---
  let lastCapHighlight = -1;
  function tick(nowMs) {
    if (exporting || document.hidden) { requestAnimationFrame(tick); return; }
    const t = v.src ? v.currentTime : previewTime;
    const playing = !v.paused && !v.ended && Boolean(v.src);

    if (playing || dirty || Math.abs(t - lastDrawTime) > 0.001) {
      lastDrawTime = t;
      dirty = false;
      drawFrame(x, cv.width, cv.height, t, exporting);
      if (v.duration) {
        $('seek').value = (t / v.duration) * 1000;
        $('time').textContent = `${fmtClock(t)} / ${fmtClock(v.duration)}`;
        if (exporting) {
          const pct = Math.min(100, Math.round((t / v.duration) * 100));
          $('expPct').textContent = `${pct}%`;
          $('expLabel').textContent = `Exporting (${cv.width}×${cv.height})`;
          $('expFill').style.width = `${pct}%`;
        }
      }
      if (playing && nowMs - lastCapHighlight > (transcribing ? 320 : 140)) { lastCapHighlight = nowMs; renderWords(); }
    }

    if (lastActiveTab === 'motion' && !transcribing) renderAnimPreviews(nowMs);
    requestAnimationFrame(tick);
  }

  // --- HeliumAI co-edit bridge: open /captions?ai=<base64url> to pre-fill style, font, animation, colors and transcript ---
  function aiCapNum(s, keys) {
    if (!s) return null;
    for (const k of keys) {
      if (s[k] !== undefined && s[k] !== null && s[k] !== '' && !Number.isNaN(Number(s[k]))) return Number(s[k]);
    }
    return null;
  }
  function aiCapBool(v) {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (typeof v === 'string') return !['false', '0', 'off', 'no'].includes(v.trim().toLowerCase());
    return Boolean(v);
  }
  function resolveCapFont(input) {
    if (input === undefined || input === null) return null;
    const raw = String(input).trim();
    if (!raw) return null;
    const byValue = FONTS.find(f => f.value === raw);
    if (byValue) return byValue.value;
    const lower = raw.toLowerCase();
    const byLabel = FONTS.find(f => f.label.toLowerCase() === lower);
    if (byLabel) return byLabel.value;
    const byPrefix = FONTS.find(f => f.label.toLowerCase().startsWith(lower));
    if (byPrefix) return byPrefix.value;
    return raw;
  }
  function ensureCustomStyleOption() {
    if (!STYLE_KEYS.includes('Custom')) STYLE_KEYS.unshift('Custom');
    if ($('eSt') && !Array.from($('eSt').options).some(o => o.value === 'Custom')) {
      const opt = document.createElement('option');
      opt.value = 'Custom';
      opt.textContent = 'Custom';
      $('eSt').appendChild(opt);
    }
  }
  function applyAiCaptionColors(s, hasExplicitStyle) {
    const fill = s.fill ?? s.fillColor ?? s.color ?? s.textColor;
    const strokeRaw = s.stroke ?? s.strokeColor ?? s.outlineColor;
    const strokeVal = strokeRaw ?? (typeof s.outline === 'string' ? s.outline : undefined);
    const pill = s.pill ?? s.pillColor ?? s.boxColor ?? s.background;
    const sw = aiCapNum(s, ['sw', 'strokeWidth', 'outlineWidth']);
    const hasGrad = Array.isArray(s.fillGrad) || Array.isArray(s.strokeGrad);
    if (fill === undefined && strokeVal === undefined && pill === undefined && sw === null && !hasGrad && s.pillStroke === undefined) return false;
    const recipe = {};
    if (fill !== undefined) recipe.fill = String(fill);
    if (Array.isArray(s.fillGrad)) recipe.fillGrad = s.fillGrad;
    if (strokeVal !== undefined) recipe.stroke = String(strokeVal);
    if (Array.isArray(s.strokeGrad)) recipe.strokeGrad = s.strokeGrad;
    if (sw !== null) recipe.sw = Math.max(0, Math.min(16, sw));
    if (pill !== undefined) recipe.pill = pill ? String(pill) : null;
    if (s.pillStroke !== undefined) recipe.pillStroke = s.pillStroke ? String(s.pillStroke) : null;
    if (s.weight !== undefined && !Number.isNaN(Number(s.weight))) recipe.weight = Number(s.weight);
    if (s.upper !== undefined) recipe.upper = aiCapBool(s.upper);
    if (typeof s.shadow === 'string' && s.shadow) recipe.shadow = s.shadow;
    if (typeof s.shadowColor === 'string' && s.shadowColor) recipe.shadowColor = s.shadowColor;
    const base = (state.defStyle === 'Custom' && state.customStyle && typeof state.customStyle === 'object') ? { ...state.customStyle } : {};
    const merged = { ...base, ...recipe };
    state.customStyle = merged;
    S['Custom'] = makePreset('Custom', merged);
    ensureCustomStyleOption();
    if (!hasExplicitStyle) state.defStyle = 'Custom';
    const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
    if (hex(recipe.fill) && $('csFill')) $('csFill').value = recipe.fill;
    if (hex(recipe.stroke) && $('csStroke')) $('csStroke').value = recipe.stroke;
    if (hex(recipe.pill) && $('csPill')) $('csPill').value = recipe.pill;
    return true;
  }
  function aiWordsFromPayload(s) {
    const rawItems = s.words ?? s.segments ?? s.captions ?? s.transcript;
    if (rawItems === undefined || rawItems === null) return null;
    const out = [];
    const pushText = (text, start, end, extra) => {
      const toks = String(text || '').trim().split(/\s+/).filter(Boolean);
      if (!toks.length) return;
      const st = (start !== undefined && start !== null && !Number.isNaN(Number(start))) ? Number(start) : null;
      const en = (end !== undefined && end !== null && !Number.isNaN(Number(end))) ? Number(end) : null;
      const dur = (st !== null && en !== null && en > st) ? en - st : toks.length * 0.45;
      const base = st !== null ? st : (out.length ? out[out.length - 1].e + 0.05 : 0);
      const weights = toks.map(w => Math.max(2, (w.replace(/[^\p{L}\p{N}]/gu, '').length || 1)));
      const totalW = weights.reduce((a, b) => a + b, 0);
      let cursor = base;
      toks.forEach((tok, i) => {
        const ws = Number(cursor.toFixed(3));
        cursor += dur * weights[i] / totalW;
        const we = Number(Math.max(cursor, ws + 0.05).toFixed(3));
        const w = { t: tok, s: ws, e: we };
        if (extra && typeof extra === 'object') {
          if (extra.st && S[extra.st]) w.st = extra.st;
          if (extra.fn) w.fn = extra.fn;
          if (extra.inA && AN.includes(extra.inA)) w.inA = extra.inA;
          if (extra.outA && AN.includes(extra.outA)) w.outA = extra.outA;
        }
        out.push(w);
      });
    };
    if (typeof rawItems === 'string') {
      pushText(rawItems, s.start ?? 0, null, null);
    } else if (Array.isArray(rawItems)) {
      for (const item of rawItems) {
        if (typeof item === 'string') { pushText(item, null, null, null); continue; }
        if (!item || typeof item !== 'object') continue;
        pushText(item.t ?? item.text ?? item.word ?? item.caption ?? '', item.s ?? item.start ?? item.startTime, item.e ?? item.end ?? item.endTime, item);
      }
    }
    return out.length ? out : null;
  }
  function applyAiCaptionState(s) {
    if (!s || typeof s !== 'object') return;
    let explicitStyle = false;
    const styleInput = s.style ?? s.defStyle ?? s.captionStyle ?? s.presetStyle;
    if (styleInput !== undefined && styleInput !== null && styleInput !== '') {
      const k = STYLE_KEYS.find(key => key.toLowerCase() === String(styleInput).trim().toLowerCase());
      if (k) { state.defStyle = k; explicitStyle = true; }
    }
    if (s.customStyle && typeof s.customStyle === 'object') {
      state.customStyle = s.customStyle;
      S['Custom'] = makePreset('Custom', s.customStyle);
      ensureCustomStyleOption();
      if (!explicitStyle || String(styleInput || '').toLowerCase() === 'custom') {
        state.defStyle = 'Custom';
        explicitStyle = true;
      }
    }
    applyAiCaptionColors(s, explicitStyle);
    const fontInput = s.font ?? s.defFont ?? s.fontFamily ?? s.fontName;
    if (fontInput !== undefined && fontInput !== null && fontInput !== '') {
      const resolvedFont = resolveCapFont(fontInput);
      if (resolvedFont !== null) {
        state.defFont = resolvedFont;
        if (document.fonts && resolvedFont) document.fonts.load(`800 32px ${resolvedFont}`).catch(() => {});
      }
    }
    const animIn = s.animation ?? s.inAnim ?? s.inAnimation ?? s.animIn;
    if (animIn && AN.includes(String(animIn))) state.inAnim = String(animIn);
    const animOut = s.outAnimation ?? s.outAnim ?? s.animOut;
    if (animOut && AN.includes(String(animOut))) state.outAnim = String(animOut);
    const upperRaw = s.uppercase ?? s.upperCase ?? s.upper;
    if (upperRaw !== undefined && upperRaw !== null) state.caseMode = aiCapBool(upperRaw) ? 'upper' : 'auto';
    if (s.caseMode && ['auto', 'upper', 'none'].includes(String(s.caseMode))) state.caseMode = String(s.caseMode);
    const maxWords = aiCapNum(s, ['maxWords', 'maxWordsPerLine', 'wordsPerLine', 'maxWordsPerCaption', 'wordsPerCaption', 'n']);
    if (maxWords !== null) state.n = Math.max(1, Math.min(9, Math.round(maxWords)));
    let outlineMul = aiCapNum(s, ['outlineMul', 'outlineStrength']);
    if (outlineMul === null && typeof s.outline === 'number') outlineMul = Number(s.outline);
    if (outlineMul !== null) state.outlineMul = Math.max(0, Math.min(2, outlineMul));
    const capSize = aiCapNum(s, ['size', 'fontSize']);
    if (capSize !== null) state.size = Math.max(3, Math.min(15, capSize));
    const capPosX = aiCapNum(s, ['posX']);
    if (capPosX !== null) state.posX = Math.max(0, Math.min(100, capPosX));
    const capPosY = aiCapNum(s, ['posY']);
    if (capPosY !== null) state.posY = Math.max(0, Math.min(100, capPosY));
    const capGap = aiCapNum(s, ['gap', 'breakOnPause']);
    if (capGap !== null) state.gap = Math.max(0.2, Math.min(2.5, capGap));
    const capTrack = aiCapNum(s, ['track', 'letterSpacing']);
    if (capTrack !== null) state.track = Math.max(-2, Math.min(8, capTrack));
    const capDur = aiCapNum(s, ['animDur', 'duration', 'animationDuration']);
    if (capDur !== null) state.animDur = Math.max(120, Math.min(700, Math.round(capDur)));
    if (s.revealMode && ['word', 'line'].includes(String(s.revealMode))) state.revealMode = String(s.revealMode);
    if (s.karaoke && ['none', 'scale', 'lift', 'glow'].includes(String(s.karaoke))) state.karaoke = String(s.karaoke);
    const brk = s.brkPunct ?? s.breakOnPunctuation;
    if (brk !== undefined && brk !== null) state.brkPunct = aiCapBool(brk);
    const newWords = aiWordsFromPayload(s);
    if (newWords && newWords.length) {
      if (state.words.length) pushUndo();
      state.words = newWords;
      sortWords();
      isDemo = false;
      sel = null;
      previewTime = state.words[0].s;
      if ($('edit')) $('edit').hidden = true;
    }
    syncControlsFromState();
    buildStyleGrid();
    buildAnimGrid();
    renderWords();
    dirty = true;
    scheduleSave();
  }
  if (window.HeliumAI) {
    window.HeliumAI.init('captions', {
      apply: applyAiCaptionState,
      capture: () => {
        const out = {
          style: state.defStyle,
          defStyle: state.defStyle,
          font: state.defFont || '',
          fontLabel: (FONTS.find(f => f.value === state.defFont) || {}).label || '',
          animation: state.inAnim,
          inAnim: state.inAnim,
          outAnim: state.outAnim,
          uppercase: state.caseMode === 'upper',
          caseMode: state.caseMode,
          maxWords: state.n,
          wordsPerLine: state.n,
          outlineMul: state.outlineMul,
          outline: state.outlineMul,
          size: state.size,
          posX: state.posX,
          posY: state.posY,
          gap: state.gap,
          track: state.track,
          animDur: state.animDur,
          revealMode: state.revealMode,
          karaoke: state.karaoke,
          brkPunct: state.brkPunct,
          words: state.words.map(w => {
            const o = { t: w.t, s: w.s, e: w.e };
            if (w.st) o.st = w.st;
            if (w.fn) o.fn = w.fn;
            if (w.inA) o.inA = w.inA;
            if (w.outA) o.outA = w.outA;
            return o;
          })
        };
        if (state.defStyle === 'Custom' && state.customStyle) out.customStyle = state.customStyle;
        return out;
      },
      describe: (s) => {
        const parts = [];
        const stName = s.style ?? s.defStyle;
        if (stName) parts.push(`style ${stName}`);
        const fnName = s.font ?? s.defFont ?? s.fontFamily;
        if (fnName) parts.push(`font ${String(fnName).replace(/['"]/g, '')}`);
        const anName = s.animation ?? s.inAnim;
        if (anName) parts.push(`${anName} animation`);
        const upRaw = s.uppercase ?? s.upperCase ?? s.upper;
        if (upRaw !== undefined && upRaw !== null) parts.push(aiCapBool(upRaw) ? 'UPPERCASE' : 'auto case');
        const mw = s.maxWords ?? s.maxWordsPerLine ?? s.wordsPerLine ?? s.n;
        if (mw) parts.push(`${mw} words per line`);
        const wc = Array.isArray(s.words) ? s.words.length : (Array.isArray(s.segments) ? s.segments.length : 0);
        if (wc) parts.push(`${wc} transcript items`);
        return parts.length ? `Captions: ${parts.join(', ')}` : 'Loaded editable caption preset';
      }
    });
  }

  // --- Init ---
  loadSaved();
  syncControlsFromState();
  buildStyleGrid();
  buildAnimGrid();
  renderWords();

  if (document.fonts && document.fonts.ready) {
    ['400 28px "Inclusive Sans"', '700 28px "Inclusive Sans"', '800 28px "Inter"', '900 28px "Inter"']
      .forEach(f => document.fonts.load(f).catch(() => {}));
    document.fonts.ready.then(() => {
      for (const [k, cvs] of styleCanvases) renderStyleSwatch(cvs, k);
      dirty = true;
    });
  }

  // Warn before leaving/reloading if there is an active video or unsaved captions
  window.addEventListener('beforeunload', (e) => {
    const hasWork = Boolean(loadedFile) || (!isDemo && state.words.length > 0);
    if (!hasWork) return;
    e.preventDefault();
    e.returnValue = '';
  });

  requestAnimationFrame(tick);

  // --- Real Paper Shaders WebGL2 Heatmap (https://shaders.paper.design/heatmap) ---
  const initPaperShaders = async () => {
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/@paper-design/shaders@0.0.84/+esm');
      const { ShaderMount, heatmapFragmentShader, toProcessedHeatmap, getShaderColorFromString, ShaderFitOptions } = mod;
      if (!ShaderMount || !heatmapFragmentShader || !toProcessedHeatmap) return;

      // Full-bleed rounded-rect silhouette so the heatmap fills the entire button edge-to-edge
      const buttonSvg = 'data:image/svg+xml,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80"><rect x="0" y="0" width="240" height="80" rx="20" fill="#000000"/></svg>'
      );
      const processedBlob = (await toProcessedHeatmap(buttonSvg)).blob;

      // ShaderMount REQUIRES an HTMLImageElement for u_image so it uploads the WebGL2 texture & sets u_imageAspectRatio
      const processedImg = new Image();
      processedImg.crossOrigin = 'anonymous';
      processedImg.src = URL.createObjectURL(processedBlob);
      await new Promise((resolve, reject) => {
        processedImg.onload = resolve;
        processedImg.onerror = reject;
      });

      const colorVecs = ['#112069', '#1f3ca3', '#3265e7', '#6b93ff', '#7ac6ff', '#ffffff', '#3358eb']
        .map(getShaderColorFromString);

      const makeUniforms = () => ({
        u_image: processedImg,
        u_colorBack: getShaderColorFromString('#000000'),
        u_colors: colorVecs,
        u_colorsCount: colorVecs.length,
        u_angle: 0,
        u_noise: 0,
        u_innerGlow: 0.5,
        u_outerGlow: 0.5,
        u_contour: 0.5,
        u_fit: ShaderFitOptions.cover,
        u_scale: 1.55,
        u_rotation: 0,
        u_offsetX: 0,
        u_offsetY: 0,
        u_originX: 0.5,
        u_originY: 0.5,
        u_worldWidth: 0,
        u_worldHeight: 0
      });

      const mountButtonShader = (el, initialSpeed) => {
        if (!el) return null;
        const holder = document.createElement('span');
        holder.className = 'hm-canvas';
        holder.setAttribute('aria-hidden', 'true');
        el.prepend(holder);
        const mount = new ShaderMount(holder, heatmapFragmentShader, makeUniforms(), { alpha: true }, initialSpeed);
        el.classList.add('hm-webgl');
        return mount;
      };

      const expBtn = $('goExport');
      const upBtn = $('dropUploadBtn');
      const expMount = mountButtonShader(expBtn, 0);
      const upMount = mountButtonShader(upBtn, 0);

      if (expBtn && expMount) {
        expBtn.addEventListener('pointerenter', () => expMount.setSpeed(1));
        expBtn.addEventListener('pointerleave', () => expMount.setSpeed(0));
      }
      if (upBtn && upMount) {
        const triggerPulse = () => {
          if (document.hidden || transcribing) return;
          upBtn.classList.add('hm-active');
          upMount.setSpeed(1);
          setTimeout(() => {
            upMount.setSpeed(0);
            upBtn.classList.remove('hm-active');
          }, 1500);
        };
        triggerPulse();
        setInterval(triggerPulse, 5000);
      }
    } catch (err) {
      console.warn('Paper Heatmap WebGL fallback:', err);
    }
  };
  const scheduleShaders = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => initPaperShaders(), { timeout: 3000 });
    else setTimeout(initPaperShaders, 2200);
  };
  if (document.readyState === 'complete') setTimeout(scheduleShaders, 1500);
  else window.addEventListener('load', () => setTimeout(scheduleShaders, 1500), { once: true });
})();
