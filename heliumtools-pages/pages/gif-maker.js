(() => {
  'use strict';

  // Compatibility shim: @ffmpeg/ffmpeg 0.12.10 spawns its worker from the CDN URL
  // it was imported from, and browsers refuse to construct a Worker from a
  // cross-origin script. Route cross-origin *module* workers through a tiny
  // same-origin Blob loader (CORS-enabled module imports still resolve against
  // the CDN), so FFmpeg.wasm works from this origin. Same-origin and classic
  // workers are passed straight through to the native Worker constructor.
  (function allowCrossOriginModuleWorkers() {
    const NativeWorker = window.Worker;
    if (!NativeWorker || NativeWorker.__heliumPatched) return;
    function HeliumWorker(url, options) {
      try {
        const abs = new URL(String(url), document.baseURI);
        if (options && options.type === 'module' && abs.origin !== location.origin) {
          const loader = URL.createObjectURL(new Blob([`import ${JSON.stringify(abs.href)};`], { type: 'text/javascript' }));
          return new NativeWorker(loader, options);
        }
      } catch { /* fall through to the native constructor */ }
      return new NativeWorker(url, options);
    }
    HeliumWorker.prototype = NativeWorker.prototype;
    Object.setPrototypeOf(HeliumWorker, NativeWorker);
    HeliumWorker.__heliumPatched = true;
    window.Worker = HeliumWorker;
  })();

  HeliumShell.mountShell({
    activeId: 'gif-maker',
    title: 'GIF Maker',
    subtitle: 'Turn a video clip into a palette-optimized GIF - 100% local'
  });

  const $ = id => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const shortText = (s, n) => {
    const str = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return str.length > n ? str.slice(0, n - 1) + '…' : str;
  };
  // FFmpeg.wasm rejects with plain strings (not Error objects) when the engine
  // or a codec fails, so normalize anything thrown into a readable message.
  const errText = (err, fallback) => {
    let msg = '';
    if (typeof err === 'string') msg = err.trim();
    else if (err && typeof err.message === 'string') msg = err.message.trim();
    else if (err != null) msg = String(err).trim();
    if (!msg || msg === '[object Object]') return fallback;
    if (/memory access out of bounds|RuntimeError|unreachable/i.test(msg)) {
      return `${msg} - reload the page to restart the media engine.`;
    }
    return msg;
  };
  const fmtSec = HeliumShell.fmtTime;

  const MIN_RANGE = 0.1;
  const WIDTHS = [128, 320, 480, 640, 800];
  const MODES = {
    forward:   { label: 'Forward',   hint: 'Start → End' },
    reverse:   { label: 'Reverse',   hint: 'End → Start' },
    boomerang: { label: 'Boomerang', hint: 'Forward + reverse' }
  };
  const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'm4v', 'avi', 'ogv', 'mpg', 'mpeg', '3gp', 'ts', 'flv', 'wmv']);

  const state = {
    file: null, name: '', base: 'clip', ext: 'mp4', size: 0,
    url: '', duration: 0, srcW: 0, srcH: 0,
    start: 0, end: 0,
    outW: 480, fps: 15, mode: 'forward',
    dither: true, colors: 256, preset: '',
    loading: false, busy: false,
    scrubbing: false, pendingSeek: null, pendingPlay: false,
    resultUrl: '', resultBlob: null, resultName: ''
  };

  // DOM references
  const dropCard = $('dropCard');
  const dropZone = $('dropZone');
  const pickBtn = $('pickBtn');
  const fileInput = $('fileInput');
  const workspace = $('workspace');
  const activeName = $('activeName');
  const activeMeta = $('activeMeta');
  const changeBtn = $('changeBtn');
  const stageBadgeText = $('stageBadgeText');
  const previewEl = $('previewEl');
  const playBtn = $('playBtn');
  const playIcon = $('playIcon');
  const curTime = $('curTime');
  const durTime = $('durTime');
  const loopPill = $('loopPill');
  const scrubRange = $('scrubRange');
  const startRange = $('startRange');
  const startVal = $('startVal');
  const endRange = $('endRange');
  const endVal = $('endVal');
  const selDurPill = $('selDurPill');
  const setStartBtn = $('setStartBtn');
  const setEndBtn = $('setEndBtn');
  const fullBtn = $('fullBtn');
  const resultCard = $('resultCard');
  const resImg = $('resImg');
  const resFile = $('resFile');
  const resStats = $('resStats');
  const downloadBtn = $('downloadBtn');
  const downloadLabel = $('downloadLabel');
  const widthSeg = $('widthSeg');
  const widthButtons = Array.from(widthSeg.querySelectorAll('button'));
  const widthHint = $('widthHint');
  const fpsRange = $('fpsRange');
  const fpsVal = $('fpsVal');
  const modeSeg = $('modeSeg');
  const modeButtons = Array.from(modeSeg.querySelectorAll('button'));
  const modeHint = $('modeHint');
  const sumStart = $('sumStart');
  const sumEnd = $('sumEnd');
  const sumDur = $('sumDur');
  const sumFrames = $('sumFrames');
  const sumNote = $('sumNote');
  const sumNoteText = $('sumNoteText');
  const exportBtn = $('exportBtn');
  const exportLabel = $('exportLabel');
  const progBox = $('progBox');
  const progLabel = $('progLabel');
  const progPct = $('progPct');
  const progFill = $('progFill');
  const errBox = $('errBox');
  const presetStrip = $('presetStrip');
  const presetHint = $('presetHint');
  const presetBtns = presetStrip ? Array.from(presetStrip.querySelectorAll('[data-preset]')) : [];
  const colorsSeg = $('colorsSeg');
  const colorsButtons = colorsSeg ? Array.from(colorsSeg.querySelectorAll('button')) : [];
  const colorsVal = $('colorsVal');
  const ditherToggle = $('ditherToggle');
  const sumColors = $('sumColors');
  const sumDither = $('sumDither');

  let progHideTimer = 0;
  let pendingAiState = null;

  // ---------- Progress & error helpers ----------
  function setProgress(pct, label) {
    const p = clamp(Math.round(Number(pct) || 0), 0, 100);
    progFill.style.width = `${p}%`;
    progPct.textContent = `${p}%`;
    if (label) progLabel.textContent = label;
  }
  function showProgress(pct, label) {
    clearTimeout(progHideTimer);
    progBox.hidden = false;
    setProgress(pct, label);
  }
  function hideProgressSoon(ms = 1200) {
    clearTimeout(progHideTimer);
    progHideTimer = setTimeout(() => { if (!state.busy) progBox.hidden = true; }, ms);
  }
  function showError(msg) {
    errBox.textContent = msg;
    errBox.hidden = false;
  }
  function extractFFmpegError(logs) {
    for (let i = logs.length - 1; i >= 0; i--) {
      const line = String(logs[i] || '').trim();
      if (!line) continue;
      if (/error|invalid|unable|failed|not found|no such file|matches no streams|unknown encoder|does not contain|conversion failed/i.test(line)) {
        return shortText(line.replace(/^\[[^\]]+\]\s*/, ''), 190);
      }
    }
    for (let i = logs.length - 1; i >= 0; i--) {
      const line = String(logs[i] || '').trim();
      if (line) return shortText(line, 190);
    }
    return '';
  }

  // ---------- Model helpers ----------
  function selDur() {
    return Math.max(0, state.end - state.start);
  }
  function minRangeNow() {
    return Math.min(MIN_RANGE, Math.max(0.001, state.duration));
  }
  function frameCount() {
    if (!state.duration) return 0;
    const baseFrames = Math.max(1, Math.round(selDur() * state.fps));
    return baseFrames * (state.mode === 'boomerang' ? 2 : 1);
  }
  function estOutHeight() {
    if (!state.srcW || !state.srcH) return 0;
    const h = state.srcH * (state.outW / state.srcW);
    return Math.max(2, Math.round(h / 2) * 2);
  }
  function isFullRange() {
    return state.start <= 0.0005 && state.end >= state.duration - 0.0005;
  }
  function controlsLocked() {
    return state.busy || state.loading;
  }
  function buildTrack() {
    const dur = Math.max(0.001, state.duration || 0);
    const a = clamp((state.start / dur) * 100, 0, 100);
    const b = clamp((state.end / dur) * 100, 0, 100);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const base = isLight ? 'rgba(15,23,42,0.2)' : 'rgba(255,255,255,0.16)';
    const fill = isLight ? '#4050d0' : '#ffffff';
    return `linear-gradient(to right, ${base} 0%, ${base} ${a}%, ${fill} ${a}%, ${fill} ${b}%, ${base} ${b}%, ${base} 100%)`;
  }

  // ---------- Result card ----------
  function clearResult() {
    if (state.resultUrl) {
      URL.revokeObjectURL(state.resultUrl);
      state.resultUrl = '';
    }
    state.resultBlob = null;
    state.resultName = '';
    resultCard.hidden = true;
    resImg.removeAttribute('src');
    updateExportState();
  }
  function invalidateResult() {
    if (state.resultBlob || !resultCard.hidden) clearResult();
    else updateExportState();
  }
  function showResult(blob, filename, statsText) {
    if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
    const url = URL.createObjectURL(blob);
    state.resultUrl = url;
    state.resultBlob = blob;
    state.resultName = filename;
    resImg.src = url;
    resFile.textContent = filename;
    resFile.title = filename;
    resStats.textContent = statsText;
    resultCard.hidden = false;
    updateExportState();
  }

  // ---------- Quick GIF presets ----------
  const GIF_PRESETS = {
    'discord-emoji':  { label: 'Discord Emoji 128px',   width: 128, fps: 10, mode: 'forward',   dither: true, colors: 128 },
    'reaction-loop':  { label: 'Reaction Loop 480px',   width: 480, fps: 15, mode: 'forward',   dither: true, colors: 256 },
    'crisp-demo':     { label: 'Crisp Demo 640px',      width: 640, fps: 20, mode: 'forward',   dither: true, colors: 256 },
    'boomerang-loop': { label: 'Boomerang Loop',        width: 480, fps: 15, mode: 'boomerang', dither: true, colors: 256 }
  };
  function normalizeGifPreset(raw) {
    const v = String(raw == null ? '' : raw).toLowerCase().trim().replace(/\s+/g, '-');
    if (!v || v === 'custom' || v === 'none') return '';
    if (GIF_PRESETS[v]) return v;
    if (v.includes('emoji') || v.includes('discord')) return 'discord-emoji';
    if (v.includes('reaction')) return 'reaction-loop';
    if (v.includes('crisp') || v.includes('demo')) return 'crisp-demo';
    if (v.includes('boomerang')) return 'boomerang-loop';
    return '';
  }
  function syncPresetUI() {
    const active = state.preset || '';
    presetBtns.forEach(b => b.classList.toggle('active', b.dataset.preset === active));
    if (presetHint) presetHint.textContent = active && GIF_PRESETS[active] ? GIF_PRESETS[active].label : 'One click';
  }
  function applyGifPreset(rawId, opts) {
    const id = normalizeGifPreset(rawId);
    if (!id || controlsLocked()) return false;
    const p = GIF_PRESETS[id];
    state.outW = p.width;
    state.fps = p.fps;
    state.mode = p.mode;
    state.dither = p.dither;
    state.colors = p.colors;
    state.preset = id;
    fpsRange.value = String(p.fps);
    errBox.hidden = true;
    refreshAllUi();
    invalidateResult();
    if (opts && opts.announce) HeliumShell.toast(`Preset applied: ${p.label}`);
    return true;
  }
  function clearGifPreset() {
    if (state.preset) state.preset = '';
  }

  // ---------- Settings, range & summary UI ----------
  function syncRangeUI() {
    const dur = Math.max(0.001, state.duration || 0);
    const grad = buildTrack();
    [scrubRange, startRange, endRange].forEach(el => el.style.setProperty('--track', grad));
    startRange.value = String(Math.round(clamp(state.start / dur, 0, 1) * 1000));
    endRange.value = String(Math.round(clamp(state.end / dur, 0, 1) * 1000));
    if (startVal.textContent !== fmtSec(state.start)) startVal.textContent = fmtSec(state.start);
    if (endVal.textContent !== fmtSec(state.end)) endVal.textContent = fmtSec(state.end);
    const svt = `${fmtSec(state.start)} of ${fmtSec(state.duration)}`;
    if (startRange.getAttribute('aria-valuetext') !== svt) startRange.setAttribute('aria-valuetext', svt);
    const evt = `${fmtSec(state.end)} of ${fmtSec(state.duration)}`;
    if (endRange.getAttribute('aria-valuetext') !== evt) endRange.setAttribute('aria-valuetext', evt);
    fullBtn.disabled = controlsLocked() || !state.file || isFullRange();
  }

  function updateSummary() {
    const has = Boolean(state.file && state.duration > 0);
    const outH = estOutHeight();
    widthHint.textContent = has && outH ? `${state.outW} × ${outH} px` : `${state.outW} px wide`;
    widthButtons.forEach(b => b.classList.toggle('active', Number(b.dataset.w) === state.outW));
    fpsVal.textContent = `${state.fps} fps`;
    modeButtons.forEach(b => b.classList.toggle('active', b.dataset.mode === state.mode));
    modeHint.textContent = MODES[state.mode].hint;
    colorsButtons.forEach(b => b.classList.toggle('active', Number(b.dataset.colors) === state.colors));
    if (colorsVal) colorsVal.textContent = String(state.colors);
    if (ditherToggle) ditherToggle.checked = Boolean(state.dither);
    if (sumColors) sumColors.textContent = `${state.colors} colors`;
    if (sumDither) sumDither.textContent = state.dither ? 'On' : 'Off';
    syncPresetUI();
    if (!has) {
      sumStart.textContent = '-';
      sumEnd.textContent = '-';
      sumDur.textContent = '-';
      sumFrames.textContent = '-';
      selDurPill.textContent = '0:00.0 selected';
      sumNote.hidden = true;
      return;
    }
    const d = selDur();
    const frames = frameCount();
    const loopDur = d * (state.mode === 'boomerang' ? 2 : 1);
    sumStart.textContent = fmtSec(state.start);
    sumEnd.textContent = fmtSec(state.end);
    sumDur.textContent = fmtSec(d);
    sumFrames.textContent = `≈ ${frames}`;
    selDurPill.textContent = `${fmtSec(d)} selected`;
    const notes = [];
    if (state.mode === 'boomerang') {
      notes.push(`Boomerang doubles the selection: about ${frames} frames over ${fmtSec(loopDur)} (forward, then reverse).`);
    } else if (state.mode === 'reverse') {
      notes.push('Reverse plays the selected range backward, frame by frame.');
    }
    if (frames > 500) {
      notes.push('That is a lot of frames - rendering may take a while and use significant memory. Try a shorter range, a lower FPS, or a smaller width.');
    }
    sumNote.hidden = notes.length === 0;
    sumNoteText.textContent = notes.join(' ');
  }

  function updateExportState() {
    const locked = controlsLocked();
    const has = Boolean(state.file && state.duration > 0);
    exportBtn.disabled = locked || !has;
    exportLabel.textContent = state.busy ? 'Rendering GIF…' : 'Create GIF';
    downloadBtn.disabled = state.busy || !state.resultBlob;
    changeBtn.disabled = locked;
    playBtn.disabled = locked || !has;
    scrubRange.disabled = locked || !has;
    startRange.disabled = locked || !has;
    endRange.disabled = locked || !has;
    setStartBtn.disabled = locked || !has;
    setEndBtn.disabled = locked || !has;
    fullBtn.disabled = locked || !has || isFullRange();
    fpsRange.disabled = locked;
    widthButtons.forEach(b => { b.disabled = locked; });
    modeButtons.forEach(b => { b.disabled = locked; });
    colorsButtons.forEach(b => { b.disabled = locked; });
    presetBtns.forEach(b => { b.disabled = locked; });
    if (ditherToggle) ditherToggle.disabled = locked;
  }

  function refreshAllUi() {
    updateSummary();
    syncRangeUI();
    updateExportState();
  }

  // ---------- Settings interactions ----------
  function setOutWidth(w) {
    if (controlsLocked()) return;
    if (!WIDTHS.includes(w) || w === state.outW) return;
    clearGifPreset();
    state.outW = w;
    errBox.hidden = true;
    updateSummary();
    invalidateResult();
  }
  widthButtons.forEach(b => b.addEventListener('click', () => setOutWidth(Number(b.dataset.w))));

  fpsRange.addEventListener('input', () => {
    if (controlsLocked()) return;
    state.fps = clamp(Math.round(Number(fpsRange.value) || 15), 8, 24);
    clearGifPreset();
    errBox.hidden = true;
    updateSummary();
    invalidateResult();
  });

  function setMode(mode) {
    if (controlsLocked()) return;
    if (!MODES[mode] || mode === state.mode) return;
    clearGifPreset();
    state.mode = mode;
    errBox.hidden = true;
    updateSummary();
    invalidateResult();
  }
  modeButtons.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

  colorsButtons.forEach(b => b.addEventListener('click', () => {
    if (controlsLocked()) return;
    const c = Number(b.dataset.colors) === 128 ? 128 : 256;
    if (c === state.colors) return;
    clearGifPreset();
    state.colors = c;
    errBox.hidden = true;
    updateSummary();
    invalidateResult();
  }));

  if (ditherToggle) ditherToggle.addEventListener('change', () => {
    if (controlsLocked()) return;
    clearGifPreset();
    state.dither = Boolean(ditherToggle.checked);
    errBox.hidden = true;
    updateSummary();
    invalidateResult();
  });

  // ---------- Selection range & preview transport ----------
  function pausePreview() {
    try { previewEl.pause(); } catch {}
  }
  function seekPreview(t) {
    if (!state.file) return;
    t = clamp(Number(t) || 0, 0, Math.max(0, state.duration - 0.01));
    if (previewEl.readyState < 1 || state.pendingSeek != null) {
      state.pendingSeek = t;
    } else {
      try { previewEl.currentTime = t; } catch { state.pendingSeek = t; }
    }
    updateTransport(t);
  }

  function applyStart(t, opts) {
    if (!state.file || controlsLocked()) return;
    const minR = minRangeNow();
    const maxStart = Math.max(0, state.end - minR);
    state.start = clamp(Number(t) || 0, 0, maxStart);
    errBox.hidden = true;
    updateSummary();
    syncRangeUI();
    invalidateResult();
    if (!opts || opts.seek !== false) {
      pausePreview();
      seekPreview(state.start);
    }
  }

  function applyEnd(t, opts) {
    if (!state.file || controlsLocked()) return;
    const minR = minRangeNow();
    const minEnd = Math.min(state.duration, state.start + minR);
    state.end = clamp(Number(t) || 0, minEnd, state.duration);
    errBox.hidden = true;
    updateSummary();
    syncRangeUI();
    invalidateResult();
    if (!opts || opts.seek !== false) {
      pausePreview();
      seekPreview(Math.max(state.start, state.end - 0.03));
    }
  }

  startRange.addEventListener('input', () => {
    if (!state.file || controlsLocked()) return;
    const dur = Math.max(0.001, state.duration);
    const minR = minRangeNow();
    const maxStart = Math.max(0, state.end - minR);
    const t = (clamp(Number(startRange.value) || 0, 0, 1000) / 1000) * dur;
    applyStart(Math.min(t, maxStart));
  });

  endRange.addEventListener('input', () => {
    if (!state.file || controlsLocked()) return;
    const dur = Math.max(0.001, state.duration);
    const minR = minRangeNow();
    const minEnd = Math.min(state.duration, state.start + minR);
    const t = (clamp(Number(endRange.value) || 0, 0, 1000) / 1000) * dur;
    applyEnd(Math.max(t, minEnd));
  });

  setStartBtn.addEventListener('click', () => {
    if (!state.file || controlsLocked()) return;
    const cur = state.pendingSeek != null ? state.pendingSeek : (previewEl.currentTime || 0);
    const minR = minRangeNow();
    const maxStart = Math.max(0, state.end - minR);
    if (cur > maxStart + 1e-6) HeliumShell.toast('Start kept just before the End point.');
    applyStart(Math.min(cur, maxStart));
  });

  setEndBtn.addEventListener('click', () => {
    if (!state.file || controlsLocked()) return;
    const cur = state.pendingSeek != null ? state.pendingSeek : (previewEl.currentTime || 0);
    const minR = minRangeNow();
    const minEnd = Math.min(state.duration, state.start + minR);
    if (cur < minEnd - 1e-6) {
      HeliumShell.toast('End kept just after the Start point.');
      applyEnd(minEnd);
    } else {
      applyEnd(cur, { seek: false });
    }
  });

  fullBtn.addEventListener('click', () => {
    if (!state.file || controlsLocked()) return;
    state.start = 0;
    state.end = state.duration;
    errBox.hidden = true;
    updateSummary();
    syncRangeUI();
    invalidateResult();
    pausePreview();
    seekPreview(0);
    HeliumShell.toast('Selection reset to the full video');
  });

  // ---------- Preview transport ----------
  let lastPlayState = null;

  function updateTransport(forceT) {
    if (!state.file) return;
    const playing = !previewEl.paused && !previewEl.ended;
    if (playing !== lastPlayState) {
      lastPlayState = playing;
      playIcon.textContent = playing ? 'pause' : 'play_arrow';
      playBtn.setAttribute('aria-label', playing ? 'Pause selection preview' : 'Play selection preview');
      stageBadgeText.textContent = playing ? 'Playing selection' : 'Selection preview';
      loopPill.classList.toggle('is-looping', playing);
    }
    const dur = Math.max(0.001, state.duration || 0);
    const t = clamp(typeof forceT === 'number' ? forceT : (previewEl.currentTime || 0), 0, state.duration || 0);
    const ct = fmtSec(t);
    if (curTime.textContent !== ct) curTime.textContent = ct;
    const dt = fmtSec(state.duration || 0);
    if (durTime.textContent !== dt) durTime.textContent = dt;
    if (!state.scrubbing) {
      const val = String(Math.round((t / dur) * 1000));
      if (scrubRange.value !== val) scrubRange.value = val;
    }
    const vt = `${fmtSec(t)} of ${fmtSec(state.duration || 0)}`;
    if (scrubRange.getAttribute('aria-valuetext') !== vt) scrubRange.setAttribute('aria-valuetext', vt);
  }

  function togglePlay() {
    if (!state.file || controlsLocked() || playBtn.disabled) return;
    if (previewEl.paused || previewEl.ended) {
      if (previewEl.readyState < 1) {
        state.pendingPlay = true;
        state.pendingSeek = state.start;
        updateTransport(state.start);
        return;
      }
      let t = previewEl.currentTime || 0;
      if (t < state.start - 0.02 || t >= state.end - 0.03) {
        seekPreview(state.start);
        t = state.start;
      }
      const p = previewEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => HeliumShell.toast('Playback could not start in this browser.', true));
      }
    } else {
      previewEl.pause();
    }
  }
  playBtn.addEventListener('click', togglePlay);

  previewEl.addEventListener('loadedmetadata', () => {
    if (!state.file) return;
    let target = state.pendingSeek != null ? state.pendingSeek : state.start;
    state.pendingSeek = null;
    target = clamp(target, 0, Math.max(0, state.duration - 0.01));
    try { previewEl.currentTime = target; } catch {}
    const wantPlay = state.pendingPlay;
    state.pendingPlay = false;
    if (wantPlay) {
      if (target < state.start - 0.02 || target >= state.end - 0.03) {
        target = state.start;
        try { previewEl.currentTime = state.start; } catch {}
      }
      const p = previewEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => HeliumShell.toast('Playback could not start in this browser.', true));
    }
    updateTransport(target);
  });
  previewEl.addEventListener('play', () => updateTransport());
  previewEl.addEventListener('pause', () => updateTransport());
  previewEl.addEventListener('ended', () => {
    if (!state.file) return;
    // The rAF tick normally loops before `ended`; this covers throttled tabs and tiny ranges.
    if (controlsLocked()) { updateTransport(); return; }
    const dur = state.duration || 0;
    if (previewEl.currentTime >= dur - 0.06) {
      try { previewEl.currentTime = state.start; } catch {}
      const p = previewEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      updateTransport();
    }
  });

  scrubRange.addEventListener('pointerdown', () => { state.scrubbing = true; });
  scrubRange.addEventListener('input', () => {
    if (!state.file || controlsLocked()) return;
    state.scrubbing = true;
    pausePreview();
    seekPreview((clamp(Number(scrubRange.value) || 0, 0, 1000) / 1000) * state.duration);
  });
  scrubRange.addEventListener('change', () => { state.scrubbing = false; updateTransport(); });
  window.addEventListener('pointerup', () => {
    if (state.scrubbing) { state.scrubbing = false; updateTransport(); }
  });

  function tick() {
    if (state.file) {
      if (state.pendingSeek != null) {
        updateTransport(state.pendingSeek);
      } else if (previewEl.readyState >= 1) {
        const playing = !previewEl.paused && !previewEl.ended;
        if (playing) {
          const t = previewEl.currentTime || 0;
          if (t >= state.end - 0.012) {
            try { previewEl.currentTime = state.start; } catch {}
          }
        }
        updateTransport();
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---------- Loading a video ----------
  function detectVideo(file) {
    const ext = HeliumFFmpeg.extOf(file.name || '', '');
    const mime = String(file.type || '').toLowerCase();
    if (mime.startsWith('video/') || VIDEO_EXTS.has(ext)) {
      const clean = ext.replace(/[^a-z0-9]/g, '');
      return { ok: true, ext: clean && clean.length <= 5 ? clean : 'mp4' };
    }
    return { ok: false, ext: '' };
  }

  function probeVideo(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const el = document.createElement('video');
      el.preload = 'metadata';
      el.muted = true;
      el.playsInline = true;
      let done = false;
      let outerTimer = 0;
      let innerTimer = 0;
      const cleanup = () => {
        clearTimeout(outerTimer);
        clearTimeout(innerTimer);
        el.removeAttribute('src');
        try { el.load(); } catch {}
      };
      const finish = (ok, payload) => {
        if (done) return;
        done = true;
        cleanup();
        if (ok) resolve({ ...payload, url });
        else { URL.revokeObjectURL(url); reject(payload); }
      };
      const okMeta = () => {
        const d = Number(el.duration);
        if (Number.isFinite(d) && d > 0.01) {
          finish(true, { duration: d, width: el.videoWidth || 0, height: el.videoHeight || 0 });
          return true;
        }
        return false;
      };
      outerTimer = setTimeout(() => finish(false, new Error('Timed out reading the video metadata.')), 15000);
      el.addEventListener('loadedmetadata', () => {
        if (okMeta()) return;
        // Some WebM/MKV files report Infinity until seeked toward the end.
        const onDur = () => { okMeta(); };
        el.addEventListener('durationchange', onDur);
        el.addEventListener('timeupdate', onDur);
        try { el.currentTime = 1e101; } catch { finish(false, new Error('Could not determine the video duration.')); }
        innerTimer = setTimeout(() => finish(false, new Error('Could not determine the video duration.')), 4000);
      });
      el.addEventListener('error', () => finish(false, new Error('This browser could not read that video file.')));
      el.src = url;
      try { el.load(); } catch {}
    });
  }

  async function loadFile(file) {
    if (!file || state.busy || state.loading) return;
    const info = detectVideo(file);
    if (!info.ok) {
      HeliumShell.toast('That file isn’t a video - drop an MP4, WebM, MOV, or MKV clip.', true);
      return;
    }
    const name = file.name || `video.${info.ext}`;
    const base = name.replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'clip';
    state.loading = true;
    errBox.hidden = true;
    updateExportState();
    try {
      const meta = await probeVideo(file);
      // Commit the new video and drop any previous result.
      pausePreview();
      const oldUrl = state.url;
      if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
      state.resultUrl = '';
      state.resultBlob = null;
      state.resultName = '';
      resultCard.hidden = true;
      resImg.removeAttribute('src');

      state.file = file;
      state.name = name;
      state.base = base;
      state.ext = info.ext;
      state.size = file.size;
      state.url = meta.url;
      state.duration = meta.duration;
      state.srcW = meta.width;
      state.srcH = meta.height;
      state.start = 0;
      state.end = meta.duration;
      state.scrubbing = false;
      state.pendingPlay = false;
      state.pendingSeek = 0;
      state.loading = false;
      lastPlayState = null;

      previewEl.src = meta.url;
      try { previewEl.load(); } catch {}
      if (oldUrl) setTimeout(() => { try { URL.revokeObjectURL(oldUrl); } catch {} }, 0);

      dropCard.hidden = true;
      workspace.hidden = false;
      const dims = state.srcW && state.srcH ? `${state.srcW}×${state.srcH} · ` : '';
      activeName.textContent = name;
      activeName.title = name;
      activeMeta.textContent = `${fmtSec(state.duration)} · ${dims}${HeliumShell.fmtBytes(state.size)}`;
      refreshAllUi();
      updateTransport(0);
      if (pendingAiState) { const p = pendingAiState; pendingAiState = null; applyAiState(p, { fromLoad: true }); }
      HeliumShell.toast(`Loaded ${shortText(name, 40)} · ${fmtSec(state.duration)}`);
    } catch (err) {
      state.loading = false;
      updateExportState();
      const msg = errText(err, 'Could not load that video.');
      if (!workspace.hidden) showError(msg);
      HeliumShell.toast(msg, true);
      console.warn('GIF Maker could not load video', file && file.name, err);
    }
  }

  // ---------- FFmpeg GIF command builder ----------
  const S3 = t => (Math.round(clamp(Number(t) || 0, 0, 1e7) * 1000) / 1000).toFixed(3);

  function buildGifGraph(fps, width, mode, dither, colors) {
    const base = `fps=${fps},scale=${width}:-2:flags=lanczos`;
    const maxColors = Number(colors) === 128 ? 128 : 256;
    const palGen = `palettegen=max_colors=${maxColors}`;
    const palUse = dither === false ? 'paletteuse' : 'paletteuse=dither=floyd_steinberg';
    if (mode === 'reverse') {
      return `${base},reverse,split[s0][s1];[s0]${palGen}[p];[s1][p]${palUse}[out]`;
    }
    if (mode === 'boomerang') {
      return `${base},split=2[fw][rv];[rv]reverse[rvr];[fw][rvr]concat=n=2:v=1:a=0[looped];[looped]split[s0][s1];[s0]${palGen}[p];[s1][p]${palUse}[out]`;
    }
    return `${base},split[s0][s1];[s0]${palGen}[p];[s1][p]${palUse}[out]`;
  }

  function buildGifArgs(start, dur, fps, width, mode, inName, outName, dither, colors) {
    return [
      '-y',
      '-ss', S3(start),
      '-t', S3(dur),
      '-i', inName,
      '-filter_complex', buildGifGraph(fps, width, mode, dither, colors),
      '-map', '[out]',
      '-loop', '0',
      '-an',
      '-f', 'gif',
      outName
    ];
  }

  // ---------- Export pipeline ----------
  async function runExport() {
    if (state.busy || state.loading || !state.file || !state.duration) return;
    const file = state.file;
    const ext = state.ext || 'mp4';
    const start = clamp(state.start, 0, state.duration);
    const end = clamp(state.end, 0, state.duration);
    const dur = end - start;
    if (!(dur > 0.01)) {
      showError('Select a range of at least 0.1 seconds before creating a GIF.');
      return;
    }
    const fps = state.fps;
    const mode = state.mode;
    const outW = state.outW;
    const frames = frameCount();
    const modeLabel = MODES[mode].label;
    const loopDur = dur * (mode === 'boomerang' ? 2 : 1);
    const inName = `gm_in.${ext}`;
    const outName = 'gm_out.gif';
    const logs = [];
    let ff = null;
    let wroteIn = false;
    let ok = false;

    clearResult();
    state.busy = true;
    errBox.hidden = true;
    updateExportState();
    showProgress(0, 'Preparing GIF render…');

    try {
      ff = await HeliumFFmpeg.getFFmpeg({
        onStatus: msg => { if (state.busy) setProgress(1, msg || 'Loading FFmpeg.wasm engine…'); },
        onProgress: p => {
          if (!state.busy) return;
          setProgress(8 + clamp(Number(p) || 0, 0, 1) * 90, `Rendering ${frames} frames at ${fps} fps (${modeLabel.toLowerCase()})…`);
        },
        onLog: msg => {
          if (typeof msg !== 'string') return;
          logs.push(msg);
          if (logs.length > 160) logs.shift();
        }
      });

      setProgress(3, `Loading ${shortText(state.name, 34)} into FFmpeg…`);
      await HeliumFFmpeg.writeFile(ff, inName, file);
      wroteIn = true;

      setProgress(8, `Rendering ${frames} frames at ${fps} fps (${modeLabel.toLowerCase()})…`);
      logs.length = 0;
      const args = buildGifArgs(start, dur, fps, outW, mode, inName, outName, state.dither, state.colors);
      const code = await ff.exec(args);
      if (typeof code === 'number' && code !== 0) {
        throw new Error(extractFFmpegError(logs) || `FFmpeg exited with code ${code}.`);
      }

      const data = await ff.readFile(outName);
      let u8;
      if (data instanceof Uint8Array) u8 = data;
      else if (data instanceof ArrayBuffer) u8 = new Uint8Array(data);
      else if (ArrayBuffer.isView(data)) u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      else throw new Error('FFmpeg returned no readable GIF data.');
      const buf = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
      const blob = new Blob([buf], { type: 'image/gif' });
      if (!blob.size) throw new Error('The GIF came back empty. Try a shorter range or another width.');

      const tag = mode === 'forward' ? '' : `${mode}_`;
      const filename = `${state.base}_${tag}${outW}px_${fps}fps.gif`;
      const outH = estOutHeight();
      const dimsTxt = outH ? `${outW}×${outH} px` : `${outW} px wide`;
      const statsText = `${HeliumShell.fmtBytes(blob.size)} · ${dimsTxt} · ${fps} fps · ${modeLabel} · ${fmtSec(loopDur)} loop · ≈${frames} frames · ${state.colors} colors${state.dither ? ' · dithered' : ''}`;
      setProgress(100, 'GIF ready');
      showResult(blob, filename, statsText);
      ok = true;
      HeliumShell.toast(`GIF ready - ${HeliumShell.fmtBytes(blob.size)}`);
      try { resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
    } catch (err) {
      clearResult();
      const msg = errText(err, 'GIF rendering failed.');
      showError(msg);
      HeliumShell.toast(`GIF failed: ${shortText(msg, 110)}`, true);
      console.error(err);
    } finally {
      if (ff) {
        if (wroteIn) await HeliumFFmpeg.safeDelete(ff, inName);
        await HeliumFFmpeg.safeDelete(ff, outName);
      }
      state.busy = false;
      updateExportState();
      if (ok) {
        setProgress(100, 'GIF ready');
        hideProgressSoon(1400);
      } else {
        clearTimeout(progHideTimer);
        progBox.hidden = true;
      }
    }
  }

  // ---------- Wiring ----------
  exportBtn.addEventListener('click', runExport);
  changeBtn.addEventListener('click', () => { if (!state.busy && !state.loading) fileInput.click(); });
  pickBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  new MutationObserver(() => { try { syncRangeUI(); } catch {} }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  HeliumDemo.bindDemoButton(document.getElementById('gmDemoBtn'), async () => loadFile(await HeliumDemo.makeVideoFile({ name: 'helium-gif-demo.webm', durationMs: 2600 })), 'Recording demo…');

  downloadBtn.addEventListener('click', () => {
    if (downloadBtn.disabled || !state.resultBlob || !state.resultName) return;
    HeliumShell.saveBlob(state.resultBlob, state.resultName);
    HeliumShell.toast(`Saved ${state.resultName}`);
  });

  HeliumShell.wireDropzone(dropZone, fileInput, files => {
    const file = files && files[0];
    if (file) loadFile(file);
  });

  // ---------- HeliumAI bidirectional co-editing ----------
  function snapWidth(w) {
    let best = WIDTHS[0], bestDiff = Infinity;
    for (const cand of WIDTHS) { const d = Math.abs(cand - w); if (d < bestDiff) { bestDiff = d; best = cand; } }
    return best;
  }
  function parseBool(v) { return v === true || v === 'true' || v === 1 || v === '1' || v === 'on'; }
  function applyAiState(obj, opts) {
    if (!obj || typeof obj !== 'object') return;
    if (controlsLocked() && !(opts && opts.fromLoad)) { pendingAiState = { ...(pendingAiState || {}), ...obj }; return; }
    const pick = (...keys) => { for (const k of keys) if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k]; return undefined; };
    let explicit = false;
    const presetId = normalizeGifPreset(pick('preset', 'gifPreset', 'platformPreset'));
    if (presetId) applyGifPreset(presetId, {});
    const wRaw = pick('width', 'outW');
    if (wRaw !== undefined && Number.isFinite(Number(wRaw))) { state.outW = snapWidth(Number(wRaw)); explicit = true; }
    const fpsRaw = pick('fps', 'frameRate');
    if (fpsRaw !== undefined && Number.isFinite(Number(fpsRaw))) { state.fps = clamp(Math.round(Number(fpsRaw)), 8, 24); explicit = true; }
    let modeRaw = pick('mode', 'playback');
    if (modeRaw !== undefined) {
      let m = String(modeRaw).toLowerCase().trim();
      if (m === 'pingpong' || m === 'ping-pong') m = 'boomerang';
      if (MODES[m]) { state.mode = m; explicit = true; }
    }
    const dRaw = pick('dither', 'dithering');
    if (dRaw !== undefined) { state.dither = parseBool(dRaw); explicit = true; }
    const cRaw = pick('colors', 'paletteColors', 'palette', 'maxColors');
    if (cRaw !== undefined && Number.isFinite(Number(cRaw))) { state.colors = Number(cRaw) <= 192 ? 128 : 256; explicit = true; }
    if (explicit) clearGifPreset();
    fpsRange.value = String(state.fps);
    const startRaw = pick('start', 'startTime', 'from');
    const endRaw = pick('end', 'endTime', 'to');
    if (state.file && state.duration > 0 && (startRaw !== undefined || endRaw !== undefined)) {
      const minR = minRangeNow();
      const ns = startRaw !== undefined && Number.isFinite(Number(startRaw)) ? Number(startRaw) : state.start;
      const ne = endRaw !== undefined && Number.isFinite(Number(endRaw)) ? Number(endRaw) : state.end;
      state.start = clamp(ns, 0, Math.max(0, state.duration - minR));
      state.end = clamp(ne, Math.min(state.duration, state.start + minR), state.duration);
      if (state.end - state.start < minR) state.end = Math.min(state.duration, state.start + minR);
    }
    errBox.hidden = true;
    refreshAllUi();
    invalidateResult();
    if (state.file && state.duration > 0 && (startRaw !== undefined || endRaw !== undefined)) {
      pausePreview();
      seekPreview(state.start);
    }
    if (!state.file) pendingAiState = { ...(pendingAiState || {}), ...obj };
  }
  function captureAiState() {
    const r3 = v => Math.round((Number(v) || 0) * 1000) / 1000;
    return {
      tool: 'gif-maker',
      mode: state.mode,
      fps: state.fps,
      width: state.outW,
      start: r3(state.start),
      end: r3(state.end),
      dither: Boolean(state.dither),
      colors: state.colors,
      preset: state.preset || '',
      loop: true
    };
  }
  function describeAiState(st) {
    const c = st && typeof st === 'object' && st.mode ? st : captureAiState();
    const parts = [];
    if (c.preset && GIF_PRESETS[c.preset]) parts.push(GIF_PRESETS[c.preset].label);
    parts.push(`GIF ${c.width}px at ${c.fps} fps`);
    parts.push(MODES[c.mode] ? MODES[c.mode].label : String(c.mode || 'Forward'));
    if (state.file) parts.push(`${fmtSec(c.start)} to ${fmtSec(c.end)}`);
    parts.push(`${c.colors} colors`);
    parts.push(c.dither ? 'dither on' : 'dither off');
    return parts.join(', ');
  }

  presetBtns.forEach(b => b.addEventListener('click', () => applyGifPreset(b.dataset.preset, { announce: true })));

  // Initial state
  refreshAllUi();
  if (window.HeliumAI) HeliumAI.init('gif-maker', { apply: applyAiState, capture: captureAiState, describe: describeAiState });
})();
