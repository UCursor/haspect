(() => {
  'use strict';

  const { mountShell, toast, saveBlob, fmtTime, fmtBytes, wireDropzone } = window.HeliumShell;
  mountShell({
    activeId: 'upscale',
    title: 'AI Upscaler',
    subtitle: 'Swin2SR AI 2x/4x super-resolution & Lanczos-3 + CAS'
  });

  const AI_MODELS = {
    'lightweight-2x': {
      id: 'Xenova/swin2SR-lightweight-x2-64',
      scale: 2,
      dtype: 'fp32',
      label: 'Swin2SR Lightweight 2x',
      desc: '<strong>Swin2SR Lightweight 2x</strong> (~8 MB FP32, cached locally). Fast neural detail reconstruction that works smoothly on laptops &amp; phones.'
    },
    'classical-2x': {
      id: 'Xenova/swin2SR-classical-sr-x2-64',
      scale: 2,
      dtype: 'q8',
      label: 'Swin2SR Classical 2x',
      desc: '<strong>Swin2SR Classical 2x</strong> (~22 MB quantized, cached locally). Razor-sharp 2x edges for screenshots, text, UI, and clean artwork.'
    },
    'realworld-4x': {
      id: 'Xenova/swin2SR-realworld-sr-x4-64-bsrgan-psnr',
      scale: 4,
      dtype: 'q8',
      label: 'Swin2SR Real-World 4x',
      desc: '<strong>Swin2SR Real-World 4x</strong> (cached locally). Deep neural 4x reconstruction trained on noisy, blurry real-world photos and thumbnails.'
    },
    'compressed-4x': {
      id: 'Xenova/swin2SR-compressed-sr-x4-48',
      scale: 4,
      dtype: 'q8',
      label: 'Swin2SR JPEG Fix 4x',
      desc: '<strong>Swin2SR JPEG Fix 4x</strong> (cached locally). Removes heavy JPEG / social-media compression blocks while reconstructing crisp 4x detail.'
    }
  };

  // Dedicated module Web Worker for Swin2SR tiled inference so the UI stays 100% responsive
  const AI_WORKER_SRC = `
    import { pipeline, RawImage, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2';
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    // Keep ONNX WASM single-threaded or auto safely
    let cachedModelId = '';
    let cachedDtype = '';
    let upscaler = null;

    async function loadModel(modelId, dtype) {
      if (upscaler && cachedModelId === modelId && cachedDtype === dtype) return upscaler;
      self.postMessage({ type: 'status', text: 'Downloading AI model (cached after first run)...', pct: 0.04 });
      const progressCb = (info) => {
        if (info && info.status === 'progress' && typeof info.progress === 'number') {
          self.postMessage({
            type: 'status',
            text: 'Loading ' + (info.file || 'model') + '...',
            pct: Math.min(0.98, info.progress / 100)
          });
        }
      };
      const tryDtypes = dtype === 'fp32' ? ['fp32'] : [dtype, 'fp32'];
      let lastErr = null;
      for (const dt of tryDtypes) {
        try {
          upscaler = await pipeline('image-to-image', modelId, {
            device: 'wasm',
            dtype: dt,
            progress_callback: progressCb
          });
          cachedModelId = modelId;
          cachedDtype = dt;
          return upscaler;
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error('Failed to load AI model');
    }

    function cropRgba(src, srcW, srcH, sx, sy, sw, sh) {
      const out = new Uint8ClampedArray(sw * sh * 4);
      for (let y = 0; y < sh; y++) {
        const cy = Math.min(srcH - 1, Math.max(0, sy + y));
        for (let x = 0; x < sw; x++) {
          const cx = Math.min(srcW - 1, Math.max(0, sx + x));
          const si = (cy * srcW + cx) * 4;
          const di = (y * sw + x) * 4;
          out[di] = src[si];
          out[di + 1] = src[si + 1];
          out[di + 2] = src[si + 2];
          out[di + 3] = 255;
        }
      }
      return out;
    }

    function toRgba(rawImg) {
      const w = rawImg.width;
      const h = rawImg.height;
      const ch = rawImg.channels;
      const d = rawImg.data;
      if (ch === 4) return new Uint8ClampedArray(d);
      const out = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const si = i * ch;
        const di = i * 4;
        out[di] = d[si];
        out[di + 1] = ch >= 2 ? d[si + 1] : d[si];
        out[di + 2] = ch >= 3 ? d[si + 2] : d[si];
        out[di + 3] = 255;
      }
      return out;
    }

    self.onmessage = async (e) => {
      const { modelId, dtype, scale, tileSize, srcW, srcH, rgba } = e.data;
      try {
        const pipe = await loadModel(modelId, dtype);
        const src = new Uint8ClampedArray(rgba);

        const outW = srcW * scale;
        const outH = srcH * scale;
        const acc = new Float32Array(outW * outH * 3);
        const wts = new Float32Array(outW * outH);

        const overlap = Math.min(16, Math.floor(tileSize * 0.12));
        const step = Math.max(32, tileSize - overlap * 2);

        const xs = [];
        for (let x = 0; x < srcW; x += step) {
          xs.push(Math.min(x, Math.max(0, srcW - tileSize)));
          if (x + tileSize >= srcW) break;
        }
        const ys = [];
        for (let y = 0; y < srcH; y += step) {
          ys.push(Math.min(y, Math.max(0, srcH - tileSize)));
          if (y + tileSize >= srcH) break;
        }

        const total = xs.length * ys.length;
        let done = 0;

        for (let yi = 0; yi < ys.length; yi++) {
          for (let xi = 0; xi < xs.length; xi++) {
            const tx = xs[xi];
            const ty = ys[yi];
            const tw = Math.min(tileSize, srcW - tx);
            const th = Math.min(tileSize, srcH - ty);

            self.postMessage({
              type: 'status',
              text: 'AI upscaling tile ' + (done + 1) + ' / ' + total + '...',
              pct: 0.05 + (done / total) * 0.9
            });

            const tileRgba = cropRgba(src, srcW, srcH, tx, ty, tw, th);
            const rawIn = new RawImage(tileRgba, tw, th, 4);
            const result = await pipe(rawIn);
            const outImg = Array.isArray(result) ? result[0] : result;
            const outRgba = toRgba(outImg);
            const rw = outImg.width;
            const rh = outImg.height;
            const sxRatio = rw / tw;
            const syRatio = rh / th;
            const fade = Math.max(2, Math.round(overlap * scale));

            const isLeft = tx === 0;
            const isTop = ty === 0;
            const isRight = tx + tw >= srcW;
            const isBottom = ty + th >= srcH;

            for (let oy = 0; oy < th * scale; oy++) {
              const gy = ty * scale + oy;
              if (gy >= outH) break;
              const ry = Math.min(rh - 1, Math.round(oy * (syRatio / scale)));
              let wy = 1;
              if (!isTop && oy < fade) wy = Math.min(wy, (oy + 1) / (fade + 1));
              if (!isBottom && oy >= th * scale - fade) wy = Math.min(wy, (th * scale - oy) / (fade + 1));

              for (let ox = 0; ox < tw * scale; ox++) {
                const gx = tx * scale + ox;
                if (gx >= outW) break;
                const rx = Math.min(rw - 1, Math.round(ox * (sxRatio / scale)));
                let wx = 1;
                if (!isLeft && ox < fade) wx = Math.min(wx, (ox + 1) / (fade + 1));
                if (!isRight && ox >= tw * scale - fade) wx = Math.min(wx, (tw * scale - ox) / (fade + 1));

                const w = Math.max(0.01, wx * wy);
                const si = (ry * rw + rx) * 4;
                const di = gy * outW + gx;
                acc[di * 3] += outRgba[si] * w;
                acc[di * 3 + 1] += outRgba[si + 1] * w;
                acc[di * 3 + 2] += outRgba[si + 2] * w;
                wts[di] += w;
              }
            }
            done++;
          }
        }

        const finalRgba = new Uint8ClampedArray(outW * outH * 4);
        for (let i = 0; i < outW * outH; i++) {
          const w = wts[i] || 1;
          finalRgba[i * 4] = Math.round(acc[i * 3] / w);
          finalRgba[i * 4 + 1] = Math.round(acc[i * 3 + 1] / w);
          finalRgba[i * 4 + 2] = Math.round(acc[i * 3 + 2] / w);
          finalRgba[i * 4 + 3] = 255;
        }
        self.postMessage({ type: 'done', width: outW, height: outH, rgba: finalRgba.buffer }, [finalRgba.buffer]);
      } catch (err) {
        self.postMessage({ type: 'error', message: err && err.message ? err.message : String(err) });
      }
    };
  `;

  const $ = id => document.getElementById(id);
  const els = {
    dropCard: $('upDropCard'),
    drop: $('upDrop'),
    pickBtn: $('upPickBtn'),
    fileInput: $('upFileInput'),
    workspace: $('upWorkspace'),
    filePill: $('upFilePill'),
    sizePill: $('upSizePill'),
    typePill: $('upTypePill'),
    replaceBtn: $('upReplaceBtn'),
    resetBtn: $('upResetBtn'),
    stage: $('upStage'),
    canvas: $('upCanvas'),
    loupeCanvas: $('upLoupeCanvas'),
    loupeToggle: $('upLoupeToggle'),
    compareToggle: $('upCompareToggle'),
    modeTag: $('upModeTag'),
    rightTag: $('upRightTag'),
    vidCtrl: $('upVidCtrl'),
    vidPlayBtn: $('upVidPlayBtn'),
    vidPlayIcon: $('upVidPlayIcon'),
    vidScrub: $('upVidScrub'),
    vidTime: $('upVidTime'),
    splitRange: $('upSplitRange'),
    splitVal: $('upSplitVal'),
    progCard: $('upProgCard'),
    progText: $('upProgText'),
    progPct: $('upProgPct'),
    progFill: $('upProgFill'),
    cancelBtn: $('upCancelBtn'),
    scaleBadge: $('upScaleBadge'),
    inRes: $('upInRes'),
    outRes: $('upOutRes'),
    engineWrap: $('upEngineWrap'),
    aiPanel: $('upAiPanel'),
    aiModel: $('upAiModel'),
    modelDesc: $('upModelDesc'),
    runAiBtn: $('upRunAiBtn'),
    aiWarn: $('upAiWarn'),
    aiWarnText: $('upAiWarnText'),
    scaleWrap: $('upScaleWrap'),
    sharp: $('upSharp'),
    sharpVal: $('upSharpVal'),
    contrast: $('upContrast'),
    contrastVal: $('upContrastVal'),
    denoise: $('upDenoise'),
    denoiseVal: $('upDenoiseVal'),
    grain: $('upGrain'),
    grainVal: $('upGrainVal'),
    tileField: $('upTileField'),
    tileSize: $('upTileSize'),
    vib: $('upVib'),
    vibVal: $('upVibVal'),
    blendOrig: $('upBlendOrig'),
    blendVal: $('upBlendVal'),
    format: $('upFormat'),
    qualField: $('upQualField'),
    qual: $('upQual'),
    qualVal: $('upQualVal'),
    exportBtn: $('upExportBtn'),
    exportLabel: $('upExportLabel'),
    capNote: $('upCapNote'),
    capText: $('upCapText'),
    videoHint: $('upVideoHint')
  };

  let state = {
    file: null,
    isVideo: false,
    objectUrl: '',
    img: null,
    video: null,
    srcW: 0,
    srcH: 0,
    engine: 'ai',
    aiModelKey: 'lightweight-2x',
    scaleMode: '2x',
    sharp: 55,
    contrast: 6,
    denoise: 12,
    grain: 15,
    loupe: false,
    compare: true,
    vib: 4,
    blend: 100,
    zoom: 'fit',
    split: 0.5,
    busy: false,
    hasAiResult: false,
    aiResultKey: ''
  };

  let aiWorker = null;
  let aiBaseCanvas = null;      // Pure raw Swin2SR neural output canvas
  let previewOrigCanvas = document.createElement('canvas');
  let previewEnhCanvas = document.createElement('canvas');
  let previewW = 0;
  let previewH = 0;
  let renderTimer = 0;
  let vidRaf = 0;

  if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
    els.tileSize.value = '128';
  }

  function computeTargetSize(srcW, srcH, mode, isVideo) {
    let tw = srcW;
    let th = srcH;
    if (!isVideo && state.engine === 'ai') {
      const m = AI_MODELS[state.aiModelKey];
      // For very large photos, gently cap AI input edge so browser stays fast & stable
      const maxAiIn = m.scale === 4 ? 768 : 1280;
      const inScale = Math.min(1, maxAiIn / Math.max(srcW, srcH));
      tw = Math.round(srcW * inScale) * m.scale;
      th = Math.round(srcH * inScale) * m.scale;
      return { w: tw, h: th, capped: inScale < 1, inW: Math.round(srcW * inScale), inH: Math.round(srcH * inScale) };
    }
    if (mode === '2x') { tw = srcW * 2; th = srcH * 2; }
    else if (mode === '4x') { tw = srcW * 4; th = srcH * 4; }
    else if (mode === '1080p') {
      const ratio = 1920 / Math.max(srcW, srcH);
      tw = Math.round(srcW * ratio);
      th = Math.round(srcH * ratio);
    } else if (mode === '4k') {
      const ratio = 3840 / Math.max(srcW, srcH);
      tw = Math.round(srcW * ratio);
      th = Math.round(srcH * ratio);
    }

    const maxEdge = isVideo ? 3840 : 6144;
    let capped = false;
    if (Math.max(tw, th) > maxEdge) {
      const s = maxEdge / Math.max(tw, th);
      tw = Math.round(tw * s);
      th = Math.round(th * s);
      capped = true;
    }
    if (isVideo) {
      tw = Math.max(2, tw - (tw % 2));
      th = Math.max(2, th - (th % 2));
    }
    return { w: Math.max(1, tw), h: Math.max(1, th), capped, inW: srcW, inH: srcH };
  }

  function updateMetrics() {
    if (!state.srcW || !state.srcH) return;
    const t = computeTargetSize(state.srcW, state.srcH, state.scaleMode, state.isVideo);
    els.inRes.textContent = `${state.srcW} x ${state.srcH}`;
    els.outRes.textContent = `${t.w} x ${t.h}`;
    els.scaleBadge.textContent = `${(t.w / state.srcW).toFixed(2)}x`;
    els.capNote.hidden = !t.capped;
    if (t.capped) {
      els.capText.textContent = (!state.isVideo && state.engine === 'ai')
        ? `AI input auto-scaled to ${t.inW}x${t.inH} before ${AI_MODELS[state.aiModelKey].scale}x reconstruction so your browser stays fast.`
        : `Capped to max ${state.isVideo ? '3840px' : '6144px'} edge for safe local processing.`;
    }
    const showAiWarn = !state.isVideo && state.engine === 'ai' && (state.srcW * state.srcH > 640 * 640);
    els.aiWarn.hidden = !showAiWarn;
    if (showAiWarn) {
      els.aiWarnText.textContent = `Running tiled Swin2SR on ${t.inW}x${t.inH}. On CPU/laptop this may take 15-60s (progress shown live, cancelable anytime).`;
    }
    els.sharpVal.textContent = `${state.sharp}%`;
    els.contrastVal.textContent = `${state.contrast >= 0 ? '+' : ''}${state.contrast}%`;
    els.denoiseVal.textContent = `${state.denoise}%`;
    if (els.grainVal) els.grainVal.textContent = `${state.grain}%`;
    els.vibVal.textContent = `${state.vib >= 0 ? '+' : ''}${state.vib}%`;
    els.blendVal.textContent = `${state.blend}%`;
    els.qualVal.textContent = `${els.qual.value}%`;

    const leftTag = els.stage.querySelector('.up-tag.left');
    if (leftTag) leftTag.hidden = !state.compare;
    const isAiActive = !state.isVideo && state.engine === 'ai' && state.hasAiResult;
    els.modeTag.hidden = !isAiActive;
    if (isAiActive) {
      els.modeTag.textContent = `${AI_MODELS[state.aiModelKey].label} READY`;
      els.rightTag.textContent = AI_MODELS[state.aiModelKey].label;
    } else if (!state.isVideo && state.engine === 'ai') {
      els.rightTag.textContent = 'Preview (Lanczos-3)';
    } else {
      els.rightTag.textContent = state.isVideo ? 'Lanczos + Unsharp' : 'Lanczos-3 + CAS';
    }
  }

  function syncEngineUi() {
    const isAi = !state.isVideo && state.engine === 'ai';
    els.engineWrap.hidden = state.isVideo;
    els.aiPanel.hidden = !isAi;
    els.tileField.hidden = !isAi;
    els.scaleWrap.hidden = isAi;
    els.modelDesc.innerHTML = AI_MODELS[state.aiModelKey].desc;
    document.querySelectorAll('.up-eng-btn').forEach(b => b.classList.toggle('active', b.dataset.eng === state.engine));
    updateMetrics();
  }

  function syncExportFormats() {
    els.format.innerHTML = '';
    const opts = state.isVideo
      ? [{ value: 'mp4', label: 'MP4 (H.264 + Lanczos)' }, { value: 'webm', label: 'WebM (VP8 + Vorbis + Lanczos)' }]
      : [{ value: 'png', label: 'PNG (Lossless)' }, { value: 'webp', label: 'WebP (Crisp & compact)' }, { value: 'jpeg', label: 'JPEG (High compatibility)' }];
    for (const o of opts) {
      const el = document.createElement('option');
      el.value = o.value;
      el.textContent = o.label;
      els.format.appendChild(el);
    }
    syncFormatUi();
  }

  function syncFormatUi() {
    const fmt = els.format.value;
    els.qualField.hidden = state.isVideo || fmt === 'png';
    els.exportLabel.textContent = `Export Upscaled ${fmt.toUpperCase()}`;
  }

  // ---- True Separable Lanczos-3 Resampler (vastly sharper than bilinear drawImage) ----
  function sinc(x) {
    if (x === 0) return 1;
    const px = Math.PI * x;
    return Math.sin(px) / px;
  }
  function lanczos3(x) {
    const ax = Math.abs(x);
    if (ax >= 3) return 0;
    return sinc(x) * sinc(x / 3);
  }

  function buildLanczosWeights(srcLen, dstLen) {
    const scale = srcLen / dstLen;
    const support = scale > 1 ? 3 * scale : 3;
    const normScale = scale > 1 ? 1 / scale : 1;
    const table = new Array(dstLen);
    for (let i = 0; i < dstLen; i++) {
      const center = (i + 0.5) * scale - 0.5;
      const left = Math.max(0, Math.floor(center - support));
      const right = Math.min(srcLen - 1, Math.ceil(center + support));
      const count = right - left + 1;
      const idx = new Int32Array(count);
      const wt = new Float32Array(count);
      let sum = 0;
      for (let j = 0; j < count; j++) {
        const s = left + j;
        const w = lanczos3((s - center) * normScale);
        idx[j] = s;
        wt[j] = w;
        sum += w;
      }
      if (sum !== 0) {
        for (let j = 0; j < count; j++) wt[j] /= sum;
      }
      table[i] = { idx, wt };
    }
    return table;
  }

  function lanczosResizeCanvas(source, srcW, srcH, dstW, dstH) {
    const sc = document.createElement('canvas');
    sc.width = srcW;
    sc.height = srcH;
    const sctx = sc.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(source, 0, 0, srcW, srcH);
    const src = sctx.getImageData(0, 0, srcW, srcH).data;

    // Fast path: compiled Local WebAssembly Lanczos-3 kernel!
    if (window.HeliumWasm && window.HeliumWasm.isReady()) {
      const wasmOut = window.HeliumWasm.resizeLanczos3(src, srcW, srcH, dstW, dstH);
      if (wasmOut) {
        const outCanvas = document.createElement('canvas');
        outCanvas.width = dstW;
        outCanvas.height = dstH;
        const octx = outCanvas.getContext('2d');
        octx.putImageData(new ImageData(wasmOut, dstW, dstH), 0, 0);
        return outCanvas;
      }
    }

    // Horizontal pass (JS fallback)
    const tmp = new Float32Array(dstW * srcH * 4);
    const wx = buildLanczosWeights(srcW, dstW);
    for (let y = 0; y < srcH; y++) {
      const rowOff = y * srcW;
      const outOff = y * dstW;
      for (let x = 0; x < dstW; x++) {
        const { idx, wt } = wx[x];
        let r = 0, g = 0, b = 0, a = 0;
        for (let k = 0; k < idx.length; k++) {
          const si = (rowOff + idx[k]) * 4;
          const w = wt[k];
          r += src[si] * w;
          g += src[si + 1] * w;
          b += src[si + 2] * w;
          a += src[si + 3] * w;
        }
        const di = (outOff + x) * 4;
        tmp[di] = r;
        tmp[di + 1] = g;
        tmp[di + 2] = b;
        tmp[di + 3] = a;
      }
    }

    // Vertical pass
    const outCanvas = document.createElement('canvas');
    outCanvas.width = dstW;
    outCanvas.height = dstH;
    const octx = outCanvas.getContext('2d');
    const outImg = octx.createImageData(dstW, dstH);
    const dst = outImg.data;
    const wy = buildLanczosWeights(srcH, dstH);
    for (let y = 0; y < dstH; y++) {
      const { idx, wt } = wy[y];
      const outOff = y * dstW;
      for (let x = 0; x < dstW; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let k = 0; k < idx.length; k++) {
          const si = (idx[k] * dstW + x) * 4;
          const w = wt[k];
          r += tmp[si] * w;
          g += tmp[si + 1] * w;
          b += tmp[si + 2] * w;
          a += tmp[si + 3] * w;
        }
        const di = (outOff + x) * 4;
        dst[di] = r < 0 ? 0 : r > 255 ? 255 : r;
        dst[di + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
        dst[di + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
        dst[di + 3] = a < 0 ? 0 : a > 255 ? 255 : a;
      }
    }
    octx.putImageData(outImg, 0, 0);
    return outCanvas;
  }

  // ---- Edge-Preserving Denoise + AMD FidelityFX-style Contrast Adaptive Sharpening (CAS) ----
  function applyEnhancePipeline(canvas, sharpPct, contrastPct, denoisePct, vibPct, origCanvas, blendPct) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, w, h);
    const src = new Uint8ClampedArray(imgData.data);
    const out = imgData.data;

    // Optional blend with original (for tuning AI naturalness)
    let origData = null;
    if (origCanvas && blendPct < 100) {
      const oc = document.createElement('canvas');
      oc.width = w;
      oc.height = h;
      const octx = oc.getContext('2d');
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(origCanvas, 0, 0, w, h);
      origData = octx.getImageData(0, 0, w, h).data;
    }

    // Fast path: fused Local WebAssembly bilateral denoise + CAS + contrast + vibrance + blend!
    if (window.HeliumWasm && window.HeliumWasm.isReady()) {
      const ok = window.HeliumWasm.enhanceCAS(
        out, w, h, sharpPct, contrastPct, denoisePct, vibPct, origData, blendPct
      );
      if (ok) {
        ctx.putImageData(imgData, 0, 0);
        return;
      }
    }

    // 1. Bilateral-like denoise smoothing
    let base = src;
    if (denoisePct > 0) {
      const smoothed = new Uint8ClampedArray(src.length);
      const mix = (denoisePct / 100) * 0.65;
      const thresh = 14 + denoisePct * 0.42;
      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - 1);
        const y1 = Math.min(h - 1, y + 1);
        for (let x = 0; x < w; x++) {
          const x0 = Math.max(0, x - 1);
          const x1 = Math.min(w - 1, x + 1);
          const ci = (y * w + x) * 4;
          const cr = src[ci], cg = src[ci + 1], cb = src[ci + 2];
          let sr = 0, sg = 0, sb = 0, sw = 0;
          for (let ny = y0; ny <= y1; ny++) {
            for (let nx = x0; nx <= x1; nx++) {
              const ni = (ny * w + nx) * 4;
              const diff = (Math.abs(src[ni] - cr) + Math.abs(src[ni + 1] - cg) + Math.abs(src[ni + 2] - cb)) * 0.3333;
              if (diff < thresh) {
                const wt = 1 - diff / thresh;
                sr += src[ni] * wt;
                sg += src[ni + 1] * wt;
                sb += src[ni + 2] * wt;
                sw += wt;
              }
            }
          }
          if (sw > 0) {
            smoothed[ci] = cr * (1 - mix) + (sr / sw) * mix;
            smoothed[ci + 1] = cg * (1 - mix) + (sg / sw) * mix;
            smoothed[ci + 2] = cb * (1 - mix) + (sb / sw) * mix;
          } else {
            smoothed[ci] = cr;
            smoothed[ci + 1] = cg;
            smoothed[ci + 2] = cb;
          }
          smoothed[ci + 3] = src[ci + 3];
        }
      }
      base = smoothed;
    }

    // 2. Contrast Adaptive Sharpening (CAS) with anti-ringing clamp + Contrast + Vibrance
    const peak = -1 / (8 - (sharpPct / 100) * 3.0); // higher sharpPct -> stronger adaptive gain
    const doCas = sharpPct > 0;
    const cFactor = 1 + contrastPct / 100;
    const vibAmt = vibPct / 100;
    const aiBlend = blendPct / 100;

    for (let y = 0; y < h; y++) {
      const ym = Math.max(0, y - 1) * w;
      const yc = y * w;
      const yp = Math.min(h - 1, y + 1) * w;
      for (let x = 0; x < w; x++) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(w - 1, x + 1);
        const i = (yc + x) * 4;
        let r = base[i];
        let g = base[i + 1];
        let b = base[i + 2];

        if (doCas) {
          const iU = (ym + x) * 4;
          const iD = (yp + x) * 4;
          const iL = (yc + xm) * 4;
          const iR = (yc + xp) * 4;
          for (let ch = 0; ch < 3; ch++) {
            const c = base[i + ch] / 255;
            const u = base[iU + ch] / 255;
            const d = base[iD + ch] / 255;
            const l = base[iL + ch] / 255;
            const rr = base[iR + ch] / 255;
            const mn = Math.min(c, u, d, l, rr);
            const mx = Math.max(c, u, d, l, rr);
            // Adaptive amplitude prevents clipping halos on high-contrast edges
            const amp = Math.sqrt(Math.max(0, Math.min(mn, 1 - mx) / Math.max(0.0001, mx)));
            const wt = amp * peak;
            const val = (c + wt * (u + d + l + rr)) / (1 + 4 * wt);
            // Anti-ringing clamp to local neighborhood min..max
            const clamped = Math.max(mn, Math.min(mx, val)) * 255;
            if (ch === 0) r = clamped;
            else if (ch === 1) g = clamped;
            else b = clamped;
          }
        }

        if (contrastPct !== 0) {
          r = (r - 128) * cFactor + 128;
          g = (g - 128) * cFactor + 128;
          b = (b - 128) * cFactor + 128;
        }

        if (vibPct !== 0) {
          const mx = Math.max(r, g, b);
          const mn = Math.min(r, g, b);
          const avg = (r + g + b) / 3;
          const sat = (mx - mn) / 255;
          const boost = vibAmt * (1 - sat * 0.75);
          r += (r - avg) * boost;
          g += (g - avg) * boost;
          b += (b - avg) * boost;
        }

        if (origData && aiBlend < 1) {
          r = origData[i] * (1 - aiBlend) + r * aiBlend;
          g = origData[i + 1] * (1 - aiBlend) + g * aiBlend;
          b = origData[i + 2] * (1 - aiBlend) + b * aiBlend;
        }

        out[i] = r;
        out[i + 1] = g;
        out[i + 2] = b;
        out[i + 3] = base[i + 3];
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // ---- Micro-Grain Restore: deterministic fine cinema grain so upscaled results do not look plastic ----
  function applyMicroGrain(canvas, grainPct) {
    const amt = Math.max(0, Math.min(60, Number(grainPct) || 0));
    if (!canvas || !amt) return;
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const amp = (amt / 60) * 22;
    for (let i = 0; i < d.length; i += 4) {
      const px = (i / 4) % w;
      const py = Math.floor((i / 4) / w);
      let n1 = Math.sin(px * 127.1 + py * 311.7) * 43758.5453;
      n1 -= Math.floor(n1);
      let n2 = Math.sin(px * 269.5 + py * 183.3) * 28001.8384;
      n2 -= Math.floor(n2);
      const off = ((n1 + n2) * 0.5 - 0.5) * 2 * amp;
      d[i] += off;
      d[i + 1] += off;
      d[i + 2] += off;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function currentSource() {
    return state.isVideo ? state.video : state.img;
  }

  // Fast 60fps GPU preview for live video playback (zero CPU pixel loops!)
  function renderFastVideoFrame() {
    const src = state.video;
    if (!src || !state.srcW || !state.srcH) return;
    const maxLive = 960;
    const pScale = Math.min(1, maxLive / Math.max(state.srcW, state.srcH));
    previewW = Math.max(120, Math.round(state.srcW * pScale));
    previewH = Math.max(120, Math.round(state.srcH * pScale));

    previewOrigCanvas.width = previewW;
    previewOrigCanvas.height = previewH;
    const octx = previewOrigCanvas.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.drawImage(src, 0, 0, previewW, previewH);

    previewEnhCanvas.width = previewW;
    previewEnhCanvas.height = previewH;
    const ectx = previewEnhCanvas.getContext('2d');
    ectx.imageSmoothingEnabled = true;
    ectx.imageSmoothingQuality = 'high';
    const cPct = 100 + state.contrast;
    const sPct = 100 + state.vib;
    ectx.filter = (state.contrast !== 0 || state.vib !== 0)
      ? `contrast(${cPct}%) saturate(${sPct}%)`
      : 'none';
    ectx.drawImage(src, 0, 0, previewW, previewH);
    ectx.filter = 'none';

    drawSplit();
  }

  // Build TRUE upscaled preview buffers (fixes old bug where preview was capped to 1x source size!)
  function rebuildPreviewBuffers() {
    const src = currentSource();
    if (!src || !state.srcW || !state.srcH) return;
    if (state.isVideo && state.video && !state.video.paused) {
      renderFastVideoFrame();
      return;
    }

    const target = computeTargetSize(state.srcW, state.srcH, state.scaleMode, state.isVideo);
    const maxPreviewEdge = 1600;
    const pScale = Math.min(1, maxPreviewEdge / Math.max(target.w, target.h));
    previewW = Math.max(120, Math.round(target.w * pScale));
    previewH = Math.max(120, Math.round(target.h * pScale));

    // Left side: ORIGINAL (crisp nearest/pixelated when zoomed in so difference is crystal clear!)
    previewOrigCanvas.width = previewW;
    previewOrigCanvas.height = previewH;
    const octx = previewOrigCanvas.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.drawImage(src, 0, 0, previewW, previewH);

    // Right side: AI result if computed for current model, else TRUE Lanczos-3 + CAS!
    const useAi = !state.isVideo && state.engine === 'ai' && state.hasAiResult && aiBaseCanvas;
    if (useAi) {
      previewEnhCanvas = document.createElement('canvas');
      previewEnhCanvas.width = previewW;
      previewEnhCanvas.height = previewH;
      const ectx = previewEnhCanvas.getContext('2d');
      ectx.imageSmoothingEnabled = true;
      ectx.imageSmoothingQuality = 'high';
      ectx.drawImage(aiBaseCanvas, 0, 0, previewW, previewH);
      applyEnhancePipeline(previewEnhCanvas, Math.round(state.sharp * 0.35), state.contrast, 0, state.vib, src, state.blend);
      applyMicroGrain(previewEnhCanvas, state.grain);
    } else {
      previewEnhCanvas = lanczosResizeCanvas(src, state.srcW, state.srcH, previewW, previewH);
      applyEnhancePipeline(previewEnhCanvas, state.sharp, state.contrast, state.denoise, state.vib, null, 100);
      applyMicroGrain(previewEnhCanvas, state.grain);
    }

    updateMetrics();
    drawSplit();
  }

  function applyZoomLayout() {
    const c = els.canvas;
    if (!previewW || !previewH) return;
    if (state.zoom === 'fit') {
      els.stage.classList.remove('zoomed', 'pan-mode');
      c.style.width = '';
      c.style.height = '';
    } else {
      const z = Number(state.zoom) || 1;
      els.stage.classList.add('zoomed', 'pan-mode');
      c.style.width = `${Math.round(previewW * z)}px`;
      c.style.height = `${Math.round(previewH * z)}px`;
    }
    document.querySelectorAll('.up-zoom-btn').forEach(b => b.classList.toggle('active', b.dataset.zoom === String(state.zoom)));
  }

  function drawSplit() {
    if (!previewW || !previewH) return;
    const c = els.canvas;
    if (c.width !== previewW || c.height !== previewH) {
      c.width = previewW;
      c.height = previewH;
    }
    const ctx = c.getContext('2d');
    const splitX = Math.round(previewW * state.split);

    ctx.clearRect(0, 0, previewW, previewH);
    if (!state.compare) {
      ctx.drawImage(previewEnhCanvas, 0, 0);
      applyZoomLayout();
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, previewH);
    ctx.clip();
    ctx.drawImage(previewOrigCanvas, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, previewW - splitX, previewH);
    ctx.clip();
    ctx.drawImage(previewEnhCanvas, 0, 0);
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(splitX - 1, 0, 2, previewH);

    const hy = previewH / 2;
    const hr = Math.max(12, Math.min(20, previewW * 0.02));
    ctx.beginPath();
    ctx.arc(splitX, hy, hr, 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    const aw = hr * 0.34;
    ctx.beginPath();
    ctx.moveTo(splitX - aw * 0.6, hy - aw * 0.9);
    ctx.lineTo(splitX - aw * 1.45, hy);
    ctx.lineTo(splitX - aw * 0.6, hy + aw * 0.9);
    ctx.moveTo(splitX + aw * 0.6, hy - aw * 0.9);
    ctx.lineTo(splitX + aw * 1.45, hy);
    ctx.lineTo(splitX + aw * 0.6, hy + aw * 0.9);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    applyZoomLayout();
  }

  function schedulePreviewRebuild() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(rebuildPreviewBuffers, 50);
  }

  // ---- Magnifier Loupe: hover to inspect magnified original (left) vs upscaled (right) pixels ----
  function hideLoupe() {
    if (els.loupeCanvas) els.loupeCanvas.hidden = true;
  }

  function syncLoupeUi() {
    els.stage.classList.toggle('loupe-on', !!state.loupe);
    if (els.loupeToggle) els.loupeToggle.checked = !!state.loupe;
    if (!state.loupe) hideLoupe();
  }

  function updateLoupe(e) {
    if (!state.loupe || !previewW || !previewH || !previewOrigCanvas.width || !previewEnhCanvas.width) {
      hideLoupe();
      return;
    }
    const cRect = els.canvas.getBoundingClientRect();
    const sRect = els.stage.getBoundingClientRect();
    if (!cRect.width || !cRect.height) { hideLoupe(); return; }
    const fx = (e.clientX - cRect.left) / cRect.width;
    const fy = (e.clientY - cRect.top) / cRect.height;
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) { hideLoupe(); return; }

    const loupe = els.loupeCanvas;
    const LW = loupe.width;
    const LH = loupe.height;
    const cropW = Math.min(previewW, Math.max(24, Math.round(previewW * 0.14)));
    const cropH = Math.min(previewH, Math.max(24, Math.round(previewH * 0.14)));
    let sx = Math.round(fx * previewW - cropW / 2);
    let sy = Math.round(fy * previewH - cropH / 2);
    sx = Math.max(0, Math.min(previewW - cropW, sx));
    sy = Math.max(0, Math.min(previewH - cropH, sy));

    const lctx = loupe.getContext('2d');
    const halfW = LW / 2;
    lctx.imageSmoothingEnabled = false;
    lctx.clearRect(0, 0, LW, LH);
    lctx.drawImage(previewOrigCanvas, sx, sy, cropW, cropH, 0, 0, halfW, LH);
    lctx.drawImage(previewEnhCanvas, sx, sy, cropW, cropH, halfW, 0, halfW, LH);
    lctx.fillStyle = '#ffffff';
    lctx.fillRect(halfW - 1, 0, 2, LH);
    lctx.font = '600 19px Inter, system-ui, sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'alphabetic';
    for (const [txt, tx] of [['Original', halfW / 2], ['Upscaled', halfW + halfW / 2]]) {
      const tw = lctx.measureText(txt).width + 20;
      lctx.fillStyle = 'rgba(0,0,0,0.72)';
      lctx.beginPath();
      if (typeof lctx.roundRect === 'function') lctx.roundRect(tx - tw / 2, 10, tw, 30, 15);
      else lctx.rect(tx - tw / 2, 10, tw, 30);
      lctx.fill();
      lctx.fillStyle = '#ffffff';
      lctx.fillText(txt, tx, 32);
    }
    lctx.beginPath();
    lctx.arc(halfW, LH / 2, 5, 0, Math.PI * 2);
    lctx.fillStyle = '#ffffff';
    lctx.fill();
    lctx.lineWidth = 2;
    lctx.strokeStyle = '#000000';
    lctx.stroke();

    loupe.hidden = false;
    const loupeSize = 184;
    const scrollX = els.stage.scrollLeft || 0;
    const scrollY = els.stage.scrollTop || 0;
    let left = e.clientX - sRect.left + scrollX + 18;
    let top = e.clientY - sRect.top + scrollY - loupeSize - 18;
    if (top < 8) top = e.clientY - sRect.top + scrollY + 18;
    if (left + loupeSize > sRect.width - 8 + scrollX) left = e.clientX - sRect.left + scrollX - loupeSize - 18;
    left = Math.max(8 + scrollX, Math.min(left, Math.max(8 + scrollX, sRect.width - loupeSize - 8 + scrollX)));
    top = Math.max(8 + scrollY, top);
    loupe.style.left = `${Math.round(left)}px`;
    loupe.style.top = `${Math.round(top)}px`;
  }

  function setProgress(text, frac, showCancel = false) {
    els.progCard.hidden = false;
    els.progText.textContent = text;
    const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
    els.progPct.textContent = `${pct}%`;
    els.progFill.style.width = `${pct}%`;
    els.cancelBtn.hidden = !showCancel;
  }

  function hideProgress() {
    els.progCard.hidden = true;
    els.cancelBtn.hidden = true;
  }

  function setBusy(b) {
    state.busy = b;
    els.exportBtn.disabled = b;
    els.runAiBtn.disabled = b;
  }

  function stopAiWorker() {
    if (aiWorker) {
      try { aiWorker.terminate(); } catch {}
      aiWorker = null;
    }
    setBusy(false);
    hideProgress();
  }

  async function runAiUpscale() {
    if (!state.img || state.isVideo || state.busy) return;
    const model = AI_MODELS[state.aiModelKey];
    const target = computeTargetSize(state.srcW, state.srcH, state.scaleMode, false);
    const tileSz = Number(els.tileSize.value) || 192;

    setBusy(true);
    setProgress(`Starting ${model.label}...`, 0.02, true);

    try {
      // Draw input at safe AI resolution (preserving aspect)
      const inCanvas = document.createElement('canvas');
      inCanvas.width = target.inW;
      inCanvas.height = target.inH;
      const ictx = inCanvas.getContext('2d');
      ictx.imageSmoothingEnabled = true;
      ictx.imageSmoothingQuality = 'high';
      ictx.drawImage(state.img, 0, 0, target.inW, target.inH);
      const rgba = ictx.getImageData(0, 0, target.inW, target.inH).data;

      if (!aiWorker) {
        const blobUrl = URL.createObjectURL(new Blob([AI_WORKER_SRC], { type: 'text/javascript' }));
        aiWorker = new Worker(blobUrl, { type: 'module' });
      }

      const result = await new Promise((resolve, reject) => {
        aiWorker.onmessage = (e) => {
          const msg = e.data;
          if (msg.type === 'status') {
            setProgress(msg.text, msg.pct, true);
          } else if (msg.type === 'done') {
            resolve(msg);
          } else if (msg.type === 'error') {
            reject(new Error(msg.message || 'AI upscaling error'));
          }
        };
        aiWorker.onerror = (err) => reject(new Error(err.message || 'AI worker crashed'));
        const copy = new Uint8ClampedArray(rgba);
        aiWorker.postMessage({
          modelId: model.id,
          dtype: model.dtype,
          scale: model.scale,
          tileSize: tileSz,
          srcW: target.inW,
          srcH: target.inH,
          rgba: copy.buffer
        }, [copy.buffer]);
      });

      const outC = document.createElement('canvas');
      outC.width = result.width;
      outC.height = result.height;
      const octx = outC.getContext('2d');
      const imgData = new ImageData(new Uint8ClampedArray(result.rgba), result.width, result.height);
      octx.putImageData(imgData, 0, 0);

      aiBaseCanvas = outC;
      state.hasAiResult = true;
      state.aiResultKey = state.aiModelKey;

      setProgress(`${model.label} complete - ${result.width}x${result.height}`, 1, false);
      toast(`AI upscaled to ${result.width}x${result.height}! Drag split to compare.`);
      rebuildPreviewBuffers();
      setTimeout(hideProgress, 2000);
    } catch (err) {
      console.error(err);
      hideProgress();
      toast(`AI upscale failed: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleExport() {
    if (!state.file || state.busy) return;
    const fmt = els.format.value;
    const ext = fmt === 'jpeg' ? 'jpg' : fmt;
    const target = computeTargetSize(state.srcW, state.srcH, state.scaleMode, state.isVideo);

    // If user chose AI mode and hasn't run AI yet, run it automatically first!
    if (!state.isVideo && state.engine === 'ai' && (!state.hasAiResult || state.aiResultKey !== state.aiModelKey)) {
      await runAiUpscale();
      if (!state.hasAiResult || state.aiResultKey !== state.aiModelKey) return;
    }

    setBusy(true);
    try {
      if (!state.isVideo) {
        let outCanvas;
        if (state.engine === 'ai' && aiBaseCanvas) {
          setProgress('Applying finishing clarity & exporting...', 0.75);
          outCanvas = document.createElement('canvas');
          outCanvas.width = aiBaseCanvas.width;
          outCanvas.height = aiBaseCanvas.height;
          const octx = outCanvas.getContext('2d');
          octx.drawImage(aiBaseCanvas, 0, 0);
          applyEnhancePipeline(outCanvas, Math.round(state.sharp * 0.35), state.contrast, 0, state.vib, state.img, state.blend);
          applyMicroGrain(outCanvas, state.grain);
        } else {
          setProgress(`Upscaling with Lanczos-3 to ${target.w}x${target.h}...`, 0.3);
          await new Promise(r => setTimeout(r, 20));
          outCanvas = lanczosResizeCanvas(state.img, state.srcW, state.srcH, target.w, target.h);
          setProgress('Applying Contrast Adaptive Sharpening...', 0.7);
          await new Promise(r => setTimeout(r, 20));
          applyEnhancePipeline(outCanvas, state.sharp, state.contrast, state.denoise, state.vib, null, 100);
          applyMicroGrain(outCanvas, state.grain);
        }

        const mime = fmt === 'png' ? 'image/png' : fmt === 'webp' ? 'image/webp' : 'image/jpeg';
        const q = fmt === 'png' ? undefined : Number(els.qual.value) / 100;
        const blob = await new Promise((resolve, reject) => {
          outCanvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas encoding failed')), mime, q);
        });
        const saved = saveBlob(blob, `heliumtools_upscale.${ext}`);
        setProgress('Export complete', 1);
        toast(`Saved ${saved} (${outCanvas.width}x${outCanvas.height}, ${fmtBytes(blob.size)})`);
        setTimeout(hideProgress, 1800);
      } else {
        const ff = await window.HeliumFFmpeg.getFFmpeg({
          onStatus: s => setProgress(s, 0.12),
          onProgress: p => setProgress(`Upscaling video to ${target.w}x${target.h}...`, 0.12 + p * 0.84)
        });
        const inExt = window.HeliumFFmpeg.extOf(state.file.name, 'mp4');
        const inName = `up_in.${inExt}`;
        const outName = `up_out.${fmt}`;
        await window.HeliumFFmpeg.writeFile(ff, inName, state.file);

        const buildVf = (includeDenoise) => {
          const filters = [`scale=${target.w}:${target.h}:flags=lanczos+accurate_rnd+full_chroma_int`];
          if (includeDenoise && state.denoise > 0) {
            const luma = ((state.denoise / 100) * 3.0).toFixed(2);
            filters.push(`hqdn3d=${luma}:${(luma * 0.7).toFixed(2)}:4:3`);
          }
          if (state.sharp > 0) {
            const amt = ((state.sharp / 100) * 1.4).toFixed(2);
            filters.push(`unsharp=5:5:${amt}:5:5:0.0`);
          }
          if (state.contrast !== 0 || state.vib !== 0) {
            const c = (1 + state.contrast / 100).toFixed(2);
            const sat = (1 + state.vib / 100).toFixed(2);
            filters.push(`eq=contrast=${c}:saturation=${sat}`);
          }
          return filters.join(',');
        };

        const runCmd = async (includeDenoise) => {
          const args = ['-y', '-i', inName, '-vf', buildVf(includeDenoise)];
          if (fmt === 'mp4') {
            args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart');
          } else {
            // @ffmpeg/core@0.12.6 traps on libvpx-vp9 and flaky libopus; use VP8 + Vorbis
            args.push('-c:v', 'libvpx', '-crf', '24', '-b:v', '2200k', '-c:a', 'libvorbis', '-q:a', '5');
          }
          args.push(outName);
          await ff.exec(args);
        };

        try {
          await runCmd(true);
        } catch {
          setProgress('Retrying with core Lanczos + unsharp filters...', 0.25);
          await runCmd(false);
        }

        const data = await ff.readFile(outName);
        await window.HeliumFFmpeg.safeDelete(ff, inName);
        await window.HeliumFFmpeg.safeDelete(ff, outName);
        const blob = new Blob([data.buffer], { type: fmt === 'mp4' ? 'video/mp4' : 'video/webm' });
        const saved = saveBlob(blob, `heliumtools_upscale.${fmt}`);
        setProgress('Video upscale complete', 1);
        toast(`Saved ${saved} (${target.w}x${target.h}, ${fmtBytes(blob.size)})`);
        setTimeout(hideProgress, 1800);
      }
    } catch (err) {
      console.error(err);
      hideProgress();
      toast(`Export failed: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  function loadFile(file) {
    if (!file) return;
    stopAiWorker();
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    if (state.video) {
      state.video.pause();
      cancelAnimationFrame(vidRaf);
    }
    const url = URL.createObjectURL(file);
    state.file = file;
    state.objectUrl = url;
    state.isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name);
    state.hasAiResult = false;
    state.aiResultKey = '';
    aiBaseCanvas = null;

    els.filePill.innerHTML = `<span class="ms sm">${state.isVideo ? 'movie' : 'image'}</span><span></span>`;
    els.filePill.lastChild.textContent = file.name;
    els.sizePill.textContent = fmtBytes(file.size);
    els.typePill.textContent = state.isVideo ? 'Video' : 'Image';
    els.videoHint.hidden = !state.isVideo;
    els.vidCtrl.hidden = !state.isVideo;
    syncExportFormats();
    syncEngineUi();

    if (state.isVideo) {
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.src = url;
      v.onloadeddata = () => {
        state.video = v;
        state.srcW = v.videoWidth;
        state.srcH = v.videoHeight;
        els.vidScrub.max = String(v.duration || 1);
        els.vidScrub.value = '0';
        els.vidTime.textContent = `0:00.0 / ${fmtTime(v.duration)}`;
        updateMetrics();
        els.dropCard.hidden = true;
        els.workspace.hidden = false;
        rebuildPreviewBuffers();
        toast('Video ready - drag split slider or zoom to inspect');
      };
      v.onseeked = () => {
        els.vidTime.textContent = `${fmtTime(v.currentTime)} / ${fmtTime(v.duration)}`;
        if (v.paused) rebuildPreviewBuffers();
        else renderFastVideoFrame();
      };
    } else {
      const img = new Image();
      img.onload = () => {
        state.img = img;
        state.srcW = img.naturalWidth;
        state.srcH = img.naturalHeight;
        updateMetrics();
        els.dropCard.hidden = true;
        els.workspace.hidden = false;
        rebuildPreviewBuffers();
        toast('Image loaded - click Run AI Upscale for neural detail');
      };
      img.onerror = () => toast('Could not decode image file', true);
      img.src = url;
    }
  }

  // Split divider drag on canvas
  let draggingSplit = false;
  function updateSplitFromPointer(e) {
    const r = els.canvas.getBoundingClientRect();
    if (!r.width) return;
    state.split = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    els.splitRange.value = String(Math.round(state.split * 100));
    els.splitVal.textContent = `${Math.round(state.split * 100)}%`;
    drawSplit();
  }
  els.stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || state.zoom !== 'fit') return;
    if (state.loupe) return;
    draggingSplit = true;
    els.stage.setPointerCapture(e.pointerId);
    updateSplitFromPointer(e);
  });
  els.stage.addEventListener('pointermove', e => {
    if (state.loupe) { updateLoupe(e); return; }
    if (!draggingSplit) return;
    updateSplitFromPointer(e);
  });
  els.stage.addEventListener('pointerup', () => { draggingSplit = false; });
  els.stage.addEventListener('pointerleave', () => { hideLoupe(); });

  // Events
  wireDropzone(els.drop, els.fileInput, files => loadFile(files[0]));
  els.pickBtn.onclick = e => { e.stopPropagation(); els.fileInput.click(); };
  HeliumDemo.bindDemoButton(document.getElementById('upDemoBtn'), async () => loadFile(await HeliumDemo.makeImageFile({ name: 'helium-upscale-demo.png', width: 480, height: 300 })), 'Loading demo…');
  els.replaceBtn.onclick = () => els.fileInput.click();
  els.resetBtn.onclick = () => {
    state.sharp = 55;
    state.contrast = 6;
    state.denoise = 12;
    state.grain = 15;
    state.loupe = false;
    state.compare = true;
    state.vib = 4;
    state.blend = 100;
    state.split = 0.5;
    state.zoom = 'fit';
    els.sharp.value = '55';
    els.contrast.value = '6';
    els.denoise.value = '12';
    els.grain.value = '15';
    els.loupeToggle.checked = false;
    els.compareToggle.checked = true;
    syncLoupeUi();
    els.vib.value = '4';
    els.blendOrig.value = '100';
    els.splitRange.value = '50';
    els.splitVal.textContent = '50%';
    updateMetrics();
    rebuildPreviewBuffers();
  };

  document.querySelectorAll('.up-eng-btn').forEach(b => {
    b.onclick = () => {
      state.engine = b.dataset.eng;
      syncEngineUi();
      rebuildPreviewBuffers();
    };
  });

  els.aiModel.onchange = () => {
    state.aiModelKey = els.aiModel.value;
    if (state.aiResultKey !== state.aiModelKey) {
      state.hasAiResult = false;
    }
    syncEngineUi();
    rebuildPreviewBuffers();
  };

  document.querySelectorAll('.up-scale-btn').forEach(b => {
    b.onclick = () => {
      state.scaleMode = b.dataset.scale;
      document.querySelectorAll('.up-scale-btn').forEach(x => x.classList.toggle('active', x === b));
      updateMetrics();
      schedulePreviewRebuild();
    };
  });

  document.querySelectorAll('.up-zoom-btn').forEach(b => {
    b.onclick = () => {
      state.zoom = b.dataset.zoom;
      applyZoomLayout();
    };
  });

  els.runAiBtn.onclick = runAiUpscale;
  els.cancelBtn.onclick = () => {
    stopAiWorker();
    toast('AI upscaling cancelled');
  };

  els.splitRange.oninput = () => {
    state.split = Number(els.splitRange.value) / 100;
    els.splitVal.textContent = `${els.splitRange.value}%`;
    drawSplit();
  };

  els.loupeToggle.onchange = () => {
    state.loupe = els.loupeToggle.checked;
    syncLoupeUi();
  };
  els.compareToggle.onchange = () => {
    state.compare = els.compareToggle.checked;
    drawSplit();
  };

  [
    [els.sharp, 'sharp'],
    [els.contrast, 'contrast'],
    [els.denoise, 'denoise'],
    [els.grain, 'grain'],
    [els.vib, 'vib'],
    [els.blendOrig, 'blend']
  ].forEach(([el, key]) => {
    el.oninput = () => {
      state[key] = Number(el.value);
      updateMetrics();
      schedulePreviewRebuild();
    };
  });

  els.format.onchange = syncFormatUi;
  els.qual.oninput = updateMetrics;
  els.exportBtn.onclick = handleExport;

  // Video playback preview controls (60fps GPU frame blit while playing, full Lanczos-3 + CAS when paused)
  function tickVid() {
    if (!state.video || state.video.paused || state.video.ended) {
      els.vidPlayIcon.textContent = 'play_arrow';
      rebuildPreviewBuffers();
      return;
    }
    els.vidScrub.value = String(state.video.currentTime);
    els.vidTime.textContent = `${fmtTime(state.video.currentTime)} / ${fmtTime(state.video.duration)}`;
    renderFastVideoFrame();
    vidRaf = requestAnimationFrame(tickVid);
  }
  els.vidPlayBtn.onclick = () => {
    if (!state.video) return;
    if (state.video.paused) {
      state.video.play();
      els.vidPlayIcon.textContent = 'pause';
      tickVid();
    } else {
      state.video.pause();
      els.vidPlayIcon.textContent = 'play_arrow';
      rebuildPreviewBuffers();
    }
  };
  let scrubRaf = 0;
  els.vidScrub.oninput = () => {
    if (!state.video) return;
    state.video.currentTime = Number(els.vidScrub.value);
    if (!scrubRaf) {
      scrubRaf = requestAnimationFrame(() => {
        scrubRaf = 0;
        renderFastVideoFrame();
      });
    }
  };

  // ---- HeliumAI co-edit bridge: open /upscale?ai=<base64url> to pre-fill every setting ----
  function aiNum(s, keys) {
    if (!s) return null;
    for (const k of keys) {
      if (s[k] !== undefined && s[k] !== null && s[k] !== '' && !Number.isNaN(Number(s[k]))) return Number(s[k]);
    }
    return null;
  }
  function aiBoolVal(v) {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (typeof v === 'string') return !['false', '0', 'off', 'no'].includes(v.trim().toLowerCase());
    return Boolean(v);
  }
  function syncScaleButtonsAi() {
    document.querySelectorAll('.up-scale-btn').forEach(b => b.classList.toggle('active', b.dataset.scale === state.scaleMode));
  }
  function applyAiUpscaleState(s) {
    if (!s || typeof s !== 'object') return;
    const engRaw = String(s.engine ?? s.mode ?? s.upscaleEngine ?? '').trim().toLowerCase();
    if (engRaw) {
      state.engine = (engRaw === 'ai' || engRaw === 'swin2sr' || engRaw === 'neural') ? 'ai' : 'classical';
    }
    const modelKey = s.aiModel ?? s.model ?? s.aiModelKey;
    if (modelKey && AI_MODELS[String(modelKey)]) {
      state.aiModelKey = String(modelKey);
      els.aiModel.value = state.aiModelKey;
      if (state.aiResultKey !== state.aiModelKey) state.hasAiResult = false;
    }
    const scaleRaw = s.scale ?? s.scaleMode ?? s.scaleTarget ?? s.upscaleScale;
    if (scaleRaw !== undefined && scaleRaw !== null && scaleRaw !== '') {
      const str = String(scaleRaw).trim().toLowerCase();
      if (str === '1080p' || str === '4k') {
        state.scaleMode = str;
      } else {
        const n = Number(str.replace(/x$/, ''));
        if (n === 2 || n === 4) {
          state.scaleMode = `${n}x`;
          if (state.engine === 'ai' && !modelKey) {
            const want = n === 4 ? 'realworld-4x' : 'lightweight-2x';
            if (state.aiModelKey !== want) {
              state.aiModelKey = want;
              els.aiModel.value = want;
              state.hasAiResult = false;
            }
          }
        }
      }
    }
    syncScaleButtonsAi();
    const sharp = aiNum(s, ['sharpen', 'sharp', 'sharpness', 'sharpenStrength']);
    if (sharp !== null) { state.sharp = Math.max(0, Math.min(100, sharp)); els.sharp.value = String(Math.round(state.sharp)); }
    const contrast = aiNum(s, ['contrast', 'clarity']);
    if (contrast !== null) { state.contrast = Math.max(-20, Math.min(40, contrast)); els.contrast.value = String(Math.round(state.contrast)); }
    const denoise = aiNum(s, ['denoise', 'denoiseSmoothing']);
    if (denoise !== null) { state.denoise = Math.max(0, Math.min(100, denoise)); els.denoise.value = String(Math.round(state.denoise)); }
    const grain = aiNum(s, ['grain', 'filmGrain', 'microGrain', 'grainRestore', 'filmGrainRestore', 'microGrainRestore']);
    if (grain !== null) { state.grain = Math.max(0, Math.min(60, grain)); els.grain.value = String(Math.round(state.grain)); }
    const vib = aiNum(s, ['vibrance', 'vib', 'saturation']);
    if (vib !== null) { state.vib = Math.max(-30, Math.min(40, vib)); els.vib.value = String(Math.round(state.vib)); }
    const blend = aiNum(s, ['blend', 'blendOrig']);
    if (blend !== null) { state.blend = Math.max(30, Math.min(100, blend)); els.blendOrig.value = String(Math.round(state.blend)); }
    const cmp = s.compare ?? s.compareMode ?? s.splitEnabled;
    if (cmp !== undefined && cmp !== null) state.compare = aiBoolVal(cmp);
    const loupe = s.loupe ?? s.magnifier ?? s.loupeZoom ?? s.magnifierLoupe;
    if (loupe !== undefined && loupe !== null) state.loupe = aiBoolVal(loupe);
    const split = aiNum(s, ['split', 'splitPosition']);
    if (split !== null) {
      state.split = Math.max(0, Math.min(1, split > 1 ? split / 100 : split));
      els.splitRange.value = String(Math.round(state.split * 100));
      els.splitVal.textContent = `${Math.round(state.split * 100)}%`;
    }
    if (s.zoom !== undefined && s.zoom !== null && s.zoom !== '') {
      const z = String(s.zoom).trim().toLowerCase().replace('%', '');
      if (z === 'fit') state.zoom = 'fit';
      else if (z === '100' || z === '1') state.zoom = '1';
      else if (z === '200' || z === '2') state.zoom = '2';
    }
    if (s.format && Array.from(els.format.options).some(o => o.value === s.format)) {
      els.format.value = s.format;
      syncFormatUi();
    }
    syncEngineUi();
    syncScaleButtonsAi();
    syncLoupeUi();
    if (els.compareToggle) els.compareToggle.checked = state.compare;
    applyZoomLayout();
    document.querySelectorAll('.up-zoom-btn').forEach(b => b.classList.toggle('active', b.dataset.zoom === String(state.zoom)));
    updateMetrics();
    if (state.srcW) schedulePreviewRebuild();
  }
  if (window.HeliumAI) {
    window.HeliumAI.init('upscale', {
      apply: applyAiUpscaleState,
      capture: () => ({
        scale: state.scaleMode,
        scaleMode: state.scaleMode,
        engine: state.engine === 'ai' ? 'ai' : 'wasm',
        aiModel: state.aiModelKey,
        sharpen: state.sharp,
        contrast: state.contrast,
        denoise: state.denoise,
        grain: state.grain,
        filmGrain: state.grain,
        vibrance: state.vib,
        blend: state.blend,
        compare: state.compare,
        loupe: state.loupe,
        split: Math.round(state.split * 100),
        zoom: state.zoom,
        format: els.format.value || ''
      }),
      describe: (s) => {
        const scale = s.scale ?? s.scaleMode ?? state.scaleMode;
        const engine = s.engine ?? s.mode ?? (state.engine === 'ai' ? 'ai' : 'wasm');
        const sharp = s.sharpen ?? s.sharp ?? state.sharp;
        const denoise = s.denoise ?? state.denoise;
        const grain = s.grain ?? s.filmGrain ?? s.microGrain ?? state.grain;
        const compare = (s.compare ?? s.compareMode) === undefined ? state.compare : aiBoolVal(s.compare ?? s.compareMode);
        return `Upscale ${scale}, ${engine} engine, sharpen ${sharp}%, denoise ${denoise}%, grain ${grain}%, compare ${compare ? 'on' : 'off'}`;
      }
    });
  }

  window.addEventListener('beforeunload', () => {
    stopAiWorker();
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
  });
})();
