(() => {
  'use strict';

  const { mountShell, toast, saveBlob, makeFilename, fmtTime, fmtBytes, wireDropzone } = window.HeliumShell;
  mountShell({
    activeId: 'audio-mixer',
    title: 'Audio Mixer & Ducking',
    subtitle: 'Multi-track mixer, auto-ducking & WAV'
  });

  const MAX_TRACKS = 6;
  const HOP_SEC = 0.025; // 40 Hz ducking control curve

  const els = {
    drop: document.getElementById('amDrop'),
    pickBtn: document.getElementById('amPickBtn'),
    fileInput: document.getElementById('amFileInput'),
    demoBtn: document.getElementById('amDemoBtn'),
    clearBtn: document.getElementById('amClearBtn'),
    countPill: document.getElementById('amCountPill'),
    durPill: document.getElementById('amDurPill'),
    playBtn: document.getElementById('amPlayBtn'),
    playIcon: document.getElementById('amPlayIcon'),
    playLbl: document.getElementById('amPlayLbl'),
    stopBtn: document.getElementById('amStopBtn'),
    timeLbl: document.getElementById('amTimeLbl'),
    scrub: document.getElementById('amScrub'),
    duckLivePill: document.getElementById('amDuckLivePill'),
    dbL: document.getElementById('amDbL'),
    dbR: document.getElementById('amDbR'),
    barL: document.getElementById('amBarL'),
    barR: document.getElementById('amBarR'),
    duckDipLbl: document.getElementById('amDuckDipLbl'),
    barDuck: document.getElementById('amBarDuck'),
    envMeta: document.getElementById('amEnvMeta'),
    envCanvas: document.getElementById('amEnvCanvas'),
    trackList: document.getElementById('amTrackList'),
    duckToggle: document.getElementById('amDuckToggle'),
    duckStateLbl: document.getElementById('amDuckStateLbl'),
    duckDb: document.getElementById('amDuckDb'),
    duckDbVal: document.getElementById('amDuckDbVal'),
    thr: document.getElementById('amThr'),
    thrVal: document.getElementById('amThrVal'),
    atk: document.getElementById('amAtk'),
    atkVal: document.getElementById('amAtkVal'),
    rel: document.getElementById('amRel'),
    relVal: document.getElementById('amRelVal'),
    master: document.getElementById('amMaster'),
    masterVal: document.getElementById('amMasterVal'),
    normChk: document.getElementById('amNormChk'),
    exportBtn: document.getElementById('amExportBtn'),
    progCard: document.getElementById('amProgCard'),
    progText: document.getElementById('amProgText'),
    progPct: document.getElementById('amProgPct'),
    progFill: document.getElementById('amProgFill')
  };

  let nextId = 1;
  const state = {
    tracks: [],
    duckEnabled: true,
    duckDb: -12,
    thresholdDb: -30,
    attackMs: 120,
    releaseMs: 480,
    masterGain: 100,
    normalize: true,
    playing: false,
    offset: 0,
    startedAt: 0,
    busy: false,
    totalDuration: 0,
    voiceEnv: new Float32Array(2),
    duckCurve: new Float32Array(2)
  };

  let audioCtx = null;
  let activeNodes = null;
  let rafId = 0;

  function clamp(v, lo, hi) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
  }

  function dbToLin(db) {
    return Math.pow(10, db / 20);
  }

  function linToDb(v) {
    return v > 1e-6 ? 20 * Math.log10(v) : -120;
  }

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function isTrackAudible(track) {
    if (track.muted) return false;
    const anySolo = state.tracks.some(t => t.solo);
    return anySolo ? track.solo : true;
  }

  function computeTotalDuration() {
    let maxEnd = 0;
    for (const t of state.tracks) {
      const end = (t.offset || 0) + (t.buffer ? t.buffer.duration : 0);
      if (end > maxEnd) maxEnd = end;
    }
    state.totalDuration = maxEnd;
    return maxEnd;
  }

  function computePeaks(buffer, bins = 240) {
    const out = new Float32Array(bins);
    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
    const step = Math.max(1, Math.floor(buffer.length / bins));
    for (let i = 0; i < bins; i++) {
      const s = i * step;
      const e = Math.min(buffer.length, s + step);
      let m = 0;
      const stride = Math.max(1, Math.floor((e - s) / 40));
      for (let j = s; j < e; j += stride) {
        let a = Math.abs(ch0[j]);
        if (ch1) a = Math.max(a, Math.abs(ch1[j]));
        if (a > m) m = a;
      }
      out[i] = m;
    }
    return out;
  }

  function recomputeDuckEnvelope() {
    const dur = computeTotalDuration();
    if (dur <= 0.05) {
      state.voiceEnv = new Float32Array([0, 0]);
      state.duckCurve = new Float32Array([1, 1]);
      return;
    }
    const frames = Math.max(2, Math.ceil(dur / HOP_SEC) + 1);
    const voiceEnv = new Float32Array(frames);
    const duckCurve = new Float32Array(frames);

    const voiceTracks = state.tracks.filter(t => t.role === 'voice' && isTrackAudible(t) && t.buffer);
    if (voiceTracks.length) {
      for (const tr of voiceTracks) {
        const sr = tr.buffer.sampleRate;
        const chs = tr.buffer.numberOfChannels;
        const chData = [];
        for (let c = 0; c < chs; c++) chData.push(tr.buffer.getChannelData(c));
        const vol = clamp(tr.volume, 0, 200) / 100;
        const startFrame = Math.max(0, Math.floor(tr.offset / HOP_SEC));
        const endFrame = Math.min(frames, Math.ceil((tr.offset + tr.buffer.duration) / HOP_SEC));

        for (let f = startFrame; f < endFrame; f++) {
          const localT = f * HOP_SEC - tr.offset;
          if (localT < 0 || localT >= tr.buffer.duration) continue;
          const s0 = Math.floor(localT * sr);
          const s1 = Math.min(tr.buffer.length, s0 + Math.floor(HOP_SEC * sr));
          if (s1 <= s0) continue;
          let sumSq = 0;
          const stride = Math.max(1, Math.floor((s1 - s0) / 48));
          let cnt = 0;
          for (let i = s0; i < s1; i += stride) {
            let v = 0;
            for (let c = 0; c < chs; c++) v += chData[c][i];
            v = (v / chs) * vol;
            sumSq += v * v;
            cnt++;
          }
          // Apply fade multiplier
          let fade = 1;
          if (tr.fadeIn > 0 && localT < tr.fadeIn) fade *= localT / tr.fadeIn;
          if (tr.fadeOut > 0 && localT > tr.buffer.duration - tr.fadeOut) {
            fade *= Math.max(0, (tr.buffer.duration - localT) / tr.fadeOut);
          }
          const rms = Math.sqrt(sumSq / Math.max(1, cnt)) * fade;
          voiceEnv[f] += rms * rms;
        }
      }
      for (let f = 0; f < frames; f++) voiceEnv[f] = Math.sqrt(voiceEnv[f]);
    }

    const duckLin = dbToLin(clamp(state.duckDb, -24, -3));
    const thrOpen = clamp(state.thresholdDb, -48, -12);
    const thrClose = thrOpen - 2.0; // mild hysteresis to avoid chattering
    const atkCoeff = Math.exp(-HOP_SEC / Math.max(0.015, state.attackMs / 1000));
    const relCoeff = Math.exp(-HOP_SEC / Math.max(0.04, state.releaseMs / 1000));

    let current = 1.0;
    let duckActive = false;
    for (let f = 0; f < frames; f++) {
      if (!state.duckEnabled || !voiceTracks.length) {
        duckCurve[f] = 1.0;
        continue;
      }
      const db = linToDb(voiceEnv[f]);
      if (!duckActive && db >= thrOpen) duckActive = true;
      else if (duckActive && db <= thrClose) duckActive = false;
      const target = duckActive ? duckLin : 1.0;
      const coeff = target < current ? atkCoeff : relCoeff;
      current = target + (current - target) * coeff;
      duckCurve[f] = clamp(current, duckLin, 1.0);
    }

    state.voiceEnv = voiceEnv;
    state.duckCurve = duckCurve;
  }

  function sliceDuckCurve(startSec, endSec) {
    const src = state.duckCurve;
    if (!src || src.length < 2) return new Float32Array([1, 1]);
    const dur = Math.max(0.02, endSec - startSec);
    const n = Math.max(2, Math.min(2048, Math.ceil(dur / HOP_SEC) + 1));
    const out = new Float32Array(n);
    const maxIdx = src.length - 1;
    for (let i = 0; i < n; i++) {
      const t = startSec + (i / (n - 1)) * dur;
      const pos = clamp(t / HOP_SEC, 0, maxIdx);
      const i0 = Math.floor(pos);
      const i1 = Math.min(maxIdx, i0 + 1);
      const frac = pos - i0;
      out[i] = src[i0] + (src[i1] - src[i0]) * frac;
    }
    return out;
  }

  function applyTrackFades(gainParam, startWhen, playOffset, bufferDur, fadeIn, fadeOut) {
    const remain = bufferDur - playOffset;
    if (remain <= 0.005) return;
    const fi = Math.max(0, Math.min(fadeIn || 0, bufferDur));
    const fo = Math.max(0, Math.min(fadeOut || 0, bufferDur));

    let initG = 1;
    if (fi > 0 && playOffset < fi) initG *= playOffset / fi;
    if (fo > 0 && playOffset > bufferDur - fo) initG *= Math.max(0, (bufferDur - playOffset) / fo);

    gainParam.setValueAtTime(Math.max(0.0001, initG), startWhen);
    if (fi > 0 && playOffset < fi) {
      gainParam.linearRampToValueAtTime(1.0, startWhen + (fi - playOffset));
    }
    if (fo > 0) {
      const foStartLocal = bufferDur - fo;
      const foStartWhen = startWhen + Math.max(0, foStartLocal - playOffset);
      if (playOffset < foStartLocal) {
        gainParam.setValueAtTime(1.0, foStartWhen);
      }
      gainParam.linearRampToValueAtTime(0.0001, startWhen + remain);
    }
  }

  function stopPlayback(resetOffset = false) {
    if (activeNodes) {
      if (state.playing && audioCtx) {
        state.offset = Math.min(state.totalDuration, state.offset + Math.max(0, audioCtx.currentTime - state.startedAt));
      }
      activeNodes.sources.forEach(s => { try { s.stop(); } catch {} });
      try { activeNodes.masterGain.disconnect(); } catch {}
      activeNodes = null;
    }
    state.playing = false;
    if (resetOffset) state.offset = 0;
    syncControls();
    drawAllCanvases();
  }

  function startPlayback(fromOffset = null) {
    if (!state.tracks.length) return;
    recomputeDuckEnvelope();
    if (fromOffset != null) state.offset = clamp(fromOffset, 0, Math.max(0, state.totalDuration - 0.02));
    if (state.offset >= state.totalDuration - 0.02) state.offset = 0;
    stopPlayback(false);

    const ctx = ensureAudioCtx();
    const now = ctx.currentTime + 0.02;
    const masterGain = ctx.createGain();
    masterGain.gain.value = clamp(state.masterGain, 0, 150) / 100;

    const splitter = ctx.createChannelSplitter(2);
    const analyserL = ctx.createAnalyser();
    const analyserR = ctx.createAnalyser();
    analyserL.fftSize = 512;
    analyserR.fftSize = 512;
    masterGain.connect(splitter);
    splitter.connect(analyserL, 0);
    splitter.connect(analyserR, 1);
    masterGain.connect(ctx.destination);

    const sources = [];
    const trackNodes = new Map();
    for (const tr of state.tracks) {
      if (!tr.buffer || !isTrackAudible(tr)) continue;
      const trackEnd = tr.offset + tr.buffer.duration;
      if (trackEnd <= state.offset) continue;

      const src = ctx.createBufferSource();
      src.buffer = tr.buffer;

      const volGain = ctx.createGain();
      volGain.gain.value = clamp(tr.volume, 0, 200) / 100;

      const fadeGain = ctx.createGain();
      const duckGain = ctx.createGain();
      duckGain.gain.value = 1;

      const panNode = ctx.createStereoPanner();
      panNode.pan.value = clamp(tr.pan, -100, 100) / 100;

      src.connect(volGain);
      volGain.connect(fadeGain);
      fadeGain.connect(duckGain);
      duckGain.connect(panNode);
      panNode.connect(masterGain);

      const delayStart = Math.max(0, tr.offset - state.offset);
      const startWhen = now + delayStart;
      const playOffset = Math.max(0, state.offset - tr.offset);
      const playDur = tr.buffer.duration - playOffset;

      applyTrackFades(fadeGain.gain, startWhen, playOffset, tr.buffer.duration, tr.fadeIn, tr.fadeOut);

      if (tr.role === 'bgm' && state.duckEnabled && playDur > 0.03) {
        const segStart = state.offset + delayStart;
        const segEnd = segStart + playDur;
        const curve = sliceDuckCurve(segStart, segEnd);
        try {
          duckGain.gain.setValueCurveAtTime(curve, startWhen, playDur);
        } catch {}
      }

      src.start(startWhen, playOffset, playDur);
      sources.push(src);
      trackNodes.set(tr.id, { volGain, panNode });
    }

    activeNodes = { sources, trackNodes, masterGain, analyserL, analyserR };
    state.startedAt = now;
    state.playing = true;
    syncControls();
    ensureAnimLoop();
  }

  function currentPlayhead() {
    if (!state.playing || !audioCtx) return state.offset;
    return Math.min(state.totalDuration, Math.max(0, state.offset + (audioCtx.currentTime - state.startedAt)));
  }

  function themePalette() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return isLight
      ? {
          bg: '#f4f6ff', grid: 'rgba(64,80,208,0.12)', voice: '#4050d0', bgm: '#16a34a', sfx: '#d97706',
          duckFill: 'rgba(245,158,11,0.22)', duckLine: '#d97706', playhead: '#ef4444', muted: 'rgba(50,60,122,0.5)'
        }
      : {
          bg: '#070917', grid: 'rgba(127,142,255,0.12)', voice: '#7f8eff', bgm: '#22c55e', sfx: '#f59e0b',
          duckFill: 'rgba(245,158,11,0.2)', duckLine: '#f59e0b', playhead: '#f4f6ff', muted: 'rgba(185,195,255,0.48)'
        };
  }

  function drawEnvelopeCanvas() {
    const canvas = els.envCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 620));
    const h = 78;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = themePalette();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    if (state.totalDuration <= 0.05) {
      ctx.fillStyle = pal.muted;
      ctx.font = '500 11.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Load Voice + BGM tracks to inspect the live ducking curve', w / 2, h / 2);
      ctx.textAlign = 'left';
      return;
    }

    // Draw voice activity bars
    const ve = state.voiceEnv;
    const dc = state.duckCurve;
    const n = ve.length;
    ctx.fillStyle = 'rgba(127,142,255,0.25)';
    for (let x = 0; x < w; x += 3) {
      const idx = Math.min(n - 1, Math.floor((x / w) * n));
      const bh = clamp(ve[idx] * 3.1, 0, 1) * (h - 10);
      ctx.fillRect(x, h - bh, 2, bh);
    }

    // Draw shaded dip region between 0 dB (top) and duckGain curve
    ctx.beginPath();
    ctx.moveTo(0, 8);
    for (let x = 0; x <= w; x += 2) {
      const idx = Math.min(dc.length - 1, Math.floor((x / w) * dc.length));
      const db = Math.max(-24, Math.min(0, linToDb(dc[idx])));
      const y = 8 + (-db / 24) * (h - 18);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, 8);
    ctx.closePath();
    ctx.fillStyle = pal.duckFill;
    ctx.fill();

    // Crisp curve line
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const idx = Math.min(dc.length - 1, Math.floor((x / w) * dc.length));
      const db = Math.max(-24, Math.min(0, linToDb(dc[idx])));
      const y = 8 + (-db / 24) * (h - 18);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = pal.duckLine;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Playhead
    const phRatio = clamp(currentPlayhead() / state.totalDuration, 0, 1);
    const px = phRatio * w;
    ctx.strokeStyle = pal.playhead;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }

  function drawTrackWave(tr, canvas) {
    if (!canvas || !tr.buffer) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect.width || 560));
    const h = 56;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = themePalette();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    const total = Math.max(0.1, state.totalDuration);
    const startX = clamp(tr.offset / total, 0, 1) * w;
    const segW = Math.max(8, (tr.buffer.duration / total) * w);

    // Clip region background
    const color = tr.role === 'voice' ? pal.voice : (tr.role === 'bgm' ? pal.bgm : pal.sfx);
    ctx.fillStyle = color + '18';
    ctx.fillRect(startX, 2, Math.min(segW, w - startX), h - 4);

    // Peaks
    const pks = tr.peaks;
    const bars = Math.max(12, Math.min(pks.length, Math.floor(segW / 2.2)));
    ctx.fillStyle = color;
    for (let i = 0; i < bars; i++) {
      const pi = Math.min(pks.length - 1, Math.floor((i / bars) * pks.length));
      const localT = (i / bars) * tr.buffer.duration;
      let fade = 1;
      if (tr.fadeIn > 0 && localT < tr.fadeIn) fade *= localT / tr.fadeIn;
      if (tr.fadeOut > 0 && localT > tr.buffer.duration - tr.fadeOut) {
        fade *= Math.max(0, (tr.buffer.duration - localT) / tr.fadeOut);
      }
      let duck = 1;
      if (tr.role === 'bgm' && state.duckEnabled && state.duckCurve.length > 1) {
        const gt = tr.offset + localT;
        const di = Math.min(state.duckCurve.length - 1, Math.floor(gt / HOP_SEC));
        duck = state.duckCurve[di];
      }
      const bh = Math.max(2, pks[pi] * fade * duck * (h - 14));
      const x = startX + (i / bars) * segW;
      ctx.fillRect(x, (h - bh) / 2, 1.5, bh);
    }

    // Playhead
    const phX = clamp(currentPlayhead() / total, 0, 1) * w;
    ctx.strokeStyle = pal.playhead;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(phX, 0);
    ctx.lineTo(phX, h);
    ctx.stroke();
  }

  function drawAllCanvases() {
    drawEnvelopeCanvas();
    els.trackList.querySelectorAll('canvas[data-wave-id]').forEach(canvas => {
      const id = Number(canvas.dataset.waveId);
      const tr = state.tracks.find(t => t.id === id);
      if (tr) drawTrackWave(tr, canvas);
    });
  }

  function updateMeters() {
    const pos = currentPlayhead();
    if (state.totalDuration > 0.05) {
      els.timeLbl.textContent = `${fmtTime(pos)} / ${fmtTime(state.totalDuration)}`;
      els.scrub.value = pos.toFixed(2);
    }

    let duckDbNow = 0;
    if (state.duckEnabled && state.duckCurve.length > 1 && state.totalDuration > 0.05) {
      const idx = Math.min(state.duckCurve.length - 1, Math.floor(pos / HOP_SEC));
      duckDbNow = Math.min(0, linToDb(state.duckCurve[idx]));
    }
    const dipText = `${duckDbNow.toFixed(1)} dB`;
    els.duckDipLbl.textContent = dipText;
    els.duckLivePill.textContent = `Duck: ${dipText}`;
    els.barDuck.style.width = `${clamp((-duckDbNow / 24) * 100, 0, 100).toFixed(1)}%`;

    const calcRms = analyser => {
      if (!analyser) return -120;
      const td = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(td);
      let sum = 0;
      for (let i = 0; i < td.length; i++) sum += td[i] * td[i];
      return linToDb(Math.sqrt(sum / td.length));
    };

    if (activeNodes && state.playing) {
      const dbL = calcRms(activeNodes.analyserL);
      const dbR = calcRms(activeNodes.analyserR);
      els.dbL.textContent = dbL <= -80 ? '-inf dB' : `${dbL.toFixed(1)} dB`;
      els.dbR.textContent = dbR <= -80 ? '-inf dB' : `${dbR.toFixed(1)} dB`;
      els.barL.style.width = `${(clamp((dbL + 60) / 60, 0, 1) * 100).toFixed(1)}%`;
      els.barR.style.width = `${(clamp((dbR + 60) / 60, 0, 1) * 100).toFixed(1)}%`;
      els.barL.classList.toggle('hot', dbL > -4);
      els.barR.classList.toggle('hot', dbR > -4);
    } else {
      els.dbL.textContent = '-inf dB';
      els.dbR.textContent = '-inf dB';
      els.barL.style.width = '0%';
      els.barR.style.width = '0%';
    }
  }

  function ensureAnimLoop() {
    if (rafId) return;
    const tick = () => {
      if (!document.body.contains(els.envCanvas)) {
        stopPlayback(false);
        rafId = 0;
        return;
      }
      if (state.playing) {
        const pos = currentPlayhead();
        if (pos >= state.totalDuration - 0.02) {
          stopPlayback(true);
          rafId = 0;
          return;
        }
      }
      updateMeters();
      drawAllCanvases();
      if (state.playing) rafId = requestAnimationFrame(tick);
      else rafId = 0;
    };
    rafId = requestAnimationFrame(tick);
  }

  function syncControls() {
    const hasTracks = state.tracks.length > 0;
    els.countPill.innerHTML = `<span class="ms sm">library_music</span>${state.tracks.length} / ${MAX_TRACKS} tracks`;
    els.durPill.textContent = `${fmtTime(state.totalDuration)} total`;
    els.playBtn.disabled = !hasTracks;
    els.stopBtn.disabled = !hasTracks;
    els.clearBtn.disabled = !hasTracks;
    els.exportBtn.disabled = !hasTracks || state.busy;
    els.scrub.disabled = !hasTracks;
    els.scrub.max = Math.max(1, state.totalDuration).toFixed(2);
    els.scrub.value = clamp(state.offset, 0, Math.max(1, state.totalDuration)).toFixed(2);
    els.timeLbl.textContent = `${fmtTime(state.offset)} / ${fmtTime(state.totalDuration)}`;
    els.playIcon.textContent = state.playing ? 'pause' : 'play_arrow';
    els.playLbl.textContent = state.playing ? 'Pause' : 'Play Mix';

    els.duckToggle.checked = state.duckEnabled;
    els.duckStateLbl.textContent = state.duckEnabled ? 'Active' : 'Bypassed';
    els.duckDb.value = state.duckDb;
    els.duckDbVal.textContent = `${Number(state.duckDb).toFixed(1)} dB`;
    els.thr.value = state.thresholdDb;
    els.thrVal.textContent = `${Math.round(state.thresholdDb)} dB`;
    els.atk.value = state.attackMs;
    els.atkVal.textContent = `${Math.round(state.attackMs)} ms`;
    els.rel.value = state.releaseMs;
    els.relVal.textContent = `${Math.round(state.releaseMs)} ms`;
    els.master.value = state.masterGain;
    els.masterVal.textContent = `${Math.round(state.masterGain)}%`;
    els.normChk.checked = state.normalize;

    const vCount = state.tracks.filter(t => t.role === 'voice' && isTrackAudible(t)).length;
    const bCount = state.tracks.filter(t => t.role === 'bgm' && isTrackAudible(t)).length;
    if (!hasTracks) {
      els.envMeta.textContent = 'Waiting for Voice + BGM tracks';
    } else if (!state.duckEnabled) {
      els.envMeta.textContent = 'Auto-ducking bypassed';
    } else if (vCount && bCount) {
      els.envMeta.textContent = `${vCount} Voice -> ${bCount} BGM (${state.duckDb.toFixed(1)} dB)`;
    } else {
      els.envMeta.textContent = `Assign at least 1 Voice & 1 BGM track`;
    }
    updateMeters();
  }

  function renderTracks() {
    if (!state.tracks.length) {
      els.trackList.innerHTML = `<div class="am-empty">No tracks yet. Drop audio files above or click <strong>Load Demo Mix (Voice + BGM)</strong> to hear auto-ducking in one click.</div>`;
      return;
    }
    const maxOff = Math.max(15, Math.ceil(state.totalDuration + 10));
    els.trackList.innerHTML = state.tracks.map(tr => {
      const audible = isTrackAudible(tr);
      return `
        <div class="am-track role-${tr.role}${audible ? '' : ' muted'}" data-track-id="${tr.id}">
          <div class="am-track-head">
            <div class="am-track-title">
              <select class="am-role-sel" data-act="role" aria-label="Track role">
                <option value="voice"${tr.role === 'voice' ? ' selected' : ''}>Voice / Lead</option>
                <option value="bgm"${tr.role === 'bgm' ? ' selected' : ''}>Background Music</option>
                <option value="sfx"${tr.role === 'sfx' ? ' selected' : ''}>SFX</option>
              </select>
              <span class="am-track-name" title="${escapeHtml(tr.name)}">${escapeHtml(tr.name)}</span>
              <span class="ht-pill tabular" style="font-size:10px;">${fmtTime(tr.buffer.duration)}</span>
            </div>
            <div class="am-bar-grp">
              <button type="button" class="am-ms-btn${tr.muted ? ' active-mute' : ''}" data-act="mute" title="Mute track">M</button>
              <button type="button" class="am-ms-btn${tr.solo ? ' active-solo' : ''}" data-act="solo" title="Solo track">S</button>
              <button type="button" class="btn btn-ghost btn-icon" data-act="remove" title="Remove track" aria-label="Remove track"><span class="ms sm">close</span></button>
            </div>
          </div>

          <canvas class="am-wave-strip" data-wave-id="${tr.id}" title="Click to seek timeline"></canvas>

          <div class="am-ctrl-grid">
            <div class="am-mini-field">
              <div class="am-mini-lbl"><span>Volume</span><span data-lbl="volume">${Math.round(tr.volume)}%</span></div>
              <input class="ht-range" type="range" data-ctrl="volume" min="0" max="200" step="1" value="${tr.volume}" />
            </div>
            <div class="am-mini-field">
              <div class="am-mini-lbl"><span>Pan</span><span data-lbl="pan">${tr.pan === 0 ? 'C' : (tr.pan < 0 ? `${Math.abs(tr.pan)}L` : `${tr.pan}R`)}</span></div>
              <input class="ht-range" type="range" data-ctrl="pan" min="-100" max="100" step="2" value="${tr.pan}" />
            </div>
            <div class="am-mini-field">
              <div class="am-mini-lbl"><span>Offset</span><span data-lbl="offset">${Number(tr.offset).toFixed(1)}s</span></div>
              <input class="ht-range" type="range" data-ctrl="offset" min="0" max="${maxOff}" step="0.1" value="${tr.offset}" />
            </div>
            <div class="am-mini-field">
              <div class="am-mini-lbl"><span>Fade In</span><span data-lbl="fadeIn">${Number(tr.fadeIn).toFixed(1)}s</span></div>
              <input class="ht-range" type="range" data-ctrl="fadeIn" min="0" max="8" step="0.1" value="${tr.fadeIn}" />
            </div>
            <div class="am-mini-field">
              <div class="am-mini-lbl"><span>Fade Out</span><span data-lbl="fadeOut">${Number(tr.fadeOut).toFixed(1)}s</span></div>
              <input class="ht-range" type="range" data-ctrl="fadeOut" min="0" max="8" step="0.1" value="${tr.fadeOut}" />
            </div>
          </div>
        </div>
      `;
    }).join('');
    drawAllCanvases();
  }

  function guessRole(name, currentCount) {
    const low = String(name || '').toLowerCase();
    if (/music|bgm|beat|song|track|ambient|lo-?fi|loop|pad|instrumental/.test(low)) return 'bgm';
    if (/sfx|fx|whoosh|pop|click|hit|boom|riser|chime|ding/.test(low)) return 'sfx';
    if (/voice|vocal|mic|speech|talk|narrat|podcast|demo/.test(low)) return 'voice';
    return currentCount === 0 ? 'voice' : (currentCount === 1 ? 'bgm' : 'sfx');
  }

  function addTrackFromBuffer(buffer, name, forcedRole = null, opts = {}) {
    if (state.tracks.length >= MAX_TRACKS) {
      toast(`Maximum ${MAX_TRACKS} tracks reached.`, true);
      return false;
    }
    state.tracks.push({
      id: nextId++,
      name: name || `Track ${state.tracks.length + 1}`,
      buffer,
      peaks: computePeaks(buffer, 240),
      role: forcedRole || guessRole(name, state.tracks.length),
      volume: opts.volume != null ? opts.volume : 100,
      pan: opts.pan != null ? opts.pan : 0,
      offset: opts.offset != null ? opts.offset : 0,
      fadeIn: opts.fadeIn != null ? opts.fadeIn : 0,
      fadeOut: opts.fadeOut != null ? opts.fadeOut : 0,
      muted: false,
      solo: false
    });
    return true;
  }

  async function handleFiles(files) {
    if (!files || !files.length) return;
    const ctx = ensureAudioCtx();
    let added = 0;
    for (const file of files) {
      if (state.tracks.length >= MAX_TRACKS) {
        toast(`Stopped at ${MAX_TRACKS} tracks max.`);
        break;
      }
      try {
        const ab = await file.arrayBuffer();
        const buf = await ctx.decodeAudioData(ab.slice(0));
        addTrackFromBuffer(buf, file.name);
        added++;
      } catch (err) {
        toast(`Skipped ${file.name}: ${err.message}`, true);
      }
    }
    if (added > 0) {
      recomputeDuckEnvelope();
      renderTracks();
      syncControls();
      toast(`Added ${added} track${added > 1 ? 's' : ''}`);
    }
  }

  function synthesizeAmbientBgm(ctx, durationSec) {
    const sr = ctx.sampleRate;
    const dur = Math.max(8, durationSec);
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(2, len, sr);
    const left = buf.getChannelData(0);
    const right = buf.getChannelData(1);

    // Warm lush ambient chord progression (Am7 -> Fmaj7 -> Cmaj7 -> G6)
    const chords = [
      [110.0, 164.81, 196.0, 261.63],
      [87.31, 130.81, 164.81, 220.0],
      [130.81, 164.81, 196.0, 246.94],
      [98.0, 146.83, 196.0, 246.94]
    ];
    const chordDur = 3.2;

    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const chordIdx = Math.floor(t / chordDur) % chords.length;
      const localT = t % chordDur;
      // Soft crossfade envelope per chord bar
      const barEnv = Math.min(1, localT / 0.55) * Math.min(1, (chordDur - localT) / 0.55);
      const padLfo = 0.78 + 0.22 * Math.sin(2 * Math.PI * 0.4 * t);
      const pulse = 0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(Math.PI * 2 * t * 1.25)), 6);

      const notes = chords[chordIdx];
      let sL = 0;
      let sR = 0;
      for (let n = 0; n < notes.length; n++) {
        const f = notes[n];
        const det = (n % 2 === 0 ? 1 : -1) * 0.35;
        sL += Math.sin(2 * Math.PI * (f + det) * t) * (n === 0 ? 0.34 : 0.16);
        sR += Math.sin(2 * Math.PI * (f - det) * t) * (n === 0 ? 0.34 : 0.16);
      }
      // Subtle stereo shimmer
      const shimmer = Math.sin(2 * Math.PI * notes[3] * 2 * t) * 0.045 * pulse;
      const masterEnv = Math.min(1, t / 0.6) * Math.min(1, (dur - t) / 1.0);
      left[i] = (sL * padLfo + shimmer) * barEnv * masterEnv * 0.58;
      right[i] = (sR * padLfo - shimmer * 0.7) * barEnv * masterEnv * 0.58;
    }
    return buf;
  }

  async function loadDemoMix() {
    stopPlayback(true);
    els.demoBtn.disabled = true;
    try {
      const ctx = ensureAudioCtx();
      const resp = await fetch('./demo.wav');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const ab = await resp.arrayBuffer();
      const voiceBuf = await ctx.decodeAudioData(ab.slice(0));
      const bgmBuf = synthesizeAmbientBgm(ctx, Math.max(12, voiceBuf.duration + 3.2));

      state.tracks = [];
      addTrackFromBuffer(voiceBuf, 'demo_voiceover.wav', 'voice', { volume: 112, offset: 1.0, fadeIn: 0.1, fadeOut: 0.1 });
      addTrackFromBuffer(bgmBuf, 'ambient_bgm_synth.wav', 'bgm', { volume: 78, offset: 0.0, fadeIn: 0.6, fadeOut: 1.4 });
      state.offset = 0;
      recomputeDuckEnvelope();
      renderTracks();
      syncControls();
      toast('Loaded Demo Voice + Ambient BGM. Hit Play Mix to hear auto-ducking!');
    } catch (err) {
      toast('Demo mix failed to load: ' + err.message, true);
    } finally {
      els.demoBtn.disabled = false;
    }
  }

  function encodeWav16(audioBuffer) {
    const numCh = audioBuffer.numberOfChannels;
    const sr = audioBuffer.sampleRate;
    const len = audioBuffer.length;
    const blockAlign = numCh * 2;
    const dataBytes = len * blockAlign;
    const ab = new ArrayBuffer(44 + dataBytes);
    const dv = new DataView(ab);
    const writeStr = (off, str) => {
      for (let i = 0; i < str.length; i++) dv.setUint8(off + i, str.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    dv.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, numCh, true);
    dv.setUint32(24, sr, true);
    dv.setUint32(28, sr * blockAlign, true);
    dv.setUint16(32, blockAlign, true);
    dv.setUint16(34, 16, true);
    writeStr(36, 'data');
    dv.setUint32(40, dataBytes, true);

    const chs = [];
    for (let c = 0; c < numCh; c++) chs.push(audioBuffer.getChannelData(c));
    let off = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = Math.max(-1, Math.min(1, chs[c][i]));
        dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        off += 2;
      }
    }
    return new Blob([ab], { type: 'audio/wav' });
  }

  function normalizeBuffer(buffer, targetDb = -1.0) {
    let peak = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const d = buffer.getChannelData(c);
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak < 1e-5) return buffer;
    const scale = dbToLin(targetDb) / peak;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const d = buffer.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i] * scale));
    }
    return buffer;
  }

  function setProgress(show, text = '', pct = 0) {
    els.progCard.hidden = !show;
    els.progText.textContent = text;
    els.progPct.textContent = `${Math.round(pct)}%`;
    els.progFill.style.width = `${clamp(pct, 0, 100)}%`;
  }

  async function exportMixWav() {
    if (!state.tracks.length || state.busy) return;
    recomputeDuckEnvelope();
    if (state.totalDuration <= 0.05) return;
    state.busy = true;
    syncControls();
    setProgress(true, 'Building multi-track mix graph...', 20);
    try {
      const sr = state.tracks[0].buffer.sampleRate || 48000;
      const totalFrames = Math.ceil(state.totalDuration * sr);
      const OfflineAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const offCtx = new OfflineAC(2, totalFrames, sr);

      const master = offCtx.createGain();
      master.gain.value = clamp(state.masterGain, 0, 150) / 100;
      master.connect(offCtx.destination);

      for (const tr of state.tracks) {
        if (!tr.buffer || !isTrackAudible(tr)) continue;
        const src = offCtx.createBufferSource();
        src.buffer = tr.buffer;

        const volGain = offCtx.createGain();
        volGain.gain.value = clamp(tr.volume, 0, 200) / 100;

        const fadeGain = offCtx.createGain();
        const duckGain = offCtx.createGain();
        duckGain.gain.value = 1;

        const pan = offCtx.createStereoPanner();
        pan.pan.value = clamp(tr.pan, -100, 100) / 100;

        src.connect(volGain);
        volGain.connect(fadeGain);
        fadeGain.connect(duckGain);
        duckGain.connect(pan);
        pan.connect(master);

        const startWhen = Math.max(0, tr.offset);
        applyTrackFades(fadeGain.gain, startWhen, 0, tr.buffer.duration, tr.fadeIn, tr.fadeOut);

        if (tr.role === 'bgm' && state.duckEnabled && tr.buffer.duration > 0.03) {
          const curve = sliceDuckCurve(startWhen, startWhen + tr.buffer.duration);
          try { duckGain.gain.setValueCurveAtTime(curve, startWhen, tr.buffer.duration); } catch {}
        }
        src.start(startWhen);
      }

      setProgress(true, 'Rendering stereo mixdown...', 58);
      const rendered = await offCtx.startRendering();
      if (state.normalize) {
        setProgress(true, 'Normalizing peak to -1.0 dB...', 82);
        normalizeBuffer(rendered, -1.0);
      }
      setProgress(true, 'Encoding 16-bit stereo WAV...', 94);
      const wavBlob = encodeWav16(rendered);
      const fname = makeFilename('audio-mixer', 'wav');
      saveBlob(wavBlob, fname);
      setProgress(true, `Saved ${fname}`, 100);
      toast(`Exported ${fname} (${fmtBytes(wavBlob.size)})`);
      setTimeout(() => setProgress(false), 1200);
    } catch (err) {
      setProgress(false);
      toast('Export failed: ' + err.message, true);
    } finally {
      state.busy = false;
      syncControls();
    }
  }

  function refreshDuckAndPlayback(restartIfPlaying = false) {
    recomputeDuckEnvelope();
    syncControls();
    drawAllCanvases();
    if (restartIfPlaying && state.playing) {
      startPlayback(currentPlayhead());
    }
  }

  function bindEvents() {
    wireDropzone(els.drop, els.fileInput, handleFiles);
    els.pickBtn.addEventListener('click', () => els.fileInput.click());
    els.demoBtn.addEventListener('click', loadDemoMix);
    els.clearBtn.addEventListener('click', () => {
      stopPlayback(true);
      state.tracks = [];
      recomputeDuckEnvelope();
      renderTracks();
      syncControls();
      toast('Cleared all tracks');
    });

    els.playBtn.addEventListener('click', () => {
      if (state.playing) stopPlayback(false);
      else startPlayback();
    });
    els.stopBtn.addEventListener('click', () => stopPlayback(true));
    els.exportBtn.addEventListener('click', exportMixWav);

    els.scrub.addEventListener('input', () => {
      if (!state.tracks.length) return;
      const t = Number(els.scrub.value);
      state.offset = t;
      if (state.playing) startPlayback(t);
      else {
        syncControls();
        drawAllCanvases();
      }
    });

    els.envCanvas.addEventListener('click', e => {
      if (state.totalDuration <= 0.05) return;
      const r = els.envCanvas.getBoundingClientRect();
      const t = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1) * state.totalDuration;
      state.offset = t;
      if (state.playing) startPlayback(t);
      else { syncControls(); drawAllCanvases(); }
    });

    // Track Rack delegated events
    els.trackList.addEventListener('change', e => {
      const card = e.target.closest('.am-track[data-track-id]');
      if (!card) return;
      const tr = state.tracks.find(t => t.id === Number(card.dataset.trackId));
      if (!tr) return;
      if (e.target.dataset.act === 'role') {
        tr.role = e.target.value;
        recomputeDuckEnvelope();
        renderTracks();
        syncControls();
        if (state.playing) startPlayback(currentPlayhead());
      }
    });

    els.trackList.addEventListener('click', e => {
      const canvas = e.target.closest('canvas[data-wave-id]');
      if (canvas && state.totalDuration > 0.05) {
        const r = canvas.getBoundingClientRect();
        const t = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1) * state.totalDuration;
        state.offset = t;
        if (state.playing) startPlayback(t);
        else { syncControls(); drawAllCanvases(); }
        return;
      }
      const btn = e.target.closest('button[data-act]');
      const card = e.target.closest('.am-track[data-track-id]');
      if (!btn || !card) return;
      const id = Number(card.dataset.trackId);
      const tr = state.tracks.find(t => t.id === id);
      if (!tr) return;
      const isGainToggle = btn.dataset.act === 'mute' || btn.dataset.act === 'solo';
      if (btn.dataset.act === 'mute') tr.muted = !tr.muted;
      else if (btn.dataset.act === 'solo') tr.solo = !tr.solo;
      else if (btn.dataset.act === 'remove') {
        state.tracks = state.tracks.filter(t => t.id !== id);
        if (!state.tracks.length) stopPlayback(true);
      }
      recomputeDuckEnvelope();
      renderTracks();
      syncControls();
      if (state.playing) {
        if (isGainToggle && activeNodes && audioCtx) {
          let needsRestart = false;
          for (const t of state.tracks) {
            const tn = activeNodes.trackNodes.get(t.id);
            const aud = isTrackAudible(t);
            if (tn) {
              tn.volGain.gain.setTargetAtTime(aud ? clamp(t.volume, 0, 200) / 100 : 0, audioCtx.currentTime, 0.015);
            } else if (aud && t.buffer && t.offset + t.buffer.duration > currentPlayhead()) {
              needsRestart = true;
            }
          }
          if (needsRestart) startPlayback(currentPlayhead());
        } else if (!isGainToggle) {
          startPlayback(currentPlayhead());
        }
      }
    });

    els.trackList.addEventListener('input', e => {
      const ctrl = e.target.dataset.ctrl;
      if (!ctrl) return;
      const card = e.target.closest('.am-track[data-track-id]');
      if (!card) return;
      const tr = state.tracks.find(t => t.id === Number(card.dataset.trackId));
      if (!tr) return;
      const v = Number(e.target.value);
      tr[ctrl] = v;
      const lbl = card.querySelector(`[data-lbl="${ctrl}"]`);
      if (lbl) {
        if (ctrl === 'volume') lbl.textContent = `${Math.round(v)}%`;
        else if (ctrl === 'pan') lbl.textContent = v === 0 ? 'C' : (v < 0 ? `${Math.abs(v)}L` : `${v}R`);
        else lbl.textContent = `${v.toFixed(1)}s`;
      }
      if (activeNodes && audioCtx && activeNodes.trackNodes) {
        const tn = activeNodes.trackNodes.get(tr.id);
        if (tn) {
          if (ctrl === 'volume') tn.volGain.gain.setTargetAtTime(clamp(v, 0, 200) / 100, audioCtx.currentTime, 0.02);
          if (ctrl === 'pan') tn.panNode.pan.setTargetAtTime(clamp(v, -100, 100) / 100, audioCtx.currentTime, 0.02);
        }
      }
      recomputeDuckEnvelope();
      syncControls();
      drawAllCanvases();
    });

    els.trackList.addEventListener('change', e => {
      const ctrl = e.target.dataset.ctrl;
      if (!ctrl || ctrl === 'volume' || ctrl === 'pan') return;
      if (state.playing) startPlayback(currentPlayhead());
    });

    // Global ducking controls
    els.duckToggle.addEventListener('change', () => {
      state.duckEnabled = els.duckToggle.checked;
      refreshDuckAndPlayback(true);
    });
    const duckSliders = [
      [els.duckDb, 'duckDb'],
      [els.thr, 'thresholdDb'],
      [els.atk, 'attackMs'],
      [els.rel, 'releaseMs']
    ];
    duckSliders.forEach(([el, key]) => {
      el.addEventListener('input', () => {
        state[key] = Number(el.value);
        refreshDuckAndPlayback(false);
      });
      el.addEventListener('change', () => {
        if (state.playing) startPlayback(currentPlayhead());
      });
    });

    document.querySelectorAll('button[data-duck-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.duckPreset;
        document.querySelectorAll('button[data-duck-preset]').forEach(x => x.classList.toggle('btn-primary', x === btn));
        state.duckEnabled = true;
        if (p === 'subtle') { state.duckDb = -6; state.thresholdDb = -28; state.attackMs = 150; state.releaseMs = 420; }
        else if (p === 'podcast') { state.duckDb = -12; state.thresholdDb = -30; state.attackMs = 120; state.releaseMs = 480; }
        else if (p === 'deep') { state.duckDb = -18; state.thresholdDb = -32; state.attackMs = 70; state.releaseMs = 640; }
        refreshDuckAndPlayback(true);
      });
    });

    els.master.addEventListener('input', () => {
      state.masterGain = Number(els.master.value);
      if (activeNodes && audioCtx) {
        activeNodes.masterGain.gain.setTargetAtTime(clamp(state.masterGain, 0, 150) / 100, audioCtx.currentTime, 0.02);
      }
      syncControls();
    });

    els.normChk.addEventListener('change', () => {
      state.normalize = els.normChk.checked;
    });

    document.addEventListener('keydown', e => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
      if (e.code === 'Space' && state.tracks.length) {
        e.preventDefault();
        if (state.playing) stopPlayback(false);
        else startPlayback();
      }
    });

    window.addEventListener('resize', drawAllCanvases);
    new MutationObserver(() => drawAllCanvases()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  bindEvents();
  syncControls();
  drawAllCanvases();

  if (window.HeliumAI) {
    window.HeliumAI.init('audio-mixer', {
      slug: '/audio-mixer',
      capture() {
        return {
          duckEnabled: Boolean(state.duckEnabled),
          duckDb: Number(state.duckDb),
          thresholdDb: Number(state.thresholdDb),
          attackMs: Number(state.attackMs),
          releaseMs: Number(state.releaseMs),
          masterGain: Number(state.masterGain),
          normalize: Boolean(state.normalize)
        };
      },
      apply(s) {
        if (!s || typeof s !== 'object') return;
        if (s.duckEnabled != null) state.duckEnabled = Boolean(s.duckEnabled);
        if (s.duckDb != null && Number.isFinite(Number(s.duckDb))) state.duckDb = clamp(s.duckDb, -24, -3);
        if (s.thresholdDb != null && Number.isFinite(Number(s.thresholdDb))) state.thresholdDb = clamp(s.thresholdDb, -48, -12);
        if (s.attackMs != null && Number.isFinite(Number(s.attackMs))) state.attackMs = clamp(s.attackMs, 20, 500);
        if (s.releaseMs != null && Number.isFinite(Number(s.releaseMs))) state.releaseMs = clamp(s.releaseMs, 120, 1600);
        if (s.masterGain != null && Number.isFinite(Number(s.masterGain))) state.masterGain = clamp(s.masterGain, 0, 150);
        if (s.normalize != null) state.normalize = Boolean(s.normalize);
        refreshDuckAndPlayback(true);
      },
      describe(s) {
        const on = s.duckEnabled === false ? 'OFF' : 'ON';
        const db = s.duckDb != null ? `${Number(s.duckDb).toFixed(1)} dB` : '-12.0 dB';
        const ar = (s.attackMs != null || s.releaseMs != null)
          ? ` | ${s.attackMs != null ? s.attackMs : 120}ms / ${s.releaseMs != null ? s.releaseMs : 480}ms`
          : '';
        return `Auto-Duck ${on} (${db})${ar}`;
      }
    });
  }
})();
