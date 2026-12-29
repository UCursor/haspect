(() => {
  'use strict';

  HeliumShell.mountShell({
    activeId: 'timer',
    title: 'Timer & Counter Studio',
    subtitle: 'Countdowns, stopwatches & alpha overlays'
  });

  const $ = id => document.getElementById(id);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');

  const STYLE_NAMES = {
    oled: 'OLED Minimal',
    glass: 'Studio Glass',
    ring: 'Neon Ring',
    flip: 'Split Flap',
    brutal: 'Brutal Frame',
    pill: 'Editorial Pill',
    broadcast: 'Broadcast Red',
    neon: 'Neon Cyber',
    retro: 'Retro Flip',
    glasspill: 'Glass Pill',
    editorial: 'Editorial Serif',
    scorebug: 'Score Bug'
  };

  const MODE_NAMES = {
    countdown: 'Countdown',
    countup: 'Count-Up',
    counter: 'Counter'
  };

  const BUILTIN_FONTS = [
    { label: 'Bricolage Grotesque', value: "'Bricolage Grotesque', sans-serif" },
    { label: 'Space Grotesk', value: "'Space Grotesk', sans-serif" },
    { label: 'Inter', value: "'Inter', sans-serif" },
    { label: 'JetBrains Mono', value: "'JetBrains Mono', monospace" },
    { label: 'Bebas Neue', value: "'Bebas Neue', sans-serif" },
    { label: 'Outfit', value: "'Outfit', sans-serif" },
    { label: 'Syne', value: "'Syne', sans-serif" },
    { label: 'Cairo', value: "'Cairo', sans-serif" },
    { label: 'Playfair Display', value: "'Playfair Display', serif" }
  ];
  const customFonts = [];

  let uidSeq = 10;
  const nextId = prefix => `${prefix}-${++uidSeq}`;

  function makeTextLayer(overrides = {}) {
    return Object.assign({
      id: nextId('text'),
      type: 'text',
      name: 'Text Layer',
      visible: true,
      x: 0.5,
      y: 0.30,
      text: 'STARTING SOON',
      font: "'Inter', sans-serif",
      fontSize: 34,
      fontWeight: '600',
      letterSpacing: 6,
      color: '#d4d4d4',
      opacity: 0.85,
      uppercase: true,
      align: 'center',
      bgEnabled: false,
      bgColor: '#0a0a0a',
      bgOpacity: 0.72,
      padX: 24,
      padY: 12,
      borderRadius: 12,
      borderEnabled: true,
      borderColor: '#ffffff',
      glowEnabled: false,
      glowRadius: 18
    }, overrides);
  }

  function makeBadgeLayer(overrides = {}) {
    return Object.assign({
      id: nextId('badge'),
      type: 'badge',
      name: 'Live Badge',
      visible: true,
      x: 0.5,
      y: 0.16,
      text: 'LIVE',
      dotColor: '#ef4444',
      pulseDot: true,
      pillStyle: 'glass',
      font: "'Inter', sans-serif",
      fontSize: 24,
      fontWeight: '700',
      letterSpacing: 3,
      color: '#ffffff',
      bgColor: '#111111',
      bgOpacity: 0.8,
      padX: 24,
      padY: 12,
      borderRadius: 999,
      opacity: 1,
      uppercase: true,
      glowEnabled: false,
      glowRadius: 16
    }, overrides);
  }

  function makeProgressLayer(overrides = {}) {
    return Object.assign({
      id: 'progress',
      type: 'progress',
      name: 'Progress',
      visible: true,
      x: 0.5,
      y: 0.68,
      shape: 'bar',
      width: 680,
      radius: 295,
      thickness: 8,
      trackOpacity: 0.16,
      color: '#f59e0b',
      useAccent: true,
      glow: 18,
      rounded: true,
      fillMode: 'sync'
    }, overrides);
  }

  const state = {
    style: 'oled',
    mode: 'countdown',
    // Countdown
    cdDurationSec: 10,
    cdShowMs: false,
    // Count-Up
    cuStartSec: 0,
    cuEndSec: 60,
    cuShowMs: false,
    // Counter
    cntStart: 0,
    cntEnd: 10000,
    cntDurationSec: 4,
    cntPrefix: '',
    cntSuffix: '',
    cntCommas: true,
    cntDecimals: 0,
    cntEase: 'expoSnap',
    // Finish
    endText: 'LIVE NOW',
    holdSec: 1.5,
    // Typography & Style
    font: "'Bricolage Grotesque', sans-serif",
    fontWeight: '800',
    digitSpacing: 0,
    scale: 1,
    primary: '#ffffff',
    accent: '#f59e0b',
    strokeWidth: 0,
    strokeColor: '#000000',
    glowRadius: 0,
    glowIntensity: 0.6,
    cardEnabled: false,
    cardOpacity: 0.55,
    cardRadius: 28,
    cardBorder: true,
    // Background
    bgMode: 'black',
    chromaColor: '#00ff00',
    solidBg: '#0a0a0a',
    gradType: 'linear',
    gradA: '#090d16',
    gradB: '#1e293b',
    gradAngle: 135,
    bgImage: null,
    bgImageName: '',
    bgBlur: 10,
    bgDim: 0.45,
    // Output
    width: 1920,
    height: 1080,
    fps: 30,
    fmtPref: 'auto',
    // Audio
    sndPreset: 'beep',
    sndTick: false,
    sndLast3: true,
    sndFinish: true,
    volume: 0.45,
    // Layers (render order: bottom -> top)
    layers: [
      makeProgressLayer({ id: 'progress', shape: 'bar', x: 0.5, y: 0.67, width: 680, thickness: 6, glow: 0 }),
      { id: 'main', type: 'main', name: 'Main Timer', visible: true, x: 0.5, y: 0.5 },
      makeTextLayer({ id: 'text-intro', name: 'Headline', text: 'STARTING SOON', x: 0.5, y: 0.34, fontSize: 30, letterSpacing: 7, color: '#d4d4d4', opacity: 0.72 })
    ]
  };

  // Interactive & playback state
  let selectedId = null;
  let layerBounds = [];
  let dragging = null;
  let snapGuideX = false;
  let snapGuideY = false;

  let elapsed = 0;
  let playing = false;
  let exporting = false;
  let cancelExport = false;
  let lastFrameTs = 0;
  let rafId = 0;
  let lastTriggeredSec = -1;
  let finishTriggered = false;
  let prevDisplayStr = '';
  let lastFlipAt = -99;
  let flipPrevChars = [];

  // Audio
  let audioCtx = null;
  let exportAudioDest = null;

  function getLayer(id) {
    return state.layers.find(l => l.id === id) || null;
  }

  function allFonts() {
    return [...BUILTIN_FONTS, ...customFonts];
  }

  function populateFontSelect(sel, selectedVal) {
    if (!sel) return;
    const prev = selectedVal !== undefined ? selectedVal : sel.value;
    sel.innerHTML = '';
    for (const f of allFonts()) {
      const opt = document.createElement('option');
      opt.value = f.value;
      opt.textContent = f.label;
      if (f.value === prev) opt.selected = true;
      sel.appendChild(opt);
    }
    if (!sel.value && sel.options.length) sel.selectedIndex = 0;
  }

  function hexToRgba(hex, alpha = 1) {
    const h = (hex || '#000000').replace('#', '');
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
    const r = parseInt(full.slice(0, 2), 16) || 0;
    const g = parseInt(full.slice(2, 4), 16) || 0;
    const b = parseInt(full.slice(4, 6), 16) || 0;
    return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
  }

  function fmtHMS(totalSec) {
    const s = Math.max(0, Math.round(totalSec));
    const hr = Math.floor(s / 3600);
    const min = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (hr > 0) return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function getActiveDurationSec() {
    if (state.mode === 'countdown') return Math.max(0.5, state.cdDurationSec);
    if (state.mode === 'countup') return Math.max(0.5, Math.abs(state.cuEndSec - state.cuStartSec) || 1);
    return Math.max(0.5, state.cntDurationSec);
  }

  function getTotalSec() {
    return getActiveDurationSec() + state.holdSec;
  }

  function applyEasing(p) {
    const t = Math.max(0, Math.min(1, p));
    switch (state.cntEase) {
      case 'easeOut': return 1 - Math.pow(1 - t, 3);
      case 'easeInOut': return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      case 'expoSnap': return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
      default: return t;
    }
  }

  function formatCounterValue(val) {
    const d = Math.max(0, Math.min(2, Number(state.cntDecimals) || 0));
    const isNeg = val < 0 && Math.abs(val) >= Math.pow(10, -d) * 0.5;
    const absVal = Math.abs(val);
    let numStr;
    try {
      numStr = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
        useGrouping: Boolean(state.cntCommas)
      }).format(absVal);
    } catch {
      numStr = absVal.toFixed(d);
    }
    return `${isNeg ? '-' : ''}${state.cntPrefix}${numStr}${state.cntSuffix}`;
  }

  function formatTimeValue(sec, showMs) {
    const clamped = Math.max(0, sec);
    const hrs = Math.floor(clamped / 3600);
    const mins = Math.floor((clamped % 3600) / 60);
    const secs = Math.floor(clamped % 60);
    const base = hrs > 0
      ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    if (showMs) {
      const cs = Math.floor((clamped - Math.floor(clamped)) * 100);
      return `${base}.${String(cs).padStart(2, '0')}`;
    }
    return base;
  }

  function getDisplayText(tSec) {
    const dur = getActiveDurationSec();
    const isEnded = tSec >= dur - 0.0005;
    if (isEnded && state.endText.trim().length > 0) {
      return { text: state.endText.trim(), isEnded: true, showEnd: true, rawTimer: '' };
    }
    if (state.mode === 'countdown') {
      let rem = Math.max(0, dur - tSec);
      if (isEnded) rem = 0;
      const val = state.cdShowMs ? rem : Math.ceil(Math.max(0, rem - 0.001));
      const str = formatTimeValue(val, state.cdShowMs);
      return { text: str, isEnded, showEnd: false, rawTimer: str };
    }
    if (state.mode === 'countup') {
      const p = Math.min(1, Math.max(0, tSec / dur));
      const span = state.cuEndSec - state.cuStartSec;
      const cur = state.cuStartSec + (span >= 0 ? span * p : span * p);
      const val = state.cuShowMs ? Math.max(0, cur) : (span >= 0 ? Math.floor(cur + 0.001) : Math.ceil(cur - 0.001));
      const str = formatTimeValue(Math.max(0, val), state.cuShowMs);
      return { text: str, isEnded, showEnd: false, rawTimer: str };
    }
    // Numeric counter
    const p = Math.min(1, Math.max(0, tSec / dur));
    const eased = applyEasing(p);
    const val = state.cntStart + (state.cntEnd - state.cntStart) * eased;
    const str = formatCounterValue(isEnded ? state.cntEnd : val);
    return { text: str, isEnded, showEnd: false, rawTimer: str };
  }

  function drawRoundedRect(x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
  }

  function setLetterSpacing(px) {
    try {
      ctx.letterSpacing = `${Math.round(px)}px`;
    } catch {}
  }

  function fitFontSize(text, targetSize, maxW, weight, fontFam, spacingPx) {
    let sz = targetSize;
    ctx.font = `${weight} ${Math.round(sz)}px ${fontFam}`;
    setLetterSpacing(spacingPx);
    let w = ctx.measureText(text).width;
    if (w > maxW && maxW > 10) {
      sz = Math.max(24, sz * (maxW / w));
      ctx.font = `${weight} ${Math.round(sz)}px ${fontFam}`;
      w = ctx.measureText(text).width;
    }
    return { size: Math.round(sz), width: w };
  }

  // Background Renderer
  function drawBackground(W, H) {
    if (state.bgMode === 'transparent') {
      ctx.clearRect(0, 0, W, H);
      return;
    }
    if (state.bgMode === 'black') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (state.bgMode === 'chroma') {
      ctx.fillStyle = state.chromaColor || '#00ff00';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (state.bgMode === 'solid') {
      ctx.fillStyle = state.solidBg || '#0a0a0a';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (state.bgMode === 'gradient') {
      let grad;
      if (state.gradType === 'radial') {
        const r = Math.hypot(W, H) * 0.55;
        grad = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, r);
      } else {
        const rad = (state.gradAngle * Math.PI) / 180;
        const dx = Math.cos(rad) * W * 0.5;
        const dy = Math.sin(rad) * H * 0.5;
        grad = ctx.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy);
      }
      grad.addColorStop(0, state.gradA);
      grad.addColorStop(1, state.gradB);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (state.bgMode === 'image') {
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, W, H);
      if (state.bgImage) {
        const img = state.bgImage;
        const iw = img.videoWidth || img.naturalWidth || img.width;
        const ih = img.videoHeight || img.naturalHeight || img.height;
        if (iw > 0 && ih > 0) {
          const pad = state.bgBlur * 2.2;
          const sc = Math.max((W + pad * 2) / iw, (H + pad * 2) / ih);
          const dw = iw * sc;
          const dh = ih * sc;
          ctx.save();
          if (state.bgBlur > 0) ctx.filter = `blur(${state.bgBlur}px)`;
          ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
          ctx.restore();
        }
      }
      if (state.bgDim > 0) {
        ctx.fillStyle = `rgba(0,0,0,${state.bgDim})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  function drawStyledMainText(text, x, y, fontSize, fillColor, s, align = 'center') {
    ctx.save();
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const isChroma = state.bgMode === 'chroma';
    if (!isChroma && state.glowRadius > 0 && state.glowIntensity > 0) {
      ctx.shadowColor = hexToRgba(fillColor, state.glowIntensity);
      ctx.shadowBlur = state.glowRadius * s;
    }
    if (state.strokeWidth > 0) {
      ctx.lineWidth = state.strokeWidth * 2 * s;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeStyle = state.strokeColor;
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = fillColor;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawProgressLayer(layer, t, W, H, s, progress) {
    const cx = layer.x * W;
    const cy = layer.y * H;
    const isChroma = state.bgMode === 'chroma';
    const isLightSolid = state.bgMode === 'solid' && isLightColor(state.solidBg);
    const trackColor = (isChroma || isLightSolid) ? `rgba(0,0,0,${Math.max(0.18, layer.trackOpacity)})` : hexToRgba('#ffffff', layer.trackOpacity);
    const activeColor = layer.useAccent ? state.accent : layer.color;
    let frac = progress;
    if (layer.fillMode === 'drain' || (layer.fillMode === 'sync' && state.mode === 'countdown')) {
      frac = 1 - progress;
    }
    frac = Math.max(0, Math.min(1, frac));

    ctx.save();
    if (layer.shape === 'ring') {
      const r = layer.radius * s;
      const lw = Math.max(2, layer.thickness * s);

      // Subtle track ring
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = trackColor;
      ctx.lineWidth = lw;
      ctx.stroke();

      // Active arc
      if (frac > 0.001) {
        ctx.save();
        if (!isChroma && layer.glow > 0) {
          ctx.shadowColor = activeColor;
          ctx.shadowBlur = layer.glow * s;
        }
        ctx.beginPath();
        const startA = -Math.PI / 2;
        ctx.arc(cx, cy, r, startA, startA + Math.PI * 2 * frac);
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = lw;
        ctx.lineCap = layer.rounded ? 'round' : 'butt';
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      const d = (r + lw) * 2;
      return { id: layer.id, x: cx - d / 2, y: cy - d / 2, w: d, h: d };
    }

    // Linear bar
    const bw = Math.min(W * 0.92, layer.width * s);
    const bh = Math.max(2, layer.thickness * s);
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    const rad = layer.rounded ? bh / 2 : 0;

    ctx.fillStyle = trackColor;
    drawRoundedRect(bx, by, bw, bh, rad);
    ctx.fill();

    const fw = bw * frac;
    if (fw > 1) {
      ctx.save();
      if (!isChroma && layer.glow > 0) {
        ctx.shadowColor = activeColor;
        ctx.shadowBlur = layer.glow * s;
      }
      ctx.fillStyle = activeColor;
      drawRoundedRect(bx, by, fw, bh, rad);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return { id: layer.id, x: bx - 6, y: by - Math.max(10, 14 * s), w: bw + 12, h: bh + Math.max(20, 28 * s) };
  }

  function drawMainLayer(layer, t, W, H, s, progress, disp) {
    const cx = layer.x * W;
    const cy = layer.y * H;
    const isChroma = state.bgMode === 'chroma';
    const isLightSolid = state.bgMode === 'solid' && isLightColor(state.solidBg);
    const dur = getActiveDurationSec();
    const { text: mainText, isEnded, showEnd } = disp;
    const remainingFrac = state.mode === 'countdown' ? (1 - progress) : progress;

    // Flip transition tracking
    if (mainText !== prevDisplayStr) {
      flipPrevChars = prevDisplayStr.split('');
      prevDisplayStr = mainText;
      lastFlipAt = t;
    }

    const remWhole = state.mode === 'countdown' ? Math.max(0, dur - t) : 99;
    const urgentPulse = (!isEnded && state.mode === 'countdown' && remWhole <= 3.0 && remWhole > 0)
      ? 1 + 0.055 * Math.pow(Math.max(0, remWhole - Math.floor(remWhole)), 2.2)
      : 1;
    const endPop = showEnd
      ? 1 + 0.12 * Math.exp(-Math.max(0, t - dur) * 6)
      : 1;
    const pop = showEnd ? endPop : urgentPulse;
    const mainColor = showEnd ? state.accent : state.primary;
    const spacingPx = state.digitSpacing * s;
    const maxW = W * 0.86;

    let bounds = { id: 'main', x: cx - 220 * s, y: cy - 110 * s, w: 440 * s, h: 220 * s };

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);

    if (state.style === 'oled') {
      const baseSz = (showEnd ? 156 : (mainText.length > 9 ? 124 : mainText.length > 6 ? 154 : 212)) * s;
      const fitted = fitFontSize(mainText, baseSz, maxW, state.fontWeight, state.font, spacingPx);
      const padX = 36 * s;
      const padY = 26 * s;
      const boxW = fitted.width + padX * 2;
      const boxH = fitted.size * 1.12 + padY * 2;

      if (state.cardEnabled) {
        ctx.fillStyle = hexToRgba('#0a0a0a', state.cardOpacity);
        drawRoundedRect(-boxW / 2, -boxH / 2, boxW, boxH, state.cardRadius * s);
        ctx.fill();
        if (state.cardBorder) {
          ctx.strokeStyle = 'rgba(255,255,255,0.14)';
          ctx.lineWidth = Math.max(1.5, 2 * s);
          ctx.stroke();
        }
      }
      drawStyledMainText(mainText, 0, 2 * s, fitted.size, mainColor, s);
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (boxW / 2) * pop, y: cy - (boxH / 2) * pop, w: boxW * pop, h: boxH * pop };
    } else if (state.style === 'glass') {
      const baseSz = (showEnd ? 136 : (mainText.length > 9 ? 112 : mainText.length > 6 ? 138 : 186)) * s;
      const fitted = fitFontSize(mainText, baseSz, maxW * 0.88, state.fontWeight, state.font, spacingPx);
      const boxW = Math.max(380 * s, fitted.width + 128 * s);
      const boxH = Math.max(240 * s, fitted.size * 1.48);
      const rad = Math.max(12 * s, state.cardRadius * s);

      // Soft ambient shadow
      if (!isChroma) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 46 * s;
        ctx.shadowOffsetY = 18 * s;
        ctx.fillStyle = hexToRgba('#101012', state.cardEnabled ? state.cardOpacity : 0.68);
        drawRoundedRect(-boxW / 2, -boxH / 2, boxW, boxH, rad);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = hexToRgba('#101012', 0.92);
        drawRoundedRect(-boxW / 2, -boxH / 2, boxW, boxH, rad);
        ctx.fill();
      }

      // Top specular glass highlight
      const g = ctx.createLinearGradient(0, -boxH / 2, 0, boxH / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.02)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      drawRoundedRect(-boxW / 2, -boxH / 2, boxW, boxH, rad);
      ctx.fill();

      // Hairline frost border
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(1.5, 2 * s);
      drawRoundedRect(-boxW / 2, -boxH / 2, boxW, boxH, rad);
      ctx.stroke();

      // Tiny inner accent line at top
      const accentW = Math.min(boxW * 0.42, 160 * s);
      ctx.fillStyle = state.accent;
      drawRoundedRect(-accentW / 2, -boxH / 2 + 12 * s, accentW, Math.max(3, 4 * s), 99);
      ctx.fill();

      drawStyledMainText(mainText, 0, 8 * s, fitted.size, mainColor, s);
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (boxW / 2) * pop, y: cy - (boxH / 2) * pop, w: boxW * pop, h: boxH * pop };
    } else if (state.style === 'ring') {
      const r = 290 * s;
      // Subtle dial ticks around ring
      ctx.strokeStyle = isChroma ? 'rgba(0,0,0,0.28)' : (isLightSolid ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.15)');
      ctx.lineWidth = Math.max(2, 2.5 * s);
      for (let i = 0; i < 60; i++) {
        const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const inner = r - (i % 5 === 0 ? 44 : 30) * s;
        const outer = r - 22 * s;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
        ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
        ctx.stroke();
      }
      if (state.cardEnabled) {
        ctx.beginPath();
        ctx.arc(0, 0, r - 48 * s, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba('#08080a', state.cardOpacity);
        ctx.fill();
        if (state.cardBorder) {
          ctx.strokeStyle = 'rgba(255,255,255,0.14)';
          ctx.lineWidth = Math.max(1.5, 2 * s);
          ctx.stroke();
        }
      }
      const baseSz = (showEnd ? 112 : (mainText.length > 9 ? 84 : mainText.length > 6 ? 104 : 148)) * s;
      const fitted = fitFontSize(mainText, baseSz, r * 1.56, state.fontWeight, state.font, spacingPx);
      drawStyledMainText(mainText, 0, 4 * s, fitted.size, mainColor, s);
      setLetterSpacing(0);
      const d = r * 2;
      bounds = { id: 'main', x: cx - (d / 2) * pop, y: cy - (d / 2) * pop, w: d * pop, h: d * pop };
    } else if (state.style === 'flip') {
      if (showEnd) {
        const cw = Math.min(W * 0.8, Math.max(420 * s, mainText.length * 102 * s));
        const ch = 236 * s;
        ctx.fillStyle = '#111113';
        ctx.strokeStyle = state.accent;
        ctx.lineWidth = Math.max(3, 4 * s);
        drawRoundedRect(-cw / 2, -ch / 2, cw, ch, Math.max(14 * s, state.cardRadius * s));
        ctx.fill();
        ctx.stroke();
        const fitted = fitFontSize(mainText, 126 * s, cw * 0.86, state.fontWeight, state.font, spacingPx);
        drawStyledMainText(mainText, 0, 4 * s, fitted.size, state.accent, s);
        setLetterSpacing(0);
        bounds = { id: 'main', x: cx - (cw / 2) * pop, y: cy - (ch / 2) * pop, w: cw * pop, h: ch * pop };
      } else {
        const chars = mainText.split('');
        const isDense = chars.length > 6;
        const unitCardW = Math.min(138 * s, (W * 0.84) / Math.max(chars.length, 4));
        const cardW = isDense ? unitCardW * 0.94 : Math.max(92 * s, unitCardW);
        const cardH = Math.min(220 * s, cardW * 1.64);
        const sepW = cardW * 0.34;
        const gap = Math.max(6 * s, cardW * 0.1);
        let totalW = 0;
        for (const ch of chars) totalW += (ch === ':' || ch === '.' || ch === ',') ? sepW : cardW;
        totalW += gap * (chars.length - 1);

        let curX = -totalW / 2;
        const flipProg = Math.min(1, Math.max(0, (t - lastFlipAt) / 0.22));
        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          if (ch === ':' || ch === '.' || ch === ',') {
            ctx.font = `${state.fontWeight} ${Math.round(cardW * 0.92)}px ${state.font}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = state.accent;
            ctx.fillText(ch, curX + sepW / 2, ch === ':' ? -6 * s : cardH * 0.22);
            curX += sepW + gap;
            continue;
          }
          const cardX = curX;
          const cardY = -cardH / 2;
          const changed = flipPrevChars[i] !== undefined && flipPrevChars[i] !== ch && flipProg < 1;

          ctx.fillStyle = '#121214';
          drawRoundedRect(cardX, cardY, cardW, cardH, Math.min(22 * s, cardW * 0.16));
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.lineWidth = Math.max(1.5, 2 * s);
          ctx.stroke();

          ctx.save();
          drawRoundedRect(cardX, cardY, cardW, cardH / 2, Math.min(22 * s, cardW * 0.16));
          ctx.clip();
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(cardX, cardY, cardW, cardH / 2);
          ctx.restore();

          ctx.save();
          ctx.translate(cardX + cardW / 2, 0);
          if (changed) {
            ctx.scale(1, 0.55 + 0.45 * Math.sin(flipProg * Math.PI * 0.5));
          }
          ctx.font = `${state.fontWeight} ${Math.round(cardW * 1.12)}px ${state.font}`;
          drawStyledMainText(ch, 0, 4 * s, Math.round(cardW * 1.12), state.primary, s);
          ctx.restore();

          ctx.fillStyle = isChroma ? state.chromaColor : '#000000';
          ctx.fillRect(cardX + 1, -1.5 * s, cardW - 2, Math.max(2.5, 3 * s));

          curX += cardW + gap;
        }
        bounds = { id: 'main', x: cx - (totalW / 2) * pop, y: cy - (cardH / 2) * pop, w: totalW * pop, h: cardH * pop };
      }
    } else if (state.style === 'brutal') {
      const baseSz = (showEnd ? 156 : (mainText.length > 9 ? 114 : mainText.length > 6 ? 136 : 196)) * s;
      const fitted = fitFontSize(mainText, baseSz, Math.min(W * 0.78, 860 * s), state.fontWeight, state.font, spacingPx);
      const boxW = Math.min(W * 0.88, Math.max(520 * s, fitted.width + 132 * s));
      const boxH = Math.max(290 * s, fitted.size * 1.75);

      ctx.fillStyle = state.accent;
      ctx.fillRect(-boxW / 2 + 16 * s, -boxH / 2 + 16 * s, boxW, boxH);

      ctx.fillStyle = showEnd ? state.accent : '#050505';
      ctx.strokeStyle = state.primary;
      ctx.lineWidth = Math.max(4, 7 * s);
      ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
      ctx.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);

      ctx.fillStyle = showEnd ? '#000000' : state.accent;
      const stripH = Math.max(8, 16 * s);
      ctx.fillRect(-boxW / 2 + 4 * s, boxH / 2 - stripH - 4 * s, Math.max(0, (boxW - 8 * s) * remainingFrac), stripH);

      drawStyledMainText(mainText, 0, -4 * s, fitted.size, showEnd ? '#000000' : state.primary, s);
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (boxW / 2) * pop, y: cy - (boxH / 2) * pop, w: (boxW + 16 * s) * pop, h: (boxH + 16 * s) * pop };
    } else if (state.style === 'pill') {
      const baseSz = (showEnd ? 92 : (mainText.length > 9 ? 76 : mainText.length > 6 ? 88 : 108)) * s;
      const fitted = fitFontSize(mainText, baseSz, Math.min(W * 0.7, 680 * s), state.fontWeight, state.font, spacingPx);
      const pw = Math.min(W * 0.88, Math.max(540 * s, fitted.width + 240 * s));
      const ph = Math.max(156 * s, fitted.size * 1.65);

      ctx.fillStyle = '#0c0c0e';
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(2, 2.5 * s);
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      ctx.fill();
      ctx.stroke();

      const inset = 12 * s;
      ctx.save();
      drawRoundedRect(-pw / 2 + inset, -ph / 2 + inset, pw - inset * 2, ph - inset * 2, (ph - inset * 2) / 2);
      ctx.clip();
      ctx.fillStyle = state.accent;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(-pw / 2 + inset, -ph / 2 + inset, (pw - inset * 2) * remainingFrac, ph - inset * 2);
      ctx.restore();

      const dotR = 13 * s;
      const pulseA = isEnded ? 1 : 0.4 + 0.6 * Math.abs(Math.sin(t * Math.PI));
      ctx.save();
      ctx.globalAlpha = pulseA;
      ctx.fillStyle = state.accent;
      ctx.beginPath();
      ctx.arc(-pw / 2 + 64 * s, 0, dotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(26 * s)}px 'Inter', sans-serif`;
      setLetterSpacing(3 * s);
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      const tag = state.mode === 'countdown' ? 'TIMER' : state.mode === 'countup' ? 'ELAPSED' : 'COUNT';
      ctx.fillText(tag, -pw / 2 + 96 * s, 1 * s);
      setLetterSpacing(spacingPx);

      drawStyledMainText(mainText, pw / 2 - 58 * s, 2 * s, fitted.size, mainColor, s, 'right');
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (pw / 2) * pop, y: cy - (ph / 2) * pop, w: pw * pop, h: ph * pop };
    } else if (state.style === 'broadcast') {
      const baseSz = (showEnd ? 104 : (mainText.length > 9 ? 88 : mainText.length > 6 ? 104 : 138)) * s;
      const fitted = fitFontSize(mainText, baseSz, Math.min(W * 0.62, 620 * s), state.fontWeight, state.font, spacingPx);
      const pw = Math.min(W * 0.9, Math.max(620 * s, fitted.width + 330 * s));
      const ph = Math.max(168 * s, fitted.size * 1.62);
      const rad = Math.max(8 * s, state.cardRadius * s * 0.4);
      ctx.fillStyle = '#0a0a0a';
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, rad);
      ctx.fill();
      ctx.strokeStyle = state.accent;
      ctx.lineWidth = Math.max(2, 3 * s);
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, rad);
      ctx.stroke();
      const blockW = Math.min(190 * s, pw * 0.26);
      const stripH = Math.max(8, 12 * s);
      ctx.save();
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, rad);
      ctx.clip();
      ctx.fillStyle = state.accent;
      ctx.fillRect(-pw / 2, -ph / 2, blockW, ph);
      ctx.globalAlpha = 0.92;
      ctx.fillRect(-pw / 2, ph / 2 - stripH, pw * remainingFrac, stripH);
      ctx.globalAlpha = 1;
      ctx.restore();
      const tag = state.mode === 'countdown' ? 'ON AIR' : state.mode === 'countup' ? 'ELAPSED' : 'TOTAL';
      ctx.save();
      ctx.font = `800 ${Math.round(Math.max(20 * s, blockW * 0.2))}px 'Inter', sans-serif`;
      setLetterSpacing(2 * s);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(tag, -pw / 2 + blockW / 2, 2 * s);
      ctx.restore();
      drawStyledMainText(mainText, pw / 2 - 40 * s, 2 * s, fitted.size, mainColor, s, 'right');
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (pw / 2) * pop, y: cy - (ph / 2) * pop, w: pw * pop, h: ph * pop };
    } else if (state.style === 'neon') {
      const baseSz = (showEnd ? 128 : (mainText.length > 9 ? 96 : mainText.length > 6 ? 118 : 164)) * s;
      const fitted = fitFontSize(mainText, baseSz, Math.min(W * 0.72, 760 * s), state.fontWeight, state.font, spacingPx);
      const pw = Math.min(W * 0.9, Math.max(680 * s, fitted.width + 220 * s));
      const ph = Math.max(230 * s, fitted.size * 1.7);
      const rad = Math.max(16 * s, state.cardRadius * s * 0.6);
      ctx.save();
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, rad);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let ly = -ph / 2 + 12 * s; ly < ph / 2 - 8 * s; ly += 14 * s) {
        ctx.fillRect(-pw / 2, ly, pw, Math.max(1.5, 2 * s));
      }
      ctx.restore();
      ctx.save();
      if (!isChroma) {
        ctx.shadowColor = state.accent;
        ctx.shadowBlur = Math.max(18, state.glowRadius || 36) * s;
      }
      ctx.strokeStyle = state.accent;
      ctx.lineWidth = Math.max(2.5, 4 * s);
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, rad);
      ctx.stroke();
      ctx.stroke();
      ctx.restore();
      const tickLen = 38 * s;
      const tickInset = 14 * s;
      ctx.strokeStyle = state.primary;
      ctx.lineWidth = Math.max(2, 3 * s);
      const cornerAt = (x0, y0, dx, dy) => {
        ctx.beginPath();
        ctx.moveTo(x0 + dx * tickLen, y0);
        ctx.lineTo(x0, y0);
        ctx.lineTo(x0, y0 + dy * tickLen);
        ctx.stroke();
      };
      cornerAt(-pw / 2 + tickInset, -ph / 2 + tickInset, 1, 1);
      cornerAt(pw / 2 - tickInset, -ph / 2 + tickInset, -1, 1);
      cornerAt(-pw / 2 + tickInset, ph / 2 - tickInset, 1, -1);
      cornerAt(pw / 2 - tickInset, ph / 2 - tickInset, -1, -1);
      const trackW = pw * 0.52;
      const trackY = ph / 2 - 30 * s;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      drawRoundedRect(-trackW / 2, trackY, trackW, Math.max(3, 5 * s), 99);
      ctx.fill();
      ctx.fillStyle = state.accent;
      drawRoundedRect(-trackW / 2, trackY, trackW * remainingFrac, Math.max(3, 5 * s), 99);
      ctx.fill();
      drawStyledMainText(mainText, 0, -6 * s, fitted.size, mainColor, s);
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (pw / 2) * pop, y: cy - (ph / 2) * pop, w: pw * pop, h: ph * pop };
    } else if (state.style === 'retro') {
      if (showEnd) {
        const cw = Math.min(W * 0.8, Math.max(420 * s, mainText.length * 102 * s));
        const ch = 236 * s;
        ctx.fillStyle = '#2a1d12';
        ctx.strokeStyle = '#d8b98a';
        ctx.lineWidth = Math.max(3, 4 * s);
        drawRoundedRect(-cw / 2, -ch / 2, cw, ch, Math.max(14 * s, state.cardRadius * s));
        ctx.fill();
        ctx.stroke();
        const fitted = fitFontSize(mainText, 126 * s, cw * 0.86, state.fontWeight, state.font, spacingPx);
        drawStyledMainText(mainText, 0, 4 * s, fitted.size, state.accent, s);
        setLetterSpacing(0);
        bounds = { id: 'main', x: cx - (cw / 2) * pop, y: cy - (ch / 2) * pop, w: cw * pop, h: ch * pop };
      } else {
        const chars = mainText.split('');
        const unitCardW = Math.min(138 * s, (W * 0.84) / Math.max(chars.length, 4));
        const cardW = Math.max(92 * s, unitCardW * 0.94);
        const cardH = Math.min(220 * s, cardW * 1.64);
        const sepW = cardW * 0.34;
        const gap = Math.max(6 * s, cardW * 0.1);
        let totalW = 0;
        for (const ch of chars) totalW += (ch === ':' || ch === '.' || ch === ',') ? sepW : cardW;
        totalW += gap * (chars.length - 1);
        let curX = -totalW / 2;
        const flipProg = Math.min(1, Math.max(0, (t - lastFlipAt) / 0.22));
        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          if (ch === ':' || ch === '.' || ch === ',') {
            ctx.font = `${state.fontWeight} ${Math.round(cardW * 0.92)}px ${state.font}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = state.accent;
            ctx.fillText(ch, curX + sepW / 2, ch === ':' ? -6 * s : cardH * 0.22);
            curX += sepW + gap;
            continue;
          }
          const cardX = curX;
          const cardY = -cardH / 2;
          const changed = flipPrevChars[i] !== undefined && flipPrevChars[i] !== ch && flipProg < 1;
          ctx.fillStyle = '#2b1d11';
          drawRoundedRect(cardX, cardY, cardW, cardH, Math.min(18 * s, cardW * 0.14));
          ctx.fill();
          ctx.strokeStyle = 'rgba(216,185,138,0.55)';
          ctx.lineWidth = Math.max(1.5, 2 * s);
          ctx.stroke();
          ctx.save();
          drawRoundedRect(cardX, cardY, cardW, cardH / 2, Math.min(18 * s, cardW * 0.14));
          ctx.clip();
          ctx.fillStyle = 'rgba(245,217,168,0.07)';
          ctx.fillRect(cardX, cardY, cardW, cardH / 2);
          ctx.restore();
          ctx.save();
          ctx.translate(cardX + cardW / 2, 0);
          if (changed) ctx.scale(1, 0.55 + 0.45 * Math.sin(flipProg * Math.PI * 0.5));
          ctx.font = `${state.fontWeight} ${Math.round(cardW * 1.12)}px ${state.font}`;
          drawStyledMainText(ch, 0, 4 * s, Math.round(cardW * 1.12), state.primary, s);
          ctx.restore();
          ctx.fillStyle = '#170f07';
          ctx.fillRect(cardX + 1, -1.5 * s, cardW - 2, Math.max(2.5, 3 * s));
          curX += cardW + gap;
        }
        bounds = { id: 'main', x: cx - (totalW / 2) * pop, y: cy - (cardH / 2) * pop, w: totalW * pop, h: cardH * pop };
      }
    } else if (state.style === 'glasspill') {
      const baseSz = (showEnd ? 96 : (mainText.length > 9 ? 80 : mainText.length > 6 ? 92 : 114)) * s;
      const fitted = fitFontSize(mainText, baseSz, Math.min(W * 0.76, 720 * s), state.fontWeight, state.font, spacingPx);
      const pw = Math.min(W * 0.9, Math.max(560 * s, fitted.width + 260 * s));
      const ph = Math.max(168 * s, fitted.size * 1.7);
      const grad = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
      grad.addColorStop(0, 'rgba(255,255,255,0.16)');
      grad.addColorStop(1, 'rgba(255,255,255,0.05)');
      ctx.fillStyle = grad;
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.lineWidth = Math.max(2, 2.5 * s);
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = Math.max(1, 1.5 * s);
      ctx.beginPath();
      ctx.moveTo(-pw * 0.32, -ph / 2 + 10 * s);
      ctx.lineTo(pw * 0.32, -ph / 2 + 10 * s);
      ctx.stroke();
      const trackW = pw * 0.44;
      const trackY = ph / 2 - 24 * s;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      drawRoundedRect(-trackW / 2, trackY, trackW, Math.max(3, 5 * s), 99);
      ctx.fill();
      ctx.fillStyle = state.accent;
      drawRoundedRect(-trackW / 2, trackY, trackW * remainingFrac, Math.max(3, 5 * s), 99);
      ctx.fill();
      drawStyledMainText(mainText, 0, -4 * s, fitted.size, mainColor, s);
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (pw / 2) * pop, y: cy - (ph / 2) * pop, w: pw * pop, h: ph * pop };
    } else if (state.style === 'editorial') {
      const baseSz = (showEnd ? 124 : (mainText.length > 9 ? 100 : mainText.length > 6 ? 124 : 172)) * s;
      const fitted = fitFontSize(mainText, baseSz, Math.min(W * 0.82, 900 * s), state.fontWeight, state.font, spacingPx);
      const ruleW = Math.min(W * 0.84, fitted.width + 180 * s);
      const ruleOff = fitted.size * 0.74;
      ctx.strokeStyle = state.accent;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(1.5, 2 * s);
      ctx.beginPath();
      ctx.moveTo(-ruleW / 2, -ruleOff);
      ctx.lineTo(ruleW / 2, -ruleOff);
      ctx.moveTo(-ruleW / 2, ruleOff);
      ctx.lineTo(ruleW / 2, ruleOff);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = state.accent;
      for (const dx of [-ruleW / 2, ruleW / 2]) {
        for (const dy of [-ruleOff, ruleOff]) {
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-5 * s, -5 * s, 10 * s, 10 * s);
          ctx.restore();
        }
      }
      const tag = state.mode === 'countdown' ? 'COUNTDOWN' : state.mode === 'countup' ? 'ELAPSED TIME' : 'TOTAL COUNT';
      ctx.save();
      ctx.font = `600 ${Math.round(20 * s)}px 'Inter', sans-serif`;
      setLetterSpacing(6 * s);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = state.accent;
      ctx.fillText(tag, 0, -ruleOff - 28 * s);
      ctx.restore();
      setLetterSpacing(spacingPx);
      drawStyledMainText(mainText, 0, 6 * s, fitted.size, mainColor, s);
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (ruleW / 2) * pop, y: cy - (fitted.size * 1.05) * pop, w: ruleW * pop, h: fitted.size * 2.1 * pop };
    } else if (state.style === 'scorebug') {
      const baseSz = (showEnd ? 72 : (mainText.length > 9 ? 60 : mainText.length > 6 ? 72 : 94)) * s;
      const fitted = fitFontSize(mainText, baseSz, Math.min(W * 0.52, 560 * s), state.fontWeight, state.font, spacingPx);
      const pw = Math.min(W * 0.72, Math.max(460 * s, fitted.width + 210 * s));
      const ph = Math.max(132 * s, fitted.size * 1.6);
      const rad = Math.max(8 * s, 10 * s);
      ctx.fillStyle = 'rgba(7,7,7,0.92)';
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, rad);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(1.5, 2 * s);
      drawRoundedRect(-pw / 2, -ph / 2, pw, ph, rad);
      ctx.stroke();
      ctx.fillStyle = state.accent;
      ctx.fillRect(-pw / 2, -ph / 2 + 10 * s, Math.max(6, 10 * s), ph - 20 * s);
      const tag = state.mode === 'countdown' ? 'TIMER' : state.mode === 'countup' ? 'ELAPSED' : 'COUNT';
      ctx.save();
      ctx.font = `700 ${Math.round(20 * s)}px 'Inter', sans-serif`;
      setLetterSpacing(4 * s);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = state.accent;
      ctx.fillText(tag, -pw / 2 + 44 * s, -ph / 2 + 32 * s);
      ctx.restore();
      const barX = -pw / 2 + 44 * s;
      const barW = pw - 80 * s;
      const barY = ph / 2 - 20 * s;
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(barX, barY, barW, Math.max(3, 5 * s));
      ctx.fillStyle = state.accent;
      ctx.fillRect(barX, barY, barW * remainingFrac, Math.max(3, 5 * s));
      drawStyledMainText(mainText, pw / 2 - 36 * s, 10 * s, fitted.size, mainColor, s, 'right');
      setLetterSpacing(0);
      bounds = { id: 'main', x: cx - (pw / 2) * pop, y: cy - (ph / 2) * pop, w: pw * pop, h: ph * pop };
    }

    ctx.restore();
    return bounds;
  }

  function drawTextLayer(layer, W, H, s) {
    const raw = (layer.text || '').trim();
    if (!raw) return null;
    const text = layer.uppercase ? raw.toUpperCase() : raw;
    const x = layer.x * W;
    const y = layer.y * H;
    const fSize = Math.max(8, Math.round(layer.fontSize * s));
    const sp = layer.letterSpacing * s;
    const isChroma = state.bgMode === 'chroma';

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.font = `${layer.fontWeight} ${fSize}px ${layer.font}`;
    setLetterSpacing(sp);
    const metrics = ctx.measureText(text);
    const textW = metrics.width;
    const textH = fSize * 1.15;
    const px = layer.bgEnabled ? layer.padX * s : 0;
    const py = layer.bgEnabled ? layer.padY * s : 0;
    const bw = textW + px * 2;
    const bh = textH + py * 2;

    let boxLeft = x - bw / 2;
    if (layer.align === 'left') boxLeft = x;
    else if (layer.align === 'right') boxLeft = x - bw;
    const boxTop = y - bh / 2;

    if (layer.bgEnabled) {
      ctx.fillStyle = hexToRgba(layer.bgColor, layer.bgOpacity);
      drawRoundedRect(boxLeft, boxTop, bw, bh, layer.borderRadius * s);
      ctx.fill();
      if (layer.borderEnabled) {
        ctx.strokeStyle = hexToRgba(layer.borderColor || '#ffffff', 0.2);
        ctx.lineWidth = Math.max(1, 1.5 * s);
        ctx.stroke();
      }
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = layer.align || 'center';
    let tx = x;
    if (layer.bgEnabled && layer.align === 'left') tx = boxLeft + px;
    if (layer.bgEnabled && layer.align === 'right') tx = boxLeft + bw - px;

    if (!isChroma && layer.glowEnabled && layer.glowRadius > 0) {
      ctx.shadowColor = layer.color;
      ctx.shadowBlur = layer.glowRadius * s;
    }
    ctx.fillStyle = layer.color;
    ctx.fillText(text, tx, y + 1 * s);
    setLetterSpacing(0);
    ctx.restore();

    return { id: layer.id, x: boxLeft, y: boxTop, w: bw, h: bh };
  }

  function drawBadgeLayer(layer, t, W, H, s) {
    const raw = (layer.text || '').trim() || 'LIVE';
    const text = layer.uppercase ? raw.toUpperCase() : raw;
    const x = layer.x * W;
    const y = layer.y * H;
    const fSize = Math.max(8, Math.round(layer.fontSize * s));
    const sp = layer.letterSpacing * s;
    const isChroma = state.bgMode === 'chroma';

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.font = `${layer.fontWeight} ${fSize}px ${layer.font}`;
    setLetterSpacing(sp);
    const textW = ctx.measureText(text).width;
    const dotR = Math.max(3, fSize * 0.24);
    const dotGap = Math.max(6, fSize * 0.48);
    const px = layer.padX * s;
    const py = layer.padY * s;
    const bw = px * 2 + dotR * 2 + dotGap + textW;
    const bh = fSize * 1.15 + py * 2;
    const left = x - bw / 2;
    const top = y - bh / 2;
    const rad = layer.borderRadius * s;

    if (layer.pillStyle === 'glass') {
      ctx.fillStyle = hexToRgba(layer.bgColor, Math.min(0.85, layer.bgOpacity));
      drawRoundedRect(left, top, bw, bh, rad);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.lineWidth = Math.max(1, 1.5 * s);
      ctx.stroke();
    } else if (layer.pillStyle === 'solid') {
      ctx.fillStyle = hexToRgba(layer.bgColor, layer.bgOpacity);
      drawRoundedRect(left, top, bw, bh, rad);
      ctx.fill();
    } else if (layer.pillStyle === 'outline') {
      ctx.strokeStyle = hexToRgba(layer.color, 0.72);
      ctx.lineWidth = Math.max(1.5, 2 * s);
      drawRoundedRect(left, top, bw, bh, rad);
      ctx.stroke();
    }

    // Pulsing dot
    const pulse = layer.pulseDot ? (0.45 + 0.55 * Math.abs(Math.sin(t * Math.PI * 1.6))) : 1;
    const dotCx = left + px + dotR;
    if (layer.pulseDot && !isChroma) {
      ctx.save();
      ctx.globalAlpha = layer.opacity * (1 - pulse) * 0.55;
      ctx.fillStyle = layer.dotColor;
      ctx.beginPath();
      ctx.arc(dotCx, y, dotR * (1.2 + (1 - pulse) * 0.9), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    if (!isChroma && layer.glowEnabled && layer.glowRadius > 0) {
      ctx.shadowColor = layer.dotColor;
      ctx.shadowBlur = layer.glowRadius * s;
    }
    ctx.globalAlpha = layer.opacity * (layer.pulseDot ? Math.max(0.6, pulse) : 1);
    ctx.fillStyle = layer.dotColor;
    ctx.beginPath();
    ctx.arc(dotCx, y, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = layer.color;
    ctx.fillText(text, dotCx + dotR + dotGap, y + 1 * s);
    setLetterSpacing(0);
    ctx.restore();

    return { id: layer.id, x: left, y: top, w: bw, h: bh };
  }

  function isLightColor(hex) {
    const h = (hex || '#000000').replace('#', '');
    if (h.length < 6) return false;
    const r = parseInt(h.slice(0, 2), 16) || 0;
    const g = parseInt(h.slice(2, 4), 16) || 0;
    const b = parseInt(h.slice(4, 6), 16) || 0;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 170;
  }

  function renderFrame(t, opts = {}) {
    const clean = Boolean(opts.clean);
    const W = state.width;
    const H = state.height;
    const minDim = Math.min(W, H);
    const s = state.scale * (minDim / 1080);
    const dur = getActiveDurationSec();
    const progress = dur > 0 ? Math.min(1, Math.max(0, t / dur)) : 1;
    const disp = getDisplayText(t);

    drawBackground(W, H);
    const nextBounds = [];

    for (const layer of state.layers) {
      if (!layer.visible) continue;
      let b = null;
      if (layer.type === 'progress') b = drawProgressLayer(layer, t, W, H, s, progress);
      else if (layer.type === 'main') b = drawMainLayer(layer, t, W, H, s, progress, disp);
      else if (layer.type === 'text') b = drawTextLayer(layer, W, H, s);
      else if (layer.type === 'badge') b = drawBadgeLayer(layer, t, W, H, s);
      if (b) nextBounds.push(b);
    }

    layerBounds = nextBounds;

    if (!clean && !exporting) {
      drawSelectionOverlay(W, H, minDim / 1080);
    }
  }

  function drawSelectionOverlay(W, H, pxS) {
    const lw = Math.max(1.5, 2 * pxS);

    // Magnetic center guides while dragging
    if (dragging && (snapGuideX || snapGuideY)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = lw;
      ctx.setLineDash([8 * pxS, 6 * pxS]);
      if (snapGuideX) {
        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W / 2, H);
        ctx.stroke();
      }
      if (snapGuideY) {
        ctx.beginPath();
        ctx.moveTo(0, H / 2);
        ctx.lineTo(W, H / 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!selectedId) return;
    const b = layerBounds.find(x => x.id === selectedId);
    if (!b) return;

    const pad = 8 * pxS;
    const x = b.x - pad;
    const y = b.y - pad;
    const w = b.w + pad * 2;
    const h = b.h + pad * 2;

    const isLightSolid = state.bgMode === 'solid' && isLightColor(state.solidBg);
    ctx.save();
    ctx.strokeStyle = isLightSolid ? 'rgba(0, 0, 0, 0.72)' : 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = lw;
    ctx.setLineDash([7 * pxS, 5 * pxS]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);

    // Corner handles
    const hr = 5 * pxS;
    const corners = [
      [x, y], [x + w, y], [x, y + h], [x + w, y + h]
    ];
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.max(1, 1.5 * pxS);
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Hit testing & direct canvas dragging
  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / Math.max(1, rect.width);
    const sy = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * sx,
      y: (e.clientY - rect.top) * sy
    };
  }

  function hitTest(px, py) {
    const pad = 12 * (Math.min(state.width, state.height) / 1080);
    for (let i = layerBounds.length - 1; i >= 0; i--) {
      const b = layerBounds[i];
      if (px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad) {
        return b.id;
      }
    }
    return null;
  }

  canvas.addEventListener('pointerdown', e => {
    if (exporting) return;
    const p = canvasPoint(e);
    const hit = hitTest(p.x, p.y);
    selectedId = hit;
    if (hit) {
      const layer = getLayer(hit);
      if (layer) {
        canvas.setPointerCapture(e.pointerId);
        dragging = {
          id: hit,
          pointerId: e.pointerId,
          offsetX: p.x - layer.x * state.width,
          offsetY: p.y - layer.y * state.height
        };
        canvas.classList.add('is-dragging');
      }
    }
    syncSelectionUI();
    renderLayerList();
    renderLayerProps();
    renderFrame(elapsed);
  });

  canvas.addEventListener('pointermove', e => {
    if (exporting) return;
    const p = canvasPoint(e);
    if (!dragging) {
      const hit = hitTest(p.x, p.y);
      canvas.classList.toggle('can-grab', Boolean(hit));
      return;
    }
    const layer = getLayer(dragging.id);
    if (!layer) return;
    let nx = (p.x - dragging.offsetX) / state.width;
    let ny = (p.y - dragging.offsetY) / state.height;
    nx = Math.max(0.02, Math.min(0.98, nx));
    ny = Math.max(0.02, Math.min(0.98, ny));

    const snapTol = 0.016;
    snapGuideX = Math.abs(nx - 0.5) < snapTol;
    snapGuideY = Math.abs(ny - 0.5) < snapTol;
    if (snapGuideX) nx = 0.5;
    if (snapGuideY) ny = 0.5;

    layer.x = nx;
    layer.y = ny;
    renderFrame(elapsed);
  });

  function endDrag() {
    if (!dragging) return;
    dragging = null;
    snapGuideX = false;
    snapGuideY = false;
    canvas.classList.remove('is-dragging');
    syncSelectionUI();
    renderLayerProps();
    renderFrame(elapsed);
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Keyboard shortcuts
  window.addEventListener('keydown', e => {
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    const editing = tag === 'input' || tag === 'textarea' || tag === 'select' || (document.activeElement && document.activeElement.isContentEditable);
    if (editing || exporting) return;

    if (e.key === 'Escape' && selectedId) {
      selectedId = null;
      syncSelectionUI();
      renderLayerList();
      renderLayerProps();
      renderFrame(elapsed);
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && selectedId !== 'main') {
      e.preventDefault();
      deleteLayer(selectedId);
      return;
    }
    if (selectedId && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      const layer = getLayer(selectedId);
      if (!layer) return;
      e.preventDefault();
      const step = e.shiftKey ? 0.02 : 0.004;
      if (e.key === 'ArrowLeft') layer.x = Math.max(0.02, layer.x - step);
      if (e.key === 'ArrowRight') layer.x = Math.min(0.98, layer.x + step);
      if (e.key === 'ArrowUp') layer.y = Math.max(0.02, layer.y - step);
      if (e.key === 'ArrowDown') layer.y = Math.min(0.98, layer.y + step);
      renderFrame(elapsed);
      syncSelectionUI();
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (playing) stopPlayback(); else startPlayback();
    }
  });

  // Web Audio
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, dur, type = 'sine', gainMult = 1, dest = null) {
    if (state.sndPreset === 'off' && !dest) return;
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    const peak = Math.max(0.001, state.volume * gainMult * 0.28);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(dest || ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function triggerTick(isUrgent, dest = null) {
    if (state.sndPreset === 'off') return;
    if (state.sndPreset === 'click') {
      playTone(isUrgent ? 1400 : 1050, 0.028, 'triangle', isUrgent ? 1.1 : 0.7, dest);
    } else if (state.sndPreset === 'pulse') {
      playTone(isUrgent ? 220 : 140, isUrgent ? 0.16 : 0.11, 'sine', isUrgent ? 1.25 : 0.85, dest);
    } else {
      playTone(isUrgent ? 880 : 520, isUrgent ? 0.14 : 0.05, isUrgent ? 'triangle' : 'sine', isUrgent ? 1.15 : 0.6, dest);
    }
  }

  function triggerFinish(dest = null) {
    if (state.sndPreset === 'off') return;
    if (state.sndPreset === 'pulse') {
      playTone(261.63, 0.34, 'sine', 1.15, dest);
      setTimeout(() => playTone(392.00, 0.5, 'sine', 1.1, dest), 120);
    } else {
      playTone(659.25, 0.24, 'sine', 1.0, dest);
      setTimeout(() => playTone(987.77, 0.44, 'sine', 1.1, dest), 110);
    }
  }

  function checkAudioCues(t, dest = null) {
    if (state.sndPreset === 'off') return;
    const dur = getActiveDurationSec();
    if (state.mode !== 'countdown') {
      const whole = Math.floor(t);
      if (state.sndTick && whole !== lastTriggeredSec && whole > 0 && t < dur) {
        lastTriggeredSec = whole;
        triggerTick(false, dest);
      }
      if (state.sndFinish && !finishTriggered && t >= dur) {
        finishTriggered = true;
        triggerFinish(dest);
      }
      return;
    }
    const rem = Math.ceil(Math.max(0, dur - t - 0.001));
    if (t < dur && rem !== lastTriggeredSec && rem > 0) {
      lastTriggeredSec = rem;
      if (rem <= 3 && state.sndLast3) triggerTick(true, dest);
      else if (state.sndTick) triggerTick(false, dest);
    }
    if (state.sndFinish && !finishTriggered && t >= dur) {
      finishTriggered = true;
      triggerFinish(dest);
    }
  }

  // Transport & Playback
  function updateReadouts() {
    const total = getTotalSec();
    $('timeReadout').textContent = `${HeliumShell.fmtTime(elapsed)} / ${HeliumShell.fmtTime(total)}`;
    $('scrubber').max = String(total);
    $('scrubber').value = String(Math.min(total, elapsed));
  }

  function stepPreview(ts) {
    if (!playing || exporting) return;
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = (ts - lastFrameTs) / 1000;
    lastFrameTs = ts;
    elapsed += dt;
    const total = getTotalSec();
    checkAudioCues(elapsed, null);
    if (elapsed >= total) {
      elapsed = total;
      renderFrame(elapsed);
      updateReadouts();
      stopPlayback();
      return;
    }
    renderFrame(elapsed);
    updateReadouts();
    rafId = requestAnimationFrame(stepPreview);
  }

  function startPlayback() {
    if (exporting) return;
    if (elapsed >= getTotalSec() - 0.01) {
      elapsed = 0;
      lastTriggeredSec = -1;
      finishTriggered = false;
    }
    playing = true;
    lastFrameTs = 0;
    $('playIcon').textContent = 'pause';
    $('playLabel').textContent = 'Pause';
    rafId = requestAnimationFrame(stepPreview);
  }

  function stopPlayback() {
    playing = false;
    cancelAnimationFrame(rafId);
    $('playIcon').textContent = 'play_arrow';
    $('playLabel').textContent = 'Play';
  }

  function resetPlayback() {
    stopPlayback();
    elapsed = 0;
    lastTriggeredSec = -1;
    finishTriggered = false;
    renderFrame(0);
    updateReadouts();
  }

  // UI Sync Helpers
  function switchTab(name) {
    document.querySelectorAll('#ctrlTabs button').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === name);
    });
    document.querySelectorAll('.tm-pane').forEach(p => {
      p.hidden = p.dataset.pane !== name;
    });
  }

  function syncSelectionUI() {
    const layer = selectedId ? getLayer(selectedId) : null;
    if (!layer) {
      $('selBarLabel').textContent = 'Click any element to select & drag';
      $('selCenterXBtn').hidden = true;
      $('selCenterYBtn').hidden = true;
      $('selEditLayerBtn').hidden = true;
      $('selDeleteBtn').hidden = true;
      $('selHintText').hidden = false;
      return;
    }
    $('selBarLabel').innerHTML = `Selected: <strong>${escapeHtml(layer.name)}</strong> <span class="tabular" style="color:var(--muted);margin-left:4px;">${Math.round(layer.x * 100)}%, ${Math.round(layer.y * 100)}%</span>`;
    $('selCenterXBtn').hidden = false;
    $('selCenterYBtn').hidden = false;
    $('selEditLayerBtn').hidden = false;
    $('selDeleteBtn').hidden = layer.id === 'main';
    $('selHintText').hidden = true;
  }

  function syncBadges() {
    $('badgeRes').textContent = `${state.width}x${state.height}`;
    $('badgeFps').textContent = `${state.fps} fps`;
    $('badgeMode').textContent = MODE_NAMES[state.mode] || state.mode;
    $('badgeStyle').textContent = STYLE_NAMES[state.style] || state.style;
    $('badgeAlpha').hidden = state.bgMode !== 'transparent';
    $('exportAlphaWarn').hidden = !(state.bgMode === 'transparent' && state.fmtPref === 'mp4-ffmpeg');
    updateCodecBadge();
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  // Layers Panel Management
  function addTextLayer() {
    const l = makeTextLayer({ text: 'NEW LABEL', name: 'Text Layer', y: Math.max(0.18, Math.min(0.84, 0.78)) });
    state.layers.push(l);
    selectedId = l.id;
    switchTab('layers');
    renderLayerList();
    renderLayerProps();
    syncSelectionUI();
    renderFrame(elapsed);
  }

  function addBadgeLayer() {
    const l = makeBadgeLayer({ name: 'Live Badge', y: 0.16 });
    state.layers.push(l);
    selectedId = l.id;
    switchTab('layers');
    renderLayerList();
    renderLayerProps();
    syncSelectionUI();
    renderFrame(elapsed);
  }

  function addOrFocusProgressLayer() {
    let p = getLayer('progress');
    if (!p) {
      p = makeProgressLayer({ shape: state.style === 'ring' ? 'ring' : 'bar', x: 0.5, y: state.style === 'ring' ? 0.5 : 0.68 });
      state.layers.unshift(p);
    } else {
      p.visible = true;
    }
    selectedId = p.id;
    switchTab('layers');
    renderLayerList();
    renderLayerProps();
    syncSelectionUI();
    renderFrame(elapsed);
  }

  function deleteLayer(id) {
    if (id === 'main') return;
    state.layers = state.layers.filter(l => l.id !== id);
    if (selectedId === id) selectedId = null;
    renderLayerList();
    renderLayerProps();
    syncSelectionUI();
    renderFrame(elapsed);
  }

  function duplicateLayer(id) {
    const src = getLayer(id);
    if (!src || src.type === 'main' || src.type === 'progress') return;
    const copy = Object.assign({}, src, {
      id: nextId(src.type),
      name: `${src.name} Copy`,
      y: Math.min(0.92, src.y + 0.07)
    });
    state.layers.push(copy);
    selectedId = copy.id;
    renderLayerList();
    renderLayerProps();
    syncSelectionUI();
    renderFrame(elapsed);
  }

  function moveLayer(id, dir) {
    const idx = state.layers.findIndex(l => l.id === id);
    if (idx < 0) return;
    const target = idx + dir;
    if (target < 0 || target >= state.layers.length) return;
    const [item] = state.layers.splice(idx, 1);
    state.layers.splice(target, 0, item);
    renderLayerList();
    renderFrame(elapsed);
  }

  function renderLayerList() {
    const list = $('layerList');
    $('layerCountBadge').textContent = String(state.layers.length);
    list.innerHTML = '';
    // Display topmost layer first in stack UI
    const rev = [...state.layers].reverse();
    for (const l of rev) {
      const icon = l.type === 'main' ? 'timer' : l.type === 'progress' ? 'linear_scale' : l.type === 'badge' ? 'fiber_manual_record' : 'text_fields';
      const item = document.createElement('div');
      item.className = 'tm-layer-item' + (l.id === selectedId ? ' active' : '') + (!l.visible ? ' is-hidden' : '');
      item.innerHTML = `
        <button type="button" class="tm-mini-btn" data-act="vis" title="${l.visible ? 'Hide' : 'Show'}"><span class="ms sm">${l.visible ? 'visibility' : 'visibility_off'}</span></button>
        <span class="ms sm" style="color:var(--muted)">${icon}</span>
        <span class="tm-layer-name">${escapeHtml(l.name)}</span>
        <span class="tm-layer-meta">${l.type}</span>
        <div class="tm-layer-btns">
          <button type="button" class="tm-mini-btn" data-act="up" title="Bring forward"><span class="ms sm">arrow_upward</span></button>
          <button type="button" class="tm-mini-btn" data-act="down" title="Send backward"><span class="ms sm">arrow_downward</span></button>
          ${(l.type === 'text' || l.type === 'badge') ? '<button type="button" class="tm-mini-btn" data-act="dup" title="Duplicate"><span class="ms sm">content_copy</span></button>' : ''}
          ${l.id !== 'main' ? '<button type="button" class="tm-mini-btn danger" data-act="del" title="Delete"><span class="ms sm">delete</span></button>' : ''}
        </div>
      `;
      item.addEventListener('click', e => {
        const btn = e.target.closest('button[data-act]');
        if (btn) {
          e.stopPropagation();
          const act = btn.dataset.act;
          if (act === 'vis') { l.visible = !l.visible; renderLayerList(); renderFrame(elapsed); }
          else if (act === 'up') moveLayer(l.id, 1);
          else if (act === 'down') moveLayer(l.id, -1);
          else if (act === 'dup') duplicateLayer(l.id);
          else if (act === 'del') deleteLayer(l.id);
          return;
        }
        selectedId = l.id;
        renderLayerList();
        renderLayerProps();
        syncSelectionUI();
        renderFrame(elapsed);
      });
      list.appendChild(item);
    }
  }

  function renderLayerProps() {
    const wrap = $('layerPropsWrap');
    const l = selectedId ? getLayer(selectedId) : null;
    if (!l) {
      wrap.innerHTML = `<div class="tm-note">Select a layer above or click directly on the canvas to customize its content, typography, background pill, glow, and position.</div>`;
      return;
    }

    const posHeader = `
      <div class="tm-sec-title"><span>${escapeHtml(l.name)} Properties</span></div>
      <div class="ht-row">
        <button type="button" class="btn btn-xs" id="lpCenterX"><span class="ms sm">center_focus_strong</span>Center X</button>
        <button type="button" class="btn btn-xs" id="lpCenterY"><span class="ms sm">center_focus_strong</span>Center Y</button>
      </div>
    `;

    if (l.type === 'main') {
      wrap.innerHTML = `
        ${posHeader}
        <div class="tm-note">Customize fonts, colors, stroke, glow, card backdrop, and presets for the Main Timer in the <strong>Style</strong> tab.</div>
        <button type="button" class="btn btn-xs" id="lpOpenStyleBtn"><span class="ms sm">palette</span>Open Style Tab</button>
      `;
      bindPosButtons(l);
      $('lpOpenStyleBtn').onclick = () => switchTab('style');
      return;
    }

    if (l.type === 'progress') {
      wrap.innerHTML = `
        ${posHeader}
        <div class="ht-seg" id="lpProgShape">
          <button type="button" class="${l.shape === 'bar' ? 'active' : ''}" data-sh="bar">Linear Bar</button>
          <button type="button" class="${l.shape === 'ring' ? 'active' : ''}" data-sh="ring">Circular Ring</button>
        </div>
        <div class="ht-row">
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>${l.shape === 'ring' ? 'Radius' : 'Width'}</span><span class="tabular" id="lpProgSzVal">${l.shape === 'ring' ? l.radius : l.width}</span></div>
            <input id="lpProgSz" class="ht-range" type="range" min="${l.shape === 'ring' ? 100 : 120}" max="${l.shape === 'ring' ? 480 : 1600}" value="${l.shape === 'ring' ? l.radius : l.width}" />
          </div>
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Thickness</span><span class="tabular" id="lpProgThVal">${l.thickness}px</span></div>
            <input id="lpProgTh" class="ht-range" type="range" min="2" max="48" value="${l.thickness}" />
          </div>
        </div>
        <div class="ht-row">
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Track Opacity</span><span class="tabular" id="lpProgTrVal">${Math.round(l.trackOpacity * 100)}%</span></div>
            <input id="lpProgTr" class="ht-range" type="range" min="0" max="80" value="${Math.round(l.trackOpacity * 100)}" />
          </div>
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Glow</span><span class="tabular" id="lpProgGlVal">${l.glow}px</span></div>
            <input id="lpProgGl" class="ht-range" type="range" min="0" max="60" value="${l.glow}" />
          </div>
        </div>
        <div class="ht-field tm-field-inline">
          <div class="ht-label-row"><span>Direction</span></div>
          <select id="lpProgDir" class="ht-select">
            <option value="sync" ${l.fillMode === 'sync' ? 'selected' : ''}>Sync with mode</option>
            <option value="fill" ${l.fillMode === 'fill' ? 'selected' : ''}>Fill up (0 -&gt; 100%)</option>
            <option value="drain" ${l.fillMode === 'drain' ? 'selected' : ''}>Drain down (100% -&gt; 0)</option>
          </select>
        </div>
        <label class="uiv-glass-check"><input type="checkbox" id="lpProgUseAcc" ${l.useAccent ? 'checked' : ''} /><span class="uiv-glass-mark"></span><span>Link color to Accent</span></label>
        <div class="tm-color-pick" id="lpProgColWrap" ${l.useAccent ? 'hidden' : ''}>
          <input id="lpProgCol" type="color" value="${l.color}" />
          <span id="lpProgColHex">${l.color}</span>
        </div>
        <label class="uiv-switch"><input type="checkbox" id="lpProgRound" ${l.rounded ? 'checked' : ''} /><span class="uiv-switch-slider"></span><span>Rounded ends</span></label>
      `;
      bindPosButtons(l);
      wrap.querySelectorAll('#lpProgShape button').forEach(b => {
        b.onclick = () => {
          l.shape = b.dataset.sh;
          if (l.shape === 'ring') { l.x = 0.5; l.y = 0.5; }
          else { l.x = 0.5; l.y = 0.68; }
          renderLayerProps();
          syncSelectionUI();
          renderFrame(elapsed);
        };
      });
      $('lpProgSz').oninput = e => {
        const v = Number(e.target.value);
        if (l.shape === 'ring') l.radius = v; else l.width = v;
        $('lpProgSzVal').textContent = String(v);
        renderFrame(elapsed);
      };
      $('lpProgTh').oninput = e => { l.thickness = Number(e.target.value); $('lpProgThVal').textContent = `${l.thickness}px`; renderFrame(elapsed); };
      $('lpProgTr').oninput = e => { l.trackOpacity = Number(e.target.value) / 100; $('lpProgTrVal').textContent = `${e.target.value}%`; renderFrame(elapsed); };
      $('lpProgGl').oninput = e => { l.glow = Number(e.target.value); $('lpProgGlVal').textContent = `${l.glow}px`; renderFrame(elapsed); };
      $('lpProgDir').onchange = e => { l.fillMode = e.target.value; renderFrame(elapsed); };
      $('lpProgUseAcc').onchange = e => { l.useAccent = e.target.checked; $('lpProgColWrap').hidden = l.useAccent; renderFrame(elapsed); };
      $('lpProgCol').oninput = e => { l.color = e.target.value; $('lpProgColHex').textContent = l.color; renderFrame(elapsed); };
      $('lpProgRound').onchange = e => { l.rounded = e.target.checked; renderFrame(elapsed); };
      return;
    }

    if (l.type === 'text') {
      wrap.innerHTML = `
        ${posHeader}
        <div class="ht-field tm-field-inline">
          <div class="ht-label-row"><span>Text Content</span></div>
          <input id="lpText" class="ht-input" type="text" value="${escapeHtml(l.text)}" />
        </div>
        <div class="ht-row">
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Font</span></div>
            <select id="lpFont" class="ht-select"></select>
          </div>
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Weight</span></div>
            <select id="lpWeight" class="ht-select">
              <option value="400" ${l.fontWeight === '400' ? 'selected' : ''}>400</option>
              <option value="500" ${l.fontWeight === '500' ? 'selected' : ''}>500</option>
              <option value="600" ${l.fontWeight === '600' ? 'selected' : ''}>600</option>
              <option value="700" ${l.fontWeight === '700' ? 'selected' : ''}>700</option>
              <option value="800" ${l.fontWeight === '800' ? 'selected' : ''}>800</option>
            </select>
          </div>
        </div>
        <div class="ht-row">
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Size</span><span class="tabular" id="lpSizeVal">${l.fontSize}</span></div>
            <input id="lpSize" class="ht-range" type="range" min="14" max="140" value="${l.fontSize}" />
          </div>
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Spacing</span><span class="tabular" id="lpSpVal">${l.letterSpacing}px</span></div>
            <input id="lpSp" class="ht-range" type="range" min="-2" max="24" value="${l.letterSpacing}" />
          </div>
        </div>
        <div class="ht-row">
          <div class="tm-color-pick">
            <input id="lpColor" type="color" value="${l.color}" />
            <span id="lpColorHex">${l.color}</span>
          </div>
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Opacity</span><span class="tabular" id="lpOpVal">${Math.round(l.opacity * 100)}%</span></div>
            <input id="lpOp" class="ht-range" type="range" min="10" max="100" value="${Math.round(l.opacity * 100)}" />
          </div>
        </div>
        <div class="ht-seg" id="lpAlignSeg">
          <button type="button" class="${l.align === 'left' ? 'active' : ''}" data-al="left">Left</button>
          <button type="button" class="${l.align === 'center' ? 'active' : ''}" data-al="center">Center</button>
          <button type="button" class="${l.align === 'right' ? 'active' : ''}" data-al="right">Right</button>
        </div>
        <label class="uiv-glass-check"><input type="checkbox" id="lpUpper" ${l.uppercase ? 'checked' : ''} /><span class="uiv-glass-mark"></span><span>Uppercase</span></label>
        <label class="uiv-switch"><input type="checkbox" id="lpGlowEn" ${l.glowEnabled ? 'checked' : ''} /><span class="uiv-switch-slider"></span><span>Glow / Shadow</span></label>
        <div class="ht-field tm-field-inline" id="lpGlowWrap" ${l.glowEnabled ? '' : 'hidden'}>
          <div class="ht-label-row"><span>Glow Radius</span><span class="tabular" id="lpGlowRVal">${l.glowRadius}px</span></div>
          <input id="lpGlowR" class="ht-range" type="range" min="0" max="60" value="${l.glowRadius}" />
        </div>
        <label class="uiv-switch"><input type="checkbox" id="lpBgEn" ${l.bgEnabled ? 'checked' : ''} /><span class="uiv-switch-slider"></span><span>Pill / Box Background</span></label>
        <div id="lpBgWrap" style="display:flex;flex-direction:column;gap:8px;" ${l.bgEnabled ? '' : 'hidden'}>
          <div class="ht-row">
            <div class="tm-color-pick">
              <input id="lpBgCol" type="color" value="${l.bgColor}" />
              <span id="lpBgColHex">${l.bgColor}</span>
            </div>
            <div class="ht-field tm-field-inline">
              <div class="ht-label-row"><span>BG Opacity</span><span class="tabular" id="lpBgOpVal">${Math.round(l.bgOpacity * 100)}%</span></div>
              <input id="lpBgOp" class="ht-range" type="range" min="0" max="100" value="${Math.round(l.bgOpacity * 100)}" />
            </div>
          </div>
          <div class="ht-row-3">
            <div class="ht-field tm-field-inline">
              <div class="ht-label-row"><span>Pad X</span></div>
              <input id="lpPadX" class="ht-range" type="range" min="0" max="80" value="${l.padX}" />
            </div>
            <div class="ht-field tm-field-inline">
              <div class="ht-label-row"><span>Pad Y</span></div>
              <input id="lpPadY" class="ht-range" type="range" min="0" max="48" value="${l.padY}" />
            </div>
            <div class="ht-field tm-field-inline">
              <div class="ht-label-row"><span>Radius</span></div>
              <input id="lpRad" class="ht-range" type="range" min="0" max="80" value="${l.borderRadius}" />
            </div>
          </div>
          <label class="uiv-glass-check"><input type="checkbox" id="lpBorderEn" ${l.borderEnabled ? 'checked' : ''} /><span class="uiv-glass-mark"></span><span>1px hairline border</span></label>
        </div>
      `;
      bindPosButtons(l);
      populateFontSelect($('lpFont'), l.font);
      $('lpText').oninput = e => {
        l.text = e.target.value;
        l.name = e.target.value.trim().slice(0, 18) || 'Text Layer';
        renderLayerList();
        renderFrame(elapsed);
      };
      $('lpFont').onchange = e => {
        l.font = e.target.value;
        if (document.fonts && document.fonts.load) document.fonts.load(`${l.fontWeight} 40px ${l.font}`).finally(() => renderFrame(elapsed));
        else renderFrame(elapsed);
      };
      $('lpWeight').onchange = e => { l.fontWeight = e.target.value; renderFrame(elapsed); };
      $('lpSize').oninput = e => { l.fontSize = Number(e.target.value); $('lpSizeVal').textContent = String(l.fontSize); renderFrame(elapsed); };
      $('lpSp').oninput = e => { l.letterSpacing = Number(e.target.value); $('lpSpVal').textContent = `${l.letterSpacing}px`; renderFrame(elapsed); };
      $('lpColor').oninput = e => { l.color = e.target.value; $('lpColorHex').textContent = l.color; renderFrame(elapsed); };
      $('lpOp').oninput = e => { l.opacity = Number(e.target.value) / 100; $('lpOpVal').textContent = `${e.target.value}%`; renderFrame(elapsed); };
      wrap.querySelectorAll('#lpAlignSeg button').forEach(b => {
        b.onclick = () => {
          l.align = b.dataset.al;
          wrap.querySelectorAll('#lpAlignSeg button').forEach(x => x.classList.toggle('active', x === b));
          renderFrame(elapsed);
        };
      });
      $('lpUpper').onchange = e => { l.uppercase = e.target.checked; renderFrame(elapsed); };
      $('lpGlowEn').onchange = e => { l.glowEnabled = e.target.checked; $('lpGlowWrap').hidden = !l.glowEnabled; renderFrame(elapsed); };
      $('lpGlowR').oninput = e => { l.glowRadius = Number(e.target.value); $('lpGlowRVal').textContent = `${l.glowRadius}px`; renderFrame(elapsed); };
      $('lpBgEn').onchange = e => { l.bgEnabled = e.target.checked; $('lpBgWrap').hidden = !l.bgEnabled; renderFrame(elapsed); };
      $('lpBgCol').oninput = e => { l.bgColor = e.target.value; $('lpBgColHex').textContent = l.bgColor; renderFrame(elapsed); };
      $('lpBgOp').oninput = e => { l.bgOpacity = Number(e.target.value) / 100; $('lpBgOpVal').textContent = `${e.target.value}%`; renderFrame(elapsed); };
      $('lpPadX').oninput = e => { l.padX = Number(e.target.value); renderFrame(elapsed); };
      $('lpPadY').oninput = e => { l.padY = Number(e.target.value); renderFrame(elapsed); };
      $('lpRad').oninput = e => { l.borderRadius = Number(e.target.value); renderFrame(elapsed); };
      $('lpBorderEn').onchange = e => { l.borderEnabled = e.target.checked; renderFrame(elapsed); };
      return;
    }

    if (l.type === 'badge') {
      wrap.innerHTML = `
        ${posHeader}
        <div class="ht-field tm-field-inline">
          <div class="ht-label-row"><span>Badge Text</span></div>
          <input id="lpBText" class="ht-input" type="text" value="${escapeHtml(l.text)}" placeholder="LIVE, STARTING SOON, GOAL" />
        </div>
        <div class="ht-row">
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Pill Style</span></div>
            <select id="lpBStyle" class="ht-select">
              <option value="glass" ${l.pillStyle === 'glass' ? 'selected' : ''}>Glass</option>
              <option value="solid" ${l.pillStyle === 'solid' ? 'selected' : ''}>Solid</option>
              <option value="outline" ${l.pillStyle === 'outline' ? 'selected' : ''}>Outline</option>
              <option value="minimal" ${l.pillStyle === 'minimal' ? 'selected' : ''}>Minimal (Dot + Text)</option>
            </select>
          </div>
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Font</span></div>
            <select id="lpBFont" class="ht-select"></select>
          </div>
        </div>
        <div class="ht-row">
          <div>
            <div class="ht-label-row" style="margin-bottom:4px;"><span>Dot Color</span></div>
            <div class="tm-color-pick">
              <input id="lpBDot" type="color" value="${l.dotColor}" />
              <span id="lpBDotHex">${l.dotColor}</span>
            </div>
          </div>
          <div>
            <div class="ht-label-row" style="margin-bottom:4px;"><span>Text Color</span></div>
            <div class="tm-color-pick">
              <input id="lpBCol" type="color" value="${l.color}" />
              <span id="lpBColHex">${l.color}</span>
            </div>
          </div>
        </div>
        <div class="ht-row">
          <div>
            <div class="ht-label-row" style="margin-bottom:4px;"><span>Pill BG</span></div>
            <div class="tm-color-pick">
              <input id="lpBBg" type="color" value="${l.bgColor}" />
              <span id="lpBBgHex">${l.bgColor}</span>
            </div>
          </div>
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Size</span><span class="tabular" id="lpBSzVal">${l.fontSize}</span></div>
            <input id="lpBSz" class="ht-range" type="range" min="14" max="72" value="${l.fontSize}" />
          </div>
        </div>
        <div class="ht-row">
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>BG Opacity</span><span class="tabular" id="lpBOpVal">${Math.round(l.bgOpacity * 100)}%</span></div>
            <input id="lpBOp" class="ht-range" type="range" min="0" max="100" value="${Math.round(l.bgOpacity * 100)}" />
          </div>
          <div class="ht-field tm-field-inline">
            <div class="ht-label-row"><span>Spacing</span><span class="tabular" id="lpBSpVal">${l.letterSpacing}px</span></div>
            <input id="lpBSp" class="ht-range" type="range" min="0" max="16" value="${l.letterSpacing}" />
          </div>
        </div>
        <label class="uiv-switch"><input type="checkbox" id="lpBPulse" ${l.pulseDot ? 'checked' : ''} /><span class="uiv-switch-slider"></span><span>Animated pulsing dot</span></label>
        <label class="uiv-glass-check"><input type="checkbox" id="lpBUpper" ${l.uppercase ? 'checked' : ''} /><span class="uiv-glass-mark"></span><span>Uppercase</span></label>
        <label class="uiv-glass-check"><input type="checkbox" id="lpBGlow" ${l.glowEnabled ? 'checked' : ''} /><span class="uiv-glass-mark"></span><span>Dot glow</span></label>
      `;
      bindPosButtons(l);
      populateFontSelect($('lpBFont'), l.font);
      $('lpBText').oninput = e => {
        l.text = e.target.value;
        l.name = e.target.value.trim().slice(0, 18) || 'Live Badge';
        renderLayerList();
        renderFrame(elapsed);
      };
      $('lpBStyle').onchange = e => { l.pillStyle = e.target.value; renderFrame(elapsed); };
      $('lpBFont').onchange = e => { l.font = e.target.value; renderFrame(elapsed); };
      $('lpBDot').oninput = e => { l.dotColor = e.target.value; $('lpBDotHex').textContent = l.dotColor; renderFrame(elapsed); };
      $('lpBCol').oninput = e => { l.color = e.target.value; $('lpBColHex').textContent = l.color; renderFrame(elapsed); };
      $('lpBBg').oninput = e => { l.bgColor = e.target.value; $('lpBBgHex').textContent = l.bgColor; renderFrame(elapsed); };
      $('lpBSz').oninput = e => { l.fontSize = Number(e.target.value); $('lpBSzVal').textContent = String(l.fontSize); renderFrame(elapsed); };
      $('lpBOp').oninput = e => { l.bgOpacity = Number(e.target.value) / 100; $('lpBOpVal').textContent = `${e.target.value}%`; renderFrame(elapsed); };
      $('lpBSp').oninput = e => { l.letterSpacing = Number(e.target.value); $('lpBSpVal').textContent = `${l.letterSpacing}px`; renderFrame(elapsed); };
      $('lpBPulse').onchange = e => { l.pulseDot = e.target.checked; renderFrame(elapsed); };
      $('lpBUpper').onchange = e => { l.uppercase = e.target.checked; renderFrame(elapsed); };
      $('lpBGlow').onchange = e => { l.glowEnabled = e.target.checked; renderFrame(elapsed); };
    }
  }

  function bindPosButtons(layer) {
    $('lpCenterX').onclick = () => { layer.x = 0.5; syncSelectionUI(); renderFrame(elapsed); };
    $('lpCenterY').onclick = () => { layer.y = 0.5; syncSelectionUI(); renderFrame(elapsed); };
  }

  // Export & Codecs
  function pickRecorderMime() {
    if (typeof MediaRecorder === 'undefined') return null;
    const wantAlpha = state.bgMode === 'transparent';
    let candidates;
    if (state.fmtPref === 'webm-vp9' || (state.fmtPref === 'auto' && wantAlpha)) {
      candidates = [
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp9', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' }
      ];
    } else if (state.fmtPref === 'webm' || state.fmtPref === 'mp4-ffmpeg') {
      candidates = [
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' }
      ];
    } else {
      candidates = [
        { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4', ext: 'mp4' },
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' }
      ];
    }
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mime)) return c;
    }
    return { mime: '', ext: 'webm' };
  }

  function updateCodecBadge() {
    const c = pickRecorderMime();
    if (!c) {
      $('codecInfo').textContent = 'MediaRecorder unavailable';
      return;
    }
    if (state.fmtPref === 'mp4-ffmpeg') {
      $('codecInfo').textContent = `Capture WebM -> FFmpeg H.264 (.mp4)`;
      return;
    }
    const alphaTag = (state.bgMode === 'transparent' && (c.mime || '').includes('vp9')) ? ' [Alpha]' : '';
    $('codecInfo').textContent = `${c.mime || 'Browser default'} (.${c.ext})${alphaTag}`;
  }

  async function transcodeToMp4(webmBlob) {
    if (!window.HeliumFFmpeg) throw new Error('FFmpeg helper not loaded.');
    $('exportStatus').textContent = 'Loading FFmpeg.wasm...';
    const ff = await window.HeliumFFmpeg.getFFmpeg({
      onStatus: msg => { $('exportStatus').textContent = msg; },
      onProgress: p => {
        const pct = Math.min(100, Math.round(p * 100));
        $('exportPct').textContent = `${pct}%`;
        $('exportFill').style.width = `${pct}%`;
      }
    });
    const inName = 'timer_in.webm';
    const outName = 'timer_out.mp4';
    await window.HeliumFFmpeg.writeFile(ff, inName, webmBlob);
    $('exportStatus').textContent = 'Transcoding H.264 MP4...';
    await ff.exec([
      '-i', inName,
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-preset', 'veryfast',
      '-crf', '20',
      '-c:a', 'aac',
      '-b:a', '160k',
      '-movflags', '+faststart',
      outName
    ]);
    const data = await ff.readFile(outName);
    await window.HeliumFFmpeg.safeDelete(ff, inName);
    await window.HeliumFFmpeg.safeDelete(ff, outName);
    return new Blob([data.buffer], { type: 'video/mp4' });
  }

  async function exportVideo() {
    if (exporting) return;
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      HeliumShell.toast('Video export requires a modern browser with MediaRecorder.', true);
      return;
    }
    stopPlayback();
    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    const chosen = pickRecorderMime();
    const total = getTotalSec();
    exporting = true;
    cancelExport = false;
    elapsed = 0;
    lastTriggeredSec = -1;
    finishTriggered = false;

    $('exportBtn').disabled = true;
    $('exportBtnSide').disabled = true;
    $('cancelExportBtn').hidden = false;
    $('exportProg').hidden = false;
    $('exportStatus').textContent = `Recording ${state.width}x${state.height} @ ${state.fps}fps...`;
    $('exportPct').textContent = '0%';
    $('exportFill').style.width = '0%';

    renderFrame(0, { clean: true });
    const canvasStream = canvas.captureStream(state.fps);
    const tracks = [...canvasStream.getVideoTracks()];

    const wantAudio = state.sndPreset !== 'off' && (state.sndTick || state.sndLast3 || state.sndFinish);
    if (wantAudio) {
      const ac = ensureAudio();
      if (ac) {
        exportAudioDest = ac.createMediaStreamDestination();
        tracks.push(...exportAudioDest.stream.getAudioTracks());
      }
    }

    const mixedStream = new MediaStream(tracks);
    const opts = chosen && chosen.mime ? { mimeType: chosen.mime, videoBitsPerSecond: state.fps === 60 ? 12_000_000 : 8_000_000 } : {};
    let recorder;
    try {
      recorder = new MediaRecorder(mixedStream, opts);
    } catch {
      recorder = new MediaRecorder(mixedStream);
    }

    const chunks = [];
    recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    const donePromise = new Promise(resolve => { recorder.onstop = () => resolve(); });

    const startPerf = performance.now();
    const frameInterval = 1000 / state.fps;
    let lastDrawPerf = startPerf - frameInterval;
    recorder.start(250);

    await new Promise(resolve => {
      function tick(now) {
        if (cancelExport) { resolve(); return; }
        const t = (now - startPerf) / 1000;
        if (now - lastDrawPerf >= frameInterval - 1 || t >= total) {
          lastDrawPerf = now;
          elapsed = Math.min(total, t);
          renderFrame(elapsed, { clean: true });
          checkAudioCues(elapsed, exportAudioDest);
          const pct = Math.min(100, Math.round((elapsed / total) * 100));
          $('exportPct').textContent = `${pct}%`;
          $('exportFill').style.width = `${pct}%`;
          $('timeReadout').textContent = `${HeliumShell.fmtTime(elapsed)} / ${HeliumShell.fmtTime(total)}`;
          $('scrubber').value = String(elapsed);
        }
        if (t >= total) { resolve(); return; }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });

    recorder.stop();
    await donePromise;
    mixedStream.getTracks().forEach(tr => tr.stop());
    exportAudioDest = null;

    let finalBlob = new Blob(chunks, { type: chosen && chosen.mime ? chosen.mime : 'video/webm' });
    let extOut = chosen ? chosen.ext : 'webm';

    if (!cancelExport && state.fmtPref === 'mp4-ffmpeg') {
      try {
        finalBlob = await transcodeToMp4(finalBlob);
        extOut = 'mp4';
      } catch (err) {
        HeliumShell.toast(`MP4 transcode failed (${err.message || err}). Saved WebM instead.`, true);
      }
    }

    exporting = false;
    $('exportBtn').disabled = false;
    $('exportBtnSide').disabled = false;
    $('cancelExportBtn').hidden = true;
    $('exportProg').hidden = true;

    if (cancelExport) {
      HeliumShell.toast('Export cancelled.');
      resetPlayback();
      return;
    }

    const alphaSuffix = state.bgMode === 'transparent' && extOut === 'webm' ? '-alpha' : '';
    const name = `helium-${state.mode}-${state.style}${alphaSuffix}-${state.width}x${state.height}.${extOut}`;
    HeliumShell.saveBlob(finalBlob, name);
    HeliumShell.toast(`Exported ${name} (${HeliumShell.fmtBytes(finalBlob.size)})`);
    renderFrame(elapsed);
  }

  function saveSnapshotPng() {
    renderFrame(elapsed, { clean: true });
    canvas.toBlob(blob => {
      renderFrame(elapsed);
      if (!blob) return;
      const alphaTag = state.bgMode === 'transparent' ? '-alpha' : '';
      HeliumShell.saveBlob(blob, `helium-${state.mode}-${state.style}${alphaTag}.png`);
      HeliumShell.toast(state.bgMode === 'transparent' ? 'Saved transparent PNG snapshot' : 'Saved snapshot PNG');
    }, 'image/png');
  }

  // Event Wiring: Tabs
  document.querySelectorAll('#ctrlTabs button').forEach(btn => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  // Mode Segmented Control
  document.querySelectorAll('#modeSeg button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#modeSeg button').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      state.mode = btn.dataset.mode;
      $('modeCountdownPane').hidden = state.mode !== 'countdown';
      $('modeCountupPane').hidden = state.mode !== 'countup';
      $('modeCounterPane').hidden = state.mode !== 'counter';
      if (state.mode === 'counter' && $('endText').value === 'LIVE NOW') {
        state.endText = '';
        $('endText').value = '';
      } else if (state.mode === 'countdown' && $('endText').value === '') {
        state.endText = 'LIVE NOW';
        $('endText').value = 'LIVE NOW';
      }
      syncBadges();
      resetPlayback();
    };
  });

  // Countdown inputs
  function syncCountdownInputs() {
    const h = Math.max(0, Math.min(99, parseInt($('cdHr').value, 10) || 0));
    const m = Math.max(0, Math.min(59, parseInt($('cdMin').value, 10) || 0));
    const s = Math.max(0, Math.min(59, parseInt($('cdSec').value, 10) || 0));
    state.cdDurationSec = Math.max(1, h * 3600 + m * 60 + s);
    $('cdSummary').textContent = fmtHMS(state.cdDurationSec);
    resetPlayback();
  }
  ['cdHr', 'cdMin', 'cdSec'].forEach(id => { $(id).onchange = syncCountdownInputs; });
  document.querySelectorAll('[data-cd]').forEach(btn => {
    btn.onclick = () => {
      const s = Number(btn.dataset.cd);
      $('cdHr').value = String(Math.floor(s / 3600));
      $('cdMin').value = String(Math.floor((s % 3600) / 60));
      $('cdSec').value = String(s % 60);
      syncCountdownInputs();
    };
  });
  $('cdShowMs').onchange = e => { state.cdShowMs = e.target.checked; renderFrame(elapsed); };

  // Count-Up inputs
  function syncCountupInputs() {
    const sh = Math.max(0, Math.min(99, parseInt($('cuStartHr').value, 10) || 0));
    const sm = Math.max(0, Math.min(59, parseInt($('cuStartMin').value, 10) || 0));
    const ss = Math.max(0, Math.min(59, parseInt($('cuStartSec').value, 10) || 0));
    const eh = Math.max(0, Math.min(99, parseInt($('cuEndHr').value, 10) || 0));
    const em = Math.max(0, Math.min(59, parseInt($('cuEndMin').value, 10) || 0));
    const es = Math.max(0, Math.min(59, parseInt($('cuEndSec').value, 10) || 0));
    state.cuStartSec = sh * 3600 + sm * 60 + ss;
    state.cuEndSec = eh * 3600 + em * 60 + es;
    if (state.cuEndSec === state.cuStartSec) state.cuEndSec = state.cuStartSec + 10;
    $('cuSummary').textContent = fmtHMS(Math.abs(state.cuEndSec - state.cuStartSec));
    resetPlayback();
  }
  ['cuStartHr', 'cuStartMin', 'cuStartSec', 'cuEndHr', 'cuEndMin', 'cuEndSec'].forEach(id => { $(id).onchange = syncCountupInputs; });
  document.querySelectorAll('[data-cu]').forEach(btn => {
    btn.onclick = () => {
      const target = state.cuStartSec + Number(btn.dataset.cu);
      $('cuEndHr').value = String(Math.floor(target / 3600));
      $('cuEndMin').value = String(Math.floor((target % 3600) / 60));
      $('cuEndSec').value = String(target % 60);
      syncCountupInputs();
    };
  });
  $('cuShowMs').onchange = e => { state.cuShowMs = e.target.checked; renderFrame(elapsed); };

  // Counter inputs
  $('cntStart').oninput = e => { state.cntStart = Number(e.target.value) || 0; renderFrame(elapsed); };
  $('cntEnd').oninput = e => { state.cntEnd = Number(e.target.value) || 0; renderFrame(elapsed); };
  $('cntPrefix').oninput = e => { state.cntPrefix = e.target.value; renderFrame(elapsed); };
  $('cntSuffix').oninput = e => { state.cntSuffix = e.target.value; renderFrame(elapsed); };
  $('cntDur').onchange = e => { state.cntDurationSec = Math.max(0.5, Math.min(120, Number(e.target.value) || 4)); resetPlayback(); };
  $('cntDecimals').onchange = e => { state.cntDecimals = Number(e.target.value) || 0; renderFrame(elapsed); };
  $('cntEase').onchange = e => { state.cntEase = e.target.value; renderFrame(elapsed); };
  $('cntCommas').onchange = e => { state.cntCommas = e.target.checked; renderFrame(elapsed); };
  document.querySelectorAll('[data-cnt]').forEach(btn => {
    btn.onclick = () => {
      const [s, e, pre, suf, dec] = btn.dataset.cnt.split(',');
      state.cntStart = Number(s);
      state.cntEnd = Number(e);
      state.cntPrefix = pre || '';
      state.cntSuffix = suf || '';
      state.cntDecimals = Number(dec) || 0;
      $('cntStart').value = String(state.cntStart);
      $('cntEnd').value = String(state.cntEnd);
      $('cntPrefix').value = state.cntPrefix;
      $('cntSuffix').value = state.cntSuffix;
      $('cntDecimals').value = String(state.cntDecimals);
      resetPlayback();
    };
  });

  // Finish & Audio
  $('endText').oninput = e => { state.endText = e.target.value; renderFrame(elapsed); };
  $('holdRange').oninput = e => {
    state.holdSec = Number(e.target.value);
    $('holdVal').textContent = `${state.holdSec.toFixed(1)}s`;
    updateReadouts();
    renderFrame(elapsed);
  };
  $('sndPreset').onchange = e => { state.sndPreset = e.target.value; };
  $('sndTick').onchange = e => { state.sndTick = e.target.checked; };
  $('sndLast3').onchange = e => { state.sndLast3 = e.target.checked; };
  $('sndFinish').onchange = e => { state.sndFinish = e.target.checked; };
  $('volRange').oninput = e => { state.volume = Number(e.target.value) / 100; $('volVal').textContent = `${e.target.value}%`; };
  $('testAudioBtn').onclick = () => {
    if (state.sndPreset === 'off') {
      HeliumShell.toast('Cue Sound is currently Off in the Mode tab.');
      return;
    }
    triggerTick(true, null);
    setTimeout(() => triggerFinish(null), 260);
  };

  // Visual Style Presets
  function applyTimerStyleSideEffects(style) {
    const p = getLayer('progress');
    if (!p) return;
    if (style === 'ring') {
      p.shape = 'ring'; p.x = 0.5; p.y = 0.5; p.radius = 290; p.thickness = 16; p.glow = 24;
    } else if (style === 'oled') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.67; p.width = 680; p.thickness = 6; p.glow = 0;
    } else if (style === 'glass') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.72; p.width = 560; p.thickness = 6; p.glow = 12;
    } else if (style === 'broadcast') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.72; p.width = 760; p.thickness = 10; p.glow = 6;
    } else if (style === 'neon') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.72; p.width = 720; p.thickness = 8; p.glow = 30;
    } else if (style === 'retro') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.72; p.width = 640; p.thickness = 14; p.glow = 4;
    } else if (style === 'glasspill') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.7; p.width = 600; p.thickness = 8; p.glow = 10;
    } else if (style === 'editorial') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.7; p.width = 620; p.thickness = 4; p.glow = 0;
    } else if (style === 'scorebug') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.78; p.width = 520; p.thickness = 8; p.glow = 8;
    } else if (style === 'pill' || style === 'flip' || style === 'brutal') {
      p.shape = 'bar'; p.x = 0.5; p.y = 0.72; p.width = 640; p.thickness = 8; p.glow = 10;
    }
  }

  document.querySelectorAll('#styleGrid .tm-style-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#styleGrid .tm-style-btn').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      state.style = btn.dataset.style;
      document.querySelectorAll('#lookGrid .tm-look').forEach(x => x.classList.remove('active'));
      applyTimerStyleSideEffects(state.style);
      syncBadges();
      if (selectedId === 'progress') renderLayerProps();
      renderFrame(elapsed);
    };
  });

  // One-click looks (full combos: style + colors + background + font + FX)
  const TIMER_LOOKS = {
    broadcastRed: { style: 'broadcast', primary: '#ffffff', accent: '#ef4444', bgMode: 'black', font: "'Inter', sans-serif", fontWeight: '800', glowRadius: 0, glowIntensity: 0.6, strokeWidth: 0, scale: 1, digitSpacing: 0 },
    neonCyber: { style: 'neon', primary: '#e6fbff', accent: '#22d3ee', bgMode: 'gradient', gradA: '#020617', gradB: '#2b1055', gradAngle: 135, gradType: 'linear', font: "'JetBrains Mono', monospace", fontWeight: '700', glowRadius: 42, glowIntensity: 0.9, strokeWidth: 0, scale: 1, digitSpacing: 2 },
    glassPill: { style: 'glasspill', primary: '#ffffff', accent: '#7dd3fc', bgMode: 'transparent', font: "'Outfit', sans-serif", fontWeight: '700', glowRadius: 14, glowIntensity: 0.4, strokeWidth: 0, scale: 1, digitSpacing: 0 },
    editorialSerif: { style: 'editorial', primary: '#f3ead8', accent: '#c8a96a', bgMode: 'solid', solidBg: '#121110', font: "'Playfair Display', serif", fontWeight: '700', glowRadius: 0, glowIntensity: 0.6, strokeWidth: 0, scale: 1, digitSpacing: 1 },
    retroFlip: { style: 'retro', primary: '#f5d9a8', accent: '#f59e0b', bgMode: 'gradient', gradA: '#1c1206', gradB: '#3a2410', gradAngle: 150, gradType: 'linear', font: "'Bebas Neue', sans-serif", fontWeight: '400', glowRadius: 0, glowIntensity: 0.6, strokeWidth: 0, scale: 1, digitSpacing: 3 },
    oledMinimal: { style: 'oled', primary: '#ffffff', accent: '#f59e0b', bgMode: 'black', font: "'Bricolage Grotesque', sans-serif", fontWeight: '800', glowRadius: 0, glowIntensity: 0.6, strokeWidth: 0, scale: 1, digitSpacing: 0 },
    studioGlass: { style: 'glass', primary: '#ffffff', accent: '#a5b4fc', bgMode: 'black', font: "'Space Grotesk', sans-serif", fontWeight: '700', glowRadius: 8, glowIntensity: 0.5, strokeWidth: 0, scale: 1, digitSpacing: 0 },
    scoreBug: { style: 'scorebug', primary: '#ffffff', accent: '#22c55e', bgMode: 'black', font: "'Space Grotesk', sans-serif", fontWeight: '700', glowRadius: 6, glowIntensity: 0.5, strokeWidth: 0, scale: 1, digitSpacing: 1 }
  };

  function applyTimerLook(name) {
    const look = TIMER_LOOKS[name];
    if (!look) return;
    Object.assign(state, look);
    applyTimerStyleSideEffects(state.style);
    syncTimerUI();
    document.querySelectorAll('#lookGrid .tm-look').forEach(b => b.classList.toggle('active', b.dataset.look === name));
    resetPlayback();
  }

  document.querySelectorAll('#lookGrid .tm-look').forEach(btn => {
    btn.onclick = () => applyTimerLook(btn.dataset.look);
  });

  // Push current state into every inspector control (used by looks and AI apply)
  function syncTimerUI() {
    if (selectedId && !getLayer(selectedId)) selectedId = null;
    document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('active', b.dataset.mode === state.mode));
    $('modeCountdownPane').hidden = state.mode !== 'countdown';
    $('modeCountupPane').hidden = state.mode !== 'countup';
    $('modeCounterPane').hidden = state.mode !== 'counter';
    const cdH = Math.floor(state.cdDurationSec / 3600);
    const cdM = Math.floor((state.cdDurationSec % 3600) / 60);
    const cdS = Math.round(state.cdDurationSec % 60);
    $('cdHr').value = String(cdH);
    $('cdMin').value = String(cdM);
    $('cdSec').value = String(cdS);
    $('cdSummary').textContent = fmtHMS(state.cdDurationSec);
    $('cdShowMs').checked = Boolean(state.cdShowMs);
    const setHMS = (pre, sec) => {
      const v = Math.max(0, Math.round(sec || 0));
      $(`${pre}Hr`).value = String(Math.floor(v / 3600));
      $(`${pre}Min`).value = String(Math.floor((v % 3600) / 60));
      $(`${pre}Sec`).value = String(v % 60);
    };
    setHMS('cuStart', state.cuStartSec);
    setHMS('cuEnd', state.cuEndSec);
    $('cuSummary').textContent = fmtHMS(Math.abs(state.cuEndSec - state.cuStartSec));
    $('cuShowMs').checked = Boolean(state.cuShowMs);
    $('cntStart').value = String(state.cntStart);
    $('cntEnd').value = String(state.cntEnd);
    $('cntPrefix').value = state.cntPrefix || '';
    $('cntSuffix').value = state.cntSuffix || '';
    $('cntDur').value = String(state.cntDurationSec);
    $('cntDecimals').value = String(state.cntDecimals);
    $('cntEase').value = state.cntEase;
    $('cntCommas').checked = Boolean(state.cntCommas);
    $('endText').value = state.endText || '';
    $('holdRange').value = String(state.holdSec);
    $('holdVal').textContent = `${Number(state.holdSec).toFixed(1)}s`;
    $('sndPreset').value = state.sndPreset;
    $('sndTick').checked = Boolean(state.sndTick);
    $('sndLast3').checked = Boolean(state.sndLast3);
    $('sndFinish').checked = Boolean(state.sndFinish);
    const volPct = Math.round(state.volume * 100);
    $('volRange').value = String(volPct);
    $('volVal').textContent = `${volPct}%`;
    document.querySelectorAll('#styleGrid .tm-style-btn').forEach(b => b.classList.toggle('active', b.dataset.style === state.style));
    populateFontSelect($('fontSelect'), state.font);
    $('mainWeight').value = String(state.fontWeight);
    $('spacingRange').value = String(state.digitSpacing);
    $('spacingVal').textContent = `${state.digitSpacing}px`;
    const scalePct = Math.round(state.scale * 100);
    $('scaleRange').value = String(scalePct);
    $('scaleVal').textContent = `${scalePct}%`;
    $('primaryColor').value = state.primary;
    $('primaryHex').textContent = state.primary;
    $('accentColor').value = state.accent;
    $('accentHex').textContent = state.accent;
    $('strokeWRange').value = String(state.strokeWidth);
    $('strokeWVal').textContent = `${state.strokeWidth}px`;
    $('strokeColor').value = state.strokeColor;
    $('strokeHex').textContent = state.strokeColor;
    $('glowRRange').value = String(state.glowRadius);
    $('glowRVal').textContent = `${state.glowRadius}px`;
    const glowPct = Math.round(state.glowIntensity * 100);
    $('glowIRange').value = String(glowPct);
    $('glowIVal').textContent = `${glowPct}%`;
    $('cardEnabled').checked = Boolean(state.cardEnabled);
    const cardOpPct = Math.round(state.cardOpacity * 100);
    $('cardOpRange').value = String(cardOpPct);
    $('cardOpVal').textContent = `${cardOpPct}%`;
    $('cardRadRange').value = String(state.cardRadius);
    $('cardRadVal').textContent = `${state.cardRadius}px`;
    $('cardBorder').checked = Boolean(state.cardBorder);
    document.querySelectorAll('#bgGrid .tm-bg-btn').forEach(b => b.classList.toggle('active', b.dataset.bg === state.bgMode));
    document.querySelectorAll('#chromaSeg button').forEach(b => b.classList.toggle('active', b.dataset.chroma === state.chromaColor));
    $('solidBgColor').value = state.solidBg;
    $('solidBgHex').textContent = state.solidBg;
    document.querySelectorAll('#gradTypeSeg button').forEach(b => b.classList.toggle('active', b.dataset.gtype === state.gradType));
    $('gradColorA').value = state.gradA;
    $('gradHexA').textContent = state.gradA;
    $('gradColorB').value = state.gradB;
    $('gradHexB').textContent = state.gradB;
    $('gradAngleRange').value = String(state.gradAngle);
    $('gradAngleVal').textContent = `${state.gradAngle}deg`;
    $('bgBlurRange').value = String(state.bgBlur);
    $('bgBlurVal').textContent = `${state.bgBlur}px`;
    const dimPct = Math.round(state.bgDim * 100);
    $('bgDimRange').value = String(dimPct);
    $('bgDimVal').textContent = `${dimPct}%`;
    if (canvas.width !== state.width || canvas.height !== state.height) {
      canvas.width = state.width;
      canvas.height = state.height;
    }
    const resKey = `${state.width}x${state.height}`;
    if ([...$('resSelect').options].some(o => o.value === resKey)) $('resSelect').value = resKey;
    document.querySelectorAll('#fpsSeg button').forEach(b => b.classList.toggle('active', Number(b.dataset.fps) === state.fps));
    $('fmtSelect').value = state.fmtPref;
    renderLayerList();
    renderLayerProps();
    syncSelectionUI();
    updateBgUI();
    updateReadouts();
  }

  // Helium AI co-edit bridge
  function fontValueFromAI(v) {
    if (typeof v !== 'string' || !v.trim()) return null;
    const t = v.trim().toLowerCase();
    for (const f of BUILTIN_FONTS) {
      if (f.value.toLowerCase() === t || f.label.toLowerCase() === t || t.includes(f.label.toLowerCase())) return f.value;
    }
    for (const f of BUILTIN_FONTS) {
      if (t.includes(f.label.split(' ')[0].toLowerCase())) return f.value;
    }
    return null;
  }

  const LAYER_KEYS = ['name', 'visible', 'x', 'y', 'text', 'font', 'fontSize', 'fontWeight', 'letterSpacing', 'color', 'opacity', 'uppercase', 'align', 'bgEnabled', 'bgColor', 'bgOpacity', 'padX', 'padY', 'borderRadius', 'borderEnabled', 'borderColor', 'glowEnabled', 'glowRadius', 'dotColor', 'pulseDot', 'pillStyle', 'shape', 'width', 'radius', 'thickness', 'trackOpacity', 'useAccent', 'glow', 'rounded', 'fillMode'];
  function pickLayer(raw) {
    const out = {};
    for (const k of LAYER_KEYS) {
      if (raw[k] !== undefined) out[k] = raw[k];
    }
    return out;
  }

  function applyTimerAI(s) {
    if (!s || typeof s !== 'object') return;
    const str = v => (typeof v === 'string' ? v : null);
    const num = v => {
      const n = Number(v);
      return v !== undefined && v !== null && v !== '' && isFinite(n) ? n : null;
    };
    const bool = v => (typeof v === 'boolean' ? v : null);
    const modeRaw = str(s.mode);
    if (modeRaw) {
      const m = modeRaw.toLowerCase().replace(/[^a-z]/g, '');
      if (m === 'countup' || m === 'stopwatch') state.mode = 'countup';
      else if (m === 'counter' || m === 'count') state.mode = 'counter';
      else if (m === 'countdown') state.mode = 'countdown';
    }
    const styleRaw = str(s.style);
    if (styleRaw) {
      const hit = Object.keys(STYLE_NAMES).find(k => k === styleRaw.toLowerCase())
        || Object.keys(STYLE_NAMES).find(k => STYLE_NAMES[k].toLowerCase().includes(styleRaw.toLowerCase()));
      if (hit) state.style = hit;
    }
    const dur = num(s.durationSec ?? s.duration ?? s.dur);
    const from = num(s.from ?? s.start ?? s.fromSec);
    const to = num(s.to ?? s.end ?? s.toSec);
    if (state.mode === 'countdown') {
      if (dur !== null) state.cdDurationSec = Math.max(1, dur);
      else if (to !== null) state.cdDurationSec = Math.max(1, to);
    } else if (state.mode === 'countup') {
      if (from !== null) state.cuStartSec = Math.max(0, from);
      if (to !== null) state.cuEndSec = Math.max(0, to);
      else if (dur !== null) state.cuEndSec = state.cuStartSec + dur;
    } else if (state.mode === 'counter') {
      if (from !== null) state.cntStart = from;
      if (to !== null) state.cntEnd = to;
      if (dur !== null) state.cntDurationSec = Math.max(0.5, Math.min(120, dur));
    }
    const cdDur = num(s.cdDurationSec);
    if (cdDur !== null) state.cdDurationSec = Math.max(1, cdDur);
    const cuS = num(s.cuStartSec);
    if (cuS !== null) state.cuStartSec = Math.max(0, cuS);
    const cuE = num(s.cuEndSec);
    if (cuE !== null) state.cuEndSec = Math.max(0, cuE);
    const cntS = num(s.cntStart);
    if (cntS !== null) state.cntStart = cntS;
    const cntE = num(s.cntEnd);
    if (cntE !== null) state.cntEnd = cntE;
    const cntD = num(s.cntDurationSec);
    if (cntD !== null) state.cntDurationSec = Math.max(0.5, Math.min(120, cntD));
    if (str(s.cntPrefix) !== null) state.cntPrefix = str(s.cntPrefix);
    if (str(s.cntSuffix) !== null) state.cntSuffix = str(s.cntSuffix);
    if (bool(s.cntCommas) !== null) state.cntCommas = bool(s.cntCommas);
    const cntDec = num(s.cntDecimals);
    if (cntDec !== null) state.cntDecimals = Math.max(0, Math.min(2, Math.round(cntDec)));
    if (str(s.cntEase) && ['linear', 'easeOut', 'easeInOut', 'expoSnap'].includes(str(s.cntEase))) state.cntEase = str(s.cntEase);
    if (bool(s.cdShowMs) !== null) state.cdShowMs = bool(s.cdShowMs);
    if (bool(s.cuShowMs) !== null) state.cuShowMs = bool(s.cuShowMs);
    const endT = str(s.endText ?? s.finishText ?? s.finish);
    if (endT !== null) state.endText = endT;
    const hold = num(s.holdSec ?? s.hold);
    if (hold !== null) state.holdSec = Math.max(0, Math.min(10, hold));
    const prim = str(s.primary ?? s.color1 ?? s.color ?? s.fg);
    if (prim) state.primary = prim;
    const acc = str(s.accent ?? s.color2);
    if (acc) state.accent = acc;
    const fontHit = fontValueFromAI(s.font ? str(s.font) : null);
    if (fontHit) state.font = fontHit;
    if (str(s.fontWeight) || num(s.fontWeight) !== null) state.fontWeight = String(s.fontWeight);
    const spacing = num(s.digitSpacing ?? s.spacing);
    if (spacing !== null) state.digitSpacing = Math.max(-8, Math.min(24, spacing));
    const scaleRaw = num(s.scale);
    if (scaleRaw !== null) state.scale = scaleRaw > 3 ? Math.max(0.5, Math.min(1.5, scaleRaw / 100)) : Math.max(0.5, Math.min(1.5, scaleRaw));
    const strokeW = num(s.strokeWidth);
    if (strokeW !== null) state.strokeWidth = Math.max(0, Math.min(14, strokeW));
    if (str(s.strokeColor)) state.strokeColor = str(s.strokeColor);
    const glowR = num(s.glowRadius ?? s.glow);
    if (glowR !== null) state.glowRadius = Math.max(0, Math.min(64, glowR));
    const glowI = num(s.glowIntensity);
    if (glowI !== null) state.glowIntensity = Math.max(0, Math.min(1, glowI > 1 ? glowI / 100 : glowI));
    if (bool(s.cardEnabled ?? s.card) !== null) state.cardEnabled = bool(s.cardEnabled ?? s.card);
    const cardOp = num(s.cardOpacity);
    if (cardOp !== null) state.cardOpacity = Math.max(0, Math.min(1, cardOp > 1 ? cardOp / 100 : cardOp));
    const cardRad = num(s.cardRadius);
    if (cardRad !== null) state.cardRadius = Math.max(0, Math.min(80, cardRad));
    if (bool(s.cardBorder) !== null) state.cardBorder = bool(s.cardBorder);
    let bg = str(s.bgMode ?? s.bg ?? s.background);
    if (s.transparent === true || s.noBg === true || s.noBG === true || s.alpha === true) bg = 'transparent';
    if (bg) {
      let b = bg.toLowerCase();
      if (b === 'nobg' || b === 'none' || b === 'alpha') b = 'transparent';
      if (['transparent', 'black', 'chroma', 'solid', 'gradient', 'image'].includes(b)) state.bgMode = b;
    }
    if (str(s.chromaColor ?? s.chroma)) state.chromaColor = str(s.chromaColor ?? s.chroma);
    if (str(s.solidBg)) state.solidBg = str(s.solidBg);
    if (str(s.gradType) && ['linear', 'radial'].includes(str(s.gradType))) state.gradType = str(s.gradType);
    if (str(s.gradA ?? s.gradientFrom)) state.gradA = str(s.gradA ?? s.gradientFrom);
    if (str(s.gradB ?? s.gradientTo)) state.gradB = str(s.gradB ?? s.gradientTo);
    const gradAng = num(s.gradAngle);
    if (gradAng !== null) state.gradAngle = Math.max(0, Math.min(360, gradAng));
    if (Array.isArray(s.gradient) && s.gradient.length >= 2) {
      state.gradA = String(s.gradient[0]);
      state.gradB = String(s.gradient[1]);
      state.bgMode = 'gradient';
    }
    const bgBlur = num(s.bgBlur);
    if (bgBlur !== null) state.bgBlur = Math.max(0, Math.min(40, bgBlur));
    const bgDim = num(s.bgDim);
    if (bgDim !== null) state.bgDim = Math.max(0, Math.min(0.9, bgDim > 1 ? bgDim / 100 : bgDim));
    const wRaw = num(s.width ?? s.w);
    const hRaw = num(s.height ?? s.h);
    if (wRaw !== null && wRaw >= 320) state.width = Math.round(wRaw);
    if (hRaw !== null && hRaw >= 240) state.height = Math.round(hRaw);
    const fpsRaw = num(s.fps);
    if (fpsRaw === 30 || fpsRaw === 60) state.fps = fpsRaw;
    if (str(s.fmtPref ?? s.fmt ?? s.format)) state.fmtPref = str(s.fmtPref ?? s.fmt ?? s.format);
    if (str(s.sndPreset ?? s.sound) && ['off', 'click', 'beep', 'pulse'].includes(str(s.sndPreset ?? s.sound))) state.sndPreset = str(s.sndPreset ?? s.sound);
    if (bool(s.sndTick) !== null) state.sndTick = bool(s.sndTick);
    if (bool(s.sndLast3) !== null) state.sndLast3 = bool(s.sndLast3);
    if (bool(s.sndFinish) !== null) state.sndFinish = bool(s.sndFinish);
    const vol = num(s.volume);
    if (vol !== null) state.volume = Math.max(0.05, Math.min(1, vol > 1 ? vol / 100 : vol));
    applyTimerStyleSideEffects(state.style);
    if (Array.isArray(s.layers) && s.layers.length) {
      const cleaned = [];
      for (const rawLayer of s.layers) {
        if (!rawLayer || typeof rawLayer !== 'object') continue;
        const ty = String(rawLayer.type || 'text').toLowerCase();
        if (ty === 'main') {
          cleaned.push({ id: 'main', type: 'main', name: str(rawLayer.name) || 'Main Timer', visible: rawLayer.visible !== false, x: num(rawLayer.x) ?? 0.5, y: num(rawLayer.y) ?? 0.5 });
        } else if (ty === 'badge') {
          cleaned.push(makeBadgeLayer({ ...pickLayer(rawLayer), id: str(rawLayer.id) || nextId('badge') }));
        } else if (ty === 'progress') {
          cleaned.push(makeProgressLayer({ ...pickLayer(rawLayer), id: str(rawLayer.id) || 'progress' }));
        } else {
          cleaned.push(makeTextLayer({ ...pickLayer(rawLayer), id: str(rawLayer.id) || nextId('text') }));
        }
      }
      if (cleaned.length && !cleaned.some(l => l.type === 'main')) {
        cleaned.push({ id: 'main', type: 'main', name: 'Main Timer', visible: true, x: 0.5, y: 0.5 });
      }
      if (cleaned.length) state.layers = cleaned;
    }
    const titleAI = str(s.title ?? s.label ?? s.headline);
    if (titleAI !== null) {
      const tl = state.layers.find(l => l.type === 'text');
      if (tl) tl.text = titleAI;
    }
    const prog = getLayer('progress');
    if (prog) {
      const th = num(s.barHeight ?? s.thickness ?? s.progressThickness);
      if (th !== null) prog.thickness = Math.max(2, Math.min(48, th));
      const bw = num(s.barWidth ?? s.progressWidth);
      if (bw !== null) prog.width = Math.max(120, Math.min(1600, bw));
      if (str(s.barColor)) prog.color = str(s.barColor);
    }
    syncTimerUI();
    resetPlayback();
  }

  function captureTimerAI() {
    const tl = state.layers.find(l => l.type === 'text');
    return {
      mode: state.mode,
      style: state.style,
      duration: Math.round(getActiveDurationSec() * 100) / 100,
      cdDurationSec: state.cdDurationSec,
      cdShowMs: state.cdShowMs,
      cuStartSec: state.cuStartSec,
      cuEndSec: state.cuEndSec,
      cuShowMs: state.cuShowMs,
      from: state.mode === 'counter' ? state.cntStart : state.mode === 'countup' ? state.cuStartSec : 0,
      to: state.mode === 'counter' ? state.cntEnd : state.mode === 'countup' ? state.cuEndSec : state.cdDurationSec,
      cntStart: state.cntStart,
      cntEnd: state.cntEnd,
      cntDurationSec: state.cntDurationSec,
      cntPrefix: state.cntPrefix,
      cntSuffix: state.cntSuffix,
      cntCommas: state.cntCommas,
      cntDecimals: state.cntDecimals,
      cntEase: state.cntEase,
      endText: state.endText,
      title: tl ? tl.text : '',
      holdSec: state.holdSec,
      primary: state.primary,
      accent: state.accent,
      font: state.font,
      fontWeight: state.fontWeight,
      digitSpacing: state.digitSpacing,
      scale: state.scale,
      strokeWidth: state.strokeWidth,
      strokeColor: state.strokeColor,
      glowRadius: state.glowRadius,
      glowIntensity: state.glowIntensity,
      cardEnabled: state.cardEnabled,
      cardOpacity: state.cardOpacity,
      cardRadius: state.cardRadius,
      cardBorder: state.cardBorder,
      bgMode: state.bgMode,
      transparent: state.bgMode === 'transparent',
      chromaColor: state.chromaColor,
      solidBg: state.solidBg,
      gradType: state.gradType,
      gradA: state.gradA,
      gradB: state.gradB,
      gradAngle: state.gradAngle,
      bgBlur: state.bgBlur,
      bgDim: state.bgDim,
      width: state.width,
      height: state.height,
      fps: state.fps,
      fmtPref: state.fmtPref,
      sndPreset: state.sndPreset,
      sndTick: state.sndTick,
      sndLast3: state.sndLast3,
      sndFinish: state.sndFinish,
      volume: state.volume,
      layers: state.layers.map(l => ({ ...l }))
    };
  }

  function describeTimerAI(s) {
    try {
      const modeLabel = s && s.mode === 'countup' ? 'Count-up' : s && s.mode === 'counter' ? 'Counter' : 'Countdown';
      let txt = modeLabel;
      const d = s && (s.duration ?? s.cdDurationSec ?? s.cntDurationSec);
      if (d) txt += ` ${fmtHMS(Number(d))}`;
      const st = s && STYLE_NAMES[s.style];
      if (st) txt += ` - ${st}`;
      if (s && (s.transparent === true || s.bgMode === 'transparent' || s.bg === 'transparent')) txt += ', transparent BG';
      if (s && s.endText) txt += `, ends "${String(s.endText).slice(0, 24)}"`;
      return txt;
    } catch {
      return 'Loaded editable AI preset';
    }
  }

  // Typography & Custom Font Upload
  populateFontSelect($('fontSelect'), state.font);
  $('fontSelect').onchange = () => {
    state.font = $('fontSelect').value;
    if (document.fonts && document.fonts.load) {
      document.fonts.load(`${state.fontWeight} 100px ${state.font}`).finally(() => renderFrame(elapsed));
    } else renderFrame(elapsed);
  };
  $('uploadFontBtn').onclick = () => $('fontFileInput').click();
  $('fontFileInput').onchange = async e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'Custom Font';
      const family = `CustomFont_${Date.now()}`;
      const face = new FontFace(family, buf);
      await face.load();
      document.fonts.add(face);
      const val = `'${family}', sans-serif`;
      customFonts.push({ label: `${baseName} (Custom)`, value: val });
      state.font = val;
      populateFontSelect($('fontSelect'), val);
      const lpF = $('lpFont'); if (lpF) populateFontSelect(lpF, lpF.value);
      const lpBF = $('lpBFont'); if (lpBF) populateFontSelect(lpBF, lpBF.value);
      HeliumShell.toast(`Loaded custom font: ${baseName}`);
      renderFrame(elapsed);
    } catch (err) {
      HeliumShell.toast(`Could not load font file: ${err.message || err}`, true);
    }
  };

  $('mainWeight').onchange = e => { state.fontWeight = e.target.value; renderFrame(elapsed); };
  $('spacingRange').oninput = e => { state.digitSpacing = Number(e.target.value); $('spacingVal').textContent = `${state.digitSpacing}px`; renderFrame(elapsed); };
  $('scaleRange').oninput = e => { state.scale = Number(e.target.value) / 100; $('scaleVal').textContent = `${e.target.value}%`; renderFrame(elapsed); };

  // Colors & FX
  $('primaryColor').oninput = e => { state.primary = e.target.value; $('primaryHex').textContent = state.primary; renderFrame(elapsed); };
  $('accentColor').oninput = e => { state.accent = e.target.value; $('accentHex').textContent = state.accent; renderFrame(elapsed); };
  document.querySelectorAll('.tm-pal').forEach(p => {
    p.onclick = () => {
      state.primary = p.dataset.p; state.accent = p.dataset.a;
      $('primaryColor').value = state.primary; $('primaryHex').textContent = state.primary;
      $('accentColor').value = state.accent; $('accentHex').textContent = state.accent;
      renderFrame(elapsed);
    };
  });
  $('strokeWRange').oninput = e => { state.strokeWidth = Number(e.target.value); $('strokeWVal').textContent = `${state.strokeWidth}px`; renderFrame(elapsed); };
  $('strokeColor').oninput = e => { state.strokeColor = e.target.value; $('strokeHex').textContent = state.strokeColor; renderFrame(elapsed); };
  $('glowRRange').oninput = e => { state.glowRadius = Number(e.target.value); $('glowRVal').textContent = `${state.glowRadius}px`; renderFrame(elapsed); };
  $('glowIRange').oninput = e => { state.glowIntensity = Number(e.target.value) / 100; $('glowIVal').textContent = `${e.target.value}%`; renderFrame(elapsed); };

  // Card Backdrop
  $('cardEnabled').onchange = e => { state.cardEnabled = e.target.checked; renderFrame(elapsed); };
  $('cardOpRange').oninput = e => { state.cardOpacity = Number(e.target.value) / 100; $('cardOpVal').textContent = `${e.target.value}%`; renderFrame(elapsed); };
  $('cardRadRange').oninput = e => { state.cardRadius = Number(e.target.value); $('cardRadVal').textContent = `${state.cardRadius}px`; renderFrame(elapsed); };
  $('cardBorder').onchange = e => { state.cardBorder = e.target.checked; renderFrame(elapsed); };

  // Background Modes
  function updateBgUI() {
    $('bgTransparentNote').hidden = state.bgMode !== 'transparent';
    $('bgChromaWrap').hidden = state.bgMode !== 'chroma';
    $('bgSolidWrap').hidden = state.bgMode !== 'solid';
    $('bgGradientWrap').hidden = state.bgMode !== 'gradient';
    $('bgImageWrap').hidden = state.bgMode !== 'image';
    $('gradAngleWrap').hidden = state.gradType !== 'linear';
    syncBadges();
    renderFrame(elapsed);
  }
  document.querySelectorAll('#bgGrid .tm-bg-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#bgGrid .tm-bg-btn').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      state.bgMode = btn.dataset.bg;
      updateBgUI();
    };
  });
  document.querySelectorAll('#chromaSeg button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#chromaSeg button').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      state.chromaColor = btn.dataset.chroma;
      renderFrame(elapsed);
    };
  });
  $('solidBgColor').oninput = e => { state.solidBg = e.target.value; $('solidBgHex').textContent = state.solidBg; renderFrame(elapsed); };
  document.querySelectorAll('[data-solid]').forEach(sw => {
    sw.onclick = () => {
      state.solidBg = sw.dataset.solid;
      $('solidBgColor').value = state.solidBg;
      $('solidBgHex').textContent = state.solidBg;
      renderFrame(elapsed);
    };
  });
  document.querySelectorAll('#gradTypeSeg button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#gradTypeSeg button').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      state.gradType = btn.dataset.gtype;
      $('gradAngleWrap').hidden = state.gradType !== 'linear';
      renderFrame(elapsed);
    };
  });
  $('gradColorA').oninput = e => { state.gradA = e.target.value; $('gradHexA').textContent = state.gradA; renderFrame(elapsed); };
  $('gradColorB').oninput = e => { state.gradB = e.target.value; $('gradHexB').textContent = state.gradB; renderFrame(elapsed); };
  $('gradAngleRange').oninput = e => { state.gradAngle = Number(e.target.value); $('gradAngleVal').textContent = `${state.gradAngle}deg`; renderFrame(elapsed); };
  document.querySelectorAll('.tm-grad-preset').forEach(pr => {
    pr.onclick = () => {
      state.gradA = pr.dataset.ga; state.gradB = pr.dataset.gb; state.gradAngle = Number(pr.dataset.ang);
      $('gradColorA').value = state.gradA; $('gradHexA').textContent = state.gradA;
      $('gradColorB').value = state.gradB; $('gradHexB').textContent = state.gradB;
      $('gradAngleRange').value = String(state.gradAngle); $('gradAngleVal').textContent = `${state.gradAngle}deg`;
      renderFrame(elapsed);
    };
  });
  $('uploadBgImgBtn').onclick = () => $('bgImgInput').click();
  $('bgImgInput').onchange = e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (state.bgVideoUrl) { URL.revokeObjectURL(state.bgVideoUrl); state.bgVideoUrl = ''; }
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = 'auto';
      const url = URL.createObjectURL(file);
      state.bgVideoUrl = url;
      v.src = url;
      v.onloadeddata = () => {
        state.bgImage = v;
        state.bgImageName = file.name;
        $('bgImgName').textContent = file.name;
        $('bgImgInfo').hidden = false;
        $('clearBgImgBtn').hidden = false;
        v.play().catch(() => {});
        renderFrame(elapsed);
        HeliumShell.toast(`Video backdrop loaded: ${file.name}`);
      };
      v.onerror = () => HeliumShell.toast('Could not load video backdrop.', true);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.bgImage = img;
      state.bgImageName = file.name;
      $('bgImgName').textContent = file.name;
      $('bgImgInfo').hidden = false;
      $('clearBgImgBtn').hidden = false;
      renderFrame(elapsed);
    };
    img.onerror = () => HeliumShell.toast('Could not load image backdrop.', true);
    img.src = url;
  };
  $('clearBgImgBtn').onclick = () => {
    if (state.bgImage && typeof state.bgImage.pause === 'function') state.bgImage.pause();
    if (state.bgVideoUrl) { URL.revokeObjectURL(state.bgVideoUrl); state.bgVideoUrl = ''; }
    state.bgImage = null;
    state.bgImageName = '';
    $('bgImgInfo').hidden = true;
    $('clearBgImgBtn').hidden = true;
    renderFrame(elapsed);
  };
  $('bgBlurRange').oninput = e => { state.bgBlur = Number(e.target.value); $('bgBlurVal').textContent = `${state.bgBlur}px`; renderFrame(elapsed); };
  $('bgDimRange').oninput = e => { state.bgDim = Number(e.target.value) / 100; $('bgDimVal').textContent = `${e.target.value}%`; renderFrame(elapsed); };

  // Layer Buttons
  $('addTextLayerBtn').onclick = addTextLayer;
  $('addBadgeLayerBtn').onclick = addBadgeLayer;
  $('addProgressLayerBtn').onclick = addOrFocusProgressLayer;
  $('quickAddTextBtn').onclick = addTextLayer;
  $('quickAddBadgeBtn').onclick = addBadgeLayer;

  // Stage Selection Bar Actions
  $('selCenterXBtn').onclick = () => {
    const l = getLayer(selectedId);
    if (!l) return;
    l.x = 0.5; syncSelectionUI(); renderFrame(elapsed);
  };
  $('selCenterYBtn').onclick = () => {
    const l = getLayer(selectedId);
    if (!l) return;
    l.y = 0.5; syncSelectionUI(); renderFrame(elapsed);
  };
  $('selEditLayerBtn').onclick = () => { switchTab('layers'); renderLayerProps(); };
  $('selDeleteBtn').onclick = () => { if (selectedId) deleteLayer(selectedId); };

  // Output Controls
  $('resSelect').onchange = e => {
    const [w, h] = e.target.value.split('x').map(Number);
    state.width = w; state.height = h;
    canvas.width = w; canvas.height = h;
    syncBadges();
    renderFrame(elapsed);
  };
  document.querySelectorAll('#fpsSeg button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#fpsSeg button').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      state.fps = Number(btn.dataset.fps);
      syncBadges();
    };
  });
  $('fmtSelect').onchange = e => {
    state.fmtPref = e.target.value;
    syncBadges();
  };

  // Transport
  $('playBtn').onclick = () => { if (playing) stopPlayback(); else startPlayback(); };
  $('resetBtn').onclick = resetPlayback;
  $('scrubber').oninput = e => {
    stopPlayback();
    elapsed = Number(e.target.value);
    renderFrame(elapsed);
    updateReadouts();
  };
  $('exportBtn').onclick = exportVideo;
  $('exportBtnSide').onclick = exportVideo;
  $('cancelExportBtn').onclick = () => { cancelExport = true; };
  $('snapshotBtn').onclick = saveSnapshotPng;
  $('snapshotBtnSide').onclick = saveSnapshotPng;

  if (window.HeliumAI && window.HeliumAI.init) {
    window.HeliumAI.init('timer', {
      slug: '/timer',
      apply: applyTimerAI,
      capture: captureTimerAI,
      describe: describeTimerAI
    });
  }

  // Initial Render
  renderLayerList();
  renderLayerProps();
  syncSelectionUI();
  syncBadges();
  updateReadouts();
  renderFrame(0);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => renderFrame(elapsed));
  }
})();
