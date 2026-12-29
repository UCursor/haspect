(() => {
  'use strict';

  const SHELL = window.HeliumShell;
  SHELL.mountShell({
    activeId: 'lower-thirds',
    title: 'Lower Thirds Studio',
    subtitle: '12 animated plates & alpha WebM'
  });

  const STYLES = [
    { id: 'broadcast-bar',   name: 'Broadcast Clean Bar', tag: 'CLASSIC',  c1: '#5668ff', c2: '#ffffff', preview: 'bar' },
    { id: 'glass-pill',      name: 'Glass Pill Slide',    tag: 'FROSTED',  c1: '#5668ff', c2: '#22d3ee', preview: 'pill' },
    { id: 'neon-cyber',      name: 'Neon Cyber Split',    tag: 'SCIFI',    c1: '#00e5ff', c2: '#a855f7', preview: 'cyber' },
    { id: 'editorial-serif', name: 'Editorial Serif Line',tag: 'MAGAZINE', c1: '#e2e8f0', c2: '#f59e0b', preview: 'serif' },
    { id: 'yt-subscribe',    name: 'YouTube Subscribe',   tag: 'CTA',      c1: '#ff2e4c', c2: '#ffffff', preview: 'yt' },
    { id: 'breaking-ticker', name: 'Breaking News Ticker',tag: 'TICKER',   c1: '#ef4444', c2: '#f97316', preview: 'news' },
    { id: 'minimal-tag',     name: 'Minimal Tag Badge',   tag: 'CLEAN',    c1: '#38bdf8', c2: '#f4f6ff', preview: 'min' },
    { id: 'kinetic-wipe',    name: 'Kinetic Accent Wipe', tag: 'BOLD',     c1: '#5668ff', c2: '#7f8eff', preview: 'wipe' },
    { id: 'podcast-guest',   name: 'Podcast Guest Plate', tag: 'AUDIO',    c1: '#10b981', c2: '#34d399', preview: 'pod' },
    { id: 'gradient-ribbon', name: 'Gradient Ribbon',     tag: 'VIBRANT',  c1: '#5668ff', c2: '#ec4899', preview: 'grad' },
    { id: 'retro-terminal',  name: 'Retro Terminal Type', tag: 'MONO',     c1: '#22c55e', c2: '#0f172a', preview: 'term' },
    { id: 'arabic-royal',    name: 'Arabic Royal Gold',   tag: 'RTL GOLD', c1: '#d4af37', c2: '#f7e28b', preview: 'arab' }
  ];

  const PRESETS = {
    tech: {
      style: 'broadcast-bar', primary: 'Alex Rivera', subtitle: 'Senior Product Engineer',
      badge: '@alexbuilds', accent: '#5668ff', secondary: '#22d3ee', font: 'Bricolage Grotesque',
      rtl: false, easing: 'slide', position: 'bottom-left', duration: 5
    },
    podcast: {
      style: 'podcast-guest', primary: 'Maya Lin', subtitle: 'Founder, Open Audio Lab',
      badge: 'EPISODE 42', accent: '#10b981', secondary: '#34d399', font: 'Space Grotesk',
      rtl: false, easing: 'pop', position: 'bottom-left', duration: 6
    },
    news: {
      style: 'breaking-ticker', primary: 'Open-Source Video Suite Launches',
      subtitle: 'Zero uploads. Full local processing in any modern browser.',
      badge: 'BREAKING', accent: '#ef4444', secondary: '#f97316', font: 'Inter',
      rtl: false, easing: 'wipe', position: 'bottom-center', duration: 7
    },
    youtube: {
      style: 'yt-subscribe', primary: 'Helium Studio', subtitle: 'Weekly creator workflows & tools',
      badge: 'SUBSCRIBE', accent: '#ff2e4c', secondary: '#ff7a8a', font: 'Bricolage Grotesque',
      rtl: false, easing: 'pop', position: 'bottom-left', duration: 5
    },
    cyber: {
      style: 'neon-cyber', primary: 'NOVA // PROTOCOL', subtitle: 'Lead Shader Architect',
      badge: 'LIVE STREAM', accent: '#00e5ff', secondary: '#a855f7', font: 'Space Grotesk',
      rtl: false, easing: 'wipe', position: 'bottom-left', duration: 5
    },
    arabic: {
      style: 'arabic-royal', primary: 'يوسف المنصور', subtitle: 'مصمم ومخرج محتوى رقمي',
      badge: 'ضيف الحلقة', accent: '#d4af37', secondary: '#f7e28b', font: 'Cairo',
      rtl: true, easing: 'slide', position: 'bottom-right', duration: 6
    }
  };

  const state = {
    style: 'broadcast-bar',
    primary: 'Alex Rivera',
    subtitle: 'Senior Product Engineer',
    badge: '@alexbuilds',
    accent: '#5668ff',
    secondary: '#7f8eff',
    font: 'Bricolage Grotesque',
    position: 'bottom-left',
    aspect: '16:9',
    scale: 100,
    duration: 5,
    easing: 'slide',
    fps: 30,
    rtl: false,
    upperBadge: true,
    shadow: true,
    guides: false,
    exportBg: false,
    loop: true,
    bgMode: 'transparent'
  };

  const $ = id => document.getElementById(id);
  const canvas = $('ltCanvas');
  const ctx = canvas.getContext('2d');
  const wrap = $('ltCanvasWrap');

  let playing = true;
  let exporting = false;
  let exportCancelled = false;
  let activeRecorder = null;
  let currentTime = 1.6;
  let lastFrameTs = performance.now();
  let bgImage = null;
  let bgVideo = null;
  let bgObjectUrl = '';
  let rafId = 0;

  // Build 12 style tiles
  function previewHtml(p, c1, c2) {
    if (p === 'bar')   return `<i style="width:4px;height:14px;background:${c1}"></i><i style="width:48px;height:6px;background:#fff"></i><i style="width:28px;height:4px;background:${c2};opacity:.6"></i>`;
    if (p === 'pill')  return `<i style="width:8px;height:8px;border-radius:99px;background:${c2}"></i><i style="width:52px;height:8px;border-radius:99px;background:rgba(255,255,255,.35)"></i>`;
    if (p === 'cyber') return `<i style="width:14px;height:3px;background:${c1};box-shadow:0 0 6px ${c1}"></i><i style="width:36px;height:6px;background:#fff"></i><i style="width:12px;height:3px;background:${c2}"></i>`;
    if (p === 'serif') return `<i style="width:100%;height:1px;background:${c2}"></i>`;
    if (p === 'yt')    return `<i style="width:11px;height:11px;border-radius:99px;background:${c2}"></i><i style="width:30px;height:5px;background:#fff"></i><i style="width:18px;height:9px;border-radius:3px;background:${c1}"></i>`;
    if (p === 'news')  return `<i style="width:18px;height:11px;background:${c1}"></i><i style="width:56px;height:7px;background:#fff"></i>`;
    if (p === 'min')   return `<i style="width:6px;height:6px;border-radius:99px;background:${c1}"></i><i style="width:42px;height:5px;background:#fff;opacity:.9"></i>`;
    if (p === 'wipe')  return `<i style="width:42px;height:11px;background:${c1}"></i><i style="width:18px;height:11px;background:${c2};opacity:.55"></i>`;
    if (p === 'pod')   return `<i style="width:3px;height:7px;background:${c1}"></i><i style="width:3px;height:13px;background:${c2}"></i><i style="width:3px;height:9px;background:${c1}"></i><i style="width:36px;height:5px;background:#fff"></i>`;
    if (p === 'grad')  return `<i style="width:100%;height:10px;background:linear-gradient(90deg,${c1},${c2})"></i>`;
    if (p === 'term')  return `<i style="width:5px;height:9px;background:${c1}"></i><i style="width:38px;height:4px;background:${c1};opacity:.8"></i>`;
    return `<i style="width:8px;height:8px;transform:rotate(45deg);background:${c1}"></i><i style="width:46px;height:5px;background:${c2}"></i>`;
  }

  function buildStyleGrid() {
    const grid = $('ltStyleGrid');
    grid.innerHTML = STYLES.map(s => `
      <button type="button" class="lt-style-tile${s.id === state.style ? ' active' : ''}" data-style="${s.id}">
        <div class="lt-style-preview">${previewHtml(s.preview, s.c1, s.c2)}</div>
        <div class="lt-style-name">${s.name}</div>
        <div class="lt-style-tag">${s.tag}</div>
      </button>
    `).join('');
    grid.querySelectorAll('.lt-style-tile').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextStyle = btn.dataset.style;
        state.style = nextStyle;
        if (nextStyle === 'arabic-royal' && !state.rtl) {
          state.rtl = true;
          state.accent = '#d4af37';
          state.secondary = '#f7e28b';
          state.font = 'Cairo';
          if (state.position === 'bottom-left') state.position = 'bottom-right';
          if (!/[\u0600-\u06FF]/.test(state.primary)) {
            state.primary = 'يوسف المنصور';
            state.subtitle = 'مصمم ومخرج محتوى رقمي';
            state.badge = 'ضيف الحلقة';
          }
        }
        currentTime = 0;
        playing = true;
        syncControlsFromState();
        renderFrame(currentTime, false);
      });
    });
  }

  // Easing math
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
  const easeInCubic = x => x * x * x;
  const easeOutBack = x => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };
  const easeInOutQuart = x => x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;

  function computeMotion(t) {
    const dur = clamp(Number(state.duration) || 5, 2, 12);
    const inDur = Math.min(0.75, dur * 0.22);
    const outDur = Math.min(0.6, dur * 0.18);
    const localT = clamp(t, 0, dur);

    let phase = 'hold';
    let rawIn = 1, rawOut = 1;
    if (localT < inDur) {
      phase = 'in';
      rawIn = localT / Math.max(0.001, inDur);
    } else if (localT > dur - outDur) {
      phase = 'out';
      rawOut = clamp((dur - localT) / Math.max(0.001, outDur), 0, 1);
    }

    const pIn = state.easing === 'pop' ? easeOutBack(rawIn)
              : state.easing === 'wipe' ? easeInOutQuart(rawIn)
              : easeOutCubic(rawIn);
    const pOut = state.easing === 'pop' ? easeOutCubic(rawOut)
               : easeInCubic(rawOut);
    const p = phase === 'in' ? pIn : phase === 'out' ? pOut : 1;
    const pClamped = clamp(phase === 'in' ? easeOutCubic(rawIn) : phase === 'out' ? pOut : 1, 0, 1);
    const holdElapsed = clamp(localT - inDur, 0, Math.max(0.01, dur - inDur - outDur));
    return { dur, inDur, outDur, localT, phase, p, pClamped, rawIn, rawOut, holdElapsed };
  }

  function hexToRgba(hex, alpha) {
    let h = String(hex || '#5668ff').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    if (Number.isNaN(n)) return `rgba(86,104,255,${alpha})`;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }

  function roundRectPath(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function fontStack(family) {
    if (['Cairo', 'Tajawal', 'Noto Kufi Arabic'].includes(family)) {
      return `"${family}", "Cairo", "Inter", system-ui, sans-serif`;
    }
    if (family === 'Playfair Display') {
      return `"Playfair Display", Georgia, "Cairo", serif`;
    }
    if (family === 'JetBrains Mono') {
      return `"JetBrains Mono", ui-monospace, monospace`;
    }
    return `"${family}", "Inter", "Cairo", system-ui, sans-serif`;
  }

  function getInitials(text) {
    const s = String(text || 'H').trim();
    if (/[\u0600-\u06FF]/.test(s)) return s.slice(0, 1);
    const parts = s.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return s.slice(0, 2).toUpperCase() || 'HT';
  }

  function setCanvasDimensions() {
    const w = state.aspect === '9:16' ? 1080 : 1920;
    const h = state.aspect === '9:16' ? 1920 : 1080;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    wrap.classList.toggle('portrait', state.aspect === '9:16');
    $('ltResPill').innerHTML = `<span class="ms sm">aspect_ratio</span>${w}x${h} (${state.aspect})`;
  }

  function drawBackground(c, W, H, forExport) {
    c.clearRect(0, 0, W, H);
    const includeBg = !forExport || state.exportBg;
    if (!includeBg || state.bgMode === 'transparent') return;

    if (state.bgMode === 'dark') {
      const g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#090d1f');
      g.addColorStop(0.55, '#111733');
      g.addColorStop(1, '#070917');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(127,142,255,0.06)';
      c.lineWidth = 1;
      for (let x = 0; x < W; x += 80) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = 0; y < H; y += 80) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      return;
    }
    if (state.bgMode === 'chroma') {
      c.fillStyle = '#00b140';
      c.fillRect(0, 0, W, H);
      return;
    }
    if (state.bgMode === 'blue') {
      c.fillStyle = '#0047bb';
      c.fillRect(0, 0, W, H);
      return;
    }
    if (state.bgMode === 'media') {
      const src = bgVideo && bgVideo.readyState >= 2 ? bgVideo : bgImage;
      if (src) {
        const sw = bgVideo && src === bgVideo ? bgVideo.videoWidth : bgImage.naturalWidth;
        const sh = bgVideo && src === bgVideo ? bgVideo.videoHeight : bgImage.naturalHeight;
        if (sw && sh) {
          const scale = Math.max(W / sw, H / sh);
          const dw = sw * scale, dh = sh * scale;
          c.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
        }
      } else {
        c.fillStyle = '#0d1126';
        c.fillRect(0, 0, W, H);
      }
    }
  }

  function drawSafeGuides(c, W, H) {
    c.save();
    c.setLineDash([8, 8]);
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    c.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
    c.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    c.strokeRect(W * 0.1, H * 0.1, W * 0.8, H * 0.8);
    c.restore();
  }

  function drawPlateText(c, text, x, y, font, color, align, maxW) {
    if (!text) return;
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    if (maxW && maxW > 0) c.fillText(text, x, y, maxW);
    else c.fillText(text, x, y);
  }

  function drawLowerThird(c, W, H, m) {
    const isPortrait = H > W;
    const baseScale = (isPortrait ? 0.86 : 1.0) * ((Number(state.scale) || 100) / 100);
    const rtl = Boolean(state.rtl);
    const fam = fontStack(state.font);
    const c1 = state.accent || '#5668ff';
    const c2 = state.secondary || '#7f8eff';
    const primary = state.primary || 'Alex Rivera';
    const subtitle = state.subtitle || '';
    const rawBadge = state.badge || '';
    const badge = state.upperBadge ? rawBadge.toUpperCase() : rawBadge;
    const dir = rtl ? 'rtl' : 'ltr';
    const align = rtl ? 'right' : 'left';
    const maxPlateW = isPortrait ? 860 : 1280;

    c.save();
    c.direction = dir;

    // Measure text widths in unscaled plate coordinates
    const primaryFont = `800 42px ${fam}`;
    const subFont = `500 23px ${fam}`;
    const badgeFont = `700 15px ${state.style === 'retro-terminal' ? '"JetBrains Mono", monospace' : fam}`;

    c.font = primaryFont;
    const pw = Math.min(maxPlateW - 140, c.measureText(primary).width);
    c.font = subFont;
    const sw = subtitle ? Math.min(maxPlateW - 140, c.measureText(subtitle).width) : 0;
    c.font = badgeFont;
    const bw = badge ? c.measureText(badge).width + 26 : 0;

    let plateW = Math.max(360, Math.max(pw, sw) + 96);
    let plateH = subtitle ? 128 : 88;
    if (state.style === 'breaking-ticker') {
      plateW = Math.min(isPortrait ? 920 : 1560, Math.max(760, pw + 260));
      plateH = 148;
    } else if (state.style === 'yt-subscribe') {
      plateW = Math.max(540, Math.max(pw, sw) + 275);
      plateH = 112;
    } else if (state.style === 'podcast-guest' || state.style === 'arabic-royal') {
      plateW = Math.max(440, Math.max(pw, sw) + 180);
      plateH = subtitle ? 136 : 98;
    } else if (state.style === 'minimal-tag') {
      plateW = Math.max(260, Math.max(pw, sw) + 84);
      plateH = subtitle ? 92 : 62;
    } else if (state.style === 'glass-pill') {
      plateW = Math.max(380, Math.max(pw, sw) + (bw ? bw + 116 : 96));
      plateH = subtitle ? 110 : 78;
    } else if (state.style === 'retro-terminal') {
      plateW = Math.max(420, Math.max(pw, sw) + 116);
      plateH = subtitle ? 132 : 94;
    }

    // Anchor position
    const marginX = isPortrait ? 64 : 96;
    const marginBottom = isPortrait ? 220 : 88;
    const marginTop = isPortrait ? 130 : 76;
    const scaledW = plateW * baseScale;
    const scaledH = plateH * baseScale;

    let ax = marginX;
    let ay = H - marginBottom - scaledH;
    if (state.position === 'bottom-center') {
      ax = (W - scaledW) / 2;
    } else if (state.position === 'bottom-right') {
      ax = W - marginX - scaledW;
    } else if (state.position === 'top-left') {
      ax = marginX;
      ay = marginTop;
    }

    c.translate(ax, ay);
    c.scale(baseScale, baseScale);

    // Global Entrance/Exit transform based on easing preset
    const slideDir = state.position === 'bottom-right' || (rtl && state.position !== 'bottom-left') ? 1 : -1;
    let tx = 0, ty = 0, sc = 1, alpha = m.pClamped;
    if (state.easing === 'slide') {
      tx = (1 - m.p) * 110 * slideDir;
    } else if (state.easing === 'pop') {
      const originX = rtl ? plateW : 0;
      sc = 0.72 + 0.28 * m.p;
      c.translate(originX, plateH / 2);
      c.scale(sc, sc);
      c.translate(-originX, -plateH / 2);
      alpha = clamp(m.phase === 'in' ? m.rawIn * 1.4 : m.rawOut * 1.2, 0, 1);
    } else if (state.easing === 'fade') {
      ty = (1 - m.pClamped) * 18;
    } else if (state.easing === 'wipe') {
      alpha = 1;
      const clipRatio = clamp(m.p, 0, 1);
      c.beginPath();
      const pad = 40;
      if (rtl) {
        c.rect(plateW + pad - (plateW + pad * 2) * clipRatio, -pad, (plateW + pad * 2) * clipRatio, plateH + pad * 2);
      } else {
        c.rect(-pad, -pad, (plateW + pad * 2) * clipRatio, plateH + pad * 2);
      }
      c.clip();
    }

    c.translate(tx, ty);
    c.globalAlpha = clamp(alpha, 0, 1);

    if (state.shadow && alpha > 0.05) {
      c.shadowColor = 'rgba(0, 0, 0, 0.42)';
      c.shadowBlur = 28;
      c.shadowOffsetY = 12;
    }

    const startX = rtl ? plateW - 36 : 36;
    const clearShadow = () => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; };
    const tPulse = m.localT;

    switch (state.style) {
      case 'broadcast-bar': {
        roundRectPath(c, 0, 0, plateW, plateH, 10);
        c.fillStyle = 'rgba(10, 14, 30, 0.92)';
        c.fill();
        clearShadow();
        // Top hairline highlight
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.fillRect(0, 0, plateW, 2);
        // Side accent bar
        c.fillStyle = c1;
        if (rtl) c.fillRect(plateW - 10, 0, 10, plateH);
        else c.fillRect(0, 0, 10, plateH);
        // Badge pill above plate
        if (badge) {
          const bx = rtl ? plateW - bw : 0;
          roundRectPath(c, bx, -34, bw, 28, 6);
          c.fillStyle = c1;
          c.fill();
          drawPlateText(c, badge, bx + bw / 2, -20, badgeFont, '#ffffff', 'center');
        }
        drawPlateText(c, primary, rtl ? plateW - 30 : 30, subtitle ? 48 : plateH / 2, primaryFont, '#ffffff', align, plateW - 56);
        if (subtitle) drawPlateText(c, subtitle, rtl ? plateW - 30 : 30, 94, subFont, c2, align, plateW - 56);
        break;
      }

      case 'glass-pill': {
        const pillG = c.createLinearGradient(0, 0, plateW, plateH);
        pillG.addColorStop(0, 'rgba(18, 22, 46, 0.78)');
        pillG.addColorStop(1, 'rgba(10, 13, 30, 0.68)');
        roundRectPath(c, 0, 0, plateW, plateH, plateH / 2);
        c.fillStyle = pillG;
        c.fill();
        clearShadow();
        c.lineWidth = 2;
        const rimG = c.createLinearGradient(0, 0, plateW, 0);
        rimG.addColorStop(0, hexToRgba(c1, 0.85));
        rimG.addColorStop(1, hexToRgba(c2, 0.45));
        c.strokeStyle = rimG;
        c.stroke();
        // Glowing status dot
        const dotX = rtl ? plateW - 38 : 38;
        c.beginPath();
        c.arc(dotX, plateH / 2, 10, 0, Math.PI * 2);
        c.fillStyle = c1;
        c.fill();
        c.beginPath();
        c.arc(dotX, plateH / 2, 14 + Math.sin(tPulse * 4.5) * 3, 0, Math.PI * 2);
        c.strokeStyle = hexToRgba(c2, 0.55);
        c.lineWidth = 2;
        c.stroke();
        const txP = rtl ? plateW - 68 : 68;
        drawPlateText(c, primary, txP, subtitle ? plateH * 0.37 : plateH / 2, `700 38px ${fam}`, '#ffffff', align, plateW - (bw ? bw + 110 : 100));
        if (subtitle) drawPlateText(c, subtitle, txP, plateH * 0.72, `500 21px ${fam}`, 'rgba(226,232,255,0.82)', align, plateW - (bw ? bw + 110 : 100));
        if (badge) {
          const bx = rtl ? 20 : plateW - bw - 20;
          roundRectPath(c, bx, (plateH - 32) / 2, bw, 32, 16);
          c.fillStyle = hexToRgba(c1, 0.28);
          c.fill();
          c.strokeStyle = hexToRgba(c2, 0.6);
          c.lineWidth = 1.5;
          c.stroke();
          drawPlateText(c, badge, bx + bw / 2, plateH / 2, badgeFont, '#ffffff', 'center');
        }
        break;
      }

      case 'neon-cyber': {
        const cut = 26;
        c.beginPath();
        c.moveTo(cut, 0); c.lineTo(plateW, 0); c.lineTo(plateW - cut, plateH); c.lineTo(0, plateH); c.closePath();
        c.fillStyle = 'rgba(6, 10, 24, 0.9)';
        c.fill();
        clearShadow();
        c.lineWidth = 2.5;
        const ng = c.createLinearGradient(0, 0, plateW, plateH);
        ng.addColorStop(0, c1);
        ng.addColorStop(1, c2);
        c.strokeStyle = ng;
        c.stroke();
        // Diagonal glow accent bars
        c.fillStyle = c1;
        c.beginPath();
        c.moveTo(0, plateH); c.lineTo(cut, 0); c.lineTo(cut + 10, 0); c.lineTo(10, plateH); c.closePath();
        c.fill();
        // Subtle animated sheen sweep
        const sweepX = ((tPulse * 240) % (plateW + 260)) - 130;
        c.save();
        c.beginPath();
        c.moveTo(cut, 0); c.lineTo(plateW, 0); c.lineTo(plateW - cut, plateH); c.lineTo(0, plateH); c.closePath();
        c.clip();
        const sg = c.createLinearGradient(sweepX - 60, 0, sweepX + 60, plateH);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.5, 'rgba(255,255,255,0.09)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = sg;
        c.fillRect(0, 0, plateW, plateH);
        c.restore();

        if (badge) {
          drawPlateText(c, `// ${badge}`, rtl ? plateW - 44 : 44, -18, badgeFont, c1, align);
        }
        drawPlateText(c, primary, rtl ? plateW - 48 : 48, subtitle ? 48 : plateH / 2, primaryFont, '#f4f8ff', align, plateW - 84);
        if (subtitle) drawPlateText(c, subtitle, rtl ? plateW - 48 : 48, 94, `500 21px "JetBrains Mono", ${fam}`, c2, align, plateW - 84);
        break;
      }

      case 'editorial-serif': {
        clearShadow();
        // Soft subtle scrim for legibility
        const eg = c.createLinearGradient(0, 0, plateW, 0);
        if (rtl) { eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(6,8,18,0.68)'); }
        else { eg.addColorStop(0, 'rgba(6,8,18,0.68)'); eg.addColorStop(1, 'rgba(0,0,0,0)'); }
        c.fillStyle = eg;
        c.fillRect(0, 0, plateW, plateH);
        const lineW = plateW * clamp(m.pClamped * 1.15, 0, 1);
        const lineY = subtitle ? 76 : plateH - 8;
        c.fillStyle = c2;
        if (rtl) c.fillRect(plateW - lineW, lineY, lineW, 2.5);
        else c.fillRect(0, lineY, lineW, 2.5);
        if (badge) {
          drawPlateText(c, badge, rtl ? plateW - 22 : 22, -16, badgeFont, c2, align);
        }
        drawPlateText(c, primary, rtl ? plateW - 22 : 22, 40, `700 48px "Playfair Display", Georgia, ${fam}`, '#ffffff', align, plateW - 40);
        if (subtitle) drawPlateText(c, subtitle, rtl ? plateW - 22 : 22, 106, `500 22px ${fam}`, 'rgba(241,245,249,0.88)', align, plateW - 40);
        break;
      }

      case 'yt-subscribe': {
        roundRectPath(c, 0, 0, plateW, plateH, 56);
        c.fillStyle = 'rgba(15, 17, 24, 0.94)';
        c.fill();
        clearShadow();
        c.strokeStyle = 'rgba(255,255,255,0.14)';
        c.lineWidth = 2;
        c.stroke();
        // Avatar circle
        const avX = rtl ? plateW - 56 : 56;
        c.beginPath();
        c.arc(avX, plateH / 2, 36, 0, Math.PI * 2);
        const avG = c.createLinearGradient(avX - 36, 0, avX + 36, plateH);
        avG.addColorStop(0, c1);
        avG.addColorStop(1, c2);
        c.fillStyle = avG;
        c.fill();
        drawPlateText(c, getInitials(primary), avX, plateH / 2 + 1, `800 26px ${fam}`, '#ffffff', 'center');
        const txtX = rtl ? plateW - 110 : 110;
        drawPlateText(c, primary, txtX, subtitle ? 40 : plateH / 2, `800 34px ${fam}`, '#ffffff', align, plateW - 310);
        if (subtitle) drawPlateText(c, subtitle, txtX, 74, `500 19px ${fam}`, 'rgba(255,255,255,0.7)', align, plateW - 310);
        // Subscribe pill button with pulse
        const clickPulse = m.holdElapsed > 0.8 && m.holdElapsed < 1.15 ? 0.92 : 1;
        const btnW = 166, btnH = 54;
        const btnX = rtl ? 24 : plateW - btnW - 24;
        const btnY = (plateH - btnH) / 2;
        const subscribed = m.holdElapsed >= 1.15;
        c.save();
        c.translate(btnX + btnW / 2, btnY + btnH / 2);
        c.scale(clickPulse, clickPulse);
        roundRectPath(c, -btnW / 2, -btnH / 2, btnW, btnH, 27);
        c.fillStyle = subscribed ? '#272b38' : c1;
        c.fill();
        const btnLabel = subscribed ? (rtl ? 'تم الاشتراك ✓' : 'SUBSCRIBED') : (badge || (rtl ? 'اشتراك' : 'SUBSCRIBE'));
        drawPlateText(c, btnLabel, 0, 1, `800 17px ${fam}`, '#ffffff', 'center', btnW - 18);
        c.restore();
        break;
      }

      case 'breaking-ticker': {
        // Main bar
        roundRectPath(c, 0, 0, plateW, 96, 6);
        c.fillStyle = 'rgba(255, 255, 255, 0.97)';
        c.fill();
        clearShadow();
        // Breaking badge block
        const tagW = Math.max(170, bw + 28);
        const tagX = rtl ? plateW - tagW : 0;
        roundRectPath(c, tagX, 0, tagW, 96, 6);
        c.fillStyle = c1;
        c.fill();
        // Live pulsing dot inside tag
        const dotPos = rtl ? tagX + tagW - 22 : tagX + 22;
        c.beginPath();
        c.arc(dotPos, 48, 7, 0, Math.PI * 2);
        c.fillStyle = `rgba(255,255,255,${0.55 + 0.45 * Math.sin(tPulse * 8)})`;
        c.fill();
        drawPlateText(c, badge || 'BREAKING', tagX + tagW / 2 + (rtl ? -8 : 8), 48, `800 21px ${fam}`, '#ffffff', 'center', tagW - 40);
        // Headline
        const headX = rtl ? plateW - tagW - 26 : tagW + 26;
        drawPlateText(c, primary, headX, 49, `800 38px ${fam}`, '#0b1024', align, plateW - tagW - 48);
        // Bottom scrolling ticker strip
        c.fillStyle = '#0c1126';
        c.fillRect(0, 96, plateW, 52);
        c.fillStyle = c2;
        c.fillRect(0, 96, plateW, 4);
        c.save();
        c.beginPath();
        c.rect(12, 100, plateW - 24, 48);
        c.clip();
        const tickerMsg = (subtitle || 'LIVE UPDATE') + '   •   ' + (subtitle || 'LIVE UPDATE') + '   •   ';
        c.font = `600 22px ${fam}`;
        const tw = Math.max(400, c.measureText(tickerMsg).width);
        const offset = (tPulse * 120) % tw;
        c.fillStyle = '#f8fafc';
        c.textBaseline = 'middle';
        c.textAlign = 'left';
        c.fillText(tickerMsg, -offset, 125);
        c.fillText(tickerMsg, -offset + tw, 125);
        c.restore();
        break;
      }

      case 'minimal-tag': {
        roundRectPath(c, 0, 0, plateW, plateH, 14);
        c.fillStyle = 'rgba(11, 14, 28, 0.88)';
        c.fill();
        clearShadow();
        c.strokeStyle = 'rgba(255,255,255,0.14)';
        c.lineWidth = 1.5;
        c.stroke();
        const dx = rtl ? plateW - 28 : 28;
        c.beginPath();
        c.arc(dx, subtitle ? 34 : plateH / 2, 6, 0, Math.PI * 2);
        c.fillStyle = c1;
        c.fill();
        const txM = rtl ? plateW - 48 : 48;
        drawPlateText(c, primary, txM, subtitle ? 34 : plateH / 2, `700 32px ${fam}`, '#ffffff', align, plateW - 68);
        if (subtitle) drawPlateText(c, subtitle, txM, 66, `500 18px ${fam}`, 'rgba(203,213,225,0.85)', align, plateW - 68);
        break;
      }

      case 'kinetic-wipe': {
        // Bold solid block sliding into accent underline
        roundRectPath(c, 0, 0, plateW, plateH, 8);
        c.fillStyle = '#0d1124';
        c.fill();
        clearShadow();
        // Kinetic angled color slab
        const slabW = Math.max(24, plateW * (1 - clamp(m.holdElapsed * 0.12, 0, 0.08)));
        c.fillStyle = c1;
        c.fillRect(rtl ? plateW - 18 : 0, 0, 18, plateH);
        // Bottom accent bar
        const bgG = c.createLinearGradient(0, 0, slabW, 0);
        bgG.addColorStop(0, c1); bgG.addColorStop(1, c2);
        c.fillStyle = bgG;
        c.fillRect(0, plateH - 8, plateW, 8);
        if (badge) {
          const bx = rtl ? plateW - bw : 0;
          c.fillStyle = c2;
          c.fillRect(bx, -30, bw, 26);
          drawPlateText(c, badge, bx + bw / 2, -17, badgeFont, '#0a0e1f', 'center');
        }
        drawPlateText(c, primary, rtl ? plateW - 38 : 38, subtitle ? 46 : plateH / 2 - 4, primaryFont, '#ffffff', align, plateW - 60);
        if (subtitle) drawPlateText(c, subtitle, rtl ? plateW - 38 : 38, 92, subFont, '#dbeafe', align, plateW - 60);
        // Leading wipe flash block during entrance
        if (m.phase === 'in' && m.rawIn < 0.85) {
          const fx = rtl ? plateW * (1 - easeOutCubic(m.rawIn)) - 44 : plateW * easeOutCubic(m.rawIn);
          c.fillStyle = c1;
          c.fillRect(clamp(fx, 0, plateW - 44), 0, 44, plateH);
        }
        break;
      }

      case 'podcast-guest': {
        roundRectPath(c, 0, 0, plateW, plateH, 18);
        c.fillStyle = 'rgba(13, 18, 30, 0.94)';
        c.fill();
        clearShadow();
        c.strokeStyle = hexToRgba(c1, 0.55);
        c.lineWidth = 2;
        c.stroke();
        // Equalizer disc
        const ex = rtl ? plateW - 64 : 64;
        c.beginPath();
        c.arc(ex, plateH / 2, 38, 0, Math.PI * 2);
        c.fillStyle = hexToRgba(c1, 0.16);
        c.fill();
        c.strokeStyle = c1;
        c.lineWidth = 2;
        c.stroke();
        // Animated EQ bars
        for (let i = -2; i <= 2; i++) {
          const bh = 12 + Math.abs(Math.sin(tPulse * 6.5 + i * 1.1)) * 28;
          roundRectPath(c, ex + i * 9 - 2.5, plateH / 2 - bh / 2, 5, bh, 3);
          c.fillStyle = i === 0 ? c2 : c1;
          c.fill();
        }
        const txP = rtl ? plateW - 122 : 122;
        if (badge) {
          drawPlateText(c, badge, txP, 26, badgeFont, c2, align, plateW - 150);
        }
        drawPlateText(c, primary, txP, badge ? 60 : (subtitle ? 48 : plateH / 2), `800 38px ${fam}`, '#ffffff', align, plateW - 150);
        if (subtitle) drawPlateText(c, subtitle, txP, badge ? 100 : 94, `500 21px ${fam}`, 'rgba(226,232,240,0.82)', align, plateW - 150);
        break;
      }

      case 'gradient-ribbon': {
        const rg = c.createLinearGradient(0, 0, plateW, plateH);
        rg.addColorStop(0, c1);
        rg.addColorStop(1, c2);
        const sk = 20;
        c.beginPath();
        c.moveTo(sk, 0); c.lineTo(plateW, 0); c.lineTo(plateW - sk, plateH); c.lineTo(0, plateH); c.closePath();
        c.fillStyle = rg;
        c.fill();
        clearShadow();
        // Inner dark contrast strip for subtitle
        if (subtitle) {
          c.beginPath();
          c.moveTo(sk * 0.45, 76); c.lineTo(plateW - sk * 0.45, 76); c.lineTo(plateW - sk, plateH); c.lineTo(0, plateH); c.closePath();
          c.fillStyle = 'rgba(7, 9, 23, 0.86)';
          c.fill();
        }
        if (badge) {
          const bx = rtl ? plateW - bw - 16 : 24;
          roundRectPath(c, bx, -30, bw, 26, 5);
          c.fillStyle = '#070917';
          c.fill();
          drawPlateText(c, badge, bx + bw / 2, -17, badgeFont, '#ffffff', 'center');
        }
        drawPlateText(c, primary, rtl ? plateW - 44 : 44, subtitle ? 40 : plateH / 2, primaryFont, '#ffffff', align, plateW - 84);
        if (subtitle) drawPlateText(c, subtitle, rtl ? plateW - 38 : 38, 102, subFont, '#f1f5f9', align, plateW - 76);
        break;
      }

      case 'retro-terminal': {
        roundRectPath(c, 0, 0, plateW, plateH, 10);
        c.fillStyle = 'rgba(7, 13, 18, 0.94)';
        c.fill();
        clearShadow();
        c.strokeStyle = hexToRgba(c1, 0.65);
        c.lineWidth = 2;
        c.stroke();
        // Window bar
        c.fillStyle = hexToRgba(c1, 0.14);
        roundRectPath(c, 0, 0, plateW, 28, 8);
        c.fill();
        ['#ef4444', '#f59e0b', '#22c55e'].forEach((dc, idx) => {
          c.beginPath();
          c.arc(rtl ? plateW - 20 - idx * 16 : 20 + idx * 16, 14, 4.5, 0, Math.PI * 2);
          c.fillStyle = dc;
          c.fill();
        });
        if (badge) drawPlateText(c, badge, rtl ? 18 : plateW - 18, 14, `600 12px "JetBrains Mono", monospace`, c1, rtl ? 'left' : 'right');
        // Typewriter reveal
        const totalChars = primary.length;
        const shownChars = m.phase === 'in'
          ? Math.max(1, Math.ceil(totalChars * easeOutCubic(m.rawIn)))
          : totalChars;
        const typed = primary.slice(0, shownChars);
        const cursor = Math.floor(tPulse * 2.5) % 2 === 0 ? ' █' : '';
        drawPlateText(c, (rtl ? '' : '> ') + typed + cursor, rtl ? plateW - 26 : 26, subtitle ? 64 : 80, `700 32px "JetBrains Mono", ${fam}`, c1, align, plateW - 52);
        if (subtitle) drawPlateText(c, subtitle, rtl ? plateW - 26 : 26, 106, `500 19px "JetBrains Mono", ${fam}`, '#cbd5e1', align, plateW - 52);
        break;
      }

      case 'arabic-royal': {
        roundRectPath(c, 0, 0, plateW, plateH, 12);
        const bgG = c.createLinearGradient(0, 0, plateW, plateH);
        bgG.addColorStop(0, 'rgba(13, 12, 18, 0.96)');
        bgG.addColorStop(1, 'rgba(26, 22, 16, 0.94)');
        c.fillStyle = bgG;
        c.fill();
        clearShadow();
        // Brushed gold border
        const goldG = c.createLinearGradient(0, 0, plateW, 0);
        goldG.addColorStop(0, c1);
        goldG.addColorStop(0.5, c2);
        goldG.addColorStop(1, c1);
        c.strokeStyle = goldG;
        c.lineWidth = 2.5;
        c.stroke();
        // Inner double hairline
        roundRectPath(c, 7, 7, plateW - 14, plateH - 14, 8);
        c.strokeStyle = hexToRgba(c1, 0.35);
        c.lineWidth = 1;
        c.stroke();
        // Ornate diamond medallion
        const ox = rtl ? plateW - 56 : 56;
        c.save();
        c.translate(ox, plateH / 2);
        c.rotate(Math.PI / 4);
        c.fillStyle = goldG;
        c.fillRect(-18, -18, 36, 36);
        c.fillStyle = '#0f0e14';
        c.fillRect(-11, -11, 22, 22);
        c.fillStyle = c2;
        c.fillRect(-5, -5, 10, 10);
        c.restore();
        // Subtle moving gold shimmer across top border
        const sx = ((tPulse * 200) % (plateW + 180)) - 90;
        const shG = c.createLinearGradient(sx - 50, 0, sx + 50, 0);
        shG.addColorStop(0, 'rgba(255,255,255,0)');
        shG.addColorStop(0.5, 'rgba(255,248,200,0.85)');
        shG.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = shG;
        c.fillRect(0, 0, plateW, 4);

        const txA = rtl ? plateW - 108 : 108;
        if (badge) {
          drawPlateText(c, badge, txA, 28, badgeFont, c2, align, plateW - 138);
        }
        drawPlateText(c, primary, txA, badge ? 64 : (subtitle ? 50 : plateH / 2), `800 40px ${fam}`, '#fff8e1', align, plateW - 138);
        if (subtitle) drawPlateText(c, subtitle, txA, badge ? 104 : 96, `500 22px ${fam}`, hexToRgba(c2, 0.85), align, plateW - 138);
        break;
      }
    }

    c.restore();
  }

  function renderFrame(t, forExport = false) {
    setCanvasDimensions();
    const W = canvas.width, H = canvas.height;
    const m = computeMotion(t);
    drawBackground(ctx, W, H, forExport);
    if (!forExport && state.guides) drawSafeGuides(ctx, W, H);
    drawLowerThird(ctx, W, H, m);

    if (!forExport) {
      $('ltScrub').max = m.dur;
      $('ltScrub').value = m.localT.toFixed(2);
      $('ltTimecode').textContent = `${m.localT.toFixed(2)}s / ${m.dur.toFixed(2)}s`;
      const inPct = (m.inDur / m.dur) * 100;
      const outPct = (m.outDur / m.dur) * 100;
      $('ltPhaseIn').style.width = `${inPct}%`;
      $('ltPhaseHold').style.width = `${Math.max(0, 100 - inPct - outPct)}%`;
      $('ltPhaseOut').style.width = `${outPct}%`;
    }
  }

  function tick(now) {
    if (!canvas.isConnected) return;
    const dt = Math.min(0.1, (now - lastFrameTs) / 1000);
    lastFrameTs = now;
    if (playing && !exporting) {
      currentTime += dt;
      if (currentTime >= state.duration) {
        if (state.loop) currentTime = currentTime % state.duration;
        else { currentTime = state.duration; playing = false; syncPlayBtn(); }
      }
      renderFrame(currentTime, false);
    } else if (bgVideo && !bgVideo.paused && !exporting) {
      renderFrame(currentTime, false);
    }
    rafId = requestAnimationFrame(tick);
  }

  function syncPlayBtn() {
    $('ltPlayIco').textContent = playing ? 'pause' : 'play_arrow';
    $('ltPlayLbl').textContent = playing ? 'Pause' : 'Play';
  }

  function syncControlsFromState() {
    $('ltPrimary').value = state.primary;
    $('ltSubtitle').value = state.subtitle;
    $('ltBadge').value = state.badge;
    $('ltFont').value = state.font;
    $('ltPosition').value = state.position;
    $('ltAccent').value = state.accent;
    $('ltSecondary').value = state.secondary;
    $('ltAccentHex').textContent = state.accent.toUpperCase();
    $('ltSecondaryHex').textContent = state.secondary.toUpperCase();
    $('ltScale').value = state.scale;
    $('ltScaleVal').textContent = `${state.scale}%`;
    $('ltDuration').value = state.duration;
    $('ltDurVal').textContent = `${Number(state.duration).toFixed(1)}s`;
    $('ltEasing').value = state.easing;
    $('ltRtl').checked = Boolean(state.rtl);
    $('ltUpperBadge').checked = Boolean(state.upperBadge);
    $('ltShadow').checked = Boolean(state.shadow);
    $('ltGuides').checked = Boolean(state.guides);
    $('ltExportBg').checked = Boolean(state.exportBg);
    $('ltLoop').checked = Boolean(state.loop);
    $('ltRtlPill').hidden = !state.rtl;
    $('ltModePill').innerHTML = (!state.exportBg || state.bgMode === 'transparent')
      ? '<span class="ms sm">layers</span>Alpha WebM Ready'
      : `<span class="ms sm">palette</span>Baking ${state.bgMode.toUpperCase()} BG`;

    wrap.className = 'lt-canvas-wrap' +
      (state.aspect === '9:16' ? ' portrait' : '') +
      (state.bgMode !== 'transparent' ? ` bg-${state.bgMode}` : '');

    document.querySelectorAll('#ltBgSeg button').forEach(b => b.classList.toggle('active', b.dataset.bg === state.bgMode));
    document.querySelectorAll('#ltAspectSeg button').forEach(b => b.classList.toggle('active', b.dataset.aspect === state.aspect));
    document.querySelectorAll('#ltFpsSeg button').forEach(b => b.classList.toggle('active', Number(b.dataset.fps) === Number(state.fps)));
    document.querySelectorAll('.lt-style-tile').forEach(b => b.classList.toggle('active', b.dataset.style === state.style));
    const meta = STYLES.find(s => s.id === state.style);
    if (meta) $('ltActiveStyleLbl').textContent = meta.name;
    syncPlayBtn();
  }

  // Pick best alpha-capable WebM codec
  function pickWebmMime() {
    if (typeof MediaRecorder === 'undefined') return null;
    const list = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    for (const mime of list) {
      try { if (MediaRecorder.isTypeSupported(mime)) return mime; } catch {}
    }
    return null;
  }

  function updateCodecLabel() {
    const m = pickWebmMime();
    $('ltCodecLbl').textContent = !m ? 'Unavailable' : m.includes('vp9') ? 'VP9 Alpha' : m.includes('vp8') ? 'VP8 WebM' : 'WebM';
  }

  async function exportWebm() {
    if (exporting) return;
    const mime = pickWebmMime();
    if (!mime) {
      SHELL.toast('MediaRecorder WebM is not supported in this browser.', true);
      return;
    }
    exporting = true;
    exportCancelled = false;
    const wasPlaying = playing;
    playing = false;
    syncPlayBtn();
    $('ltExportWebmBtn').disabled = true;
    $('ltExportPngBtn').disabled = true;
    $('ltProg').hidden = false;
    $('ltProgFill').style.width = '0%';
    $('ltProgPct').textContent = '0%';
    $('ltProgLbl').textContent = `Recording ${mime.includes('vp9') ? 'VP9 alpha' : 'WebM'}...`;

    try {
      const fps = Number(state.fps) || 30;
      const dur = clamp(Number(state.duration) || 5, 2, 12);
      const stream = canvas.captureStream(fps);
      const chunks = [];
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
      activeRecorder = rec;
      rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      const done = new Promise((resolve, reject) => {
        rec.onstop = () => resolve(new Blob(chunks, { type: mime }));
        rec.onerror = err => reject(err.error || err);
      });

      renderFrame(0, true);
      rec.start(100);
      const startTs = performance.now();
      await new Promise(resolve => {
        function step() {
          if (exportCancelled) { resolve(); return; }
          const elapsed = (performance.now() - startTs) / 1000;
          const t = Math.min(dur, elapsed);
          renderFrame(t, true);
          const pct = Math.min(100, Math.round((t / dur) * 100));
          $('ltProgFill').style.width = `${pct}%`;
          $('ltProgPct').textContent = `${pct}%`;
          if (elapsed >= dur) resolve();
          else setTimeout(step, Math.max(8, Math.floor(1000 / fps)));
        }
        step();
      });

      if (rec.state !== 'inactive') rec.stop();
      const blob = await done;
      stream.getTracks().forEach(tr => tr.stop());

      if (!exportCancelled && blob.size > 0) {
        const name = SHELL.saveBlob(blob, SHELL.makeFilename('lower_thirds', 'webm'));
        SHELL.toast(`Saved ${name} (${SHELL.fmtBytes(blob.size)})`);
      } else if (exportCancelled) {
        SHELL.toast('Export cancelled');
      }
    } catch (err) {
      console.error(err);
      SHELL.toast('WebM export failed: ' + (err.message || err), true);
    } finally {
      activeRecorder = null;
      exporting = false;
      playing = wasPlaying;
      $('ltExportWebmBtn').disabled = false;
      $('ltExportPngBtn').disabled = false;
      $('ltProg').hidden = true;
      syncPlayBtn();
      renderFrame(currentTime, false);
    }
  }

  function exportPng() {
    const m = computeMotion(currentTime);
    const snapT = (m.localT < 0.08 || m.localT > m.dur - 0.08) ? m.dur * 0.5 : currentTime;
    renderFrame(snapT, true);
    canvas.toBlob(blob => {
      renderFrame(currentTime, false);
      if (!blob) { SHELL.toast('Failed to render PNG', true); return; }
      const name = SHELL.saveBlob(blob, SHELL.makeFilename('lower_thirds', 'png'));
      SHELL.toast(`Saved ${name}`);
    }, 'image/png');
  }

  // Event bindings
  $('ltPlayBtn').onclick = () => {
    if (!playing && currentTime >= state.duration) currentTime = 0;
    playing = !playing;
    lastFrameTs = performance.now();
    syncPlayBtn();
  };
  $('ltRestartBtn').onclick = () => {
    currentTime = 0;
    playing = true;
    lastFrameTs = performance.now();
    syncPlayBtn();
    renderFrame(0, false);
  };
  $('ltPeakBtn').onclick = () => {
    playing = false;
    currentTime = state.duration * 0.5;
    syncPlayBtn();
    renderFrame(currentTime, false);
  };
  $('ltScrub').addEventListener('input', e => {
    playing = false;
    currentTime = Number(e.target.value) || 0;
    syncPlayBtn();
    renderFrame(currentTime, false);
  });

  // Inspector Tabs
  $('ltTabSeg').addEventListener('change', e => {
    const inp = e.target.closest('input[type="radio"][data-tab]');
    if (!inp) return;
    const tab = inp.dataset.tab;
    $('ltTabSeg').querySelectorAll('input[type="radio"][data-tab]').forEach(el => {
      const lbl = $('ltTabSeg').querySelector(`label[for="${el.id}"]`);
      if (lbl) lbl.setAttribute('aria-selected', el === inp ? 'true' : 'false');
    });
    document.querySelectorAll('.lt-panel-pane').forEach(p => { p.hidden = p.dataset.pane !== tab; });
  });

  // Backdrop switcher
  $('ltBgSeg').addEventListener('click', e => {
    const btn = e.target.closest('button[data-bg]');
    if (!btn) return;
    state.bgMode = btn.dataset.bg;
    if (state.bgMode === 'media' && !bgImage && !bgVideo) $('ltBgInput').click();
    syncControlsFromState();
    renderFrame(currentTime, false);
  });

  // Aspect & FPS segmented controls
  $('ltAspectSeg').addEventListener('click', e => {
    const btn = e.target.closest('button[data-aspect]');
    if (!btn) return;
    state.aspect = btn.dataset.aspect;
    syncControlsFromState();
    renderFrame(currentTime, false);
  });
  $('ltFpsSeg').addEventListener('click', e => {
    const btn = e.target.closest('button[data-fps]');
    if (!btn) return;
    state.fps = Number(btn.dataset.fps) || 30;
    syncControlsFromState();
  });

  // Presets
  document.querySelectorAll('.lt-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      Object.assign(state, p);
      currentTime = 0;
      playing = true;
      syncControlsFromState();
      renderFrame(0, false);
      SHELL.toast(`Applied ${btn.textContent.trim()} preset`);
    });
  });

  // Color palette quick buttons
  document.querySelectorAll('.lt-pal-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.accent = btn.dataset.c1;
      state.secondary = btn.dataset.c2;
      syncControlsFromState();
      renderFrame(currentTime, false);
    });
  });

  // Inputs
  const bindText = (id, key) => $(id).addEventListener('input', e => { state[key] = e.target.value; renderFrame(currentTime, false); });
  bindText('ltPrimary', 'primary');
  bindText('ltSubtitle', 'subtitle');
  bindText('ltBadge', 'badge');

  $('ltFont').addEventListener('change', e => { state.font = e.target.value; renderFrame(currentTime, false); });
  $('ltPosition').addEventListener('change', e => { state.position = e.target.value; renderFrame(currentTime, false); });
  $('ltEasing').addEventListener('change', e => { state.easing = e.target.value; currentTime = 0; playing = true; syncPlayBtn(); renderFrame(0, false); });
  $('ltAccent').addEventListener('input', e => { state.accent = e.target.value; $('ltAccentHex').textContent = e.target.value.toUpperCase(); renderFrame(currentTime, false); });
  $('ltSecondary').addEventListener('input', e => { state.secondary = e.target.value; $('ltSecondaryHex').textContent = e.target.value.toUpperCase(); renderFrame(currentTime, false); });
  $('ltScale').addEventListener('input', e => { state.scale = Number(e.target.value); $('ltScaleVal').textContent = `${state.scale}%`; renderFrame(currentTime, false); });
  $('ltDuration').addEventListener('input', e => {
    state.duration = Number(e.target.value);
    $('ltDurVal').textContent = `${state.duration.toFixed(1)}s`;
    if (currentTime > state.duration) currentTime = state.duration * 0.5;
    renderFrame(currentTime, false);
  });

  const bindCheck = (id, key) => $(id).addEventListener('change', e => {
    state[key] = Boolean(e.target.checked);
    syncControlsFromState();
    renderFrame(currentTime, false);
  });
  bindCheck('ltRtl', 'rtl');
  bindCheck('ltUpperBadge', 'upperBadge');
  bindCheck('ltShadow', 'shadow');
  bindCheck('ltGuides', 'guides');
  bindCheck('ltExportBg', 'exportBg');
  bindCheck('ltLoop', 'loop');

  // Optional media background upload
  $('ltUploadBgBtn').onclick = () => $('ltBgInput').click();
  $('ltBgInput').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
    if (bgVideo) { bgVideo.pause(); bgVideo = null; }
    bgImage = null;
    bgObjectUrl = URL.createObjectURL(file);
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.src = bgObjectUrl; v.muted = true; v.loop = true; v.playsInline = true;
      v.onloadeddata = () => { bgVideo = v; v.play().catch(() => {}); state.bgMode = 'media'; syncControlsFromState(); renderFrame(currentTime, false); };
    } else {
      const img = new Image();
      img.onload = () => { bgImage = img; state.bgMode = 'media'; syncControlsFromState(); renderFrame(currentTime, false); };
      img.src = bgObjectUrl;
    }
    $('ltBgFileLbl').textContent = `Loaded: ${file.name}`;
    $('ltClearBgBtn').hidden = false;
    e.target.value = '';
  });
  $('ltClearBgBtn').onclick = () => {
    if (bgVideo) { bgVideo.pause(); bgVideo = null; }
    bgImage = null;
    if (bgObjectUrl) { URL.revokeObjectURL(bgObjectUrl); bgObjectUrl = ''; }
    $('ltBgFileLbl').textContent = 'No background uploaded. Preview overlays cleanly on alpha.';
    $('ltClearBgBtn').hidden = true;
    state.bgMode = 'transparent';
    syncControlsFromState();
    renderFrame(currentTime, false);
  };

  // Export & share actions
  $('ltExportWebmBtn').onclick = exportWebm;
  $('ltExportPngBtn').onclick = exportPng;
  $('ltCancelExportBtn').onclick = () => {
    exportCancelled = true;
    if (activeRecorder && activeRecorder.state !== 'inactive') {
      try { activeRecorder.stop(); } catch {}
    }
  };
  $('ltCopyAiUrlBtn').onclick = async () => {
    if (!window.HeliumAI) return;
    const url = window.HeliumAI.makeLiveUrl('/lower-thirds', captureState());
    try { await navigator.clipboard.writeText(url); } catch {}
    SHELL.toast('Live editable link copied');
  };

  document.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
    if (e.code === 'Space') { e.preventDefault(); $('ltPlayBtn').click(); }
    else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) { $('ltRestartBtn').click(); }
  });

  function captureState() {
    return {
      style: state.style,
      primary: state.primary,
      subtitle: state.subtitle,
      badge: state.badge,
      accent: state.accent,
      secondary: state.secondary,
      font: state.font,
      position: state.position,
      aspect: state.aspect,
      scale: state.scale,
      duration: state.duration,
      easing: state.easing,
      rtl: state.rtl,
      upperBadge: state.upperBadge,
      shadow: state.shadow
    };
  }

  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    if (typeof s.style === 'string' && STYLES.some(x => x.id === s.style)) state.style = s.style;
    if (s.primary != null || s.name != null || s.title != null) state.primary = String(s.primary ?? s.name ?? s.title);
    if (s.subtitle != null || s.role != null) state.subtitle = String(s.subtitle ?? s.role);
    if (s.badge != null || s.handle != null) state.badge = String(s.badge ?? s.handle);
    if (typeof s.accent === 'string') state.accent = s.accent;
    if (typeof s.secondary === 'string') state.secondary = s.secondary;
    if (typeof s.font === 'string') state.font = s.font;
    if (['bottom-left', 'bottom-center', 'bottom-right', 'top-left'].includes(s.position)) state.position = s.position;
    if (['16:9', '9:16'].includes(s.aspect)) state.aspect = s.aspect;
    if (Number.isFinite(Number(s.scale))) state.scale = clamp(Number(s.scale), 60, 140);
    if (Number.isFinite(Number(s.duration))) state.duration = clamp(Number(s.duration), 2, 12);
    if (['slide', 'wipe', 'pop', 'fade'].includes(s.easing)) state.easing = s.easing;
    if (typeof s.rtl === 'boolean') state.rtl = s.rtl;
    if (typeof s.upperBadge === 'boolean') state.upperBadge = s.upperBadge;
    if (typeof s.shadow === 'boolean') state.shadow = s.shadow;
    currentTime = 0;
    playing = true;
    syncControlsFromState();
    renderFrame(0, false);
  }

  // Boot
  buildStyleGrid();
  updateCodecLabel();
  syncControlsFromState();
  renderFrame(currentTime, false);

  if (window.HeliumAI) {
    window.HeliumAI.init('lower-thirds', {
      slug: '/lower-thirds',
      apply: applyState,
      capture: captureState,
      describe: s => `${s.primary || s.name || 'Lower Third'} (${s.style || state.style})`
    });
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { if (canvas.isConnected) renderFrame(currentTime, false); });
  }
  rafId = requestAnimationFrame(tick);
})();
