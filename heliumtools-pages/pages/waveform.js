(() => {
  'use strict';

  const { mountShell, toast, saveBlob, fmtTime, fmtBytes, wireDropzone } = window.HeliumShell;
  mountShell({
    activeId: 'waveform',
    title: 'Waveform & Extract',
    subtitle: 'Extract audio or render visualizers'
  });

  const ASPECTS = {
    '16:9': { w: 1280, h: 720 },
    '9:16': { w: 720, h: 1280 },
    '1:1':  { w: 1080, h: 1080 }
  };

  const els = {
    tabExtract: document.getElementById('wfTabExtract'),
    tabVisual: document.getElementById('wfTabVisual'),
    filePill: document.getElementById('wfFilePill'),
    dropCard: document.getElementById('wfDropCard'),
    drop: document.getElementById('wfDrop'),
    dropTitle: document.getElementById('wfDropTitle'),
    dropSub: document.getElementById('wfDropSub'),
    pickBtn: document.getElementById('wfPickBtn'),
    fileInput: document.getElementById('wfFileInput'),
    extractWork: document.getElementById('wfExtractWork'),
    visualWork: document.getElementById('wfVisualWork'),
    exMetaPill: document.getElementById('wfExMetaPill'),
    exSizePill: document.getElementById('wfExSizePill'),
    exReplaceBtn: document.getElementById('wfExReplaceBtn'),
    exWaveCanvas: document.getElementById('wfExWaveCanvas'),
    exDur: document.getElementById('wfExDur'),
    exSr: document.getElementById('wfExSr'),
    exWavEst: document.getElementById('wfExWavEst'),
    exBitrateField: document.getElementById('wfExBitrateField'),
    exBitrate: document.getElementById('wfExBitrate'),
    exChannels: document.getElementById('wfExChannels'),
    extractBtn: document.getElementById('wfExtractBtn'),
    extractBtnLbl: document.getElementById('wfExtractBtnLbl'),
    exHint: document.getElementById('wfExHint'),
    exProgCard: document.getElementById('wfExProgCard'),
    exProgText: document.getElementById('wfExProgText'),
    exProgPct: document.getElementById('wfExProgPct'),
    exProgFill: document.getElementById('wfExProgFill'),
    visResPill: document.getElementById('wfVisResPill'),
    visStylePill: document.getElementById('wfVisStylePill'),
    visReplaceBtn: document.getElementById('wfVisReplaceBtn'),
    visCanvas: document.getElementById('wfVisCanvas'),
    playBtn: document.getElementById('wfPlayBtn'),
    playIcon: document.getElementById('wfPlayIcon'),
    playLbl: document.getElementById('wfPlayLbl'),
    stopBtn: document.getElementById('wfStopBtn'),
    scrub: document.getElementById('wfScrub'),
    timeReadout: document.getElementById('wfTimeReadout'),
    style: document.getElementById('wfStyle'),
    fgColor: document.getElementById('wfFgColor'),
    fgHex: document.getElementById('wfFgHex'),
    bgColor: document.getElementById('wfBgColor'),
    bgHex: document.getElementById('wfBgHex'),
    title: document.getElementById('wfTitle'),
    artist: document.getElementById('wfArtist'),
    showProg: document.getElementById('wfShowProg'),
    bgStyleGrid: document.getElementById('wfBgStyleGrid'),
    glowRange: document.getElementById('wfGlowRange'),
    glowVal: document.getElementById('wfGlowVal'),
    barCountRange: document.getElementById('wfBarCountRange'),
    barCountVal: document.getElementById('wfBarCountVal'),
    smoothRange: document.getElementById('wfSmoothRange'),
    smoothVal: document.getElementById('wfSmoothVal'),
    renderBtn: document.getElementById('wfRenderBtn'),
    renderLbl: document.getElementById('wfRenderLbl'),
    visProgCard: document.getElementById('wfVisProgCard'),
    visProgText: document.getElementById('wfVisProgText'),
    visProgPct: document.getElementById('wfVisProgPct'),
    visProgFill: document.getElementById('wfVisProgFill'),
    cancelExportBtn: document.getElementById('wfCancelExportBtn')
  };

  let state = {
    mode: 'extract',
    file: null,
    buffer: null,
    peaks: new Float32Array(0),
    extractFmt: 'wav',
    aspect: '16:9',
    videoFmt: 'webm',
    bgStyle: 'obsidian',
    glow: 35,
    barCount: 64,
    smoothing: 0.84,
    playing: false,
    recording: false,
    cancelled: false,
    offset: 0,
    startedAt: 0,
    busy: false
  };

  let audioCtx = null;
  let srcNode = null;
  let analyser = null;
  let mediaDest = null;
  let recorder = null;
  let visRaf = 0;
  let smoothBars = new Float32Array(96);

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function setMode(mode) {
    state.mode = mode;
    els.tabExtract.classList.toggle('active', mode === 'extract');
    els.tabExtract.setAttribute('aria-selected', String(mode === 'extract'));
    els.tabVisual.classList.toggle('active', mode === 'visual');
    els.tabVisual.setAttribute('aria-selected', String(mode === 'visual'));

    const subEl = document.querySelector('.ht-topbar-sub');
    if (subEl) {
      subEl.textContent = mode === 'extract'
        ? 'Extract WAV, MP3, or M4A audio locally'
        : 'Render reactive waveform visualizers';
    }
    if (!state.file) {
      els.dropTitle.textContent = mode === 'extract'
        ? 'Drop a video or audio file to extract'
        : 'Drop an audio or video file to visualize';
      return;
    }

    if (mode === 'extract') {
      stopPlayback(false);
      els.extractWork.hidden = false;
      els.visualWork.hidden = true;
      requestAnimationFrame(drawExtractWaveform);
    } else {
      els.extractWork.hidden = true;
      els.visualWork.hidden = false;
      requestAnimationFrame(() => drawVisualizerFrame(null, null, currentPos()));
    }
  }

  function computePeaks(buffer) {
    const bins = 600;
    const peaks = new Float32Array(bins);
    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
    const block = Math.max(1, Math.floor(buffer.length / bins));
    for (let b = 0; b < bins; b++) {
      const start = b * block;
      const end = Math.min(buffer.length, start + block);
      let m = 0;
      const step = Math.max(1, Math.floor((end - start) / 140));
      for (let i = start; i < end; i += step) {
        let v = Math.abs(ch0[i]);
        if (ch1) v = Math.max(v, Math.abs(ch1[i]));
        if (v > m) m = v;
      }
      peaks[b] = m;
    }
    state.peaks = peaks;
  }

  function drawExtractWaveform() {
    const c = els.exWaveCanvas;
    const rect = c.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(120, Math.round(rect.height));
    c.width = w * dpr;
    c.height = h * dpr;
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#030303';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    if (!state.peaks.length) return;
    const barStep = 3;
    const bars = Math.floor(w / barStep);
    const maxAmp = h * 0.42;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < bars; i++) {
      const idx = Math.floor((i / bars) * state.peaks.length);
      const bh = Math.max(2, state.peaks[idx] * maxAmp);
      ctx.fillRect(i * barStep, h / 2 - bh, 2, bh * 2);
    }
  }

  function encodeWav16(buffer, channelMode = 'keep') {
    const srcChs = buffer.numberOfChannels;
    const outChs = channelMode === '1' ? 1 : channelMode === '2' ? 2 : srcChs;
    const sr = buffer.sampleRate;
    const len = buffer.length;
    const dataSize = len * outChs * 2;
    const out = new ArrayBuffer(44 + dataSize);
    const view = new DataView(out);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, outChs, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * outChs * 2, true);
    view.setUint16(32, outChs * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const ch0 = buffer.getChannelData(0);
    const ch1 = srcChs > 1 ? buffer.getChannelData(1) : ch0;
    let off = 44;
    for (let i = 0; i < len; i++) {
      if (outChs === 1) {
        const s = Math.max(-1, Math.min(1, srcChs > 1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i]));
        view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        off += 2;
      } else {
        for (let c = 0; c < outChs; c++) {
          const data = c === 0 ? ch0 : c === 1 ? ch1 : buffer.getChannelData(c);
          const s = Math.max(-1, Math.min(1, data[i]));
          view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
          off += 2;
        }
      }
    }
    return new Blob([out], { type: 'audio/wav' });
  }

  function baseName(name) {
    return (name || 'audio').replace(/\.[^.]+$/, '');
  }

  function setExProg(text, frac) {
    els.exProgCard.hidden = false;
    els.exProgText.textContent = text;
    const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
    els.exProgPct.textContent = `${pct}%`;
    els.exProgFill.style.width = `${pct}%`;
  }

  function setVisProg(text, frac) {
    els.visProgCard.hidden = false;
    els.visProgText.textContent = text;
    const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
    els.visProgPct.textContent = `${pct}%`;
    els.visProgFill.style.width = `${pct}%`;
  }

  async function handleExtract() {
    if (!state.file || state.busy) return;
    state.busy = true;
    els.extractBtn.disabled = true;
    const fmt = state.extractFmt;
    const chMode = els.exChannels.value;
    const br = els.exBitrate.value;

    try {
      if (fmt === 'wav') {
        setExProg('Encoding 16-bit PCM WAV…', 0.6);
        await new Promise(r => setTimeout(r, 20));
        const blob = encodeWav16(state.buffer, chMode);
        saveBlob(blob, `${baseName(state.file.name)}.wav`);
        setExProg('Extraction complete', 1);
        toast(`Extracted WAV (${fmtBytes(blob.size)})`);
      } else {
        const ff = await window.HeliumFFmpeg.getFFmpeg({
          onStatus: s => setExProg(s, 0.2),
          onProgress: p => setExProg(`Extracting ${fmt.toUpperCase()} (${br})…`, 0.2 + p * 0.76)
        });
        const ext = window.HeliumFFmpeg.extOf(state.file.name, 'mp4');
        const inName = `ext_in.${ext}`;
        const outName = `ext_out.${fmt}`;
        await window.HeliumFFmpeg.writeFile(ff, inName, state.file);

        const args = ['-y', '-i', inName, '-vn'];
        if (chMode !== 'keep') args.push('-ac', chMode);
        if (fmt === 'mp3') {
          args.push('-codec:a', 'libmp3lame', '-b:a', br);
        } else {
          args.push('-codec:a', 'aac', '-b:a', br);
        }
        args.push(outName);
        await ff.exec(args);

        const data = await ff.readFile(outName);
        await window.HeliumFFmpeg.safeDelete(ff, inName);
        await window.HeliumFFmpeg.safeDelete(ff, outName);
        const mime = fmt === 'mp3' ? 'audio/mpeg' : 'audio/mp4';
        const blob = new Blob([data.buffer], { type: mime });
        saveBlob(blob, `${baseName(state.file.name)}.${fmt}`);
        setExProg('Extraction complete', 1);
        toast(`Extracted ${fmt.toUpperCase()} (${fmtBytes(blob.size)})`);
      }
      setTimeout(() => { els.exProgCard.hidden = true; }, 1800);
    } catch (err) {
      console.error(err);
      els.exProgCard.hidden = true;
      toast(`Extraction failed: ${err.message}`, true);
    } finally {
      state.busy = false;
      els.extractBtn.disabled = false;
    }
  }

  // Visualizer drawing
  function currentPos() {
    if (!state.buffer) return 0;
    if (!state.playing || !audioCtx) return Math.min(state.offset, state.buffer.duration);
    return Math.min(state.buffer.duration, Math.max(0, state.offset + (audioCtx.currentTime - state.startedAt)));
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#ffffff').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 255;
    const g = parseInt(clean.slice(2, 4), 16) || 255;
    const b = parseInt(clean.slice(4, 6), 16) || 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function drawVisualizerFrame(freqData, timeData, pos) {
    const { w, h } = ASPECTS[state.aspect];
    const c = els.visCanvas;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext('2d');
    const bg = els.bgColor.value;
    const fg = els.fgColor.value;
    const style = els.style.value;

    // Background (or No BG transparent alpha / Studio presets)
    const noBg = Boolean(document.getElementById('wfNoBg')?.checked) || state.bgStyle === 'transparent';
    if (noBg) {
      ctx.clearRect(0, 0, w, h);
    } else if (state.bgStyle === 'oled') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
    } else if (state.bgStyle === 'gradient') {
      const lin = ctx.createLinearGradient(0, 0, w, h);
      lin.addColorStop(0, '#09090b');
      lin.addColorStop(0.5, bg);
      lin.addColorStop(1, '#141418');
      ctx.fillStyle = lin;
      ctx.fillRect(0, 0, w, h);
      const glowG = ctx.createRadialGradient(w * 0.5, h * 0.42, minDimDim(w, h) * 0.05, w * 0.5, h * 0.42, Math.max(w, h) * 0.62);
      glowG.addColorStop(0, hexToRgba(fg, 0.14));
      glowG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glowG;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle radial vignette glow (Obsidian Glow)
      const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.06, w / 2, h / 2, Math.max(w, h) * 0.65);
      grad.addColorStop(0, hexToRgba(fg, 0.11));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    function minDimDim(ww, hh) { return Math.min(ww, hh); }

    const title = els.title.value.trim();
    const artist = els.artist.value.trim();
    const hasText = Boolean(title || artist);
    const cy = hasText ? h * 0.45 : h * 0.5;

    // Prepare spectrum values (or gentle idle shape when paused)
    const count = Math.max(24, Math.min(96, state.barCount || 64));
    const decay = Math.max(0.4, Math.min(0.95, state.smoothing || 0.84));
    const vals = new Float32Array(count);
    const mirrorFlag = Boolean(document.getElementById('wfMirror')?.checked);
    if (freqData) {
      for (let i = 0; i < count; i++) {
        const srcIdx = mirrorFlag ? Math.abs(i - (count - 1) / 2) / ((count - 1) / 2) : (i / count);
        const idx = Math.floor(Math.pow(srcIdx, 1.5) * (freqData.length * 0.72));
        const raw = freqData[idx] / 255;
        smoothBars[i] = Math.max(raw, smoothBars[i] * decay);
        vals[i] = smoothBars[i];
      }
    } else {
      for (let i = 0; i < count; i++) {
        const x = mirrorFlag ? 1 - Math.abs((i / (count - 1)) * 2 - 1) : (i / count);
        vals[i] = 0.12 + 0.18 * Math.sin(x * Math.PI) * (0.65 + 0.35 * Math.cos(i * 0.7));
      }
    }

    const padX = w * 0.09;
    const spanW = w - padX * 2;
    const minDim = Math.min(w, h);

    ctx.fillStyle = fg;
    ctx.strokeStyle = fg;

    const glowPct = Math.max(0, Math.min(1, (state.glow || 0) / 100));
    if (glowPct > 0.01) {
      ctx.shadowColor = hexToRgba(fg, 0.25 + glowPct * 0.55);
      ctx.shadowBlur = Math.round(glowPct * (minDim * 0.032));
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
    }

    if (style === 'bars') {
      const gap = Math.max(3, Math.round(spanW / count * 0.28));
      const bw = Math.max(3, (spanW - gap * (count - 1)) / count);
      const maxH = minDim * 0.42;
      const baseLine = cy + maxH * 0.45;
      for (let i = 0; i < count; i++) {
        const bh = Math.max(6, vals[i] * maxH);
        const x = padX + i * (bw + gap);
        ctx.globalAlpha = 0.35 + vals[i] * 0.65;
        ctx.beginPath();
        ctx.roundRect(x, baseLine - bh, bw, bh, Math.min(bw / 2, 6));
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (style === 'mirror') {
      const gap = Math.max(3, Math.round(spanW / count * 0.3));
      const bw = Math.max(3, (spanW - gap * (count - 1)) / count);
      const maxH = minDim * 0.24;
      for (let i = 0; i < count; i++) {
        const bh = Math.max(4, vals[i] * maxH);
        const x = padX + i * (bw + gap);
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.roundRect(x, cy - bh, bw, bh, Math.min(bw / 2, 5));
        ctx.fill();
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.roundRect(x, cy + 4, bw, bh * 0.72, Math.min(bw / 2, 5));
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = hexToRgba(fg, 0.22);
      ctx.fillRect(padX, cy + 1, spanW, 2);
      ctx.fillStyle = fg;
    } else if (style === 'circle') {
      const baseR = minDim * 0.19;
      const maxLen = minDim * 0.15;
      const cx = w / 2;

      ctx.beginPath();
      ctx.arc(cx, cy, baseR - 6, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(fg, 0.22);
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = fg;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(3, minDim * 0.008);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const len = 8 + vals[i] * maxLen;
        const x1 = cx + Math.cos(angle) * baseR;
        const y1 = cy + Math.sin(angle) * baseR;
        const x2 = cx + Math.cos(angle) * (baseR + len);
        const y2 = cy + Math.sin(angle) * (baseR + len);
        ctx.globalAlpha = 0.35 + vals[i] * 0.65;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (style === 'wave') {
      const maxAmp = minDim * 0.22;
      ctx.lineWidth = Math.max(3, minDim * 0.006);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (timeData) {
        const step = spanW / (timeData.length - 1);
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          const x = padX + i * step;
          const y = cy + v * maxAmp * 1.4;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      } else {
        const pts = 120;
        for (let i = 0; i <= pts; i++) {
          const t = i / pts;
          const x = padX + t * spanW;
          const env = Math.sin(t * Math.PI);
          const y = cy + Math.sin(t * Math.PI * 8) * maxAmp * 0.35 * env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    } else if (style === 'radial') {
      const cx = w / 2;
      const baseR = minDim * 0.16;
      const maxLen = minDim * 0.18;
      // Inner pulsing halo
      const avg = vals.reduce((a, b) => a + b, 0) / count;
      const halo = ctx.createRadialGradient(cx, cy, baseR * 0.3, cx, cy, baseR + maxLen * (0.6 + avg));
      halo.addColorStop(0, hexToRgba(fg, 0.28));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + maxLen * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = fg;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2.5, minDim * 0.0065);
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 - Math.PI / 2;
        const len = 10 + vals[i] * maxLen;
        ctx.globalAlpha = 0.4 + vals[i] * 0.6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * (baseR - len * 0.18), cy + Math.sin(ang) * (baseR - len * 0.18));
        ctx.lineTo(cx + Math.cos(ang) * (baseR + len), cy + Math.sin(ang) * (baseR + len));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * (0.86 + avg * 0.16), 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(fg, 0.65);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (style === 'studio') {
      const gap = Math.max(2, Math.round(spanW / count * 0.22));
      const bw = Math.max(3, (spanW - gap * (count - 1)) / count);
      const maxH = minDim * 0.25;
      for (let i = 0; i < count; i++) {
        const bh = Math.max(4, vals[i] * maxH);
        const x = padX + i * (bw + gap);
        const gradBar = ctx.createLinearGradient(0, cy - bh, 0, cy + bh);
        gradBar.addColorStop(0, fg);
        gradBar.addColorStop(0.5, hexToRgba(fg, 0.72));
        gradBar.addColorStop(1, fg);
        ctx.fillStyle = gradBar;
        ctx.beginPath();
        ctx.roundRect(x, cy - bh, bw, bh * 2, Math.min(bw / 2, 4));
        ctx.fill();
        // Peak cap dot
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x, cy - bh - 5, bw, 2.5);
        ctx.globalAlpha = 1;
      }
    } else if (style === 'ribbon') {
      const maxAmp = minDim * 0.23;
      const layers = [
        { mul: 1.0, alpha: 0.95, lw: Math.max(3.5, minDim * 0.007), phase: 0 },
        { mul: 0.72, alpha: 0.45, lw: Math.max(2, minDim * 0.0045), phase: 0.6 },
        { mul: 0.46, alpha: 0.22, lw: Math.max(1.5, minDim * 0.003), phase: 1.25 }
      ];
      for (const lyr of layers) {
        ctx.beginPath();
        ctx.strokeStyle = hexToRgba(fg, lyr.alpha);
        ctx.lineWidth = lyr.lw;
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const x = padX + t * spanW;
          const env = Math.sin(t * Math.PI);
          const wave = Math.sin(t * Math.PI * 6 + lyr.phase + pos * 4) * (0.25 + vals[i] * 0.95);
          const y = cy + wave * maxAmp * lyr.mul * env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (style === 'matrix') {
      const cols = Math.min(48, Math.max(16, Math.round(count * 0.65)));
      const rows = 14;
      const gapX = Math.max(4, Math.round(spanW / cols * 0.24));
      const cellW = Math.max(5, (spanW - gapX * (cols - 1)) / cols);
      const totalH = minDim * 0.44;
      const gapY = 4;
      const cellH = Math.max(4, (totalH - gapY * (rows - 1)) / rows);
      const topY = cy - totalH * 0.5;
      for (let c = 0; c < cols; c++) {
        const vIdx = Math.min(count - 1, Math.floor((c / cols) * count));
        const lit = Math.round(vals[vIdx] * rows);
        const x = padX + c * (cellW + gapX);
        for (let r = 0; r < rows; r++) {
          const y = topY + (rows - 1 - r) * (cellH + gapY);
          const isLit = r < lit;
          if (isLit) {
            ctx.fillStyle = r >= rows - 2 ? '#ef4444' : (r >= rows - 5 ? '#f59e0b' : fg);
            ctx.globalAlpha = 0.94;
          } else {
            ctx.fillStyle = hexToRgba(fg, 0.12);
            ctx.globalAlpha = 1;
          }
          ctx.beginPath();
          ctx.roundRect(x, y, cellW, cellH, 2.5);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    // Text overlay (reset shadow so typography stays crisp)
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    if (hasText) {
      ctx.textAlign = 'center';
      const baseTextY = h * (style === 'circle' ? 0.8 : 0.78);
      if (title) {
        ctx.fillStyle = fg;
        ctx.font = `700 ${Math.round(minDim * 0.048)}px "Bricolage Grotesque", "Inter", sans-serif`;
        ctx.fillText(title, w / 2, baseTextY, w * 0.84);
      }
      if (artist) {
        ctx.fillStyle = hexToRgba(fg, 0.62);
        ctx.font = `500 ${Math.round(minDim * 0.028)}px "Inter", sans-serif`;
        ctx.fillText(artist, w / 2, baseTextY + minDim * 0.046, w * 0.8);
      }
    }

    // Progress bar
    if (els.showProg.checked && state.buffer && state.buffer.duration > 0) {
      const frac = Math.max(0, Math.min(1, pos / state.buffer.duration));
      const py = h - Math.round(minDim * 0.055);
      const barH = Math.max(4, Math.round(minDim * 0.007));
      ctx.fillStyle = hexToRgba(fg, 0.16);
      ctx.beginPath();
      ctx.roundRect(padX, py, spanW, barH, barH);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(padX, py, Math.max(barH, spanW * frac), barH, barH);
      ctx.fill();
    }
  }

  function stopPlayback(reset = false) {
    if (srcNode) {
      try { srcNode.onended = null; srcNode.stop(); srcNode.disconnect(); } catch {}
      srcNode = null;
    }
    if (state.playing && !reset && audioCtx) {
      state.offset = Math.min(state.buffer ? state.buffer.duration : 0, state.offset + (audioCtx.currentTime - state.startedAt));
    }
    if (reset) state.offset = 0;
    state.playing = false;
    cancelAnimationFrame(visRaf);
    els.playIcon.textContent = 'play_arrow';
    els.playLbl.textContent = 'Play';
    if (state.buffer) {
      els.scrub.value = String(state.offset);
      els.timeReadout.textContent = `${fmtTime(state.offset)} / ${fmtTime(state.buffer.duration)}`;
    }
    drawVisualizerFrame(null, null, state.offset);
  }

  function startPlayback(fromOffset = state.offset, connectRecordDest = false) {
    if (!state.buffer) return;
    stopPlayback(false);
    const ctx = ensureAudioCtx();
    if (fromOffset >= state.buffer.duration - 0.05) fromOffset = 0;
    state.offset = Math.max(0, fromOffset);

    srcNode = ctx.createBufferSource();
    srcNode.buffer = state.buffer;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.78;

    srcNode.connect(analyser);
    analyser.connect(ctx.destination);
    if (connectRecordDest) {
      mediaDest = ctx.createMediaStreamDestination();
      analyser.connect(mediaDest);
    } else {
      mediaDest = null;
    }

    state.startedAt = ctx.currentTime;
    state.playing = true;
    els.playIcon.textContent = 'pause';
    els.playLbl.textContent = 'Pause';

    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const timeData = new Uint8Array(analyser.fftSize);

    const tick = () => {
      if (!state.playing) return;
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);
      const pos = currentPos();
      drawVisualizerFrame(freqData, timeData, pos);
      els.scrub.value = String(pos);
      els.timeReadout.textContent = `${fmtTime(pos)} / ${fmtTime(state.buffer.duration)}`;
      if (state.recording) {
        const frac = state.buffer.duration > 0 ? pos / state.buffer.duration : 0;
        setVisProg(`Recording visualizer (${fmtTime(pos)} / ${fmtTime(state.buffer.duration)})…`, frac * (state.videoFmt === 'mp4' ? 0.72 : 0.96));
      }
      visRaf = requestAnimationFrame(tick);
    };

    srcNode.onended = () => {
      if (state.recording && recorder && recorder.state === 'recording') {
        recorder.stop();
      }
      stopPlayback(true);
    };

    srcNode.start(0, state.offset);
    visRaf = requestAnimationFrame(tick);
  }

  function pickRecorderMime(wantMp4) {
    const candidates = wantMp4
      ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    for (const m of candidates) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
    }
    return '';
  }

  async function handleRenderVideo() {
    if (!state.buffer || state.busy || state.recording) return;
    if (!els.visCanvas.captureStream || !window.MediaRecorder) {
      toast('MediaRecorder / Canvas capture is not supported in this browser.', true);
      return;
    }

    state.busy = true;
    state.recording = true;
    state.cancelled = false;
    els.renderBtn.disabled = true;

    const wantMp4 = state.videoFmt === 'mp4';
    const mime = pickRecorderMime(wantMp4);
    const nativeMp4 = wantMp4 && mime.startsWith('video/mp4');

    try {
      startPlayback(0, true);
      const canvasStream = els.visCanvas.captureStream(30);
      const combined = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...mediaDest.stream.getAudioTracks()
      ]);

      const chunks = [];
      recorder = new MediaRecorder(combined, mime ? { mimeType: mime, videoBitsPerSecond: 4500000 } : undefined);
      const stoppedPromise = new Promise(resolve => {
        recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
        recorder.onstop = resolve;
      });
      recorder.start(250);
      setVisProg('Recording reactive visualizer…', 0.02);

      await stoppedPromise;
      state.recording = false;
      combined.getTracks().forEach(t => t.stop());

      if (state.cancelled) {
        els.visProgCard.hidden = true;
        toast('Render cancelled');
        return;
      }

      const rawBlob = new Blob(chunks, { type: mime || 'video/webm' });

      if (wantMp4 && !nativeMp4) {
        setVisProg('Converting WebM recording to MP4 via FFmpeg.wasm…', 0.75);
        const ff = await window.HeliumFFmpeg.getFFmpeg({
          onStatus: s => setVisProg(s, 0.76),
          onProgress: p => setVisProg('Transcoding MP4…', 0.76 + p * 0.22)
        });
        await window.HeliumFFmpeg.writeFile(ff, 'vis_in.webm', rawBlob);
        await ff.exec([
          '-y', '-i', 'vis_in.webm',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22',
          '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
          '-movflags', '+faststart', 'vis_out.mp4'
        ]);
        const data = await ff.readFile('vis_out.mp4');
        await window.HeliumFFmpeg.safeDelete(ff, 'vis_in.webm');
        await window.HeliumFFmpeg.safeDelete(ff, 'vis_out.mp4');
        const mp4Blob = new Blob([data.buffer], { type: 'video/mp4' });
        saveBlob(mp4Blob, `${baseName(state.file.name)}-visualizer.mp4`);
        toast(`Saved MP4 visualizer (${fmtBytes(mp4Blob.size)})`);
      } else {
        const ext = nativeMp4 ? 'mp4' : 'webm';
        saveBlob(rawBlob, `${baseName(state.file.name)}-visualizer.${ext}`);
        toast(`Saved ${ext.toUpperCase()} visualizer (${fmtBytes(rawBlob.size)})`);
      }
      setVisProg('Export complete', 1);
      setTimeout(() => { els.visProgCard.hidden = true; }, 1800);
    } catch (err) {
      console.error(err);
      els.visProgCard.hidden = true;
      toast(`Render failed: ${err.message}`, true);
    } finally {
      state.recording = false;
      state.busy = false;
      els.renderBtn.disabled = false;
    }
  }

  async function loadFile(file) {
    if (!file) return;
    stopPlayback(true);
    try {
      toast('Loading media locally…');
      const arr = await file.arrayBuffer();
      const ctx = ensureAudioCtx();
      const buffer = await ctx.decodeAudioData(arr.slice(0));
      state.file = file;
      state.buffer = buffer;
      state.offset = 0;

      els.filePill.hidden = false;
      els.filePill.innerHTML = `<span class="ms sm">audiotrack</span><span></span>`;
      els.filePill.lastChild.textContent = file.name;

      els.exMetaPill.textContent = `${buffer.sampleRate} Hz · ${buffer.numberOfChannels} ch`;
      els.exSizePill.textContent = fmtBytes(file.size);
      els.exDur.textContent = fmtTime(buffer.duration);
      els.exSr.textContent = `${buffer.sampleRate} Hz`;
      els.exWavEst.textContent = fmtBytes(buffer.length * buffer.numberOfChannels * 2 + 44);

      els.scrub.max = String(buffer.duration);
      els.scrub.value = '0';
      els.timeReadout.textContent = `0:00.0 / ${fmtTime(buffer.duration)}`;
      if (!els.title.value.trim()) els.title.value = baseName(file.name);

      computePeaks(buffer);
      els.dropCard.hidden = true;
      setMode(state.mode);
      toast('Loaded - extract audio or render a visualizer');
    } catch (err) {
      console.error(err);
      toast('Could not decode audio from that file.', true);
    }
  }

  // Wiring
  els.tabExtract.onclick = () => setMode('extract');
  els.tabVisual.onclick = () => setMode('visual');
  wireDropzone(els.drop, els.fileInput, files => loadFile(files[0]));
  els.pickBtn.onclick = () => els.fileInput.click();
  HeliumDemo.bindDemoButton(document.getElementById('wfDemoBtn'), () => loadFile(HeliumDemo.makeAudioFile({ name: 'helium-demo-wave.wav', withNoiseFloor: false })), 'Loading demo…');
  els.exReplaceBtn.onclick = () => els.fileInput.click();
  els.visReplaceBtn.onclick = () => els.fileInput.click();

  document.querySelectorAll('.wf-ex-fmt').forEach(btn => {
    btn.onclick = () => {
      state.extractFmt = btn.dataset.fmt;
      document.querySelectorAll('.wf-ex-fmt').forEach(b => b.classList.toggle('active', b === btn));
      const isWav = state.extractFmt === 'wav';
      els.exBitrateField.hidden = isWav;
      els.extractBtnLbl.textContent = isWav ? 'Extract 16-bit WAV' : `Extract ${state.extractFmt.toUpperCase()}`;
      els.exHint.textContent = isWav
        ? 'WAV extraction decodes directly in the browser for instant zero-download speed.'
        : `${state.extractFmt.toUpperCase()} extraction runs locally via FFmpeg.wasm (-vn audio stream extract).`;
    };
  });
  els.extractBtn.onclick = handleExtract;

  els.playBtn.onclick = () => state.playing ? stopPlayback(false) : startPlayback(state.offset, false);
  els.stopBtn.onclick = () => stopPlayback(true);
  els.scrub.oninput = () => {
    const t = Number(els.scrub.value);
    state.offset = t;
    if (state.playing) startPlayback(t, false);
    else {
      els.timeReadout.textContent = `${fmtTime(t)} / ${fmtTime(state.buffer ? state.buffer.duration : 0)}`;
      drawVisualizerFrame(null, null, t);
    }
  };

  els.style.onchange = () => {
    els.visStylePill.textContent = els.style.options[els.style.selectedIndex].text;
    if (!state.playing) drawVisualizerFrame(null, null, currentPos());
  };
  document.querySelectorAll('.wf-aspect-btn').forEach(btn => {
    btn.onclick = () => {
      state.aspect = btn.dataset.aspect;
      document.querySelectorAll('.wf-aspect-btn').forEach(b => b.classList.toggle('active', b === btn));
      const { w, h } = ASPECTS[state.aspect];
      els.visResPill.textContent = `${w} × ${h}`;
      if (!state.playing) drawVisualizerFrame(null, null, currentPos());
    };
  });
  els.fgColor.oninput = () => {
    els.fgHex.textContent = els.fgColor.value.toUpperCase();
    if (!state.playing) drawVisualizerFrame(null, null, currentPos());
  };
  els.bgColor.oninput = () => {
    els.bgHex.textContent = els.bgColor.value.toUpperCase();
    if (!state.playing) drawVisualizerFrame(null, null, currentPos());
  };
  document.querySelectorAll('.wf-swatch').forEach(sw => {
    sw.onclick = () => {
      els.fgColor.value = sw.dataset.fg;
      els.bgColor.value = sw.dataset.bg;
      els.fgHex.textContent = sw.dataset.fg.toUpperCase();
      els.bgHex.textContent = sw.dataset.bg.toUpperCase();
      if (!state.playing) drawVisualizerFrame(null, null, currentPos());
    };
  });
  [els.title, els.artist].forEach(inp => inp.addEventListener('input', () => {
    if (!state.playing) drawVisualizerFrame(null, null, currentPos());
  }));
  els.showProg.onchange = () => {
    if (!state.playing) drawVisualizerFrame(null, null, currentPos());
  };
  const wfNoBgEl = document.getElementById('wfNoBg');
  function syncBgStyleButtons(style) {
    if (!els.bgStyleGrid) return;
    els.bgStyleGrid.querySelectorAll('.wf-bg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.bgstyle === style);
    });
  }
  function applyBgStyle(style) {
    state.bgStyle = style;
    const isTransparent = style === 'transparent';
    if (wfNoBgEl) wfNoBgEl.checked = isTransparent;
    const stage = els.visCanvas?.parentElement;
    if (stage) {
      stage.style.background = isTransparent
        ? 'repeating-conic-gradient(#171717 0% 25%, #090909 0% 50%) 50% / 18px 18px'
        : '';
    }
    if (isTransparent && state.videoFmt === 'mp4') {
      const wBtn = document.querySelector('.wf-vfmt-btn[data-vfmt="webm"]');
      if (wBtn) wBtn.click();
      toast('Switched to WebM for transparent alpha export');
    }
    syncBgStyleButtons(style);
    if (!state.playing) drawVisualizerFrame(null, null, currentPos());
  }
  if (els.bgStyleGrid) {
    els.bgStyleGrid.querySelectorAll('.wf-bg-btn').forEach(btn => {
      btn.onclick = () => applyBgStyle(btn.dataset.bgstyle);
    });
  }
  if (wfNoBgEl) {
    wfNoBgEl.onchange = () => applyBgStyle(wfNoBgEl.checked ? 'transparent' : 'obsidian');
  }
  if (els.glowRange) {
    els.glowRange.oninput = () => {
      state.glow = Number(els.glowRange.value) || 0;
      if (els.glowVal) els.glowVal.textContent = `${state.glow}%`;
      if (!state.playing) drawVisualizerFrame(null, null, currentPos());
    };
  }
  if (els.barCountRange) {
    els.barCountRange.oninput = () => {
      state.barCount = Number(els.barCountRange.value) || 64;
      if (els.barCountVal) els.barCountVal.textContent = `${state.barCount} bars`;
      if (!state.playing) drawVisualizerFrame(null, null, currentPos());
    };
  }
  if (els.smoothRange) {
    els.smoothRange.oninput = () => {
      state.smoothing = Number(els.smoothRange.value) || 0.84;
      if (els.smoothVal) els.smoothVal.textContent = state.smoothing.toFixed(2);
      if (analyser) analyser.smoothingTimeConstant = Math.min(0.95, Math.max(0.4, state.smoothing));
    };
  }

  document.querySelectorAll('.wf-vfmt-btn').forEach(btn => {
    btn.onclick = () => {
      state.videoFmt = btn.dataset.vfmt;
      document.querySelectorAll('.wf-vfmt-btn').forEach(b => b.classList.toggle('active', b === btn));
      els.renderLbl.textContent = `Export Visualizer (${state.videoFmt.toUpperCase()})`;
    };
  });

  els.renderBtn.onclick = handleRenderVideo;
  els.cancelExportBtn.onclick = () => {
    state.cancelled = true;
    if (recorder && recorder.state === 'recording') recorder.stop();
    stopPlayback(true);
  };

  window.addEventListener('resize', () => {
    if (state.file && state.mode === 'extract') drawExtractWaveform();
  });

  const wfMirrorEl = document.getElementById('wfMirror');
  if (wfMirrorEl) {
    wfMirrorEl.onchange = () => {
      if (!state.playing) drawVisualizerFrame(null, null, currentPos());
    };
  }

  if (window.HeliumAI) {
    window.HeliumAI.init('waveform', {
      slug: '/waveform',
      apply(cfg) {
        if (!cfg || typeof cfg !== 'object') return;
        if (cfg.mode === 'extract' || cfg.mode === 'visual') setMode(cfg.mode);
        const stAlias = { circular: 'radial', spectrum: 'studio', neon: 'ribbon', led: 'matrix' };
        const st = stAlias[cfg.style] || cfg.style;
        if (st && [...els.style.options].some(o => o.value === st)) {
          els.style.value = st;
          els.visStylePill.textContent = els.style.options[els.style.selectedIndex].text;
        }
        if (cfg.aspect && ASPECTS[cfg.aspect]) {
          state.aspect = cfg.aspect;
          document.querySelectorAll('.wf-aspect-btn').forEach(b => b.classList.toggle('active', b.dataset.aspect === cfg.aspect));
          const { w, h } = ASPECTS[state.aspect];
          els.visResPill.textContent = `${w} × ${h}`;
        }
        const fg = cfg.fg || cfg.color;
        if (typeof fg === 'string' && /^#[0-9a-f]{6}$/i.test(fg)) {
          els.fgColor.value = fg;
          els.fgHex.textContent = fg.toUpperCase();
        }
        if (typeof cfg.bg === 'string' && /^#[0-9a-f]{6}$/i.test(cfg.bg)) {
          els.bgColor.value = cfg.bg;
          els.bgHex.textContent = cfg.bg.toUpperCase();
        }
        if (cfg.bgStyle) applyBgStyle(cfg.bgStyle);
        if (typeof cfg.transparent === 'boolean' || typeof cfg.noBg === 'boolean') {
          applyBgStyle((cfg.transparent ?? cfg.noBg) ? 'transparent' : 'obsidian');
        }
        if (typeof cfg.title === 'string') els.title.value = cfg.title;
        if (typeof cfg.artist === 'string') els.artist.value = cfg.artist;
        if (typeof cfg.mirror === 'boolean' && wfMirrorEl) wfMirrorEl.checked = cfg.mirror;
        if (typeof cfg.showProg === 'boolean') els.showProg.checked = cfg.showProg;
        if (cfg.barCount != null && isFinite(Number(cfg.barCount))) {
          state.barCount = Math.max(24, Math.min(96, Math.round(Number(cfg.barCount))));
          if (els.barCountRange) els.barCountRange.value = String(state.barCount);
          if (els.barCountVal) els.barCountVal.textContent = `${state.barCount} bars`;
        }
        if (cfg.glow != null && isFinite(Number(cfg.glow))) {
          state.glow = Math.max(0, Math.min(100, Math.round(Number(cfg.glow))));
          if (els.glowRange) els.glowRange.value = String(state.glow);
          if (els.glowVal) els.glowVal.textContent = `${state.glow}%`;
        }
        if (cfg.smoothing != null && isFinite(Number(cfg.smoothing))) {
          state.smoothing = Math.max(0.4, Math.min(0.95, Number(cfg.smoothing)));
          if (els.smoothRange) els.smoothRange.value = String(state.smoothing);
          if (els.smoothVal) els.smoothVal.textContent = state.smoothing.toFixed(2);
        }
        if (!state.playing) drawVisualizerFrame(null, null, currentPos());
      },
      capture() {
        return {
          mode: state.mode,
          style: els.style.value,
          aspect: state.aspect,
          color: els.fgColor.value,
          bg: els.bgColor.value,
          bgStyle: state.bgStyle,
          transparent: state.bgStyle === 'transparent',
          title: els.title.value,
          artist: els.artist.value,
          barCount: state.barCount,
          glow: state.glow,
          smoothing: state.smoothing,
          mirror: Boolean(wfMirrorEl?.checked),
          showProg: Boolean(els.showProg.checked)
        };
      },
      describe(s) {
        return `Waveform Visualizer (${s.style}, ${s.aspect}, ${s.barCount} bars, color ${s.color}, bg ${s.transparent ? 'transparent' : s.bgStyle})`;
      }
    });
  }
})();
