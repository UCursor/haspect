(() => {
  'use strict';

  const { mountShell, toast, saveBlob, fmtTime, fmtBytes, wireDropzone } = window.HeliumShell;
  mountShell({
    activeId: 'speed',
    title: 'Speed Changer',
    subtitle: 'Slow-mo, timelapse, reverse & ramp curves'
  });

  const $ = id => document.getElementById(id);

  const state = {
    file: null,
    url: null,
    isAudio: false,
    duration: 0,
    mode: 'constant',
    speed: 1.0,
    slices: 12,
    audioMode: 'pitch',
    format: 'auto',
    quickPreset: null,
    fps: 'source',
    reverse: false,
    busy: false,
    outUrl: null,
    // Ramp points: normalized time [0..1] -> speed [0.25..4.0]
    points: [
      { t: 0, s: 1.0 },
      { t: 0.35, s: 0.45 },
      { t: 0.65, s: 0.45 },
      { t: 1, s: 1.0 }
    ],
    selectedPt: 1,
    draggingPt: -1
  };

  const mediaEl = () => state.isAudio ? $('spAudio') : $('spVideo');

  function formatDur(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00.0';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  // Evaluate speed ramp curve at normalized time u in [0, 1] using smoothstep interpolation
  function evalRamp(u) {
    const pts = state.points;
    if (!pts.length) return 1;
    if (u <= pts[0].t) return pts[0].s;
    if (u >= pts[pts.length - 1].t) return pts[pts.length - 1].s;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (u >= a.t && u <= b.t) {
        const span = Math.max(1e-5, b.t - a.t);
        const f = clamp((u - a.t) / span, 0, 1);
        const smooth = f * f * (3 - 2 * f);
        return a.s + (b.s - a.s) * smooth;
      }
    }
    return 1;
  }

  function estimateOutputDuration() {
    if (!state.duration) return 0;
    if (state.mode === 'constant') {
      return state.duration / state.speed;
    }
    // Numerical integration of dt / speed(t)
    const steps = 120;
    let total = 0;
    const dt = state.duration / steps;
    for (let i = 0; i < steps; i++) {
      const u = (i + 0.5) / steps;
      total += dt / Math.max(0.2, evalRamp(u));
    }
    return total;
  }

  function updateDurationUI() {
    $('spOrigDur').textContent = formatDur(state.duration);
    $('spNewDur').textContent = formatDur(estimateOutputDuration());
    const live = state.mode === 'constant'
      ? state.speed
      : (state.duration > 0 ? evalRamp(clamp(mediaEl().currentTime / state.duration, 0, 1)) : 1);
    $('spRatePill').textContent = `${live.toFixed(2)}x live`;
    $('spLiveSpeedBadge').textContent = `${live.toFixed(2)}x`;
  }

  function applyLiveSpeed() {
    const el = mediaEl();
    if (!state.file || !el) return;
    let target = state.speed;
    if (state.mode === 'ramp' && state.duration > 0) {
      target = evalRamp(clamp(el.currentTime / state.duration, 0, 1));
    }
    // Browsers reliably support playbackRate 0.25..8 (some cap at 4..16)
    try {
      el.playbackRate = clamp(target, 0.25, 8);
    } catch {
      el.playbackRate = clamp(target, 0.5, 4);
    }
    el.muted = state.audioMode === 'mute';
    if ('preservesPitch' in el) {
      el.preservesPitch = state.audioMode !== 'tape';
    }
    $('spLiveSpeedBadge').textContent = `${target.toFixed(2)}x`;
    $('spRatePill').textContent = `${target.toFixed(2)}x live`;
  }

  function loadFile(file) {
    if (!file) return;
    const isAud = file.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name);
    const isVid = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(file.name);
    if (!isAud && !isVid) {
      toast('Please choose a video or audio file', true);
      return;
    }

    if (state.url) URL.revokeObjectURL(state.url);
    if (state.outUrl) {
      URL.revokeObjectURL(state.outUrl);
      state.outUrl = null;
      $('spDownloadLink').hidden = true;
    }

    state.file = file;
    state.isAudio = isAud && !isVid;
    state.url = URL.createObjectURL(file);

    const v = $('spVideo');
    const a = $('spAudio');
    v.pause();
    a.pause();
    v.removeAttribute('src');
    a.removeAttribute('src');

    if (state.isAudio) {
      v.hidden = true;
      $('spAudioCard').hidden = false;
      $('spAudioTitle').textContent = file.name;
      $('spAudioSub').textContent = `${fmtBytes(file.size)} - Ready`;
      $('spFpsField').hidden = true;
      a.src = state.url;
      a.load();
    } else {
      $('spAudioCard').hidden = true;
      v.hidden = false;
      $('spFpsField').hidden = false;
      v.src = state.url;
      v.load();
    }

    $('spDrop').hidden = true;
    $('spStageBox').hidden = false;
    $('spChangeBtn').hidden = false;
    $('spExportBtn').disabled = false;
    $('spFilePill').textContent = `${file.name} (${fmtBytes(file.size)})`;
    $('spPlayIcon').textContent = 'play_arrow';
    $('spPlayText').textContent = 'Play';

    const el = mediaEl();
    el.onloadedmetadata = () => {
      state.duration = Number.isFinite(el.duration) ? el.duration : 0;
      if (state.isAudio) {
        $('spAudioSub').textContent = `${fmtBytes(file.size)} - ${formatDur(state.duration)}`;
      }
      $('spTimeReadout').textContent = `0:00.0 / ${formatDur(state.duration)}`;
      updateDurationUI();
      applyLiveSpeed();
      drawCurve();
    };
  }

  wireDropzone($('spDrop'), $('spFileIn'), files => loadFile(files[0]));
  HeliumDemo.bindDemoButton($('spDemoBtn'), async () => loadFile(await HeliumDemo.makeVideoFile({ name: 'helium-speed-demo.webm', durationMs: 2600 })), 'Recording demo…');
  $('spPickBtn').addEventListener('click', e => {
    e.stopPropagation();
    $('spFileIn').click();
  });
  $('spChangeBtn').addEventListener('click', () => $('spFileIn').click());

  // Playback controls & live ramp modulation loop
  let rafId = null;
  function tickPlayback() {
    const el = mediaEl();
    if (!state.file || !el) return;
    if (state.duration > 0) {
      const ratio = clamp(el.currentTime / state.duration, 0, 1);
      $('spScrub').value = String(Math.round(ratio * 1000));
      $('spTimeReadout').textContent = `${formatDur(el.currentTime)} / ${formatDur(state.duration)}`;
      if (state.mode === 'ramp') {
        applyLiveSpeed();
        drawCurve(ratio);
      }
    }
    if (!el.paused && !el.ended) {
      rafId = requestAnimationFrame(tickPlayback);
    } else {
      $('spPlayIcon').textContent = 'play_arrow';
      $('spPlayText').textContent = 'Play';
      rafId = null;
    }
  }

  $('spPlayBtn').addEventListener('click', () => {
    const el = mediaEl();
    if (!state.file || !el) return;
    if (el.paused || el.ended) {
      if (el.ended) el.currentTime = 0;
      applyLiveSpeed();
      el.play().then(() => {
        $('spPlayIcon').textContent = 'pause';
        $('spPlayText').textContent = 'Pause';
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tickPlayback);
      }).catch(() => toast('Could not start playback', true));
    } else {
      el.pause();
      $('spPlayIcon').textContent = 'play_arrow';
      $('spPlayText').textContent = 'Play';
    }
  });

  $('spResetPlayBtn').addEventListener('click', () => {
    const el = mediaEl();
    if (!state.file || !el) return;
    el.currentTime = 0;
    $('spScrub').value = '0';
    $('spTimeReadout').textContent = `0:00.0 / ${formatDur(state.duration)}`;
    applyLiveSpeed();
    drawCurve(0);
  });

  $('spScrub').addEventListener('input', () => {
    const el = mediaEl();
    if (!state.file || !state.duration) return;
    const ratio = Number($('spScrub').value) / 1000;
    el.currentTime = ratio * state.duration;
    $('spTimeReadout').textContent = `${formatDur(el.currentTime)} / ${formatDur(state.duration)}`;
    applyLiveSpeed();
    drawCurve(ratio);
  });

  // Mode switching
  $('spModeSeg').addEventListener('click', e => {
    const btn = e.target.closest('button[data-mode]');
    if (!btn) return;
    state.mode = btn.dataset.mode;
    for (const b of $('spModeSeg').querySelectorAll('button')) {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    const isRamp = state.mode === 'ramp';
    $('spConstPanel').hidden = isRamp;
    $('spRampSummary').hidden = !isRamp;
    $('spCurveCard').hidden = !isRamp;
    updateDurationUI();
    applyLiveSpeed();
    if (isRamp) requestAnimationFrame(() => drawCurve());
  });

  // Constant speed controls
  const QUICK_SPEED_PRESETS = {
    'smooth-slow-mo': 0.5, 'cinematic': 0.75, 'podcast-tight': 1.25,
    'study': 1.5, 'fast': 2, 'timelapse': 4, 'hyperlapse': 8
  };
  function setSpeed(val) {
    state.speed = clamp(Math.round(val * 20) / 20, 0.25, 8);
    state.quickPreset = null;
    for (const k of Object.keys(QUICK_SPEED_PRESETS)) {
      if (Math.abs(QUICK_SPEED_PRESETS[k] - state.speed) < 0.01) state.quickPreset = k;
    }
    $('spSpeedRange').value = String(state.speed);
    $('spSpeedVal').textContent = `${state.speed.toFixed(2)}x`;
    for (const b of document.querySelectorAll('.sp-preset-btn')) {
      b.classList.toggle('active', Math.abs(Number(b.dataset.spd) - state.speed) < 0.01);
    }
    updateDurationUI();
    applyLiveSpeed();
  }

  $('spSpeedRange').addEventListener('input', e => setSpeed(Number(e.target.value)));
  document.querySelectorAll('.sp-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => setSpeed(Number(btn.dataset.spd)));
  });

  $('spSlicesRange').addEventListener('input', e => {
    state.slices = Number(e.target.value);
    $('spSlicesVal').textContent = `${state.slices} segments`;
  });

  function syncAudioToggles() {
    const preserveEl = $('spPreservePitchChk');
    const muteEl = $('spMuteAudioChk');
    if (preserveEl) preserveEl.checked = state.audioMode === 'pitch';
    if (muteEl) muteEl.checked = state.audioMode === 'mute';
    const sel = $('spAudioMode');
    if (sel && sel.value !== state.audioMode) sel.value = state.audioMode;
  }
  $('spAudioMode').addEventListener('change', e => {
    state.audioMode = e.target.value;
    syncAudioToggles();
    applyLiveSpeed();
  });
  const preservePitchEl = $('spPreservePitchChk');
  if (preservePitchEl) {
    preservePitchEl.addEventListener('change', e => {
      if (e.target.checked) { if (state.audioMode !== 'mute') state.audioMode = 'pitch'; }
      else if (state.audioMode === 'pitch') state.audioMode = 'tape';
      syncAudioToggles();
      applyLiveSpeed();
    });
  }
  const muteAudioEl = $('spMuteAudioChk');
  if (muteAudioEl) {
    muteAudioEl.addEventListener('change', e => {
      if (e.target.checked) state.audioMode = 'mute';
      else if (state.audioMode === 'mute') state.audioMode = 'pitch';
      syncAudioToggles();
      applyLiveSpeed();
    });
  }
  $('spFpsSelect').addEventListener('change', e => {
    state.fps = e.target.value;
  });
  const formatSelEl = $('spFormatSel');
  if (formatSelEl) {
    formatSelEl.addEventListener('change', e => {
      state.format = e.target.value;
    });
  }
  $('spReverseChk').addEventListener('change', e => {
    state.reverse = e.target.checked;
  });

  // Speed Ramp Curve Editor
  const curveCanvas = $('spCurveCanvas');
  const ctx = curveCanvas.getContext('2d');
  const MIN_RAMP = 0.25;
  const MAX_RAMP = 4.0;
  const PAD = { l: 42, r: 16, t: 16, b: 24 };

  function speedToY(s, h) {
    const plotH = h - PAD.t - PAD.b;
    // Log-ish mapping so 0.25..1 gets clear visual room alongside 1..4
    const norm = (Math.log2(s) - Math.log2(MIN_RAMP)) / (Math.log2(MAX_RAMP) - Math.log2(MIN_RAMP));
    return PAD.t + (1 - clamp(norm, 0, 1)) * plotH;
  }

  function yToSpeed(y, h) {
    const plotH = h - PAD.t - PAD.b;
    const norm = 1 - clamp((y - PAD.t) / plotH, 0, 1);
    const logVal = Math.log2(MIN_RAMP) + norm * (Math.log2(MAX_RAMP) - Math.log2(MIN_RAMP));
    return clamp(Math.round(Math.pow(2, logVal) * 20) / 20, MIN_RAMP, MAX_RAMP);
  }

  function tToX(t, w) {
    return PAD.l + clamp(t, 0, 1) * (w - PAD.l - PAD.r);
  }

  function xToT(x, w) {
    return clamp((x - PAD.l) / Math.max(1, w - PAD.l - PAD.r), 0, 1);
  }

  function updatePtReadout() {
    const pt = state.points[state.selectedPt];
    if (!pt) return;
    $('spPtReadout').textContent = `Selected: ${Math.round(pt.t * 100)}% @ ${pt.s.toFixed(2)}x`;
  }

  function drawCurve(playheadRatio = null) {
    const wrap = $('spCurveWrap');
    if (!wrap || $('spCurveCard').hidden) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(160, Math.round(rect.height));
    if (curveCanvas.width !== w * dpr || curveCanvas.height !== h * dpr) {
      curveCanvas.width = w * dpr;
      curveCanvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    ctx.clearRect(0, 0, w, h);

    // Background grid lines
    const ticks = [0.25, 0.5, 1.0, 2.0, 4.0];
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tk of ticks) {
      const y = speedToY(tk, h);
      ctx.strokeStyle = isLight
        ? (tk === 1.0 ? 'rgba(15,23,42,0.24)' : 'rgba(15,23,42,0.08)')
        : (tk === 1.0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)');
      ctx.lineWidth = 1;
      ctx.setLineDash(tk === 1.0 ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(PAD.l, y);
      ctx.lineTo(w - PAD.r, y);
      ctx.stroke();
      ctx.fillStyle = isLight
        ? (tk === 1.0 ? '#0f172a' : '#475569')
        : (tk === 1.0 ? '#ffffff' : '#737373');
      ctx.fillText(`${tk}x`, PAD.l - 7, y);
    }
    ctx.setLineDash([]);

    // Vertical time ticks
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      const x = tToX(p, w);
      ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.05)';
      ctx.beginPath();
      ctx.moveTo(x, PAD.t);
      ctx.lineTo(x, h - PAD.b);
      ctx.stroke();
      ctx.fillStyle = isLight ? '#475569' : '#737373';
      ctx.fillText(`${Math.round(p * 100)}%`, x, h - PAD.b + 6);
    }

    // Area fill under curve
    const baseY = h - PAD.b;
    ctx.beginPath();
    ctx.moveTo(tToX(0, w), baseY);
    for (let i = 0; i <= 100; i++) {
      const u = i / 100;
      ctx.lineTo(tToX(u, w), speedToY(evalRamp(u), h));
    }
    ctx.lineTo(tToX(1, w), baseY);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, PAD.t, 0, baseY);
    grad.addColorStop(0, isLight ? 'rgba(64,80,208,0.18)' : 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, isLight ? 'rgba(64,80,208,0.02)' : 'rgba(255,255,255,0.01)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Curve stroke
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const u = i / 100;
      const x = tToX(u, w);
      const y = speedToY(evalRamp(u), h);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = isLight ? '#4050d0' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Playhead indicator
    if (typeof playheadRatio === 'number') {
      const px = tToX(playheadRatio, w);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, PAD.t);
      ctx.lineTo(px, h - PAD.b);
      ctx.stroke();
    }

    // Control points
    state.points.forEach((pt, idx) => {
      const x = tToX(pt.t, w);
      const y = speedToY(pt.s, h);
      const sel = idx === state.selectedPt;
      ctx.beginPath();
      ctx.arc(x, y, sel ? 7 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isLight ? (sel ? '#4050d0' : '#ffffff') : (sel ? '#ffffff' : '#0a0a0a');
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isLight ? (sel ? '#1e2a78' : '#4050d0') : (sel ? '#000000' : '#ffffff');
      ctx.stroke();
      if (sel) {
        ctx.beginPath();
        ctx.arc(x, y, 9.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
    updatePtReadout();
  }

  function pointerToCanvas(e) {
    const rect = curveCanvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, h: rect.height };
  }

  curveCanvas.addEventListener('pointerdown', e => {
    const { x, y, w, h } = pointerToCanvas(e);
    let hit = -1;
    let bestD = 18;
    state.points.forEach((pt, i) => {
      const dx = tToX(pt.t, w) - x;
      const dy = speedToY(pt.s, h) - y;
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; hit = i; }
    });
    if (hit !== -1) {
      state.selectedPt = hit;
      state.draggingPt = hit;
      curveCanvas.setPointerCapture(e.pointerId);
      drawCurve();
    }
  });

  curveCanvas.addEventListener('pointermove', e => {
    if (state.draggingPt === -1) return;
    const { x, y, w, h } = pointerToCanvas(e);
    const idx = state.draggingPt;
    const pt = state.points[idx];
    pt.s = yToSpeed(y, h);
    if (idx === 0) {
      pt.t = 0;
    } else if (idx === state.points.length - 1) {
      pt.t = 1;
    } else {
      const prevT = state.points[idx - 1].t + 0.03;
      const nextT = state.points[idx + 1].t - 0.03;
      pt.t = clamp(xToT(x, w), prevT, nextT);
    }
    updateDurationUI();
    applyLiveSpeed();
    drawCurve();
  });

  curveCanvas.addEventListener('pointerup', () => {
    state.draggingPt = -1;
  });

  curveCanvas.addEventListener('dblclick', e => {
    if (state.points.length >= 10) {
      toast('Maximum 10 keyframes reached');
      return;
    }
    const { x, y, w, h } = pointerToCanvas(e);
    const t = clamp(xToT(x, w), 0.05, 0.95);
    const s = yToSpeed(y, h);
    state.points.push({ t, s });
    state.points.sort((a, b) => a.t - b.t);
    state.selectedPt = state.points.findIndex(p => p.t === t && p.s === s);
    updateDurationUI();
    drawCurve();
  });

  $('spAddPtBtn').addEventListener('click', () => {
    if (state.points.length >= 10) {
      toast('Maximum 10 keyframes reached');
      return;
    }
    // Insert midpoint in largest gap
    let maxGap = 0;
    let insertT = 0.5;
    for (let i = 0; i < state.points.length - 1; i++) {
      const g = state.points[i + 1].t - state.points[i].t;
      if (g > maxGap) {
        maxGap = g;
        insertT = (state.points[i].t + state.points[i + 1].t) / 2;
      }
    }
    const newPt = { t: insertT, s: evalRamp(insertT) };
    state.points.push(newPt);
    state.points.sort((a, b) => a.t - b.t);
    state.selectedPt = state.points.indexOf(newPt);
    updateDurationUI();
    drawCurve();
  });

  $('spDelPtBtn').addEventListener('click', () => {
    if (state.selectedPt <= 0 || state.selectedPt >= state.points.length - 1) {
      toast('Start and end keyframes cannot be removed');
      return;
    }
    state.points.splice(state.selectedPt, 1);
    state.selectedPt = Math.min(state.selectedPt, state.points.length - 1);
    updateDurationUI();
    drawCurve();
  });

  $('spResetCurveBtn').addEventListener('click', () => {
    state.points = [{ t: 0, s: 1.0 }, { t: 0.5, s: 1.0 }, { t: 1, s: 1.0 }];
    state.selectedPt = 1;
    updateDurationUI();
    drawCurve();
  });

  const RAMP_PRESETS = {
    hero: [{ t: 0, s: 1.5 }, { t: 0.3, s: 0.35 }, { t: 0.7, s: 0.35 }, { t: 1, s: 1.5 }],
    flash: [{ t: 0, s: 0.8 }, { t: 0.35, s: 3.0 }, { t: 0.65, s: 3.0 }, { t: 1, s: 0.8 }],
    easeIn: [{ t: 0, s: 0.4 }, { t: 0.45, s: 0.7 }, { t: 0.8, s: 2.2 }, { t: 1, s: 3.0 }],
    pulse: [{ t: 0, s: 1.0 }, { t: 0.25, s: 2.4 }, { t: 0.5, s: 0.45 }, { t: 0.75, s: 2.4 }, { t: 1, s: 1.0 }]
  };

  document.querySelectorAll('[data-ramp]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = RAMP_PRESETS[btn.dataset.ramp];
      if (!p) return;
      state.points = p.map(pt => ({ t: pt.t, s: pt.s }));
      state.selectedPt = 1;
      updateDurationUI();
      applyLiveSpeed();
      drawCurve();
    });
  });

  window.addEventListener('resize', () => {
    if (state.mode === 'ramp') drawCurve();
  });
  new MutationObserver(() => {
    if (state.mode === 'ramp') drawCurve();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Build valid FFmpeg atempo chain for any speed in [0.25..8] (atempo accepts 0.5..2.0 per stage)
  function buildAtempoChain(spd) {
    const parts = [];
    let rem = spd;
    while (rem > 2.0) {
      parts.push('atempo=2.0');
      rem /= 2.0;
    }
    while (rem < 0.5) {
      parts.push('atempo=0.5');
      rem /= 0.5;
    }
    parts.push(`atempo=${rem.toFixed(4)}`);
    return parts.join(',');
  }

  function buildAudioFilterForSpeed(spd) {
    if (state.audioMode === 'tape') {
      const sr = Math.max(8000, Math.min(192000, Math.round(44100 * spd)));
      return `asetrate=${sr},aresample=44100`;
    }
    return buildAtempoChain(spd);
  }

  function setProgress(label, pct) {
    $('spProgBox').hidden = false;
    $('spProgLabel').textContent = label;
    const p = clamp(Math.round(pct * 100), 0, 100);
    $('spProgPct').textContent = `${p}%`;
    $('spProgFill').style.width = `${p}%`;
  }

  $('spExportBtn').addEventListener('click', async () => {
    if (!state.file || state.busy) return;
    state.busy = true;
    $('spExportBtn').disabled = true;
    $('spDownloadLink').hidden = true;
    setProgress('Loading FFmpeg.wasm...', 0.04);

    const ext = window.HeliumFFmpeg.extOf(state.file.name, state.isAudio ? 'mp3' : 'mp4');
    const inName = `input.${ext}`;
    const fmtChoice = state.format || 'auto';
    let outExt;
    if (state.isAudio) outExt = fmtChoice === 'webm' ? 'webm' : (fmtChoice === 'mp4' ? 'mp4' : 'mp3');
    else outExt = fmtChoice === 'webm' ? 'webm' : 'mp4';
    const audioCodecName = outExt === 'mp3' ? 'libmp3lame' : (outExt === 'webm' ? 'libvorbis' : 'aac');
    const outName = `output.${outExt}`;
    const baseName = state.file.name.replace(/\.[^.]+$/, '');
    const suffix = state.mode === 'constant'
      ? `${state.speed.toFixed(2).replace(/\.00$/, '')}x`
      : 'speedramp';
    const dlName = `${baseName}-${suffix}${state.reverse ? '-rev' : ''}.${outExt}`;

    let ff = null;
    try {
      ff = await window.HeliumFFmpeg.getFFmpeg({
        onStatus: msg => setProgress(msg, 0.08),
        onProgress: p => setProgress('Rendering locally...', 0.12 + p * 0.84)
      });

      setProgress('Writing clip to memory...', 0.1);
      await window.HeliumFFmpeg.writeFile(ff, inName, state.file);

      const args = ['-i', inName];
      const includeAudio = state.audioMode !== 'mute';

      if (state.isAudio) {
        if (state.mode === 'constant') {
          let af = buildAudioFilterForSpeed(state.speed);
          if (state.reverse) af += ',areverse';
          args.push('-filter:a', af, '-c:a', audioCodecName, '-b:a', '192k', outName);
        } else {
          const n = state.slices;
          const segDur = Math.max(0.05, state.duration / n);
          const fc = [];
          const labels = [];
          for (let i = 0; i < n; i++) {
            const t0 = (i * segDur).toFixed(3);
            const t1 = Math.min(state.duration, (i + 1) * segDur).toFixed(3);
            const spd = evalRamp((i + 0.5) / n);
            fc.push(`[0:a]atrim=start=${t0}:end=${t1},asetpts=PTS-STARTPTS,${buildAudioFilterForSpeed(spd)}[a${i}]`);
            labels.push(`[a${i}]`);
          }
          const rev = state.reverse ? ',areverse' : '';
          fc.push(`${labels.join('')}concat=n=${n}:v=0:a=1${rev}[aout]`);
          args.push('-filter_complex', fc.join(';'), '-map', '[aout]', '-c:a', audioCodecName, '-b:a', '192k', outName);
        }
      } else {
        // Video export
        const vCodecArgs = outExt === 'webm'
          ? ['-c:v', 'libvpx', '-b:v', '2M', '-pix_fmt', 'yuv420p']
          : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
        const aCodecArgs = outExt === 'webm'
          ? ['-c:a', 'libvorbis', '-b:a', '160k']
          : ['-c:a', 'aac', '-b:a', '160k'];
        const runVideoCmd = async (withAudio) => {
          const vArgs = ['-i', inName];
          const fpsFilter = state.fps !== 'source' ? `,fps=${state.fps}` : '';
          if (state.mode === 'constant') {
            const vf = `setpts=(1/${state.speed.toFixed(4)})*PTS${fpsFilter}${state.reverse ? ',reverse' : ''}`;
            if (withAudio) {
              const af = `${buildAudioFilterForSpeed(state.speed)}${state.reverse ? ',areverse' : ''}`;
              vArgs.push('-vf', vf, '-af', af, ...vCodecArgs, ...aCodecArgs, outName);
            } else {
              vArgs.push('-vf', vf, '-an', ...vCodecArgs, outName);
            }
          } else {
            const n = state.slices;
            const segDur = Math.max(0.08, state.duration / n);
            const fc = [];
            const concatInputs = [];
            for (let i = 0; i < n; i++) {
              const t0 = (i * segDur).toFixed(3);
              const t1 = Math.min(state.duration, (i + 1) * segDur).toFixed(3);
              const spd = evalRamp((i + 0.5) / n);
              fc.push(`[0:v]trim=start=${t0}:end=${t1},setpts=(PTS-STARTPTS)/${spd.toFixed(4)}[v${i}]`);
              if (withAudio) {
                fc.push(`[0:a]atrim=start=${t0}:end=${t1},asetpts=PTS-STARTPTS,${buildAudioFilterForSpeed(spd)}[a${i}]`);
                concatInputs.push(`[v${i}][a${i}]`);
              } else {
                concatInputs.push(`[v${i}]`);
              }
            }
            if (withAudio) {
              fc.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=1[vc][ac]`);
              const vTail = (fpsFilter || state.reverse)
                ? `[vc]${fpsFilter ? fpsFilter.slice(1) : 'null'}${state.reverse ? ',reverse' : ''}[vout]`
                : `[vc]null[vout]`;
              const aTail = state.reverse ? `[ac]areverse[aout]` : `[ac]anull[aout]`;
              fc.push(vTail, aTail);
              vArgs.push('-filter_complex', fc.join(';'), '-map', '[vout]', '-map', '[aout]', ...vCodecArgs, ...aCodecArgs, outName);
            } else {
              fc.push(`${concatInputs.join('')}concat=n=${n}:v=1:a=0[vc]`);
              const vTail = (fpsFilter || state.reverse)
                ? `[vc]${fpsFilter ? fpsFilter.slice(1) : 'null'}${state.reverse ? ',reverse' : ''}[vout]`
                : `[vc]null[vout]`;
              fc.push(vTail);
              vArgs.push('-filter_complex', fc.join(';'), '-map', '[vout]', '-an', ...vCodecArgs, outName);
            }
          }
          const code = await ff.exec(vArgs);
          if (code !== 0) throw new Error(`FFmpeg exit ${code}`);
        };

        if (includeAudio) {
          try {
            await runVideoCmd(true);
          } catch {
            // Video might not have an audio stream; retry video-only cleanly
            setProgress('No audio stream detected, retrying video-only...', 0.25);
            await window.HeliumFFmpeg.safeDelete(ff, outName);
            await runVideoCmd(false);
          }
        } else {
          await runVideoCmd(false);
        }
      }

      if (state.isAudio) {
        const code = await ff.exec(args);
        if (code !== 0) throw new Error(`FFmpeg exit ${code}`);
      }

      setProgress('Packaging output...', 0.98);
      const outData = await ff.readFile(outName);
      const mime = state.isAudio
        ? (outExt === 'mp3' ? 'audio/mpeg' : (outExt === 'webm' ? 'audio/webm' : 'audio/mp4'))
        : (outExt === 'webm' ? 'video/webm' : 'video/mp4');
      const blob = new Blob([outData.buffer], { type: mime });
      if (state.outUrl) URL.revokeObjectURL(state.outUrl);
      state.outUrl = URL.createObjectURL(blob);

      const dl = $('spDownloadLink');
      dl.href = state.outUrl;
      const savedName = saveBlob(blob, dlName);
      dl.download = savedName;
      dl.hidden = false;
      setProgress(`Done - ${fmtBytes(blob.size)}`, 1);
      toast(`Exported ${savedName}`);
    } catch (err) {
      console.error(err);
      setProgress('Export failed', 0);
      toast(err.message || 'Speed export failed', true);
    } finally {
      if (ff) {
        await window.HeliumFFmpeg.safeDelete(ff, inName);
        await window.HeliumFFmpeg.safeDelete(ff, outName);
      }
      state.busy = false;
      $('spExportBtn').disabled = false;
    }
  });

  syncAudioToggles();

  window.HeliumAI && HeliumAI.init('speed', {
    slug: '/speed',
    capture() {
      return {
        preset: state.quickPreset,
        quickPreset: state.quickPreset,
        speedPreset: state.quickPreset,
        speed: Number(state.speed),
        rate: Number(state.speed),
        multiplier: Number(state.speed),
        playbackRate: Number(state.speed),
        mode: state.mode,
        preservePitch: state.audioMode === 'pitch',
        preservesPitch: state.audioMode === 'pitch',
        pitchPreserve: state.audioMode === 'pitch',
        muteAudio: state.audioMode === 'mute',
        muted: state.audioMode === 'mute',
        audioMode: state.audioMode,
        format: state.format || 'auto',
        fmt: state.format || 'auto',
        outputFormat: state.format || 'auto',
        fps: state.fps,
        reverse: Boolean(state.reverse),
        slices: Number(state.slices),
        points: state.points.map(pt => ({ t: Number(pt.t), s: Number(pt.s) }))
      };
    },
    apply(s) {
      if (!s || typeof s !== 'object') return;
      const parseBool = v => v === true || v === 1 || v === '1' || v === 'true';
      const hasBool = k => s[k] !== undefined;
      const presetRaw = s.quickPreset !== undefined ? s.quickPreset : (s.speedPreset !== undefined ? s.speedPreset : (s.preset !== undefined ? s.preset : s.rampPreset));
      if (presetRaw != null && presetRaw !== '') {
        if (typeof presetRaw === 'number' && Number.isFinite(presetRaw)) {
          setSpeed(presetRaw);
        } else {
          const raw = String(presetRaw).trim().toLowerCase();
          const slug = raw.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          const alias = {
            'smoothslowmo': 'smooth-slow-mo', '0-5x-smooth-slow-mo': 'smooth-slow-mo', '0-5-smooth-slow-mo': 'smooth-slow-mo',
            'cinematic': 'cinematic', '0-75x-cinematic': 'cinematic',
            'podcasttight': 'podcast-tight', '1-25x-podcast-tight': 'podcast-tight',
            'study': 'study', '1-5x-study': 'study',
            'fast': 'fast', '2x-fast': 'fast',
            'timelapse': 'timelapse', '4x-timelapse': 'timelapse',
            'hyperlapse': 'hyperlapse', '8x-hyperlapse': 'hyperlapse'
          };
          const key = QUICK_SPEED_PRESETS[slug] !== undefined ? slug : (alias[slug.replace(/-/g, '')] || alias[slug] || null);
          if (key && QUICK_SPEED_PRESETS[key] !== undefined) setSpeed(QUICK_SPEED_PRESETS[key]);
          else {
            const num = parseFloat(raw);
            if (Number.isFinite(num)) setSpeed(num);
          }
        }
      }
      const speedRaw = s.speed !== undefined ? s.speed : (s.rate !== undefined ? s.rate : (s.multiplier !== undefined ? s.multiplier : s.playbackRate));
      if (speedRaw != null && Number.isFinite(Number(speedRaw))) setSpeed(Number(speedRaw));
      if (s.mode === 'constant' || s.mode === 'ramp') {
        const modeBtn = document.querySelector(`#spModeSeg button[data-mode="${s.mode}"]`);
        if (modeBtn) modeBtn.click();
      }
      if (s.audioMode != null) {
        const am = String(s.audioMode).trim().toLowerCase();
        if (am === 'pitch' || am === 'preserve' || am === 'preserve-pitch' || am === 'atempo') state.audioMode = 'pitch';
        else if (am === 'tape' || am === 'natural' || am === 'shift-pitch') state.audioMode = 'tape';
        else if (am === 'mute' || am === 'muted' || am === 'none') state.audioMode = 'mute';
      }
      const muteRaw = hasBool('muteAudio') ? s.muteAudio : (hasBool('muted') ? s.muted : (hasBool('mute') ? s.mute : undefined));
      if (muteRaw !== undefined) state.audioMode = parseBool(muteRaw) ? 'mute' : (state.audioMode === 'mute' ? 'pitch' : state.audioMode);
      const pitchRaw = hasBool('preservePitch') ? s.preservePitch : (hasBool('preservesPitch') ? s.preservesPitch : (hasBool('pitchPreserve') ? s.pitchPreserve : (hasBool('preservepitch') ? s.preservepitch : undefined)));
      if (pitchRaw !== undefined && state.audioMode !== 'mute') state.audioMode = parseBool(pitchRaw) ? 'pitch' : 'tape';
      const fmtRaw = s.format !== undefined ? s.format : (s.fmt !== undefined ? s.fmt : s.outputFormat);
      if (fmtRaw != null) {
        const fv = String(fmtRaw).trim().toLowerCase();
        if (['auto', 'mp4', 'webm', 'mp3'].indexOf(fv) !== -1) {
          state.format = fv;
          const sel = $('spFormatSel');
          if (sel) sel.value = fv;
        }
      }
      if (s.fps != null) {
        const fv = String(s.fps).trim().toLowerCase().replace(/[^0-9a-z]/g, '');
        if (fv === 'source' || fv === '30' || fv === '60') {
          state.fps = fv;
          $('spFpsSelect').value = fv;
        }
      }
      if (s.reverse !== undefined) {
        state.reverse = parseBool(s.reverse);
        $('spReverseChk').checked = state.reverse;
      }
      if (s.slices != null && Number.isFinite(Number(s.slices))) {
        state.slices = clamp(Math.round(Number(s.slices)), 4, 24);
        $('spSlicesRange').value = String(state.slices);
        $('spSlicesVal').textContent = `${state.slices} segments`;
      }
      const ptsRaw = s.points || s.rampPoints || s.keyframes;
      if (Array.isArray(ptsRaw) && ptsRaw.length >= 2) {
        const cleaned = [];
        for (const item of ptsRaw) {
          const t = Array.isArray(item) ? Number(item[0]) : Number(item && (item.t !== undefined ? item.t : item.time));
          const sp = Array.isArray(item) ? Number(item[1]) : Number(item && (item.s !== undefined ? item.s : (item.speed !== undefined ? item.speed : item.rate)));
          if (Number.isFinite(t) && Number.isFinite(sp)) cleaned.push({ t: clamp(t, 0, 1), s: clamp(sp, 0.25, 4) });
        }
        if (cleaned.length >= 2) {
          cleaned.sort((a, b) => a.t - b.t);
          cleaned[0].t = 0;
          cleaned[cleaned.length - 1].t = 1;
          state.points = cleaned.slice(0, 10);
          state.selectedPt = Math.min(1, state.points.length - 1);
        }
      }
      syncAudioToggles();
      updateDurationUI();
      applyLiveSpeed();
      drawCurve();
    },
    describe(s) {
      if (!s || typeof s !== 'object') return 'Speed settings';
      const parts = [];
      const presetRaw = s.quickPreset || s.speedPreset || s.preset;
      if (presetRaw) parts.push(String(presetRaw));
      const spd = s.speed !== undefined ? s.speed : s.rate;
      if (spd != null && Number.isFinite(Number(spd))) parts.push(`${Number(spd).toFixed(2)}x`);
      if (s.mode) parts.push(s.mode === 'ramp' ? 'Speed ramp' : 'Constant speed');
      const pitchRaw = s.preservePitch !== undefined ? s.preservePitch : s.preservesPitch;
      if (pitchRaw != null) parts.push(pitchRaw === true || pitchRaw === 'true' ? 'Pitch preserved' : 'Pitch off');
      const muteRaw = s.muteAudio !== undefined ? s.muteAudio : s.muted;
      if (muteRaw != null) parts.push(muteRaw === true || muteRaw === 'true' ? 'Audio muted' : 'Audio on');
      const fmt = s.format || s.fmt || s.outputFormat;
      if (fmt) parts.push(`Format ${fmt}`);
      return parts.length ? parts.join(' | ') : 'Speed settings';
    }
  });

  window.addEventListener('beforeunload', () => {
    if (state.url) URL.revokeObjectURL(state.url);
    if (state.outUrl) URL.revokeObjectURL(state.outUrl);
  });
})();
