(() => {
  'use strict';

  HeliumShell.mountShell({
    activeId: 'color-grade',
    title: 'Color Grader & LUTs',
    subtitle: '16 cinema looks, live grading & .cube LUT export'
  });

  // 16 Curated Cinema LUT Presets
  const PRESETS = [
    {
      id: 'natural', name: 'Natural Clean', swatch: 'linear-gradient(135deg,#334155,#94a3b8,#f8fafc)',
      p: { exposure: 0, contrast: 0, highlights: 0, shadows: 0, saturation: 0, vibrance: 0, temperature: 0, tint: 0, fade: 0, vignette: 0, grain: 0 },
      sh: [0, 0, 0], hi: [0, 0, 0]
    },
    {
      id: 'teal-orange', name: 'Teal & Orange', swatch: 'linear-gradient(135deg,#0f4c5c,#1e818c,#f59e0b)',
      p: { exposure: 0.08, contrast: 22, highlights: -14, shadows: 10, saturation: 12, vibrance: 18, temperature: 12, tint: -6, fade: 6, vignette: 24, grain: 8 },
      sh: [-0.07, 0.03, 0.08], hi: [0.09, 0.03, -0.06]
    },
    {
      id: 'portra', name: 'Kodak Portra', swatch: 'linear-gradient(135deg,#785947,#d4a373,#faedcd)',
      p: { exposure: 0.16, contrast: -6, highlights: -18, shadows: 18, saturation: -8, vibrance: 12, temperature: 14, tint: 6, fade: 14, vignette: 12, grain: 14 },
      sh: [0.02, 0.01, -0.01], hi: [0.05, 0.02, -0.03]
    },
    {
      id: 'velvia', name: 'Fuji Velvia', swatch: 'linear-gradient(135deg,#1d3557,#2a9d8f,#e63946)',
      p: { exposure: 0.04, contrast: 26, highlights: -8, shadows: -12, saturation: 30, vibrance: 26, temperature: -4, tint: 8, fade: 0, vignette: 16, grain: 6 },
      sh: [-0.02, -0.01, 0.04], hi: [0.03, 0.01, 0.02]
    },
    {
      id: 'noir', name: 'Cinematic Noir', swatch: 'linear-gradient(135deg,#050608,#4b5563,#f3f4f6)',
      p: { exposure: -0.06, contrast: 42, highlights: 14, shadows: -20, saturation: -100, vibrance: 0, temperature: 0, tint: 0, fade: 8, vignette: 38, grain: 22 },
      sh: [0, 0, 0], hi: [0.01, 0.01, 0.02]
    },
    {
      id: 'cyberpunk', name: 'Cyberpunk Neon', swatch: 'linear-gradient(135deg,#0b132b,#8338ec,#ff006e)',
      p: { exposure: 0.02, contrast: 30, highlights: 10, shadows: 12, saturation: 28, vibrance: 32, temperature: -24, tint: 34, fade: 4, vignette: 32, grain: 12 },
      sh: [-0.06, 0.02, 0.11], hi: [0.10, -0.04, 0.09]
    },
    {
      id: 'golden-hour', name: 'Golden Hour', swatch: 'linear-gradient(135deg,#451a03,#d97706,#fde68a)',
      p: { exposure: 0.14, contrast: 12, highlights: -16, shadows: 14, saturation: 14, vibrance: 18, temperature: 36, tint: 6, fade: 10, vignette: 20, grain: 8 },
      sh: [0.04, 0.01, -0.04], hi: [0.10, 0.05, -0.06]
    },
    {
      id: 'nordic', name: 'Nordic Cold', swatch: 'linear-gradient(135deg,#0f172a,#475569,#bae6fd)',
      p: { exposure: 0.06, contrast: 14, highlights: -10, shadows: 8, saturation: -18, vibrance: 8, temperature: -32, tint: -4, fade: 16, vignette: 18, grain: 10 },
      sh: [-0.04, 0.01, 0.07], hi: [-0.02, 0.02, 0.05]
    },
    {
      id: 'vhs', name: 'Vintage VHS', swatch: 'linear-gradient(135deg,#2b1b3f,#6f4e7c,#f2a65a)',
      p: { exposure: -0.04, contrast: -10, highlights: -24, shadows: 22, saturation: -16, vibrance: -4, temperature: 10, tint: 18, fade: 28, vignette: 34, grain: 32 },
      sh: [0.04, -0.02, 0.06], hi: [0.05, 0.03, -0.02]
    },
    {
      id: 'bleach', name: 'Bleach Bypass', swatch: 'linear-gradient(135deg,#18181b,#52525b,#d4d4d8)',
      p: { exposure: -0.08, contrast: 48, highlights: 18, shadows: -26, saturation: -46, vibrance: -12, temperature: -8, tint: -4, fade: 4, vignette: 28, grain: 18 },
      sh: [-0.02, 0.01, 0.02], hi: [0.02, 0.02, 0.01]
    },
    {
      id: 'emerald', name: 'Moody Emerald', swatch: 'linear-gradient(135deg,#062419,#0f766e,#a7f3d0)',
      p: { exposure: -0.10, contrast: 20, highlights: -16, shadows: 6, saturation: -12, vibrance: 10, temperature: -12, tint: -24, fade: 14, vignette: 30, grain: 12 },
      sh: [-0.06, 0.05, 0.03], hi: [-0.01, 0.04, 0.01]
    },
    {
      id: 'desert', name: 'Desert Warm', swatch: 'linear-gradient(135deg,#5c2c16,#c26d3a,#f3d5b5)',
      p: { exposure: 0.12, contrast: 10, highlights: -20, shadows: 14, saturation: 4, vibrance: 12, temperature: 28, tint: 10, fade: 12, vignette: 18, grain: 12 },
      sh: [0.05, 0.01, -0.05], hi: [0.08, 0.04, -0.04]
    },
    {
      id: 'pastel', name: 'Pastel Matte', swatch: 'linear-gradient(135deg,#c4b5fd,#fbcfe8,#fef3c7)',
      p: { exposure: 0.24, contrast: -18, highlights: -14, shadows: 26, saturation: -10, vibrance: 10, temperature: 6, tint: 10, fade: 34, vignette: 6, grain: 6 },
      sh: [0.03, 0.01, 0.05], hi: [0.04, 0.02, 0.03]
    },
    {
      id: 'studio', name: 'Studio Crisp', swatch: 'linear-gradient(135deg,#1e293b,#64748b,#ffffff)',
      p: { exposure: 0.10, contrast: 24, highlights: -6, shadows: 8, saturation: 8, vibrance: 14, temperature: -2, tint: 0, fade: 0, vignette: 8, grain: 0 },
      sh: [-0.01, 0, 0.01], hi: [0.01, 0.01, 0.02]
    },
    {
      id: 'cobalt', name: 'Midnight Cobalt', swatch: 'linear-gradient(135deg,#070917,#2536a8,#7f8eff)',
      p: { exposure: -0.14, contrast: 26, highlights: -8, shadows: 4, saturation: 6, vibrance: 16, temperature: -36, tint: 12, fade: 8, vignette: 36, grain: 10 },
      sh: [-0.05, -0.02, 0.12], hi: [0.01, 0.02, 0.09]
    },
    {
      id: 'sunbaked', name: 'Sunbaked Film', swatch: 'linear-gradient(135deg,#3d1f0d,#b45309,#facc15)',
      p: { exposure: 0.08, contrast: 16, highlights: -24, shadows: 18, saturation: -6, vibrance: 16, temperature: 42, tint: 4, fade: 22, vignette: 24, grain: 20 },
      sh: [0.05, 0.02, -0.05], hi: [0.09, 0.06, -0.07]
    }
  ];

  const PARAM_KEYS = ['exposure', 'contrast', 'highlights', 'shadows', 'saturation', 'vibrance', 'temperature', 'tint', 'fade', 'vignette', 'grain'];

  const state = {
    preset: 'teal-orange',
    intensity: 100,
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    saturation: 0,
    vibrance: 0,
    temperature: 0,
    tint: 0,
    fade: 0,
    vignette: 0,
    grain: 0,
    skinProtect: true,
    viewMode: 'split',
    splitPos: 0.5,
    lumaOverlay: true,
    exportFmt: 'png',
    exportQuality: 92,
    includeAudio: true
  };

  // DOM References
  const stage = document.getElementById('cgStage');
  const canvasWrap = document.getElementById('cgCanvasWrap');
  const canvas = document.getElementById('cgCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const splitLine = document.getElementById('cgSplitLine');
  const badgeOrig = document.getElementById('cgBadgeOrig');
  const badgeGrad = document.getElementById('cgBadgeGrad');
  const uploadBtn = document.getElementById('cgUploadBtn');
  const fileInput = document.getElementById('cgFileInput');
  const testCardBtn = document.getElementById('cgTestCardBtn');
  const dimPill = document.getElementById('cgDimPill');
  const viewSeg = document.getElementById('cgViewSeg');
  const resetBtn = document.getElementById('cgResetBtn');
  const presetGrid = document.getElementById('cgPresetGrid');
  const intensityEl = document.getElementById('cgIntensity');
  const intensityVal = document.getElementById('cgIntensityVal');
  const histCanvas = document.getElementById('cgHistCanvas');
  const histCtx = histCanvas.getContext('2d');
  const histStats = document.getElementById('cgHistStats');
  const clipShad = document.getElementById('cgClipShad');
  const clipHigh = document.getElementById('cgClipHigh');
  const lumaOverlayEl = document.getElementById('cgLumaOverlay');
  const panelSeg = document.getElementById('cgPanelSeg');
  const tabGrade = document.getElementById('cgTabGrade');
  const tabExport = document.getElementById('cgTabExport');
  const skinProtectEl = document.getElementById('cgSkinProtect');
  const splitSwitchEl = document.getElementById('cgSplitSwitch');
  const fmtSeg = document.getElementById('cgFmtSeg');
  const qualityRow = document.getElementById('cgQualityRow');
  const qualityEl = document.getElementById('cgQuality');
  const qualityVal = document.getElementById('cgQualityVal');
  const includeAudioEl = document.getElementById('cgIncludeAudio');
  const exportImgBtn = document.getElementById('cgExportImgBtn');
  const exportVidBtn = document.getElementById('cgExportVidBtn');
  const exportLutBtn = document.getElementById('cgExportLutBtn');
  const copyAiBtn = document.getElementById('cgCopyAiBtn');
  const progBox = document.getElementById('cgProg');
  const progText = document.getElementById('cgProgText');
  const progPct = document.getElementById('cgProgPct');
  const progFill = document.getElementById('cgProgFill');
  const cancelRecBtn = document.getElementById('cgCancelRecBtn');

  // Video Transport DOM
  const transport = document.getElementById('cgTransport');
  const playBtn = document.getElementById('cgPlayBtn');
  const playIcon = document.getElementById('cgPlayIcon');
  const seekEl = document.getElementById('cgSeek');
  const timeEl = document.getElementById('cgTime');
  const muteBtn = document.getElementById('cgMuteBtn');
  const muteIcon = document.getElementById('cgMuteIcon');
  const loopToggle = document.getElementById('cgLoopToggle');

  // Media State
  let mediaKind = 'image'; // 'image' | 'video'
  let mediaLabel = 'Test Card';
  let sourceImage = null; // HTMLImageElement or HTMLCanvasElement
  let sourceVideo = null;
  let sourceUrl = '';
  let srcW = 1280;
  let srcH = 720;
  let previewBufCanvas = document.createElement('canvas');
  let previewBufCtx = previewBufCanvas.getContext('2d', { willReadFrequently: true });
  let cachedSrcData = null; // ImageData for still image preview
  let cachedOutData = null; // reusable ImageData
  let renderRaf = 0;
  let videoLoopRaf = 0;
  let isRecording = false;
  let recAbort = false;
  let grainFrameSeed = 1;

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function clampNum(v, lo, hi, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(hi, Math.max(lo, n));
  }

  function getActivePreset() {
    return PRESETS.find(p => p.id === state.preset) || PRESETS[0];
  }

  // Build effective grading coefficients used identically by live canvas AND .cube 3D LUT export
  function buildGradeCoeffs() {
    const preset = getActivePreset();
    const k = clamp01(state.intensity / 100);
    const expMul = Math.pow(2, state.exposure * 0.85 * k);
    const contrastAmt = (state.contrast / 100) * k;
    const contrastFactor = contrastAmt >= 0
      ? 1 + contrastAmt * 1.15
      : 1 + contrastAmt * 0.68;
    const hiAmt = (state.highlights / 100) * 0.42 * k;
    const shAmt = (state.shadows / 100) * 0.42 * k;
    const satMul = Math.max(0, 1 + (state.saturation / 100) * k);
    const vibAmt = (state.vibrance / 100) * 0.9 * k;
    const tempAmt = (state.temperature / 100) * 0.16 * k;
    const tintAmt = (state.tint / 100) * 0.12 * k;
    const fadeAmt = (state.fade / 100) * 0.22 * k;
    const shR = preset.sh[0] * k;
    const shG = preset.sh[1] * k;
    const shB = preset.sh[2] * k;
    const hiR = preset.hi[0] * k;
    const hiG = preset.hi[1] * k;
    const hiB = preset.hi[2] * k;
    return {
      expMul, contrastFactor, hiAmt, shAmt, satMul, vibAmt,
      tempAmt, tintAmt, fadeAmt, shR, shG, shB, hiR, hiG, hiB,
      skinProtect: state.skinProtect
    };
  }

  // Single-pixel color transform (input & output in 0..1)
  function evalGradeRGB(rIn, gIn, bIn, c, out) {
    let r = rIn * c.expMul;
    let g = gIn * c.expMul;
    let b = bIn * c.expMul;

    // Smooth highlight rolloff only when exposure pushes highlights above neutral
    if (c.expMul > 1.001) {
      const kRoll = Math.min(1, (c.expMul - 1) * 1.6) * 1.25;
      if (r > 0.85) r = 0.85 + (r - 0.85) / (1 + (r - 0.85) * kRoll);
      if (g > 0.85) g = 0.85 + (g - 0.85) / (1 + (g - 0.85) * kRoll);
      if (b > 0.85) b = 0.85 + (b - 0.85) / (1 + (b - 0.85) * kRoll);
    }

    r = clamp01(r); g = clamp01(g); b = clamp01(b);

    // Highlights & Shadows
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const shMask = (1 - luma) * (1 - luma);
    const hiMask = luma * luma;
    const lsShift = c.shAmt * shMask + c.hiAmt * hiMask;
    r = clamp01(r + lsShift);
    g = clamp01(g + lsShift);
    b = clamp01(b + lsShift);

    // Contrast around 0.5 midtone pivot
    r = clamp01((r - 0.5) * c.contrastFactor + 0.5);
    g = clamp01((g - 0.5) * c.contrastFactor + 0.5);
    b = clamp01((b - 0.5) * c.contrastFactor + 0.5);

    // Temperature & Tint
    if (c.tempAmt !== 0 || c.tintAmt !== 0) {
      const midW = 1 - Math.abs(luma - 0.5) * 0.55;
      r = clamp01(r + (c.tempAmt + c.tintAmt * 0.45) * midW);
      g = clamp01(g - c.tintAmt * 0.65 * midW);
      b = clamp01(b + (-c.tempAmt + c.tintAmt * 0.45) * midW);
    }

    // Preset Split-Toning (shadow & highlight tints)
    const l2 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const stSh = Math.pow(1 - l2, 1.55);
    const stHi = Math.pow(l2, 1.35);
    r = clamp01(r + c.shR * stSh + c.hiR * stHi);
    g = clamp01(g + c.shG * stSh + c.hiG * stHi);
    b = clamp01(b + c.shB * stSh + c.hiB * stHi);

    // Saturation
    const l3 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = l3 + (r - l3) * c.satMul;
    g = l3 + (g - l3) * c.satMul;
    b = l3 + (b - l3) * c.satMul;

    // Vibrance (boost muted tones more, optional skin-tone guard)
    if (c.vibAmt !== 0) {
      const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const sat = maxC - minC;
      let skinFactor = 1;
      if (c.skinProtect && r > g && g > b) {
        const warmth = (r - b) / Math.max(0.05, r);
        if (warmth > 0.25 && warmth < 0.75) skinFactor = 0.42;
      }
      const vibMul = 1 + c.vibAmt * (1 - sat) * skinFactor;
      const l4 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = l4 + (r - l4) * vibMul;
      g = l4 + (g - l4) * vibMul;
      b = l4 + (b - l4) * vibMul;
    }

    // Matte Fade (lift black floor & gently compress white toe)
    if (c.fadeAmt > 0) {
      const scale = 1 - c.fadeAmt * 0.78;
      r = c.fadeAmt + r * scale;
      g = c.fadeAmt + g * scale;
      b = c.fadeAmt + b * scale;
    }

    out[0] = clamp01(r);
    out[1] = clamp01(g);
    out[2] = clamp01(b);
  }

  // Generate high-quality colorful Studio Test Card canvas
  function generateStudioTestCard() {
    const W = 1280, H = 720;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');

    // Deep cinema sky-to-horizon sunset gradient
    const sky = g.createLinearGradient(0, 0, W, H * 0.78);
    sky.addColorStop(0, '#0f1c47');
    sky.addColorStop(0.38, '#28529e');
    sky.addColorStop(0.72, '#c86c5c');
    sky.addColorStop(1, '#f4b86c');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // Subtle radial sun glow
    const sun = g.createRadialGradient(W * 0.76, H * 0.28, 12, W * 0.76, H * 0.28, 360);
    sun.addColorStop(0, 'rgba(255,248,220,0.95)');
    sun.addColorStop(0.25, 'rgba(255,204,112,0.55)');
    sun.addColorStop(1, 'rgba(255,140,80,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, W, H);

    // Layered mountains & emerald water foreground
    g.fillStyle = '#18244a';
    g.beginPath();
    g.moveTo(0, H * 0.62);
    g.lineTo(W * 0.16, H * 0.44);
    g.lineTo(W * 0.34, H * 0.56);
    g.lineTo(W * 0.54, H * 0.39);
    g.lineTo(W * 0.72, H * 0.54);
    g.lineTo(W * 0.90, H * 0.42);
    g.lineTo(W, H * 0.52);
    g.lineTo(W, H * 0.72);
    g.lineTo(0, H * 0.72);
    g.closePath();
    g.fill();

    // Lush foreground foliage hills
    const hill = g.createLinearGradient(0, H * 0.55, 0, H);
    hill.addColorStop(0, '#1e5f4b');
    hill.addColorStop(1, '#0b2220');
    g.fillStyle = hill;
    g.beginPath();
    g.moveTo(0, H * 0.64);
    g.quadraticCurveTo(W * 0.28, H * 0.52, W * 0.55, H * 0.66);
    g.quadraticCurveTo(W * 0.80, H * 0.76, W, H * 0.60);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();

    // Studio skin-tone portrait sphere card (shows warm skin rolloff, highlights & shadows)
    const cx = W * 0.30, cy = H * 0.42, rad = 112;
    const shadowGrad = g.createRadialGradient(cx, cy + 128, 12, cx, cy + 128, 130);
    shadowGrad.addColorStop(0, 'rgba(0,0,0,0.48)');
    shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = shadowGrad;
    g.fillRect(cx - 140, cy + 80, 280, 100);

    const skinSphere = g.createRadialGradient(cx - 34, cy - 38, 10, cx, cy, rad);
    skinSphere.addColorStop(0, '#fbe0ca');
    skinSphere.addColorStop(0.45, '#d99e7d');
    skinSphere.addColorStop(0.82, '#8b5139');
    skinSphere.addColorStop(1, '#3b1e16');
    g.fillStyle = skinSphere;
    g.beginPath();
    g.arc(cx, cy, rad, 0, Math.PI * 2);
    g.fill();

    // Secondary chrome & cobalt studio sphere
    const c2x = W * 0.50, c2y = H * 0.47, r2 = 72;
    const chromeSphere = g.createRadialGradient(c2x - 24, c2y - 24, 6, c2x, c2y, r2);
    chromeSphere.addColorStop(0, '#f4f8ff');
    chromeSphere.addColorStop(0.35, '#8fa6ff');
    chromeSphere.addColorStop(0.75, '#2b3c9e');
    chromeSphere.addColorStop(1, '#090d26');
    g.fillStyle = chromeSphere;
    g.beginPath();
    g.arc(c2x, c2y, r2, 0, Math.PI * 2);
    g.fill();

    // Emerald glass sphere
    const c3x = W * 0.64, c3y = H * 0.50, r3 = 52;
    const emSphere = g.createRadialGradient(c3x - 16, c3y - 16, 4, c3x, c3y, r3);
    emSphere.addColorStop(0, '#d1fae5');
    emSphere.addColorStop(0.45, '#10b981');
    emSphere.addColorStop(1, '#063329');
    g.fillStyle = emSphere;
    g.beginPath();
    g.arc(c3x, c3y, r3, 0, Math.PI * 2);
    g.fill();

    // Bottom ColorChecker-style calibration strip
    const swatches = [
      '#735244', '#c29682', '#627a9d', '#576c43', '#8580b1', '#67bdaa',
      '#d67e2c', '#505ba6', '#c15a63', '#5e3c6c', '#9dbc40', '#e0a32e',
      '#383d96', '#469449', '#af363c', '#e7c71f', '#bb5695', '#0885a1'
    ];
    const barW = W - 120;
    const barX = 60, barY = H - 108, swGap = 6;
    const swW = (barW - swGap * (swatches.length - 1)) / swatches.length;
    g.fillStyle = 'rgba(10,12,20,0.72)';
    g.fillRect(barX - 10, barY - 10, barW + 20, 74);
    swatches.forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(barX + i * (swW + swGap), barY, swW, 34);
    });
    // 10-step grayscale ramp
    const rampY = barY + 40;
    const stepW = barW / 10;
    for (let i = 0; i < 10; i++) {
      const v = Math.round((i / 9) * 255);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(barX + i * stepW, rampY, stepW + 0.5, 16);
    }

    // Crisp studio title mark (positioned clear of the top-left ORIGINAL pill)
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.font = '700 24px "Bricolage Grotesque", sans-serif';
    g.fillText('HELIUM STUDIO TEST CARD', 180, 52);
    g.fillStyle = 'rgba(255,255,255,0.68)';
    g.font = '500 12.5px "JetBrains Mono", monospace';
    g.fillText('STUDIO SPHERES  |  REC.709 CHROMA  |  10-STEP GRAYSCALE', 180, 74);

    return c;
  }

  // Render Preset Chips
  function buildPresetChips() {
    presetGrid.innerHTML = '';
    PRESETS.forEach(pr => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cg-preset' + (pr.id === state.preset ? ' active' : '');
      btn.dataset.id = pr.id;
      btn.innerHTML = `
        <span class="cg-preset-swatch" style="background:${pr.swatch};"></span>
        <span class="cg-preset-name">${pr.name}</span>
      `;
      btn.addEventListener('click', () => {
        applyPreset(pr.id);
        HeliumShell.toast(`Applied ${pr.name}`);
      });
      presetGrid.appendChild(btn);
    });
  }

  function syncPresetChips() {
    presetGrid.querySelectorAll('.cg-preset').forEach(el => {
      el.classList.toggle('active', el.dataset.id === state.preset);
    });
  }

  function syncControlsFromState() {
    syncPresetChips();
    intensityEl.value = state.intensity;
    intensityVal.textContent = `${Math.round(state.intensity)}%`;
    PARAM_KEYS.forEach(k => {
      const sl = document.getElementById('sl-' + k);
      const val = document.getElementById('val-' + k);
      if (sl) sl.value = state[k];
      if (val) {
        val.textContent = k === 'exposure'
          ? (state[k] >= 0 ? '+' : '') + Number(state[k]).toFixed(2)
          : (state[k] > 0 && k !== 'fade' && k !== 'vignette' && k !== 'grain' ? '+' : '') + Math.round(state[k]);
      }
    });
    skinProtectEl.checked = Boolean(state.skinProtect);
    splitSwitchEl.checked = state.viewMode === 'split';
    lumaOverlayEl.checked = Boolean(state.lumaOverlay);
    viewSeg.querySelectorAll('input[type="radio"][data-view]').forEach(inp => { inp.checked = inp.dataset.view === state.viewMode; });
    fmtSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.fmt === state.exportFmt));
    qualityRow.hidden = state.exportFmt === 'png';
    qualityEl.value = state.exportQuality;
    qualityVal.textContent = `${Math.round(state.exportQuality)}%`;
    includeAudioEl.checked = Boolean(state.includeAudio);
    updateSplitChrome();
  }

  function applyPreset(id) {
    const pr = PRESETS.find(p => p.id === id) || PRESETS[0];
    state.preset = pr.id;
    PARAM_KEYS.forEach(k => { state[k] = pr.p[k]; });
    syncControlsFromState();
    scheduleRender();
  }

  function resetAll() {
    state.intensity = 100;
    applyPreset('natural');
    HeliumShell.toast('Color grade reset');
  }

  function updateSplitChrome() {
    const isSplit = state.viewMode === 'split' && !isRecording;
    stage.classList.toggle('split-active', isSplit);
    splitLine.hidden = !isSplit;
    splitLine.style.left = `${(state.splitPos * 100).toFixed(2)}%`;
    badgeOrig.hidden = !(isSplit || state.viewMode === 'original') || isRecording;
    badgeGrad.hidden = !(isSplit || state.viewMode === 'graded') || isRecording;
    if (isSplit) {
      badgeOrig.style.opacity = state.splitPos < 0.08 ? '0.25' : '1';
      badgeGrad.style.opacity = state.splitPos > 0.92 ? '0.25' : '1';
    } else {
      badgeOrig.style.opacity = '1';
      badgeGrad.style.opacity = '1';
    }
  }

  // Fast pseudo-random grain helper (integer hash)
  function grainHash(i, seed) {
    let x = (i * 374761393 + seed * 668265263) | 0;
    x = ((x ^ (x >> 13)) * 1274126177) | 0;
    return (((x ^ (x >> 16)) & 255) - 128) / 128;
  }

  // Process an ImageData buffer with current grade + optional vignette/grain + optional split compare
  function processImageData(srcData, outData, W, H, options = {}) {
    const s = srcData.data;
    const d = outData.data;
    const c = buildGradeCoeffs();
    const k = clamp01(state.intensity / 100);
    const vigAmt = options.skipSpatial ? 0 : (state.vignette / 100) * 0.78 * k;
    const grainAmt = options.skipSpatial ? 0 : (state.grain / 100) * 34 * k;
    const useSplit = options.useSplit && state.viewMode === 'split';
    const splitX = Math.round(clamp01(state.splitPos) * W);
    const showOrigOnly = options.useSplit && state.viewMode === 'original';
    const invW = 1 / Math.max(1, W);
    const invH = 1 / Math.max(1, H);
    const seed = options.grainSeed || 1;
    const out = [0, 0, 0];

    const histR = options.hist ? new Uint32Array(256) : null;
    const histG = options.hist ? new Uint32Array(256) : null;
    const histB = options.hist ? new Uint32Array(256) : null;
    const histL = options.hist ? new Uint32Array(256) : null;
    let lumaSum = 0;
    let histCount = 0;
    let blackClip = 0;
    let whiteClip = 0;
    const stride = options.hist ? Math.max(1, Math.floor((W * H) / 48000)) : 0;

    for (let y = 0; y < H; y++) {
      const ny = (y * invH - 0.5) * 2;
      const ny2 = ny * ny;
      let idx = y * W * 4;
      for (let x = 0; x < W; x++, idx += 4) {
        const sr = s[idx];
        const sg = s[idx + 1];
        const sb = s[idx + 2];
        const sa = s[idx + 3];

        if (showOrigOnly || (useSplit && x < splitX)) {
          d[idx] = sr;
          d[idx + 1] = sg;
          d[idx + 2] = sb;
          d[idx + 3] = sa;
          if (histR && ((y * W + x) % stride === 0)) {
            const rl = sr, gl = sg, bl = sb;
            const lum = Math.min(255, Math.round(0.2126 * rl + 0.7152 * gl + 0.0722 * bl));
            histR[rl]++; histG[gl]++; histB[bl]++; histL[lum]++;
            lumaSum += lum; histCount++;
            if (lum <= 2) blackClip++;
            if (lum >= 253) whiteClip++;
          }
          continue;
        }

        evalGradeRGB(sr / 255, sg / 255, sb / 255, c, out);
        let r = out[0] * 255;
        let g = out[1] * 255;
        let b = out[2] * 255;

        if (vigAmt > 0) {
          const nx = (x * invW - 0.5) * 2;
          const dist2 = nx * nx + ny2;
          const v = 1 - Math.max(0, dist2 - 0.25) * vigAmt * 0.62;
          const vf = v < 0.08 ? 0.08 : (v > 1 ? 1 : v);
          r *= vf; g *= vf; b *= vf;
        }

        if (grainAmt > 0) {
          const n = grainHash(y * W + x, seed) * grainAmt;
          r += n; g += n; b += n;
        }

        const ir = r < 0 ? 0 : (r > 255 ? 255 : r | 0);
        const ig = g < 0 ? 0 : (g > 255 ? 255 : g | 0);
        const ib = b < 0 ? 0 : (b > 255 ? 255 : b | 0);
        d[idx] = ir;
        d[idx + 1] = ig;
        d[idx + 2] = ib;
        d[idx + 3] = sa;

        if (histR && ((y * W + x) % stride === 0)) {
          const lum = Math.min(255, (0.2126 * ir + 0.7152 * ig + 0.0722 * ib) | 0);
          histR[ir]++; histG[ig]++; histB[ib]++; histL[lum]++;
          lumaSum += lum; histCount++;
          if (lum <= 2) blackClip++;
          if (lum >= 253) whiteClip++;
        }
      }
    }

    if (histR) {
      drawHistogram(histR, histG, histB, histL, histCount, lumaSum, blackClip, whiteClip);
    }
  }

  function drawHistogram(r, g, b, l, count, lumaSum, blackClip, whiteClip) {
    const W = histCanvas.width;
    const H = histCanvas.height;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    histCtx.clearRect(0, 0, W, H);

    // Subtle vertical guides
    histCtx.strokeStyle = isLight ? 'rgba(64,80,208,0.14)' : 'rgba(132,150,255,0.14)';
    histCtx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const gx = (W * i) / 4;
      histCtx.beginPath();
      histCtx.moveTo(gx, 0);
      histCtx.lineTo(gx, H);
      histCtx.stroke();
    }

    let maxVal = 1;
    for (let i = 2; i < 254; i++) {
      if (r[i] > maxVal) maxVal = r[i];
      if (g[i] > maxVal) maxVal = g[i];
      if (b[i] > maxVal) maxVal = b[i];
    }

    const drawChan = (arr, fill, stroke) => {
      histCtx.beginPath();
      histCtx.moveTo(0, H);
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * W;
        const norm = Math.min(1, Math.sqrt(arr[i] / maxVal));
        const y = H - norm * (H - 6);
        histCtx.lineTo(x, y);
      }
      histCtx.lineTo(W, H);
      histCtx.closePath();
      histCtx.fillStyle = fill;
      histCtx.fill();
      histCtx.strokeStyle = stroke;
      histCtx.lineWidth = 1.1;
      histCtx.stroke();
    };

    histCtx.globalCompositeOperation = isLight ? 'source-over' : 'screen';
    drawChan(r, isLight ? 'rgba(239,68,68,0.22)' : 'rgba(255,77,106,0.34)', 'rgba(255,77,106,0.88)');
    drawChan(g, isLight ? 'rgba(16,185,129,0.22)' : 'rgba(56,217,139,0.32)', 'rgba(56,217,139,0.86)');
    drawChan(b, isLight ? 'rgba(64,80,208,0.24)' : 'rgba(91,140,255,0.36)', 'rgba(91,140,255,0.92)');
    histCtx.globalCompositeOperation = 'source-over';

    if (state.lumaOverlay) {
      histCtx.beginPath();
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * W;
        const norm = Math.min(1, Math.sqrt(l[i] / maxVal));
        const y = H - norm * (H - 6);
        if (i === 0) histCtx.moveTo(x, y);
        else histCtx.lineTo(x, y);
      }
      histCtx.strokeStyle = isLight ? 'rgba(12,18,64,0.72)' : 'rgba(244,246,255,0.78)';
      histCtx.lineWidth = 1.3;
      histCtx.stroke();
    }

    const avgPct = count ? Math.round((lumaSum / count / 255) * 100) : 0;
    histStats.textContent = `Avg ${avgPct}%`;
    const blkPct = count ? (blackClip / count) * 100 : 0;
    const whtPct = count ? (whiteClip / count) * 100 : 0;
    clipShad.classList.toggle('warn', blkPct > 1.8);
    clipHigh.classList.toggle('warn', whtPct > 1.8);
  }

  function fitSize(w, h, maxEdge) {
    const scale = Math.min(1, maxEdge / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
  }

  function prepareImageSource(img, label) {
    stopVideo();
    mediaKind = 'image';
    mediaLabel = label || 'Image';
    sourceImage = img;
    srcW = img.naturalWidth || img.width || 1280;
    srcH = img.naturalHeight || img.height || 720;
    const fit = fitSize(srcW, srcH, 1280);
    canvas.width = fit.w;
    canvas.height = fit.h;
    previewBufCanvas.width = fit.w;
    previewBufCanvas.height = fit.h;
    previewBufCtx.drawImage(img, 0, 0, fit.w, fit.h);
    cachedSrcData = previewBufCtx.getImageData(0, 0, fit.w, fit.h);
    cachedOutData = ctx.createImageData(fit.w, fit.h);
    transport.hidden = true;
    exportVidBtn.disabled = true;
    dimPill.textContent = `${mediaLabel} ${srcW}x${srcH}`;
    scheduleRender();
  }

  function stopVideo() {
    if (videoLoopRaf) { cancelAnimationFrame(videoLoopRaf); videoLoopRaf = 0; }
    if (sourceVideo) {
      try { sourceVideo.pause(); } catch {}
      sourceVideo.removeAttribute('src');
      try { sourceVideo.load(); } catch {}
      sourceVideo = null;
    }
    if (sourceUrl) {
      try { URL.revokeObjectURL(sourceUrl); } catch {}
      sourceUrl = '';
    }
  }

  function renderFrame() {
    renderRaf = 0;
    if (!document.body.contains(canvas)) { stopVideo(); return; }
    if (mediaKind === 'image' && cachedSrcData && cachedOutData) {
      processImageData(cachedSrcData, cachedOutData, canvas.width, canvas.height, {
        useSplit: !isRecording,
        hist: true,
        grainSeed: grainFrameSeed
      });
      ctx.putImageData(cachedOutData, 0, 0);
    } else if (mediaKind === 'video' && sourceVideo && sourceVideo.readyState >= 2) {
      const W = canvas.width, H = canvas.height;
      previewBufCtx.drawImage(sourceVideo, 0, 0, W, H);
      const sd = previewBufCtx.getImageData(0, 0, W, H);
      if (!cachedOutData || cachedOutData.width !== W || cachedOutData.height !== H) {
        cachedOutData = ctx.createImageData(W, H);
      }
      if (!sourceVideo.paused && state.grain > 0) grainFrameSeed = (grainFrameSeed + 1) & 1023;
      processImageData(sd, cachedOutData, W, H, {
        useSplit: !isRecording,
        hist: true,
        grainSeed: grainFrameSeed
      });
      ctx.putImageData(cachedOutData, 0, 0);
    }
  }

  function scheduleRender() {
    if (!renderRaf) renderRaf = requestAnimationFrame(renderFrame);
  }

  function startVideoLoop() {
    if (videoLoopRaf) cancelAnimationFrame(videoLoopRaf);
    const tick = () => {
      if (!document.body.contains(canvas) || !sourceVideo || mediaKind !== 'video') {
        videoLoopRaf = 0;
        return;
      }
      if (!sourceVideo.paused || isRecording) {
        renderFrame();
        if (sourceVideo.duration > 0) {
          seekEl.value = Math.round((sourceVideo.currentTime / sourceVideo.duration) * 1000);
          timeEl.textContent = `${HeliumShell.fmtTime(sourceVideo.currentTime)} / ${HeliumShell.fmtTime(sourceVideo.duration)}`;
        }
      }
      videoLoopRaf = requestAnimationFrame(tick);
    };
    videoLoopRaf = requestAnimationFrame(tick);
  }

  function loadMediaFile(file) {
    if (!file) return;
    if (file.type.startsWith('video/')) {
      stopVideo();
      const url = URL.createObjectURL(file);
      sourceUrl = url;
      const vid = document.createElement('video');
      vid.playsInline = true;
      vid.muted = false;
      vid.loop = loopToggle.checked;
      vid.crossOrigin = 'anonymous';
      vid.preload = 'auto';
      vid.src = url;
      vid.addEventListener('loadedmetadata', () => {
        mediaKind = 'video';
        sourceVideo = vid;
        srcW = vid.videoWidth || 1280;
        srcH = vid.videoHeight || 720;
        const fit = fitSize(srcW, srcH, 960);
        canvas.width = fit.w;
        canvas.height = fit.h;
        previewBufCanvas.width = fit.w;
        previewBufCanvas.height = fit.h;
        cachedOutData = ctx.createImageData(fit.w, fit.h);
        cachedSrcData = null;
        transport.hidden = false;
        exportVidBtn.disabled = false;
        dimPill.textContent = `${file.name.slice(0, 18)} ${srcW}x${srcH}`;
        timeEl.textContent = `0:00.0 / ${HeliumShell.fmtTime(vid.duration)}`;
        seekEl.value = 0;
        vid.currentTime = 0;
        vid.addEventListener('seeked', () => renderFrame(), { once: true });
        vid.play().then(() => { playIcon.textContent = 'pause'; }).catch(() => { playIcon.textContent = 'play_arrow'; });
        startVideoLoop();
        HeliumShell.toast('Video loaded locally');
      }, { once: true });
      vid.addEventListener('play', () => { playIcon.textContent = 'pause'; });
      vid.addEventListener('pause', () => { playIcon.textContent = 'play_arrow'; });
      vid.addEventListener('error', () => {
        HeliumShell.toast('Could not decode this video file', true);
      }, { once: true });
    } else if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        prepareImageSource(img, file.name.slice(0, 18));
        URL.revokeObjectURL(url);
        HeliumShell.toast('Image loaded locally');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        HeliumShell.toast('Could not decode this image file', true);
      };
      img.src = url;
    } else {
      HeliumShell.toast('Please drop an image or video file', true);
    }
  }

  // Export Graded Image at FULL native resolution
  function exportGradedImage() {
    if (mediaKind === 'image' && sourceImage) {
      const outC = document.createElement('canvas');
      outC.width = srcW; outC.height = srcH;
      const octx = outC.getContext('2d');
      octx.drawImage(sourceImage, 0, 0, srcW, srcH);
      const sd = octx.getImageData(0, 0, srcW, srcH);
      const od = octx.createImageData(srcW, srcH);
      processImageData(sd, od, srcW, srcH, { useSplit: false, hist: false, grainSeed: grainFrameSeed });
      octx.putImageData(od, 0, 0);
      saveCanvasAsImage(outC);
    } else if (mediaKind === 'video' && sourceVideo) {
      const outC = document.createElement('canvas');
      outC.width = srcW; outC.height = srcH;
      const octx = outC.getContext('2d');
      octx.drawImage(sourceVideo, 0, 0, srcW, srcH);
      const sd = octx.getImageData(0, 0, srcW, srcH);
      const od = octx.createImageData(srcW, srcH);
      processImageData(sd, od, srcW, srcH, { useSplit: false, hist: false, grainSeed: grainFrameSeed });
      octx.putImageData(od, 0, 0);
      saveCanvasAsImage(outC);
    }
  }

  function saveCanvasAsImage(c) {
    const mime = state.exportFmt === 'jpeg' ? 'image/jpeg' : (state.exportFmt === 'webp' ? 'image/webp' : 'image/png');
    const ext = state.exportFmt === 'jpeg' ? 'jpg' : state.exportFmt;
    const q = state.exportFmt === 'png' ? undefined : state.exportQuality / 100;
    c.toBlob(blob => {
      if (!blob) { HeliumShell.toast('Image export failed', true); return; }
      HeliumShell.saveBlob(blob, HeliumShell.makeFilename('color-grade', ext));
      HeliumShell.toast(`Saved graded ${ext.toUpperCase()} (${c.width}x${c.height})`);
    }, mime, q);
  }

  // Export valid 17x17x17 Adobe .cube 3D LUT file
  function exportCubeLut() {
    const size = 17;
    const preset = getActivePreset();
    const c = buildGradeCoeffs();
    const lines = [
      `TITLE "Helium Tools - ${preset.name.replace(/"/g, '')}"`,
      '# Created locally in Helium Tools Color Grader',
      `LUT_3D_SIZE ${size}`,
      'DOMAIN_MIN 0.0 0.0 0.0',
      'DOMAIN_MAX 1.0 1.0 1.0'
    ];
    const out = [0, 0, 0];
    // Cube spec: Red varies fastest, then Green, then Blue
    for (let bi = 0; bi < size; bi++) {
      const b = bi / (size - 1);
      for (let gi = 0; gi < size; gi++) {
        const g = gi / (size - 1);
        for (let ri = 0; ri < size; ri++) {
          const r = ri / (size - 1);
          evalGradeRGB(r, g, b, c, out);
          lines.push(`${out[0].toFixed(6)} ${out[1].toFixed(6)} ${out[2].toFixed(6)}`);
        }
      }
    }
    const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
    HeliumShell.saveBlob(blob, HeliumShell.makeFilename('color-grade', 'cube'));
    HeliumShell.toast(`Exported 17x17x17 .cube LUT (${preset.name})`);
  }

  // Export graded Video as WebM (real-time canvas MediaRecorder capture with optional audio)
  async function exportGradedVideo() {
    if (mediaKind !== 'video' || !sourceVideo || isRecording) return;
    if (typeof MediaRecorder === 'undefined') {
      HeliumShell.toast('MediaRecorder not supported in this browser', true);
      return;
    }

    isRecording = true;
    recAbort = false;
    const prevLoop = sourceVideo.loop;
    const prevMuted = sourceVideo.muted;
    sourceVideo.loop = false;
    sourceVideo.pause();
    sourceVideo.currentTime = 0;
    await new Promise(res => sourceVideo.addEventListener('seeked', res, { once: true }));

    updateSplitChrome();
    exportVidBtn.disabled = true;
    exportImgBtn.disabled = true;
    progBox.hidden = false;
    progText.textContent = 'Recording graded WebM...';
    progPct.textContent = '0%';
    progFill.style.width = '0%';

    const stream = canvas.captureStream(30);
    if (state.includeAudio && typeof sourceVideo.captureStream === 'function') {
      try {
        const vStream = sourceVideo.captureStream();
        vStream.getAudioTracks().forEach(t => stream.addTrack(t));
      } catch {}
    }

    const mimeTypes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    const mime = mimeTypes.find(m => MediaRecorder.isTypeSupported(m)) || '';
    let recorder;
    try {
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4500000 } : undefined);
    } catch (err) {
      finishRec();
      HeliumShell.toast('Could not start video recorder: ' + err.message, true);
      return;
    }

    const chunks = [];
    recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };

    const donePromise = new Promise(resolve => {
      recorder.onstop = () => resolve();
    });

    const onEnded = () => { if (recorder.state === 'recording') recorder.stop(); };
    sourceVideo.addEventListener('ended', onEnded, { once: true });

    const progressTimer = setInterval(() => {
      if (recAbort && recorder.state === 'recording') {
        recorder.stop();
        return;
      }
      if (sourceVideo && sourceVideo.duration > 0) {
        const pct = Math.min(100, Math.round((sourceVideo.currentTime / sourceVideo.duration) * 100));
        progPct.textContent = `${pct}%`;
        progFill.style.width = `${pct}%`;
      }
    }, 120);

    function finishRec() {
      clearInterval(progressTimer);
      isRecording = false;
      progBox.hidden = true;
      exportVidBtn.disabled = mediaKind !== 'video';
      exportImgBtn.disabled = false;
      if (sourceVideo) {
        sourceVideo.removeEventListener('ended', onEnded);
        sourceVideo.loop = prevLoop;
        sourceVideo.muted = prevMuted;
      }
      updateSplitChrome();
      scheduleRender();
    }

    recorder.start(250);
    sourceVideo.muted = !state.includeAudio ? true : prevMuted;
    try { await sourceVideo.play(); } catch {}
    startVideoLoop();

    await donePromise;
    sourceVideo && sourceVideo.pause();
    stream.getTracks().forEach(t => { try { t.stop(); } catch {} });
    const aborted = recAbort;
    finishRec();

    if (aborted) {
      HeliumShell.toast('Video export cancelled');
      return;
    }
    const blob = new Blob(chunks, { type: mime || 'video/webm' });
    HeliumShell.saveBlob(blob, HeliumShell.makeFilename('color-grade', 'webm'));
    HeliumShell.toast(`Saved graded WebM (${HeliumShell.fmtBytes(blob.size)})`);
  }

  // Event Wiring
  uploadBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files[0]) loadMediaFile(fileInput.files[0]);
    fileInput.value = '';
  });
  testCardBtn.addEventListener('click', () => {
    prepareImageSource(generateStudioTestCard(), 'Test Card');
    HeliumShell.toast('Studio test card loaded');
  });

  // Drag & Drop over stage
  let dragDepth = 0;
  stage.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; stage.classList.add('drag'); });
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) stage.classList.remove('drag'); });
  stage.addEventListener('drop', e => {
    e.preventDefault();
    dragDepth = 0;
    stage.classList.remove('drag');
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadMediaFile(f);
  });

  // Interactive Before / After Split Dragging
  let draggingSplit = false;
  function setSplitFromClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    state.splitPos = clamp01((clientX - rect.left) / rect.width);
    updateSplitChrome();
    scheduleRender();
  }
  stage.addEventListener('pointerdown', e => {
    if (state.viewMode !== 'split' || isRecording) return;
    draggingSplit = true;
    try { stage.setPointerCapture(e.pointerId); } catch {}
    setSplitFromClientX(e.clientX);
  });
  stage.addEventListener('pointermove', e => {
    if (!draggingSplit) return;
    setSplitFromClientX(e.clientX);
  });
  const endSplitDrag = () => { draggingSplit = false; };
  stage.addEventListener('pointerup', endSplitDrag);
  stage.addEventListener('pointercancel', endSplitDrag);

  stage.addEventListener('keydown', e => {
    if (state.viewMode === 'split' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      state.splitPos = clamp01(state.splitPos + (e.key === 'ArrowRight' ? 0.03 : -0.03));
      updateSplitChrome();
      scheduleRender();
    }
  });

  // Compare view 3D tilt radio pane
  viewSeg.addEventListener('change', e => {
    const inp = e.target.closest('input[type="radio"][data-view]');
    if (!inp) return;
    state.viewMode = inp.dataset.view;
    syncControlsFromState();
    scheduleRender();
  });
  splitSwitchEl.addEventListener('change', () => {
    state.viewMode = splitSwitchEl.checked ? 'split' : 'graded';
    syncControlsFromState();
    scheduleRender();
  });

  // Panel Tabs
  panelSeg.addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    const isExp = b.dataset.tab === 'export';
    panelSeg.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
    tabGrade.hidden = isExp;
    tabExport.hidden = !isExp;
  });

  // Sliders + double-click value to reset
  intensityEl.addEventListener('input', () => {
    state.intensity = Number(intensityEl.value);
    intensityVal.textContent = `${Math.round(state.intensity)}%`;
    scheduleRender();
  });
  PARAM_KEYS.forEach(k => {
    const sl = document.getElementById('sl-' + k);
    const val = document.getElementById('val-' + k);
    sl.addEventListener('input', () => {
      state[k] = Number(sl.value);
      val.textContent = k === 'exposure'
        ? (state[k] >= 0 ? '+' : '') + state[k].toFixed(2)
        : (state[k] > 0 && k !== 'fade' && k !== 'vignette' && k !== 'grain' ? '+' : '') + Math.round(state[k]);
      scheduleRender();
    });
    val.addEventListener('click', () => {
      state[k] = 0;
      syncControlsFromState();
      scheduleRender();
    });
  });

  skinProtectEl.addEventListener('change', () => { state.skinProtect = skinProtectEl.checked; scheduleRender(); });
  lumaOverlayEl.addEventListener('change', () => { state.lumaOverlay = lumaOverlayEl.checked; scheduleRender(); });
  resetBtn.addEventListener('click', resetAll);

  // Video Transport Controls
  playBtn.addEventListener('click', () => {
    if (!sourceVideo) return;
    if (sourceVideo.paused) sourceVideo.play().catch(() => {});
    else sourceVideo.pause();
  });
  seekEl.addEventListener('input', () => {
    if (!sourceVideo || !sourceVideo.duration) return;
    sourceVideo.currentTime = (Number(seekEl.value) / 1000) * sourceVideo.duration;
    renderFrame();
  });
  muteBtn.addEventListener('click', () => {
    if (!sourceVideo) return;
    sourceVideo.muted = !sourceVideo.muted;
    muteIcon.textContent = sourceVideo.muted ? 'volume_off' : 'volume_up';
  });
  loopToggle.addEventListener('change', () => {
    if (sourceVideo) sourceVideo.loop = loopToggle.checked;
  });

  // Space to play/pause video
  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && mediaKind === 'video' && sourceVideo && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName || '')) {
      e.preventDefault();
      playBtn.click();
    }
  });

  // Export Controls
  fmtSeg.addEventListener('click', e => {
    const b = e.target.closest('button[data-fmt]');
    if (!b) return;
    state.exportFmt = b.dataset.fmt;
    syncControlsFromState();
  });
  qualityEl.addEventListener('input', () => {
    state.exportQuality = Number(qualityEl.value);
    qualityVal.textContent = `${Math.round(state.exportQuality)}%`;
  });
  includeAudioEl.addEventListener('change', () => { state.includeAudio = includeAudioEl.checked; });
  exportImgBtn.addEventListener('click', exportGradedImage);
  exportVidBtn.addEventListener('click', exportGradedVideo);
  exportLutBtn.addEventListener('click', exportCubeLut);
  cancelRecBtn.addEventListener('click', () => { recAbort = true; });
  copyAiBtn.addEventListener('click', async () => {
    const url = HeliumAI.makeLiveUrl('/color-grade', captureState());
    try { await navigator.clipboard.writeText(url); } catch {}
    HeliumShell.toast('AI live link copied to clipboard');
  });

  // Redraw histogram on theme change
  const themeObs = new MutationObserver(() => {
    if (!document.body.contains(canvas)) { themeObs.disconnect(); return; }
    scheduleRender();
  });
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // AI Co-Edit Bridge
  function captureState() {
    return {
      preset: state.preset,
      intensity: Math.round(state.intensity),
      exposure: Number(state.exposure.toFixed(2)),
      contrast: Math.round(state.contrast),
      highlights: Math.round(state.highlights),
      shadows: Math.round(state.shadows),
      saturation: Math.round(state.saturation),
      vibrance: Math.round(state.vibrance),
      temperature: Math.round(state.temperature),
      tint: Math.round(state.tint),
      fade: Math.round(state.fade),
      vignette: Math.round(state.vignette),
      grain: Math.round(state.grain),
      skinProtect: Boolean(state.skinProtect),
      viewMode: state.viewMode,
      splitPos: Number(state.splitPos.toFixed(2))
    };
  }

  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    if (s.preset && PRESETS.some(p => p.id === s.preset)) {
      const pr = PRESETS.find(p => p.id === s.preset);
      state.preset = pr.id;
      PARAM_KEYS.forEach(k => { state[k] = pr.p[k]; });
    }
    if (s.intensity !== undefined) state.intensity = clampNum(s.intensity, 0, 100, state.intensity);
    if (s.exposure !== undefined) state.exposure = clampNum(s.exposure, -2, 2, state.exposure);
    if (s.contrast !== undefined) state.contrast = clampNum(s.contrast, -100, 100, state.contrast);
    if (s.highlights !== undefined) state.highlights = clampNum(s.highlights, -100, 100, state.highlights);
    if (s.shadows !== undefined) state.shadows = clampNum(s.shadows, -100, 100, state.shadows);
    if (s.saturation !== undefined) state.saturation = clampNum(s.saturation, -100, 100, state.saturation);
    if (s.vibrance !== undefined) state.vibrance = clampNum(s.vibrance, -100, 100, state.vibrance);
    if (s.temperature !== undefined) state.temperature = clampNum(s.temperature, -100, 100, state.temperature);
    if (s.tint !== undefined) state.tint = clampNum(s.tint, -100, 100, state.tint);
    if (s.fade !== undefined) state.fade = clampNum(s.fade, 0, 100, state.fade);
    if (s.vignette !== undefined) state.vignette = clampNum(s.vignette, 0, 100, state.vignette);
    if (s.grain !== undefined) state.grain = clampNum(s.grain, 0, 100, state.grain);
    if (typeof s.skinProtect === 'boolean') state.skinProtect = s.skinProtect;
    if (s.viewMode === 'split' || s.viewMode === 'graded' || s.viewMode === 'original') state.viewMode = s.viewMode;
    if (s.splitPos !== undefined) state.splitPos = clampNum(s.splitPos, 0, 1, state.splitPos);
    syncControlsFromState();
    scheduleRender();
  }

  function describeState(s) {
    const pr = PRESETS.find(p => p.id === (s && s.preset)) || getActivePreset();
    const parts = [pr.name];
    const ex = s && s.exposure !== undefined ? Number(s.exposure) : state.exposure;
    const co = s && s.contrast !== undefined ? Number(s.contrast) : state.contrast;
    const sa = s && s.saturation !== undefined ? Number(s.saturation) : state.saturation;
    if (ex) parts.push(`exp ${ex >= 0 ? '+' : ''}${ex.toFixed(1)}`);
    if (co) parts.push(`con ${co >= 0 ? '+' : ''}${Math.round(co)}`);
    if (sa) parts.push(`sat ${sa >= 0 ? '+' : ''}${Math.round(sa)}`);
    return parts.join(', ');
  }

  // Boot
  buildPresetChips();
  applyPreset('teal-orange');
  prepareImageSource(generateStudioTestCard(), 'Test Card');
  HeliumAI.init('color-grade', {
    apply: applyState,
    capture: captureState,
    describe: describeState
  });
})();
