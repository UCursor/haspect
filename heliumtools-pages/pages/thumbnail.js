(() => {
  'use strict';

  const { mountShell, toast, saveBlob, fmtTime, fmtBytes } = window.HeliumShell;
  mountShell({
    activeId: 'thumbnail',
    title: 'Image Editor',
    subtitle: 'Multi-layer editor & transparent PNG'
  });

  const $ = id => document.getElementById(id);
  const canvas = $('ieCanvas');
  const ctx = canvas.getContext('2d');
  const stage = $('ieStage');

  const RATIOS = {
    '16:9': { w: 1280, h: 720 },
    '9:16': { w: 1080, h: 1920 },
    '1:1': { w: 1080, h: 1080 },
    '4:5': { w: 1080, h: 1350 }
  };

  const GRADS = {
    obsidian: ['#18181b', '#000000'],
    cobalt: ['#1e3a8a', '#020617'],
    ember: ['#7c2d12', '#09090b'],
    emerald: ['#064e3b', '#020617'],
    violet: ['#4c1d95', '#09090b'],
    crimson: ['#7f1d1d', '#000000'],
    paper: ['#ffffff', '#e5e5e5']
  };

  let nextId = 1;
  const state = {
    w: 1280,
    h: 720,
    ratio: '16:9',
    transparent: false,
    bgC1: '#18181b',
    bgC2: '#000000',
    bright: 100,
    contrast: 100,
    sat: 100,
    blur: 0,
    vignette: 0,
    safeZone: false,
    expMime: 'image/png',
    expExt: 'png',
    expQual: 0.94,
    expScale: 1,
    layers: [
      {
        id: nextId++,
        type: 'badge',
        name: 'Badge',
        visible: true,
        x: 0.5,
        y: 0.28,
        text: 'MULTI-LAYER EDITOR',
        font: "'Inter', sans-serif",
        size: 28,
        stroke: 0,
        fill: '#000000',
        strokeCol: '#f59e0b',
        rot: 0,
        opacity: 1,
        align: 'center',
        shadow: false,
        box: true
      },
      {
        id: nextId++,
        type: 'text',
        name: 'Headline',
        visible: true,
        x: 0.5,
        y: 0.58,
        text: 'DROP IMAGES\nTO EDIT',
        font: "'Anton', sans-serif",
        size: 118,
        stroke: 10,
        fill: '#ffffff',
        strokeCol: '#000000',
        rot: 0,
        opacity: 1,
        align: 'center',
        shadow: true,
        box: false
      }
    ],
    selectedId: null
  };

  const TEXTUAL = new Set(['text', 'badge', 'pill']);
  const SHAPES = new Set(['arrow', 'pill', 'glow', 'frame']);
  const VECTOR_TYPES = new Set(['text', 'badge', 'pill', 'arrow', 'glow', 'frame']);
  const KNOWN_FONTS = new Set([
    "'Anton', sans-serif",
    "'Bricolage Grotesque', sans-serif",
    "'Bebas Neue', sans-serif",
    "'Inter', sans-serif",
    "'Oswald', sans-serif",
    "'Space Grotesk', sans-serif",
    "'Cairo', sans-serif"
  ]);

  function clampNum(n, min, max, fallback) {
    const v = Number(n);
    if (!Number.isFinite(v)) return fallback;
    return Math.max(min, Math.min(max, v));
  }

  function normHex(v, fallback) {
    if (typeof v !== 'string') return fallback;
    let s = v.trim();
    if (!s.startsWith('#')) s = '#' + s;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    if (!/^#[0-9a-fA-F]{6}$/.test(s)) return fallback;
    return s.toLowerCase();
  }

  function hexToRgba(hex, alpha) {
    const clean = normHex(hex, '#ffffff').slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function safeFont(v) {
    if (typeof v !== 'string') return "'Inter', sans-serif";
    const s = v.trim().slice(0, 80);
    if (KNOWN_FONTS.has(s)) return s;
    if (/^['"]Custom_[A-Za-z0-9_-]+['"],\s*sans-serif$/.test(s)) return s;
    return "'Inter', sans-serif";
  }

  function ensureFilters(l) {
    if (!l.filters) l.filters = { bright: 100, contrast: 100, sat: 100, blur: 0 };
    return l.filters;
  }

  function imageFilterCss(l, s) {
    const f = l.filters || { bright: 100, contrast: 100, sat: 100, blur: 0 };
    const bright = clampNum((state.bright * (f.bright ?? 100)) / 100, 0, 400, 100);
    const contrast = clampNum((state.contrast * (f.contrast ?? 100)) / 100, 0, 400, 100);
    const sat = clampNum((state.sat * (f.sat ?? 100)) / 100, 0, 400, 100);
    const blur = Math.max(0, (state.blur || 0) + (Number(f.blur) || 0)) * (s || 1);
    if (bright === 100 && contrast === 100 && sat === 100 && blur < 0.05) return 'none';
    return `brightness(${bright}%) contrast(${contrast}%) saturate(${sat}%) blur(${blur}px)`;
  }

  function sizeLimit(type) {
    if (type === 'frame' || type === 'glow' || type === 'arrow') return 900;
    return 280;
  }

  function nextSpawnPos(baseX, baseY) {
    const n = (typeof state !== 'undefined' && Array.isArray(state.layers)) ? state.layers.length : 0;
    const step = (n % 5) * 0.045 - 0.045;
    return {
      x: Math.min(0.84, Math.max(0.16, baseX + step * 0.85)),
      y: Math.min(0.84, Math.max(0.16, baseY + step))
    };
  }

  function vecLayer(partial) {
    const hasCustomXY = partial && (partial.x !== undefined || partial.y !== undefined);
    const sp = hasCustomXY ? { x: 0.5, y: 0.5 } : nextSpawnPos(0.5, 0.5);
    const layer = Object.assign({
      type: 'text',
      name: 'Layer',
      visible: true,
      x: sp.x,
      y: sp.y,
      text: '',
      font: "'Inter', sans-serif",
      size: 64,
      stroke: 0,
      fill: '#ffffff',
      strokeCol: '#000000',
      rot: 0,
      opacity: 1,
      align: 'center',
      shadow: false,
      box: false,
      rtl: false,
      frameH: 220,
      radius: 18
    }, partial || {});
    layer.id = nextId++;
    return layer;
  }

  function layerIcon(type) {
    if (type === 'image') return 'image';
    if (type === 'badge') return 'sell';
    if (type === 'pill') return 'label';
    if (type === 'arrow') return 'arrow_right_alt';
    if (type === 'glow') return 'blur_on';
    if (type === 'frame') return 'crop_free';
    return 'title';
  }

  const TEMPLATES = {
    'yt-bold': {
      label: 'YouTube Bold',
      ratio: '16:9',
      transparent: false,
      bgC1: '#7f1d1d',
      bgC2: '#000000',
      vignette: 28,
      layers: [
        { type: 'badge', name: 'Badge', x: 0.5, y: 0.3, text: 'MUST WATCH', font: "'Inter', sans-serif", size: 26, stroke: 0, fill: '#000000', strokeCol: '#f59e0b', align: 'center', shadow: false, box: true },
        { type: 'text', name: 'Headline', x: 0.5, y: 0.56, text: 'THIS CHANGES\nEVERYTHING', font: "'Anton', sans-serif", size: 112, stroke: 12, fill: '#ffffff', strokeCol: '#000000', align: 'center', shadow: true, box: false }
      ]
    },
    podcast: {
      label: 'Podcast Cover',
      ratio: '1:1',
      transparent: false,
      bgC1: '#4c1d95',
      bgC2: '#09090b',
      vignette: 18,
      layers: [
        { type: 'glow', name: 'Glow', x: 0.5, y: 0.4, size: 460, fill: '#c4b5fd', strokeCol: '#ffffff', shadow: false },
        { type: 'text', name: 'Show', x: 0.5, y: 0.7, text: 'NIGHT\nSIGNAL', font: "'Anton', sans-serif", size: 96, stroke: 0, fill: '#ffffff', strokeCol: '#000000', align: 'center', shadow: true, box: false },
        { type: 'badge', name: 'Episode', x: 0.5, y: 0.86, text: 'EPISODE 12', font: "'Inter', sans-serif", size: 26, stroke: 0, fill: '#1e1b4b', strokeCol: '#e9d5ff', align: 'center', shadow: false, box: true }
      ]
    },
    quote: {
      label: 'Minimal Quote',
      ratio: '16:9',
      transparent: false,
      bgC1: '#ffffff',
      bgC2: '#e5e5e5',
      vignette: 0,
      layers: [
        { type: 'text', name: 'Quote', x: 0.5, y: 0.46, text: 'Make it simple.\nMake it sharp.', font: "'Space Grotesk', sans-serif", size: 68, stroke: 0, fill: '#111111', strokeCol: '#111111', align: 'center', shadow: false, box: false },
        { type: 'text', name: 'Credit', x: 0.5, y: 0.72, text: 'A STUDIO NOTE', font: "'Inter', sans-serif", size: 26, stroke: 0, fill: '#525252', strokeCol: '#525252', align: 'center', shadow: false, box: false }
      ]
    },
    launch: {
      label: 'Product Launch',
      ratio: '16:9',
      transparent: false,
      bgC1: '#1e3a8a',
      bgC2: '#020617',
      vignette: 16,
      layers: [
        { type: 'glow', name: 'Glow', x: 0.5, y: 0.5, size: 540, fill: '#38bdf8', strokeCol: '#ffffff', shadow: false },
        { type: 'pill', name: 'Pill', x: 0.5, y: 0.3, text: 'NOW LIVE', font: "'Inter', sans-serif", size: 26, fill: '#041018', strokeCol: '#38bdf8', align: 'center', box: true, shadow: false },
        { type: 'text', name: 'Product', x: 0.5, y: 0.56, text: 'PRODUCT\nLAUNCH', font: "'Anton', sans-serif", size: 118, stroke: 0, fill: '#ffffff', strokeCol: '#000000', align: 'center', shadow: true, box: false }
      ]
    },
    split: {
      label: 'Split Compare',
      ratio: '16:9',
      transparent: false,
      bgC1: '#18181b',
      bgC2: '#000000',
      vignette: 10,
      layers: [
        { type: 'frame', name: 'Left Frame', x: 0.27, y: 0.5, size: 480, frameH: 460, stroke: 8, strokeCol: '#ffffff', fill: '#ffffff', radius: 22 },
        { type: 'frame', name: 'Right Frame', x: 0.73, y: 0.5, size: 480, frameH: 460, stroke: 8, strokeCol: '#ffffff', fill: '#ffffff', radius: 22 },
        { type: 'text', name: 'Before', x: 0.27, y: 0.48, text: 'BEFORE', font: "'Anton', sans-serif", size: 72, stroke: 0, fill: '#ffffff', strokeCol: '#000000', align: 'center', shadow: true },
        { type: 'text', name: 'After', x: 0.73, y: 0.48, text: 'AFTER', font: "'Anton', sans-serif", size: 72, stroke: 0, fill: '#ffffff', strokeCol: '#000000', align: 'center', shadow: true },
        { type: 'arrow', name: 'Arrow', x: 0.5, y: 0.5, size: 120, fill: '#f59e0b', stroke: 0, strokeCol: '#000000', rot: 0 }
      ]
    },
    live: {
      label: 'Live Stream Overlay',
      ratio: '16:9',
      transparent: true,
      bgC1: '#000000',
      bgC2: '#000000',
      vignette: 0,
      layers: [
        { type: 'frame', name: 'Safe Frame', x: 0.5, y: 0.42, size: 1000, frameH: 520, stroke: 6, strokeCol: '#ffffff', fill: '#ffffff', radius: 16 },
        { type: 'pill', name: 'Live', x: 0.16, y: 0.14, text: 'LIVE', font: "'Inter', sans-serif", size: 26, fill: '#ffffff', strokeCol: '#ef4444', align: 'center', box: true },
        { type: 'text', name: 'Name', x: 0.5, y: 0.84, text: 'YOUR NAME', font: "'Inter', sans-serif", size: 42, stroke: 0, fill: '#ffffff', strokeCol: '#000000', align: 'center', shadow: true }
      ]
    },
    arabic: {
      label: 'Arabic RTL Card',
      ratio: '16:9',
      transparent: false,
      bgC1: '#064e3b',
      bgC2: '#020617',
      vignette: 12,
      layers: [
        { type: 'badge', name: 'Badge', x: 0.74, y: 0.28, text: 'حلقة جديدة', font: "'Cairo', sans-serif", size: 30, fill: '#042f2e', strokeCol: '#34d399', align: 'right', rtl: true, box: true },
        { type: 'text', name: 'Headline', x: 0.68, y: 0.56, text: 'أدوات خفيفة\nلنتيجة أوضح', font: "'Cairo', sans-serif", size: 92, stroke: 0, fill: '#ffffff', strokeCol: '#000000', align: 'right', rtl: true, shadow: true }
      ]
    },
    badges: {
      label: 'Transparent Badge Pack',
      ratio: '16:9',
      transparent: true,
      bgC1: '#000000',
      bgC2: '#000000',
      vignette: 0,
      layers: [
        { type: 'pill', name: 'New', x: 0.22, y: 0.42, text: 'NEW', font: "'Inter', sans-serif", size: 28, fill: '#000000', strokeCol: '#f59e0b', align: 'center', box: true },
        { type: 'pill', name: '4K', x: 0.4, y: 0.42, text: '4K', font: "'Inter', sans-serif", size: 28, fill: '#000000', strokeCol: '#ffffff', align: 'center', box: true },
        { type: 'pill', name: 'Free', x: 0.58, y: 0.42, text: 'FREE', font: "'Inter', sans-serif", size: 28, fill: '#052e16', strokeCol: '#22c55e', align: 'center', box: true },
        { type: 'arrow', name: 'Arrow', x: 0.78, y: 0.42, size: 150, fill: '#ffffff', stroke: 0, strokeCol: '#000000' }
      ]
    }
  };

  let bgVideo = null;
  let bgVideoUrl = '';
  let layerBoxes = new Map(); // id -> { cx, cy, w, h, rot, corners: [{x,y}...] }
  let dragMode = null; // null | 'move' | 'resize'
  let dragLayerId = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let resizeStartDist = 1;
  let resizeStartScale = 1;
  let resizeStartSize = 100;
  let resizeStartFrameH = 220;
  let snapX = null;
  let snapY = null;
  const SNAP_PTS = [0.5, 0.25, 0.75, 0.06, 0.94];
  const SNAP_EPS = 0.014;

  function selectedLayer() {
    return state.layers.find(l => l.id === state.selectedId) || null;
  }

  function updateDimsUI() {
    $('ieDimReadout').textContent = `${state.w} x ${state.h} px`;
    $('expDims').textContent = `${state.w * state.expScale} x ${state.h * state.expScale} px`;
    canvas.width = state.w;
    canvas.height = state.h;
    draw();
  }

  function roundRect(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function renderTo(c, w, h, showSelection) {
    const s = w / state.w;
    c.save();
    c.clearRect(0, 0, w, h);

    // 1. Background
    if (!state.transparent) {
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, state.bgC1);
      g.addColorStop(1, state.bgC2);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }

    // Optional video frame background
    if (bgVideo && bgVideo.readyState >= 2) {
      const vw = bgVideo.videoWidth || 1;
      const vh = bgVideo.videoHeight || 1;
      const sc = Math.max(w / vw, h / vh);
      const dw = vw * sc;
      const dh = vh * sc;
      c.drawImage(bgVideo, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }

    const newBoxes = new Map();

    // 2. Render Layers (bottom to top)
    for (const l of state.layers) {
      if (!l.visible) continue;
      const cx = l.x * w;
      const cy = l.y * h;
      const rotRad = (l.rot || 0) * Math.PI / 180;

      c.save();
      c.globalAlpha = l.opacity ?? 1;
      c.translate(cx, cy);
      c.rotate(rotRad);

      if (l.type === 'image' && l.img) {
        const iw = l.baseW * (l.scale || 1) * s;
        const ih = l.baseH * (l.scale || 1) * s;
        if (l.shadow) {
          c.shadowColor = 'rgba(0,0,0,0.6)';
          c.shadowBlur = 28 * s;
          c.shadowOffsetY = 10 * s;
        }
        c.filter = imageFilterCss(l, s);
        c.save();
        c.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1);
        const rad = (l.radius || 0) * s;
        if (rad > 0) {
          roundRect(c, -iw / 2, -ih / 2, iw, ih, rad);
          c.clip();
        }
        c.drawImage(l.img, -iw / 2, -ih / 2, iw, ih);
        c.restore();
        c.filter = 'none';

        if (showSelection) {
          newBoxes.set(l.id, { cx: l.x * state.w, cy: l.y * state.h, w: iw / s, h: ih / s, rot: rotRad });
        }
      } else if (l.type === 'text' || l.type === 'badge' || l.type === 'pill') {
        const asBadge = l.type === 'badge' || l.type === 'pill';
        const showBox = asBadge || l.box;
        const fs = (l.size || 64) * s;
        const lines = String(l.text || '').split('\n');
        const fontWeight = asBadge ? '700' : '900';
        if (l.rtl) c.direction = 'rtl';
        c.font = `${fontWeight} ${fs}px ${l.font || "'Inter', sans-serif"}`;
        c.textAlign = l.align || 'center';
        c.textBaseline = 'middle';
        const lh = fs * (asBadge ? 1.15 : 1.02);
        const maxW = Math.max(40 * s, ...lines.map(ln => c.measureText(ln).width));
        const totalH = lines.length * lh;
        const padX = asBadge ? 22 * s : (showBox ? 20 * s : 8 * s);
        const padY = asBadge ? 10 * s : (showBox ? 10 * s : 4 * s);
        const bw = maxW + padX * 2;
        const bh = totalH + padY * 2;

        if (showBox) {
          if (l.shadow) {
            c.shadowColor = 'rgba(0,0,0,0.55)';
            c.shadowBlur = 18 * s;
          }
          c.fillStyle = l.strokeCol || '#f59e0b';
          roundRect(c, -bw / 2, -bh / 2, bw, bh, asBadge ? bh / 2 : 14 * s);
          c.fill();
          c.shadowBlur = 0;
        }

        const startY = -((lines.length - 1) * lh) / 2;
        const textX = l.align === 'left' ? -maxW / 2 : (l.align === 'right' ? maxW / 2 : 0);

        if (l.shadow && !showBox) {
          c.shadowColor = 'rgba(0,0,0,0.75)';
          c.shadowBlur = 22 * s;
          c.shadowOffsetY = 5 * s;
        }
        lines.forEach((ln, idx) => {
          const ly = startY + idx * lh;
          if (!showBox && l.type === 'text' && l.stroke > 0) {
            c.lineWidth = l.stroke * s;
            c.strokeStyle = l.strokeCol || '#000000';
            c.lineJoin = 'round';
            c.miterLimit = 2;
            c.strokeText(ln, textX, ly);
          }
          c.fillStyle = l.fill || '#ffffff';
          c.fillText(ln, textX, ly);
        });

        if (showSelection) {
          newBoxes.set(l.id, { cx: l.x * state.w, cy: l.y * state.h, w: bw / s, h: bh / s, rot: rotRad });
        }
      } else if (l.type === 'arrow') {
        const len = Math.max(36, (l.size || 180)) * s;
        const th = Math.max(10 * s, len * 0.2);
        const head = len * 0.36;
        if (l.shadow) {
          c.shadowColor = 'rgba(0,0,0,0.45)';
          c.shadowBlur = 16 * s;
          c.shadowOffsetY = 6 * s;
        }
        c.fillStyle = l.fill || '#ffffff';
        c.beginPath();
        c.moveTo(-len / 2, -th * 0.38);
        c.lineTo(len / 2 - head, -th * 0.38);
        c.lineTo(len / 2 - head, -th);
        c.lineTo(len / 2, 0);
        c.lineTo(len / 2 - head, th);
        c.lineTo(len / 2 - head, th * 0.38);
        c.lineTo(-len / 2, th * 0.38);
        c.closePath();
        c.fill();
        if ((l.stroke || 0) > 0) {
          c.shadowBlur = 0;
          c.strokeStyle = l.strokeCol || '#000000';
          c.lineWidth = l.stroke * s;
          c.lineJoin = 'round';
          c.stroke();
        }
        if (showSelection) {
          newBoxes.set(l.id, { cx: l.x * state.w, cy: l.y * state.h, w: len / s, h: (th * 2) / s, rot: rotRad });
        }
      } else if (l.type === 'glow') {
        const radius = Math.max(24, (l.size || 180) * 0.5) * s;
        const g = c.createRadialGradient(0, 0, radius * 0.08, 0, 0, radius);
        g.addColorStop(0, hexToRgba(l.fill || '#ffffff', 0.95));
        g.addColorStop(0.42, hexToRgba(l.fill || '#ffffff', 0.45));
        g.addColorStop(1, hexToRgba(l.fill || '#ffffff', 0));
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, radius, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = l.strokeCol || '#ffffff';
        c.globalAlpha *= 0.92;
        c.beginPath();
        c.arc(0, 0, Math.max(4 * s, radius * 0.16), 0, Math.PI * 2);
        c.fill();
        if (showSelection) {
          newBoxes.set(l.id, { cx: l.x * state.w, cy: l.y * state.h, w: (radius * 2) / s, h: (radius * 2) / s, rot: rotRad });
        }
      } else if (l.type === 'frame') {
        const fw = Math.max(48, l.size || 320) * s;
        const fh = Math.max(36, l.frameH || 200) * s;
        const lw = Math.max(2, (l.stroke || 8) * s);
        if (l.shadow) {
          c.shadowColor = 'rgba(0,0,0,0.45)';
          c.shadowBlur = 18 * s;
        }
        c.strokeStyle = l.strokeCol || l.fill || '#ffffff';
        c.lineWidth = lw;
        roundRect(c, -fw / 2, -fh / 2, fw, fh, Math.min((l.radius || 18) * s, fw / 2, fh / 2));
        c.stroke();
        if (showSelection) {
          newBoxes.set(l.id, { cx: l.x * state.w, cy: l.y * state.h, w: fw / s, h: fh / s, rot: rotRad });
        }
      }
      c.restore();
    }

    // 3. Vignette overlay
    if (state.vignette > 0 && !state.transparent) {
      const vg = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${(state.vignette / 100 * 0.85).toFixed(2)})`);
      c.fillStyle = vg;
      c.fillRect(0, 0, w, h);
    }

    // 4. Editor overlays (never included in exported PNG/JPG/WebP)
    if (showSelection) {
      layerBoxes = newBoxes;
      if (state.safeZone) {
        c.save();
        c.strokeStyle = 'rgba(245, 158, 11, 0.7)';
        c.setLineDash([8, 6]);
        c.lineWidth = 2;
        if (state.ratio === '9:16') {
          c.strokeRect(w * 0.06, h * 0.14, w * 0.8, h * 0.62);
        } else {
          c.strokeRect(w * 0.05, h * 0.08, w * 0.9, h * 0.84);
        }
        c.restore();
      }
      // Magnetic snap lines
      if (snapX !== null) {
        c.save();
        c.strokeStyle = 'rgba(255,255,255,0.65)';
        c.lineWidth = 1.5;
        c.setLineDash([5, 5]);
        c.beginPath();
        c.moveTo(snapX * w, 0);
        c.lineTo(snapX * w, h);
        c.stroke();
        c.restore();
      }
      if (snapY !== null) {
        c.save();
        c.strokeStyle = 'rgba(255,255,255,0.65)';
        c.lineWidth = 1.5;
        c.setLineDash([5, 5]);
        c.beginPath();
        c.moveTo(0, snapY * h);
        c.lineTo(w, snapY * h);
        c.stroke();
        c.restore();
      }

      // Selection box + 4 corner rescale handles
      const selBox = newBoxes.get(state.selectedId);
      if (selBox) {
        c.save();
        c.translate(selBox.cx, selBox.cy);
        c.rotate(selBox.rot);
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.strokeRect(-selBox.w / 2, -selBox.h / 2, selBox.w, selBox.h);
        const hr = 7;
        const pts = [
          [-selBox.w / 2, -selBox.h / 2],
          [selBox.w / 2, -selBox.h / 2],
          [selBox.w / 2, selBox.h / 2],
          [-selBox.w / 2, selBox.h / 2]
        ];
        for (const [hx, hy] of pts) {
          c.fillStyle = '#000000';
          c.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2;
          c.strokeRect(hx - hr, hy - hr, hr * 2, hr * 2);
        }
        c.restore();
      }
    }
    c.restore();
  }

  function draw() {
    renderTo(ctx, state.w, state.h, true);
  }

  // ---- Hit testing (corner resize handles + rotated layer bodies) ----
  function canvasPt(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * state.w,
      y: ((e.clientY - r.top) / r.height) * state.h
    };
  }

  function toLocal(px, py, box) {
    const dx = px - box.cx;
    const dy = py - box.cy;
    const cos = Math.cos(-box.rot);
    const sin = Math.sin(-box.rot);
    return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
  }

  function hitResizeHandle(px, py) {
    const box = layerBoxes.get(state.selectedId);
    if (!box) return false;
    const loc = toLocal(px, py, box);
    const tol = 22;
    const corners = [
      [-box.w / 2, -box.h / 2],
      [box.w / 2, -box.h / 2],
      [box.w / 2, box.h / 2],
      [-box.w / 2, box.h / 2]
    ];
    return corners.some(([cx, cy]) => Math.hypot(loc.x - cx, loc.y - cy) <= tol);
  }

  function hitLayer(px, py) {
    for (let i = state.layers.length - 1; i >= 0; i--) {
      const l = state.layers[i];
      if (!l.visible) continue;
      const box = layerBoxes.get(l.id);
      if (!box) continue;
      const loc = toLocal(px, py, box);
      if (Math.abs(loc.x) <= box.w / 2 + 6 && Math.abs(loc.y) <= box.h / 2 + 6) {
        return l;
      }
    }
    return null;
  }

  // Canvas pointer events - NEVER opens file picker!
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    const p = canvasPt(e);

    if (state.selectedId && hitResizeHandle(p.x, p.y)) {
      const l = selectedLayer();
      if (l) {
        dragMode = 'resize';
        dragLayerId = l.id;
        resizeStartDist = Math.max(12, Math.hypot(p.x - l.x * state.w, p.y - l.y * state.h));
        resizeStartScale = l.scale || 1;
        resizeStartSize = l.size || 64;
        resizeStartFrameH = l.frameH || 220;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = 'nwse-resize';
        return;
      }
    }

    const hit = hitLayer(p.x, p.y);
    if (hit) {
      state.selectedId = hit.id;
      dragMode = 'move';
      dragLayerId = hit.id;
      dragOffsetX = p.x - hit.x * state.w;
      dragOffsetY = p.y - hit.y * state.h;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      syncLayerList();
      syncInspector();
      draw();
    } else {
      state.selectedId = null;
      syncLayerList();
      syncInspector();
      draw();
    }
  });

  canvas.addEventListener('pointermove', e => {
    const p = canvasPt(e);
    if (!dragMode) {
      if (state.selectedId && hitResizeHandle(p.x, p.y)) {
        canvas.style.cursor = 'nwse-resize';
      } else {
        canvas.style.cursor = hitLayer(p.x, p.y) ? 'grab' : 'default';
      }
      return;
    }

    const l = state.layers.find(x => x.id === dragLayerId);
    if (!l) return;

    if (dragMode === 'resize') {
      const dist = Math.max(12, Math.hypot(p.x - l.x * state.w, p.y - l.y * state.h));
      const ratio = dist / resizeStartDist;
      if (l.type === 'image') {
        l.scale = Math.max(0.1, Math.min(4, resizeStartScale * ratio));
        $('ipScale').value = String(Math.round(l.scale * 100));
        $('ipScaleVal').textContent = `${Math.round(l.scale * 100)}%`;
      } else {
        const limit = sizeLimit(l.type);
        l.size = Math.max(16, Math.min(limit, Math.round(resizeStartSize * ratio)));
        $('tpSize').max = String(limit);
        $('tpSize').value = String(l.size);
        $('tpSizeVal').textContent = `${l.size}px`;
        if (l.type === 'frame') {
          l.frameH = Math.max(40, Math.min(900, resizeStartFrameH * ratio));
          $('tpFrameH').value = String(Math.round(l.frameH));
          $('tpFrameHVal').textContent = `${Math.round(l.frameH)} px`;
        }
      }
      draw();
      return;
    }

    // Move with magnetic snap guides
    let nx = Math.max(0.02, Math.min(0.98, (p.x - dragOffsetX) / state.w));
    let ny = Math.max(0.02, Math.min(0.98, (p.y - dragOffsetY) / state.h));
    snapX = null;
    snapY = null;
    if (!e.ctrlKey && !e.metaKey) {
      for (const t of SNAP_PTS) {
        if (Math.abs(nx - t) < SNAP_EPS) { nx = t; snapX = t; }
        if (Math.abs(ny - t) < SNAP_EPS) { ny = t; snapY = t; }
      }
    }
    l.x = nx;
    l.y = ny;
    draw();
  });

  function endDrag() {
    if (!dragMode) return;
    dragMode = null;
    dragLayerId = null;
    snapX = null;
    snapY = null;
    canvas.style.cursor = 'default';
    draw();
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ---- OS File Drag-and-Drop ONLY (clicking stage NEVER triggers upload!) ----
  stage.addEventListener('dragover', e => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
      e.preventDefault();
      stage.classList.add('drag-over');
    }
  });
  stage.addEventListener('dragleave', () => stage.classList.remove('drag-over'));
  stage.addEventListener('drop', e => {
    e.preventDefault();
    stage.classList.remove('drag-over');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      addMediaFiles(Array.from(e.dataTransfer.files));
    }
  });

  function addMediaFiles(files) {
    let added = 0;
    for (const file of files) {
      if (file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          const fitRatio = Math.min((state.w * 0.65) / img.naturalWidth, (state.h * 0.65) / img.naturalHeight, 1);
          const layer = {
            id: nextId++,
            type: 'image',
            name: file.name.replace(/\.[^.]+$/, '').slice(0, 26) || 'Image',
            visible: true,
            img,
            srcUrl: null,
            baseW: img.naturalWidth * fitRatio,
            baseH: img.naturalHeight * fitRatio,
            natW: img.naturalWidth,
            natH: img.naturalHeight,
            scale: 1,
            x: 0.5 + (added > 0 ? 0.03 * added : 0),
            y: 0.5 + (added > 0 ? 0.03 * added : 0),
            rot: 0,
            opacity: 1,
            radius: 0,
            flipX: false,
            flipY: false,
            shadow: false,
            filters: { bright: 100, contrast: 100, sat: 100, blur: 0 }
          };
          // Put first image at bottom if no image layer exists yet
          const hasImg = state.layers.some(l => l.type === 'image');
          if (!hasImg) state.layers.unshift(layer);
          else state.layers.push(layer);
          state.selectedId = layer.id;
          syncLayerList();
          syncInspector();
          draw();
          toast(`Added ${file.name}`);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          toast(`Could not load ${file.name}`, true);
        };
        img.src = url;
        added++;
      } else if (file.type.startsWith('video/')) {
        if (bgVideoUrl) URL.revokeObjectURL(bgVideoUrl);
        bgVideoUrl = URL.createObjectURL(file);
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.src = bgVideoUrl;
        v.onloadedmetadata = () => {
          bgVideo = v;
          $('ieVidScrub').max = String(v.duration || 1);
          $('ieVidBar').hidden = false;
          v.currentTime = Math.min(0.5, (v.duration || 1) * 0.1);
          toast('Video backdrop loaded - scrub below to pick a frame');
        };
        v.onseeked = () => {
          $('ieVidScrub').value = String(v.currentTime);
          $('ieVidTime').textContent = fmtTime(v.currentTime);
          draw();
        };
      }
    }
  }

  // ---- Layer List & Inspector Sync ----
  function syncLayerList() {
    const list = $('ieLayerList');
    list.innerHTML = '';
    if (!state.layers.length) {
      list.innerHTML = '<div class="ie-empty">No layers yet. Add an image, text, badge, or shape above.</div>';
      return;
    }
    // Display top-most layer first
    for (let i = state.layers.length - 1; i >= 0; i--) {
      const l = state.layers[i];
      const row = document.createElement('div');
      row.className = 'ie-layer-item' + (l.id === state.selectedId ? ' active' : '');

      const ico = layerIcon(l.type);
      row.innerHTML = `
        <span class="ie-layer-thumb"><span class="ms sm">${ico}</span></span>
        <span class="ie-l-name"></span>
        <button type="button" class="btn btn-xs btn-ghost btn-icon" data-vis title="Toggle visibility"><span class="ms sm">${l.visible ? 'visibility' : 'visibility_off'}</span></button>
      `;
      row.querySelector('.ie-l-name').textContent = (l.type === 'image' || !l.text) ? l.name : String(l.text).replace(/\n/g, ' ');
      row.onclick = (e) => {
        if (e.target.closest('[data-vis]')) {
          e.stopPropagation();
          l.visible = !l.visible;
          syncLayerList();
          draw();
          return;
        }
        state.selectedId = l.id;
        syncLayerList();
        syncInspector();
        draw();
      };
      list.appendChild(row);
    }
  }

  function syncInspector() {
    const l = selectedLayer();
    const textual = Boolean(l && TEXTUAL.has(l.type));
    const vector = Boolean(l && (textual || SHAPES.has(l.type)));
    $('ieNoSel').hidden = Boolean(l);
    $('ieImgProps').hidden = !(l && l.type === 'image');
    $('ieTextProps').hidden = !vector;
    if (!l) return;

    if (l.type === 'image') {
      const f = ensureFilters(l);
      $('ipScale').value = String(Math.round((l.scale || 1) * 100));
      $('ipScaleVal').textContent = `${Math.round((l.scale || 1) * 100)}%`;
      $('ipRot').value = String(l.rot || 0);
      $('ipRotVal').textContent = `${l.rot || 0}°`;
      $('ipOp').value = String(Math.round((l.opacity ?? 1) * 100));
      $('ipOpVal').textContent = `${Math.round((l.opacity ?? 1) * 100)}%`;
      $('ipRad').value = String(l.radius || 0);
      $('ipRadVal').textContent = `${l.radius || 0} px`;
      $('ipShadow').checked = Boolean(l.shadow);
      $('ipFBright').value = String(f.bright);
      $('ipFBrightVal').textContent = `${f.bright}%`;
      $('ipFContrast').value = String(f.contrast);
      $('ipFContrastVal').textContent = `${f.contrast}%`;
      $('ipFSat').value = String(f.sat);
      $('ipFSatVal').textContent = `${f.sat}%`;
      $('ipFBlur').value = String(f.blur);
      $('ipFBlurVal').textContent = `${f.blur} px`;
    } else {
      const headings = {
        text: 'Text Properties',
        badge: 'Badge Properties',
        pill: 'Pill Badge',
        arrow: 'Arrow',
        glow: 'Glow Circle',
        frame: 'Frame Border'
      };
      const secLabels = {
        text: 'Outline',
        badge: 'Background',
        pill: 'Background',
        arrow: 'Outline',
        glow: 'Core',
        frame: 'Border'
      };
      $('tpHeading').textContent = headings[l.type] || 'Layer';
      $('tpTextWrap').hidden = !textual;
      $('tpFontWrap').hidden = !textual;
      $('tpBoxWrap').hidden = l.type !== 'text' && l.type !== 'badge';
      $('tpFrameHWrap').hidden = l.type !== 'frame';
      $('tpText').value = l.text || '';
      const fontVal = safeFont(l.font);
      if (![...$('tpFont').options].some(o => o.value === (l.font || fontVal))) {
        $('tpFont').value = fontVal;
      } else {
        $('tpFont').value = l.font || fontVal;
      }
      const limit = sizeLimit(l.type);
      $('tpSize').max = String(limit);
      $('tpSize').value = String(Math.min(limit, l.size || 64));
      $('tpSizeVal').textContent = `${l.size || 64}px`;
      $('tpStroke').value = String(l.stroke || 0);
      $('tpStrokeVal').textContent = `${l.stroke || 0}px`;
      const fill = normHex(l.fill, '#ffffff');
      const strokeCol = normHex(l.strokeCol, '#000000');
      l.fill = fill;
      l.strokeCol = strokeCol;
      $('tpFill').value = fill;
      $('tpFillHex').textContent = fill;
      $('tpStrokeCol').value = strokeCol;
      $('tpStrokeHex').textContent = strokeCol;
      $('tpRot').value = String(l.rot || 0);
      $('tpRotVal').textContent = `${l.rot || 0}°`;
      $('tpOp').value = String(Math.round((l.opacity ?? 1) * 100));
      $('tpOpVal').textContent = `${Math.round((l.opacity ?? 1) * 100)}%`;
      $('tpShadow').checked = Boolean(l.shadow);
      $('tpBox').checked = Boolean(l.box);
      if (l.type === 'frame') {
        $('tpFrameH').value = String(Math.round(l.frameH || 220));
        $('tpFrameHVal').textContent = `${Math.round(l.frameH || 220)} px`;
      }
      $('tpSecColorLbl').textContent = secLabels[l.type] || 'Outline / BG';
      document.querySelectorAll('#tpAlignSeg button').forEach(b => b.classList.toggle('active', b.dataset.align === (l.align || 'center')));
    }
  }

  function moveLayer(delta) {
    const idx = state.layers.findIndex(x => x.id === state.selectedId);
    if (idx === -1) return;
    const next = Math.max(0, Math.min(state.layers.length - 1, idx + delta));
    if (next === idx) return;
    const [item] = state.layers.splice(idx, 1);
    state.layers.splice(next, 0, item);
    syncLayerList();
    draw();
  }

  function duplicateSelected() {
    const l = selectedLayer();
    if (!l) return;
    const copy = {
      ...l,
      id: nextId++,
      x: Math.min(0.95, l.x + 0.04),
      y: Math.min(0.95, l.y + 0.04),
      filters: l.filters ? { ...l.filters } : l.filters
    };
    state.layers.push(copy);
    state.selectedId = copy.id;
    syncLayerList();
    syncInspector();
    draw();
  }

  function deleteSelected() {
    if (!state.selectedId) return;
    state.layers = state.layers.filter(l => l.id !== state.selectedId);
    state.selectedId = state.layers.length ? state.layers[state.layers.length - 1].id : null;
    syncLayerList();
    syncInspector();
    draw();
  }

  // ---- Wire Buttons & Controls ----
  $('ieAddMediaBtn').onclick = () => $('ieMediaInput').click();
  $('ieAddImgBtn').onclick = () => $('ieMediaInput').click();
  $('ieMediaInput').onchange = e => {
    if (e.target.files && e.target.files.length) addMediaFiles(Array.from(e.target.files));
    e.target.value = '';
  };

  $('ieAddTextBtn').onclick = () => {
    const layer = {
      id: nextId++,
      type: 'text',
      name: 'Text',
      visible: true,
      x: 0.5,
      y: 0.5,
      text: 'NEW TEXT',
      font: "'Anton', sans-serif",
      size: 92,
      stroke: 8,
      fill: '#ffffff',
      strokeCol: '#000000',
      rot: 0,
      opacity: 1,
      align: 'center',
      shadow: true,
      box: false
    };
    state.layers.push(layer);
    state.selectedId = layer.id;
    syncLayerList();
    syncInspector();
    draw();
  };

  $('ieAddBadgeBtn').onclick = () => {
    const layer = vecLayer({
      type: 'badge',
      name: 'Badge',
      x: 0.5,
      y: 0.25,
      text: 'NEW BADGE',
      font: "'Inter', sans-serif",
      size: 28,
      stroke: 0,
      fill: '#000000',
      strokeCol: '#f59e0b',
      align: 'center',
      shadow: false,
      box: true
    });
    state.layers.push(layer);
    state.selectedId = layer.id;
    syncLayerList();
    syncInspector();
    draw();
  };

  function addShapeLayer(kind) {
    const map = {
      arrow: { type: 'arrow', name: 'Arrow', x: 0.5, y: 0.5, size: 180, fill: '#f59e0b', stroke: 0, strokeCol: '#000000', shadow: true },
      pill: { type: 'pill', name: 'Pill', x: 0.5, y: 0.28, text: 'NEW PILL', font: "'Inter', sans-serif", size: 28, fill: '#ffffff', strokeCol: '#4f5dff', box: true, shadow: false },
      glow: { type: 'glow', name: 'Glow Circle', x: 0.5, y: 0.5, size: 420, fill: '#6366f1', strokeCol: '#ffffff', opacity: 0.85 },
      frame: { type: 'frame', name: 'Frame Border', x: 0.5, y: 0.5, size: 540, frameH: 340, stroke: 8, fill: '#ffffff', strokeCol: '#ffffff', radius: 22 }
    };
    const spec = map[kind];
    if (!spec) return;
    const layer = vecLayer(spec);
    state.layers.push(layer);
    state.selectedId = layer.id;
    syncLayerList();
    syncInspector();
    draw();
  }
  $('ieAddArrowBtn').onclick = () => addShapeLayer('arrow');
  $('ieAddPillBtn').onclick = () => addShapeLayer('pill');
  $('ieAddGlowBtn').onclick = () => addShapeLayer('glow');
  $('ieAddFrameBtn').onclick = () => addShapeLayer('frame');

  function applyTemplate(key) {
    const tpl = TEMPLATES[key];
    if (!tpl) return;
    if (tpl.ratio && RATIOS[tpl.ratio]) {
      state.ratio = tpl.ratio;
      state.w = RATIOS[tpl.ratio].w;
      state.h = RATIOS[tpl.ratio].h;
      document.querySelectorAll('#ieRatioSeg button').forEach(x => x.classList.toggle('active', x.dataset.ratio === tpl.ratio));
    }
    state.transparent = Boolean(tpl.transparent);
    $('bgTrans').checked = state.transparent;
    $('bgStyleWrap').hidden = state.transparent;
    if (tpl.bgC1) { state.bgC1 = tpl.bgC1; $('bgC1').value = tpl.bgC1; $('bgC1Hex').textContent = tpl.bgC1; }
    if (tpl.bgC2) { state.bgC2 = tpl.bgC2; $('bgC2').value = tpl.bgC2; $('bgC2Hex').textContent = tpl.bgC2; }
    state.vignette = clampNum(tpl.vignette ?? 0, 0, 100, 0);
    $('adjVig').value = String(state.vignette);
    $('adjVigVal').textContent = `${state.vignette}%`;
    const keptImages = state.layers.filter(l => l.type === 'image');
    state.layers = [...keptImages, ...(tpl.layers || []).map(l => vecLayer(l))];
    state.selectedId = state.layers.length ? state.layers[state.layers.length - 1].id : null;
    syncLayerList();
    syncInspector();
    updateDimsUI();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    toast(`Loaded template: ${tpl.label}`);
  }
  document.querySelectorAll('#ieTemplates .ie-tpl').forEach(btn => {
    btn.onclick = () => applyTemplate(btn.dataset.tpl);
  });

  // Tabs
  document.querySelectorAll('#ieTabs button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#ieTabs button').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.ie-pane').forEach(p => { p.hidden = p.dataset.pane !== btn.dataset.tab; });
    };
  });

  // Ratio & safe guides
  document.querySelectorAll('#ieRatioSeg button').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('#ieRatioSeg button').forEach(x => x.classList.toggle('active', x === b));
      state.ratio = b.dataset.ratio;
      const d = RATIOS[state.ratio];
      state.w = d.w;
      state.h = d.h;
      updateDimsUI();
    };
  });
  $('ieSafeBtn').onclick = () => {
    state.safeZone = !state.safeZone;
    $('ieSafeBtn').classList.toggle('active', state.safeZone);
    draw();
  };

  // Video backdrop controls
  $('ieVidScrub').oninput = e => { if (bgVideo) bgVideo.currentTime = Number(e.target.value); };
  $('ieVidPrev').onclick = () => { if (bgVideo) bgVideo.currentTime = Math.max(0, bgVideo.currentTime - 1 / 30); };
  $('ieVidNext').onclick = () => { if (bgVideo) bgVideo.currentTime = Math.min(bgVideo.duration || 0, bgVideo.currentTime + 1 / 30); };
  $('ieVidClear').onclick = () => {
    if (bgVideoUrl) URL.revokeObjectURL(bgVideoUrl);
    bgVideoUrl = '';
    bgVideo = null;
    $('ieVidBar').hidden = true;
    draw();
  };

  // Image Layer Property Handlers
  $('ieFitBgBtn').onclick = () => {
    const l = selectedLayer();
    if (!l || l.type !== 'image') return;
    const sc = Math.max(state.w / l.baseW, state.h / l.baseH);
    l.scale = sc;
    l.x = 0.5;
    l.y = 0.5;
    l.rot = 0;
    syncInspector();
    draw();
  };
  $('ieDupBtn').onclick = duplicateSelected;
  $('ieDelBtn').onclick = deleteSelected;
  $('ipUp').onclick = () => moveLayer(1);
  $('ipDown').onclick = () => moveLayer(-1);
  $('ipFlipX').onclick = () => { const l = selectedLayer(); if (l) { l.flipX = !l.flipX; draw(); } };
  $('ipFlipY').onclick = () => { const l = selectedLayer(); if (l) { l.flipY = !l.flipY; draw(); } };
  $('ipScale').oninput = e => { const l = selectedLayer(); if (l) { l.scale = Number(e.target.value) / 100; $('ipScaleVal').textContent = `${e.target.value}%`; draw(); } };
  $('ipRot').oninput = e => { const l = selectedLayer(); if (l) { l.rot = Number(e.target.value); $('ipRotVal').textContent = `${e.target.value}°`; draw(); } };
  $('ipOp').oninput = e => { const l = selectedLayer(); if (l) { l.opacity = Number(e.target.value) / 100; $('ipOpVal').textContent = `${e.target.value}%`; draw(); } };
  $('ipRad').oninput = e => { const l = selectedLayer(); if (l) { l.radius = Number(e.target.value); $('ipRadVal').textContent = `${e.target.value} px`; draw(); } };
  $('ipShadow').onchange = e => { const l = selectedLayer(); if (l) { l.shadow = e.target.checked; draw(); } };
  [
    ['ipFBright', 'bright', 'ipFBrightVal', '%'],
    ['ipFContrast', 'contrast', 'ipFContrastVal', '%'],
    ['ipFSat', 'sat', 'ipFSatVal', '%'],
    ['ipFBlur', 'blur', 'ipFBlurVal', ' px']
  ].forEach(([id, key, valId, unit]) => {
    const el = $(id);
    if (!el) return;
    el.oninput = e => {
      const l = selectedLayer();
      if (!l || l.type !== 'image') return;
      ensureFilters(l)[key] = Number(e.target.value);
      $(valId).textContent = `${e.target.value}${unit}`;
      draw();
    };
  });

  // Text / Badge Property Handlers
  $('tpDupBtn').onclick = duplicateSelected;
  $('tpDelBtn').onclick = deleteSelected;
  $('tpUp').onclick = () => moveLayer(1);
  $('tpDown').onclick = () => moveLayer(-1);
  $('tpText').oninput = e => { const l = selectedLayer(); if (l) { l.text = e.target.value; syncLayerList(); draw(); } };
  $('tpFont').onchange = e => {
    const l = selectedLayer();
    if (!l) return;
    l.font = e.target.value;
    if (document.fonts && document.fonts.load) document.fonts.load(`900 80px ${l.font}`).finally(draw);
    else draw();
  };
  document.querySelectorAll('#tpAlignSeg button').forEach(b => {
    b.onclick = () => {
      const l = selectedLayer();
      if (!l) return;
      l.align = b.dataset.align;
      syncInspector();
      draw();
    };
  });
  $('tpSize').oninput = e => { const l = selectedLayer(); if (l) { l.size = Number(e.target.value); $('tpSizeVal').textContent = `${e.target.value}px`; draw(); } };
  if ($('tpFrameH')) $('tpFrameH').oninput = e => { const l = selectedLayer(); if (l) { l.frameH = Number(e.target.value); $('tpFrameHVal').textContent = `${e.target.value} px`; draw(); } };
  $('tpStroke').oninput = e => { const l = selectedLayer(); if (l) { l.stroke = Number(e.target.value); $('tpStrokeVal').textContent = `${e.target.value}px`; draw(); } };
  $('tpFill').oninput = e => { const l = selectedLayer(); if (l) { l.fill = e.target.value; $('tpFillHex').textContent = e.target.value; draw(); } };
  $('tpStrokeCol').oninput = e => { const l = selectedLayer(); if (l) { l.strokeCol = e.target.value; $('tpStrokeHex').textContent = e.target.value; draw(); } };
  $('tpRot').oninput = e => { const l = selectedLayer(); if (l) { l.rot = Number(e.target.value); $('tpRotVal').textContent = `${e.target.value}°`; draw(); } };
  $('tpOp').oninput = e => { const l = selectedLayer(); if (l) { l.opacity = Number(e.target.value) / 100; $('tpOpVal').textContent = `${e.target.value}%`; draw(); } };
  $('tpShadow').onchange = e => { const l = selectedLayer(); if (l) { l.shadow = e.target.checked; draw(); } };
  $('tpBox').onchange = e => { const l = selectedLayer(); if (l) { l.box = e.target.checked; draw(); } };

  // Custom Font Upload
  $('ieFontInput').onchange = async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const fam = 'Custom_' + f.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      const face = new FontFace(fam, await f.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      const opt = document.createElement('option');
      opt.value = `'${fam}', sans-serif`;
      opt.textContent = `${f.name.replace(/\.[^.]+$/, '')} (Custom)`;
      $('tpFont').appendChild(opt);
      $('tpFont').value = opt.value;
      const l = selectedLayer();
      if (l && l.type !== 'image') { l.font = opt.value; draw(); }
      toast(`Loaded font: ${f.name}`);
    } catch {
      toast('Could not load font file', true);
    }
    e.target.value = '';
  };

  // Background & Adjustments
  $('bgTrans').onchange = e => {
    state.transparent = e.target.checked;
    $('bgStyleWrap').hidden = state.transparent;
    if (state.transparent && state.expMime === 'image/jpeg') {
      document.querySelector('#expFmtSeg button[data-fmt="image/png"]').click();
    }
    draw();
  };
  document.querySelectorAll('#bgPresets .ie-bg-sw').forEach(sw => {
    sw.onclick = () => {
      document.querySelectorAll('#bgPresets .ie-bg-sw').forEach(x => x.classList.toggle('active', x === sw));
      const [c1, c2] = GRADS[sw.dataset.grad] || GRADS.obsidian;
      state.bgC1 = c1;
      state.bgC2 = c2;
      $('bgC1').value = c1; $('bgC1Hex').textContent = c1;
      $('bgC2').value = c2; $('bgC2Hex').textContent = c2;
      draw();
    };
  });
  $('bgC1').oninput = e => { state.bgC1 = e.target.value; $('bgC1Hex').textContent = e.target.value; draw(); };
  $('bgC2').oninput = e => { state.bgC2 = e.target.value; $('bgC2Hex').textContent = e.target.value; draw(); };
  [
    ['adjBright', 'bright', 'adjBrightVal', '%'],
    ['adjContrast', 'contrast', 'adjContrastVal', '%'],
    ['adjSat', 'sat', 'adjSatVal', '%'],
    ['adjBlur', 'blur', 'adjBlurVal', ' px'],
    ['adjVig', 'vignette', 'adjVigVal', '%']
  ].forEach(([id, key, valId, unit]) => {
    const el = $(id);
    if (!el) return;
    el.oninput = e => {
      state[key] = Number(e.target.value);
      $(valId).textContent = `${e.target.value}${unit}`;
      draw();
    };
  });
  $('ieMatchImgBtn').onclick = () => {
    const l = selectedLayer();
    if (!l || l.type !== 'image') { toast('Select an image layer first', true); return; }
    state.w = l.natW;
    state.h = l.natH;
    l.baseW = l.natW;
    l.baseH = l.natH;
    l.scale = 1;
    l.x = 0.5;
    l.y = 0.5;
    updateDimsUI();
    toast(`Canvas resized to ${state.w}x${state.h}`);
  };

  // Export
  document.querySelectorAll('#expFmtSeg button').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('#expFmtSeg button').forEach(x => x.classList.toggle('active', x === b));
      state.expMime = b.dataset.fmt;
      state.expExt = b.dataset.ext;
      $('expQualWrap').hidden = state.expMime === 'image/png';
    };
  });
  $('expQual').oninput = e => { state.expQual = Number(e.target.value) / 100; $('expQualVal').textContent = `${e.target.value}%`; };
  document.querySelectorAll('#expScaleSeg button').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('#expScaleSeg button').forEach(x => x.classList.toggle('active', x === b));
      state.expScale = Number(b.dataset.scale);
      $('expDims').textContent = `${state.w * state.expScale} x ${state.h * state.expScale} px`;
    };
  });

  function renderBlob(mime, qual) {
    const out = document.createElement('canvas');
    out.width = state.w * state.expScale;
    out.height = state.h * state.expScale;
    renderTo(out.getContext('2d'), out.width, out.height, false);
    return new Promise(res => out.toBlob(b => res(b ? { blob: b, w: out.width, h: out.height } : null), mime, mime === 'image/png' ? undefined : qual));
  }

  $('ieDownloadBtn').onclick = async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const res = await renderBlob(state.expMime, state.expQual);
    if (!res) { toast('Export failed', true); return; }
    const name = saveBlob(res.blob, `heliumtools_image_editor.${state.expExt}`);
    toast(`Saved ${name} (${res.w}x${res.h}, ${fmtBytes(res.blob.size)})`);
  };
  $('ieCopyBtn').onclick = async () => {
    try {
      const res = await renderBlob('image/png', 1);
      if (!res) throw new Error('empty');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': res.blob })]);
      toast(`Copied PNG (${res.w}x${res.h})`);
    } catch {
      toast('Clipboard blocked - use Download instead', true);
    }
  };

  // Keyboard shortcuts (Delete, Arrow nudge, Escape)
  document.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selectedId) { e.preventDefault(); deleteSelected(); }
    } else if (e.key === 'Escape') {
      state.selectedId = null; syncLayerList(); syncInspector(); draw();
    } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      const l = selectedLayer();
      if (!l) return;
      e.preventDefault();
      const step = e.shiftKey ? 0.02 : 0.004;
      if (e.key === 'ArrowLeft') l.x -= step;
      if (e.key === 'ArrowRight') l.x += step;
      if (e.key === 'ArrowUp') l.y -= step;
      if (e.key === 'ArrowDown') l.y += step;
      draw();
    }
  });

  syncLayerList();
  syncInspector();
  updateDimsUI();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);

  if (window.HeliumAI) {
    window.HeliumAI.init('thumbnail', {
      slug: '/image-editor',
      apply(cfg) {
        if (!cfg || typeof cfg !== 'object') return;
        if (cfg.template && TEMPLATES[cfg.template]) applyTemplate(cfg.template);
        const r = cfg.ratio || cfg.aspectRatio;
        if (r && RATIOS[r]) {
          state.ratio = r;
          state.w = RATIOS[r].w;
          state.h = RATIOS[r].h;
          document.querySelectorAll('#ieRatioSeg button').forEach(x => x.classList.toggle('active', x.dataset.ratio === r));
        }
        if (typeof cfg.transparent === 'boolean' || typeof cfg.noBg === 'boolean') {
          state.transparent = Boolean(cfg.transparent ?? cfg.noBg);
          $('bgTrans').checked = state.transparent;
          $('bgStyleWrap').hidden = state.transparent;
        }
        if (cfg.bgC1) { state.bgC1 = normHex(cfg.bgC1, state.bgC1); $('bgC1').value = state.bgC1; $('bgC1Hex').textContent = state.bgC1; }
        if (cfg.bgC2) { state.bgC2 = normHex(cfg.bgC2, state.bgC2); $('bgC2').value = state.bgC2; $('bgC2Hex').textContent = state.bgC2; }
        if (cfg.bright != null) { state.bright = clampNum(cfg.bright, 0, 200, 100); $('adjBright').value = String(state.bright); $('adjBrightVal').textContent = `${state.bright}%`; }
        if (cfg.contrast != null) {
          const cvVal = Number(cfg.contrast) <= 3 ? Math.round(Number(cfg.contrast) * 100) : Number(cfg.contrast);
          state.contrast = clampNum(cvVal, 0, 200, 100);
          $('adjContrast').value = String(state.contrast); $('adjContrastVal').textContent = `${state.contrast}%`;
        }
        if (cfg.sat != null) { state.sat = clampNum(cfg.sat, 0, 200, 100); $('adjSat').value = String(state.sat); $('adjSatVal').textContent = `${state.sat}%`; }
        if (cfg.blur != null) { state.blur = clampNum(cfg.blur, 0, 24, 0); if ($('adjBlur')) { $('adjBlur').value = String(state.blur); $('adjBlurVal').textContent = `${state.blur} px`; } }
        if (cfg.vignette != null) { state.vignette = clampNum(cfg.vignette, 0, 100, 0); $('adjVig').value = String(state.vignette); $('adjVigVal').textContent = `${state.vignette}%`; }
        if (Array.isArray(cfg.layers) && cfg.layers.length) {
          const keptImages = state.layers.filter(l => l.type === 'image');
          const built = cfg.layers
            .filter(l => l && VECTOR_TYPES.has(l.type))
            .map(l => vecLayer({
              ...l,
              font: safeFont(l.font),
              fill: normHex(l.fill, '#ffffff'),
              strokeCol: normHex(l.strokeCol, '#000000')
            }));
          if (built.length) state.layers = [...keptImages, ...built];
        } else {
          const headline = cfg.title || cfg.titleText || cfg.headline;
          if (typeof headline === 'string' && headline.trim()) {
            const tl = state.layers.find(l => l.type === 'text');
            if (tl) tl.text = headline;
            else state.layers.push(vecLayer({ type: 'text', name: 'Headline', x: 0.5, y: 0.58, text: headline, font: "'Anton', sans-serif", size: 112, stroke: 10, shadow: true }));
          }
          const badge = cfg.badge || cfg.subtitle;
          if (typeof badge === 'string' && badge.trim()) {
            const bl = state.layers.find(l => l.type === 'badge' || l.type === 'pill');
            if (bl) bl.text = badge;
            else state.layers.push(vecLayer({ type: 'badge', name: 'Badge', x: 0.5, y: 0.28, text: badge, size: 28, fill: '#000000', strokeCol: '#f59e0b', box: true }));
          }
        }
        state.selectedId = state.layers.length ? state.layers[state.layers.length - 1].id : null;
        syncLayerList();
        syncInspector();
        updateDimsUI();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
      },
      capture() {
        return {
          ratio: state.ratio,
          transparent: state.transparent,
          bgC1: state.bgC1,
          bgC2: state.bgC2,
          bright: state.bright,
          contrast: state.contrast,
          sat: state.sat,
          blur: state.blur,
          vignette: state.vignette,
          layers: state.layers.filter(l => l.type !== 'image').map(l => ({
            type: l.type, name: l.name, x: Number(l.x.toFixed(3)), y: Number(l.y.toFixed(3)),
            text: l.text, font: l.font, size: l.size, stroke: l.stroke, fill: l.fill, strokeCol: l.strokeCol,
            rot: l.rot, opacity: l.opacity, align: l.align, shadow: l.shadow, box: l.box, frameH: l.frameH, radius: l.radius
          }))
        };
      },
      describe(s) {
        return `Image Editor (${s.ratio}, ${s.transparent ? 'transparent PNG' : s.bgC1 + ' to ' + s.bgC2}, ${(s.layers || []).length} vector layers)`;
      }
    });
  }
})();
