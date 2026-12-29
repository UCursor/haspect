(() => {
  'use strict';

  HeliumShell.mountShell({
    activeId: 'mockup',
    title: 'Mockup Studio',
    subtitle: 'MacBook, iPhone, browser & 3D perspective frames'
  });

  const GRADIENTS = [
    { id: 'cobalt-mesh', name: 'Cobalt Mesh', stops: ['#0e153a', '#4050d0', '#7f8eff'], radial: ['#7f8eff', '#2e3ca8'], angle: 135 },
    { id: 'sunset-glow', name: 'Sunset Glow', stops: ['#2b1055', '#d53f8c', '#f6ad55'], radial: ['#fbb6ce', '#dd6b20'], angle: 135 },
    { id: 'emerald-aurora', name: 'Emerald Aurora', stops: ['#062c2b', '#0f766e', '#34d399'], radial: ['#6ee7b7', '#0e7490'], angle: 130 },
    { id: 'arctic-sky', name: 'Arctic Sky', stops: ['#dbeafe', '#93c5fd', '#c4b5fd'], radial: ['#ffffff', '#818cf8'], angle: 135 },
    { id: 'berry-velvet', name: 'Berry Velvet', stops: ['#1e1b4b', '#7c3aed', '#ec4899'], radial: ['#f472b6', '#4c1d95'], angle: 125 },
    { id: 'solar-amber', name: 'Solar Amber', stops: ['#451a03', '#ea580c', '#fbbf24'], radial: ['#fde68a', '#b91c1c'], angle: 135 },
    { id: 'cyber-neon', name: 'Cyber Neon', stops: ['#090d1f', '#0284c7', '#a855f7'], radial: ['#22d3ee', '#7e22ce'], angle: 140 },
    { id: 'peach-dusk', name: 'Peach Dusk', stops: ['#fed7aa', '#fda4af', '#c4b5fd'], radial: ['#fff7ed', '#fb7185'], angle: 135 },
    { id: 'midnight-ink', name: 'Midnight Ink', stops: ['#05070e', '#111827', '#334155'], radial: ['#475569', '#0f172a'], angle: 145 },
    { id: 'clean-paper', name: 'Clean Paper', stops: ['#f8fafc', '#e2e8f0', '#cbd5e1'], radial: ['#ffffff', '#dbeafe'], angle: 135 }
  ];

  const FRAME_NAMES = {
    browser: 'Browser',
    macbook: 'MacBook Pro',
    iphone: 'iPhone 16 Pro',
    glass: 'Glass Frame',
    perspective: '3D Perspective'
  };

  const DEFAULT_STATE = {
    frame: 'browser',
    bgMode: 'gradient',
    gradient: 'cobalt-mesh',
    solidColor: '#1e295b',
    transparent: false,
    dither: false,
    glare: true,
    url: 'helium-tools.pages.dev/mockup',
    chrome: 'dark',
    ratio: '16:9',
    padding: 72,
    radius: 16,
    shadow: 58,
    scale: 96,
    tiltX: 0,
    tiltY: 0,
    sample: 'dashboard',
    exportScale: 2
  };

  const state = { ...DEFAULT_STATE };
  let uploadedImg = null;
  let uploadedName = '';
  let sampleCache = {};
  let renderPending = false;

  const canvas = document.getElementById('mkCanvas');
  const ctx = canvas.getContext('2d');
  const stage = document.getElementById('mkStage');
  const fileInput = document.getElementById('mkFileInput');

  // --- Helpers ---
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function hexToRgb(hex) {
    const h = String(hex || '#1e295b').replace('#', '').trim();
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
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

  // Draw cover-fit image inside a clipped rounded rect
  function drawImageCover(c, img, x, y, w, h) {
    const iw = img.width || 1200;
    const ih = img.height || 750;
    const ir = iw / ih;
    const tr = w / h;
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (ir > tr) {
      sw = ih * tr;
      sx = (iw - sw) * 0.5;
    } else {
      sh = iw / tr;
      sy = (ih - sh) * 0.5;
    }
    c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  // --- Built-in Sample UI Generator (always crisp, instant live preview) ---
  function getSampleCanvas(kind) {
    if (sampleCache[kind]) return sampleCache[kind];
    const sc = document.createElement('canvas');
    if (kind === 'mobile') {
      sc.width = 780;
      sc.height = 1688;
      drawMobileSample(sc.getContext('2d'), sc.width, sc.height);
    } else if (kind === 'hero') {
      sc.width = 1440;
      sc.height = 900;
      drawHeroSample(sc.getContext('2d'), sc.width, sc.height);
    } else {
      sc.width = 1440;
      sc.height = 900;
      drawDashboardSample(sc.getContext('2d'), sc.width, sc.height);
    }
    sampleCache[kind] = sc;
    return sc;
  }

  function drawDashboardSample(c, w, h) {
    // Deep cobalt-midnight SaaS dashboard
    const bg = c.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0a0f24');
    bg.addColorStop(1, '#0d1430');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    // Subtle top ambient glow
    const g = c.createRadialGradient(w * 0.65, 0, 40, w * 0.65, 0, 720);
    g.addColorStop(0, 'rgba(86, 104, 255, 0.25)');
    g.addColorStop(1, 'rgba(86, 104, 255, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    // Left sidebar
    c.fillStyle = 'rgba(255, 255, 255, 0.03)';
    c.fillRect(0, 0, 260, h);
    c.fillStyle = 'rgba(130, 150, 255, 0.14)';
    c.fillRect(260, 0, 1, h);

    // Logo mark
    const lg = c.createLinearGradient(28, 30, 64, 66);
    lg.addColorStop(0, '#5668ff');
    lg.addColorStop(1, '#818cf8');
    roundRectPath(c, 28, 30, 36, 36, 10);
    c.fillStyle = lg;
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = '800 20px "Bricolage Grotesque", sans-serif';
    c.fillText('H', 40, 55);
    c.fillStyle = '#f4f6ff';
    c.font = '700 20px "Bricolage Grotesque", sans-serif';
    c.fillText('Helium Studio', 78, 55);

    // Nav items
    const navItems = ['Overview', 'Analytics', 'Exports', 'Templates', 'Team', 'Settings'];
    navItems.forEach((lbl, i) => {
      const y = 112 + i * 52;
      if (i === 0) {
        roundRectPath(c, 18, y - 8, 224, 42, 10);
        c.fillStyle = 'rgba(86, 104, 255, 0.22)';
        c.fill();
        c.strokeStyle = 'rgba(127, 142, 255, 0.45)';
        c.lineWidth = 1;
        c.stroke();
      }
      roundRectPath(c, 34, y + 6, 14, 14, 4);
      c.fillStyle = i === 0 ? '#7f8eff' : 'rgba(185, 195, 255, 0.28)';
      c.fill();
      c.fillStyle = i === 0 ? '#ffffff' : '#96a5ea';
      c.font = '600 15px "Inter", sans-serif';
      c.fillText(lbl, 62, y + 19);
    });

    // Header
    c.fillStyle = '#f4f6ff';
    c.font = '800 32px "Bricolage Grotesque", sans-serif';
    c.fillText('Studio Overview', 308, 66);
    c.fillStyle = '#8b9be0';
    c.font = '500 15px "Inter", sans-serif';
    c.fillText('Local render performance across 25 creator workflows', 308, 94);

    // Header action pill
    roundRectPath(c, w - 224, 40, 176, 44, 12);
    c.fillStyle = '#5668ff';
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = '600 15px "Inter", sans-serif';
    c.fillText('+ New Project', w - 190, 68);

    // 3 KPI cards
    const kpis = [
      { label: 'Assets Exported', val: '12,480', delta: '+28.4%' },
      { label: 'Avg Render Time', val: '0.42s', delta: '-19.2%' },
      { label: 'Cloud Bytes Sent', val: '0.0 MB', delta: '100% Local' }
    ];
    const kw = (w - 308 - 48 - 40) / 3;
    kpis.forEach((k, i) => {
      const x = 308 + i * (kw + 20);
      roundRectPath(c, x, 128, kw, 134, 16);
      c.fillStyle = 'rgba(20, 27, 61, 0.85)';
      c.fill();
      c.strokeStyle = 'rgba(127, 142, 255, 0.2)';
      c.lineWidth = 1.5;
      c.stroke();

      c.fillStyle = '#8b9be0';
      c.font = '500 14px "Inter", sans-serif';
      c.fillText(k.label, x + 24, 164);

      c.fillStyle = '#f4f6ff';
      c.font = '800 38px "Bricolage Grotesque", sans-serif';
      c.fillText(k.val, x + 24, 214);

      roundRectPath(c, x + kw - 112, 148, 88, 28, 99);
      c.fillStyle = i === 2 ? 'rgba(52, 211, 153, 0.16)' : 'rgba(86, 104, 255, 0.22)';
      c.fill();
      c.fillStyle = i === 2 ? '#6ee7b7' : '#a5b4fc';
      c.font = '600 12px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText(k.delta, x + kw - 68, 166);
      c.textAlign = 'left';
    });

    // Main chart card
    const cx = 308, cy = 286, cw = w - 356, ch = 330;
    roundRectPath(c, cx, cy, cw, ch, 18);
    c.fillStyle = 'rgba(17, 23, 52, 0.9)';
    c.fill();
    c.strokeStyle = 'rgba(127, 142, 255, 0.18)';
    c.lineWidth = 1.5;
    c.stroke();

    c.fillStyle = '#f4f6ff';
    c.font = '700 18px "Bricolage Grotesque", sans-serif';
    c.fillText('Export Throughput (Last 12 Weeks)', cx + 28, cy + 40);

    // Grid lines
    for (let i = 0; i < 4; i++) {
      const gy = cy + 84 + i * 56;
      c.fillStyle = 'rgba(130, 150, 255, 0.1)';
      c.fillRect(cx + 28, gy, cw - 56, 1);
    }

    // Area curve
    const pts = [0.22, 0.35, 0.3, 0.52, 0.46, 0.68, 0.61, 0.78, 0.74, 0.88, 0.82, 0.95];
    const gx0 = cx + 28, gxW = cw - 56, gyTop = cy + 78, gyH = 190;
    c.beginPath();
    pts.forEach((p, idx) => {
      const px = gx0 + (idx / (pts.length - 1)) * gxW;
      const py = gyTop + (1 - p) * gyH;
      if (idx === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    });
    const linePath = new Path2D();
    pts.forEach((p, idx) => {
      const px = gx0 + (idx / (pts.length - 1)) * gxW;
      const py = gyTop + (1 - p) * gyH;
      if (idx === 0) linePath.moveTo(px, py);
      else linePath.lineTo(px, py);
    });
    c.lineTo(gx0 + gxW, gyTop + gyH + 16);
    c.lineTo(gx0, gyTop + gyH + 16);
    c.closePath();
    const areaG = c.createLinearGradient(0, gyTop, 0, gyTop + gyH + 16);
    areaG.addColorStop(0, 'rgba(86, 104, 255, 0.45)');
    areaG.addColorStop(1, 'rgba(86, 104, 255, 0.0)');
    c.fillStyle = areaG;
    c.fill();
    c.strokeStyle = '#7f8eff';
    c.lineWidth = 4;
    c.lineJoin = 'round';
    c.stroke(linePath);

    pts.forEach((p, idx) => {
      if (idx % 2 === 1 || idx === pts.length - 1) {
        const px = gx0 + (idx / (pts.length - 1)) * gxW;
        const py = gyTop + (1 - p) * gyH;
        c.beginPath();
        c.arc(px, py, 6, 0, Math.PI * 2);
        c.fillStyle = '#ffffff';
        c.fill();
        c.strokeStyle = '#5668ff';
        c.lineWidth = 3;
        c.stroke();
      }
    });

    // Bottom table card
    roundRectPath(c, 308, 640, cw, 214, 18);
    c.fillStyle = 'rgba(17, 23, 52, 0.9)';
    c.fill();
    c.strokeStyle = 'rgba(127, 142, 255, 0.18)';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = '#f4f6ff';
    c.font = '700 17px "Bricolage Grotesque", sans-serif';
    c.fillText('Recent Local Exports', 336, 678);

    const rows = [
      ['launch_mockup_0xa41f.png', 'Mockup Studio', '2880 × 1620', '2x Retina'],
      ['release_notes_v24.png', 'Code & Quote Card', '1920 × 1080', 'Tokyo Night'],
      ['hero_demo_captions.mp4', 'Auto Captions', '1080 × 1920', '-14 LUFS']
    ];
    rows.forEach((r, idx) => {
      const ry = 710 + idx * 46;
      if (idx > 0) {
        c.fillStyle = 'rgba(130, 150, 255, 0.1)';
        c.fillRect(336, ry - 14, cw - 56, 1);
      }
      c.fillStyle = '#f4f6ff';
      c.font = '500 14px "JetBrains Mono", monospace';
      c.fillText(r[0], 336, ry + 12);
      c.fillStyle = '#9aa8ea';
      c.font = '500 14px "Inter", sans-serif';
      c.fillText(r[1], 680, ry + 12);
      c.fillStyle = '#8b9be0';
      c.font = '500 13px "JetBrains Mono", monospace';
      c.fillText(r[2], 910, ry + 12);
      roundRectPath(c, cx + cw - 148, ry - 8, 120, 28, 99);
      c.fillStyle = 'rgba(86, 104, 255, 0.18)';
      c.fill();
      c.fillStyle = '#a5b4fc';
      c.font = '600 12px "Inter", sans-serif';
      c.textAlign = 'center';
      c.fillText(r[3], cx + cw - 88, ry + 10);
      c.textAlign = 'left';
    });
  }

  function drawHeroSample(c, w, h) {
    const bg = c.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#f5f7ff');
    bg.addColorStop(1, '#e0e7ff');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    const orb = c.createRadialGradient(w * 0.5, h * 0.25, 30, w * 0.5, h * 0.25, 620);
    orb.addColorStop(0, 'rgba(86, 104, 255, 0.28)');
    orb.addColorStop(1, 'rgba(86, 104, 255, 0)');
    c.fillStyle = orb;
    c.fillRect(0, 0, w, h);

    // Top nav
    c.fillStyle = '#0c1240';
    c.font = '800 22px "Bricolage Grotesque", sans-serif';
    c.fillText('Helium Tools', 80, 68);
    c.fillStyle = '#475569';
    c.font = '500 16px "Inter", sans-serif';
    ['Features', 'Tools', 'Changelog', 'GitHub'].forEach((t, i) => c.fillText(t, 520 + i * 116, 66));
    roundRectPath(c, w - 210, 38, 130, 44, 12);
    c.fillStyle = '#4050d0';
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = '600 15px "Inter", sans-serif';
    c.textAlign = 'center';
    c.fillText('Launch App', w - 145, 66);

    // Badge
    roundRectPath(c, w / 2 - 148, 174, 296, 38, 99);
    c.fillStyle = 'rgba(64, 80, 208, 0.12)';
    c.fill();
    c.strokeStyle = 'rgba(64, 80, 208, 0.35)';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = '#3342b8';
    c.font = '600 14px "JetBrains Mono", monospace';
    c.fillText('100% LOCAL · ZERO UPLOADS', w / 2, 198);

    // Headline
    c.fillStyle = '#0c1240';
    c.font = '800 78px "Bricolage Grotesque", sans-serif';
    c.fillText('Ship studio visuals', w / 2, 310);
    c.fillStyle = '#4050d0';
    c.fillText('straight from browser.', w / 2, 396);

    c.fillStyle = '#475569';
    c.font = '500 22px "Inter", sans-serif';
    c.fillText('Frame screenshots, style code cards, cut silence, and export 2x Retina assets.', w / 2, 464);

    // CTAs
    roundRectPath(c, w / 2 - 210, 514, 200, 58, 14);
    c.fillStyle = '#4050d0';
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = '700 17px "Inter", sans-serif';
    c.fillText('Open Studio', w / 2 - 110, 550);

    roundRectPath(c, w / 2 + 12, 514, 198, 58, 14);
    c.fillStyle = '#ffffff';
    c.fill();
    c.strokeStyle = 'rgba(12, 18, 64, 0.18)';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#0c1240';
    c.fillText('Browse 25 Tools', w / 2 + 111, 550);

    // Feature cards row
    c.textAlign = 'left';
    const cards = [
      ['Instant Previews', 'Zero queue time with WebGL & Canvas rendering.'],
      ['Crisp 2x / 3x PNG', 'Sharp typography and optional alpha transparency.'],
      ['AI Co-Edit Links', 'Share editable JSON state right inside a URL.']
    ];
    cards.forEach((item, i) => {
      const x = 110 + i * 415;
      roundRectPath(c, x, 646, 390, 168, 18);
      c.fillStyle = '#ffffff';
      c.fill();
      c.strokeStyle = 'rgba(64, 80, 208, 0.16)';
      c.lineWidth = 1.5;
      c.stroke();
      roundRectPath(c, x + 28, 676, 42, 42, 12);
      c.fillStyle = 'rgba(64, 80, 208, 0.12)';
      c.fill();
      c.fillStyle = '#0c1240';
      c.font = '700 22px "Bricolage Grotesque", sans-serif';
      c.fillText(item[0], x + 28, 750);
      c.fillStyle = '#475569';
      c.font = '500 15px "Inter", sans-serif';
      c.fillText(item[1].slice(0, 38), x + 28, 782);
    });
  }

  function drawMobileSample(c, w, h) {
    const bg = c.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#070a1c');
    bg.addColorStop(1, '#11183c');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    // Status bar space
    c.fillStyle = '#f8fafc';
    c.font = '600 28px "Inter", sans-serif';
    c.fillText('9:41', 64, 82);

    // Top greeting
    c.fillStyle = '#8b9be0';
    c.font = '500 26px "Inter", sans-serif';
    c.fillText('Tuesday, Dec 27', 52, 198);
    c.fillStyle = '#ffffff';
    c.font = '800 54px "Bricolage Grotesque", sans-serif';
    c.fillText('Creator Feed', 52, 260);

    // Featured card
    const cardG = c.createLinearGradient(52, 310, w - 52, 760);
    cardG.addColorStop(0, '#4050d0');
    cardG.addColorStop(1, '#7c3aed');
    roundRectPath(c, 52, 310, w - 104, 440, 38);
    c.fillStyle = cardG;
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.82)';
    c.font = '600 22px "JetBrains Mono", monospace';
    c.fillText('NEW RELEASE · v2.4', 96, 382);
    c.fillStyle = '#ffffff';
    c.font = '800 56px "Bricolage Grotesque", sans-serif';
    c.fillText('Mockup Studio', 96, 468);
    c.fillText('for mobile.', 96, 534);
    c.fillStyle = 'rgba(255,255,255,0.88)';
    c.font = '500 26px "Inter", sans-serif';
    c.fillText('Drag to tilt, add Bayer dither,', 96, 610);
    c.fillText('export transparent 2x PNGs.', 96, 648);

    // Mini metric pills
    const items = [
      ['Exports Today', '148', '+34%'],
      ['Active Presets', '12', 'Synced'],
      ['Avg Resolution', '2x', 'Retina']
    ];
    items.forEach((it, i) => {
      const y = 796 + i * 190;
      roundRectPath(c, 52, y, w - 104, 158, 30);
      c.fillStyle = 'rgba(255,255,255,0.06)';
      c.fill();
      c.strokeStyle = 'rgba(130, 150, 255, 0.22)';
      c.lineWidth = 2;
      c.stroke();

      c.fillStyle = '#9aa8ea';
      c.font = '500 26px "Inter", sans-serif';
      c.fillText(it[0], 96, y + 60);
      c.fillStyle = '#ffffff';
      c.font = '800 56px "Bricolage Grotesque", sans-serif';
      c.fillText(it[1], 96, y + 124);

      roundRectPath(c, w - 252, y + 52, 160, 54, 99);
      c.fillStyle = 'rgba(86, 104, 255, 0.26)';
      c.fill();
      c.fillStyle = '#c7d2fe';
      c.font = '600 24px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText(it[2], w - 172, y + 88);
      c.textAlign = 'left';
    });

    // Bottom pill nav
    roundRectPath(c, 74, h - 156, w - 148, 92, 46);
    c.fillStyle = 'rgba(18, 25, 58, 0.94)';
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    c.lineWidth = 2;
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(178 + i * 140, h - 110, 18, 0, Math.PI * 2);
      c.fillStyle = i === 0 ? '#7f8eff' : 'rgba(255,255,255,0.28)';
      c.fill();
    }
  }

  function getActiveSource() {
    if (uploadedImg) return uploadedImg;
    if (state.frame === 'iphone' && state.sample === 'dashboard') {
      return getSampleCanvas('mobile');
    }
    return getSampleCanvas(state.sample);
  }

  // --- Compute Canvas Dimensions ---
  function getCanvasSize() {
    const src = getActiveSource();
    const sr = (src.width || 1440) / Math.max(1, src.height || 900);
    const scaleMult = state.exportScale || 2;
    let bw = 1280, bh = 720;
    if (state.ratio === '16:9') { bw = 1280; bh = 720; }
    else if (state.ratio === '4:3') { bw = 1200; bh = 900; }
    else if (state.ratio === '1:1') { bw = 1080; bh = 1080; }
    else if (state.ratio === '9:16') { bw = 810; bh = 1440; }
    else {
      // Auto matches frame + source natural ratio
      let targetRatio = sr;
      if (state.frame === 'iphone') targetRatio = 0.62;
      else if (state.frame === 'macbook') targetRatio = 1.6;
      else targetRatio = clamp(sr, 0.55, 2.1);
      if (targetRatio >= 1) {
        bw = 1280;
        bh = Math.round(1280 / targetRatio);
      } else {
        bh = 1280;
        bw = Math.round(1280 * targetRatio);
      }
    }
    return {
      baseW: bw,
      baseH: bh,
      w: Math.round(bw * scaleMult * 0.75), // crisp 1920×1080 at 2x 16:9, 2880×1620 at 3x
      h: Math.round(bh * scaleMult * 0.75)
    };
  }

  // --- Render Background (Gradient / Solid / Transparent + Bayer Dither) ---
  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  function drawBackground(c, w, h) {
    c.clearRect(0, 0, w, h);
    if (state.transparent) return;

    if (state.bgMode === 'solid') {
      c.fillStyle = state.solidColor;
      c.fillRect(0, 0, w, h);
    } else {
      const grad = GRADIENTS.find(g => g.id === state.gradient) || GRADIENTS[0];
      const radAngle = (grad.angle || 135) * Math.PI / 180;
      const dx = Math.cos(radAngle) * w * 0.5;
      const dy = Math.sin(radAngle) * h * 0.5;
      const lg = c.createLinearGradient(w * 0.5 - dx, h * 0.5 - dy, w * 0.5 + dx, h * 0.5 + dy);
      lg.addColorStop(0, grad.stops[0]);
      lg.addColorStop(0.55, grad.stops[1]);
      lg.addColorStop(1, grad.stops[2]);
      c.fillStyle = lg;
      c.fillRect(0, 0, w, h);

      // Vibrant mesh glow orbs
      const r1 = c.createRadialGradient(w * 0.18, h * 0.18, 0, w * 0.18, h * 0.18, Math.max(w, h) * 0.62);
      r1.addColorStop(0, grad.radial[0] + '66');
      r1.addColorStop(1, grad.radial[0] + '00');
      c.fillStyle = r1;
      c.fillRect(0, 0, w, h);

      const r2 = c.createRadialGradient(w * 0.84, h * 0.82, 0, w * 0.84, h * 0.82, Math.max(w, h) * 0.58);
      r2.addColorStop(0, grad.radial[1] + '77');
      r2.addColorStop(1, grad.radial[1] + '00');
      c.fillStyle = r2;
      c.fillRect(0, 0, w, h);
    }

    if (state.dither) {
      // Apply crisp 4x4 ordered Bayer dither at scaled block size
      const block = Math.max(2, Math.round(Math.min(w, h) / 280));
      const dw = Math.ceil(w / block);
      const dh = Math.ceil(h / block);
      const tmp = document.createElement('canvas');
      tmp.width = dw;
      tmp.height = dh;
      const tc = tmp.getContext('2d');
      tc.drawImage(canvas, 0, 0, dw, dh);
      const imgData = tc.getImageData(0, 0, dw, dh);
      const d = imgData.data;
      const levels = 6;
      const step = 255 / levels;
      const spread = step * 0.85;
      for (let y = 0; y < dh; y++) {
        const row = BAYER4[y & 3];
        for (let x = 0; x < dw; x++) {
          const i = (y * dw + x) * 4;
          const b = (row[x & 3] / 16 - 0.5) * spread;
          d[i] = clamp(Math.round((d[i] + b) / step) * step, 0, 255);
          d[i + 1] = clamp(Math.round((d[i + 1] + b) / step) * step, 0, 255);
          d[i + 2] = clamp(Math.round((d[i + 2] + b) / step) * step, 0, 255);
        }
      }
      tc.putImageData(imgData, 0, 0);
      c.save();
      c.imageSmoothingEnabled = false;
      c.drawImage(tmp, 0, 0, w, h);
      c.restore();
    }
  }

  // --- Render Offscreen Device Mockup Canvas ---
  function renderDeviceCanvas(maxW, maxH) {
    const src = getActiveSource();
    const sr = (src.width || 1440) / Math.max(1, src.height || 900);
    const frame = state.frame;
    const padMargin = Math.ceil(Math.min(maxW, maxH) * 0.01);
    const availW = Math.max(80, maxW - padMargin * 2);
    const availH = Math.max(80, maxH - padMargin * 2);
    const dark = state.chrome !== 'light';
    const userR = state.radius * (Math.max(maxW, maxH) / 900);

    const dc = document.createElement('canvas');
    const c = dc.getContext('2d');

    if (frame === 'browser') {
      const barH = Math.round(clamp(availH * 0.068, 34, 56));
      let imgW = availW;
      let imgH = imgW / sr;
      if (imgH + barH > availH) {
        imgH = availH - barH;
        imgW = imgH * sr;
      }
      const fw = Math.round(imgW);
      const fh = Math.round(imgH + barH);
      dc.width = fw;
      dc.height = fh;

      const rad = Math.max(6, Math.round(userR * 1.1));
      roundRectPath(c, 0, 0, fw, fh, rad);
      c.save();
      c.clip();

      // Chrome background
      c.fillStyle = dark ? '#161b2e' : '#f1f5f9';
      c.fillRect(0, 0, fw, barH);
      c.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.1)';
      c.fillRect(0, barH - 1, fw, 1);

      // Traffic lights
      const dotY = barH * 0.5;
      const dotR = Math.max(4, barH * 0.145);
      const dotGap = dotR * 3.1;
      const dotStart = barH * 0.48;
      ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
        c.beginPath();
        c.arc(dotStart + i * dotGap, dotY, dotR, 0, Math.PI * 2);
        c.fillStyle = col;
        c.fill();
      });

      // URL pill
      const urlW = Math.min(fw * 0.56, Math.max(180, fw - dotStart * 4 - dotGap * 2));
      const urlH = barH * 0.56;
      const urlX = (fw - urlW) * 0.5;
      const urlY = (barH - urlH) * 0.5;
      roundRectPath(c, urlX, urlY, urlW, urlH, urlH * 0.34);
      c.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.92)';
      c.fill();
      c.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
      c.lineWidth = 1;
      c.stroke();

      // URL text
      const urlText = (state.url || 'helium-tools.pages.dev').trim();
      c.fillStyle = dark ? 'rgba(226, 232, 240, 0.85)' : 'rgba(51, 65, 85, 0.9)';
      c.font = `500 ${Math.round(urlH * 0.48)}px "Inter", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.save();
      roundRectPath(c, urlX + 12, urlY, urlW - 24, urlH, 4);
      c.clip();
      c.fillText(urlText, fw * 0.5, dotY + 0.5);
      c.restore();

      // Image area
      c.fillStyle = dark ? '#0b0e1e' : '#ffffff';
      c.fillRect(0, barH, fw, fh - barH);
      drawImageCover(c, src, 0, barH, fw, fh - barH);
      c.restore();

      // Crisp outer border
      roundRectPath(c, 0.75, 0.75, fw - 1.5, fh - 1.5, rad);
      c.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.16)';
      c.lineWidth = 1.5;
      c.stroke();
      return { canvas: dc, radius: rad, isMacbook: false };
    }

    if (frame === 'macbook') {
      // Unibody MacBook Pro proportions: screen ratio ~1.58, base width = screenW * 1.18
      let totalW = availW;
      let screenW = totalW / 1.18;
      let bezelPad = screenW * 0.022;
      let screenH = screenW * 0.63;
      let baseH = screenW * 0.056;
      let lidH = screenH + bezelPad * 2;
      let totalH = lidH + baseH;

      if (totalH > availH) {
        const s = availH / totalH;
        totalW *= s;
        screenW *= s;
        bezelPad *= s;
        screenH *= s;
        baseH *= s;
        lidH *= s;
        totalH *= s;
      }

      dc.width = Math.ceil(totalW);
      dc.height = Math.ceil(totalH);
      const lidX = (dc.width - (screenW + bezelPad * 2)) * 0.5;
      const lidW = screenW + bezelPad * 2;
      const lidR = Math.max(10, lidW * 0.032);

      // Outer aluminum/midnight lid rim
      roundRectPath(c, lidX, 0, lidW, lidH, lidR);
      const rimG = c.createLinearGradient(lidX, 0, lidX + lidW, lidH);
      if (dark) {
        rimG.addColorStop(0, '#333b4f');
        rimG.addColorStop(0.5, '#1a1f2d');
        rimG.addColorStop(1, '#2d3548');
      } else {
        rimG.addColorStop(0, '#e2e8f0');
        rimG.addColorStop(0.5, '#cbd5e1');
        rimG.addColorStop(1, '#f1f5f9');
      }
      c.fillStyle = rimG;
      c.fill();

      // Inner black display bezel
      const bz = Math.max(2, bezelPad * 0.25);
      roundRectPath(c, lidX + bz, bz, lidW - bz * 2, lidH - bz * 2, Math.max(8, lidR - bz));
      c.fillStyle = '#090b10';
      c.fill();

      // Screen viewport
      const sx = lidX + bezelPad;
      const sy = bezelPad;
      const innerR = Math.max(6, lidR * 0.55);
      roundRectPath(c, sx, sy, screenW, screenH, innerR);
      c.save();
      c.clip();
      c.fillStyle = '#05070e';
      c.fillRect(sx, sy, screenW, screenH);
      drawImageCover(c, src, sx, sy, screenW, screenH);
      c.restore();

      // Camera notch
      const notchW = screenW * 0.13;
      const notchH = Math.max(8, bezelPad * 0.92);
      const nx = lidX + (lidW - notchW) * 0.5;
      c.beginPath();
      c.moveTo(nx, sy);
      c.lineTo(nx + notchW, sy);
      c.lineTo(nx + notchW, sy + notchH - 6);
      c.quadraticCurveTo(nx + notchW, sy + notchH, nx + notchW - 6, sy + notchH);
      c.lineTo(nx + 6, sy + notchH);
      c.quadraticCurveTo(nx, sy + notchH, nx, sy + notchH - 6);
      c.closePath();
      c.fillStyle = '#090b10';
      c.fill();
      c.beginPath();
      c.arc(lidX + lidW * 0.5, sy + notchH * 0.45, Math.max(1.5, notchH * 0.18), 0, Math.PI * 2);
      c.fillStyle = '#1f2937';
      c.fill();

      // Hinge lip
      const by = lidH - 2;
      const bh = baseH + 2;
      const baseG = c.createLinearGradient(0, by, dc.width, by);
      if (dark) {
        baseG.addColorStop(0, '#1e2433');
        baseG.addColorStop(0.12, '#3d465c');
        baseG.addColorStop(0.5, '#2b3244');
        baseG.addColorStop(0.88, '#3d465c');
        baseG.addColorStop(1, '#1e2433');
      } else {
        baseG.addColorStop(0, '#94a3b8');
        baseG.addColorStop(0.14, '#e2e8f0');
        baseG.addColorStop(0.5, '#f8fafc');
        baseG.addColorStop(0.86, '#e2e8f0');
        baseG.addColorStop(1, '#94a3b8');
      }
      c.beginPath();
      c.moveTo(2, by);
      c.lineTo(dc.width - 2, by);
      c.lineTo(dc.width - 2, by + bh * 0.52);
      c.quadraticCurveTo(dc.width - 2, by + bh, dc.width - bh * 0.9, by + bh);
      c.lineTo(bh * 0.9, by + bh);
      c.quadraticCurveTo(2, by + bh, 2, by + bh * 0.52);
      c.closePath();
      c.fillStyle = baseG;
      c.fill();

      // Bottom subtle shadow line
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fillRect(bh * 0.85, by + bh - 3, dc.width - bh * 1.7, 3);

      // Center thumb indentation
      const indentW = dc.width * 0.14;
      const indentH = Math.max(4, bh * 0.34);
      roundRectPath(c, (dc.width - indentW) * 0.5, by, indentW, indentH, indentH * 0.45);
      c.fillStyle = dark ? '#111521' : '#94a3b8';
      c.fill();

      return { canvas: dc, radius: 12, isMacbook: true };
    }

    if (frame === 'iphone') {
      // iPhone 16 Pro aspect ~ 1 : 2.06
      const aspect = 1 / 2.06;
      let phH = availH;
      let phW = phH * aspect;
      if (phW > availW) {
        phW = availW;
        phH = phW / aspect;
      }
      const btnOut = Math.max(2, phW * 0.014);
      dc.width = Math.ceil(phW + btnOut * 2);
      dc.height = Math.ceil(phH);
      const px = btnOut;
      const outerR = phW * 0.168;

      // Side buttons
      c.fillStyle = dark ? '#3a3f4b' : '#b8c0ce';
      roundRectPath(c, 0, phH * 0.17, btnOut + 2, phH * 0.04, 2); c.fill();
      roundRectPath(c, 0, phH * 0.24, btnOut + 2, phH * 0.072, 2); c.fill();
      roundRectPath(c, 0, phH * 0.33, btnOut + 2, phH * 0.072, 2); c.fill();
      roundRectPath(c, dc.width - btnOut - 2, phH * 0.27, btnOut + 2, phH * 0.105, 2); c.fill();

      // Titanium body
      const tiG = c.createLinearGradient(px, 0, px + phW, phH);
      if (dark) {
        tiG.addColorStop(0, '#5a6170');
        tiG.addColorStop(0.25, '#252932');
        tiG.addColorStop(0.65, '#434a59');
        tiG.addColorStop(1, '#1d2028');
      } else {
        tiG.addColorStop(0, '#f1f5f9');
        tiG.addColorStop(0.4, '#cbd5e1');
        tiG.addColorStop(0.75, '#e2e8f0');
        tiG.addColorStop(1, '#94a3b8');
      }
      roundRectPath(c, px, 0, phW, phH, outerR);
      c.fillStyle = tiG;
      c.fill();

      // Black display bezel
      const bz = phW * 0.022;
      roundRectPath(c, px + bz, bz, phW - bz * 2, phH - bz * 2, outerR - bz);
      c.fillStyle = '#05060a';
      c.fill();

      // Inner screen
      const sbz = phW * 0.04;
      const sw = phW - sbz * 2;
      const sh = phH - sbz * 2;
      const screenR = Math.max(12, outerR - sbz * 0.92);
      roundRectPath(c, px + sbz, sbz, sw, sh, screenR);
      c.save();
      c.clip();
      c.fillStyle = '#0a0e1d';
      c.fillRect(px + sbz, sbz, sw, sh);
      drawImageCover(c, src, px + sbz, sbz, sw, sh);
      c.restore();

      // Dynamic Island
      const diW = sw * 0.3;
      const diH = Math.max(14, sw * 0.088);
      const diX = px + (phW - diW) * 0.5;
      const diY = sbz + sh * 0.024;
      roundRectPath(c, diX, diY, diW, diH, diH * 0.5);
      c.fillStyle = '#030408';
      c.fill();
      c.beginPath();
      c.arc(diX + diW * 0.78, diY + diH * 0.5, diH * 0.2, 0, Math.PI * 2);
      c.fillStyle = '#151c33';
      c.fill();

      // Outer specular rim highlight
      roundRectPath(c, px + 1, 1, phW - 2, phH - 2, outerR);
      c.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.72)';
      c.lineWidth = 1.5;
      c.stroke();

      return { canvas: dc, radius: outerR, isMacbook: false };
    }

    if (frame === 'glass') {
      const bezel = Math.round(clamp(Math.min(availW, availH) * 0.036, 12, 32));
      let imgW = availW - bezel * 2;
      let imgH = imgW / sr;
      if (imgH + bezel * 2 > availH) {
        imgH = availH - bezel * 2;
        imgW = imgH * sr;
      }
      const fw = Math.round(imgW + bezel * 2);
      const fh = Math.round(imgH + bezel * 2);
      dc.width = fw;
      dc.height = fh;
      const innerR = Math.max(6, Math.round(userR));
      const outerR = innerR + bezel * 0.72;

      // Frosted outer card
      roundRectPath(c, 0, 0, fw, fh, outerR);
      const g = c.createLinearGradient(0, 0, fw, fh);
      g.addColorStop(0, dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.68)');
      g.addColorStop(1, dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.36)');
      c.fillStyle = g;
      c.fill();

      // Specular glass border
      c.strokeStyle = dark ? 'rgba(255,255,255,0.38)' : 'rgba(255,255,255,0.92)';
      c.lineWidth = 2;
      c.stroke();

      // Inner image
      roundRectPath(c, bezel, bezel, imgW, imgH, innerR);
      c.save();
      c.clip();
      drawImageCover(c, src, bezel, bezel, imgW, imgH);
      c.restore();

      roundRectPath(c, bezel, bezel, imgW, imgH, innerR);
      c.strokeStyle = dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)';
      c.lineWidth = 1;
      c.stroke();

      return { canvas: dc, radius: outerR, isMacbook: false };
    }

    // 'perspective' frame: clean crisp rounded card with subtle hairline border
    let imgW = availW;
    let imgH = imgW / sr;
    if (imgH > availH) {
      imgH = availH;
      imgW = imgH * sr;
    }
    const fw = Math.round(imgW);
    const fh = Math.round(imgH);
    dc.width = fw;
    dc.height = fh;
    const rad = Math.max(4, Math.round(userR));
    roundRectPath(c, 0, 0, fw, fh, rad);
    c.save();
    c.clip();
    drawImageCover(c, src, 0, 0, fw, fh);
    c.restore();

    roundRectPath(c, 0.75, 0.75, fw - 1.5, fh - 1.5, rad);
    c.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.16)';
    c.lineWidth = 1.5;
    c.stroke();

    return { canvas: dc, radius: rad, isMacbook: false };
  }

  // --- Reusable WebGL 3D Perspective Renderer (crisp bilinear quad, zero seams) ---
  let glHelper = null;
  function getGlHelper() {
    if (glHelper === false) return null;
    if (glHelper) return glHelper;
    try {
      const glCanvas = document.createElement('canvas');
      const gl = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
      if (!gl) { glHelper = false; return null; }

      const vs = `
        attribute vec2 aPos;
        attribute vec2 aUv;
        uniform mat4 uMvp;
        varying vec2 vUv;
        void main() {
          vUv = aUv;
          gl_Position = uMvp * vec4(aPos, 0.0, 1.0);
        }
      `;
      const fs = `
        precision mediump float;
        uniform sampler2D uTex;
        uniform float uGlare;
        uniform vec2 uTilt;
        varying vec2 vUv;
        void main() {
          vec4 col = texture2D(uTex, vUv);
          if (col.a <= 0.004) discard;
          if (uGlare > 0.5) {
            float shift = uTilt.y * 0.65 - uTilt.x * 0.35;
            float band = smoothstep(0.55, 0.0, abs((vUv.x * 0.72 + vUv.y * 0.52) - (0.38 + shift)));
            float sheen = band * 0.095 * col.a;
            col.rgb += sheen;
          }
          gl_FragColor = col;
        }
      `;
      const comp = (t, src) => {
        const s = gl.createShader(t);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
      };
      const v = comp(gl.VERTEX_SHADER, vs);
      const f = comp(gl.FRAGMENT_SHADER, fs);
      if (!v || !f) { glHelper = false; return null; }
      const prog = gl.createProgram();
      gl.attachShader(prog, v);
      gl.attachShader(prog, f);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { glHelper = false; return null; }
      gl.useProgram(prog);

      const posBuf = gl.createBuffer();
      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      const aUv = gl.getAttribLocation(prog, 'aUv');
      gl.enableVertexAttribArray(aUv);
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

      glHelper = {
        canvas: glCanvas,
        gl,
        prog,
        posBuf,
        tex,
        aPos: gl.getAttribLocation(prog, 'aPos'),
        uMvp: gl.getUniformLocation(prog, 'uMvp'),
        uGlare: gl.getUniformLocation(prog, 'uGlare'),
        uTilt: gl.getUniformLocation(prog, 'uTilt')
      };
      return glHelper;
    } catch {
      glHelper = false;
      return null;
    }
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        out[j * 4 + i] =
          a[0 * 4 + i] * b[j * 4 + 0] +
          a[1 * 4 + i] * b[j * 4 + 1] +
          a[2 * 4 + i] * b[j * 4 + 2] +
          a[3 * 4 + i] * b[j * 4 + 3];
      }
    }
    return out;
  }

  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mat4RotX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  }

  function mat4RotY(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  }

  function mat4Translate(x, y, z) {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  }

  function renderPerspectiveWebGL(deviceCanvas, outW, outH, tiltXDeg, tiltYDeg, glare) {
    const h = getGlHelper();
    if (!h) return null;
    const { gl, canvas: glC, prog, posBuf, tex, aPos, uMvp, uGlare, uTilt } = h;
    glC.width = outW;
    glC.height = outH;
    gl.viewport(0, 0, outW, outH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, deviceCanvas);

    // Compute normalized quad dimensions in view space matching output pixel ratio
    const qw = (deviceCanvas.width / outH) * 1.0;
    const qh = (deviceCanvas.height / outH) * 1.0;
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -qw, qh,
       qw, qh,
      -qw, -qh,
       qw, -qh
    ]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const fov = 36 * Math.PI / 180;
    const dist = 1 / Math.tan(fov / 2); // exact camera distance so z=0 maps 1:1 to output height
    const proj = mat4Perspective(fov, outW / outH, 0.2, 40);
    const rx = (tiltXDeg * Math.PI) / 180;
    const ry = (tiltYDeg * Math.PI) / 180;
    // Slight zoom-back when heavily tilted so corners don't clip aggressively
    const pushBack = Math.abs(Math.sin(ry)) * qw * 0.62 + Math.abs(Math.sin(rx)) * qh * 0.62;
    const mvp = mat4Mul(proj, mat4Mul(mat4Translate(0, 0, -(dist + pushBack)), mat4Mul(mat4RotY(ry), mat4RotX(rx))));

    gl.uniformMatrix4fv(uMvp, false, mvp);
    gl.uniform1f(uGlare, glare ? 1.0 : 0.0);
    gl.uniform2f(uTilt, tiltXDeg / 28, tiltYDeg / 28);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return glC;
  }

  // Fallback 2D strip perspective renderer if WebGL unavailable
  function renderPerspectiveFallback(targetCtx, deviceCanvas, w, h, tiltXDeg, tiltYDeg) {
    const dw = deviceCanvas.width;
    const dh = deviceCanvas.height;
    const strips = 64;
    const skewX = Math.sin(tiltYDeg * Math.PI / 180) * 0.22;
    const scaleY = Math.cos(tiltXDeg * Math.PI / 180);
    const persp = Math.sin(tiltXDeg * Math.PI / 180) * 0.16;
    targetCtx.save();
    targetCtx.translate(w * 0.5, h * 0.5);
    for (let i = 0; i < strips; i++) {
      const t0 = i / strips;
      const t1 = (i + 1) / strips;
      const sy = t0 * dh;
      const sh = Math.max(1, (t1 - t0) * dh);
      const yNorm = t0 - 0.5;
      const rowScale = 1 + yNorm * persp;
      const rowW = dw * rowScale;
      const rowX = -rowW * 0.5 + yNorm * skewX * dh * 0.35;
      const rowY = yNorm * dh * scaleY;
      targetCtx.drawImage(deviceCanvas, 0, sy, dw, sh, rowX, rowY, rowW, Math.max(1.5, sh * scaleY + 0.8));
    }
    targetCtx.restore();
  }

  // --- Main Render Pipeline ---
  function render() {
    renderPending = false;
    const dim = getCanvasSize();
    const { w, h } = dim;
    canvas.width = w;
    canvas.height = h;

    // 1. Background
    drawBackground(ctx, w, h);

    // 2. Device bounds after padding & scale
    const padPx = state.padding * (Math.min(w, h) / 720);
    const availW = Math.max(80, w - padPx * 2);
    const availH = Math.max(80, h - padPx * 2);
    const scaleF = state.scale / 100;
    const devRes = renderDeviceCanvas(availW * scaleF, availH * scaleF);
    const dc = devRes.canvas;

    const tiltX = state.tiltX;
    const tiltY = state.tiltY;
    const hasTilt = Math.abs(tiltX) > 0.2 || Math.abs(tiltY) > 0.2;
    const shNorm = state.shadow / 100;

    // 3. Layered soft drop shadow behind device
    if (shNorm > 0.01) {
      const ox = -tiltY * (w / 460);
      const oy = Math.min(w, h) * 0.028 * shNorm + tiltX * (h / 520);
      const blur = Math.min(w, h) * (0.04 + 0.095 * shNorm);
      ctx.save();
      ctx.shadowColor = `rgba(4, 7, 20, ${(0.18 + 0.44 * shNorm).toFixed(3)})`;
      ctx.shadowBlur = blur;
      ctx.shadowOffsetX = ox;
      ctx.shadowOffsetY = oy;

      if (hasTilt) {
        const glC = renderPerspectiveWebGL(dc, w, h, tiltX, tiltY, false);
        if (glC) ctx.drawImage(glC, 0, 0);
        else renderPerspectiveFallback(ctx, dc, w, h, tiltX, tiltY);
      } else {
        const dx = (w - dc.width) * 0.5;
        const dy = (h - dc.height) * 0.5;
        ctx.drawImage(dc, dx, dy);
      }
      ctx.restore();
    }

    // 4. Crisp foreground device pass
    if (hasTilt) {
      const glC = renderPerspectiveWebGL(dc, w, h, tiltX, tiltY, state.glare);
      if (glC) {
        ctx.drawImage(glC, 0, 0);
      } else {
        renderPerspectiveFallback(ctx, dc, w, h, tiltX, tiltY);
      }
    } else {
      const dx = Math.round((w - dc.width) * 0.5);
      const dy = Math.round((h - dc.height) * 0.5);
      ctx.drawImage(dc, dx, dy);

      if (state.glare && state.frame !== 'macbook') {
        ctx.save();
        roundRectPath(ctx, dx, dy, dc.width, dc.height, devRes.radius);
        ctx.clip();
        const gg = ctx.createLinearGradient(dx, dy, dx + dc.width * 0.85, dy + dc.height * 0.6);
        gg.addColorStop(0, 'rgba(255,255,255,0.09)');
        gg.addColorStop(0.35, 'rgba(255,255,255,0.03)');
        gg.addColorStop(0.36, 'rgba(255,255,255,0)');
        gg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gg;
        ctx.fillRect(dx, dy, dc.width, dc.height);
        ctx.restore();
      }
    }

    // Update UI metadata
    const srcLabel = uploadedImg ? (uploadedName || 'Uploaded image') : `Sample: ${state.sample[0].toUpperCase() + state.sample.slice(1)}`;
    document.getElementById('mkMetaInfo').textContent = `${srcLabel} · ${w} × ${h} (${state.exportScale}x)`;
    document.getElementById('mkExportDimVal').textContent = `${w} × ${h}`;
    document.getElementById('mkExportBtn').innerHTML = `<span class="ms sm">download</span>Export ${state.exportScale}x PNG`;
    stage.classList.toggle('checker', Boolean(state.transparent));
  }

  function scheduleRender() {
    if (renderPending) return;
    renderPending = true;
    requestAnimationFrame(render);
  }

  // --- UI Sync ---
  function syncUI() {
    document.querySelectorAll('#mkFrameGrid .mk-frame-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.frame === state.frame);
    });
    document.getElementById('mkFrameLabel').textContent = FRAME_NAMES[state.frame] || state.frame;
    document.getElementById('mkUrlField').hidden = state.frame !== 'browser';
    document.getElementById('mkChromeField').hidden = state.frame === 'perspective';
    document.getElementById('mkUrlInput').value = state.url;

    document.querySelectorAll('#mkChromeSeg button').forEach(b => {
      b.classList.toggle('active', b.dataset.chrome === state.chrome);
    });

    document.querySelectorAll('#mkGradGrid .mk-grad-btn').forEach(b => {
      b.classList.toggle('active', state.bgMode === 'gradient' && b.dataset.grad === state.gradient);
    });
    const gradObj = GRADIENTS.find(g => g.id === state.gradient);
    document.getElementById('mkBgLabel').textContent = state.transparent
      ? 'Transparent'
      : (state.bgMode === 'solid' ? state.solidColor.toUpperCase() : (gradObj ? gradObj.name : 'Gradient'));
    document.getElementById('mkSolidInput').value = state.solidColor;
    document.getElementById('mkTransparentToggle').checked = Boolean(state.transparent);
    document.getElementById('mkDitherToggle').checked = Boolean(state.dither);
    document.getElementById('mkGlareToggle').checked = Boolean(state.glare);

    document.querySelectorAll('#mkRatioSeg button').forEach(b => {
      b.classList.toggle('active', b.dataset.ratio === state.ratio);
    });
    document.getElementById('mkRatioVal').textContent = state.ratio === 'auto' ? 'Auto' : state.ratio;

    const sliders = [
      ['mkPadding', 'mkPaddingVal', state.padding, 'px'],
      ['mkRadius', 'mkRadiusVal', state.radius, 'px'],
      ['mkShadow', 'mkShadowVal', state.shadow, '%'],
      ['mkScale', 'mkScaleVal', state.scale, '%'],
      ['mkTiltX', 'mkTiltXVal', state.tiltX, '°'],
      ['mkTiltY', 'mkTiltYVal', state.tiltY, '°']
    ];
    sliders.forEach(([id, vid, val, unit]) => {
      document.getElementById(id).value = val;
      document.getElementById(vid).textContent = `${val}${unit}`;
    });

    document.querySelectorAll('#mkResSeg button').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.res) === Number(state.exportScale));
    });

    document.querySelectorAll('[data-sample]').forEach(b => {
      b.classList.toggle('active', !uploadedImg && b.dataset.sample === state.sample);
    });
  }

  // --- Build Gradient Swatches ---
  const gradGrid = document.getElementById('mkGradGrid');
  GRADIENTS.forEach(g => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mk-grad-btn';
    b.dataset.grad = g.id;
    b.title = g.name;
    b.setAttribute('aria-label', g.name);
    b.style.background = `linear-gradient(${g.angle}deg, ${g.stops.join(', ')})`;
    b.onclick = () => {
      state.bgMode = 'gradient';
      state.gradient = g.id;
      state.transparent = false;
      syncUI();
      scheduleRender();
    };
    gradGrid.appendChild(b);
  });

  // --- Frame Buttons ---
  document.getElementById('mkFrameGrid').addEventListener('click', e => {
    const btn = e.target.closest('.mk-frame-btn');
    if (!btn) return;
    const next = btn.dataset.frame;
    state.frame = next;
    if (next === 'perspective' && state.tiltX === 0 && state.tiltY === 0) {
      state.tiltX = 12;
      state.tiltY = -16;
      state.shadow = 72;
    } else if (next === 'iphone' && !uploadedImg) {
      state.sample = 'mobile';
    }
    syncUI();
    scheduleRender();
  });

  document.getElementById('mkUrlInput').addEventListener('input', e => {
    state.url = e.target.value;
    scheduleRender();
  });

  document.getElementById('mkChromeSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-chrome]');
    if (!b) return;
    state.chrome = b.dataset.chrome;
    syncUI();
    scheduleRender();
  });

  document.getElementById('mkSolidInput').addEventListener('input', e => {
    state.solidColor = e.target.value;
    state.bgMode = 'solid';
    state.transparent = false;
    syncUI();
    scheduleRender();
  });

  document.getElementById('mkUseSolidBtn').onclick = () => {
    state.bgMode = 'solid';
    state.transparent = false;
    syncUI();
    scheduleRender();
  };

  document.getElementById('mkTransparentToggle').addEventListener('change', e => {
    state.transparent = e.target.checked;
    syncUI();
    scheduleRender();
  });

  document.getElementById('mkDitherToggle').addEventListener('change', e => {
    state.dither = e.target.checked;
    scheduleRender();
  });

  document.getElementById('mkGlareToggle').addEventListener('change', e => {
    state.glare = e.target.checked;
    scheduleRender();
  });

  document.getElementById('mkRatioSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-ratio]');
    if (!b) return;
    state.ratio = b.dataset.ratio;
    syncUI();
    scheduleRender();
  });

  document.getElementById('mkResSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-res]');
    if (!b) return;
    state.exportScale = Number(b.dataset.res) || 2;
    syncUI();
    scheduleRender();
  });

  [
    ['mkPadding', 'padding', 'mkPaddingVal', 'px'],
    ['mkRadius', 'radius', 'mkRadiusVal', 'px'],
    ['mkShadow', 'shadow', 'mkShadowVal', '%'],
    ['mkScale', 'scale', 'mkScaleVal', '%'],
    ['mkTiltX', 'tiltX', 'mkTiltXVal', '°'],
    ['mkTiltY', 'tiltY', 'mkTiltYVal', '°']
  ].forEach(([id, key, vid, unit]) => {
    document.getElementById(id).addEventListener('input', e => {
      state[key] = Number(e.target.value);
      document.getElementById(vid).textContent = `${state[key]}${unit}`;
      scheduleRender();
    });
  });

  // Sample switcher
  document.querySelectorAll('[data-sample]').forEach(btn => {
    btn.onclick = () => {
      uploadedImg = null;
      uploadedName = '';
      state.sample = btn.dataset.sample;
      if (state.sample === 'mobile' && state.frame !== 'iphone') state.frame = 'iphone';
      syncUI();
      scheduleRender();
    };
  });

  // Angle & Ratio quick pills
  document.querySelectorAll('[data-angle]').forEach(btn => {
    btn.onclick = () => {
      const [tx, ty] = btn.dataset.angle.split(',').map(Number);
      state.tiltX = tx;
      state.tiltY = ty;
      syncUI();
      scheduleRender();
    };
  });
  document.querySelectorAll('[data-ratio-quick]').forEach(btn => {
    btn.onclick = () => {
      state.ratio = btn.dataset.ratioQuick;
      syncUI();
      scheduleRender();
    };
  });

  document.getElementById('mkResetAllBtn').onclick = () => {
    Object.assign(state, DEFAULT_STATE);
    uploadedImg = null;
    uploadedName = '';
    syncUI();
    scheduleRender();
    HeliumShell.toast('Mockup reset to defaults');
  };

  // --- Drag-to-Tilt on Canvas Stage ---
  let dragging = false;
  let dragStartX = 0, dragStartY = 0, startTiltX = 0, startTiltY = 0;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startTiltX = state.tiltX;
    startTiltY = state.tiltY;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    state.tiltY = Math.round(clamp(startTiltY + dx * 0.14, -28, 28));
    state.tiltX = Math.round(clamp(startTiltX - dy * 0.14, -28, 28));
    document.getElementById('mkTiltX').value = state.tiltX;
    document.getElementById('mkTiltY').value = state.tiltY;
    document.getElementById('mkTiltXVal').textContent = `${state.tiltX}°`;
    document.getElementById('mkTiltYVal').textContent = `${state.tiltY}°`;
    scheduleRender();
  });
  const endDrag = () => { dragging = false; };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('dblclick', () => {
    state.tiltX = 0;
    state.tiltY = 0;
    syncUI();
    scheduleRender();
    HeliumShell.toast('Tilt flattened');
  });

  // --- File Upload / Drop / Paste ---
  function loadImageFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      HeliumShell.toast('Please choose an image file (PNG, JPG, WebP)', true);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      uploadedImg = img;
      uploadedName = file.name || 'Pasted image';
      URL.revokeObjectURL(url);
      syncUI();
      scheduleRender();
      HeliumShell.toast(`Loaded ${uploadedName}`);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      HeliumShell.toast('Could not decode image file', true);
    };
    img.src = url;
  }

  document.getElementById('mkUploadBtn').onclick = () => fileInput.click();
  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files.length) loadImageFile(fileInput.files[0]);
    fileInput.value = '';
  });
  let dropDepth = 0;
  stage.addEventListener('dragenter', e => { e.preventDefault(); dropDepth++; stage.classList.add('drag'); });
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('dragleave', () => { dropDepth = Math.max(0, dropDepth - 1); if (!dropDepth) stage.classList.remove('drag'); });
  stage.addEventListener('drop', e => {
    e.preventDefault();
    dropDepth = 0;
    stage.classList.remove('drag');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      loadImageFile(e.dataTransfer.files[0]);
    }
  });

  document.getElementById('mkPasteHintBtn').onclick = async () => {
    if (navigator.clipboard && navigator.clipboard.read) {
      try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find(t => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            loadImageFile(new File([blob], 'clipboard-image.png', { type: imgType }));
            return;
          }
        }
        HeliumShell.toast('No image found in clipboard (press Ctrl+V after copying one)');
      } catch {
        HeliumShell.toast('Press Ctrl+V to paste an image from your clipboard');
      }
    } else {
      HeliumShell.toast('Press Ctrl+V to paste an image from your clipboard');
    }
  };

  document.addEventListener('paste', e => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (/INPUT|TEXTAREA/.test(tag)) return;
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (const it of items) {
      if (it.type && it.type.startsWith('image/')) {
        const f = it.getAsFile();
        if (f) { loadImageFile(f); break; }
      }
    }
  });

  // --- Export & Copy PNG ---
  function getPngBlob() {
    render();
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas export failed'));
      }, 'image/png');
    });
  }

  async function doExport() {
    try {
      const blob = await getPngBlob();
      const name = HeliumShell.saveBlob(blob, HeliumShell.makeFilename('mockup', 'png'));
      HeliumShell.toast(`Saved ${name}`);
    } catch (err) {
      HeliumShell.toast('Export failed: ' + err.message, true);
    }
  }

  async function doCopy() {
    try {
      const blob = await getPngBlob();
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        HeliumShell.toast('Copied PNG to clipboard');
      } else {
        HeliumShell.saveBlob(blob, HeliumShell.makeFilename('mockup', 'png'));
        HeliumShell.toast('Clipboard API unavailable, downloaded PNG instead');
      }
    } catch (err) {
      HeliumShell.toast('Could not copy PNG: ' + err.message, true);
    }
  }

  document.getElementById('mkExportBtn').onclick = doExport;
  document.getElementById('mkQuickExportBtn').onclick = doExport;
  document.getElementById('mkCopyBtn').onclick = doCopy;
  document.getElementById('mkQuickCopyBtn').onclick = doCopy;

  // --- AI Bridge Wiring ---
  function captureState() {
    return {
      frame: state.frame,
      bgMode: state.bgMode,
      gradient: state.gradient,
      solidColor: state.solidColor,
      transparent: state.transparent,
      dither: state.dither,
      glare: state.glare,
      url: state.url,
      chrome: state.chrome,
      ratio: state.ratio,
      padding: state.padding,
      radius: state.radius,
      shadow: state.shadow,
      scale: state.scale,
      tiltX: state.tiltX,
      tiltY: state.tiltY,
      sample: state.sample,
      exportScale: state.exportScale
    };
  }

  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    if (s.frame && FRAME_NAMES[s.frame]) state.frame = s.frame;
    if (s.bgMode === 'solid' || s.bgMode === 'gradient') state.bgMode = s.bgMode;
    if (typeof s.gradient === 'string' && GRADIENTS.some(g => g.id === s.gradient)) {
      state.gradient = s.gradient;
      if (!s.bgMode) state.bgMode = 'gradient';
    }
    if (typeof s.solidColor === 'string' && /^#[0-9a-f]{3,6}$/i.test(s.solidColor)) {
      state.solidColor = s.solidColor;
      if (!s.bgMode && !s.gradient) state.bgMode = 'solid';
    }
    if (typeof s.transparent === 'boolean') state.transparent = s.transparent;
    if (typeof s.dither === 'boolean') state.dither = s.dither;
    if (typeof s.glare === 'boolean') state.glare = s.glare;
    if (typeof s.url === 'string') state.url = s.url;
    if (s.chrome === 'light' || s.chrome === 'dark') state.chrome = s.chrome;
    if (['16:9', '4:3', '1:1', '9:16', 'auto'].includes(String(s.ratio))) state.ratio = String(s.ratio);
    if (typeof s.padding === 'number' && !Number.isNaN(s.padding)) state.padding = clamp(Math.round(s.padding), 0, 160);
    if (typeof s.radius === 'number' && !Number.isNaN(s.radius)) state.radius = clamp(Math.round(s.radius), 0, 44);
    if (typeof s.shadow === 'number' && !Number.isNaN(s.shadow)) state.shadow = clamp(Math.round(s.shadow), 0, 100);
    if (typeof s.scale === 'number' && !Number.isNaN(s.scale)) state.scale = clamp(Math.round(s.scale), 55, 120);
    if (typeof s.tiltX === 'number' && !Number.isNaN(s.tiltX)) state.tiltX = clamp(Math.round(s.tiltX), -28, 28);
    if (typeof s.tiltY === 'number' && !Number.isNaN(s.tiltY)) state.tiltY = clamp(Math.round(s.tiltY), -28, 28);
    if (['dashboard', 'hero', 'mobile'].includes(s.sample)) state.sample = s.sample;
    if ([1, 2, 3].includes(Number(s.exportScale))) state.exportScale = Number(s.exportScale);
    syncUI();
    scheduleRender();
  }

  function describeState(s) {
    const f = FRAME_NAMES[s.frame || state.frame] || 'Mockup';
    const g = GRADIENTS.find(x => x.id === (s.gradient || state.gradient));
    const bg = (s.transparent ?? state.transparent) ? 'Transparent' : (g ? g.name : 'Custom');
    const r = s.ratio || state.ratio;
    const tx = s.tiltX ?? state.tiltX;
    const ty = s.tiltY ?? state.tiltY;
    return `${f} · ${bg} · ${r}${tx || ty ? ` · Tilt ${tx}°/${ty}°` : ''}`;
  }

  const ai = window.HeliumAI ? window.HeliumAI.init('mockup', {
    slug: '/mockup',
    apply: applyState,
    capture: captureState,
    describe: describeState
  }) : null;

  document.getElementById('mkCopyAiBtn').onclick = async () => {
    if (!ai) return;
    const url = ai.makeUrl(captureState());
    try {
      await navigator.clipboard.writeText(url);
      HeliumShell.toast('Live AI editable link copied');
    } catch {
      HeliumShell.toast('Open AI Bridge in the top bar to copy link');
    }
  };

  syncUI();
  render();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      sampleCache = {};
      scheduleRender();
    });
  }
})();
