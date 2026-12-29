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
    activeId: 'silence-cut',
    title: 'Silence Cutter',
    subtitle: 'Auto jump-cut dead air from video & audio'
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

  const MIME = { mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav' };
  const FMT_META = {
    mp4:  { label: 'MP4',  hint: 'H.264 · AAC' },
    webm: { label: 'WebM', hint: 'VP8 · Vorbis' },
    mp3:  { label: 'MP3',  hint: 'LAME · 192 kbps' },
    wav:  { label: 'WAV',  hint: 'PCM 16-bit' }
  };
  const FORMATS = { video: ['mp4', 'webm'], audio: ['mp3', 'wav'] };
  const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'm4v', 'avi']);
  const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'oga', 'm4a', 'flac', 'aac', 'opus']);
  const MAX_SEGMENTS = 400;

  const state = {
    file: null, kind: '', ext: '', base: '', fmt: '',
    url: '', resultUrl: '', resultBlob: null, resultName: '',
    duration: 0,
    analysis: null, analyzing: false, analysisError: '', analyzeSeq: 0,
    kept: [], cuts: [], trimmed: 0, saved: 0, savedPct: 0, segmentReason: '',
    mode: 'jumpcut', dragging: false, seekLockUntil: 0,
    busy: false,
    settings: { threshold: -34, minSilence: 0.4, padding: 0.1 }
  };

  // DOM references
  const dropCard = $('dropCard');
  const dropZone = $('dropZone');
  const pickBtn = $('pickBtn');
  const fileInput = $('fileInput');
  const workspace = $('workspace');
  const metaKindIcon = $('metaKindIcon');
  const metaKind = $('metaKind');
  const metaDur = $('metaDur');
  const metaSize = $('metaSize');
  const changeBtn = $('changeBtn');
  const stage = $('stage');
  const stageBadgeText = $('stageBadgeText');
  const mediaEl = $('mediaEl');
  const audioArt = $('audioArt');
  const audioArtName = $('audioArtName');
  const playBtn = $('playBtn');
  const playIcon = $('playIcon');
  const curTime = $('curTime');
  const durTime = $('durTime');
  const skipFlash = $('skipFlash');
  const modeSeg = $('modeSeg');
  const modeButtons = Array.from(modeSeg.querySelectorAll('button'));
  const modeHint = $('modeHint');
  const waveStatus = $('waveStatus');
  const waveWrap = $('waveWrap');
  const waveCanvas = $('waveCanvas');
  const waveHover = $('waveHover');
  const wavePlayhead = $('wavePlayhead');
  const waveTip = $('waveTip');
  const waveEmpty = $('waveEmpty');
  const waveEmptyIcon = $('waveEmptyIcon');
  const waveEmptyText = $('waveEmptyText');
  const statOrig = $('statOrig');
  const statTrim = $('statTrim');
  const statSavedWrap = $('statSavedWrap');
  const statSaved = $('statSaved');
  const resultCard = $('resultCard');
  const resVideo = $('resVideo');
  const resAudioWrap = $('resAudioWrap');
  const resAudio = $('resAudio');
  const resFile = $('resFile');
  const resStats = $('resStats');
  const downloadBtn = $('downloadBtn');
  const downloadLabel = $('downloadLabel');
  const thresholdVal = $('thresholdVal');
  const thresholdRange = $('thresholdRange');
  const minSilVal = $('minSilVal');
  const minSilRange = $('minSilRange');
  const padVal = $('padVal');
  const padRange = $('padRange');
  const segCount = $('segCount');
  const origDurRead = $('origDurRead');
  const trimDurRead = $('trimDurRead');
  const fmtHint = $('fmtHint');
  const fmtSeg = $('fmtSeg');
  const notice = $('notice');
  const noticeText = $('noticeText');
  const exportBtn = $('exportBtn');
  const exportLabel = $('exportLabel');
  const exportEdlBtn = $('exportEdlBtn');
  const exportSrtBtn = $('exportSrtBtn');
  const exportTxtBtn = $('exportTxtBtn');
  const scPresetRow = $('scPresetRow');
  const progBox = $('progBox');
  const progLabel = $('progLabel');
  const progPct = $('progPct');
  const progFill = $('progFill');
  const errBox = $('errBox');

  let progHideTimer = 0;
  let skipFlashTimer = 0;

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
      if (/error|invalid|unable|failed|not found|no such file|matches no streams|unknown encoder|does not contain/i.test(line)) {
        return shortText(line.replace(/^\[[^\]]+\]\s*/, ''), 190);
      }
    }
    for (let i = logs.length - 1; i >= 0; i--) {
      const line = String(logs[i] || '').trim();
      if (line) return shortText(line, 190);
    }
    return '';
  }
  function fmtDb(v) {
    return `${v < 0 ? '−' : ''}${Math.abs(Math.round(v))} dB`;
  }
  function fmtTick(t, tenths) {
    const s = Math.max(0, t);
    if (tenths) {
      const tt = Math.round(s * 10);
      const m = Math.floor(tt / 600);
      const sec = (tt - m * 600) / 10;
      return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
    }
    const ts = Math.round(s);
    const m = Math.floor(ts / 60);
    return `${m}:${String(ts - m * 60).padStart(2, '0')}`;
  }
  function flashSkip() {
    skipFlash.classList.add('show');
    clearTimeout(skipFlashTimer);
    skipFlashTimer = setTimeout(() => skipFlash.classList.remove('show'), 650);
  }

  // ---------- Kind detection ----------
  function detectKind(file) {
    const ext = HeliumFFmpeg.extOf(file.name || '', '');
    const mime = String(file.type || '').toLowerCase();
    if (AUDIO_EXTS.has(ext) || mime.startsWith('audio/')) return 'audio';
    if (VIDEO_EXTS.has(ext) || mime.startsWith('video/')) return 'video';
    return '';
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
    try { resVideo.pause(); } catch {}
    try { resAudio.pause(); } catch {}
    resVideo.removeAttribute('src');
    resAudio.removeAttribute('src');
    try { resVideo.load(); } catch {}
    try { resAudio.load(); } catch {}
    updateExportState();
  }

  function showResult(blob, filename) {
    const url = URL.createObjectURL(blob);
    state.resultUrl = url;
    state.resultBlob = blob;
    state.resultName = filename;
    if (state.kind === 'video') {
      resVideo.hidden = false;
      resAudioWrap.hidden = true;
      resVideo.src = url;
      resVideo.load();
    } else {
      resVideo.hidden = true;
      resAudioWrap.hidden = false;
      resAudio.src = url;
      resAudio.load();
    }
    resFile.textContent = filename;
    resFile.title = filename;
    const fmtLabel = state.fmt.toUpperCase();
    resStats.textContent = `${HeliumShell.fmtBytes(blob.size)} · ${HeliumShell.fmtTime(state.trimmed)} across ${state.kept.length} segment${state.kept.length === 1 ? '' : 's'} · ${fmtLabel} · saved ${state.savedPct.toFixed(0)}%`;
    downloadLabel.textContent = `Download ${fmtLabel}`;
    resultCard.hidden = false;
    updateExportState();
  }

  // ---------- Format controls ----------
  function renderFormatSeg() {
    fmtSeg.innerHTML = '';
    const list = FORMATS[state.kind] || [];
    for (const id of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.fmt = id;
      b.textContent = FMT_META[id].label;
      b.addEventListener('click', () => setFormat(id));
      fmtSeg.appendChild(b);
    }
  }
  function syncFormatUI() {
    fmtSeg.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', b.dataset.fmt === state.fmt);
      b.disabled = state.busy || !state.kind;
    });
    fmtHint.textContent = FMT_META[state.fmt] ? FMT_META[state.fmt].hint : '-';
    updateExportState();
  }
  function setFormat(id) {
    if (state.busy || !FORMATS[state.kind] || !FORMATS[state.kind].includes(id) || id === state.fmt) return;
    state.fmt = id;
    errBox.hidden = true;
    syncFormatUI();
    clearResult();
  }

  // ---------- Settings sliders ----------
  function syncSliderLabels() {
    thresholdRange.value = String(state.settings.threshold);
    minSilRange.value = String(state.settings.minSilence);
    padRange.value = String(state.settings.padding);
    thresholdVal.textContent = fmtDb(state.settings.threshold);
    minSilVal.textContent = `${state.settings.minSilence.toFixed(2)} s`;
    padVal.textContent = `${state.settings.padding.toFixed(2)} s`;
  }

  const SMART_PRESETS = {
    shorts:   { label: 'Tight Shorts',        threshold: -30, minSilence: 0.25, padding: 0.06 },
    podcast:  { label: 'Natural Podcast',     threshold: -36, minSilence: 0.55, padding: 0.14 },
    tutorial: { label: 'Aggressive Tutorial', threshold: -28, minSilence: 0.30, padding: 0.08 }
  };

  function clearActivePreset() {
    if (!scPresetRow) return;
    scPresetRow.querySelectorAll('.sc-preset-btn').forEach(b => b.classList.remove('active'));
  }

  function applySettingsFromInputs() {
    if (state.busy) return;
    state.settings.threshold = clamp(Number(thresholdRange.value) || -34, -50, -15);
    state.settings.minSilence = clamp(Number(minSilRange.value) || 0.4, 0.2, 2);
    state.settings.padding = clamp(Number(padRange.value) || 0.1, 0.05, 0.4);
    clearActivePreset();
    syncSliderLabels();
    errBox.hidden = true;
    if (state.analysis) recompute();
  }
  thresholdRange.addEventListener('input', applySettingsFromInputs);
  minSilRange.addEventListener('input', applySettingsFromInputs);
  padRange.addEventListener('input', applySettingsFromInputs);

  if (scPresetRow) {
    scPresetRow.querySelectorAll('.sc-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.busy) return;
        const p = SMART_PRESETS[btn.dataset.preset];
        if (!p) return;
        state.settings.threshold = p.threshold;
        state.settings.minSilence = p.minSilence;
        state.settings.padding = p.padding;
        syncSliderLabels();
        scPresetRow.querySelectorAll('.sc-preset-btn').forEach(b => b.classList.toggle('active', b === btn));
        errBox.hidden = true;
        if (state.analysis) recompute();
        HeliumShell.toast(`Applied ${p.label} (${fmtDb(p.threshold)}, ${p.minSilence.toFixed(2)}s)`);
      });
    });
  }

  // ---------- EDL / SRT / TXT Cut List Exports ----------
  function fmtSmpte(sec, fps = 30) {
    const totalFrames = Math.max(0, Math.round((Number(sec) || 0) * fps));
    const f = totalFrames % fps;
    const totalSec = Math.floor(totalFrames / fps);
    const s = totalSec % 60;
    const m = Math.floor(totalSec / 60) % 60;
    const h = Math.floor(totalSec / 3600);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  }
  function fmtSrtTime(sec) {
    const msTotal = Math.max(0, Math.round((Number(sec) || 0) * 1000));
    const ms = msTotal % 1000;
    const s = Math.floor(msTotal / 1000) % 60;
    const m = Math.floor(msTotal / 60000) % 60;
    const h = Math.floor(msTotal / 3600000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  }
  function exportEdl() {
    if (!state.analysis || !state.kept.length) return;
    const lines = [`TITLE: ${(state.base || 'SEQUENCE').toUpperCase()}`, 'FCM: NON-DROP FRAME', ''];
    let recPos = 0;
    state.kept.forEach(([s, e], i) => {
      const dur = Math.max(0.033, e - s);
      const num = String(i + 1).padStart(3, '0');
      const srcIn = fmtSmpte(s);
      const srcOut = fmtSmpte(e);
      const recIn = fmtSmpte(recPos);
      const recOut = fmtSmpte(recPos + dur);
      lines.push(`${num}  AX       V     C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);
      lines.push(`${num}  AX       AA    C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);
      lines.push(`* FROM CLIP NAME: ${state.file ? state.file.name : state.base}`);
      lines.push('');
      recPos += dur;
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const name = `${state.base}_cuts.edl`;
    HeliumShell.saveBlob(blob, name);
    HeliumShell.toast(`Saved ${name} (${state.kept.length} kept edits)`);
  }
  function exportSrt() {
    if (!state.analysis || !state.kept.length) return;
    const lines = state.kept.map(([s, e], i) => (
      `${i + 1}\n${fmtSrtTime(s)} --> ${fmtSrtTime(e)}\n[KEEP ${i + 1}] (${(e - s).toFixed(2)}s)`
    ));
    const blob = new Blob([lines.join('\n\n') + '\n'], { type: 'application/x-subrip;charset=utf-8' });
    const name = `${state.base}_kept_segments.srt`;
    HeliumShell.saveBlob(blob, name);
    HeliumShell.toast(`Saved ${name} (${state.kept.length} segments)`);
  }
  function exportTxt() {
    if (!state.analysis || !state.kept.length) return;
    const head = [
      `Helium Tools - Silence Cutter Cut List`,
      `Source: ${state.file ? state.file.name : state.base}`,
      `Settings: threshold ${fmtDb(state.settings.threshold)}, min silence ${state.settings.minSilence.toFixed(2)}s, padding ${state.settings.padding.toFixed(2)}s`,
      `Original: ${HeliumShell.fmtTime(state.duration)} | Trimmed: ${HeliumShell.fmtTime(state.trimmed)} | Saved: ${state.saved.toFixed(2)}s (${state.savedPct.toFixed(1)}%)`,
      '',
      `=== KEPT SEGMENTS (${state.kept.length}) ===`,
      ...state.kept.map(([s, e], i) => `${String(i + 1).padStart(3, ' ')}. ${HeliumShell.fmtTime(s)} -> ${HeliumShell.fmtTime(e)}  (${(e - s).toFixed(2)}s)`),
      '',
      `=== REMOVED SILENCES (${state.cuts.length}) ===`,
      ...state.cuts.map(([s, e], i) => `${String(i + 1).padStart(3, ' ')}. ${HeliumShell.fmtTime(s)} -> ${HeliumShell.fmtTime(e)}  (-${(e - s).toFixed(2)}s)`)
    ];
    const blob = new Blob([head.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
    const name = `${state.base}_cut_list.txt`;
    HeliumShell.saveBlob(blob, name);
    HeliumShell.toast(`Saved ${name}`);
  }

  // ---------- Export availability & notices ----------
  function updateExportState() {
    const a = state.analysis;
    const busy = state.busy;
    const canExport = Boolean(a) && !state.analyzing && !busy &&
      state.kept.length > 0 && state.saved >= 0.05 && state.kept.length <= MAX_SEGMENTS;
    exportBtn.disabled = !canExport;
    exportLabel.textContent = busy ? 'Removing silence…' : (state.fmt ? `Remove silence → ${state.fmt.toUpperCase()}` : 'Remove silence');
    const hasCutList = Boolean(a) && !state.analyzing && !busy && state.kept.length > 0;
    if (exportEdlBtn) exportEdlBtn.disabled = !hasCutList;
    if (exportSrtBtn) exportSrtBtn.disabled = !hasCutList;
    if (exportTxtBtn) exportTxtBtn.disabled = !hasCutList;
    downloadBtn.disabled = busy || !state.resultBlob;
    thresholdRange.disabled = busy;
    minSilRange.disabled = busy;
    padRange.disabled = busy;
    fmtSeg.querySelectorAll('button').forEach(b => { b.disabled = busy || !state.kind; });
    modeButtons.forEach(b => { b.disabled = busy || !a; });
    playBtn.disabled = busy || !a;
    changeBtn.disabled = busy;
  }

  function updateNotice(seg) {
    let msg = '';
    if (!state.analyzing && !state.analysisError && state.analysis && seg) {
      if (seg.saved < 0.05) {
        msg = seg.reason === 'all-cut'
          ? 'Nothing was left after cutting - the full clip is kept. Lower the threshold or minimum silence to find speech.'
          : 'No silence to cut at these settings. Raise the threshold or lower the minimum silence length.';
      } else if (seg.kept.length > MAX_SEGMENTS) {
        msg = `This produces ${seg.kept.length} pieces, above the ${MAX_SEGMENTS}-segment export limit. Raise “Minimum silence” or lower the threshold.`;
      }
    }
    notice.hidden = !msg;
    noticeText.textContent = msg;
  }

  // ---------- Audio decoding & loudness analysis ----------
  function setWaveEmpty(kind, text) {
    if (kind === 'hidden') { waveEmpty.hidden = true; return; }
    waveEmpty.hidden = false;
    waveEmpty.classList.toggle('busy', kind === 'busy');
    waveEmpty.classList.toggle('is-error', kind === 'error');
    waveEmptyIcon.textContent = kind === 'busy' ? 'progress_activity' : kind === 'error' ? 'error' : 'graphic_eq';
    waveEmptyText.textContent = text;
  }

  function updateMeta() {
    const kind = state.kind;
    metaKind.textContent = kind === 'video' ? 'Video' : 'Audio';
    metaKindIcon.textContent = kind === 'video' ? 'movie' : 'graphic_eq';
    metaSize.textContent = state.file ? HeliumShell.fmtBytes(state.file.size) : '-';
    metaDur.textContent = state.analysis
      ? HeliumShell.fmtTime(state.analysis.duration)
      : (state.analyzing ? 'Analyzing audio…' : '-');
    audioArtName.textContent = state.file ? state.file.name : 'audio';
    stageBadgeText.textContent = state.analyzing
      ? 'Analyzing audio…'
      : (kind === 'video' ? 'Video preview' : 'Audio preview');
  }

  function showAnalyzingUi() {
    waveWrap.classList.add('is-disabled');
    wavePlayhead.hidden = true;
    waveHover.hidden = true;
    waveTip.hidden = true;
    setWaveEmpty('busy', 'Decoding audio & measuring loudness…');
    waveStatus.textContent = 'Analyzing audio…';
    statOrig.textContent = '0:00.0';
    statTrim.textContent = '0:00.0';
    statSaved.textContent = 'saved 0% / 0.0s';
    statSavedWrap.classList.add('zero');
    segCount.textContent = '-';
    origDurRead.textContent = '-';
    trimDurRead.textContent = '-';
    curTime.textContent = '0:00.0';
    durTime.textContent = '-';
    notice.hidden = true;
    updateExportState();
  }

  async function analyzeFile(file) {
    const seq = ++state.analyzeSeq;
    state.analyzing = true;
    state.analysis = null;
    state.analysisError = '';
    state.kept = [];
    state.cuts = [];
    state.trimmed = 0;
    state.saved = 0;
    state.savedPct = 0;
    showAnalyzingUi();
    updateMeta();
    scheduleDraw();

    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('Web Audio is not supported in this browser.');
      const arr = await file.arrayBuffer();
      if (seq !== state.analyzeSeq) return;
      const ctx = new AC();
      let buf;
      try {
        buf = await ctx.decodeAudioData(arr);
      } finally {
        try { ctx.close(); } catch {}
      }
      if (seq !== state.analyzeSeq) return;
      if (!buf || !buf.length) throw new Error('No audio samples were found in this file.');

      const n = buf.length;
      const chCount = buf.numberOfChannels;
      const mix = new Float32Array(n);
      for (let c = 0; c < chCount; c++) {
        const d = buf.getChannelData(c);
        for (let i = 0; i < n; i++) mix[i] += d[i];
      }
      if (chCount > 1) {
        const inv = 1 / chCount;
        for (let i = 0; i < n; i++) mix[i] *= inv;
      }
      const sr = buf.sampleRate;
      const frameLen = Math.max(1, Math.round(sr * 0.02));
      const frames = Math.max(1, Math.ceil(n / frameLen));
      const levels = new Float32Array(frames);
      const peaks = new Float32Array(frames);
      for (let f = 0; f < frames; f++) {
        const s = f * frameLen;
        const e = Math.min(n, s + frameLen);
        let sum = 0;
        let pk = 0;
        for (let i = s; i < e; i++) {
          const v = mix[i];
          sum += v * v;
          const a = v < 0 ? -v : v;
          if (a > pk) pk = a;
        }
        const cnt = Math.max(1, e - s);
        levels[f] = 20 * Math.log10(Math.sqrt(sum / cnt) + 1e-7);
        peaks[f] = pk > 1 ? 1 : pk;
      }
      const duration = n / sr;
      if (!(duration > 0)) throw new Error('The decoded audio is empty.');

      state.analysis = { duration, frameDur: frameLen / sr, levels, peaks, sampleRate: sr };
      state.duration = duration;
      state.analyzing = false;
      waveWrap.classList.remove('is-disabled');
      setWaveEmpty('hidden');
      setMode(state.mode);
      recompute();
      updateMeta();
      HeliumShell.toast(`Analyzed ${HeliumShell.fmtTime(duration)} of audio`);
    } catch (err) {
      if (seq !== state.analyzeSeq) return;
      state.analyzing = false;
      state.analysis = null;
      state.analysisError = errText(err, 'Could not decode this file.');
      waveWrap.classList.add('is-disabled');
      wavePlayhead.hidden = true;
      waveHover.hidden = true;
      waveTip.hidden = true;
      waveStatus.textContent = 'Could not decode audio';
      setWaveEmpty('error', `Couldn't decode this file's audio track in the browser. Try MP4 (AAC), WebM (Opus), MP3, WAV, OGG, or M4A. (${shortText(state.analysisError, 80)})`);
      durTime.textContent = '-';
      statOrig.textContent = '0:00.0';
      statTrim.textContent = '0:00.0';
      statSaved.textContent = 'saved 0% / 0.0s';
      statSavedWrap.classList.add('zero');
      segCount.textContent = '-';
      origDurRead.textContent = '-';
      trimDurRead.textContent = '-';
      notice.hidden = true;
      updateMeta();
      updateExportState();
      drawWave();
      HeliumShell.toast('Could not decode audio in this browser.', true);
    }
  }

  // ---------- Silence segmentation (RMS dB frames → cut intervals) ----------
  function computeSegments() {
    const a = state.analysis;
    if (!a) return null;
    const { levels, duration, frameDur } = a;
    const thr = state.settings.threshold;
    const minSil = state.settings.minSilence;
    const pad = state.settings.padding;
    const n = levels.length;

    // 1. Find runs of frames below the threshold lasting at least minSilence.
    const raw = [];
    let runS = -1;
    for (let i = 0; i < n; i++) {
      if (levels[i] < thr) {
        if (runS < 0) runS = i;
      } else if (runS >= 0) {
        const s = Math.min(duration, runS * frameDur);
        const e = Math.min(duration, i * frameDur);
        if (e - s >= minSil - 1e-6) raw.push([s, e]);
        runS = -1;
      }
    }
    if (runS >= 0) {
      const s = Math.min(duration, runS * frameDur);
      if (duration - s >= minSil - 1e-6) raw.push([s, duration]);
    }

    // 2. Trim silence runs inward by padding so speech edges are never clipped.
    const cuts = [];
    for (const [s0, e0] of raw) {
      const atStart = s0 <= 1e-4;
      const atEnd = e0 >= duration - 1e-4;
      const s = atStart ? Math.min(pad, e0) : s0 + pad;
      const e = atEnd ? Math.max(duration - pad, s) : e0 - pad;
      if (e - s > 0.02) cuts.push([clamp(s, 0, duration), clamp(e, 0, duration)]);
    }
    cuts.sort((x, y) => x[0] - y[0]);

    // 3. Merge cuts separated by a sliver too short to keep.
    const merged = [];
    for (const c of cuts) {
      const last = merged[merged.length - 1];
      if (last && c[0] - last[1] < 0.02) last[1] = Math.max(last[1], c[1]);
      else merged.push([c[0], c[1]]);
    }

    // 4. Kept segments are the complement of the merged cuts.
    let kept = [];
    let pos = 0;
    for (const [s, e] of merged) {
      if (s - pos > 0.02) kept.push([pos, Math.min(s, duration)]);
      pos = Math.max(pos, e);
    }
    if (duration - pos > 0.02) kept.push([pos, duration]);

    let finalCuts = merged;
    let reason = '';
    if (!kept.length) {
      reason = 'all-cut';
      kept = [[0, duration]];
      finalCuts = [];
    } else if (merged.length) {
      const tSum = kept.reduce((acc, [s, e]) => acc + (e - s), 0);
      if (duration - tSum < 0.05) {
        reason = 'none';
        kept = [[0, duration]];
        finalCuts = [];
      }
    } else {
      reason = 'none';
    }

    const trimmed = kept.reduce((acc, [s, e]) => acc + (e - s), 0);
    const saved = Math.max(0, duration - trimmed);
    const savedPct = duration > 0 ? (saved / duration) * 100 : 0;
    return { kept, cuts: finalCuts, trimmed, saved, savedPct, reason };
  }

  function recompute() {
    const a = state.analysis;
    if (!a) return;
    const seg = computeSegments();
    if (!seg) return;
    state.kept = seg.kept;
    state.cuts = seg.cuts;
    state.trimmed = seg.trimmed;
    state.saved = seg.saved;
    state.savedPct = seg.savedPct;
    state.segmentReason = seg.reason;

    statOrig.textContent = HeliumShell.fmtTime(a.duration);
    statTrim.textContent = HeliumShell.fmtTime(seg.trimmed);
    statSaved.textContent = `saved ${seg.savedPct.toFixed(1)}% / ${seg.saved.toFixed(1)}s`;
    statSavedWrap.classList.toggle('zero', seg.saved < 0.05);
    origDurRead.textContent = HeliumShell.fmtTime(a.duration);
    trimDurRead.textContent = HeliumShell.fmtTime(seg.trimmed);
    segCount.textContent = String(seg.kept.length);
    durTime.textContent = HeliumShell.fmtTime(a.duration);
    const nCuts = seg.cuts.length;
    waveStatus.textContent = seg.saved < 0.05
      ? 'No silence detected'
      : `${nCuts} silence${nCuts === 1 ? '' : 's'} removed · ${seg.kept.length} kept part${seg.kept.length === 1 ? '' : 's'}`;
    errBox.hidden = true;
    updateNotice(seg);
    clearResult();
    updateExportState();
    updateTransport();
    scheduleDraw();
  }

  // ---------- Waveform rendering ----------
  let drawRaf = 0;
  function scheduleDraw() {
    if (drawRaf) return;
    drawRaf = requestAnimationFrame(() => { drawRaf = 0; drawWave(); });
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(scheduleDraw).observe(waveWrap);
  window.addEventListener('resize', scheduleDraw);

  function drawWave() {
    const cw = Math.max(1, Math.floor(waveWrap.clientWidth));
    const ch = Math.max(1, Math.floor(waveWrap.clientHeight || 220));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(cw * dpr);
    const ph = Math.round(ch * dpr);
    if (waveCanvas.width !== pw || waveCanvas.height !== ph) {
      waveCanvas.width = pw;
      waveCanvas.height = ph;
    }
    const ctx = waveCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cw, ch);

    const a = state.analysis;
    if (!a) {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(0, Math.floor(ch / 2), cw, 1);
      return;
    }

    const dur = a.duration;
    const cuts = state.cuts;
    const kept = state.kept;
    const topY = 5, stripH = 4;
    const y0 = 18, y1 = Math.max(y0 + 20, ch - 28);
    const mid = (y0 + y1) / 2;
    const halfH = Math.max(8, (y1 - y0) / 2);
    const xOf = t => clamp(t / dur, 0, 1) * cw;

    // Removed regions: dim red background tint + boundary lines
    for (const [s, e] of cuts) {
      const x = xOf(s);
      const w = Math.max(1, xOf(e) - x);
      ctx.fillStyle = 'rgba(239,68,68,0.075)';
      ctx.fillRect(x, y0 - 2, w, (y1 - y0) + 4);
      ctx.fillStyle = 'rgba(239,68,68,0.42)';
      ctx.fillRect(x, y0 - 2, 1, (y1 - y0) + 4);
      ctx.fillRect(x + w - 1, y0 - 2, 1, (y1 - y0) + 4);
    }

    // Zero baseline
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(0, Math.round(mid), cw, 1);

    // Waveform bars - white where kept, dim red where removed
    const step = 3, barW = 2;
    const nBars = Math.max(1, Math.floor((cw - 1) / step));
    const frames = a.levels.length;
    const perBar = Math.max(1, (step / cw) * dur / a.frameDur);
    let ci = 0;
    for (let b = 0; b < nBars; b++) {
      const x = 1 + b * step;
      const tMid = ((x + barW / 2) / cw) * dur;
      while (ci < cuts.length && cuts[ci][1] <= tMid) ci++;
      const isCut = ci < cuts.length && cuts[ci][0] <= tMid && tMid < cuts[ci][1];
      const f0 = clamp(Math.floor((tMid - (perBar * a.frameDur) / 2) / a.frameDur), 0, frames - 1);
      const f1 = clamp(Math.ceil(f0 + perBar), f0, frames - 1);
      let pk = 0;
      for (let f = f0; f <= f1; f++) if (a.peaks[f] > pk) pk = a.peaks[f];
      const shaped = Math.pow(Math.min(1, pk * 1.45), 0.6);
      const h = Math.max(1.5, shaped * halfH * 0.96);
      ctx.fillStyle = isCut ? 'rgba(239,68,68,0.62)' : 'rgba(245,245,245,0.92)';
      ctx.fillRect(x, mid - h, barW, h * 2);
    }

    // Overview strip: kept vs removed across the full timeline
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, topY, cw, stripH);
    for (const [s, e] of kept) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(xOf(s), topY, Math.max(1, xOf(e) - xOf(s)), stripH);
    }
    for (const [s, e] of cuts) {
      ctx.fillStyle = 'rgba(239,68,68,0.85)';
      ctx.fillRect(xOf(s), topY, Math.max(1, xOf(e) - xOf(s)), stripH);
    }

    // Time ruler
    const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200];
    let spacing = steps[steps.length - 1];
    for (const st of steps) {
      if ((st / dur) * cw >= 62) { spacing = st; break; }
    }
    const tenths = spacing < 1;
    const tickY = y1 + 7;
    ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    for (let t = 0; t <= dur + 1e-6; t += spacing) {
      const x = xOf(t);
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(clamp(x, 0, cw - 1), tickY, 1, 4);
      const label = fmtTick(t, tenths);
      const lw = ctx.measureText(label).width;
      let lx = x + 4;
      if (lx + lw > cw - 2) lx = x - lw - 4;
      if (lx < 2) lx = 2;
      ctx.fillStyle = 'rgba(255,255,255,0.44)';
      ctx.fillText(label, lx, tickY + 6);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, ch - 1, cw, 1);
  }

  // ---------- Waveform hover, scrubbing & keyboard ----------
  function isTimeCut(t) {
    const cuts = state.cuts;
    for (let i = 0; i < cuts.length; i++) {
      if (t < cuts[i][0]) return false;
      if (t < cuts[i][1]) return true;
    }
    return false;
  }

  function timeFromEvent(e) {
    const rect = waveWrap.getBoundingClientRect();
    const ratio = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    return ratio * (state.analysis ? state.analysis.duration : 0);
  }

  function updateHover(e) {
    const a = state.analysis;
    if (!a) return;
    const rect = waveWrap.getBoundingClientRect();
    const x = clamp(e.clientX - rect.left, 0, rect.width);
    const t = clamp(x / Math.max(1, rect.width), 0, 1) * a.duration;
    waveHover.hidden = false;
    waveHover.style.left = `${Math.round(x)}px`;
    waveTip.hidden = false;
    const f = clamp(Math.floor(t / a.frameDur), 0, a.levels.length - 1);
    const db = Math.round(a.levels[f]);
    const level = db <= -90 ? 'silent' : `${db} dB`;
    waveTip.textContent = `${HeliumShell.fmtTime(t)} · ${level} · ${isTimeCut(t) ? 'removed' : 'kept'}`;
    const half = waveTip.offsetWidth / 2 + 6;
    waveTip.style.left = `${clamp(x, half, rect.width - half)}px`;
  }

  function hideHover() {
    waveHover.hidden = true;
    waveTip.hidden = true;
  }

  waveWrap.addEventListener('pointerdown', e => {
    if (!state.analysis || state.busy || e.button > 0) return;
    state.dragging = true;
    try { waveWrap.setPointerCapture(e.pointerId); } catch {}
    updateHover(e);
    seekTo(timeFromEvent(e), false);
    e.preventDefault();
  });
  waveWrap.addEventListener('pointermove', e => {
    if (!state.analysis) return;
    updateHover(e);
    if (state.dragging) seekTo(timeFromEvent(e), false);
  });
  waveWrap.addEventListener('pointerup', e => {
    if (!state.dragging) return;
    state.dragging = false;
    try { waveWrap.releasePointerCapture(e.pointerId); } catch {}
    if (state.mode === 'jumpcut') seekTo(timeFromEvent(e), true);
    if (e.pointerType !== 'mouse') hideHover();
  });
  waveWrap.addEventListener('pointercancel', () => { state.dragging = false; });
  waveWrap.addEventListener('pointerleave', () => { if (!state.dragging) hideHover(); });

  waveWrap.addEventListener('keydown', e => {
    if (!state.analysis || state.busy) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const delta = (e.shiftKey ? 5 : 1) * (e.key === 'ArrowLeft' ? -1 : 1);
      seekTo(clamp((mediaEl.currentTime || 0) + delta, 0, state.duration - 0.02), false);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'Home') {
      e.preventDefault();
      seekTo(0, false);
    } else if (e.key === 'End') {
      e.preventDefault();
      seekTo(state.duration - 0.02, false);
    }
  });

  // ---------- Playback, seeking & real-time jump-cut preview ----------
  const STEP_PREVIEW = 0.001;

  function snapForward(t) {
    const kept = state.kept;
    if (!kept.length) return t;
    for (let i = 0; i < kept.length; i++) {
      const [s, e] = kept[i];
      if (t < s) return s;
      if (t < e) return clamp(t, s, Math.max(s, e - 0.01));
    }
    return kept[kept.length - 1][0];
  }

  function seekTo(t, snap) {
    const a = state.analysis;
    if (!a) return;
    t = clamp(Number(t) || 0, 0, Math.max(0, state.duration - 0.02));
    if (snap && state.mode === 'jumpcut') t = snapForward(t);
    t = clamp(t, 0, state.duration);
    try { mediaEl.currentTime = t; } catch {}
    state.seekLockUntil = performance.now() + 130;
    updateTransport(t);
  }

  function updateTransport(forceT) {
    const playing = !mediaEl.paused && !mediaEl.ended;
    const icon = playing ? 'pause' : 'play_arrow';
    if (playIcon.textContent !== icon) {
      playIcon.textContent = icon;
      playBtn.setAttribute('aria-label', playing ? 'Pause preview' : 'Play preview');
    }
    const a = state.analysis;
    if (!a) return;
    const rawT = typeof forceT === 'number' ? forceT : (mediaEl.currentTime || 0);
    const t = clamp(rawT, 0, a.duration);
    curTime.textContent = HeliumShell.fmtTime(t);
    const pct = a.duration > 0 ? clamp((t / a.duration) * 100, 0, 100) : 0;
    wavePlayhead.hidden = false;
    wavePlayhead.style.left = `${pct}%`;
    const nowPct = String(Math.round(pct));
    if (waveWrap.getAttribute('aria-valuenow') !== nowPct) {
      waveWrap.setAttribute('aria-valuenow', nowPct);
      waveWrap.setAttribute('aria-valuetext', HeliumShell.fmtTime(t));
    }
  }

  function togglePlay() {
    const a = state.analysis;
    if (!a || state.busy || playBtn.disabled) return;
    if (mediaEl.paused || mediaEl.ended) {
      if (state.mode === 'jumpcut' && state.kept.length) {
        const first = state.kept[0][0];
        const lastEnd = state.kept[state.kept.length - 1][1];
        let t = mediaEl.currentTime || 0;
        if (t >= lastEnd - 0.05) t = first;
        t = snapForward(t);
        try { mediaEl.currentTime = t; } catch {}
        state.seekLockUntil = performance.now() + 150;
      } else if ((mediaEl.currentTime || 0) >= a.duration - 0.05) {
        try { mediaEl.currentTime = 0; } catch {}
        state.seekLockUntil = performance.now() + 150;
      }
      const p = mediaEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => HeliumShell.toast('Playback could not start in this browser.', true));
      }
    } else {
      mediaEl.pause();
    }
  }

  function setMode(mode) {
    if (mode !== 'original' && mode !== 'jumpcut') return;
    state.mode = mode;
    modeButtons.forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    modeHint.textContent = mode === 'jumpcut'
      ? 'Preview skips removed silence in real time - white parts of the waveform are kept.'
      : 'Original playback includes every removed silence (shown red on the waveform).';
    if (mode === 'jumpcut' && state.analysis && mediaEl.paused) {
      const t = mediaEl.currentTime || 0;
      const snapped = snapForward(t);
      if (Math.abs(snapped - t) > 0.02) seekTo(snapped, false);
    }
  }
  modeButtons.forEach(b => b.addEventListener('click', () => {
    if (!state.busy && state.analysis) setMode(b.dataset.mode);
  }));

  playBtn.addEventListener('click', togglePlay);
  mediaEl.addEventListener('play', () => updateTransport());
  mediaEl.addEventListener('pause', () => updateTransport());
  mediaEl.addEventListener('ended', () => updateTransport());
  mediaEl.addEventListener('seeked', () => { if (!state.dragging) updateTransport(); });

  function tick() {
    if (state.file && !state.busy) {
      const a = state.analysis;
      if (a) {
        if (!mediaEl.paused && !state.dragging && state.mode === 'jumpcut' && state.kept.length) {
          const now = performance.now();
          if (now >= state.seekLockUntil) {
            const t = mediaEl.currentTime || 0;
            const kept = state.kept;
            let inside = -1;
            for (let i = 0; i < kept.length; i++) {
              if (t >= kept[i][0] - 0.02 && t < kept[i][1]) { inside = i; break; }
              if (t < kept[i][0] - 0.02) break;
            }
            if (inside >= 0) {
              const seg = kept[inside];
              if (t >= seg[1] - 0.004) {
                if (inside + 1 < kept.length) {
                  try { mediaEl.currentTime = kept[inside + 1][0] + STEP_PREVIEW; } catch {}
                  state.seekLockUntil = now + 130;
                  flashSkip();
                } else {
                  mediaEl.pause();
                  try { mediaEl.currentTime = seg[1]; } catch {}
                  state.seekLockUntil = now + 130;
                }
              }
            } else {
              let target = -1;
              for (let i = 0; i < kept.length; i++) {
                if (kept[i][0] > t + 0.005) { target = kept[i][0]; break; }
              }
              if (target >= 0) {
                try { mediaEl.currentTime = target + STEP_PREVIEW; } catch {}
                state.seekLockUntil = now + 130;
                flashSkip();
              } else {
                mediaEl.pause();
                try { mediaEl.currentTime = Math.min(kept[kept.length - 1][1], a.duration); } catch {}
                state.seekLockUntil = now + 130;
              }
            }
          }
        }
        updateTransport();
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---------- Session loading ----------
  function resetSession() {
    clearTimeout(progHideTimer);
    clearTimeout(skipFlashTimer);
    skipFlash.classList.remove('show');
    state.analyzeSeq++;
    try { mediaEl.pause(); } catch {}
    mediaEl.removeAttribute('src');
    try { mediaEl.load(); } catch {}
    if (state.url) {
      URL.revokeObjectURL(state.url);
      state.url = '';
    }
    state.file = null;
    state.kind = '';
    state.ext = '';
    state.base = '';
    state.fmt = '';
    state.duration = 0;
    state.analysis = null;
    state.analyzing = false;
    state.analysisError = '';
    state.kept = [];
    state.cuts = [];
    state.trimmed = 0;
    state.saved = 0;
    state.savedPct = 0;
    state.segmentReason = '';
    state.dragging = false;
    state.busy = false;
    state.seekLockUntil = 0;
    errBox.hidden = true;
    progBox.hidden = true;
    fmtSeg.innerHTML = '';
    fmtHint.textContent = '-';
    waveStatus.textContent = 'Waiting for a file…';
    setWaveEmpty('info', 'Waiting for audio…');
    waveWrap.classList.add('is-disabled');
    waveHover.hidden = true;
    waveTip.hidden = true;
    wavePlayhead.hidden = true;
    playIcon.textContent = 'play_arrow';
    playBtn.setAttribute('aria-label', 'Play preview');
    notice.hidden = true;
    statOrig.textContent = '0:00.0';
    statTrim.textContent = '0:00.0';
    statSaved.textContent = 'saved 0% / 0.0s';
    statSavedWrap.classList.add('zero');
    segCount.textContent = '-';
    origDurRead.textContent = '-';
    trimDurRead.textContent = '-';
    curTime.textContent = '0:00.0';
    durTime.textContent = '0:00.0';
    clearResult();
    updateExportState();
    scheduleDraw();
  }

  function loadFile(file) {
    if (!file) return;
    if (state.busy) {
      HeliumShell.toast('An export is running - wait for it to finish.', true);
      return;
    }
    const kind = detectKind(file);
    if (!kind) {
      HeliumShell.toast('Unsupported file - choose a video or audio file.', true);
      return;
    }
    resetSession();
    state.file = file;
    state.kind = kind;
    state.ext = HeliumFFmpeg.extOf(file.name || '', kind === 'video' ? 'mp4' : 'mp3');
    state.base = (file.name || 'media').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_') || 'media';
    state.fmt = kind === 'video' ? (state.ext === 'webm' ? 'webm' : 'mp4') : 'mp3';
    state.url = URL.createObjectURL(file);

    metaKind.textContent = kind === 'video' ? 'Video' : 'Audio';
    metaKindIcon.textContent = kind === 'video' ? 'movie' : 'graphic_eq';
    metaSize.textContent = HeliumShell.fmtBytes(file.size);
    metaDur.textContent = 'Analyzing…';
    audioArtName.textContent = file.name;
    audioArt.hidden = kind !== 'audio';
    mediaEl.hidden = kind !== 'video';
    stage.classList.toggle('is-audio', kind === 'audio');
    mediaEl.src = state.url;
    try { mediaEl.load(); } catch {}

    renderFormatSeg();
    syncFormatUI();
    syncSliderLabels();
    dropCard.hidden = true;
    workspace.hidden = false;
    analyzeFile(file);
    HeliumShell.toast(`Loaded ${file.name}`);
  }

  // ---------- FFmpeg export (trim/atrim + concat filter_complex) ----------
  function codecArgs(fmt) {
    if (fmt === 'mp4') {
      return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-f', 'mp4'];
    }
    if (fmt === 'webm') {
      // VP8 (libvpx) + Vorbis: in this single-threaded ffmpeg.wasm core the VP9
      // encoder always traps ("memory access out of bounds") and libopus traps on
      // 44.1 kHz stereo input, while VP8 + libvorbis encode every input reliably.
      return ['-c:v', 'libvpx', '-deadline', 'good', '-cpu-used', '5', '-crf', '28', '-b:v', '0',
        '-pix_fmt', 'yuv420p', '-c:a', 'libvorbis', '-b:a', '128k', '-f', 'webm'];
    }
    if (fmt === 'mp3') return ['-vn', '-c:a', 'libmp3lame', '-b:a', '192k', '-f', 'mp3'];
    return ['-vn', '-c:a', 'pcm_s16le', '-f', 'wav'];
  }

  function buildFilterGraph(kept, isVideo) {
    const parts = [];
    const concatIn = [];
    kept.forEach(([s, e], i) => {
      const S = (Math.round(s * 1000) / 1000).toFixed(3);
      const E = (Math.round(e * 1000) / 1000).toFixed(3);
      if (isVideo) parts.push(`[0:v:0]trim=start=${S}:end=${E},setpts=PTS-STARTPTS[v${i}]`);
      parts.push(`[0:a:0]atrim=start=${S}:end=${E},asetpts=PTS-STARTPTS[a${i}]`);
      concatIn.push(isVideo ? `[v${i}][a${i}]` : `[a${i}]`);
    });
    if (kept.length === 1) {
      return { filter: parts.join(';'), v: isVideo ? '[v0]' : '', a: '[a0]' };
    }
    if (isVideo) {
      parts.push(`${concatIn.join('')}concat=n=${kept.length}:v=1:a=1[vout][aout]`);
      return { filter: parts.join(';'), v: '[vout]', a: '[aout]' };
    }
    parts.push(`${concatIn.join('')}concat=n=${kept.length}:v=0:a=1[aout]`);
    return { filter: parts.join(';'), v: '', a: '[aout]' };
  }

  function setBusy(busy) {
    state.busy = busy;
    if (busy) errBox.hidden = true;
    updateExportState();
  }

  async function runExport() {
    if (state.busy || !state.analysis || !state.kept.length || state.kept.length > MAX_SEGMENTS) return;
    const kind = state.kind;
    const fmt = state.fmt;
    const file = state.file;
    const ext = state.ext;
    const kept = state.kept.map(([s, e]) => [s, e]);
    const trimmed = state.trimmed;
    const savedPct = state.savedPct;
    const logs = [];
    let ff = null;
    let inName = '';
    let outName = '';
    let ok = false;

    clearResult();
    setBusy(true);
    showProgress(0, 'Preparing export…');

    try {
      ff = await HeliumFFmpeg.getFFmpeg({
        onStatus: msg => { if (state.busy) setProgress(0, msg || 'Loading FFmpeg.wasm engine…'); },
        onProgress: p => { if (state.busy) setProgress(4 + clamp(Number(p) || 0, 0, 1) * 95, `Cutting & stitching ${fmt.toUpperCase()} locally…`); },
        onLog: msg => {
          if (typeof msg !== 'string') return;
          logs.push(msg);
          if (logs.length > 140) logs.shift();
        }
      });

      inName = `sc_in.${ext || (kind === 'video' ? 'mp4' : 'mp3')}`;
      outName = `sc_out.${fmt}`;
      setProgress(2, 'Reading file locally…');
      await HeliumFFmpeg.writeFile(ff, inName, file);
      setProgress(4, `Cutting & stitching ${fmt.toUpperCase()} locally…`);

      const graph = buildFilterGraph(kept, kind === 'video');
      const args = ['-y', '-i', inName, '-filter_complex', graph.filter];
      if (graph.v) args.push('-map', graph.v);
      args.push('-map', graph.a);
      args.push(...codecArgs(fmt), outName);

      const code = await ff.exec(args);
      if (typeof code === 'number' && code !== 0) {
        throw new Error(extractFFmpegError(logs) || `FFmpeg exited with code ${code}.`);
      }

      const data = await ff.readFile(outName);
      let u8;
      if (data instanceof Uint8Array) u8 = data;
      else if (data instanceof ArrayBuffer) u8 = new Uint8Array(data);
      else if (ArrayBuffer.isView(data)) u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      else throw new Error('FFmpeg returned no readable output.');
      const buf = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
      const blob = new Blob([buf], { type: MIME[fmt] });
      if (!blob.size) throw new Error('The trimmed file came back empty. Try another format.');

      state.trimmed = trimmed;
      state.savedPct = savedPct;
      const filename = `${state.base}_silencecut.${fmt}`;
      setProgress(100, `${fmt.toUpperCase()} export complete`);
      showResult(blob, filename);
      ok = true;
      HeliumShell.toast(`${fmt.toUpperCase()} ready - ${HeliumShell.fmtBytes(blob.size)}, saved ${savedPct.toFixed(0)}%`);
      try { resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
    } catch (err) {
      clearResult();
      const msg = errText(err, 'Export failed.');
      showError(msg);
      HeliumShell.toast(`Export failed: ${shortText(msg, 110)}`, true);
      console.error(err);
    } finally {
      if (ff) {
        if (inName) await HeliumFFmpeg.safeDelete(ff, inName);
        if (outName) await HeliumFFmpeg.safeDelete(ff, outName);
      }
      setBusy(false);
      if (ok) {
        setProgress(100, `${fmt.toUpperCase()} export complete`);
        hideProgressSoon(1400);
      } else {
        clearTimeout(progHideTimer);
        progBox.hidden = true;
      }
    }
  }

  // ---------- Wiring ----------
  exportBtn.addEventListener('click', runExport);
  if (exportEdlBtn) exportEdlBtn.addEventListener('click', exportEdl);
  if (exportSrtBtn) exportSrtBtn.addEventListener('click', exportSrt);
  if (exportTxtBtn) exportTxtBtn.addEventListener('click', exportTxt);
  changeBtn.addEventListener('click', () => { if (!state.busy) fileInput.click(); });
  pickBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  HeliumDemo.bindDemoButton(document.getElementById('scDemoBtn'), () => loadFile(HeliumDemo.makeAudioFile({ name: 'helium-demo-pauses.wav', withNoiseFloor: false })), 'Loading demo…');

  downloadBtn.addEventListener('click', () => {
    if (downloadBtn.disabled || !state.resultBlob || !state.resultName) return;
    HeliumShell.saveBlob(state.resultBlob, state.resultName);
    HeliumShell.toast(`Saved ${state.resultName}`);
  });

  HeliumShell.wireDropzone(dropZone, fileInput, files => {
    if (files.length) loadFile(files[0]);
  });

  // Initial state
  syncSliderLabels();
  scheduleDraw();

  if (window.HeliumAI) {
    window.HeliumAI.init('silence-cut', {
      slug: '/silence-cut',
      apply(cfg) {
        if (!cfg || typeof cfg !== 'object') return;
        if (cfg.preset && SMART_PRESETS[cfg.preset]) {
          const p = SMART_PRESETS[cfg.preset];
          state.settings.threshold = p.threshold;
          state.settings.minSilence = p.minSilence;
          state.settings.padding = p.padding;
        }
        const th = cfg.threshold ?? cfg.thresholdDb;
        if (th != null && isFinite(Number(th))) {
          state.settings.threshold = clamp(Number(th), -50, -15);
        }
        const ms = cfg.minSilence != null ? Number(cfg.minSilence) : (cfg.minSilenceMs != null ? Number(cfg.minSilenceMs) / 1000 : null);
        if (ms != null && isFinite(ms)) {
          state.settings.minSilence = clamp(ms > 10 ? ms / 1000 : ms, 0.2, 2);
        }
        const pd = cfg.padding != null ? Number(cfg.padding) : (cfg.paddingMs != null ? Number(cfg.paddingMs) / 1000 : null);
        if (pd != null && isFinite(pd)) {
          state.settings.padding = clamp(pd > 5 ? pd / 1000 : pd, 0.05, 0.4);
        }
        if (cfg.mode === 'jumpcut' || cfg.mode === 'original') {
          setMode(cfg.mode);
        }
        const f = cfg.format || cfg.fmt;
        if (f && state.kind && FORMATS[state.kind] && FORMATS[state.kind].includes(f)) {
          setFormat(f);
        }
        syncSliderLabels();
        if (state.analysis) recompute();
        scheduleDraw();
      },
      capture() {
        return {
          thresholdDb: state.settings.threshold,
          minSilence: Number(state.settings.minSilence.toFixed(2)),
          padding: Number(state.settings.padding.toFixed(2)),
          mode: state.mode,
          format: state.fmt || 'mp4'
        };
      },
      describe(s) {
        return `Silence Cutter (threshold ${s.thresholdDb} dB, min silence ${s.minSilence}s, padding ${s.padding}s, mode ${s.mode})`;
      }
    });
  }
})();
