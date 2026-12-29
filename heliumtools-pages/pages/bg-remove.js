(() => {
  'use strict';

  HeliumShell.mountShell({
    activeId: 'bg-remove',
    title: 'BG & Chroma Remover',
    subtitle: 'Chroma key, flood cut & alpha export'
  });

  const state = {
    mode: 'chroma', // 'chroma' | 'flood' | 'brush'
    baseMode: 'chroma', // 'chroma' | 'flood' (used underneath brush edits)
    keyColor: '#12b84a',
    tolerance: 34,
    feather: 18,
    spill: 68,
    choke: 0,
    floodContiguous: true,
    invertMask: false,
    viewMode: 'composite', // 'composite' | 'matte' | 'original'
    bgType: 'transparent', // 'transparent' | 'solid' | 'gradient' | 'image'
    bgColor: '#0e122b',
    bgGradA: '#1e2a78',
    bgGradB: '#5668ff',
    bgGradAngle: 135,
    brushAction: 'erase', // 'erase' | 'restore'
    brushSize: 38,
    brushSoftness: 45,
    includeAudio: true
  };

  // DOM refs
  const stage = document.getElementById('brStage');
  const canvas = document.getElementById('brCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const brushRing = document.getElementById('brBrushRing');
  const statusPill = document.getElementById('brStatusPill');
  const dimPill = document.getElementById('brDimPill');
  const alphaPctEl = document.getElementById('brAlphaPct');

  const uploadBtn = document.getElementById('brUploadBtn');
  const fileInput = document.getElementById('brFileInput');
  const pickBtn = document.getElementById('brPickBtn');
  const viewSeg = document.getElementById('brViewSeg');
  const modeSeg = document.getElementById('brModeSeg');
  const panelChroma = document.getElementById('brPanelChroma');
  const panelFlood = document.getElementById('brPanelFlood');
  const panelBrush = document.getElementById('brPanelBrush');

  const keyColorEl = document.getElementById('brKeyColor');
  const keyHexEl = document.getElementById('brKeyHex');
  const autoKeyBtn = document.getElementById('brAutoKeyBtn');
  const keySwatches = document.getElementById('brKeySwatches');
  const tolEl = document.getElementById('brTol');
  const tolVal = document.getElementById('brTolVal');
  const featherEl = document.getElementById('brFeather');
  const featherVal = document.getElementById('brFeatherVal');
  const spillEl = document.getElementById('brSpill');
  const spillVal = document.getElementById('brSpillVal');
  const chokeEl = document.getElementById('brChoke');
  const chokeVal = document.getElementById('brChokeVal');

  const floodTolEl = document.getElementById('brFloodTol');
  const floodTolVal = document.getElementById('brFloodTolVal');
  const floodFeatherEl = document.getElementById('brFloodFeather');
  const floodFeatherVal = document.getElementById('brFloodFeatherVal');
  const floodContigEl = document.getElementById('brFloodContig');
  const clearSeedsBtn = document.getElementById('brClearSeedsBtn');
  const seedCountEl = document.getElementById('brSeedCount');
  const floodToKeyBtn = document.getElementById('brFloodToKeyBtn');

  const brushActionSeg = document.getElementById('brBrushActionSeg');
  const brushSizeEl = document.getElementById('brBrushSize');
  const brushSizeVal = document.getElementById('brBrushSizeVal');
  const brushSoftEl = document.getElementById('brBrushSoft');
  const brushSoftVal = document.getElementById('brBrushSoftVal');
  const undoBtn = document.getElementById('brUndoBtn');
  const redoBtn = document.getElementById('brRedoBtn');
  const clearBrushBtn = document.getElementById('brClearBrushBtn');

  const invertMaskEl = document.getElementById('brInvertMask');
  const applyFloodBaseEl = document.getElementById('brApplyFloodBase');

  const bgSeg = document.getElementById('brBgSeg');
  const bgSolid = document.getElementById('brBgSolid');
  const bgGrad = document.getElementById('brBgGrad');
  const bgImagePanel = document.getElementById('brBgImage');
  const bgColorEl = document.getElementById('brBgColor');
  const bgColorHexEl = document.getElementById('brBgColorHex');
  const bgSwatches = document.getElementById('brBgSwatches');
  const gradAEl = document.getElementById('brGradA');
  const gradBEl = document.getElementById('brGradB');
  const gradChips = document.getElementById('brGradChips');
  const gradAngleEl = document.getElementById('brGradAngle');
  const gradAngleVal = document.getElementById('brGradAngleVal');
  const uploadBgBtn = document.getElementById('brUploadBgBtn');
  const bgFileInput = document.getElementById('brBgFileInput');
  const bgImgName = document.getElementById('brBgImgName');

  const includeAudioEl = document.getElementById('brIncludeAudio');
  const exportPngBtn = document.getElementById('brExportPngBtn');
  const exportWebpBtn = document.getElementById('brExportWebpBtn');
  const exportVidBtn = document.getElementById('brExportVidBtn');
  const exportMaskBtn = document.getElementById('brExportMaskBtn');
  const copyAiBtn = document.getElementById('brCopyAiBtn');
  const progBox = document.getElementById('brProg');
  const progText = document.getElementById('brProgText');
  const progPct = document.getElementById('brProgPct');
  const progFill = document.getElementById('brProgFill');
  const cancelRecBtn = document.getElementById('brCancelRecBtn');

  const sampleGreenBtn = document.getElementById('brSampleGreen');
  const sampleBlueBtn = document.getElementById('brSampleBlue');
  const sampleWhiteBtn = document.getElementById('brSampleWhite');

  const transport = document.getElementById('brTransport');
  const playBtn = document.getElementById('brPlayBtn');
  const playIcon = document.getElementById('brPlayIcon');
  const seekEl = document.getElementById('brSeek');
  const timeEl = document.getElementById('brTime');
  const muteBtn = document.getElementById('brMuteBtn');
  const muteIcon = document.getElementById('brMuteIcon');
  const loopToggle = document.getElementById('brLoopToggle');

  // Media & Mask State
  let mediaKind = 'image';
  let mediaLabel = 'Green Studio';
  let sourceImage = null;
  let sourceVideo = null;
  let sourceUrl = '';
  let customBgImage = null;
  let customBgUrl = '';
  let srcW = 1280, srcH = 720;

  let bufCanvas = document.createElement('canvas');
  let bufCtx = bufCanvas.getContext('2d', { willReadFrequently: true });
  let bgCanvas = document.createElement('canvas');
  let bgCtx = bgCanvas.getContext('2d');
  let fgCanvas = document.createElement('canvas');
  let fgCtx = fgCanvas.getContext('2d');
  let cachedSrcData = null;

  // Manual brush delta mask: 128 = no override, <128 = erase alpha, >128 = restore alpha
  let brushMask = null;
  let undoStack = [];
  let redoStack = [];
  let floodSeeds = []; // normalized [{x, y}] in 0..1

  let pickingColor = false;
  let painting = false;
  let lastBrushPt = null;
  let renderRaf = 0;
  let videoLoopRaf = 0;
  let isRecording = false;
  let recAbort = false;

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function clampNum(v, lo, hi, fb) {
    const n = Number(v);
    return Number.isFinite(n) ? clamp(n, lo, hi) : fb;
  }

  function hexToRgb(hex) {
    const clean = String(hex || '').replace(/[^0-9a-f]/gi, '');
    const full = clean.length === 3 ? clean.split('').map(ch => ch + ch).join('') : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  }

  // Perceptual YCbCr conversion for robust chroma keying under uneven lighting
  function rgbToYCbCr(r, g, b) {
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    return [y, cb, cr];
  }

  // Built-in Studio Sample Scene Generator (green / blue / white)
  function generateSampleScene(kind) {
    const W = 1280, H = 720;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');

    if (kind === 'green') {
      const bg = g.createRadialGradient(W * 0.5, H * 0.46, 80, W * 0.5, H * 0.5, W * 0.72);
      bg.addColorStop(0, '#1ad459');
      bg.addColorStop(0.62, '#12b84a');
      bg.addColorStop(1, '#0c8b36');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
    } else if (kind === 'blue') {
      const bg = g.createRadialGradient(W * 0.5, H * 0.46, 80, W * 0.5, H * 0.5, W * 0.72);
      bg.addColorStop(0, '#2570f5');
      bg.addColorStop(0.65, '#1558d6');
      bg.addColorStop(1, '#0d3b96');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
    } else {
      g.fillStyle = '#f1f3f8';
      g.fillRect(0, 0, W, H);
    }

    const cx = W * 0.5;
    const glowCol = kind === 'green' ? 'rgba(42,235,105,0.40)' : (kind === 'blue' ? 'rgba(65,130,255,0.38)' : 'rgba(64,80,208,0.14)');

    // Studio product scene: Cinema Camera + Lens + Ceramic Ring + Floating Badge (zero humans/faces)
    const rim = g.createRadialGradient(cx, 370, 120, cx, 370, 290);
    rim.addColorStop(0, glowCol);
    rim.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rim;
    g.fillRect(cx - 310, 90, 620, 560);

    // Camera pedestal / tripod base
    g.fillStyle = '#0c1022';
    g.beginPath();
    g.roundRect(cx - 56, 515, 112, 92, 16);
    g.fill();
    g.fillStyle = '#1b2242';
    g.beginPath();
    g.roundRect(cx - 120, 588, 240, 32, 12);
    g.fill();

    // Top handle + viewfinder housing
    const topGrad = g.createLinearGradient(cx - 120, 180, cx + 120, 270);
    topGrad.addColorStop(0, '#2a335c');
    topGrad.addColorStop(1, '#12172f');
    g.fillStyle = topGrad;
    g.beginPath();
    g.roundRect(cx - 92, 198, 184, 72, 22);
    g.fill();
    // Red REC indicator dot on top grip
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(cx + 56, 228, 9, 0, Math.PI * 2);
    g.fill();

    // Main cinema camera body
    const bodyGrad = g.createLinearGradient(cx - 210, 250, cx + 210, 530);
    bodyGrad.addColorStop(0, '#2c3560');
    bodyGrad.addColorStop(0.5, '#171d3a');
    bodyGrad.addColorStop(1, '#0b0e20');
    g.fillStyle = bodyGrad;
    g.beginPath();
    g.roundRect(cx - 204, 254, 408, 274, 34);
    g.fill();

    // Crisp WHITE interior studio grip accent (proves Edge Flood keeps interior whites untouched!)
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.roundRect(cx - 172, 290, 52, 196, 16);
    g.fill();
    g.fillStyle = '#4050d0';
    g.beginPath();
    g.roundRect(cx - 160, 314, 28, 12, 6);
    g.fill();
    g.fillStyle = '#f59e0b';
    g.beginPath();
    g.roundRect(cx - 160, 338, 28, 12, 6);
    g.fill();

    // Multi-ring cinema lens assembly
    const lx = cx + 22, ly = 392;
    g.fillStyle = '#0a0d1c';
    g.beginPath();
    g.arc(lx, ly, 114, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6272ff';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(lx, ly, 102, 0, Math.PI * 2);
    g.stroke();

    // Inner glass element with warm amber & cobalt specular highlight
    const glass = g.createRadialGradient(lx - 28, ly - 30, 12, lx, ly, 86);
    glass.addColorStop(0, '#e0e7ff');
    glass.addColorStop(0.28, '#4f5dff');
    glass.addColorStop(0.68, '#171f54');
    glass.addColorStop(1, '#060814');
    g.fillStyle = glass;
    g.beginPath();
    g.arc(lx, ly, 84, 0, Math.PI * 2);
    g.fill();

    // Crisp lens reflection arcs
    g.fillStyle = 'rgba(255,255,255,0.88)';
    g.beginPath();
    g.ellipse(lx - 28, ly - 26, 20, 12, -0.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(245,158,11,0.85)';
    g.beginPath();
    g.arc(lx + 26, ly + 26, 10, 0, Math.PI * 2);
    g.fill();

    // Subtle colored rim light along body edges to visibly showcase Spill Suppression
    g.strokeStyle = kind === 'green' ? 'rgba(65,245,120,0.68)' : (kind === 'blue' ? 'rgba(80,155,255,0.68)' : 'rgba(255,255,255,0.65)');
    g.lineWidth = 7;
    g.beginPath();
    g.roundRect(cx - 201, 257, 402, 268, 32);
    g.stroke();

    // Studio badge floating beside product
    const bx = cx + 232, by = 228;
    g.fillStyle = '#0e122b';
    g.beginPath(); g.roundRect(bx, by, 148, 86, 18); g.fill();
    g.strokeStyle = '#5668ff';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = '800 22px "Bricolage Grotesque", sans-serif';
    g.fillText('LIVE 4K', bx + 28, by + 40);
    g.fillStyle = '#93c5fd';
    g.font = '600 12px "JetBrains Mono", monospace';
    g.fillText('CHROMA DEMO', bx + 28, by + 62);

    // Floating crisp amber ring (to test enclosed flood cutout seeds!)
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 22;
    g.beginPath();
    g.arc(cx - 295, 290, 56, 0, Math.PI * 2);
    g.stroke();

    return c;
  }

  function ensureBrushMask(W, H) {
    const need = W * H;
    if (!brushMask || brushMask.length !== need) {
      brushMask = new Uint8Array(need);
      brushMask.fill(128);
      undoStack = [];
      redoStack = [];
      syncUndoButtons();
    }
  }

  function pushUndoSnapshot() {
    if (!brushMask) return;
    undoStack.push(new Uint8Array(brushMask));
    if (undoStack.length > 20) undoStack.shift();
    redoStack = [];
    syncUndoButtons();
  }

  function syncUndoButtons() {
    undoBtn.disabled = undoStack.length === 0;
    redoBtn.disabled = redoStack.length === 0;
  }

  // Compute alpha mask + despill on an ImageData buffer
  function computeCutoutData(srcData, W, H, maskOverride, forExport = false) {
    const src = srcData.data;
    const out = new Uint8ClampedArray(src.length);
    const n = W * H;
    const alpha = new Float32Array(n);

    const [kr, kg, kb] = hexToRgb(state.keyColor);
    const [ky, kcb, kcr] = rgbToYCbCr(kr, kg, kb);
    const activeBase = state.mode === 'brush' ? state.baseMode : state.mode;
    const tolNorm = state.tolerance / 100;
    const featherNorm = state.feather / 100;
    const spillAmt = state.spill / 100;

    if (activeBase === 'flood') {
      // Edge Flood Cutout (BFS from borders + any user-clicked interior seeds)
      const visited = new Uint8Array(n);
      const isBg = new Uint8Array(n);
      const qx = new Int32Array(n);
      const qy = new Int32Array(n);
      let head = 0, tail = 0;

      const thr = 14 + tolNorm * 145;
      const thr2 = thr * thr;

      const pushSeed = (x, y) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        const p = y * W + x;
        if (visited[p]) return;
        visited[p] = 1;
        qx[tail] = x;
        qy[tail] = y;
        tail++;
      };

      const seedRefs = [];
      if (state.floodContiguous) {
        // Sample border pixels as reference color seeds
        const step = Math.max(1, Math.floor(Math.min(W, H) / 48));
        for (let x = 0; x < W; x += step) {
          seedRefs.push([x, 0], [x, H - 1]);
          pushSeed(x, 0);
          pushSeed(x, H - 1);
        }
        for (let y = 0; y < H; y += step) {
          seedRefs.push([0, y], [W - 1, y]);
          pushSeed(0, y);
          pushSeed(W - 1, y);
        }
        // User-added interior seeds (normalized)
        for (const sd of floodSeeds) {
          const sx = Math.round(clamp(sd.x, 0, 1) * (W - 1));
          const sy = Math.round(clamp(sd.y, 0, 1) * (H - 1));
          pushSeed(sx, sy);
        }

        // BFS: compare neighbor to current pixel AND softly to key color for clean edges
        while (head < tail) {
          const cx = qx[head];
          const cy = qy[head];
          head++;
          const p = cy * W + cx;
          isBg[p] = 1;
          const idx = p * 4;
          const cr = src[idx], cg = src[idx + 1], cb = src[idx + 2];

          const nbs = [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]];
          for (let i = 0; i < 4; i++) {
            const nx = nbs[i][0], ny = nbs[i][1];
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const np = ny * W + nx;
            if (visited[np]) continue;
            const ni = np * 4;
            const nr = src[ni], ng = src[ni + 1], nb = src[ni + 2];
            const dr = nr - cr, dg = ng - cg, db = nb - cb;
            const dLocal2 = dr * dr + dg * dg + db * db;
            const krD = nr - kr, kgD = ng - kg, kbD = nb - kb;
            const dKey2 = krD * krD + kgD * kgD + kbD * kbD;
            if (dKey2 <= thr2 || (dLocal2 <= thr2 * 0.22 && dKey2 <= thr2 * 1.9)) {
              visited[np] = 1;
              qx[tail] = nx;
              qy[tail] = ny;
              tail++;
            }
          }
        }
      } else {
        // Non-contiguous global color flood matching key color
        for (let p = 0; p < n; p++) {
          const idx = p * 4;
          const dr = src[idx] - kr, dg = src[idx + 1] - kg, db = src[idx + 2] - kb;
          if (dr * dr + dg * dg + db * db <= thr2) isBg[p] = 1;
        }
      }

      for (let p = 0; p < n; p++) {
        alpha[p] = isBg[p] ? 0 : 1;
      }

      // Soft box feather along alpha boundary
      const fRad = Math.round(featherNorm * 3);
      if (fRad > 0) {
        const tmp = new Float32Array(n);
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const p = y * W + x;
            let sum = 0, cnt = 0;
            for (let dy = -fRad; dy <= fRad; dy++) {
              const yy = y + dy;
              if (yy < 0 || yy >= H) continue;
              const row = yy * W;
              for (let dx = -fRad; dx <= fRad; dx++) {
                const xx = x + dx;
                if (xx < 0 || xx >= W) continue;
                sum += alpha[row + xx];
                cnt++;
              }
            }
            tmp[p] = sum / Math.max(1, cnt);
          }
        }
        alpha.set(tmp);
      }
    } else {
      // Smart Chroma Key using weighted YCbCr distance
      const kDist = tolNorm * 110 + 4;
      const fSpan = featherNorm * 65 + 1.5;
      const isDarkOrLightKey = (Math.abs(kcb - 128) + Math.abs(kcr - 128)) < 14;

      for (let p = 0; p < n; p++) {
        const idx = p * 4;
        const r = src[idx], g = src[idx + 1], b = src[idx + 2];
        const [y, cb, cr] = rgbToYCbCr(r, g, b);
        let dist;
        if (isDarkOrLightKey) {
          // Neutral white/black screen: weight luminance strongly
          const dr = r - kr, dg = g - kg, db = b - kb;
          dist = Math.sqrt(dr * dr + dg * dg + db * db) * 0.52;
        } else {
          // Colored screen (green/blue/custom): emphasize chroma Cb/Cr so shadows still key cleanly
          const dcb = cb - kcb;
          const dcr = cr - kcr;
          const dy = (y - ky) * 0.24;
          dist = Math.sqrt(dcb * dcb + dcr * dcr + dy * dy);
        }

        if (dist <= kDist) {
          alpha[p] = 0;
        } else if (dist >= kDist + fSpan) {
          alpha[p] = 1;
        } else {
          const t = (dist - kDist) / fSpan;
          alpha[p] = t * t * (3 - 2 * t); // smoothstep
        }
      }
    }

    // Optional edge choke (erode < 0 or dilate > 0)
    const choke = Math.round(state.choke);
    if (choke !== 0) {
      const passes = Math.abs(choke);
      const erode = choke < 0;
      let cur = alpha;
      let nxt = new Float32Array(n);
      for (let pass = 0; pass < passes; pass++) {
        for (let y = 0; y < H; y++) {
          const y0 = y > 0 ? y - 1 : 0;
          const y1 = y < H - 1 ? y + 1 : H - 1;
          for (let x = 0; x < W; x++) {
            const x0 = x > 0 ? x - 1 : 0;
            const x1 = x < W - 1 ? x + 1 : W - 1;
            let best = cur[y * W + x];
            for (let yy = y0; yy <= y1; yy++) {
              const row = yy * W;
              for (let xx = x0; xx <= x1; xx++) {
                const v = cur[row + xx];
                if (erode ? v < best : v > best) best = v;
              }
            }
            nxt[y * W + x] = best;
          }
        }
        const swap = cur; cur = nxt; nxt = swap;
      }
      if (cur !== alpha) alpha.set(cur);
    }

    // Apply invert toggle
    if (state.invertMask) {
      for (let p = 0; p < n; p++) alpha[p] = 1 - alpha[p];
    }

    // Layer Manual Brush Refine overrides (scaled cleanly if exporting at native resolution)
    const bm = maskOverride || brushMask;
    if (bm && bm.length === n) {
      for (let p = 0; p < n; p++) {
        const mv = bm[p];
        if (mv < 128) {
          const w = (128 - mv) / 128;
          alpha[p] *= (1 - w);
        } else if (mv > 128) {
          const w = (mv - 128) / 127;
          alpha[p] = alpha[p] + (1 - alpha[p]) * w;
        }
      }
    }

    // Spill Suppression heuristic (green, blue, or custom chroma fringe removal)
    const isGreenScreen = kg > kr + 25 && kg > kb + 20;
    const isBlueScreen = kb > kr + 25 && kb > kg + 20;
    let keyedCount = 0;

    for (let p = 0; p < n; p++) {
      const idx = p * 4;
      let r = src[idx], g = src[idx + 1], b = src[idx + 2];
      const a = alpha[p];
      if (a < 0.1) keyedCount++;

      if (spillAmt > 0 && a > 0 && a < 0.999) {
        if (isGreenScreen) {
          const maxRB = (r + b) * 0.5;
          if (g > maxRB) {
            const excess = g - maxRB;
            g -= excess * spillAmt;
            // slight warm compensation on semi-transparent edges
            r = Math.min(255, r + excess * spillAmt * 0.12);
          }
        } else if (isBlueScreen) {
          const maxRG = (r + g) * 0.5;
          if (b > maxRG) {
            const excess = b - maxRG;
            b -= excess * spillAmt;
          }
        }
      } else if (spillAmt > 0.25 && a >= 0.999) {
        // Light spill cleanup inside solid rim pixels
        if (isGreenScreen) {
          const limit = Math.max(r, b) * 0.98 + 4;
          if (g > limit) g -= (g - limit) * spillAmt * 0.55;
        } else if (isBlueScreen) {
          const limit = Math.max(r, g) * 0.98 + 4;
          if (b > limit) b -= (b - limit) * spillAmt * 0.55;
        }
      }

      if (state.viewMode === 'matte' && !forExport) {
        const m = Math.round(a * 255);
        out[idx] = m; out[idx + 1] = m; out[idx + 2] = m; out[idx + 3] = 255;
      } else {
        out[idx] = clamp(Math.round(r), 0, 255);
        out[idx + 1] = clamp(Math.round(g), 0, 255);
        out[idx + 2] = clamp(Math.round(b), 0, 255);
        out[idx + 3] = clamp(Math.round(a * src[idx + 3]), 0, 255);
      }
    }

    return {
      imageData: new ImageData(out, W, H),
      keyedPct: Math.round((keyedCount / Math.max(1, n)) * 100)
    };
  }

  function paintReplacementBg(targetCtx, W, H) {
    targetCtx.clearRect(0, 0, W, H);
    if (state.bgType === 'solid') {
      targetCtx.fillStyle = state.bgColor;
      targetCtx.fillRect(0, 0, W, H);
    } else if (state.bgType === 'gradient') {
      const ang = (state.bgGradAngle * Math.PI) / 180;
      const dx = Math.cos(ang) * W * 0.5;
      const dy = Math.sin(ang) * H * 0.5;
      const grad = targetCtx.createLinearGradient(W * 0.5 - dx, H * 0.5 - dy, W * 0.5 + dx, H * 0.5 + dy);
      grad.addColorStop(0, state.bgGradA);
      grad.addColorStop(1, state.bgGradB);
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, W, H);
    } else if (state.bgType === 'image' && customBgImage) {
      // Cover fit
      const iw = customBgImage.naturalWidth || customBgImage.width;
      const ih = customBgImage.naturalHeight || customBgImage.height;
      const scale = Math.max(W / iw, H / ih);
      const dw = iw * scale, dh = ih * scale;
      targetCtx.drawImage(customBgImage, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    }
  }

  function renderFrame() {
    renderRaf = 0;
    if (!document.body.contains(canvas)) { stopVideo(); return; }
    const W = canvas.width, H = canvas.height;

    if (mediaKind === 'video' && sourceVideo && sourceVideo.readyState >= 2) {
      bufCtx.drawImage(sourceVideo, 0, 0, W, H);
      cachedSrcData = bufCtx.getImageData(0, 0, W, H);
    }
    if (!cachedSrcData) return;

    if (state.viewMode === 'original' && !isRecording) {
      ctx.clearRect(0, 0, W, H);
      ctx.putImageData(cachedSrcData, 0, 0);
      return;
    }

    const res = computeCutoutData(cachedSrcData, W, H, null);
    alphaPctEl.textContent = `${res.keyedPct}% keyed`;

    if (state.viewMode === 'matte' && !isRecording) {
      ctx.putImageData(res.imageData, 0, 0);
      return;
    }

    // Draw background (transparent leaves checkerboard visible underneath)
    ctx.clearRect(0, 0, W, H);
    if (state.bgType !== 'transparent') {
      paintReplacementBg(ctx, W, H);
    }

    fgCanvas.width = W;
    fgCanvas.height = H;
    fgCtx.putImageData(res.imageData, 0, 0);
    ctx.drawImage(fgCanvas, 0, 0);
  }

  function scheduleRender() {
    if (!renderRaf) renderRaf = requestAnimationFrame(renderFrame);
  }

  function fitSize(w, h, maxEdge) {
    const scale = Math.min(1, maxEdge / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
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

  function prepareImage(img, label) {
    stopVideo();
    mediaKind = 'image';
    mediaLabel = label || 'Image';
    sourceImage = img;
    srcW = img.naturalWidth || img.width || 1280;
    srcH = img.naturalHeight || img.height || 720;
    const fit = fitSize(srcW, srcH, 1080);
    canvas.width = fit.w; canvas.height = fit.h;
    bufCanvas.width = fit.w; bufCanvas.height = fit.h;
    bufCtx.drawImage(img, 0, 0, fit.w, fit.h);
    cachedSrcData = bufCtx.getImageData(0, 0, fit.w, fit.h);
    brushMask = new Uint8Array(fit.w * fit.h);
    brushMask.fill(128);
    undoStack = []; redoStack = []; syncUndoButtons();
    floodSeeds = [];
    seedCountEl.textContent = '0';
    transport.hidden = true;
    exportVidBtn.disabled = true;
    dimPill.textContent = `${mediaLabel} ${srcW}x${srcH}`;
    scheduleRender();
  }

  function startVideoLoop() {
    if (videoLoopRaf) cancelAnimationFrame(videoLoopRaf);
    const tick = () => {
      if (!document.body.contains(canvas) || !sourceVideo || mediaKind !== 'video') {
        videoLoopRaf = 0; return;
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
      vid.loop = loopToggle.checked;
      vid.crossOrigin = 'anonymous';
      vid.preload = 'auto';
      vid.src = url;
      vid.addEventListener('loadedmetadata', () => {
        mediaKind = 'video';
        sourceVideo = vid;
        srcW = vid.videoWidth || 1280;
        srcH = vid.videoHeight || 720;
        const fit = fitSize(srcW, srcH, 720);
        canvas.width = fit.w; canvas.height = fit.h;
        bufCanvas.width = fit.w; bufCanvas.height = fit.h;
        brushMask = new Uint8Array(fit.w * fit.h);
        brushMask.fill(128);
        undoStack = []; redoStack = []; syncUndoButtons();
        floodSeeds = []; seedCountEl.textContent = '0';
        transport.hidden = false;
        exportVidBtn.disabled = false;
        dimPill.textContent = `${file.name.slice(0, 18)} ${srcW}x${srcH}`;
        timeEl.textContent = `0:00.0 / ${HeliumShell.fmtTime(vid.duration)}`;
        vid.currentTime = 0;
        vid.addEventListener('seeked', () => renderFrame(), { once: true });
        vid.play().then(() => { playIcon.textContent = 'pause'; }).catch(() => { playIcon.textContent = 'play_arrow'; });
        startVideoLoop();
        HeliumShell.toast('Video loaded locally');
      }, { once: true });
      vid.addEventListener('play', () => { playIcon.textContent = 'pause'; });
      vid.addEventListener('pause', () => { playIcon.textContent = 'play_arrow'; });
      vid.addEventListener('error', () => HeliumShell.toast('Could not decode video', true), { once: true });
    } else if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        prepareImage(img, file.name.slice(0, 18));
        URL.revokeObjectURL(url);
        HeliumShell.toast('Image loaded locally');
      };
      img.onerror = () => { URL.revokeObjectURL(url); HeliumShell.toast('Could not decode image', true); };
      img.src = url;
    } else {
      HeliumShell.toast('Please upload an image or video file', true);
    }
  }

  // Sample dominant corner color
  function sampleCornerKey() {
    if (!cachedSrcData) return;
    const W = canvas.width, H = canvas.height;
    const d = cachedSrcData.data;
    const pts = [[4, 4], [W - 5, 4], [4, H - 5], [W - 5, H - 5], [Math.floor(W / 2), 4]];
    let r = 0, g = 0, b = 0;
    for (const [x, y] of pts) {
      const idx = (y * W + x) * 4;
      r += d[idx]; g += d[idx + 1]; b += d[idx + 2];
    }
    state.keyColor = rgbToHex(r / pts.length, g / pts.length, b / pts.length);
    syncControls();
    scheduleRender();
    HeliumShell.toast(`Sampled border color ${state.keyColor}`);
  }

  // Scale manual brush mask cleanly when exporting native full resolution
  function getScaledBrushMask(targetW, targetH) {
    if (!brushMask) return null;
    const sw = canvas.width, sh = canvas.height;
    if (sw === targetW && sh === targetH) return brushMask;
    const tmp = new Uint8Array(targetW * targetH);
    for (let y = 0; y < targetH; y++) {
      const sy = Math.min(sh - 1, Math.floor((y / targetH) * sh));
      for (let x = 0; x < targetW; x++) {
        const sx = Math.min(sw - 1, Math.floor((x / targetW) * sw));
        tmp[y * targetW + x] = brushMask[sy * sw + sx];
      }
    }
    return tmp;
  }

  // Export PNG / WebP / Mask PNG
  function exportImage(fmt, maskOnly = false) {
    let targetW = srcW, targetH = srcH;
    const tmpC = document.createElement('canvas');
    tmpC.width = targetW; tmpC.height = targetH;
    const tctx = tmpC.getContext('2d');
    if (mediaKind === 'image' && sourceImage) {
      tctx.drawImage(sourceImage, 0, 0, targetW, targetH);
    } else if (mediaKind === 'video' && sourceVideo) {
      tctx.drawImage(sourceVideo, 0, 0, targetW, targetH);
    } else {
      return;
    }

    // For flood mode on very large images, cap processing safely if needed
    const sd = tctx.getImageData(0, 0, targetW, targetH);
    const scaledMask = getScaledBrushMask(targetW, targetH);
    const res = computeCutoutData(sd, targetW, targetH, scaledMask, true);

    const outC = document.createElement('canvas');
    outC.width = targetW; outC.height = targetH;
    const octx = outC.getContext('2d');

    if (maskOnly) {
      const md = new Uint8ClampedArray(res.imageData.data.length);
      const src = res.imageData.data;
      for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3];
        md[i] = a; md[i + 1] = a; md[i + 2] = a; md[i + 3] = 255;
      }
      octx.putImageData(new ImageData(md, targetW, targetH), 0, 0);
      outC.toBlob(b => {
        if (!b) return;
        HeliumShell.saveBlob(b, HeliumShell.makeFilename('bg-remove-mask', 'png'));
        HeliumShell.toast('Saved grayscale alpha matte PNG');
      }, 'image/png');
      return;
    }

    if (state.bgType !== 'transparent') {
      paintReplacementBg(octx, targetW, targetH);
    }
    const fgC = document.createElement('canvas');
    fgC.width = targetW; fgC.height = targetH;
    fgC.getContext('2d').putImageData(res.imageData, 0, 0);
    octx.drawImage(fgC, 0, 0);

    const mime = fmt === 'webp' ? 'image/webp' : 'image/png';
    outC.toBlob(blob => {
      if (!blob) { HeliumShell.toast('Export failed', true); return; }
      HeliumShell.saveBlob(blob, HeliumShell.makeFilename('bg-remove', fmt));
      HeliumShell.toast(`Saved ${fmt.toUpperCase()} cutout (${targetW}x${targetH})`);
    }, mime, fmt === 'webp' ? 0.94 : undefined);
  }

  // Export WebM Video
  async function exportVideoWebm() {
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
    await new Promise(r => sourceVideo.addEventListener('seeked', r, { once: true }));

    exportVidBtn.disabled = true;
    progBox.hidden = false;
    progText.textContent = 'Recording cutout WebM...';
    progPct.textContent = '0%';
    progFill.style.width = '0%';

    const stream = canvas.captureStream(24);
    if (state.includeAudio && typeof sourceVideo.captureStream === 'function') {
      try {
        sourceVideo.captureStream().getAudioTracks().forEach(t => stream.addTrack(t));
      } catch {}
    }

    const mimes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mime = mimes.find(m => MediaRecorder.isTypeSupported(m)) || '';
    let recorder;
    try {
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4200000 } : undefined);
    } catch (err) {
      isRecording = false;
      progBox.hidden = true;
      exportVidBtn.disabled = false;
      HeliumShell.toast('Recorder error: ' + err.message, true);
      return;
    }

    const chunks = [];
    recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    const done = new Promise(res => { recorder.onstop = res; });
    const onEnded = () => { if (recorder.state === 'recording') recorder.stop(); };
    sourceVideo.addEventListener('ended', onEnded, { once: true });

    const timer = setInterval(() => {
      if (recAbort && recorder.state === 'recording') { recorder.stop(); return; }
      if (sourceVideo && sourceVideo.duration > 0) {
        const pct = Math.min(100, Math.round((sourceVideo.currentTime / sourceVideo.duration) * 100));
        progPct.textContent = `${pct}%`;
        progFill.style.width = `${pct}%`;
      }
    }, 120);

    recorder.start(250);
    sourceVideo.muted = !state.includeAudio ? true : prevMuted;
    try { await sourceVideo.play(); } catch {}
    startVideoLoop();

    await done;
    clearInterval(timer);
    if (sourceVideo) {
      sourceVideo.pause();
      sourceVideo.removeEventListener('ended', onEnded);
      sourceVideo.loop = prevLoop;
      sourceVideo.muted = prevMuted;
    }
    stream.getTracks().forEach(t => { try { t.stop(); } catch {} });
    isRecording = false;
    progBox.hidden = true;
    exportVidBtn.disabled = mediaKind !== 'video';
    scheduleRender();

    if (recAbort) { HeliumShell.toast('Video export cancelled'); return; }
    const blob = new Blob(chunks, { type: mime || 'video/webm' });
    HeliumShell.saveBlob(blob, HeliumShell.makeFilename('bg-remove', 'webm'));
    HeliumShell.toast(`Saved cutout WebM (${HeliumShell.fmtBytes(blob.size)})`);
  }

  // Brush Painting Logic
  function paintAt(normX, normY) {
    if (!brushMask) return;
    const W = canvas.width, H = canvas.height;
    const cx = normX * W;
    const cy = normY * H;
    const rad = Math.max(2, state.brushSize * 0.5 * (W / Math.max(1, canvas.getBoundingClientRect().width)));
    const soft = state.brushSoftness / 100;
    const inner = rad * (1 - soft);
    const targetVal = state.brushAction === 'restore' ? 255 : 0;

    const x0 = Math.max(0, Math.floor(cx - rad));
    const x1 = Math.min(W - 1, Math.ceil(cx + rad));
    const y0 = Math.max(0, Math.floor(cy - rad));
    const y1 = Math.min(H - 1, Math.ceil(cy + rad));

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > rad) continue;
        let strength = 1;
        if (soft > 0 && dist > inner) {
          strength = 1 - (dist - inner) / Math.max(0.001, rad - inner);
          strength = strength * strength;
        }
        const p = y * W + x;
        const cur = brushMask[p];
        if (state.brushAction === 'erase') {
          brushMask[p] = Math.round(Math.min(cur, 128 * (1 - strength)));
        } else {
          brushMask[p] = Math.round(Math.max(cur, 128 + 127 * strength));
        }
      }
    }
    scheduleRender();
  }

  function paintLine(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.max(1, Math.ceil(dist / 0.006));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      paintAt(a.x + dx * t, a.y + dy * t);
    }
  }

  function updateStatusHint() {
    let msg = 'Smart Chroma Key: adjust Similarity, Feather & Spill';
    if (pickingColor) msg = 'Eyedropper active: click anywhere on canvas to pick key color';
    else if (state.mode === 'flood') msg = 'Edge Flood: click any enclosed gap to flood-cut inside';
    else if (state.mode === 'brush') msg = `Brush Refine (${state.brushAction}): drag on canvas to paint alpha`;
    statusPill.textContent = msg;
    const barTxt = document.getElementById('brStatusBarText');
    if (barTxt) barTxt.textContent = msg;
  }

  function syncControls() {
    modeSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.mode === state.mode));
    panelChroma.hidden = state.mode !== 'chroma';
    panelFlood.hidden = state.mode !== 'flood';
    panelBrush.hidden = state.mode !== 'brush';
    viewSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.view === state.viewMode));
    bgSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.bg === state.bgType));
    bgSolid.hidden = state.bgType !== 'solid';
    bgGrad.hidden = state.bgType !== 'gradient';
    bgImagePanel.hidden = state.bgType !== 'image';

    keyColorEl.value = state.keyColor;
    keyHexEl.value = state.keyColor;
    keySwatches.querySelectorAll('.br-swatch').forEach(sw => {
      sw.classList.toggle('active', sw.dataset.key.toLowerCase() === state.keyColor.toLowerCase());
    });
    tolEl.value = state.tolerance; tolVal.textContent = Math.round(state.tolerance);
    featherEl.value = state.feather; featherVal.textContent = Math.round(state.feather);
    spillEl.value = state.spill; spillVal.textContent = `${Math.round(state.spill)}%`;
    chokeEl.value = state.choke; chokeVal.textContent = state.choke > 0 ? `+${state.choke}` : `${state.choke}`;

    floodTolEl.value = state.tolerance; floodTolVal.textContent = Math.round(state.tolerance);
    floodFeatherEl.value = state.feather; floodFeatherVal.textContent = Math.round(state.feather);
    floodContigEl.checked = Boolean(state.floodContiguous);
    invertMaskEl.checked = Boolean(state.invertMask);
    applyFloodBaseEl.checked = state.baseMode === 'flood';

    brushActionSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.action === state.brushAction));
    brushSizeEl.value = state.brushSize; brushSizeVal.textContent = `${Math.round(state.brushSize)} px`;
    brushSoftEl.value = state.brushSoftness; brushSoftVal.textContent = `${Math.round(state.brushSoftness)}%`;

    bgColorEl.value = state.bgColor; bgColorHexEl.value = state.bgColor;
    gradAEl.value = state.bgGradA; gradBEl.value = state.bgGradB;
    gradAngleEl.value = state.bgGradAngle; gradAngleVal.textContent = `${Math.round(state.bgGradAngle)} deg`;
    includeAudioEl.checked = Boolean(state.includeAudio);

    pickBtn.classList.toggle('br-btn-active', pickingColor);
    stage.classList.toggle('pick-cursor', pickingColor || state.mode === 'flood');
    stage.classList.toggle('brush-cursor', !pickingColor && state.mode === 'brush');
    updateStatusHint();
  }

  // Canvas Pointer Events (Eyedropper, Flood Seeds, Manual Brush)
  function getNormPt(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1),
      y: clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1)
    };
  }

  canvas.addEventListener('pointerdown', e => {
    const pt = getNormPt(e);
    if (pickingColor && cachedSrcData) {
      const px = Math.min(canvas.width - 1, Math.floor(pt.x * canvas.width));
      const py = Math.min(canvas.height - 1, Math.floor(pt.y * canvas.height));
      const idx = (py * canvas.width + px) * 4;
      state.keyColor = rgbToHex(cachedSrcData.data[idx], cachedSrcData.data[idx + 1], cachedSrcData.data[idx + 2]);
      pickingColor = false;
      syncControls();
      scheduleRender();
      HeliumShell.toast(`Picked key color ${state.keyColor}`);
      return;
    }

    if (state.mode === 'flood') {
      floodSeeds.push(pt);
      seedCountEl.textContent = String(floodSeeds.length);
      scheduleRender();
      HeliumShell.toast('Added flood seed');
      return;
    }

    if (state.mode === 'brush') {
      pushUndoSnapshot();
      painting = true;
      lastBrushPt = pt;
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      paintAt(pt.x, pt.y);
    }
  });

  canvas.addEventListener('pointermove', e => {
    if (!pickingColor && state.mode === 'brush') {
      brushRing.style.display = 'block';
      brushRing.style.left = `${e.clientX}px`;
      brushRing.style.top = `${e.clientY}px`;
      brushRing.style.width = `${state.brushSize}px`;
      brushRing.style.height = `${state.brushSize}px`;
      brushRing.classList.toggle('erase', state.brushAction === 'erase');
      brushRing.classList.toggle('restore', state.brushAction === 'restore');
    } else {
      brushRing.style.display = 'none';
    }
    if (!painting) return;
    const pt = getNormPt(e);
    if (lastBrushPt) paintLine(lastBrushPt, pt);
    lastBrushPt = pt;
  });

  canvas.addEventListener('pointerleave', () => { brushRing.style.display = 'none'; });
  const endPaint = () => { painting = false; lastBrushPt = null; };
  canvas.addEventListener('pointerup', endPaint);
  canvas.addEventListener('pointercancel', endPaint);

  // Drag & Drop media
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

  // Control Wiring
  uploadBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files[0]) loadMediaFile(fileInput.files[0]);
    fileInput.value = '';
  });

  pickBtn.addEventListener('click', () => {
    pickingColor = !pickingColor;
    syncControls();
  });

  viewSeg.addEventListener('click', e => {
    const b = e.target.closest('button[data-view]');
    if (!b) return;
    state.viewMode = b.dataset.view;
    syncControls();
    scheduleRender();
  });

  modeSeg.addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]');
    if (!b) return;
    state.mode = b.dataset.mode;
    if (state.mode === 'chroma' || state.mode === 'flood') {
      state.baseMode = state.mode;
    }
    pickingColor = false;
    syncControls();
    scheduleRender();
  });

  // Sample Scenes
  sampleGreenBtn.addEventListener('click', () => {
    state.keyColor = '#12b84a';
    state.tolerance = 34; state.feather = 18; state.spill = 68; state.baseMode = 'chroma'; state.mode = 'chroma';
    prepareImage(generateSampleScene('green'), 'Green Studio');
    syncControls();
  });
  sampleBlueBtn.addEventListener('click', () => {
    state.keyColor = '#1558d6';
    state.tolerance = 34; state.feather = 18; state.spill = 68; state.baseMode = 'chroma'; state.mode = 'chroma';
    prepareImage(generateSampleScene('blue'), 'Blue Studio');
    syncControls();
  });
  sampleWhiteBtn.addEventListener('click', () => {
    state.keyColor = '#f1f3f8';
    state.tolerance = 24; state.feather = 14; state.spill = 0; state.baseMode = 'flood'; state.mode = 'flood'; state.floodContiguous = true;
    prepareImage(generateSampleScene('white'), 'White Studio');
    syncControls();
    HeliumShell.toast('White studio loaded in Edge Flood mode');
  });

  // Chroma Controls
  keyColorEl.addEventListener('input', () => { state.keyColor = keyColorEl.value; keyHexEl.value = state.keyColor; syncControls(); scheduleRender(); });
  keyHexEl.addEventListener('change', () => {
    if (/^#?[0-9a-f]{3,6}$/i.test(keyHexEl.value.trim())) {
      const h = keyHexEl.value.trim();
      state.keyColor = h.startsWith('#') ? h : '#' + h;
      syncControls(); scheduleRender();
    }
  });
  keySwatches.addEventListener('click', e => {
    const sw = e.target.closest('.br-swatch[data-key]');
    if (!sw) return;
    state.keyColor = sw.dataset.key;
    syncControls(); scheduleRender();
  });
  autoKeyBtn.addEventListener('click', sampleCornerKey);
  tolEl.addEventListener('input', () => { state.tolerance = Number(tolEl.value); tolVal.textContent = Math.round(state.tolerance); floodTolEl.value = state.tolerance; floodTolVal.textContent = Math.round(state.tolerance); scheduleRender(); });
  featherEl.addEventListener('input', () => { state.feather = Number(featherEl.value); featherVal.textContent = Math.round(state.feather); floodFeatherEl.value = state.feather; floodFeatherVal.textContent = Math.round(state.feather); scheduleRender(); });
  spillEl.addEventListener('input', () => { state.spill = Number(spillEl.value); spillVal.textContent = `${Math.round(state.spill)}%`; scheduleRender(); });
  chokeEl.addEventListener('input', () => { state.choke = Number(chokeEl.value); chokeVal.textContent = state.choke > 0 ? `+${state.choke}` : `${state.choke}`; scheduleRender(); });

  // Flood Controls
  floodTolEl.addEventListener('input', () => { state.tolerance = Number(floodTolEl.value); floodTolVal.textContent = Math.round(state.tolerance); tolEl.value = state.tolerance; tolVal.textContent = Math.round(state.tolerance); scheduleRender(); });
  floodFeatherEl.addEventListener('input', () => { state.feather = Number(floodFeatherEl.value); floodFeatherVal.textContent = Math.round(state.feather); featherEl.value = state.feather; featherVal.textContent = Math.round(state.feather); scheduleRender(); });
  floodContigEl.addEventListener('change', () => { state.floodContiguous = floodContigEl.checked; scheduleRender(); });
  clearSeedsBtn.addEventListener('click', () => { floodSeeds = []; seedCountEl.textContent = '0'; scheduleRender(); });
  floodToKeyBtn.addEventListener('click', sampleCornerKey);

  // Brush Controls
  brushActionSeg.addEventListener('click', e => {
    const b = e.target.closest('button[data-action]');
    if (!b) return;
    state.brushAction = b.dataset.action;
    syncControls();
  });
  brushSizeEl.addEventListener('input', () => { state.brushSize = Number(brushSizeEl.value); brushSizeVal.textContent = `${Math.round(state.brushSize)} px`; });
  brushSoftEl.addEventListener('input', () => { state.brushSoftness = Number(brushSoftEl.value); brushSoftVal.textContent = `${Math.round(state.brushSoftness)}%`; });
  undoBtn.addEventListener('click', () => {
    if (!undoStack.length) return;
    redoStack.push(new Uint8Array(brushMask));
    brushMask = undoStack.pop();
    syncUndoButtons();
    scheduleRender();
  });
  redoBtn.addEventListener('click', () => {
    if (!redoStack.length) return;
    undoStack.push(new Uint8Array(brushMask));
    brushMask = redoStack.pop();
    syncUndoButtons();
    scheduleRender();
  });
  clearBrushBtn.addEventListener('click', () => {
    if (!brushMask) return;
    pushUndoSnapshot();
    brushMask.fill(128);
    scheduleRender();
    HeliumShell.toast('Brush edits cleared');
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
      if (e.shiftKey) {
        if (!redoBtn.disabled) { e.preventDefault(); redoBtn.click(); }
      } else {
        if (!undoBtn.disabled) { e.preventDefault(); undoBtn.click(); }
      }
    } else if (e.code === 'Space' && mediaKind === 'video' && sourceVideo && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName || '')) {
      e.preventDefault(); playBtn.click();
    }
  });

  invertMaskEl.addEventListener('change', () => { state.invertMask = invertMaskEl.checked; scheduleRender(); });
  applyFloodBaseEl.addEventListener('change', () => {
    state.baseMode = applyFloodBaseEl.checked ? 'flood' : 'chroma';
    if (state.mode !== 'brush') state.mode = state.baseMode;
    syncControls();
    scheduleRender();
  });

  // Replacement BG Controls
  bgSeg.addEventListener('click', e => {
    const b = e.target.closest('button[data-bg]');
    if (!b) return;
    state.bgType = b.dataset.bg;
    syncControls();
    scheduleRender();
  });
  bgColorEl.addEventListener('input', () => { state.bgColor = bgColorEl.value; bgColorHexEl.value = state.bgColor; scheduleRender(); });
  bgColorHexEl.addEventListener('change', () => {
    if (/^#?[0-9a-f]{3,6}$/i.test(bgColorHexEl.value.trim())) {
      const h = bgColorHexEl.value.trim();
      state.bgColor = h.startsWith('#') ? h : '#' + h;
      bgColorEl.value = state.bgColor;
      scheduleRender();
    }
  });
  bgSwatches.addEventListener('click', e => {
    const sw = e.target.closest('.br-swatch[data-bgc]');
    if (!sw) return;
    state.bgColor = sw.dataset.bgc;
    bgColorEl.value = state.bgColor; bgColorHexEl.value = state.bgColor;
    scheduleRender();
  });
  gradAEl.addEventListener('input', () => { state.bgGradA = gradAEl.value; scheduleRender(); });
  gradBEl.addEventListener('input', () => { state.bgGradB = gradBEl.value; scheduleRender(); });
  gradChips.addEventListener('click', e => {
    const c = e.target.closest('.br-grad-chip');
    if (!c) return;
    state.bgGradA = c.dataset.a; state.bgGradB = c.dataset.b;
    gradAEl.value = state.bgGradA; gradBEl.value = state.bgGradB;
    scheduleRender();
  });
  gradAngleEl.addEventListener('input', () => {
    state.bgGradAngle = Number(gradAngleEl.value);
    gradAngleVal.textContent = `${Math.round(state.bgGradAngle)} deg`;
    scheduleRender();
  });
  uploadBgBtn.addEventListener('click', () => bgFileInput.click());
  bgFileInput.addEventListener('change', () => {
    const f = bgFileInput.files && bgFileInput.files[0];
    bgFileInput.value = '';
    if (!f) return;
    if (customBgUrl) URL.revokeObjectURL(customBgUrl);
    customBgUrl = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      customBgImage = img;
      bgImgName.textContent = `Loaded: ${f.name.slice(0, 28)}`;
      state.bgType = 'image';
      syncControls();
      scheduleRender();
      HeliumShell.toast('Backdrop image loaded');
    };
    img.src = customBgUrl;
  });

  // Video transport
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
  loopToggle.addEventListener('change', () => { if (sourceVideo) sourceVideo.loop = loopToggle.checked; });

  // Export Wiring
  includeAudioEl.addEventListener('change', () => { state.includeAudio = includeAudioEl.checked; });
  exportPngBtn.addEventListener('click', () => exportImage('png', false));
  exportWebpBtn.addEventListener('click', () => exportImage('webp', false));
  exportMaskBtn.addEventListener('click', () => exportImage('png', true));
  exportVidBtn.addEventListener('click', exportVideoWebm);
  cancelRecBtn.addEventListener('click', () => { recAbort = true; });
  copyAiBtn.addEventListener('click', async () => {
    const url = HeliumAI.makeLiveUrl('/bg-remove', captureState());
    try { await navigator.clipboard.writeText(url); } catch {}
    HeliumShell.toast('AI live link copied to clipboard');
  });

  // AI Co-Edit Bridge
  function captureState() {
    return {
      mode: state.mode,
      keyColor: state.keyColor,
      tolerance: Math.round(state.tolerance),
      feather: Math.round(state.feather),
      spill: Math.round(state.spill),
      choke: Math.round(state.choke),
      floodContiguous: Boolean(state.floodContiguous),
      invertMask: Boolean(state.invertMask),
      viewMode: state.viewMode,
      bgType: state.bgType,
      bgColor: state.bgColor,
      bgGradA: state.bgGradA,
      bgGradB: state.bgGradB,
      bgGradAngle: Math.round(state.bgGradAngle),
      brushAction: state.brushAction,
      brushSize: Math.round(state.brushSize),
      brushSoftness: Math.round(state.brushSoftness)
    };
  }

  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    if (s.mode === 'chroma' || s.mode === 'flood' || s.mode === 'brush') {
      state.mode = s.mode;
      if (s.mode === 'chroma' || s.mode === 'flood') state.baseMode = s.mode;
    }
    if (typeof s.keyColor === 'string' && /^#[0-9a-f]{3,6}$/i.test(s.keyColor)) state.keyColor = s.keyColor;
    if (s.tolerance !== undefined) state.tolerance = clampNum(s.tolerance, 1, 100, state.tolerance);
    if (s.feather !== undefined) state.feather = clampNum(s.feather, 0, 100, state.feather);
    if (s.spill !== undefined) state.spill = clampNum(s.spill, 0, 100, state.spill);
    if (s.choke !== undefined) state.choke = clampNum(s.choke, -4, 4, state.choke);
    if (typeof s.floodContiguous === 'boolean') state.floodContiguous = s.floodContiguous;
    if (typeof s.invertMask === 'boolean') state.invertMask = s.invertMask;
    if (s.viewMode === 'composite' || s.viewMode === 'matte' || s.viewMode === 'original') state.viewMode = s.viewMode;
    if (s.bgType === 'transparent' || s.bgType === 'solid' || s.bgType === 'gradient' || s.bgType === 'image') state.bgType = s.bgType;
    if (typeof s.bgColor === 'string' && /^#[0-9a-f]{3,6}$/i.test(s.bgColor)) state.bgColor = s.bgColor;
    if (typeof s.bgGradA === 'string' && /^#[0-9a-f]{3,6}$/i.test(s.bgGradA)) state.bgGradA = s.bgGradA;
    if (typeof s.bgGradB === 'string' && /^#[0-9a-f]{3,6}$/i.test(s.bgGradB)) state.bgGradB = s.bgGradB;
    if (s.bgGradAngle !== undefined) state.bgGradAngle = clampNum(s.bgGradAngle, 0, 360, state.bgGradAngle);
    if (s.brushAction === 'erase' || s.brushAction === 'restore') state.brushAction = s.brushAction;
    if (s.brushSize !== undefined) state.brushSize = clampNum(s.brushSize, 6, 160, state.brushSize);
    if (s.brushSoftness !== undefined) state.brushSoftness = clampNum(s.brushSoftness, 0, 100, state.brushSoftness);
    syncControls();
    scheduleRender();
  }

  function describeState(s) {
    const modeName = (s && s.mode === 'flood') ? 'Edge Flood' : ((s && s.mode === 'brush') ? 'Brush Refine' : 'Chroma Key');
    const kc = (s && s.keyColor) || state.keyColor;
    const bg = (s && s.bgType) || state.bgType;
    return `${modeName} ${kc} (tol ${(s && s.tolerance) ?? state.tolerance}, spill ${(s && s.spill) ?? state.spill}%) on ${bg}`;
  }

  // Boot
  prepareImage(generateSampleScene('green'), 'Green Studio');
  syncControls();
  HeliumAI.init('bg-remove', {
    apply: applyState,
    capture: captureState,
    describe: describeState
  });
})();
