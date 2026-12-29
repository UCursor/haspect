(() => {
  'use strict';

  const { mountShell, toast, saveBlob, makeFilename, fmtTime, fmtBytes, wireDropzone } = window.HeliumShell;
  mountShell({
    activeId: 'voice-fx',
    title: 'Voice FX Studio',
    subtitle: '12 real-time voice effects, mic recorder & WAV export'
  });

  const PRESETS = [
    {
      id: 'studio', name: 'Studio Podcast', tag: 'Warm & crisp', icon: 'mic',
      pitch: 1.00, lowEq: 2.5, midEq: 1.5, highEq: 3.0, drive: 6, ringHz: 0, ringMix: 0,
      reverbWet: 8, reverbSec: 1.2, reverbDecay: 3.8, echoDelay: 0.18, echoFeedback: 0,
      hpFreq: 85, lpFreq: 18500, gain: 108, compThr: -20, compRatio: 4.0
    },
    {
      id: 'trailer', name: 'Deep Movie Trailer', tag: 'Epic sub bass', icon: 'theater_comedy',
      pitch: 0.78, lowEq: 9.0, midEq: 1.0, highEq: 2.5, drive: 18, ringHz: 0, ringMix: 0,
      reverbWet: 28, reverbSec: 2.4, reverbDecay: 2.6, echoDelay: 0.28, echoFeedback: 18,
      hpFreq: 42, lpFreq: 14000, gain: 118, compThr: -24, compRatio: 6.0
    },
    {
      id: 'chipmunk', name: 'Chipmunk High', tag: 'Fast & bright', icon: 'flutter_dash',
      pitch: 1.56, lowEq: -6.0, midEq: 2.5, highEq: 5.0, drive: 0, ringHz: 0, ringMix: 0,
      reverbWet: 6, reverbSec: 0.9, reverbDecay: 4.0, echoDelay: 0.12, echoFeedback: 0,
      hpFreq: 140, lpFreq: 19500, gain: 105, compThr: -18, compRatio: 3.2
    },
    {
      id: 'robot', name: 'Robot Vocoder', tag: 'Metallic carrier', icon: 'smart_toy',
      pitch: 0.94, lowEq: -2.0, midEq: 6.0, highEq: 3.5, drive: 26, ringHz: 58, ringMix: 0.85,
      reverbWet: 18, reverbSec: 1.1, reverbDecay: 3.4, echoDelay: 0.08, echoFeedback: 26,
      hpFreq: 120, lpFreq: 9500, gain: 122, compThr: -22, compRatio: 5.5
    },
    {
      id: 'walkie', name: 'Walkie-Talkie Radio', tag: 'Bandpass grit', icon: 'radio',
      pitch: 1.00, lowEq: -14.0, midEq: 10.5, highEq: -10.0, drive: 54, ringHz: 0, ringMix: 0,
      reverbWet: 4, reverbSec: 0.6, reverbDecay: 4.8, echoDelay: 0.06, echoFeedback: 0,
      hpFreq: 460, lpFreq: 2800, gain: 116, compThr: -28, compRatio: 8.5
    },
    {
      id: 'telephone', name: 'Vintage Telephone', tag: 'Classic horn EQ', icon: 'call',
      pitch: 1.00, lowEq: -16.0, midEq: 8.0, highEq: -12.0, drive: 32, ringHz: 0, ringMix: 0,
      reverbWet: 3, reverbSec: 0.5, reverbDecay: 5.0, echoDelay: 0.05, echoFeedback: 0,
      hpFreq: 380, lpFreq: 3100, gain: 112, compThr: -26, compRatio: 7.5
    },
    {
      id: 'megaphone', name: 'Megaphone Crowd', tag: 'Driven bullhorn', icon: 'campaign',
      pitch: 1.02, lowEq: -12.0, midEq: 11.0, highEq: 1.5, drive: 72, ringHz: 0, ringMix: 0,
      reverbWet: 22, reverbSec: 1.8, reverbDecay: 2.9, echoDelay: 0.22, echoFeedback: 24,
      hpFreq: 520, lpFreq: 4200, gain: 104, compThr: -26, compRatio: 9.0
    },
    {
      id: 'cathedral', name: 'Cathedral Reverb', tag: 'Huge stone hall', icon: 'church',
      pitch: 0.98, lowEq: 2.0, midEq: -1.0, highEq: 1.5, drive: 0, ringHz: 0, ringMix: 0,
      reverbWet: 72, reverbSec: 3.4, reverbDecay: 1.9, echoDelay: 0.34, echoFeedback: 20,
      hpFreq: 75, lpFreq: 13500, gain: 110, compThr: -19, compRatio: 3.0
    },
    {
      id: 'cave', name: 'Cave Echo', tag: 'Deep canyon tail', icon: 'landscape',
      pitch: 0.96, lowEq: 3.0, midEq: 0.5, highEq: -2.0, drive: 8, ringHz: 0, ringMix: 0,
      reverbWet: 46, reverbSec: 2.8, reverbDecay: 2.3, echoDelay: 0.42, echoFeedback: 56,
      hpFreq: 70, lpFreq: 9500, gain: 108, compThr: -20, compRatio: 3.5
    },
    {
      id: 'lofi', name: 'Lo-Fi Vinyl', tag: 'Warm tape haze', icon: 'album',
      pitch: 0.96, lowEq: 5.5, midEq: 1.0, highEq: -7.5, drive: 30, ringHz: 0, ringMix: 0,
      reverbWet: 20, reverbSec: 1.5, reverbDecay: 3.3, echoDelay: 0.24, echoFeedback: 16,
      hpFreq: 110, lpFreq: 4600, gain: 110, compThr: -22, compRatio: 4.5
    },
    {
      id: 'underwater', name: 'Underwater Muffled', tag: 'Submerged filter', icon: 'water',
      pitch: 0.92, lowEq: 8.5, midEq: -6.0, highEq: -18.0, drive: 10, ringHz: 14, ringMix: 0.16,
      reverbWet: 52, reverbSec: 2.5, reverbDecay: 2.2, echoDelay: 0.32, echoFeedback: 34,
      hpFreq: 55, lpFreq: 780, gain: 132, compThr: -24, compRatio: 5.0
    },
    {
      id: 'demon', name: 'Demon Sub', tag: 'Low growl & ring', icon: 'whatshot',
      pitch: 0.64, lowEq: 12.0, midEq: 3.5, highEq: -3.0, drive: 66, ringHz: 34, ringMix: 0.48,
      reverbWet: 38, reverbSec: 2.7, reverbDecay: 2.1, echoDelay: 0.26, echoFeedback: 30,
      hpFreq: 35, lpFreq: 6800, gain: 114, compThr: -26, compRatio: 7.5
    }
  ];

  const FLAT_PRESET = {
    id: 'flat', name: 'Flat / Clean', tag: 'No effect', icon: 'tune',
    pitch: 1.00, lowEq: 0, midEq: 0, highEq: 0, drive: 0, ringHz: 0, ringMix: 0,
    reverbWet: 0, reverbSec: 1.2, reverbDecay: 3.8, echoDelay: 0.18, echoFeedback: 0,
    hpFreq: 20, lpFreq: 20000, gain: 100, compThr: -12, compRatio: 1.5
  };

  const els = {
    drop: document.getElementById('vfDrop'),
    pickBtn: document.getElementById('vfPickBtn'),
    fileInput: document.getElementById('vfFileInput'),
    recEmptyBtn: document.getElementById('vfRecEmptyBtn'),
    recEmptyLbl: document.getElementById('vfRecEmptyLbl'),
    demoEmptyBtn: document.getElementById('vfDemoEmptyBtn'),
    loadedBar: document.getElementById('vfLoadedBar'),
    filePill: document.getElementById('vfFilePill'),
    metaPill: document.getElementById('vfMetaPill'),
    recBtn: document.getElementById('vfRecBtn'),
    recLbl: document.getElementById('vfRecLbl'),
    demoBtn: document.getElementById('vfDemoBtn'),
    replaceBtn: document.getElementById('vfReplaceBtn'),
    visWrap: document.getElementById('vfVisWrap'),
    canvas: document.getElementById('vfCanvas'),
    visBadge: document.getElementById('vfVisBadge'),
    visHint: document.getElementById('vfVisHint'),
    playBtn: document.getElementById('vfPlayBtn'),
    playIcon: document.getElementById('vfPlayIcon'),
    playLbl: document.getElementById('vfPlayLbl'),
    stopBtn: document.getElementById('vfStopBtn'),
    loopBtn: document.getElementById('vfLoopBtn'),
    timeLbl: document.getElementById('vfTimeLbl'),
    bypassChk: document.getElementById('vfBypassChk'),
    bypassLbl: document.getElementById('vfBypassLbl'),
    meterFill: document.getElementById('vfMeterFill'),
    meterDb: document.getElementById('vfMeterDb'),
    presetGrid: document.getElementById('vfPresetGrid'),
    resetBtn: document.getElementById('vfResetBtn'),
    activeName: document.getElementById('vfActiveName'),
    pitch: document.getElementById('vfPitch'),
    pitchVal: document.getElementById('vfPitchVal'),
    drive: document.getElementById('vfDrive'),
    driveVal: document.getElementById('vfDriveVal'),
    ring: document.getElementById('vfRing'),
    ringVal: document.getElementById('vfRingVal'),
    low: document.getElementById('vfLow'),
    lowVal: document.getElementById('vfLowVal'),
    mid: document.getElementById('vfMid'),
    midVal: document.getElementById('vfMidVal'),
    high: document.getElementById('vfHigh'),
    highVal: document.getElementById('vfHighVal'),
    rev: document.getElementById('vfRev'),
    revVal: document.getElementById('vfRevVal'),
    delay: document.getElementById('vfDelay'),
    delayVal: document.getElementById('vfDelayVal'),
    fb: document.getElementById('vfFb'),
    fbVal: document.getElementById('vfFbVal'),
    gain: document.getElementById('vfGain'),
    gainVal: document.getElementById('vfGainVal'),
    normChk: document.getElementById('vfNormChk'),
    exportBtn: document.getElementById('vfExportBtn'),
    progCard: document.getElementById('vfProgCard'),
    progText: document.getElementById('vfProgText'),
    progPct: document.getElementById('vfProgPct'),
    progFill: document.getElementById('vfProgFill')
  };

  const state = {
    buffer: null,
    fileName: '',
    peaks: new Float32Array(0),
    presetId: 'studio',
    params: { ...PRESETS[0] },
    bypass: false,
    loop: false,
    normalize: true,
    playing: false,
    recording: false,
    offset: 0,
    playStartedAt: 0,
    playPitch: 1,
    busy: false,
    recStartedAt: 0
  };

  let audioCtx = null;
  let liveGraph = null;
  let micStream = null;
  let micRecorder = null;
  let micChunks = [];
  let micAnalyser = null;
  let micSource = null;
  let rafId = 0;
  const irCache = new Map();

  function clamp(v, lo, hi) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
  }

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function getPreset(id) {
    return PRESETS.find(p => p.id === id) || (id === 'flat' ? FLAT_PRESET : PRESETS[0]);
  }

  function makeDistortionCurve(amountPct) {
    const amt = clamp(amountPct, 0, 100);
    const samples = 1024;
    const curve = new Float32Array(samples);
    if (amt <= 0.5) {
      for (let i = 0; i < samples; i++) curve[i] = (i * 2) / (samples - 1) - 1;
      return curve;
    }
    const k = 1 + (amt / 100) * 18;
    const norm = Math.tanh(k);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      curve[i] = Math.tanh(k * x) / norm;
    }
    return curve;
  }

  function getImpulseResponse(ctx, seconds = 2.0, decay = 2.6) {
    const s = Math.max(0.25, Math.min(4.5, Number(seconds) || 1.6));
    const d = Math.max(1.0, Math.min(6.0, Number(decay) || 2.6));
    const key = `${ctx.sampleRate}_${s.toFixed(1)}_${d.toFixed(1)}`;
    if (irCache.has(key)) return irCache.get(key);
    const len = Math.floor(ctx.sampleRate * s);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    // Deterministic PRNG for repeatable, clean synthetic room impulse
    let seed = 0x51a7f319;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, d);
        // Gentle air absorption darkening over time
        const n = rand();
        lp = lp * (0.45 + 0.4 * t) + n * (0.55 - 0.4 * t);
        data[i] = lp * env * 0.72;
      }
      // Subtle early reflections
      const reflections = [0.011, 0.023, 0.037, 0.052];
      reflections.forEach((rt, idx) => {
        const pos = Math.min(len - 1, Math.floor(rt * ctx.sampleRate * (ch === 1 ? 1.07 : 1)));
        data[pos] += (idx % 2 === 0 ? 1 : -1) * (0.28 / (idx + 1));
      });
    }
    if (irCache.size > 16) irCache.clear();
    irCache.set(key, ir);
    return ir;
  }

  function buildFxGraph(ctx, source, params, options = {}) {
    const isBypass = Boolean(options.bypass);
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = clamp(params.hpFreq || 20, 20, 1200);
    hpf.Q.value = 0.75;

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = clamp(params.lpFreq || 20000, 400, 20000);
    lpf.Q.value = 0.75;

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 180;
    eqLow.gain.value = clamp(params.lowEq, -18, 18);

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1600;
    eqMid.Q.value = 1.05;
    eqMid.gain.value = clamp(params.midEq, -18, 18);

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 5200;
    eqHigh.gain.value = clamp(params.highEq, -18, 18);

    const drive = ctx.createWaveShaper();
    drive.curve = makeDistortionCurve(params.drive);
    drive.oversample = '2x';

    // Ring Modulator parallel dry/wet mix
    const ringDry = ctx.createGain();
    const ringWet = ctx.createGain();
    const ringNode = ctx.createGain();
    ringNode.gain.value = 0;
    const ringOsc = ctx.createOscillator();
    ringOsc.type = 'sine';
    const rHz = clamp(params.ringHz, 0, 220);
    ringOsc.frequency.value = Math.max(1, rHz);
    const rMix = rHz > 0 ? clamp(params.ringMix || 0.75, 0.05, 1) : 0;
    ringDry.gain.value = 1 - rMix;
    ringWet.gain.value = rMix;
    ringOsc.connect(ringNode.gain);
    ringOsc.start(0);

    const postMod = ctx.createGain();

    // Reverb parallel bus (ConvolverNode)
    const convolver = ctx.createConvolver();
    convolver.buffer = getImpulseResponse(ctx, params.reverbSec || 1.6, params.reverbDecay || 2.8);
    const revAmt = clamp(params.reverbWet, 0, 100) / 100;
    const revDry = ctx.createGain();
    const revWet = ctx.createGain();
    revDry.gain.value = 1 - revAmt * 0.45;
    revWet.gain.value = revAmt * 1.15;

    // Echo delay feedback loop with gentle warmth lowpass
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = clamp(params.echoDelay, 0.04, 0.85);
    const fb = ctx.createGain();
    const fbAmt = clamp(params.echoFeedback, 0, 82) / 100;
    fb.gain.value = fbAmt;
    const echoTone = ctx.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.value = 3600;
    const echoWet = ctx.createGain();
    echoWet.gain.value = fbAmt > 0.01 ? Math.min(0.75, 0.22 + fbAmt * 0.65) : 0;

    // Dynamics Compressor
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = clamp(params.compThr != null ? params.compThr : -20, -40, 0);
    comp.knee.value = 14;
    comp.ratio.value = clamp(params.compRatio != null ? params.compRatio : 4, 1, 14);
    comp.attack.value = 0.006;
    comp.release.value = 0.16;

    const outGain = ctx.createGain();
    outGain.gain.value = clamp(params.gain, 0, 200) / 100;

    // Wet vs Bypass crossfade bus
    const wetMaster = ctx.createGain();
    const dryMaster = ctx.createGain();
    wetMaster.gain.value = isBypass ? 0 : 1;
    dryMaster.gain.value = isBypass ? 1 : 0;
    const mixOut = ctx.createGain();

    // Wire FX chain
    source.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(drive);

    drive.connect(ringDry);
    drive.connect(ringNode);
    ringNode.connect(ringWet);
    ringDry.connect(postMod);
    ringWet.connect(postMod);

    postMod.connect(revDry);
    postMod.connect(convolver);
    convolver.connect(revWet);
    revDry.connect(comp);
    revWet.connect(comp);

    postMod.connect(delay);
    delay.connect(echoTone);
    echoTone.connect(fb);
    fb.connect(delay);
    echoTone.connect(echoWet);
    echoWet.connect(comp);

    comp.connect(outGain);
    outGain.connect(wetMaster);
    wetMaster.connect(mixOut);

    source.connect(dryMaster);
    dryMaster.connect(mixOut);

    return {
      source, hpf, lpf, eqLow, eqMid, eqHigh, drive,
      ringOsc, ringNode, ringDry, ringWet,
      convolver, revDry, revWet,
      delay, fb, echoWet,
      comp, outGain, wetMaster, dryMaster, mixOut,
      reverbKey: `${(params.reverbSec || 1.6).toFixed(1)}_${(params.reverbDecay || 2.8).toFixed(1)}`
    };
  }

  function applyLiveParams() {
    if (!liveGraph || !audioCtx) return;
    const now = audioCtx.currentTime;
    const p = state.params;
    const ramp = 0.025;
    liveGraph.source.playbackRate.setTargetAtTime(clamp(p.pitch, 0.5, 2.0), now, ramp);
    liveGraph.hpf.frequency.setTargetAtTime(clamp(p.hpFreq || 20, 20, 1200), now, ramp);
    liveGraph.lpf.frequency.setTargetAtTime(clamp(p.lpFreq || 20000, 400, 20000), now, ramp);
    liveGraph.eqLow.gain.setTargetAtTime(clamp(p.lowEq, -18, 18), now, ramp);
    liveGraph.eqMid.gain.setTargetAtTime(clamp(p.midEq, -18, 18), now, ramp);
    liveGraph.eqHigh.gain.setTargetAtTime(clamp(p.highEq, -18, 18), now, ramp);
    liveGraph.drive.curve = makeDistortionCurve(p.drive);

    const rHz = clamp(p.ringHz, 0, 220);
    const rMix = rHz > 0 ? clamp(p.ringMix || 0.75, 0.05, 1) : 0;
    liveGraph.ringOsc.frequency.setTargetAtTime(Math.max(1, rHz), now, ramp);
    liveGraph.ringDry.gain.setTargetAtTime(1 - rMix, now, ramp);
    liveGraph.ringWet.gain.setTargetAtTime(rMix, now, ramp);

    const newKey = `${(p.reverbSec || 1.6).toFixed(1)}_${(p.reverbDecay || 2.8).toFixed(1)}`;
    if (liveGraph.reverbKey !== newKey) {
      liveGraph.convolver.buffer = getImpulseResponse(audioCtx, p.reverbSec || 1.6, p.reverbDecay || 2.8);
      liveGraph.reverbKey = newKey;
    }
    const revAmt = clamp(p.reverbWet, 0, 100) / 100;
    liveGraph.revDry.gain.setTargetAtTime(1 - revAmt * 0.45, now, ramp);
    liveGraph.revWet.gain.setTargetAtTime(revAmt * 1.15, now, ramp);

    liveGraph.delay.delayTime.setTargetAtTime(clamp(p.echoDelay, 0.04, 0.85), now, 0.04);
    const fbAmt = clamp(p.echoFeedback, 0, 82) / 100;
    liveGraph.fb.gain.setTargetAtTime(fbAmt, now, ramp);
    liveGraph.echoWet.gain.setTargetAtTime(fbAmt > 0.01 ? Math.min(0.75, 0.22 + fbAmt * 0.65) : 0, now, ramp);

    liveGraph.comp.threshold.setTargetAtTime(clamp(p.compThr != null ? p.compThr : -20, -40, 0), now, ramp);
    liveGraph.comp.ratio.setTargetAtTime(clamp(p.compRatio != null ? p.compRatio : 4, 1, 14), now, ramp);
    liveGraph.outGain.gain.setTargetAtTime(clamp(p.gain, 0, 200) / 100, now, ramp);
    liveGraph.wetMaster.gain.setTargetAtTime(state.bypass ? 0 : 1, now, 0.015);
    liveGraph.dryMaster.gain.setTargetAtTime(state.bypass ? 1 : 0, now, 0.015);
  }

  function renderPresetGrid() {
    els.presetGrid.innerHTML = PRESETS.map(p => `
      <button type="button" class="vf-preset-btn${state.presetId === p.id ? ' active' : ''}" data-preset="${p.id}">
        <span class="vf-preset-top">
          <span class="ms sm">${p.icon}</span>
        </span>
        <strong>${p.name}</strong>
        <small>${p.tag}</small>
      </button>
    `).join('');
  }

  function syncUI() {
    const p = state.params;
    const presetObj = PRESETS.find(x => x.id === state.presetId);
    const label = presetObj ? presetObj.name : (state.presetId === 'flat' ? 'Flat / Clean' : 'Custom FX');
    els.activeName.textContent = label;
    els.visBadge.textContent = state.recording ? 'REC MIC LIVE' : (state.bypass ? 'BYPASS (DRY)' : label);
    els.visBadge.className = 'vf-vis-badge ' + (state.recording ? 'rec' : (state.bypass ? '' : 'live'));
    els.bypassChk.checked = state.bypass;
    els.bypassLbl.textContent = state.bypass ? 'Bypassed' : 'Live Bypass';

    els.pitch.value = p.pitch;
    els.pitchVal.textContent = `${Number(p.pitch).toFixed(2)}x`;
    els.drive.value = p.drive;
    els.driveVal.textContent = `${Math.round(p.drive)}%`;
    els.ring.value = p.ringHz;
    els.ringVal.textContent = p.ringHz > 0 ? `${Math.round(p.ringHz)} Hz` : 'Off';
    els.low.value = p.lowEq;
    els.lowVal.textContent = `${p.lowEq >= 0 ? '+' : ''}${Number(p.lowEq).toFixed(1)} dB`;
    els.mid.value = p.midEq;
    els.midVal.textContent = `${p.midEq >= 0 ? '+' : ''}${Number(p.midEq).toFixed(1)} dB`;
    els.high.value = p.highEq;
    els.highVal.textContent = `${p.highEq >= 0 ? '+' : ''}${Number(p.highEq).toFixed(1)} dB`;
    els.rev.value = p.reverbWet;
    els.revVal.textContent = `${Math.round(p.reverbWet)}%`;
    els.delay.value = p.echoDelay;
    els.delayVal.textContent = `${Number(p.echoDelay).toFixed(2)} s`;
    els.fb.value = p.echoFeedback;
    els.fbVal.textContent = `${Math.round(p.echoFeedback)}%`;
    els.gain.value = p.gain;
    els.gainVal.textContent = `${Math.round(p.gain)}%`;
    els.normChk.checked = state.normalize;

    els.presetGrid.querySelectorAll('.vf-preset-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === state.presetId);
    });

    const hasBuf = Boolean(state.buffer);
    els.playBtn.disabled = !hasBuf || state.recording;
    els.stopBtn.disabled = !hasBuf || state.recording;
    els.exportBtn.disabled = !hasBuf || state.recording || state.busy;
    els.playIcon.textContent = state.playing ? 'pause' : 'play_arrow';
    els.playLbl.textContent = state.playing ? 'Pause' : 'Play';
    const vfEq = document.getElementById('vfEq');
    if (vfEq) vfEq.classList.toggle('is-on', state.playing);
    els.loopBtn.classList.toggle('btn-primary', state.loop);

    els.recEmptyBtn.classList.toggle('recording', state.recording);
    els.recEmptyLbl.textContent = state.recording ? 'Stop Rec' : 'Record Mic';
    els.recBtn.classList.toggle('recording', state.recording);
    els.recLbl.textContent = state.recording ? 'Stop Rec' : 'Record Mic';
    els.drop.hidden = hasBuf;
    els.loadedBar.hidden = !hasBuf;

    if (hasBuf) {
      els.timeLbl.textContent = `${fmtTime(state.offset)} / ${fmtTime(state.buffer.duration)}`;
    } else if (state.recording) {
      els.timeLbl.textContent = `${fmtTime((performance.now() - state.recStartedAt) / 1000)} REC`;
    } else {
      els.timeLbl.textContent = '0:00.0 / 0:00.0';
    }
    applyLiveParams();
  }

  function computePeaks(buffer, bins = 420) {
    const out = new Float32Array(bins);
    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
    const step = Math.max(1, Math.floor(buffer.length / bins));
    for (let i = 0; i < bins; i++) {
      const start = i * step;
      const end = Math.min(buffer.length, start + step);
      let max = 0;
      const stride = Math.max(1, Math.floor((end - start) / 64));
      for (let j = start; j < end; j += stride) {
        let s = Math.abs(ch0[j]);
        if (ch1) s = Math.max(s, Math.abs(ch1[j]));
        if (s > max) max = s;
      }
      out[i] = max;
    }
    return out;
  }

  function stopPlayback(resetOffset = false) {
    if (liveGraph) {
      try { liveGraph.source.stop(); } catch {}
      try { liveGraph.ringOsc.stop(); } catch {}
      try { liveGraph.mixOut.disconnect(); } catch {}
      try { liveGraph.analyser.disconnect(); } catch {}
      liveGraph = null;
    }
    if (state.playing && state.buffer) {
      const elapsed = Math.max(0, (audioCtx.currentTime - state.playStartedAt) * state.playPitch);
      state.offset = Math.min(state.buffer.duration, state.offset + elapsed);
    }
    state.playing = false;
    if (resetOffset) state.offset = 0;
    syncUI();
    drawVisualizer();
  }

  function startPlayback(fromOffset = null) {
    if (!state.buffer || state.recording) return;
    if (fromOffset != null) state.offset = clamp(fromOffset, 0, Math.max(0, state.buffer.duration - 0.02));
    if (state.offset >= state.buffer.duration - 0.02) state.offset = 0;
    stopPlayback(false);

    const ctx = ensureAudioCtx();
    const src = ctx.createBufferSource();
    src.buffer = state.buffer;
    src.playbackRate.value = clamp(state.params.pitch, 0.5, 2.0);
    src.loop = state.loop;

    const g = buildFxGraph(ctx, src, state.params, { bypass: state.bypass });
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.78;
    g.mixOut.connect(analyser);
    analyser.connect(ctx.destination);
    g.analyser = analyser;

    liveGraph = g;
    state.playPitch = src.playbackRate.value;
    state.playStartedAt = ctx.currentTime;
    state.playing = true;

    src.onended = () => {
      if (liveGraph && liveGraph.source === src && !state.loop) {
        state.playing = false;
        state.offset = 0;
        try { g.ringOsc.stop(); } catch {}
        liveGraph = null;
        syncUI();
        drawVisualizer();
      }
    };

    src.start(0, state.offset);
    syncUI();
    ensureAnimLoop();
  }

  async function loadAudioBufferFromBytes(arrayBuf, name, sizeBytes = 0) {
    stopPlayback(true);
    const ctx = ensureAudioCtx();
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    state.buffer = decoded;
    state.fileName = name || 'audio.wav';
    state.peaks = computePeaks(decoded, 460);
    state.offset = 0;
    els.filePill.innerHTML = `<span class="ms sm">audio_file</span>${escapeHtml(state.fileName.length > 26 ? state.fileName.slice(0, 23) + '...' : state.fileName)}`;
    els.metaPill.textContent = `${fmtTime(decoded.duration)} · ${(decoded.sampleRate / 1000).toFixed(1)} kHz · ${decoded.numberOfChannels}ch${sizeBytes ? ' · ' + fmtBytes(sizeBytes) : ''}`;
    syncUI();
    drawVisualizer();
    toast(`Loaded ${state.fileName}`);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function handleFiles(files) {
    const file = files && files[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      await loadAudioBufferFromBytes(buf, file.name, file.size);
    } catch (err) {
      toast('Could not decode audio: ' + err.message, true);
    }
  }

  async function loadDemoAudio() {
    try {
      els.demoEmptyBtn.disabled = true;
      els.demoBtn.disabled = true;
      const resp = await fetch('./demo.wav');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buf = await resp.arrayBuffer();
      await loadAudioBufferFromBytes(buf, 'demo.wav', buf.byteLength);
    } catch (err) {
      toast('Demo audio failed to load: ' + err.message, true);
    } finally {
      els.demoEmptyBtn.disabled = false;
      els.demoBtn.disabled = false;
    }
  }

  function stopMicStream() {
    if (micSource) {
      try { micSource.disconnect(); } catch {}
      micSource = null;
    }
    micAnalyser = null;
    if (micStream) {
      micStream.getTracks().forEach(t => t.stop());
      micStream = null;
    }
  }

  async function toggleRecord() {
    if (state.recording) {
      if (micRecorder && micRecorder.state !== 'inactive') micRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('Microphone recording is not supported in this browser.', true);
      return;
    }
    stopPlayback(false);
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      const ctx = ensureAudioCtx();
      micSource = ctx.createMediaStreamSource(micStream);
      micAnalyser = ctx.createAnalyser();
      micAnalyser.fftSize = 1024;
      micAnalyser.smoothingTimeConstant = 0.72;
      micSource.connect(micAnalyser);

      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const mimeType = typeof MediaRecorder !== 'undefined' && mimeCandidates.find(m => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m));
      micChunks = [];
      micRecorder = mimeType ? new MediaRecorder(micStream, { mimeType }) : new MediaRecorder(micStream);
      micRecorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) micChunks.push(e.data);
      };
      micRecorder.onstop = async () => {
        state.recording = false;
        const blob = new Blob(micChunks, { type: micRecorder.mimeType || 'audio/webm' });
        stopMicStream();
        try {
          if (blob.size < 64) throw new Error('Recording was too short');
          const ab = await blob.arrayBuffer();
          await loadAudioBufferFromBytes(ab, 'mic_recording.wav', blob.size);
        } catch (err) {
          toast('Recording decode error: ' + err.message, true);
          syncUI();
          drawVisualizer();
        }
      };

      micRecorder.start(100);
      state.recording = true;
      state.recStartedAt = performance.now();
      syncUI();
      ensureAnimLoop();
      toast('Recording from microphone...');
    } catch (err) {
      stopMicStream();
      toast('Microphone access denied: ' + err.message, true);
    }
  }

  function themeColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return isLight
      ? { bg: '#f4f6ff', grid: 'rgba(64,80,208,0.12)', wave: 'rgba(64,80,208,0.34)', waveDone: '#4050d0', spec: 'rgba(86,104,255,0.22)', line: '#0c1240', playhead: '#ef4444', muted: 'rgba(50,60,122,0.55)' }
      : { bg: '#070917', grid: 'rgba(127,142,255,0.12)', wave: 'rgba(127,142,255,0.34)', waveDone: '#7f8eff', spec: 'rgba(86,104,255,0.28)', line: '#f4f6ff', playhead: '#f59e0b', muted: 'rgba(185,195,255,0.52)' };
  }

  function drawVisualizer() {
    const canvas = els.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 620));
    const h = Math.max(140, Math.round(rect.height || 224));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = themeColors();
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal grid
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2 + 0.5);
    ctx.lineTo(w, h / 2 + 0.5);
    ctx.moveTo(0, h * 0.25 + 0.5);
    ctx.lineTo(w, h * 0.25 + 0.5);
    ctx.moveTo(0, h * 0.75 + 0.5);
    ctx.lineTo(w, h * 0.75 + 0.5);
    ctx.stroke();

    const activeAnalyser = state.recording ? micAnalyser : (liveGraph && liveGraph.analyser);

    // Live FFT Spectrum behind waveform
    let rmsLevel = 0;
    if (activeAnalyser) {
      const freq = new Uint8Array(activeAnalyser.frequencyBinCount);
      activeAnalyser.getByteFrequencyData(freq);
      const bars = 56;
      const bw = Math.max(2, w / bars - 2);
      ctx.fillStyle = state.recording ? 'rgba(239,68,68,0.22)' : c.spec;
      for (let i = 0; i < bars; i++) {
        const idx = Math.min(freq.length - 1, Math.floor(Math.pow(i / bars, 1.45) * (freq.length * 0.78)));
        const val = freq[idx] / 255;
        const bh = val * (h - 24);
        ctx.fillRect(i * (w / bars) + 1, h - bh, bw, bh);
      }
      const td = new Float32Array(activeAnalyser.fftSize);
      activeAnalyser.getFloatTimeDomainData(td);
      let sum = 0;
      for (let i = 0; i < td.length; i++) sum += td[i] * td[i];
      rmsLevel = Math.sqrt(sum / td.length);

      // Live oscilloscope trace
      ctx.strokeStyle = state.recording ? '#ef4444' : c.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const step = Math.max(1, Math.floor(td.length / w));
      for (let x = 0; x < w; x++) {
        const sample = td[Math.min(td.length - 1, x * step)];
        const y = h / 2 - sample * (h * 0.38);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Static full-track waveform overlay
    if (state.peaks.length && !state.recording) {
      const n = state.peaks.length;
      const curOff = currentPlayhead();
      const ratio = state.buffer ? clamp(curOff / state.buffer.duration, 0, 1) : 0;
      const barW = Math.max(1.5, w / n - 1);
      for (let i = 0; i < n; i++) {
        const p = state.peaks[i];
        const bh = Math.max(3, p * (h * 0.74));
        const x = (i / n) * w;
        const y = (h - bh) / 2;
        ctx.fillStyle = (i / n <= ratio) ? c.waveDone : c.wave;
        ctx.fillRect(x, y, barW, bh);
      }
      const px = ratio * w;
      ctx.strokeStyle = c.playhead;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
    } else if (!state.recording && !state.buffer) {
      ctx.fillStyle = c.muted;
      ctx.font = '500 13px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Load an audio file, record your mic, or click Demo Audio to begin', w / 2, h / 2);
      ctx.textAlign = 'left';
    }

    // Live meter update
    const db = rmsLevel > 1e-5 ? 20 * Math.log10(rmsLevel) : -120;
    const pct = clamp((db + 60) / 60, 0, 1) * 100;
    els.meterFill.style.width = `${activeAnalyser ? pct.toFixed(1) : 0}%`;
    els.meterFill.classList.toggle('hot', db > -6);
    els.meterDb.textContent = (!activeAnalyser || db <= -80) ? '-inf dB' : `${db.toFixed(1)} dB`;
  }

  function currentPlayhead() {
    if (!state.buffer) return 0;
    if (!state.playing || !audioCtx) return state.offset;
    const elapsed = Math.max(0, (audioCtx.currentTime - state.playStartedAt) * clamp(state.params.pitch, 0.5, 2.0));
    const pos = state.offset + elapsed;
    return state.loop ? (pos % state.buffer.duration) : Math.min(state.buffer.duration, pos);
  }

  function ensureAnimLoop() {
    if (rafId) return;
    const tick = () => {
      if (!document.body.contains(els.canvas)) {
        stopPlayback(false);
        if (state.recording && micRecorder && micRecorder.state !== 'inactive') micRecorder.stop();
        stopMicStream();
        rafId = 0;
        return;
      }
      drawVisualizer();
      if (state.playing && state.buffer) {
        els.timeLbl.textContent = `${fmtTime(currentPlayhead())} / ${fmtTime(state.buffer.duration)}`;
      } else if (state.recording) {
        els.timeLbl.textContent = `${fmtTime((performance.now() - state.recStartedAt) / 1000)} REC`;
      }
      if (state.playing || state.recording) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(tick);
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

    const channels = [];
    for (let c = 0; c < numCh; c++) channels.push(audioBuffer.getChannelData(c));
    let off = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = Math.max(-1, Math.min(1, channels[c][i]));
        dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        off += 2;
      }
    }
    return new Blob([ab], { type: 'audio/wav' });
  }

  function normalizeBuffer(buffer, targetDb = -1.0) {
    const chs = buffer.numberOfChannels;
    let peak = 0;
    for (let c = 0; c < chs; c++) {
      const d = buffer.getChannelData(c);
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak < 1e-5) return buffer;
    const target = Math.pow(10, targetDb / 20);
    const scale = target / peak;
    for (let c = 0; c < chs; c++) {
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

  async function exportWav() {
    if (!state.buffer || state.busy) return;
    state.busy = true;
    syncUI();
    setProgress(true, 'Building OfflineAudioContext DSP graph...', 20);
    try {
      const p = state.params;
      const pitch = state.bypass ? 1.0 : clamp(p.pitch, 0.5, 2.0);
      const hasTail = !state.bypass && (p.reverbWet > 2 || p.echoFeedback > 2);
      const tailSec = hasTail ? Math.min(2.6, Math.max(p.reverbWet > 2 ? (p.reverbSec || 1.6) * 0.75 : 0, p.echoFeedback > 2 ? p.echoDelay * 3.5 : 0)) : 0.05;
      const outSr = state.buffer.sampleRate;
      const totalSec = (state.buffer.duration / pitch) + tailSec;
      const totalFrames = Math.ceil(totalSec * outSr);

      const OfflineAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const offCtx = new OfflineAC(2, totalFrames, outSr);
      const src = offCtx.createBufferSource();
      src.buffer = state.buffer;
      src.playbackRate.value = pitch;
      const g = buildFxGraph(offCtx, src, p, { bypass: state.bypass });
      g.mixOut.connect(offCtx.destination);
      src.start(0);

      setProgress(true, 'Rendering processed voice audio...', 55);
      const rendered = await offCtx.startRendering();
      if (state.normalize) {
        setProgress(true, 'Normalizing peak to -1.0 dB...', 80);
        normalizeBuffer(rendered, -1.0);
      }

      setProgress(true, 'Encoding 16-bit PCM WAV...', 92);
      const wavBlob = encodeWav16(rendered);
      const fname = makeFilename('voice-fx', 'wav');
      saveBlob(wavBlob, fname);
      setProgress(true, `Saved ${fname}`, 100);
      toast(`Exported ${fname} (${fmtBytes(wavBlob.size)})`);
      setTimeout(() => setProgress(false), 1200);
    } catch (err) {
      setProgress(false);
      toast('Export failed: ' + err.message, true);
    } finally {
      state.busy = false;
      syncUI();
    }
  }

  function applyPreset(id) {
    const p = getPreset(id);
    state.presetId = p.id;
    state.params = { ...p };
    state.bypass = false;
    syncUI();
    drawVisualizer();
  }

  function bindEvents() {
    wireDropzone(els.drop, els.fileInput, handleFiles);
    els.pickBtn.addEventListener('click', () => els.fileInput.click());
    els.replaceBtn.addEventListener('click', () => els.fileInput.click());
    els.demoEmptyBtn.addEventListener('click', loadDemoAudio);
    els.demoBtn.addEventListener('click', loadDemoAudio);
    els.recEmptyBtn.addEventListener('click', toggleRecord);
    els.recBtn.addEventListener('click', toggleRecord);

    els.playBtn.addEventListener('click', () => {
      if (state.playing) stopPlayback(false);
      else startPlayback();
    });
    els.stopBtn.addEventListener('click', () => stopPlayback(true));
    els.loopBtn.addEventListener('click', () => {
      state.loop = !state.loop;
      if (liveGraph) liveGraph.source.loop = state.loop;
      syncUI();
    });
    els.bypassChk.addEventListener('change', () => {
      state.bypass = els.bypassChk.checked;
      syncUI();
      drawVisualizer();
    });
    els.normChk.addEventListener('change', () => {
      state.normalize = els.normChk.checked;
    });
    els.resetBtn.addEventListener('click', () => {
      const sy = window.scrollY;
      const side = document.getElementById('side');
      const st = side ? side.scrollTop : 0;
      applyPreset('flat');
      els.resetBtn.blur();
      requestAnimationFrame(() => {
        if (side) side.scrollTop = st;
        if (Math.abs(window.scrollY - sy) > 2) window.scrollTo({ top: sy, behavior: 'instant' });
      });
    });
    els.exportBtn.addEventListener('click', exportWav);

    els.presetGrid.addEventListener('click', e => {
      const btn = e.target.closest('button[data-preset]');
      if (!btn) return;
      applyPreset(btn.dataset.preset);
      toast(`Preset: ${getPreset(btn.dataset.preset).name}`);
    });

    const sliderBindings = [
      [els.pitch, 'pitch', Number],
      [els.drive, 'drive', Number],
      [els.ring, 'ringHz', v => { const n = Number(v); if (n > 0 && !(state.params.ringMix > 0)) state.params.ringMix = 0.78; return n; }],
      [els.low, 'lowEq', Number],
      [els.mid, 'midEq', Number],
      [els.high, 'highEq', Number],
      [els.rev, 'reverbWet', Number],
      [els.delay, 'echoDelay', Number],
      [els.fb, 'echoFeedback', Number],
      [els.gain, 'gain', Number]
    ];
    sliderBindings.forEach(([el, key, parse]) => {
      el.addEventListener('input', () => {
        state.params[key] = parse(el.value);
        state.presetId = 'custom';
        syncUI();
      });
    });

    // Seek on waveform click / drag
    let seeking = false;
    const seekFromEvent = e => {
      if (!state.buffer || state.recording) return;
      const rect = els.visWrap.getBoundingClientRect();
      const ratio = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const t = ratio * state.buffer.duration;
      state.offset = t;
      if (state.playing) startPlayback(t);
      else {
        syncUI();
        drawVisualizer();
      }
    };
    els.visWrap.addEventListener('pointerdown', e => { seeking = true; seekFromEvent(e); });
    window.addEventListener('pointermove', e => { if (seeking) seekFromEvent(e); });
    window.addEventListener('pointerup', () => { seeking = false; });

    document.addEventListener('keydown', e => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
      if (e.code === 'Space' && state.buffer && !state.recording) {
        e.preventDefault();
        if (state.playing) stopPlayback(false);
        else startPlayback();
      } else if (e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey) {
        state.bypass = !state.bypass;
        syncUI();
        drawVisualizer();
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        toggleRecord();
      } else if (e.key === 'ArrowLeft' && state.buffer && !state.recording) {
        e.preventDefault();
        const t = Math.max(0, currentPlayhead() - 3);
        state.offset = t;
        if (state.playing) startPlayback(t); else { syncUI(); drawVisualizer(); }
      } else if (e.key === 'ArrowRight' && state.buffer && !state.recording) {
        e.preventDefault();
        const t = Math.min(state.buffer.duration, currentPlayhead() + 3);
        state.offset = t;
        if (state.playing) startPlayback(t); else { syncUI(); drawVisualizer(); }
      }
    });

    window.addEventListener('resize', drawVisualizer);
    new MutationObserver(() => drawVisualizer()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  renderPresetGrid();
  bindEvents();
  syncUI();
  drawVisualizer();

  if (window.HeliumAI) {
    window.HeliumAI.init('voice-fx', {
      slug: '/voice-fx',
      capture() {
        return {
          preset: state.presetId,
          pitch: Number(state.params.pitch),
          lowEq: Number(state.params.lowEq),
          midEq: Number(state.params.midEq),
          highEq: Number(state.params.highEq),
          drive: Number(state.params.drive),
          ringHz: Number(state.params.ringHz),
          reverbWet: Number(state.params.reverbWet),
          echoDelay: Number(state.params.echoDelay),
          echoFeedback: Number(state.params.echoFeedback),
          gain: Number(state.params.gain),
          hpFreq: Number(state.params.hpFreq || 20),
          lpFreq: Number(state.params.lpFreq || 20000),
          bypass: Boolean(state.bypass),
          normalize: Boolean(state.normalize)
        };
      },
      apply(s) {
        if (!s || typeof s !== 'object') return;
        if (s.preset && PRESETS.some(p => p.id === s.preset)) {
          state.presetId = s.preset;
          state.params = { ...getPreset(s.preset) };
        } else if (s.preset === 'flat') {
          state.presetId = 'flat';
          state.params = { ...FLAT_PRESET };
        }
        const map = {
          pitch: [0.5, 2.0], lowEq: [-18, 18], midEq: [-18, 18], highEq: [-18, 18],
          drive: [0, 100], ringHz: [0, 220], reverbWet: [0, 100],
          echoDelay: [0.04, 0.85], echoFeedback: [0, 82], gain: [0, 200],
          hpFreq: [20, 1200], lpFreq: [400, 20000]
        };
        let touched = false;
        Object.keys(map).forEach(k => {
          if (s[k] != null && Number.isFinite(Number(s[k]))) {
            state.params[k] = clamp(s[k], map[k][0], map[k][1]);
            touched = true;
          }
        });
        if (s.ringHz != null && Number(s.ringHz) > 0 && !(state.params.ringMix > 0)) {
          state.params.ringMix = 0.8;
        }
        if (s.bypass != null) state.bypass = Boolean(s.bypass);
        if (s.normalize != null) state.normalize = Boolean(s.normalize);
        if (touched && !s.preset) state.presetId = 'custom';
        syncUI();
        drawVisualizer();
      },
      describe(s) {
        const p = s.preset ? getPreset(s.preset).name : 'Custom DSP';
        const pitch = s.pitch != null ? ` | Pitch ${Number(s.pitch).toFixed(2)}x` : '';
        const rev = s.reverbWet != null ? ` | Reverb ${Math.round(Number(s.reverbWet))}%` : '';
        return `Preset: ${p}${pitch}${rev}`;
      }
    });
  }
})();
