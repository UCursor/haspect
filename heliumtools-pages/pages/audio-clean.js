(() => {
  'use strict';

  const { mountShell, toast, saveBlob, fmtTime, fmtBytes, wireDropzone } = window.HeliumShell;
  mountShell({
    activeId: 'audio-clean',
    title: 'Audio Cleaner',
    subtitle: 'Denoise, EQ, compress & normalize voice with live A/B'
  });

  const PRESETS = {
    podcast: {
      label: 'Podcast Voice',
      hpf: 90, low: 0, eq: 3.5, high: 0, deEss: 3.0, lp: 16500, comp: 55, gate: -44, normOn: true, norm: -1.0
    },
    phone: {
      label: 'Phone Fix',
      hpf: 135, low: 0, eq: 5.0, high: -1.0, deEss: 6.5, lp: 10500, comp: 72, gate: -38, normOn: true, norm: -1.0
    },
    broadcast: {
      label: 'Broadcast Warm',
      hpf: 68, low: 1.0, eq: 2.0, high: 0.5, deEss: 4.0, lp: 14500, comp: 68, gate: -48, normOn: true, norm: -0.8
    },
    commentary: {
      label: 'Crisp Commentary',
      hpf: 100, low: 0, eq: 4.5, high: 1.5, deEss: 2.5, lp: 18500, comp: 60, gate: -40, normOn: true, norm: -1.0
    },
    'studio-broadcast': {
      label: 'Studio Broadcast',
      hpf: 60, low: 2.5, eq: 2.5, high: 1.5, deEss: 3.5, lp: 18000, comp: 70, gate: -50, normOn: true, norm: -1.0, lufs: -14
    },
    asmr: {
      label: 'ASMR Whisper',
      hpf: 80, low: 1.5, eq: 1.0, high: -2.0, deEss: 5.0, lp: 9000, comp: 35, gate: -52, normOn: true, norm: -1.5, lufs: -16
    },
    vinyl: {
      label: 'Warm Vinyl Voice',
      hpf: 70, low: 3.0, eq: 1.5, high: -3.0, deEss: 4.0, lp: 11000, comp: 45, gate: -46, normOn: true, norm: -0.8, lufs: -16
    },
    flat: {
      label: 'Flat / Bypass',
      hpf: 40, low: 0, eq: 0, high: 0, deEss: 0, lp: 20000, comp: 0, gate: -80, normOn: false, norm: -1.0
    }
  };

  const els = {
    dropCard: document.getElementById('acDropCard'),
    drop: document.getElementById('acDrop'),
    pickBtn: document.getElementById('acPickBtn'),
    fileInput: document.getElementById('acFileInput'),
    workspace: document.getElementById('acWorkspace'),
    filePill: document.getElementById('acFilePill'),
    metaPill: document.getElementById('acMetaPill'),
    sizePill: document.getElementById('acSizePill'),
    replaceBtn: document.getElementById('acReplaceBtn'),
    resetBtn: document.getElementById('acResetBtn'),
    waveWrap: document.getElementById('acWaveWrap'),
    waveCanvas: document.getElementById('acWaveCanvas'),
    waveBadge: document.getElementById('acWaveBadge'),
    playBtn: document.getElementById('acPlayBtn'),
    playIcon: document.getElementById('acPlayIcon'),
    playLabel: document.getElementById('acPlayLabel'),
    stopBtn: document.getElementById('acStopBtn'),
    timeReadout: document.getElementById('acTimeReadout'),
    modeOrig: document.getElementById('acModeOrig'),
    modeEnh: document.getElementById('acModeEnh'),
    liveDb: document.getElementById('acLiveDb'),
    liveBar: document.getElementById('acLiveBar'),
    gateState: document.getElementById('acGateState'),
    gateBar: document.getElementById('acGateBar'),
    statOrigPeak: document.getElementById('acStatOrigPeak'),
    statOrigRms: document.getElementById('acStatOrigRms'),
    statLufs: document.getElementById('acStatLufs'),
    statTargetPeak: document.getElementById('acStatTargetPeak'),
    curveCanvas: document.getElementById('acCurveCanvas'),
    curveMeta: document.getElementById('acCurveMeta'),
    lufsSeg: document.getElementById('acLufsSeg'),
    lufsLbl: document.getElementById('acLufsLbl'),
    progCard: document.getElementById('acProgCard'),
    progText: document.getElementById('acProgText'),
    progPct: document.getElementById('acProgPct'),
    progFill: document.getElementById('acProgFill'),
    activePresetLbl: document.getElementById('acActivePresetLbl'),
    hpf: document.getElementById('acHpf'),
    hpfVal: document.getElementById('acHpfVal'),
    low: document.getElementById('acLow'),
    lowVal: document.getElementById('acLowVal'),
    eq: document.getElementById('acEq'),
    eqVal: document.getElementById('acEqVal'),
    high: document.getElementById('acHigh'),
    highVal: document.getElementById('acHighVal'),
    bypassOn: document.getElementById('acBypassOn'),
    deEss: document.getElementById('acDeEss'),
    deEssVal: document.getElementById('acDeEssVal'),
    lp: document.getElementById('acLp'),
    lpVal: document.getElementById('acLpVal'),
    comp: document.getElementById('acComp'),
    compVal: document.getElementById('acCompVal'),
    gate: document.getElementById('acGate'),
    gateVal: document.getElementById('acGateVal'),
    normOn: document.getElementById('acNormOn'),
    norm: document.getElementById('acNorm'),
    normVal: document.getElementById('acNormVal'),
    exportWav: document.getElementById('acExportWav'),
    exportMp3: document.getElementById('acExportMp3'),
    exportVideo: document.getElementById('acExportVideo'),
    videoNote: document.getElementById('acVideoNote')
  };

  let state = {
    file: null,
    isVideo: false,
    buffer: null,
    origPeakLinear: 1,
    origRmsDb: -60,
    origLufs: -60,
    targetLufs: null,
    peaks: new Float32Array(0),
    mode: 'enhanced',
    playing: false,
    offset: 0,
    startedAt: 0,
    busy: false,
    gateEnvGain: 1,
    presetKey: 'podcast',
    params: { ...PRESETS.podcast }
  };

  let audioCtx = null;
  let sourceNode = null;
  let dryGain = null;
  let wetGain = null;
  let hpfNode = null;
  let lowNode = null;
  let eqNode = null;
  let highNode = null;
  let deEssNode = null;
  let lpNode = null;
  let compNode = null;
  let gateNode = null;
  let makeupNode = null;
  let meterPreNode = null;
  let meterPostNode = null;
  let rafId = 0;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function linearToDb(v) {
    return v > 1e-6 ? 20 * Math.log10(v) : -120;
  }

  function dbToLinear(db) {
    return Math.pow(10, db / 20);
  }

  function getCompSettings(amount) {
    const t = Math.max(0, Math.min(1, amount / 100));
    if (t <= 0.001) return { threshold: 0, ratio: 1, knee: 0, attack: 0.005, release: 0.15, makeupDb: 0 };
    const threshold = -10 - t * 24;
    const ratio = 1 + t * 7;
    const makeupDb = t * 5.5;
    return { threshold, ratio, knee: 14, attack: 0.006, release: 0.18, makeupDb };
  }

  function estimateMakeupLinear() {
    const comp = getCompSettings(state.params.comp);
    let gain = dbToLinear(comp.makeupDb);
    if (state.params.normOn && state.origPeakLinear > 1e-4) {
      const targetLin = dbToLinear(state.params.norm);
      const normEstimate = Math.min(6, targetLin / (state.origPeakLinear * Math.max(1, gain * 0.65)));
      gain *= Math.max(0.25, normEstimate);
    }
    return Math.min(8, Math.max(0.2, gain));
  }

  function syncLabels() {
    const p = state.params;
    els.hpfVal.textContent = `${p.hpf} Hz`;
    if (els.lowVal) els.lowVal.textContent = `${Number(p.low || 0) >= 0 ? '+' : ''}${Number(p.low || 0).toFixed(1)} dB`;
    els.eqVal.textContent = `${p.eq >= 0 ? '+' : ''}${Number(p.eq).toFixed(1)} dB`;
    if (els.highVal) els.highVal.textContent = `${Number(p.high || 0) >= 0 ? '+' : ''}${Number(p.high || 0).toFixed(1)} dB`;
    els.deEssVal.textContent = `-${Number(p.deEss).toFixed(1)} dB`;
    els.lpVal.textContent = p.lp >= 19900 ? 'Off (20 kHz)' : `${(p.lp / 1000).toFixed(1)} kHz`;
    const comp = getCompSettings(p.comp);
    els.compVal.textContent = p.comp <= 0 ? 'Off' : `${comp.ratio.toFixed(1)}:1 · ${comp.threshold.toFixed(0)} dB`;
    els.gateVal.textContent = p.gate <= -79 ? 'Off' : `${p.gate} dB`;
    els.normVal.textContent = `${Number(p.norm).toFixed(1)} dB`;
    els.norm.disabled = !p.normOn;
    els.statTargetPeak.textContent = p.normOn ? `${Number(p.norm).toFixed(1)} dB` : 'Bypass';
    if (els.lufsLbl) {
      els.lufsLbl.textContent = !p.normOn ? 'Bypass' : (state.targetLufs != null ? `${state.targetLufs} LUFS` : 'Peak only');
    }
    if (els.lufsSeg) {
      els.lufsSeg.querySelectorAll('button').forEach(b => {
        b.classList.toggle('active', p.normOn && state.targetLufs === Number(b.dataset.lufs));
        b.disabled = !p.normOn;
      });
    }
    drawEqCurve();
  }

  function estimateBufferLufs(buffer) {
    const chs = buffer.numberOfChannels;
    const len = buffer.length;
    const block = Math.max(128, Math.floor(buffer.sampleRate * 0.4));
    const blocks = [];
    for (let start = 0; start < len; start += block) {
      const end = Math.min(len, start + block);
      let sumSq = 0;
      const cnt = Math.max(1, end - start);
      const step = Math.max(1, Math.floor(cnt / 1200));
      let n = 0;
      for (let i = start; i < end; i += step) {
        let s = 0;
        for (let c = 0; c < chs; c++) s += buffer.getChannelData(c)[i];
        s /= chs;
        sumSq += s * s;
        n++;
      }
      const meanSq = n > 0 ? sumSq / n : 0;
      if (meanSq > 1e-7) blocks.push(meanSq);
    }
    if (!blocks.length) return -60;
    const avg = blocks.reduce((a, b) => a + b, 0) / blocks.length;
    const relThr = avg * Math.pow(10, -10 / 10);
    const gated = blocks.filter(v => v >= relThr);
    const finalMean = gated.length ? gated.reduce((a, b) => a + b, 0) / gated.length : avg;
    return Math.max(-60, -0.691 + 10 * Math.log10(Math.max(finalMean, 1e-9)));
  }

  function drawEqCurve(freqBins = null) {
    const canvas = els.curveCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 560));
    const h = 92;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#030303';
    ctx.fillRect(0, 0, w, h);

    const minF = 20;
    const maxF = 20000;
    const logMin = Math.log10(minF);
    const logMax = Math.log10(maxF);
    const xOfF = f => ((Math.log10(f) - logMin) / (logMax - logMin)) * w;
    const yOfDb = db => (h / 2) - (Math.max(-18, Math.min(18, db)) / 18) * (h * 0.44);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    [100, 1000, 10000].forEach(f => {
      const x = Math.round(xOfF(f)) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    });
    ctx.moveTo(0, Math.round(h / 2) + 0.5);
    ctx.lineTo(w, Math.round(h / 2) + 0.5);
    ctx.stroke();

    // Live FFT spectrum overlay during playback
    if (freqBins && audioCtx) {
      const nyq = audioCtx.sampleRate / 2;
      const nBins = freqBins.length;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      const barCount = 64;
      for (let i = 0; i < barCount; i++) {
        const f = minF * Math.pow(maxF / minF, i / barCount);
        const idx = Math.min(nBins - 1, Math.max(0, Math.round((f / nyq) * nBins)));
        const mag = freqBins[idx] / 255;
        const bh = mag * (h - 14);
        const bx = (i / barCount) * w;
        const bw = Math.max(2, w / barCount - 1.5);
        ctx.fillRect(bx, h - bh, bw, bh);
      }
    }

    // Frequency response curve using analytical biquad magnitudes
    const p = state.params;
    const sr = (state.buffer && state.buffer.sampleRate) || 48000;
    function biquadDb(type, fc, q, gainDb, f) {
      const w0 = (2 * Math.PI * fc) / sr;
      const cosW0 = Math.cos(w0);
      const sinW0 = Math.sin(w0);
      const alpha = sinW0 / (2 * q);
      const A = Math.pow(10, gainDb / 40);
      let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
      if (type === 'highpass') {
        b0 = (1 + cosW0) / 2; b1 = -(1 + cosW0); b2 = (1 + cosW0) / 2;
        a0 = 1 + alpha; a1 = -2 * cosW0; a2 = 1 - alpha;
      } else if (type === 'lowpass') {
        b0 = (1 - cosW0) / 2; b1 = 1 - cosW0; b2 = (1 - cosW0) / 2;
        a0 = 1 + alpha; a1 = -2 * cosW0; a2 = 1 - alpha;
      } else if (type === 'peaking') {
        b0 = 1 + alpha * A; b1 = -2 * cosW0; b2 = 1 - alpha * A;
        a0 = 1 + alpha / A; a1 = -2 * cosW0; a2 = 1 - alpha / A;
      } else if (type === 'lowshelf') {
        const sqA = Math.sqrt(A);
        b0 = A * ((A + 1) - (A - 1) * cosW0 + 2 * sqA * alpha);
        b1 = 2 * A * ((A - 1) - (A + 1) * cosW0);
        b2 = A * ((A + 1) - (A - 1) * cosW0 - 2 * sqA * alpha);
        a0 = (A + 1) + (A - 1) * cosW0 + 2 * sqA * alpha;
        a1 = -2 * ((A - 1) + (A + 1) * cosW0);
        a2 = (A + 1) + (A - 1) * cosW0 - 2 * sqA * alpha;
      } else if (type === 'highshelf') {
        const sqA = Math.sqrt(A);
        b0 = A * ((A + 1) + (A - 1) * cosW0 + 2 * sqA * alpha);
        b1 = -2 * A * ((A - 1) + (A + 1) * cosW0);
        b2 = A * ((A + 1) + (A - 1) * cosW0 - 2 * sqA * alpha);
        a0 = (A + 1) - (A - 1) * cosW0 + 2 * sqA * alpha;
        a1 = 2 * ((A - 1) - (A + 1) * cosW0);
        a2 = (A + 1) - (A - 1) * cosW0 - 2 * sqA * alpha;
      }
      const w1 = (2 * Math.PI * f) / sr;
      const c1 = Math.cos(w1), s1 = Math.sin(w1);
      const c2 = Math.cos(2 * w1), s2 = Math.sin(2 * w1);
      const numRe = b0 + b1 * c1 + b2 * c2;
      const numIm = -(b1 * s1 + b2 * s2);
      const denRe = a0 + a1 * c1 + a2 * c2;
      const denIm = -(a1 * s1 + a2 * s2);
      const magSq = (numRe * numRe + numIm * numIm) / Math.max(1e-12, denRe * denRe + denIm * denIm);
      return 10 * Math.log10(Math.max(magSq, 1e-8));
    }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const f = minF * Math.pow(maxF / minF, i / steps);
      let db = 0;
      db += biquadDb('highpass', p.hpf, 0.707, 0, f);
      db += biquadDb('lowshelf', 180, 0.707, p.low || 0, f);
      db += biquadDb('peaking', 3000, 1.1, p.eq, f);
      db += biquadDb('highshelf', 9000, 0.707, p.high || 0, f);
      db += biquadDb('peaking', 6500, 2.4, -p.deEss, f);
      if (p.lp < 19900) db += biquadDb('lowpass', p.lp, 0.707, 0, f);
      const x = xOfF(f);
      const y = yOfDb(db);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Frequency labels
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.textBaseline = 'bottom';
    [[100, '100Hz'], [1000, '1k'], [10000, '10k']].forEach(([f, lbl]) => {
      ctx.fillText(lbl, xOfF(f) + 3, h - 2);
    });
    if (els.curveMeta) {
      els.curveMeta.textContent = `HPF ${p.hpf}Hz · 3k ${p.eq >= 0 ? '+' : ''}${Number(p.eq).toFixed(1)}dB · 6.5k -${Number(p.deEss).toFixed(1)}dB`;
    }
  }

  function applyGraphParams() {
    if (!audioCtx || !hpfNode) return;
    const now = audioCtx.currentTime;
    const p = state.params;
    hpfNode.frequency.setTargetAtTime(p.hpf, now, 0.02);
    if (lowNode) lowNode.gain.setTargetAtTime(p.low || 0, now, 0.02);
    eqNode.gain.setTargetAtTime(p.eq, now, 0.02);
    if (highNode) highNode.gain.setTargetAtTime(p.high || 0, now, 0.02);
    deEssNode.gain.setTargetAtTime(-p.deEss, now, 0.02);
    lpNode.frequency.setTargetAtTime(p.lp, now, 0.02);
    const comp = getCompSettings(p.comp);
    compNode.threshold.setTargetAtTime(comp.threshold, now, 0.02);
    compNode.ratio.setTargetAtTime(comp.ratio, now, 0.02);
    compNode.knee.setTargetAtTime(comp.knee, now, 0.02);
    compNode.attack.setTargetAtTime(comp.attack, now, 0.02);
    compNode.release.setTargetAtTime(comp.release, now, 0.02);
    makeupNode.gain.setTargetAtTime(estimateMakeupLinear(), now, 0.03);
    dryGain.gain.setTargetAtTime(state.mode === 'original' ? 1 : 0, now, 0.015);
    wetGain.gain.setTargetAtTime(state.mode === 'enhanced' ? 1 : 0, now, 0.015);
  }

  function setMode(mode) {
    state.mode = mode;
    const enh = mode === 'enhanced';
    els.modeOrig.classList.toggle('active', !enh);
    els.modeOrig.setAttribute('aria-selected', String(!enh));
    els.modeEnh.classList.toggle('active', enh);
    els.modeEnh.setAttribute('aria-selected', String(enh));
    els.waveBadge.textContent = enh ? 'Enhanced' : 'Original';
    els.waveBadge.classList.toggle('enh', enh);
    if (els.bypassOn) els.bypassOn.checked = !enh;
    applyGraphParams();
    drawWaveform();
  }

  function computeAnalysis(buffer) {
    const chs = buffer.numberOfChannels;
    const len = buffer.length;
    let peak = 0;
    let sumSq = 0;
    const step = Math.max(1, Math.floor(len / 200000));
    let count = 0;
    for (let i = 0; i < len; i += step) {
      let s = 0;
      for (let c = 0; c < chs; c++) s += buffer.getChannelData(c)[i];
      s /= chs;
      const a = Math.abs(s);
      if (a > peak) peak = a;
      sumSq += s * s;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    state.origPeakLinear = Math.max(peak, 1e-6);
    state.origRmsDb = linearToDb(rms);
    state.origLufs = estimateBufferLufs(buffer);

    const bins = 900;
    const peaks = new Float32Array(bins);
    const block = Math.max(1, Math.floor(len / bins));
    const ch0 = buffer.getChannelData(0);
    const ch1 = chs > 1 ? buffer.getChannelData(1) : null;
    for (let b = 0; b < bins; b++) {
      const start = b * block;
      const end = Math.min(len, start + block);
      let maxV = 0;
      const innerStep = Math.max(1, Math.floor((end - start) / 160));
      for (let i = start; i < end; i += innerStep) {
        let v = Math.abs(ch0[i]);
        if (ch1) v = Math.max(v, Math.abs(ch1[i]));
        if (v > maxV) maxV = v;
      }
      peaks[b] = maxV;
    }
    state.peaks = peaks;

    els.statOrigPeak.textContent = `${linearToDb(state.origPeakLinear).toFixed(1)} dB`;
    els.statOrigRms.textContent = `${state.origRmsDb.toFixed(1)} dB`;
    if (els.statLufs) els.statLufs.textContent = `${state.origLufs.toFixed(1)} LUFS`;
    drawEqCurve();
  }

  function currentTimePos() {
    if (!state.buffer) return 0;
    if (!state.playing || !audioCtx) return Math.min(state.offset, state.buffer.duration);
    return Math.min(state.buffer.duration, Math.max(0, state.offset + (audioCtx.currentTime - state.startedAt)));
  }

  function drawWaveform() {
    const canvas = els.waveCanvas;
    const wrap = els.waveWrap;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(140, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#030303';
    ctx.fillRect(0, 0, w, h);

    // Subtle centerline & horizontal guides
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.moveTo(0, h * 0.25);
    ctx.lineTo(w, h * 0.25);
    ctx.moveTo(0, h * 0.75);
    ctx.lineTo(w, h * 0.75);
    ctx.stroke();

    const peaks = state.peaks;
    if (!peaks.length || !state.buffer) return;

    const pos = currentTimePos();
    const progress = state.buffer.duration > 0 ? pos / state.buffer.duration : 0;
    const playX = progress * w;

    // Noise gate visual guide line when enhanced
    if (state.mode === 'enhanced' && state.params.gate > -79) {
      const gateLin = Math.min(1, dbToLinear(state.params.gate));
      const gy = (gateLin / Math.max(0.05, state.origPeakLinear)) * (h * 0.44);
      const clampedGy = Math.min(h * 0.44, gy);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, h / 2 - clampedGy);
      ctx.lineTo(w, h / 2 - clampedGy);
      ctx.moveTo(0, h / 2 + clampedGy);
      ctx.lineTo(w, h / 2 + clampedGy);
      ctx.stroke();
      ctx.restore();
    }

    const normScale = state.mode === 'enhanced' && state.params.normOn
      ? Math.min(2.2, dbToLinear(state.params.norm) / Math.max(0.08, state.origPeakLinear))
      : 1;
    const maxAmp = h * 0.43;
    const barStep = 3;
    const bars = Math.floor(w / barStep);

    for (let i = 0; i < bars; i++) {
      const idx = Math.floor((i / bars) * peaks.length);
      let amp = peaks[idx] * normScale;
      if (state.mode === 'enhanced' && state.params.gate > -79) {
        if (linearToDb(peaks[idx]) < state.params.gate) amp *= 0.2;
      }
      const bh = Math.max(2, Math.min(maxAmp, amp * maxAmp));
      const x = i * barStep;
      const played = x <= playX;
      if (state.mode === 'enhanced') {
        ctx.fillStyle = played ? '#ffffff' : 'rgba(255,255,255,0.34)';
      } else {
        ctx.fillStyle = played ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.2)';
      }
      ctx.fillRect(x, h / 2 - bh, 2, bh * 2);
    }

    // Playhead
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(playX) - 1, 0, 2, h);

    els.timeReadout.textContent = `${fmtTime(pos)} / ${fmtTime(state.buffer.duration)}`;
  }

  function stopPlayback(resetOffset = false) {
    if (sourceNode) {
      try { sourceNode.onended = null; sourceNode.stop(); sourceNode.disconnect(); } catch {}
      sourceNode = null;
    }
    if (state.playing && !resetOffset && audioCtx) {
      state.offset = Math.min(state.buffer ? state.buffer.duration : 0, state.offset + (audioCtx.currentTime - state.startedAt));
    }
    if (resetOffset) state.offset = 0;
    state.playing = false;
    els.playIcon.textContent = 'play_arrow';
    els.playLabel.textContent = 'Play';
    const eqStop = document.getElementById('acEq');
    if (eqStop) eqStop.classList.remove('is-on');
    cancelAnimationFrame(rafId);
    els.liveBar.style.width = '0%';
    els.liveDb.textContent = '-∞ dB';
    els.gateBar.style.width = '100%';
    els.gateState.textContent = 'Idle';
    drawWaveform();
  }

  function startPlayback(fromOffset = state.offset) {
    if (!state.buffer) return;
    stopPlayback(false);
    const ctx = ensureAudioCtx();
    if (fromOffset >= state.buffer.duration - 0.05) fromOffset = 0;
    state.offset = Math.max(0, fromOffset);

    sourceNode = ctx.createBufferSource();
    sourceNode.buffer = state.buffer;

    dryGain = ctx.createGain();
    wetGain = ctx.createGain();
    hpfNode = ctx.createBiquadFilter();
    hpfNode.type = 'highpass';
    hpfNode.Q.value = 0.707;

    lowNode = ctx.createBiquadFilter();
    lowNode.type = 'lowshelf';
    lowNode.frequency.value = 180;
    lowNode.Q.value = 0.707;

    eqNode = ctx.createBiquadFilter();
    eqNode.type = 'peaking';
    eqNode.frequency.value = 3000;
    eqNode.Q.value = 1.1;

    deEssNode = ctx.createBiquadFilter();
    deEssNode.type = 'peaking';
    deEssNode.frequency.value = 6500;
    deEssNode.Q.value = 2.4;

    highNode = ctx.createBiquadFilter();
    highNode.type = 'highshelf';
    highNode.frequency.value = 9000;
    highNode.Q.value = 0.707;

    lpNode = ctx.createBiquadFilter();
    lpNode.type = 'lowpass';
    lpNode.Q.value = 0.707;

    compNode = ctx.createDynamicsCompressor();
    gateNode = ctx.createGain();
    gateNode.gain.value = 1;
    makeupNode = ctx.createGain();

    meterPreNode = ctx.createAnalyser();
    meterPreNode.fftSize = 1024;
    meterPostNode = ctx.createAnalyser();
    meterPostNode.fftSize = 1024;

    // Dry path
    sourceNode.connect(dryGain);
    dryGain.connect(meterPostNode);

    // Wet (Enhanced) path
    sourceNode.connect(hpfNode);
    hpfNode.connect(lowNode);
    lowNode.connect(eqNode);
    eqNode.connect(deEssNode);
    deEssNode.connect(highNode);
    highNode.connect(lpNode);
    lpNode.connect(meterPreNode);
    lpNode.connect(gateNode);
    gateNode.connect(compNode);
    compNode.connect(makeupNode);
    makeupNode.connect(wetGain);
    wetGain.connect(meterPostNode);

    meterPostNode.connect(ctx.destination);

    applyGraphParams();
    state.startedAt = ctx.currentTime;
    state.playing = true;
    els.playIcon.textContent = 'pause';
    els.playLabel.textContent = 'Pause';
    const eqPlay = document.getElementById('acEq');
    if (eqPlay) eqPlay.classList.add('is-on');

    sourceNode.onended = () => {
      if (state.playing) {
        stopPlayback(true);
      }
    };
    sourceNode.start(0, state.offset);

    const preData = new Float32Array(meterPreNode.fftSize);
    const postData = new Float32Array(meterPostNode.fftSize);
    const freqData = new Uint8Array(meterPostNode.frequencyBinCount);

    const tick = () => {
      if (!state.playing) return;
      // Real-time noise gate envelope driven by RMS of filtered signal
      meterPreNode.getFloatTimeDomainData(preData);
      let preSum = 0;
      for (let i = 0; i < preData.length; i++) preSum += preData[i] * preData[i];
      const preDb = linearToDb(Math.sqrt(preSum / preData.length));
      const thr = state.params.gate;
      let targetGate = 1;
      if (state.mode === 'enhanced' && thr > -79 && preDb < thr) {
        targetGate = 0.08;
      }
      const tc = targetGate < state.gateEnvGain ? 0.09 : 0.008;
      state.gateEnvGain = targetGate;
      gateNode.gain.setTargetAtTime(targetGate, ctx.currentTime, tc);

      if (state.mode === 'original' || thr <= -79) {
        els.gateState.textContent = 'Bypass';
        els.gateBar.style.width = '100%';
      } else {
        const isOpen = targetGate > 0.5;
        els.gateState.textContent = isOpen ? 'Open' : 'Gated';
        els.gateBar.style.width = isOpen ? '100%' : '12%';
      }

      // Post-output meter
      meterPostNode.getFloatTimeDomainData(postData);
      let peak = 0;
      for (let i = 0; i < postData.length; i++) {
        const a = Math.abs(postData[i]);
        if (a > peak) peak = a;
      }
      const db = linearToDb(peak);
      els.liveDb.textContent = db < -72 ? '-∞ dB' : `${db.toFixed(1)} dB`;
      const pct = Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
      els.liveBar.style.width = `${pct}%`;
      els.liveBar.classList.toggle('clip', db > -0.3);

      drawWaveform();
      meterPostNode.getByteFrequencyData(freqData);
      drawEqCurve(freqData);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    state.params = { ...p };
    state.params.low = p.low || 0;
    state.params.high = p.high || 0;
    state.presetKey = key;
    state.targetLufs = p.lufs != null ? p.lufs : null;
    els.hpf.value = p.hpf;
    if (els.low) els.low.value = state.params.low;
    els.eq.value = p.eq;
    if (els.high) els.high.value = state.params.high;
    els.deEss.value = p.deEss;
    els.lp.value = p.lp;
    els.comp.value = p.comp;
    els.gate.value = p.gate;
    els.normOn.checked = p.normOn;
    els.norm.value = p.norm;
    els.activePresetLbl.textContent = p.label;
    document.querySelectorAll('.ac-preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.preset === key);
    });
    syncLabels();
    applyGraphParams();
    drawWaveform();
  }

  function markCustomPreset() {
    state.presetKey = 'custom';
    els.activePresetLbl.textContent = 'Custom';
    document.querySelectorAll('.ac-preset-btn').forEach(b => b.classList.remove('active'));
  }

  function setProgress(text, frac) {
    els.progCard.hidden = false;
    els.progText.textContent = text;
    const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
    els.progPct.textContent = `${pct}%`;
    els.progFill.style.width = `${pct}%`;
  }

  function hideProgress() {
    els.progCard.hidden = true;
  }

  function setBusy(b) {
    state.busy = b;
    els.exportWav.disabled = b;
    els.exportMp3.disabled = b;
    els.exportVideo.disabled = b;
  }

  // Offline render using OfflineAudioContext + sample-accurate noise gate + normalization
  async function renderEnhancedBuffer() {
    const src = state.buffer;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const offline = new OAC(src.numberOfChannels, src.length, src.sampleRate);
    const p = state.params;

    const sNode = offline.createBufferSource();
    sNode.buffer = src;

    const hpf = offline.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = p.hpf;
    hpf.Q.value = 0.707;

    const lowShelf = offline.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 180;
    lowShelf.Q.value = 0.707;
    lowShelf.gain.value = p.low || 0;

    const eq = offline.createBiquadFilter();
    eq.type = 'peaking';
    eq.frequency.value = 3000;
    eq.Q.value = 1.1;
    eq.gain.value = p.eq;

    const deEss = offline.createBiquadFilter();
    deEss.type = 'peaking';
    deEss.frequency.value = 6500;
    deEss.Q.value = 2.4;
    deEss.gain.value = -p.deEss;

    const highShelf = offline.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.value = 9000;
    highShelf.Q.value = 0.707;
    highShelf.gain.value = p.high || 0;

    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = p.lp;
    lp.Q.value = 0.707;

    const comp = offline.createDynamicsCompressor();
    const cs = getCompSettings(p.comp);
    comp.threshold.value = cs.threshold;
    comp.ratio.value = cs.ratio;
    comp.knee.value = cs.knee;
    comp.attack.value = cs.attack;
    comp.release.value = cs.release;

    sNode.connect(hpf);
    hpf.connect(lowShelf);
    lowShelf.connect(eq);
    eq.connect(deEss);
    deEss.connect(highShelf);
    highShelf.connect(lp);
    lp.connect(comp);
    comp.connect(offline.destination);
    sNode.start(0);

    const rendered = await offline.startRendering();

    // Apply smooth RMS noise gate if enabled
    if (p.gate > -79) {
      const sr = rendered.sampleRate;
      const len = rendered.length;
      const chs = rendered.numberOfChannels;
      const win = Math.max(64, Math.floor(sr * 0.01)); // 10ms RMS window
      const attackCoeff = Math.exp(-1 / (sr * 0.006));
      const releaseCoeff = Math.exp(-1 / (sr * 0.11));
      const holdSamples = Math.floor(sr * 0.08);
      const thrLin = dbToLinear(p.gate);
      const floorGain = 0.06;

      let env = 1;
      let hold = 0;
      const channels = Array.from({ length: chs }, (_, c) => rendered.getChannelData(c));
      let runningSq = 0;
      for (let i = 0; i < len; i++) {
        let mono = 0;
        for (let c = 0; c < chs; c++) mono += Math.abs(channels[c][i]);
        mono /= chs;
        runningSq = runningSq * 0.992 + mono * mono * 0.008;
        const rms = Math.sqrt(runningSq);
        let target;
        if (rms >= thrLin) {
          target = 1;
          hold = holdSamples;
        } else if (hold > 0) {
          hold--;
          target = 1;
        } else {
          target = floorGain;
        }
        const coeff = target > env ? attackCoeff : releaseCoeff;
        env = coeff * env + (1 - coeff) * target;
        for (let c = 0; c < chs; c++) channels[c][i] *= env;
        if (win && i % 48000 === 0) { /* keep loop lean */ }
      }
    }

    // Apply makeup / peak normalization
    const chs = rendered.numberOfChannels;
    const len = rendered.length;
    let peak = 0;
    for (let c = 0; c < chs; c++) {
      const data = rendered.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const a = Math.abs(data[i]);
        if (a > peak) peak = a;
      }
    }
    let mult = 1;
    if (p.normOn && peak > 1e-6) {
      if (state.targetLufs != null) {
        const curLufs = estimateBufferLufs(rendered);
        const lufsMult = dbToLinear(state.targetLufs - curLufs);
        const ceilMult = dbToLinear(p.norm) / peak;
        mult = Math.min(lufsMult, ceilMult);
      } else {
        mult = dbToLinear(p.norm) / peak;
      }
    } else if (peak > 0.99) {
      mult = 0.99 / peak;
    }
    if (Math.abs(mult - 1) > 0.001) {
      for (let c = 0; c < chs; c++) {
        const data = rendered.getChannelData(c);
        for (let i = 0; i < len; i++) data[i] *= mult;
      }
    }

    return rendered;
  }

  function encodeWav16(buffer) {
    const chs = buffer.numberOfChannels;
    const sr = buffer.sampleRate;
    const len = buffer.length;
    const dataSize = len * chs * 2;
    const out = new ArrayBuffer(44 + dataSize);
    const view = new DataView(out);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, chs, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * chs * 2, true);
    view.setUint16(32, chs * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const channels = Array.from({ length: chs }, (_, c) => buffer.getChannelData(c));
    let off = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < chs; c++) {
        const s = Math.max(-1, Math.min(1, channels[c][i]));
        view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        off += 2;
      }
    }
    return new Blob([out], { type: 'audio/wav' });
  }

  function baseName(name) {
    return (name || 'audio').replace(/\.[^.]+$/, '');
  }

  async function handleExportWav() {
    if (!state.buffer || state.busy) return;
    setBusy(true);
    try {
      setProgress('Rendering cleaned audio via OfflineAudioContext…', 0.35);
      const rendered = await renderEnhancedBuffer();
      setProgress('Encoding 16-bit PCM WAV…', 0.85);
      const blob = encodeWav16(rendered);
      saveBlob(blob, `${baseName(state.file.name)}-cleaned.wav`);
      setProgress('Export complete', 1);
      toast(`Saved 16-bit WAV (${fmtBytes(blob.size)})`);
      setTimeout(hideProgress, 1800);
    } catch (err) {
      console.error(err);
      hideProgress();
      toast(`Export failed: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleExportMp3() {
    if (!state.buffer || state.busy) return;
    setBusy(true);
    try {
      setProgress('Rendering cleaned audio…', 0.15);
      const rendered = await renderEnhancedBuffer();
      const wavBlob = encodeWav16(rendered);
      const ff = await window.HeliumFFmpeg.getFFmpeg({
        onStatus: s => setProgress(s, 0.35),
        onProgress: p => setProgress('Encoding MP3 (192 kbps)…', 0.35 + p * 0.6)
      });
      await window.HeliumFFmpeg.writeFile(ff, 'clean_in.wav', wavBlob);
      await ff.exec(['-y', '-i', 'clean_in.wav', '-codec:a', 'libmp3lame', '-b:a', '192k', 'clean_out.mp3']);
      const data = await ff.readFile('clean_out.mp3');
      await window.HeliumFFmpeg.safeDelete(ff, 'clean_in.wav');
      await window.HeliumFFmpeg.safeDelete(ff, 'clean_out.mp3');
      const blob = new Blob([data.buffer], { type: 'audio/mpeg' });
      saveBlob(blob, `${baseName(state.file.name)}-cleaned.mp3`);
      setProgress('MP3 export complete', 1);
      toast(`Saved MP3 (${fmtBytes(blob.size)})`);
      setTimeout(hideProgress, 1800);
    } catch (err) {
      console.error(err);
      hideProgress();
      toast(`MP3 export failed: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleExportVideo() {
    if (!state.buffer || !state.isVideo || state.busy) return;
    setBusy(true);
    try {
      setProgress('Rendering cleaned voice track…', 0.12);
      const rendered = await renderEnhancedBuffer();
      const wavBlob = encodeWav16(rendered);
      const ff = await window.HeliumFFmpeg.getFFmpeg({
        onStatus: s => setProgress(s, 0.28),
        onProgress: p => setProgress('Muxing cleaned audio into video…', 0.28 + p * 0.68)
      });
      const ext = window.HeliumFFmpeg.extOf(state.file.name, 'mp4');
      const inName = `vid_in.${ext}`;
      await window.HeliumFFmpeg.writeFile(ff, inName, state.file);
      await window.HeliumFFmpeg.writeFile(ff, 'clean_in.wav', wavBlob);
      try {
        await ff.exec([
          '-y', '-i', inName, '-i', 'clean_in.wav',
          '-map', '0:v:0', '-map', '1:a:0',
          '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
          '-shortest', '-movflags', '+faststart', 'vid_out.mp4'
        ]);
      } catch {
        setProgress('Re-encoding video stream for MP4 compatibility…', 0.45);
        await ff.exec([
          '-y', '-i', inName, '-i', 'clean_in.wav',
          '-map', '0:v:0', '-map', '1:a:0',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22',
          '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
          '-shortest', '-movflags', '+faststart', 'vid_out.mp4'
        ]);
      }
      const data = await ff.readFile('vid_out.mp4');
      await window.HeliumFFmpeg.safeDelete(ff, inName);
      await window.HeliumFFmpeg.safeDelete(ff, 'clean_in.wav');
      await window.HeliumFFmpeg.safeDelete(ff, 'vid_out.mp4');
      const blob = new Blob([data.buffer], { type: 'video/mp4' });
      saveBlob(blob, `${baseName(state.file.name)}-cleaned.mp4`);
      setProgress('Cleaned video ready', 1);
      toast(`Saved cleaned video (${fmtBytes(blob.size)})`);
      setTimeout(hideProgress, 1800);
    } catch (err) {
      console.error(err);
      hideProgress();
      toast(`Video export failed: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function loadFile(file) {
    if (!file) return;
    stopPlayback(true);
    try {
      toast('Decoding audio locally…');
      const arr = await file.arrayBuffer();
      const ctx = ensureAudioCtx();
      const buffer = await ctx.decodeAudioData(arr.slice(0));
      state.file = file;
      state.isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name);
      state.buffer = buffer;
      state.offset = 0;

      els.filePill.innerHTML = `<span class="ms sm">${state.isVideo ? 'movie' : 'audio_file'}</span><span></span>`;
      els.filePill.lastChild.textContent = file.name;
      els.metaPill.textContent = `${buffer.sampleRate} Hz · ${buffer.numberOfChannels} ch · ${fmtTime(buffer.duration)}`;
      els.sizePill.textContent = fmtBytes(file.size);
      els.exportVideo.hidden = !state.isVideo;
      els.videoNote.hidden = !state.isVideo;

      computeAnalysis(buffer);
      els.dropCard.hidden = true;
      els.workspace.hidden = false;
      requestAnimationFrame(drawWaveform);
      toast('Loaded - press Space to preview A/B');
    } catch (err) {
      console.error(err);
      toast('Could not decode audio track from that file.', true);
    }
  }

  // Wiring
  wireDropzone(els.drop, els.fileInput, files => loadFile(files[0]));
  els.pickBtn.onclick = () => els.fileInput.click();
  HeliumDemo.bindDemoButton(document.getElementById('acDemoBtn'), () => loadFile(HeliumDemo.makeAudioFile({ name: 'helium-demo-noisy.wav', withNoiseFloor: true })), 'Loading demo…');
  els.replaceBtn.onclick = () => els.fileInput.click();
  els.resetBtn.onclick = () => applyPreset('flat');

  els.playBtn.onclick = () => state.playing ? stopPlayback(false) : startPlayback(state.offset);
  els.stopBtn.onclick = () => stopPlayback(true);
  els.modeOrig.onclick = () => setMode('original');
  els.modeEnh.onclick = () => setMode('enhanced');

  document.querySelectorAll('.ac-preset-btn').forEach(btn => {
    btn.onclick = () => applyPreset(btn.dataset.preset);
  });

  function bindRange(el, key, parse = Number) {
    el.addEventListener('input', () => {
      state.params[key] = parse(el.value);
      markCustomPreset();
      syncLabels();
      applyGraphParams();
      drawWaveform();
    });
  }
  bindRange(els.hpf, 'hpf');
  if (els.low) bindRange(els.low, 'low');
  bindRange(els.eq, 'eq');
  if (els.high) bindRange(els.high, 'high');
  bindRange(els.deEss, 'deEss');
  bindRange(els.lp, 'lp');
  bindRange(els.comp, 'comp');
  bindRange(els.gate, 'gate');
  bindRange(els.norm, 'norm');
  els.normOn.onchange = () => {
    state.params.normOn = els.normOn.checked;
    markCustomPreset();
    syncLabels();
    applyGraphParams();
    drawWaveform();
  };
  if (els.bypassOn) {
    els.bypassOn.onchange = () => setMode(els.bypassOn.checked ? 'original' : 'enhanced');
  }
  if (els.lufsSeg) {
    els.lufsSeg.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        const val = Number(btn.dataset.lufs);
        state.targetLufs = state.targetLufs === val ? null : val;
        if (state.targetLufs != null) {
          state.params.normOn = true;
          els.normOn.checked = true;
          state.params.norm = -1.0;
          els.norm.value = '-1.0';
          toast(`Target loudness set to ${val} LUFS (ceiling -1.0 dBTP)`);
        } else {
          toast('Cleared LUFS target (peak normalization only)');
        }
        syncLabels();
        applyGraphParams();
        drawWaveform();
      };
    });
  }

  // Waveform scrubbing
  let scrubbing = false;
  function seekFromPointer(e) {
    if (!state.buffer) return;
    const rect = els.waveWrap.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = frac * state.buffer.duration;
    state.offset = target;
    if (state.playing) startPlayback(target);
    else drawWaveform();
  }
  els.waveWrap.addEventListener('pointerdown', e => {
    scrubbing = true;
    els.waveWrap.setPointerCapture(e.pointerId);
    seekFromPointer(e);
  });
  els.waveWrap.addEventListener('pointermove', e => { if (scrubbing) seekFromPointer(e); });
  els.waveWrap.addEventListener('pointerup', () => { scrubbing = false; });

  els.exportWav.onclick = handleExportWav;
  els.exportMp3.onclick = handleExportMp3;
  els.exportVideo.onclick = handleExportVideo;

  window.addEventListener('resize', () => { if (state.buffer) { drawWaveform(); drawEqCurve(); } });
  window.addEventListener('keydown', e => {
    if (!state.buffer || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) return;
    if (e.code === 'Space') { e.preventDefault(); els.playBtn.click(); }
    else if (e.key === 'a' || e.key === 'A') setMode('original');
    else if (e.key === 'b' || e.key === 'B') setMode('enhanced');
    else if (e.key === 'ArrowLeft') {
      const t = Math.max(0, currentTimePos() - 5);
      state.offset = t;
      if (state.playing) startPlayback(t); else drawWaveform();
    } else if (e.key === 'ArrowRight') {
      const t = Math.min(state.buffer.duration, currentTimePos() + 5);
      state.offset = t;
      if (state.playing) startPlayback(t); else drawWaveform();
    }
  });

  window.HeliumAI && HeliumAI.init('audio-clean', {
    slug: '/audio-clean',
    capture() {
      const p = state.params;
      const denoise = p.gate <= -79 ? 0 : Math.round(((Math.max(-80, Math.min(-18, p.gate)) + 80) / 62) * 100);
      return {
        preset: state.presetKey || 'custom',
        hpf: Number(p.hpf),
        low: Number(p.low || 0), lowEq: Number(p.low || 0),
        eq: Number(p.eq), mid: Number(p.eq), midEq: Number(p.eq),
        high: Number(p.high || 0), highEq: Number(p.high || 0),
        deEss: Number(p.deEss), deess: Number(p.deEss),
        lp: Number(p.lp),
        denoise, gate: Number(p.gate),
        comp: Number(p.comp), compression: Number(p.comp),
        lufs: state.targetLufs, targetLufs: state.targetLufs,
        normOn: Boolean(p.normOn), normalize: Boolean(p.normOn),
        norm: Number(p.norm), ceiling: Number(p.norm),
        bypass: state.mode === 'original',
        mode: state.mode
      };
    },
    apply(s) {
      if (!s || typeof s !== 'object') return;
      const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v)));
      const has = k => s[k] != null && Number.isFinite(Number(s[k]));
      let touched = false;
      const presetRaw = s.preset || s.presetId || s.masteringPreset;
      if (presetRaw != null) {
        let key = String(presetRaw).trim();
        if (!PRESETS[key]) {
          const slug = key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          const alias = { 'studiobroadcast': 'studio-broadcast', 'warm-vinyl': 'vinyl', 'warmvinylvoice': 'vinyl', 'asmrwhisper': 'asmr', 'broadcast-warm': 'broadcast' };
          key = alias[slug.replace(/-/g, '')] || slug;
          if (!PRESETS[key]) {
            const byLabel = Object.keys(PRESETS).find(k => PRESETS[k].label.toLowerCase() === String(presetRaw).trim().toLowerCase());
            if (byLabel) key = byLabel;
          }
        }
        if (PRESETS[key]) applyPreset(key);
      }
      const p = state.params;
      if (has('hpf')) { p.hpf = clampNum(s.hpf, 40, 180); touched = true; }
      if (has('low') || has('lowEq') || has('lowShelf')) { p.low = clampNum(s.low != null ? s.low : (s.lowEq != null ? s.lowEq : s.lowShelf), -6, 6); touched = true; }
      if (has('eq') || has('mid') || has('midEq') || has('presenceEq') || has('presence')) { p.eq = clampNum(s.eq != null ? s.eq : (s.mid != null ? s.mid : (s.midEq != null ? s.midEq : (s.presenceEq != null ? s.presenceEq : s.presence))), -6, 10); touched = true; }
      if (has('high') || has('highEq') || has('highShelf')) { p.high = clampNum(s.high != null ? s.high : (s.highEq != null ? s.highEq : s.highShelf), -6, 6); touched = true; }
      if (has('deEss') || has('deess') || has('deEsser')) { p.deEss = clampNum(s.deEss != null ? s.deEss : (s.deess != null ? s.deess : s.deEsser), 0, 12); touched = true; }
      if (has('lp') || has('lowpass') || has('cutoff')) { p.lp = clampNum(s.lp != null ? s.lp : (s.lowpass != null ? s.lowpass : s.cutoff), 6000, 20000); touched = true; }
      if (has('gate')) { p.gate = clampNum(s.gate, -80, -18); touched = true; }
      else if (has('denoise') || has('noiseReduction')) { const d = clampNum(s.denoise != null ? s.denoise : s.noiseReduction, 0, 100); p.gate = d <= 0 ? -80 : Math.round(-80 + (d / 100) * 62); touched = true; }
      if (has('comp') || has('compression')) { p.comp = clampNum(s.comp != null ? s.comp : s.compression, 0, 100); touched = true; }
      if (s.lufs !== undefined || s.targetLufs !== undefined) {
        const lv = s.lufs !== undefined ? s.lufs : s.targetLufs;
        state.targetLufs = lv == null || lv === '' || lv === 'peak' ? null : clampNum(lv, -40, -8);
        if (state.targetLufs != null) p.normOn = true;
        touched = true;
      }
      if (has('norm') || has('ceiling') || has('targetPeak')) { p.norm = clampNum(s.norm != null ? s.norm : (s.ceiling != null ? s.ceiling : s.targetPeak), -6, -0.2); touched = true; }
      if (s.normOn != null || s.normalize != null || s.normalization != null) { p.normOn = Boolean(s.normOn != null ? s.normOn : (s.normalize != null ? s.normalize : s.normalization)); touched = true; }
      if (touched) markCustomPreset();
      els.hpf.value = p.hpf;
      if (els.low) els.low.value = p.low || 0;
      els.eq.value = p.eq;
      if (els.high) els.high.value = p.high || 0;
      els.deEss.value = p.deEss;
      els.lp.value = p.lp;
      els.comp.value = p.comp;
      els.gate.value = p.gate;
      els.normOn.checked = Boolean(p.normOn);
      els.norm.value = p.norm;
      if (s.bypass != null) setMode(s.bypass ? 'original' : 'enhanced');
      else if (s.mode === 'original' || s.mode === 'enhanced') setMode(s.mode);
      syncLabels();
      applyGraphParams();
      drawWaveform();
    },
    describe(s) {
      if (!s || typeof s !== 'object') return 'Audio Clean preset';
      const presetName = s.preset ? (PRESETS[s.preset] ? PRESETS[s.preset].label : String(s.preset)) : 'Custom';
      const parts = [`Preset: ${presetName}`];
      if (s.low != null || s.lowEq != null) parts.push(`Low ${Number(s.low != null ? s.low : s.lowEq).toFixed(1)} dB`);
      if (s.eq != null || s.mid != null || s.midEq != null) parts.push(`Mid ${Number(s.eq != null ? s.eq : (s.mid != null ? s.mid : s.midEq)).toFixed(1)} dB`);
      if (s.high != null || s.highEq != null) parts.push(`High ${Number(s.high != null ? s.high : s.highEq).toFixed(1)} dB`);
      if (s.gate != null || s.denoise != null) parts.push(`Gate ${s.gate != null ? Number(s.gate) : Math.round(-80 + (Number(s.denoise) / 100) * 62)} dB`);
      if (s.comp != null) parts.push(`Comp ${Number(s.comp)}`);
      if (s.lufs != null || s.targetLufs != null) parts.push(`Target ${s.lufs != null ? s.lufs : s.targetLufs} LUFS`);
      if (s.bypass != null) parts.push(s.bypass ? 'Bypass on' : 'Enhanced');
      return parts.join(' | ');
    }
  });

  syncLabels();
})();
