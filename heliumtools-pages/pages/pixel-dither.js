(() => {
  'use strict';

  const { mountShell, toast, saveBlob, makeFilename } = window.HeliumShell;
  mountShell({
    activeId: 'pixel-dither',
    title: 'Pixel & Dither Studio',
    subtitle: 'Bayer, halftone, retro palettes & ASCII'
  });

  const BAYER_4 = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];

  const BAYER_8 = [
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
  ];

  const PALETTES = [
    { id: 'ink', name: '1-Bit Ink', colors: ['#0b0d12', '#f4f6fb'] },
    { id: 'cobalt', name: 'Helium Cobalt', colors: ['#070917', '#1a2666', '#4050d0', '#8fa0ff', '#f4f6ff'] },
    { id: 'gameboy', name: 'Game Boy DMG', colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'] },
    { id: 'amber', name: 'CRT Amber', colors: ['#140900', '#5c2c00', '#d97706', '#ffb648', '#fff0c2'] },
    { id: 'phosphor', name: 'Phosphor Green', colors: ['#021006', '#0a3d1a', '#16a34a', '#4ade80', '#dcfce7'] },
    { id: 'pico8', name: 'Pico-8 16', colors: ['#000000','#1d2b53','#7e2553','#008751','#ab5236','#5f574f','#c2c3c7','#fff1e8','#ff004d','#ffa300','#ffec27','#00e436','#29adff','#83769c','#ff77a8','#ffccaa'] },
    { id: 'cyberpunk', name: 'Cyber Synth', colors: ['#0d0221', '#2d1458', '#9b1d64', '#ff2a85', '#00e5ff', '#f5f0ff'] },
    { id: 'vaporwave', name: 'Vaporwave', colors: ['#1a1033', '#5c3c92', '#f26ca7', '#67e8f9', '#fef08a'] },
    { id: 'newsprint', name: 'Newspaper B&W', colors: ['#1c1b18', '#59554d', '#a6a094', '#ebe5d8'] },
    { id: 'mac', name: 'Mac Classic', colors: ['#000000', '#ffffff'] },
    { id: 'sunset4', name: 'Sunset 4', colors: ['#1b1035', '#7c2d5c', '#e85d4a', '#ffd166'] },
    { id: 'full', name: 'Full Quantized', colors: ['#ff3b6c', '#ffd166', '#22c55e', '#38bdf8', '#7c3aed'] }
  ];

  const ALGO_META = {
    bayer4: { label: 'Bayer 4x4', sub: 'Ordered Matrix' },
    bayer8: { label: 'Bayer 8x8', sub: 'Ordered Matrix' },
    floyd: { label: 'Floyd-Steinberg', sub: 'Error Diffusion' },
    atkinson: { label: 'Atkinson 1-Bit', sub: 'Classic Mac Diffusion' },
    halftone: { label: 'Halftone Dots', sub: 'Angled Dot Screen' },
    ascii: { label: 'ASCII Art', sub: 'Monospace Text + PNG' }
  };

  const ASCII_RAMPS = {
    standard: ' .:-=+*#%@',
    dense: ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$',
    blocks: ' ░▒▓█',
    binary: ' 01'
  };

  const DEFAULTS = {
    algorithm: 'bayer8',
    palette: 'cobalt',
    pixelSize: 4,
    strength: 100,
    contrast: 12,
    brightness: 0,
    invert: false,
    duotone: false,
    duotoneDark: '#090c20',
    duotoneLight: '#7f95ff',
    scanlines: false,
    pixelGrid: false,
    fullLevels: 4,
    halftoneAngle: 45,
    halftoneColor: true,
    asciiCols: 88,
    asciiCharset: 'standard',
    scene: 'sphere'
  };

  const state = Object.assign({}, DEFAULTS);
  let showOriginal = false;
  let lastAscii = '';
  let renderTimer = 0;
  let sourceImage = null; // HTMLImageElement or null (procedural scene)
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = 960;
  sourceCanvas.height = 640;
  const workCanvas = document.createElement('canvas');

  const $ = id => document.getElementById(id);
  const el = {
    stage: $('pdStage'),
    canvas: $('pdCanvas'),
    dragOverlay: $('pdDragOverlay'),
    fileInput: $('pdFileInput'),
    uploadBtn: $('pdUploadBtn'),
    compareBtn: $('pdCompareBtn'),
    copyPngBtn: $('pdCopyPngBtn'),
    resetBtn: $('pdResetBtn'),
    algoBadge: $('pdAlgoBadge'),
    algoSub: $('pdAlgoSub'),
    dimBadge: $('pdDimBadge'),
    gridBadge: $('pdGridBadge'),
    timingBadge: $('pdTimingBadge'),
    palGrid: $('pdPalGrid'),
    palName: $('pdPalName'),
    duotone: $('pdDuotone'),
    duoColors: $('pdDuoColors'),
    duoDark: $('pdDuoDark'),
    duoLight: $('pdDuoLight'),
    duoDarkHex: $('pdDuoDarkHex'),
    duoLightHex: $('pdDuoLightHex'),
    fullLevelsWrap: $('pdFullLevelsWrap'),
    levels: $('pdLevels'),
    levelsVal: $('pdLevelsVal'),
    pix: $('pdPix'),
    pixVal: $('pdPixVal'),
    str: $('pdStr'),
    strVal: $('pdStrVal'),
    con: $('pdCon'),
    conVal: $('pdConVal'),
    bri: $('pdBri'),
    briVal: $('pdBriVal'),
    scanlines: $('pdScanlines'),
    invert: $('pdInvert'),
    pixelGrid: $('pdPixelGrid'),
    halftoneOpts: $('pdHalftoneOpts'),
    angle: $('pdAngle'),
    angleVal: $('pdAngleVal'),
    htColor: $('pdHtColor'),
    asciiOpts: $('pdAsciiOpts'),
    asciiCols: $('pdAsciiCols'),
    asciiColsVal: $('pdAsciiColsVal'),
    asciiCharset: $('pdAsciiCharset'),
    asciiCard: $('pdAsciiCard'),
    asciiPre: $('pdAsciiPre'),
    asciiMeta: $('pdAsciiMeta'),
    copyAsciiBtn: $('pdCopyAsciiBtn'),
    quickCopyAsciiBtn: $('pdQuickCopyAsciiBtn'),
    saveTxtBtn: $('pdSaveTxtBtn'),
    exportPngBtn: $('pdExportPngBtn'),
    exportWebpBtn: $('pdExportWebpBtn')
  };

  function hexToRgb(hex) {
    const clean = String(hex || '#000000').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0');
    const n = parseInt(full.slice(0, 6), 16);
    if (Number.isNaN(n)) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function clamp255(v) {
    return v < 0 ? 0 : v > 255 ? 255 : v;
  }

  function getActivePaletteRgb() {
    if (state.duotone) {
      return [hexToRgb(state.duotoneDark), hexToRgb(state.duotoneLight)];
    }
    const pal = PALETTES.find(p => p.id === state.palette) || PALETTES[1];
    return pal.colors.map(hexToRgb);
  }

  function isFullColorMode() {
    return !state.duotone && state.palette === 'full';
  }

  function nearestPaletteColor(r, g, b, palRgb) {
    if (isFullColorMode()) {
      const levels = Math.max(2, Math.min(8, state.fullLevels | 0));
      const step = 255 / (levels - 1);
      return [
        Math.round(Math.round(clamp255(r) / step) * step),
        Math.round(Math.round(clamp255(g) / step) * step),
        Math.round(Math.round(clamp255(b) / step) * step)
      ];
    }
    let best = palRgb[0];
    let bestDist = Infinity;
    for (let i = 0; i < palRgb.length; i++) {
      const c = palRgb[i];
      const dr = r - c[0];
      const dg = g - c[1];
      const db = b - c[2];
      // Perceptually weighted Euclidean distance
      const d = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  // Generate crisp procedural 3D scenes immediately on open
  function drawProceduralScene(name) {
    const w = 960;
    const h = 640;
    sourceCanvas.width = w;
    sourceCanvas.height = h;
    const ctx = sourceCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    if (name === 'peaks') {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
      sky.addColorStop(0, '#070b22');
      sky.addColorStop(0.45, '#2b2c88');
      sky.addColorStop(0.78, '#c84b7b');
      sky.addColorStop(1, '#ffd07b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Stars
      for (let i = 0; i < 90; i++) {
        const sx = (i * 197.3) % w;
        const sy = (i * 83.7) % (h * 0.42);
        const sr = (i % 5 === 0) ? 2.2 : 1.1;
        ctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 4) * 0.18})`;
        ctx.fillRect(sx, sy, sr, sr);
      }

      // Glowing striped sun
      const sunX = w * 0.5;
      const sunY = h * 0.44;
      const sunR = 148;
      const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      sunGrad.addColorStop(0, '#fff7cc');
      sunGrad.addColorStop(0.45, '#ffbe55');
      sunGrad.addColorStop(1, '#f43f5e');
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = sunGrad;
      ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
      for (let y = sunY + 10; y < sunY + sunR; y += 18) {
        const barH = 3 + ((y - sunY) / sunR) * 9;
        ctx.fillStyle = '#321c5e';
        ctx.fillRect(sunX - sunR, y, sunR * 2, barH);
      }
      ctx.restore();

      // Mountain ranges
      const ridge = (baseY, amp, freq, phase, colA, colB) => {
        const grad = ctx.createLinearGradient(0, baseY - amp, 0, baseY + 120);
        grad.addColorStop(0, colA);
        grad.addColorStop(1, colB);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 6) {
          const t = x * freq + phase;
          const n = Math.abs(Math.sin(t)) * 0.6 + Math.abs(Math.sin(t * 2.13 + 1.4)) * 0.3 + Math.sin(t * 4.7) * 0.1;
          ctx.lineTo(x, baseY - n * amp);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };
      ridge(h * 0.63, 145, 0.0085, 0.4, '#5446b5', '#15183f');
      ridge(h * 0.69, 105, 0.0115, 2.2, '#2d3178', '#090c21');

      // Reflective lake
      const lake = ctx.createLinearGradient(0, h * 0.68, 0, h);
      lake.addColorStop(0, '#4c388f');
      lake.addColorStop(0.35, '#191f52');
      lake.addColorStop(1, '#040611');
      ctx.fillStyle = lake;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);

      for (let i = 0; i < 34; i++) {
        const p = i / 34;
        const ry = h * 0.69 + Math.pow(p, 1.45) * h * 0.3;
        const rw = (1 - p * 0.55) * (240 + Math.sin(i * 1.9) * 55);
        ctx.fillStyle = `rgba(255, 200, 110, ${0.42 * (1 - p * 0.7)})`;
        ctx.fillRect(w * 0.5 - rw / 2, ry, rw, 2 + p * 4);
      }
      return;
    }

    if (name === 'prism') {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#050817');
      bg.addColorStop(0.5, '#18245e');
      bg.addColorStop(1, '#060918');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Smooth interference field pixel-shaded for ultra-rich dither bands
      const id = ctx.createImageData(w, h);
      const d = id.data;
      for (let y = 0; y < h; y++) {
        const ny = (y / h - 0.5) * 2.0;
        for (let x = 0; x < w; x++) {
          const nx = (x / w - 0.5) * 3.0;
          const r1 = Math.hypot(nx + 0.75, ny + 0.25);
          const r2 = Math.hypot(nx - 0.75, ny - 0.2);
          const wave = Math.sin(r1 * 7.2) * 0.5 + Math.cos(r2 * 6.5) * 0.5;
          const swirl = Math.sin(nx * 2.4 + Math.cos(ny * 3.1) * 1.4);
          const v = Math.max(0, Math.min(1, 0.5 + wave * 0.36 + swirl * 0.24 - (nx * nx + ny * ny) * 0.08));
          const v2 = Math.max(0, Math.min(1, Math.pow(v, 0.9)));
          const idx = (y * w + x) * 4;
          d[idx] = clamp255(Math.round(14 + v2 * 232));
          d[idx + 1] = clamp255(Math.round(18 + Math.pow(v2, 1.25) * 208));
          d[idx + 2] = clamp255(Math.round(48 + Math.pow(v2, 0.75) * 207));
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(id, 0, 0);

      // Overlay crisp shaded torus rings
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      for (let i = 0; i < 3; i++) {
        ctx.rotate(0.55);
        ctx.beginPath();
        ctx.ellipse(0, 0, 210 - i * 44, 92 - i * 16, 0, 0, Math.PI * 2);
        ctx.strokeStyle = i === 0 ? 'rgba(255,255,255,0.82)' : 'rgba(130,155,255,0.58)';
        ctx.lineWidth = 10 - i * 2;
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Default: dramatic ray-shaded 3D sphere over perspective retro grid
    const id = ctx.createImageData(w, h);
    const data = id.data;
    const cx = w * 0.5;
    const cy = h * 0.44;
    const rad = 196;
    // Key light (upper left front) + cool rim light (back right)
    const lx = -0.52, ly = -0.58, lz = 0.63;
    const rl = Math.hypot(lx, ly, lz);
    const lnx = lx / rl, lny = ly / rl, lnz = lz / rl;

    const rimX = 0.68, rimY = -0.32, rimZ = -0.65;
    const rLen = Math.hypot(rimX, rimY, rimZ);
    const rnx = rimX / rLen, rny = rimY / rLen, rnz = rimZ / rLen;

    const horizonY = h * 0.64;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        let r = 0, g = 0, b = 0;

        // Sky/backdrop gradient with atmospheric glow behind sphere
        const gx = (x - cx) / w;
        const gy = (y - cy) / h;
        const halo = Math.exp(-(gx * gx * 4.5 + gy * gy * 4.5));

        if (y < horizonY) {
          const t = y / horizonY;
          r = 10 + t * 44 + halo * 95;
          g = 14 + t * 40 + halo * 112;
          b = 38 + t * 118 + halo * 170;
          // Crisp starlight specks
          const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const frac = hash - Math.floor(hash);
          if (frac > 0.9965) {
            const st = 145 + (frac - 0.9965) * 30000;
            r += st; g += st; b += st;
          }
        } else {
          // Perspective floor plane with glowing grid lines
          const dy = (y - horizonY) / (h - horizonY);
          const z = 1.0 / (dy + 0.14);
          const px = (x - cx) * z * 0.011;
          const pz = z * 0.62;
          const gridX = Math.abs(((px % 1) + 1) % 1 - 0.5);
          const gridZ = Math.abs(((pz % 1) + 1) % 1 - 0.5);
          const line = (gridX > 0.46 || gridZ > 0.455) ? 1.0 : 0.0;
          const fade = Math.max(0, Math.min(1, 1.0 - Math.pow(dy, 1.3) * 0.25));
          const horizonGlow = Math.exp(-dy * 5.2);
          r = 10 + horizonGlow * 86 + line * (58 * fade);
          g = 14 + horizonGlow * 96 + line * (74 * fade);
          b = 34 + horizonGlow * 188 + line * (212 * fade);
          // Soft contact shadow directly under sphere
          const sx = (x - cx) / 182;
          const sy = (y - (horizonY + 42)) / 36;
          const sDist = sx * sx + sy * sy;
          if (sDist < 1.2) {
            const sh = 0.22 + 0.78 * Math.min(1, sDist / 1.2);
            r *= sh; g *= sh; b *= sh;
          }
        }

        // Ray-sphere intersection shading
        const dx = (x - cx) / rad;
        const dy = (y - cy) / rad;
        const d2 = dx * dx + dy * dy;

        if (d2 <= 1.0) {
          const nz = Math.sqrt(1.0 - d2);
          const nx = dx;
          const ny = dy;

          // Subtle topographic bands on sphere surface
          const bandWave = 0.5 + 0.5 * Math.sin(ny * 22.0 + Math.sin(nx * 5.0) * 0.8);
          const surface = 0.82 + 0.18 * bandWave;

          const ndl = Math.max(0, nx * lnx + ny * lny + nz * lnz);
          const specHalfX = lnx, specHalfY = lny, specHalfZ = lnz + 1;
          const sLen = Math.hypot(specHalfX, specHalfY, specHalfZ);
          const ndh = Math.max(0, (nx * specHalfX + ny * specHalfY + nz * specHalfZ) / sLen);
          const spec = Math.pow(ndh, 34.0) * 1.15;

          const fresnel = Math.pow(1.0 - nz, 3.0);
          const rim = Math.max(0, nx * rnx + ny * rny + nz * rnz) * fresnel;
          const bounce = Math.max(0, ny) * 0.26;

          r = (14 + ndl * 155 * surface + bounce * 64 + rim * 120 + spec * 245);
          g = (22 + ndl * 176 * surface + bounce * 72 + rim * 145 + spec * 248);
          b = (68 + ndl * 212 * surface + bounce * 185 + rim * 235 + spec * 255);
        }

        // Tilted orbital ring in front/behind
        const rx = (x - cx) * Math.cos(-0.26) - (y - cy) * Math.sin(-0.26);
        const ry = (x - cx) * Math.sin(-0.26) + (y - cy) * Math.cos(-0.26);
        const ringDist = Math.hypot(rx / 315, ry / 72);
        const inFront = ry > 0 || d2 > 1.0;
        if (inFront && ringDist > 0.88 && ringDist < 1.02) {
          const rt = 1.0 - Math.abs(ringDist - 0.95) / 0.07;
          const sheen = 0.6 + 0.4 * Math.cos(rx / 120);
          r = r * (1 - rt * 0.85) + (180 + sheen * 75) * (rt * 0.85);
          g = g * (1 - rt * 0.85) + (195 + sheen * 60) * (rt * 0.85);
          b = b * (1 - rt * 0.85) + 255 * (rt * 0.85);
        }

        data[idx] = clamp255(Math.round(r));
        data[idx + 1] = clamp255(Math.round(g));
        data[idx + 2] = clamp255(Math.round(b));
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(id, 0, 0);
  }

  function refreshSourceCanvas() {
    if (sourceImage) {
      const maxDim = 1080;
      let w = sourceImage.naturalWidth || sourceImage.width || 960;
      let h = sourceImage.naturalHeight || sourceImage.height || 640;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      w = Math.max(32, Math.round(w * scale));
      h = Math.max(32, Math.round(h * scale));
      sourceCanvas.width = w;
      sourceCanvas.height = h;
      const ctx = sourceCanvas.getContext('2d');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(sourceImage, 0, 0, w, h);
    } else {
      drawProceduralScene(state.scene);
    }
  }

  function adjustPixelTone(r, g, b, bri, conFactor, invert) {
    r = (r - 128) * conFactor + 128 + bri;
    g = (g - 128) * conFactor + 128 + bri;
    b = (b - 128) * conFactor + 128 + bri;
    if (invert) {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }
    return [clamp255(r), clamp255(g), clamp255(b)];
  }

  function applyCrtAndGrid(ctx, outW, outH, px) {
    if (state.pixelGrid && px >= 3 && state.algorithm !== 'ascii') {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= outW; x += px) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, outH);
      }
      for (let y = 0; y <= outH; y += px) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(outW, y + 0.5);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (state.scanlines) {
      ctx.save();
      const step = px >= 4 ? px : 3;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      for (let y = 0; y < outH; y += step) {
        ctx.fillRect(0, y, outW, Math.max(1, Math.floor(step * 0.38)));
      }
      // Subtle RGB aperture shimmer
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = '#00ff88';
      for (let x = 0; x < outW; x += 6) {
        ctx.fillRect(x, 0, 1, outH);
      }
      ctx.globalAlpha = 1;
      // Soft CRT tube vignette
      const vig = ctx.createRadialGradient(
        outW * 0.5, outH * 0.5, Math.min(outW, outH) * 0.34,
        outW * 0.5, outH * 0.5, Math.max(outW, outH) * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.46)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, outW, outH);
      ctx.restore();
    }
  }

  function buildAsciiText(cols) {
    const srcW = sourceCanvas.width;
    const srcH = sourceCanvas.height;
    const aspect = srcH / Math.max(1, srcW);
    const rows = Math.max(12, Math.round(cols * aspect * 0.5));
    const tmp = document.createElement('canvas');
    tmp.width = cols;
    tmp.height = rows;
    const tctx = tmp.getContext('2d', { willReadFrequently: true });
    tctx.drawImage(sourceCanvas, 0, 0, cols, rows);
    const img = tctx.getImageData(0, 0, cols, rows);
    const d = img.data;

    const ramp = ASCII_RAMPS[state.asciiCharset] || ASCII_RAMPS.standard;
    const bri = state.brightness * 2.55;
    const con = state.contrast;
    const conFactor = (259 * (con + 255)) / (255 * (259 - con));
    const lines = [];
    for (let y = 0; y < rows; y++) {
      let rowStr = '';
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const [r, g, b] = adjustPixelTone(d[i], d[i + 1], d[i + 2], bri, conFactor, state.invert);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const ci = Math.min(ramp.length - 1, Math.max(0, Math.round(lum * (ramp.length - 1))));
        rowStr += ramp[ci];
      }
      lines.push(rowStr);
    }
    return { text: lines.join('\n'), lines, cols, rows, data: d };
  }

  function render() {
    const t0 = performance.now();
    const outW = sourceCanvas.width;
    const outH = sourceCanvas.height;
    el.canvas.width = outW;
    el.canvas.height = outH;
    const ctx = el.canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    el.dimBadge.textContent = `${outW} x ${outH}`;
    const px = Math.max(1, Math.min(16, state.pixelSize | 0));
    const bri = state.brightness * 2.55;
    const con = state.contrast;
    const conFactor = (259 * (con + 255)) / (255 * (259 - con));
    const strength = Math.max(0, Math.min(1.5, state.strength / 100));
    const palRgb = getActivePaletteRgb();

    if (showOriginal) {
      ctx.drawImage(sourceCanvas, 0, 0, outW, outH);
      el.gridBadge.textContent = 'Original';
      el.timingBadge.textContent = `${(performance.now() - t0).toFixed(1)} ms`;
      return;
    }

    if (state.algorithm === 'ascii') {
      const cols = Math.max(36, Math.min(150, state.asciiCols | 0));
      const ascii = buildAsciiText(cols);
      lastAscii = ascii.text;
      el.asciiPre.textContent = ascii.text;
      el.asciiMeta.textContent = `${ascii.cols} x ${ascii.rows} chars`;
      el.gridBadge.textContent = `${ascii.cols} x ${ascii.rows} ch`;

      // Render crisp ASCII onto canvas using palette bg/fg
      const sorted = palRgb.slice().sort((a, b) =>
        (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) - (0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2])
      );
      const bgCol = isFullColorMode() ? [7, 9, 23] : sorted[0];
      const fgCol = isFullColorMode() ? [244, 246, 255] : sorted[sorted.length - 1];
      ctx.fillStyle = `rgb(${bgCol[0]},${bgCol[1]},${bgCol[2]})`;
      ctx.fillRect(0, 0, outW, outH);

      const cellW = outW / ascii.cols;
      const cellH = outH / ascii.rows;
      const fontSize = Math.max(5, Math.min(cellH * 1.12, cellW * 1.72));
      ctx.font = `600 ${fontSize.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let y = 0; y < ascii.rows; y++) {
        const line = ascii.lines[y];
        const py = (y + 0.5) * cellH;
        for (let x = 0; x < ascii.cols; x++) {
          const ch = line[x];
          if (ch === ' ') continue;
          if (isFullColorMode()) {
            const idx = (y * ascii.cols + x) * 4;
            const [r, g, b] = adjustPixelTone(ascii.data[idx], ascii.data[idx + 1], ascii.data[idx + 2], bri, conFactor, state.invert);
            ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
          } else if (palRgb.length > 2) {
            const idx = (y * ascii.cols + x) * 4;
            const [r, g, b] = adjustPixelTone(ascii.data[idx], ascii.data[idx + 1], ascii.data[idx + 2], bri, conFactor, state.invert);
            const nc = nearestPaletteColor(r, g, b, palRgb);
            ctx.fillStyle = `rgb(${nc[0]},${nc[1]},${nc[2]})`;
          } else {
            ctx.fillStyle = `rgb(${fgCol[0]},${fgCol[1]},${fgCol[2]})`;
          }
          ctx.fillText(ch, (x + 0.5) * cellW, py);
        }
      }
      applyCrtAndGrid(ctx, outW, outH, px);
      el.timingBadge.textContent = `${(performance.now() - t0).toFixed(1)} ms`;
      return;
    }

    if (state.algorithm === 'halftone') {
      const cell = Math.max(4, px * 2);
      const cols = Math.ceil(outW / cell);
      const rows = Math.ceil(outH / cell);
      el.gridBadge.textContent = `${cols} x ${rows} dots`;

      // Read source image data once
      const sctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
      const sData = sctx.getImageData(0, 0, outW, outH).data;

      const sorted = palRgb.slice().sort((a, b) =>
        (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) - (0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2])
      );
      const paperCol = isFullColorMode() ? [246, 244, 236] : sorted[sorted.length - 1];
      const inkCol = isFullColorMode() ? [14, 16, 24] : sorted[0];

      ctx.fillStyle = `rgb(${paperCol[0]},${paperCol[1]},${paperCol[2]})`;
      ctx.fillRect(0, 0, outW, outH);

      const drawScreen = (angleDeg, channelMode, colorStr) => {
        const rad = angleDeg * Math.PI / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const diag = Math.hypot(outW, outH);
        const cx = outW * 0.5;
        const cy = outH * 0.5;
        ctx.fillStyle = colorStr;
        ctx.beginPath();
        for (let gy = -diag / 2; gy <= diag / 2; gy += cell) {
          for (let gx = -diag / 2; gx <= diag / 2; gx += cell) {
            const x = cx + gx * cos - gy * sin;
            const y = cy + gx * sin + gy * cos;
            if (x < -cell || x > outW + cell || y < -cell || y > outH + cell) continue;
            const sx = Math.max(0, Math.min(outW - 1, Math.round(x)));
            const sy = Math.max(0, Math.min(outH - 1, Math.round(y)));
            const idx = (sy * outW + sx) * 4;
            const [r, g, b] = adjustPixelTone(sData[idx], sData[idx + 1], sData[idx + 2], bri, conFactor, state.invert);
            let density = 0;
            if (channelMode === 'lum') {
              density = 1 - (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            } else if (channelMode === 'c') {
              density = 1 - r / 255;
            } else if (channelMode === 'm') {
              density = 1 - g / 255;
            } else if (channelMode === 'y') {
              density = 1 - b / 255;
            } else if (channelMode === 'k') {
              density = 1 - Math.max(r, g, b) / 255;
            }
            density = Math.max(0, Math.min(1, density * (0.45 + strength * 0.58)));
            const dotR = Math.sqrt(density) * cell * 0.56;
            if (dotR < 0.65) continue;
            ctx.moveTo(x + dotR, y);
            ctx.arc(x, y, dotR, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      };

      if (state.halftoneColor && (isFullColorMode() || palRgb.length >= 4)) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const base = state.halftoneAngle;
        if (isFullColorMode()) {
          drawScreen(base - 30, 'c', '#00a8e8');
          drawScreen(base + 30, 'm', '#ec008c');
          drawScreen(base - 45, 'y', '#ffe600');
          drawScreen(base, 'k', '#18181b');
        } else {
          const midA = palRgb[Math.min(palRgb.length - 1, Math.floor(palRgb.length * 0.35))];
          const midB = palRgb[Math.min(palRgb.length - 1, Math.floor(palRgb.length * 0.65))];
          drawScreen(base - 15, 'c', `rgb(${midA[0]},${midA[1]},${midA[2]})`);
          drawScreen(base + 15, 'm', `rgb(${midB[0]},${midB[1]},${midB[2]})`);
          drawScreen(base, 'k', `rgb(${inkCol[0]},${inkCol[1]},${inkCol[2]})`);
        }
        ctx.restore();
      } else {
        drawScreen(state.halftoneAngle, 'lum', `rgb(${inkCol[0]},${inkCol[1]},${inkCol[2]})`);
      }

      applyCrtAndGrid(ctx, outW, outH, px);
      el.timingBadge.textContent = `${(performance.now() - t0).toFixed(1)} ms`;
      return;
    }

    // Pixel-grid algorithms: Bayer 4x4, Bayer 8x8, Floyd-Steinberg, Atkinson
    const gw = Math.max(8, Math.floor(outW / px));
    const gh = Math.max(8, Math.floor(outH / px));
    el.gridBadge.textContent = `${gw} x ${gh} px`;

    workCanvas.width = gw;
    workCanvas.height = gh;
    const wctx = workCanvas.getContext('2d', { willReadFrequently: true });
    wctx.imageSmoothingEnabled = true;
    wctx.drawImage(sourceCanvas, 0, 0, gw, gh);
    const imgData = wctx.getImageData(0, 0, gw, gh);
    const raw = imgData.data;

    // Copy to float buffer for accurate error diffusion & ordered dithering
    const buf = new Float32Array(gw * gh * 3);
    for (let i = 0, j = 0; i < raw.length; i += 4, j += 3) {
      const [r, g, b] = adjustPixelTone(raw[i], raw[i + 1], raw[i + 2], bri, conFactor, state.invert);
      buf[j] = r;
      buf[j + 1] = g;
      buf[j + 2] = b;
    }

    if (state.algorithm === 'bayer4' || state.algorithm === 'bayer8') {
      const is8 = state.algorithm === 'bayer8';
      const mat = is8 ? BAYER_8 : BAYER_4;
      const n = is8 ? 8 : 4;
      const denom = n * n;
      const spread = (isFullColorMode() ? (255 / Math.max(2, state.fullLevels)) : (255 / Math.max(2, palRgb.length - 1 || 2))) * strength;

      for (let y = 0; y < gh; y++) {
        const my = (y % n) * n;
        for (let x = 0; x < gw; x++) {
          const threshold = ((mat[my + (x % n)] + 0.5) / denom) - 0.5;
          const j = (y * gw + x) * 3;
          const offset = threshold * spread;
          const nc = nearestPaletteColor(
            clamp255(buf[j] + offset),
            clamp255(buf[j + 1] + offset),
            clamp255(buf[j + 2] + offset),
            palRgb
          );
          const i = (y * gw + x) * 4;
          raw[i] = nc[0];
          raw[i + 1] = nc[1];
          raw[i + 2] = nc[2];
          raw[i + 3] = 255;
        }
      }
    } else if (state.algorithm === 'floyd' || state.algorithm === 'atkinson') {
      const isAtkinson = state.algorithm === 'atkinson';
      const addErr = (x, y, er, eg, eb, weight) => {
        if (x < 0 || x >= gw || y < 0 || y >= gh) return;
        const idx = (y * gw + x) * 3;
        buf[idx] += er * weight;
        buf[idx + 1] += eg * weight;
        buf[idx + 2] += eb * weight;
      };

      for (let y = 0; y < gh; y++) {
        const serpentine = !isAtkinson && (y % 2 === 1);
        const startX = serpentine ? gw - 1 : 0;
        const endX = serpentine ? -1 : gw;
        const stepX = serpentine ? -1 : 1;

        for (let x = startX; x !== endX; x += stepX) {
          const j = (y * gw + x) * 3;
          const oldR = clamp255(buf[j]);
          const oldG = clamp255(buf[j + 1]);
          const oldB = clamp255(buf[j + 2]);
          const nc = nearestPaletteColor(oldR, oldG, oldB, palRgb);

          const i = (y * gw + x) * 4;
          raw[i] = nc[0];
          raw[i + 1] = nc[1];
          raw[i + 2] = nc[2];
          raw[i + 3] = 255;

          const er = (oldR - nc[0]) * strength;
          const eg = (oldG - nc[1]) * strength;
          const eb = (oldB - nc[2]) * strength;

          if (isAtkinson) {
            const w8 = 1 / 8;
            addErr(x + 1, y, er, eg, eb, w8);
            addErr(x + 2, y, er, eg, eb, w8);
            addErr(x - 1, y + 1, er, eg, eb, w8);
            addErr(x, y + 1, er, eg, eb, w8);
            addErr(x + 1, y + 1, er, eg, eb, w8);
            addErr(x, y + 2, er, eg, eb, w8);
          } else {
            addErr(x + stepX, y, er, eg, eb, 7 / 16);
            addErr(x - stepX, y + 1, er, eg, eb, 3 / 16);
            addErr(x, y + 1, er, eg, eb, 5 / 16);
            addErr(x + stepX, y + 1, er, eg, eb, 1 / 16);
          }
        }
      }
    }

    wctx.putImageData(imgData, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, outW, outH);
    ctx.drawImage(workCanvas, 0, 0, gw, gh, 0, 0, outW, outH);
    applyCrtAndGrid(ctx, outW, outH, px);
    el.timingBadge.textContent = `${(performance.now() - t0).toFixed(1)} ms`;
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 12);
  }

  function buildPaletteGrid() {
    el.palGrid.innerHTML = '';
    PALETTES.forEach(pal => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pd-pal-btn';
      btn.dataset.pal = pal.id;
      const swatchColors = pal.colors.slice(0, 6);
      btn.innerHTML = `
        <span class="pd-swatches">${swatchColors.map(c => `<span style="background:${c}"></span>`).join('')}</span>
        <span class="pd-pal-name">${pal.name}</span>
      `;
      btn.addEventListener('click', () => {
        state.palette = pal.id;
        state.duotone = false;
        syncUI();
        scheduleRender();
      });
      el.palGrid.appendChild(btn);
    });
  }

  function syncUI() {
    const meta = ALGO_META[state.algorithm] || ALGO_META.bayer8;
    el.algoBadge.textContent = meta.label;
    el.algoSub.textContent = meta.sub;
    document.querySelectorAll('.pd-algo-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.algo === state.algorithm);
    });
    document.querySelectorAll('.pd-scene-btn').forEach(b => {
      b.classList.toggle('active', !sourceImage && b.dataset.scene === state.scene);
    });
    el.palGrid.querySelectorAll('.pd-pal-btn').forEach(b => {
      b.classList.toggle('active', !state.duotone && b.dataset.pal === state.palette);
    });
    const pal = PALETTES.find(p => p.id === state.palette) || PALETTES[1];
    el.palName.textContent = state.duotone ? 'Custom Duotone' : pal.name;

    el.duotone.checked = Boolean(state.duotone);
    el.duoColors.hidden = !state.duotone;
    el.duoDark.value = state.duotoneDark;
    el.duoLight.value = state.duotoneLight;
    el.duoDarkHex.textContent = state.duotoneDark;
    el.duoLightHex.textContent = state.duotoneLight;

    el.fullLevelsWrap.hidden = !isFullColorMode();
    el.levels.value = state.fullLevels;
    el.levelsVal.textContent = String(state.fullLevels);

    el.pix.value = state.pixelSize;
    el.pixVal.textContent = `${state.pixelSize} px`;
    el.str.value = state.strength;
    el.strVal.textContent = `${state.strength}%`;
    el.con.value = state.contrast;
    el.conVal.textContent = (state.contrast > 0 ? '+' : '') + state.contrast;
    el.bri.value = state.brightness;
    el.briVal.textContent = (state.brightness > 0 ? '+' : '') + state.brightness;

    el.scanlines.checked = Boolean(state.scanlines);
    el.invert.checked = Boolean(state.invert);
    el.pixelGrid.checked = Boolean(state.pixelGrid);

    el.halftoneOpts.hidden = state.algorithm !== 'halftone';
    el.angle.value = state.halftoneAngle;
    el.angleVal.textContent = `${state.halftoneAngle}°`;
    el.htColor.checked = Boolean(state.halftoneColor);

    el.asciiOpts.hidden = state.algorithm !== 'ascii';
    el.asciiCard.hidden = state.algorithm !== 'ascii';
    el.asciiCols.value = state.asciiCols;
    el.asciiColsVal.textContent = String(state.asciiCols);
    el.asciiCharset.value = state.asciiCharset;

    el.compareBtn.classList.toggle('btn-primary', showOriginal);
    el.compareBtn.innerHTML = showOriginal
      ? '<span class="ms sm">visibility</span>Showing Original'
      : '<span class="ms sm">compare</span>Show Original';
  }

  function loadImageFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      toast('Please drop a valid image file (PNG, JPG, WebP, GIF)', true);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      sourceImage = img;
      showOriginal = false;
      refreshSourceCanvas();
      syncUI();
      render();
      toast(`Loaded ${file.name || 'image'}`);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      toast('Could not decode that image', true);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function exportCanvas(mime, ext) {
    const prevOrig = showOriginal;
    if (prevOrig) { showOriginal = false; render(); }
    el.canvas.toBlob(blob => {
      if (prevOrig) { showOriginal = true; render(); }
      if (!blob) { toast('Export failed', true); return; }
      const saved = saveBlob(blob, makeFilename('pixel-dither', ext));
      toast(`Saved ${saved}`);
    }, mime, mime === 'image/webp' ? 0.94 : undefined);
  }

  async function copyAscii() {
    const cols = Math.max(36, Math.min(150, state.asciiCols | 0));
    const text = state.algorithm === 'ascii' && lastAscii ? lastAscii : buildAsciiText(cols).text;
    try {
      await navigator.clipboard.writeText(text);
      toast(`Copied ASCII art (${cols} cols)`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('Copied ASCII art'); } catch { toast('Copy failed', true); }
      ta.remove();
    }
  }

  async function copyPng() {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      toast('Clipboard image copy not supported in this browser', true);
      return;
    }
    el.canvas.toBlob(async blob => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast('PNG copied to clipboard');
      } catch {
        toast('Clipboard write blocked', true);
      }
    }, 'image/png');
  }

  // Event bindings
  document.querySelectorAll('.pd-algo-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.algorithm = btn.dataset.algo;
      showOriginal = false;
      syncUI();
      scheduleRender();
    });
  });

  document.querySelectorAll('.pd-scene-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      sourceImage = null;
      state.scene = btn.dataset.scene;
      showOriginal = false;
      refreshSourceCanvas();
      syncUI();
      render();
    });
  });

  el.uploadBtn.addEventListener('click', () => el.fileInput.click());
  el.fileInput.addEventListener('change', () => {
    if (el.fileInput.files && el.fileInput.files[0]) loadImageFile(el.fileInput.files[0]);
    el.fileInput.value = '';
  });

  let dragDepth = 0;
  el.stage.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; el.stage.classList.add('drag'); el.dragOverlay.hidden = false; });
  el.stage.addEventListener('dragover', e => e.preventDefault());
  el.stage.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) { el.stage.classList.remove('drag'); el.dragOverlay.hidden = true; } });
  el.stage.addEventListener('drop', e => {
    e.preventDefault();
    dragDepth = 0;
    el.stage.classList.remove('drag');
    el.dragOverlay.hidden = true;
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadImageFile(f);
  });

  document.addEventListener('paste', e => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) { loadImageFile(f); break; }
      }
    }
  });

  el.compareBtn.addEventListener('click', () => { showOriginal = !showOriginal; syncUI(); render(); });
  el.copyPngBtn.addEventListener('click', copyPng);
  el.resetBtn.addEventListener('click', () => {
    Object.assign(state, DEFAULTS);
    sourceImage = null;
    showOriginal = false;
    refreshSourceCanvas();
    syncUI();
    render();
    toast('Reset to default settings');
  });

  el.pix.addEventListener('input', () => { state.pixelSize = Number(el.pix.value); el.pixVal.textContent = `${state.pixelSize} px`; scheduleRender(); });
  el.str.addEventListener('input', () => { state.strength = Number(el.str.value); el.strVal.textContent = `${state.strength}%`; scheduleRender(); });
  el.con.addEventListener('input', () => { state.contrast = Number(el.con.value); el.conVal.textContent = (state.contrast > 0 ? '+' : '') + state.contrast; scheduleRender(); });
  el.bri.addEventListener('input', () => { state.brightness = Number(el.bri.value); el.briVal.textContent = (state.brightness > 0 ? '+' : '') + state.brightness; scheduleRender(); });
  el.levels.addEventListener('input', () => { state.fullLevels = Number(el.levels.value); el.levelsVal.textContent = String(state.fullLevels); scheduleRender(); });
  el.angle.addEventListener('input', () => { state.halftoneAngle = Number(el.angle.value); el.angleVal.textContent = `${state.halftoneAngle}°`; scheduleRender(); });
  el.htColor.addEventListener('change', () => { state.halftoneColor = el.htColor.checked; scheduleRender(); });
  el.asciiCols.addEventListener('input', () => { state.asciiCols = Number(el.asciiCols.value); el.asciiColsVal.textContent = String(state.asciiCols); scheduleRender(); });
  el.asciiCharset.addEventListener('change', () => { state.asciiCharset = el.asciiCharset.value; scheduleRender(); });

  el.duotone.addEventListener('change', () => { state.duotone = el.duotone.checked; syncUI(); scheduleRender(); });
  el.duoDark.addEventListener('input', () => { state.duotoneDark = el.duoDark.value; el.duoDarkHex.textContent = state.duotoneDark; scheduleRender(); });
  el.duoLight.addEventListener('input', () => { state.duotoneLight = el.duoLight.value; el.duoLightHex.textContent = state.duotoneLight; scheduleRender(); });

  el.scanlines.addEventListener('change', () => { state.scanlines = el.scanlines.checked; scheduleRender(); });
  el.invert.addEventListener('change', () => { state.invert = el.invert.checked; scheduleRender(); });
  el.pixelGrid.addEventListener('change', () => { state.pixelGrid = el.pixelGrid.checked; scheduleRender(); });

  el.exportPngBtn.addEventListener('click', () => exportCanvas('image/png', 'png'));
  el.exportWebpBtn.addEventListener('click', () => exportCanvas('image/webp', 'webp'));
  el.copyAsciiBtn.addEventListener('click', copyAscii);
  el.quickCopyAsciiBtn.addEventListener('click', copyAscii);
  el.saveTxtBtn.addEventListener('click', () => {
    const text = state.algorithm === 'ascii' && lastAscii ? lastAscii : buildAsciiText(state.asciiCols).text;
    const saved = saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), makeFilename('pixel-dither', 'txt'));
    toast(`Saved ${saved}`);
  });

  // Boot UI + AI Co-Edit Bridge
  buildPaletteGrid();
  refreshSourceCanvas();

  if (window.HeliumAI) {
    window.HeliumAI.init('pixel-dither', {
      apply(s) {
        if (!s || typeof s !== 'object') return;
        const algoKey = s.algorithm || s.algo;
        if (algoKey && ALGO_META[algoKey]) state.algorithm = algoKey;
        if (s.palette && PALETTES.some(p => p.id === s.palette)) state.palette = s.palette;
        if (s.pixelSize != null) state.pixelSize = Math.max(1, Math.min(16, Math.round(Number(s.pixelSize))));
        if (s.strength != null) state.strength = Math.max(0, Math.min(150, Math.round(Number(s.strength))));
        if (s.contrast != null) state.contrast = Math.max(-100, Math.min(100, Math.round(Number(s.contrast))));
        if (s.brightness != null) state.brightness = Math.max(-100, Math.min(100, Math.round(Number(s.brightness))));
        if (typeof s.invert === 'boolean') state.invert = s.invert;
        if (typeof s.duotone === 'boolean') state.duotone = s.duotone;
        if (typeof s.duotoneDark === 'string') state.duotoneDark = s.duotoneDark;
        if (typeof s.duotoneLight === 'string') state.duotoneLight = s.duotoneLight;
        if (typeof s.scanlines === 'boolean') state.scanlines = s.scanlines;
        if (typeof s.pixelGrid === 'boolean') state.pixelGrid = s.pixelGrid;
        if (s.fullLevels != null) state.fullLevels = Math.max(2, Math.min(8, Math.round(Number(s.fullLevels))));
        if (s.halftoneAngle != null) state.halftoneAngle = Math.max(0, Math.min(90, Math.round(Number(s.halftoneAngle))));
        if (typeof s.halftoneColor === 'boolean') state.halftoneColor = s.halftoneColor;
        if (s.asciiCols != null) state.asciiCols = Math.max(36, Math.min(150, Math.round(Number(s.asciiCols))));
        if (s.asciiCharset && ASCII_RAMPS[s.asciiCharset]) state.asciiCharset = s.asciiCharset;
        if (s.scene && ['sphere', 'peaks', 'prism'].includes(s.scene)) {
          state.scene = s.scene;
          sourceImage = null;
          refreshSourceCanvas();
        }
        syncUI();
        render();
      },
      capture() {
        return {
          algorithm: state.algorithm,
          palette: state.palette,
          pixelSize: state.pixelSize,
          strength: state.strength,
          contrast: state.contrast,
          brightness: state.brightness,
          invert: state.invert,
          duotone: state.duotone,
          duotoneDark: state.duotoneDark,
          duotoneLight: state.duotoneLight,
          scanlines: state.scanlines,
          pixelGrid: state.pixelGrid,
          fullLevels: state.fullLevels,
          halftoneAngle: state.halftoneAngle,
          halftoneColor: state.halftoneColor,
          asciiCols: state.asciiCols,
          asciiCharset: state.asciiCharset,
          scene: state.scene
        };
      },
      describe(s) {
        const a = (ALGO_META[s.algorithm || s.algo] || ALGO_META[state.algorithm]).label;
        const p = s.duotone ? 'Custom Duotone' : ((PALETTES.find(x => x.id === (s.palette || state.palette)) || PALETTES[1]).name);
        return `${a} · ${p} · ${s.pixelSize || state.pixelSize}px${s.scanlines ? ' · CRT' : ''}`;
      }
    });
  }

  syncUI();
  render();
})();
