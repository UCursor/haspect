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
    activeId: 'trim-merge',
    title: 'Trim & Merge',
    subtitle: 'Cut & join video or audio clips - 100% local'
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
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmtSec = HeliumShell.fmtTime;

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
  const MIN_KEEP = 0.1;

  let clipSeq = 0;

  const state = {
    kind: '', clips: [], activeId: null, mode: 'single', fmt: '',
    previewClipId: null, pendingSeek: null, pendingPlay: false, scrubbing: false, loop: false,
    adding: false, busy: false,
    resultUrl: '', resultBlob: null, resultName: ''
  };

  // DOM references
  const dropCard = $('dropCard');
  const dropZone = $('dropZone');
  const pickBtn = $('pickBtn');
  const fileInput = $('fileInput');
  const workspace = $('workspace');
  const activeIcon = $('activeIcon');
  const activeName = $('activeName');
  const activeMeta = $('activeMeta');
  const addBtn = $('addBtn');
  const stage = $('stage');
  const stageBadgeText = $('stageBadgeText');
  const previewEl = $('previewEl');
  const audioArt = $('audioArt');
  const audioArtName = $('audioArtName');
  const playBtn = $('playBtn');
  const playIcon = $('playIcon');
  const curTime = $('curTime');
  const clipDur = $('clipDur');
  const loopToggle = $('loopToggle');
  const scrubRange = $('scrubRange');
  const scrubLabel = $('scrubLabel');
  const queueSummary = $('queueSummary');
  const queueList = $('queueList');
  const resultCard = $('resultCard');
  const resVideo = $('resVideo');
  const resAudioWrap = $('resAudioWrap');
  const resAudio = $('resAudio');
  const resFile = $('resFile');
  const resStats = $('resStats');
  const downloadBtn = $('downloadBtn');
  const downloadLabel = $('downloadLabel');
  const modeField = $('modeField');
  const modeSeg = $('modeSeg');
  const modeButtons = Array.from(modeSeg.querySelectorAll('button'));
  const modeCount = $('modeCount');
  const fmtHint = $('fmtHint');
  const fmtSeg = $('fmtSeg');
  const sumJob = $('sumJob');
  const sumClips = $('sumClips');
  const sumDur = $('sumDur');
  const sumNote = $('sumNote');
  const sumNoteText = $('sumNoteText');
  const exportBtn = $('exportBtn');
  const exportLabel = $('exportLabel');
  const progBox = $('progBox');
  const progLabel = $('progLabel');
  const progPct = $('progPct');
  const progFill = $('progFill');
  const errBox = $('errBox');

  const cardRefs = new Map(); // clip.id -> { el, inRange, outRange, inVal, outVal, trimVal }
  let progHideTimer = 0;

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

  // ---------- Small model helpers ----------
  function detectKind(file) {
    const ext = HeliumFFmpeg.extOf(file.name || '', '');
    const mime = String(file.type || '').toLowerCase();
    if (AUDIO_EXTS.has(ext) || mime.startsWith('audio/')) return 'audio';
    if (VIDEO_EXTS.has(ext) || mime.startsWith('video/')) return 'video';
    return '';
  }
  function activeClip() {
    return state.clips.find(c => c.id === state.activeId) || state.clips[0] || null;
  }
  function clipLen(clip) {
    return Math.max(0, clip.outSec - clip.inSec);
  }
  function jobClips() {
    if (!state.clips.length) return [];
    if (state.mode === 'join' && state.clips.length > 1) return state.clips.slice();
    const a = activeClip();
    return a ? [a] : [];
  }
  function targetVideoDims(clips) {
    const first = clips[0] || {};
    let w = Number(first.width) || 1280;
    let h = Number(first.height) || 720;
    if (w < 2) w = 1280;
    if (h < 2) h = 720;
    const portrait = h > w;
    const box = portrait ? [1080, 1920] : [1920, 1080];
    const factor = Math.min(1, box[0] / w, box[1] / h);
    w = Math.max(2, Math.round((w * factor) / 2) * 2);
    h = Math.max(2, Math.round((h * factor) / 2) * 2);
    return { w, h };
  }

  // ---------- Metadata probing ----------
  function probeFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const el = document.createElement('video');
      el.preload = 'metadata';
      el.muted = true;
      el.playsInline = true;
      let done = false;
      let timeoutTimer = 0;
      const cleanup = () => {
        clearTimeout(timeoutTimer);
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
      timeoutTimer = setTimeout(() => finish(false, new Error('Timed out reading media metadata.')), 15000);
      el.addEventListener('loadedmetadata', () => {
        if (okMeta()) return;
        // Some WebM/MKV files report Infinity until seeked toward the end.
        const onDur = () => { okMeta(); };
        el.addEventListener('durationchange', onDur);
        el.addEventListener('timeupdate', onDur);
        try { el.currentTime = 1e101; } catch { finish(false, new Error('Could not determine the clip duration.')); }
        setTimeout(() => finish(false, new Error('Could not determine the clip duration.')), 4000);
      });
      el.addEventListener('error', () => finish(false, new Error('This browser could not read the media metadata.')));
      el.src = url;
      try { el.load(); } catch {}
    });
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

  function showResult(blob, filename, statsText) {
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
    resStats.textContent = statsText;
    downloadLabel.textContent = `Download ${state.fmt.toUpperCase()}`;
    resultCard.hidden = false;
    updateExportState();
  }

  // ---------- Format & mode controls ----------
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

  function setMode(mode) {
    if (state.busy) return;
    if (mode !== 'single' && mode !== 'join') return;
    if (mode === 'join' && state.clips.length < 2) return;
    if (state.mode === mode) return;
    state.mode = mode;
    errBox.hidden = true;
    updateExportSummary();
    clearResult();
    updateExportState();
  }
  modeButtons.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // ---------- Export summary & availability ----------
  function updateExportSummary() {
    const clips = state.clips;
    const multi = clips.length > 1;
    if (!multi) state.mode = 'single';
    modeField.hidden = !multi;
    if (!clips.length) {
      queueSummary.textContent = '0 clips';
      sumJob.textContent = '-';
      sumClips.textContent = '-';
      sumDur.textContent = '-';
      sumNote.hidden = true;
      modeCount.textContent = '-';
      return;
    }
    const join = state.mode === 'join' && multi;
    const active = activeClip();
    const list = join ? clips : (active ? [active] : []);
    const total = list.reduce((a, c) => a + clipLen(c), 0);
    const allTotal = clips.reduce((a, c) => a + clipLen(c), 0);
    queueSummary.textContent = `${clips.length} clip${clips.length === 1 ? '' : 's'} · ${fmtSec(allTotal)} trimmed`;
    sumJob.textContent = join ? `Join ${list.length} clips` : 'Trim active clip';
    sumClips.textContent = String(list.length);
    sumDur.textContent = fmtSec(total);
    modeCount.textContent = multi ? `${join ? clips.length : 1} of ${clips.length}` : '-';
    let note = '';
    if (join && state.kind === 'video') {
      const target = targetVideoDims(list);
      const r0 = list[0].width && list[0].height ? list[0].width / list[0].height : 0;
      const diffAspect = list.some(c => c.width && c.height && r0 && Math.abs((c.width / c.height) - r0) / r0 > 0.01);
      note = diffAspect
        ? `Clips are fitted into ${target.w}×${target.h} at 30 fps with black bars where aspect ratios differ.`
        : `Clips are normalized to ${target.w}×${target.h} at 30 fps before joining.`;
    } else if (join && state.kind === 'audio') {
      note = 'Clips are resampled to 48 kHz stereo and joined end-to-end.';
    }
    sumNote.hidden = !note;
    sumNoteText.textContent = note;
  }

  function updateExportState() {
    const busy = state.busy;
    const clips = state.clips;
    const ready = clips.length > 0 && !state.adding && !busy;
    const join = state.mode === 'join' && clips.length > 1;
    exportBtn.disabled = !ready || !state.fmt;
    exportLabel.textContent = busy
      ? 'Exporting…'
      : !state.fmt
        ? 'Export'
        : join
          ? `Join ${clips.length} clips → ${state.fmt.toUpperCase()}`
          : `Trim clip → ${state.fmt.toUpperCase()}`;
    downloadBtn.disabled = busy || !state.resultBlob;
    addBtn.disabled = busy || state.adding;
    playBtn.disabled = busy || !activeClip();
    loopToggle.disabled = busy || !activeClip();
    scrubRange.disabled = busy || !activeClip();
    fmtSeg.querySelectorAll('button').forEach(b => { b.disabled = busy || !state.kind; });
    modeButtons.forEach(b => {
      b.classList.toggle('active', b.dataset.mode === state.mode);
      b.disabled = busy || clips.length < 2;
    });
    queueList.classList.toggle('is-busy', busy);
    cardRefs.forEach(ref => {
      ref.inRange.disabled = busy;
      ref.outRange.disabled = busy;
      ref.el.querySelectorAll('button[data-act]').forEach(btn => { btn.disabled = busy || btn.dataset.locked === '1'; });
    });
  }

  // ---------- Queue card rendering & trimming ----------
  function buildTrackGradient(clip) {
    const dur = Math.max(0.001, clip.duration);
    const inPct = clamp((clip.inSec / dur) * 100, 0, 100);
    const outPct = clamp((clip.outSec / dur) * 100, 0, 100);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const base = isLight ? 'rgba(15,23,42,0.2)' : 'rgba(255,255,255,0.16)';
    const fill = isLight ? '#4050d0' : '#ffffff';
    return `linear-gradient(to right, ${base} 0%, ${base} ${inPct}%, ${fill} ${inPct}%, ${fill} ${outPct}%, ${base} ${outPct}%, ${base} 100%)`;
  }

  function syncClipCard(clip) {
    const ref = cardRefs.get(clip.id);
    if (!ref) return;
    const grad = buildTrackGradient(clip);
    ref.inRange.style.setProperty('--track', grad);
    ref.outRange.style.setProperty('--track', grad);
    ref.inVal.textContent = fmtSec(clip.inSec);
    ref.outVal.textContent = fmtSec(clip.outSec);
    ref.trimVal.textContent = fmtSec(clipLen(clip));
  }

  function renderQueue() {
    queueList.innerHTML = '';
    cardRefs.clear();
    state.clips.forEach((clip, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === state.clips.length - 1;
      const card = document.createElement('div');
      card.className = 'tm-clip' + (clip.id === state.activeId ? ' active' : '');
      card.dataset.id = String(clip.id);
      const dims = clip.kind === 'video' && clip.width && clip.height ? `${clip.width}×${clip.height} · ` : '';
      const safeName = esc(clip.name);
      card.innerHTML = `
        <div class="tm-clip-top">
          <div class="tm-clip-idx" aria-hidden="true"><span class="ms">${clip.kind === 'video' ? 'movie' : 'graphic_eq'}</span></div>
          <div class="tm-clip-info">
            <strong class="tm-clip-name" title="${safeName}">${safeName}</strong>
            <span class="tm-clip-meta">${fmtSec(clip.duration)} · ${dims}${HeliumShell.fmtBytes(clip.size)}</span>
          </div>
          <div class="tm-clip-actions">
            <button type="button" class="btn btn-ghost btn-icon btn-xs" data-act="up" data-locked="${isFirst ? '1' : '0'}" title="Move up" aria-label="Move ${safeName} up" ${isFirst ? 'disabled' : ''}><span class="ms sm">arrow_upward</span></button>
            <button type="button" class="btn btn-ghost btn-icon btn-xs" data-act="down" data-locked="${isLast ? '1' : '0'}" title="Move down" aria-label="Move ${safeName} down" ${isLast ? 'disabled' : ''}><span class="ms sm">arrow_downward</span></button>
            <button type="button" class="btn btn-ghost btn-icon btn-xs" data-act="remove" data-locked="0" title="Remove clip" aria-label="Remove ${safeName}"><span class="ms sm">delete</span></button>
          </div>
        </div>
        <div class="tm-clip-trim">
          <div class="tm-slider-row">
            <span class="tm-slider-label">In</span>
            <input type="range" class="tm-range" data-role="in" min="0" max="1000" step="1" value="0" aria-label="In point for ${safeName}" />
            <span class="tm-slider-val" data-role="inVal">0:00.0</span>
          </div>
          <div class="tm-slider-row">
            <span class="tm-slider-label">Out</span>
            <input type="range" class="tm-range" data-role="out" min="0" max="1000" step="1" value="1000" aria-label="Out point for ${safeName}" />
            <span class="tm-slider-val" data-role="outVal">0:00.0</span>
          </div>
          <div class="tm-clip-foot">
            <span class="tm-trim-readout">Trimmed length <strong data-role="trimVal">0:00.0</strong></span>
            <span class="tm-active-tag"><span class="ms">visibility</span>Previewing</span>
          </div>
        </div>`;
      const inRange = card.querySelector('[data-role="in"]');
      const outRange = card.querySelector('[data-role="out"]');
      const ref = {
        el: card, inRange, outRange,
        inVal: card.querySelector('[data-role="inVal"]'),
        outVal: card.querySelector('[data-role="outVal"]'),
        trimVal: card.querySelector('[data-role="trimVal"]')
      };
      cardRefs.set(clip.id, ref);

      const dur = Math.max(0.001, clip.duration);
      inRange.value = String(Math.round((clip.inSec / dur) * 1000));
      outRange.value = String(Math.round((clip.outSec / dur) * 1000));
      inRange.disabled = state.busy;
      outRange.disabled = state.busy;

      inRange.addEventListener('input', () => onTrimInput(clip, 'in', Number(inRange.value)));
      outRange.addEventListener('input', () => onTrimInput(clip, 'out', Number(outRange.value)));
      inRange.addEventListener('pointerdown', () => ensureActive(clip));
      outRange.addEventListener('pointerdown', () => ensureActive(clip));
      inRange.addEventListener('keydown', () => ensureActive(clip));
      outRange.addEventListener('keydown', () => ensureActive(clip));

      card.querySelectorAll('button[data-act]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          onClipAction(clip.id, btn.dataset.act);
        });
      });
      card.addEventListener('click', e => {
        if (e.target.closest('button, input') || state.busy) return;
        selectClip(clip.id);
      });

      queueList.appendChild(card);
      syncClipCard(clip);
    });
    updateExportState();
  }

  function ensureActive(clip) {
    if (state.busy) return;
    if (state.activeId === clip.id && state.previewClipId === clip.id) return;
    selectClip(clip.id);
  }

  function onTrimInput(clip, which, raw) {
    if (state.busy) return;
    if (state.activeId !== clip.id) selectClip(clip.id);
    const dur = Math.max(0.01, clip.duration);
    const ref = cardRefs.get(clip.id);
    const minKeep = Math.min(MIN_KEEP, dur);
    let t = (clamp(raw, 0, 1000) / 1000) * dur;
    if (which === 'in') {
      const maxIn = Math.max(0, clip.outSec - minKeep);
      if (t > maxIn) {
        t = maxIn;
        if (ref) ref.inRange.value = String(Math.round((t / dur) * 1000));
      }
      clip.inSec = clamp(t, 0, maxIn);
    } else {
      const minOut = Math.min(dur, clip.inSec + minKeep);
      if (t < minOut) {
        t = minOut;
        if (ref) ref.outRange.value = String(Math.round((t / dur) * 1000));
      }
      clip.outSec = clamp(t, minOut, dur);
    }
    syncClipCard(clip);
    errBox.hidden = true;
    // Show the boundary frame live while dragging and pause playback.
    if (clip.id === state.activeId) {
      if (!previewEl.paused) previewEl.pause();
      const target = which === 'in' ? clip.inSec : Math.max(clip.inSec, clip.outSec - 0.02);
      seekPreview(target);
      updateScrubberTrack(clip);
    }
    updateExportSummary();
    clearResult();
    updateExportState();
  }

  function onClipAction(id, act) {
    if (state.busy) return;
    if (act === 'up') moveClip(id, -1);
    else if (act === 'down') moveClip(id, 1);
    else if (act === 'remove') removeClip(id);
  }

  function moveClip(id, dir) {
    const idx = state.clips.findIndex(c => c.id === id);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= state.clips.length) return;
    const [c] = state.clips.splice(idx, 1);
    state.clips.splice(j, 0, c);
    errBox.hidden = true;
    clearResult();
    renderQueue();
    updateExportSummary();
    updateExportState();
    const ref = cardRefs.get(id);
    if (ref) {
      const same = ref.el.querySelector(`button[data-act="${dir < 0 ? 'up' : 'down'}"]`);
      const alt = ref.el.querySelector(`button[data-act="${dir < 0 ? 'down' : 'up'}"]`);
      if (same && !same.disabled) same.focus();
      else if (alt && !alt.disabled) alt.focus();
    }
  }

  function removeClip(id) {
    const idx = state.clips.findIndex(c => c.id === id);
    if (idx < 0) return;
    const [clip] = state.clips.splice(idx, 1);
    const wasActive = state.activeId === id;
    const wasPreview = state.previewClipId === id;
    if (wasPreview) {
      try { previewEl.pause(); } catch {}
      previewEl.removeAttribute('src');
      try { previewEl.load(); } catch {}
      state.previewClipId = null;
      state.pendingSeek = null;
      state.pendingPlay = false;
    }
    URL.revokeObjectURL(clip.url);
    errBox.hidden = true;
    clearResult();
    if (!state.clips.length) {
      resetQueueUi();
      return;
    }
    if (state.clips.length === 1) state.mode = 'single';
    if (wasActive) state.activeId = state.clips[Math.min(idx, state.clips.length - 1)].id;
    renderQueue();
    if (wasPreview) {
      selectClip(state.activeId);
    } else {
      updateActiveUi();
      updateExportSummary();
      updateExportState();
      updateTransport();
    }
    HeliumShell.toast(`Removed ${shortText(clip.name, 36)}`);
  }

  function resetQueueUi() {
    try { previewEl.pause(); } catch {}
    previewEl.removeAttribute('src');
    try { previewEl.load(); } catch {}
    state.clips = [];
    state.activeId = null;
    state.previewClipId = null;
    state.pendingSeek = null;
    state.pendingPlay = false;
    state.kind = '';
    state.fmt = '';
    state.mode = 'single';
    state.scrubbing = false;
    cardRefs.clear();
    queueList.innerHTML = '';
    fmtSeg.innerHTML = '';
    fmtHint.textContent = '-';
    setWaveIdle();
    clearResult();
    updateActiveUi();
    updateExportSummary();
    updateExportState();
    workspace.hidden = true;
    dropCard.hidden = false;
  }

  // ---------- Preview transport, scrubber & constrained playback ----------
  function setWaveIdle() {
    playIcon.textContent = 'play_arrow';
    playBtn.setAttribute('aria-label', 'Play trimmed preview');
    curTime.textContent = '0:00.0';
    clipDur.textContent = '0:00.0';
    scrubRange.value = '0';
    scrubRange.style.removeProperty('--track');
    stage.classList.remove('is-audio');
    audioArt.hidden = true;
    previewEl.hidden = false;
  }

  function updateScrubberTrack(clip) {
    if (!clip) {
      scrubRange.style.removeProperty('--track');
      return;
    }
    scrubRange.style.setProperty('--track', buildTrackGradient(clip));
  }

  function updateActiveUi() {
    const clip = activeClip();
    if (!clip) {
      activeIcon.textContent = 'movie';
      activeName.textContent = '-';
      activeName.removeAttribute('title');
      activeMeta.textContent = '-';
      stageBadgeText.textContent = 'Preview';
      updateScrubberTrack(null);
      return;
    }
    activeIcon.textContent = clip.kind === 'video' ? 'movie' : 'graphic_eq';
    activeName.textContent = clip.name;
    activeName.title = clip.name;
    const dims = clip.kind === 'video' && clip.width && clip.height ? `${clip.width}×${clip.height} · ` : '';
    activeMeta.textContent = `${fmtSec(clip.duration)} · ${dims}${HeliumShell.fmtBytes(clip.size)}`;
    stageBadgeText.textContent = clip.kind === 'video' ? 'Video preview' : 'Audio preview';
    updateScrubberTrack(clip);
  }

  function updateTransport(forceT) {
    const clip = activeClip();
    const playing = !previewEl.paused && !previewEl.ended;
    const icon = playing ? 'pause' : 'play_arrow';
    if (playIcon.textContent !== icon) {
      playIcon.textContent = icon;
      playBtn.setAttribute('aria-label', playing ? 'Pause preview' : 'Play trimmed preview');
    }
    if (!clip) return;
    const t = clamp(typeof forceT === 'number' ? forceT : (previewEl.currentTime || 0), 0, clip.duration);
    curTime.textContent = fmtSec(t);
    const durTxt = fmtSec(clip.duration);
    if (clipDur.textContent !== durTxt) clipDur.textContent = durTxt;
    if (!state.scrubbing) {
      const val = String(Math.round((t / Math.max(0.001, clip.duration)) * 1000));
      if (scrubRange.value !== val) scrubRange.value = val;
    }
    const vt = `${fmtSec(t)} of ${durTxt}`;
    if (scrubRange.getAttribute('aria-valuetext') !== vt) scrubRange.setAttribute('aria-valuetext', vt);
  }

  function seekPreview(t) {
    const clip = activeClip();
    if (!clip) return;
    t = clamp(Number(t) || 0, 0, Math.max(0, clip.duration - 0.01));
    if (previewEl.readyState < 1 || state.pendingSeek != null) {
      state.pendingSeek = t;
    } else {
      try { previewEl.currentTime = t; } catch { state.pendingSeek = t; }
    }
    updateTransport(t);
  }

  function bindPreview(clip, startAt) {
    state.previewClipId = clip.id;
    state.pendingPlay = false;
    state.scrubbing = false;
    try { previewEl.pause(); } catch {}
    previewEl.hidden = clip.kind !== 'video';
    audioArt.hidden = clip.kind !== 'audio';
    audioArtName.textContent = clip.name;
    stage.classList.toggle('is-audio', clip.kind === 'audio');
    const start = clamp(Number(startAt) || 0, 0, Math.max(0, clip.duration - 0.01));
    state.pendingSeek = start;
    previewEl.src = clip.url;
    try { previewEl.load(); } catch {}
    updateTransport(start);
  }

  function selectClip(id, seekTo) {
    if (state.busy) return;
    const clip = state.clips.find(c => c.id === id);
    if (!clip) return;
    const samePreview = state.previewClipId === id && state.activeId === id;
    state.activeId = id;
    cardRefs.forEach((ref, cid) => ref.el.classList.toggle('active', cid === id));
    if (!samePreview) {
      bindPreview(clip, typeof seekTo === 'number' ? seekTo : clip.inSec);
    } else if (typeof seekTo === 'number') {
      seekPreview(seekTo);
    }
    updateActiveUi();
    updateTransport();
    updateExportSummary();
    updateExportState();
  }

  function togglePlay() {
    const clip = activeClip();
    if (!clip || state.busy || playBtn.disabled) return;
    if (previewEl.paused || previewEl.ended) {
      if (previewEl.readyState < 1) {
        state.pendingPlay = true;
        state.pendingSeek = clip.inSec;
        updateTransport(clip.inSec);
        return;
      }
      let t = previewEl.currentTime || 0;
      if (t < clip.inSec - 0.02 || t >= clip.outSec - 0.03) {
        seekPreview(clip.inSec);
        t = clip.inSec;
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
  loopToggle.addEventListener('change', () => { state.loop = loopToggle.checked; });

  previewEl.addEventListener('loadedmetadata', () => {
    const clip = activeClip();
    if (!clip || state.previewClipId !== clip.id) return;
    let target = state.pendingSeek != null ? state.pendingSeek : clip.inSec;
    state.pendingSeek = null;
    target = clamp(target, 0, Math.max(0, clip.duration - 0.01));
    try { previewEl.currentTime = target; } catch {}
    const wantPlay = state.pendingPlay;
    state.pendingPlay = false;
    if (wantPlay) {
      if (target < clip.inSec - 0.02 || target >= clip.outSec - 0.03) {
        target = clip.inSec;
        try { previewEl.currentTime = clip.inSec; } catch {}
      }
      const p = previewEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => HeliumShell.toast('Playback could not start in this browser.', true));
    }
    updateTransport(target);
  });
  previewEl.addEventListener('play', () => updateTransport());
  previewEl.addEventListener('pause', () => updateTransport());
  previewEl.addEventListener('ended', () => {
    const clip = activeClip();
    if (clip && state.loop && state.previewClipId === clip.id) {
      state.pendingPlay = false;
      try { previewEl.currentTime = clip.inSec; } catch {}
      const p = previewEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      updateTransport();
    }
  });

  scrubRange.addEventListener('pointerdown', () => { state.scrubbing = true; });
  scrubRange.addEventListener('input', () => {
    const clip = activeClip();
    if (!clip || state.busy) return;
    state.scrubbing = true;
    seekPreview((clamp(Number(scrubRange.value) || 0, 0, 1000) / 1000) * clip.duration);
  });
  scrubRange.addEventListener('change', () => { state.scrubbing = false; updateTransport(); });
  window.addEventListener('pointerup', () => {
    if (state.scrubbing) { state.scrubbing = false; updateTransport(); }
  });

  function tick() {
    if (state.clips.length) {
      const clip = activeClip();
      if (clip && state.previewClipId === clip.id) {
        const playing = !previewEl.paused && !previewEl.ended;
        if (playing) {
          const t = previewEl.currentTime || 0;
          if (t >= clip.outSec - 0.012) {
            if (state.loop) {
              try { previewEl.currentTime = clip.inSec; } catch {}
            } else {
              previewEl.pause();
              try { previewEl.currentTime = Math.min(clip.outSec, Math.max(0, clip.duration - 0.001)); } catch {}
              updateTransport(clip.outSec);
            }
          }
        }
        updateTransport();
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---------- Adding, probing & queue management ----------
  async function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (state.busy) {
      HeliumShell.toast('An export is running - wait for it to finish.', true);
      return;
    }
    if (state.adding) return;
    state.adding = true;
    errBox.hidden = true;
    updateExportState();

    let added = 0, skippedType = 0, failed = 0;
    try {
      for (const file of files) {
        const kind = detectKind(file);
        if (!kind) { failed++; continue; }
        if (state.kind && state.kind !== kind) { skippedType++; continue; }
        try {
          const meta = await probeFile(file);
          const ext = HeliumFFmpeg.extOf(file.name || '', kind === 'video' ? 'mp4' : 'mp3');
          const base = (file.name || 'clip').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_') || 'clip';
          const clip = {
            id: ++clipSeq,
            file,
            name: file.name || `clip.${ext}`,
            base, ext, kind,
            size: file.size,
            url: meta.url,
            duration: meta.duration,
            width: meta.width,
            height: meta.height,
            inSec: 0,
            outSec: meta.duration
          };
          state.clips.push(clip);
          added++;
          if (!state.kind) {
            state.kind = kind;
            state.fmt = kind === 'video' ? (ext === 'webm' ? 'webm' : 'mp4') : 'mp3';
          }
        } catch (err) {
          failed++;
          console.warn('Could not probe clip', file && file.name, err);
        }
      }
    } finally {
      state.adding = false;
    }

    if (added) {
      if (state.clips.length === 1) {
        state.mode = 'single';
      } else {
        state.mode = 'join';
      }
      // Adding several files at once (or after the active clip disappeared) needs a valid selection.
      if (state.activeId == null || !state.clips.some(c => c.id === state.activeId)) {
        state.activeId = state.clips[0].id;
      }
      if (!FORMATS[state.kind] || !FORMATS[state.kind].includes(state.fmt)) {
        state.fmt = (FORMATS[state.kind] || ['mp4'])[0];
      }
      dropCard.hidden = true;
      workspace.hidden = false;
      renderFormatSeg();
      syncFormatUI();
      renderQueue();
      if (state.previewClipId !== state.activeId) selectClip(state.activeId);
      else {
        updateActiveUi();
        updateExportSummary();
        updateExportState();
        updateTransport();
      }
      HeliumShell.toast(added === 1 ? `Added ${shortText(state.clips[state.clips.length - 1].name, 40)}` : `Added ${added} clips to the queue`);
    }
    if (skippedType) {
      HeliumShell.toast(state.kind === 'video'
        ? 'Audio-only files can’t be mixed into a video queue - skipped.'
        : 'Video files can’t be mixed into an audio queue - skipped.', true);
    } else if (failed && !added) {
      HeliumShell.toast('No clips could be added - unsupported or unreadable files.', true);
    } else if (failed && added) {
      HeliumShell.toast(`${failed} file${failed === 1 ? '' : 's'} skipped (unreadable or unsupported).`, true);
    }
    updateExportState();
  }

  // ---------- FFmpeg command builders ----------
  const S3 = t => (Math.round(clamp(Number(t) || 0, 0, 1e7) * 1000) / 1000).toFixed(3);

  function videoEncodeArgs(fmt) {
    if (fmt === 'webm') {
      // VP8 (libvpx) + Vorbis: in this single-threaded ffmpeg.wasm core the VP9
      // encoder always traps ("memory access out of bounds") and libopus traps on
      // 44.1 kHz stereo input, while VP8 + libvorbis encode every input reliably.
      return ['-c:v', 'libvpx', '-deadline', 'good', '-cpu-used', '4', '-crf', '24', '-b:v', '0',
        '-pix_fmt', 'yuv420p', '-c:a', 'libvorbis', '-b:a', '128k', '-f', 'webm'];
    }
    return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-f', 'mp4'];
  }
  function audioEncodeArgs(fmt) {
    if (fmt === 'wav') return ['-vn', '-c:a', 'pcm_s16le', '-f', 'wav'];
    return ['-vn', '-c:a', 'libmp3lame', '-b:a', '192k', '-f', 'mp3'];
  }

  function buildSingleArgs(c, kind, fmt, inName, outName) {
    const args = ['-y', '-ss', S3(c.inSec), '-i', inName, '-t', S3(c.outSec - c.inSec)];
    if (kind === 'video') {
      args.push('-map', '0:v:0', '-map', '0:a:0?');
      args.push(...videoEncodeArgs(fmt));
    } else {
      args.push(...audioEncodeArgs(fmt));
    }
    args.push(outName);
    return args;
  }

  function buildJoinAudioGraph(plan) {
    const parts = [];
    const ins = [];
    plan.forEach((c, i) => {
      parts.push(`[${c.inputIdx}:a:0]atrim=start=${S3(c.inSec)}:end=${S3(c.outSec)},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[a${i}]`);
      ins.push(`[a${i}]`);
    });
    parts.push(`${ins.join('')}concat=n=${plan.length}:v=0:a=1[aout]`);
    return parts.join(';');
  }

  function buildJoinVideoGraph(plan, W, H, hasAudio) {
    const parts = [];
    const ins = [];
    plan.forEach((c, i) => {
      const S = S3(c.inSec);
      const E = S3(c.outSec);
      parts.push(`[${c.inputIdx}:v:0]trim=start=${S}:end=${E},setpts=PTS-STARTPTS,scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=30,format=yuv420p[v${i}]`);
      if (hasAudio[i]) {
        parts.push(`[${c.inputIdx}:a:0]atrim=start=${S}:end=${E},asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[a${i}]`);
      } else {
        parts.push(`anullsrc=channel_layout=stereo:sample_rate=48000,atrim=end=${S3(c.outSec - c.inSec)},asetpts=PTS-STARTPTS[a${i}]`);
      }
      ins.push(`[v${i}][a${i}]`);
    });
    parts.push(`${ins.join('')}concat=n=${plan.length}:v=1:a=1[vout][aout]`);
    return parts.join(';');
  }

  function setBusy(busy) {
    state.busy = busy;
    if (busy) errBox.hidden = true;
    updateExportState();
  }

  // ---------- Export pipeline ----------
  async function runExport() {
    if (state.busy || state.adding) return;
    const clips = jobClips();
    if (!clips.length || !state.fmt) return;

    const kind = state.kind;
    const fmt = state.fmt;
    const join = clips.length > 1;
    const plan = clips.map((c, i) => ({ inSec: c.inSec, outSec: c.outSec, inputIdx: i, inputName: '' }));
    const totalOut = clips.reduce((a, c) => a + clipLen(c), 0);
    const logs = [];
    const written = [];
    let ff = null;
    let outName = '';
    let ok = false;

    clearResult();
    setBusy(true);
    showProgress(0, 'Preparing export…');

    try {
      ff = await HeliumFFmpeg.getFFmpeg({
        onStatus: msg => { if (state.busy) setProgress(0, msg || 'Loading FFmpeg.wasm engine…'); },
        onProgress: p => { if (state.busy) setProgress(16 + clamp(Number(p) || 0, 0, 1) * 82, `Exporting ${fmt.toUpperCase()} locally…`); },
        onLog: msg => {
          if (typeof msg !== 'string') return;
          logs.push(msg);
          if (logs.length > 160) logs.shift();
        }
      });

      // Write every clip into FFmpeg's in-memory filesystem.
      const totalBytes = clips.reduce((a, c) => a + c.file.size, 0) || 1;
      let loadedBytes = 0;
      for (let i = 0; i < clips.length; i++) {
        const c = clips[i];
        const name = `tm_in_${i}.${c.ext || (kind === 'video' ? 'mp4' : 'mp3')}`;
        setProgress(2 + (loadedBytes / totalBytes) * 11, `Loading clip ${i + 1} of ${clips.length}…`);
        await HeliumFFmpeg.writeFile(ff, name, c.file);
        written.push(name);
        plan[i].inputName = name;
        loadedBytes += c.file.size;
      }
      setProgress(13, `Preparing ${fmt.toUpperCase()} export…`);
      outName = `tm_out.${fmt}`;

      let args;
      if (!join) {
        args = buildSingleArgs(plan[0], kind, fmt, plan[0].inputName, outName);
      } else if (kind === 'audio') {
        args = ['-y'];
        for (const c of plan) args.push('-i', c.inputName);
        args.push('-filter_complex', buildJoinAudioGraph(plan));
        args.push('-map', '[aout]');
        args.push(...audioEncodeArgs(fmt), outName);
      } else {
        // Video join: probe each input's streams so clips without audio get a silent bed.
        const hasAudio = new Array(plan.length).fill(true);
        for (let i = 0; i < plan.length; i++) {
          logs.length = 0;
          try {
            await ff.exec(['-hide_banner', '-i', plan[i].inputName]);
          } catch { /* a nonzero exit just means "no output file", logs still captured */ }
          const probeLogs = logs.slice();
          if (probeLogs.length) {
            hasAudio[i] = probeLogs.some(l => /Stream #\d+:\d+.*: Audio:/.test(l));
          }
          setProgress(14 + ((i + 1) / plan.length) * 2, `Inspecting clip ${i + 1} of ${plan.length}…`);
        }
        logs.length = 0;
        const target = targetVideoDims(clips);
        args = ['-y'];
        for (const c of plan) args.push('-i', c.inputName);
        args.push('-filter_complex', buildJoinVideoGraph(plan, target.w, target.h, hasAudio));
        args.push('-map', '[vout]', '-map', '[aout]');
        args.push(...videoEncodeArgs(fmt), outName);
      }

      setProgress(16, `Exporting ${fmt.toUpperCase()} locally…`);
      logs.length = 0;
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
      if (!blob.size) throw new Error('The exported file came back empty. Try another format.');

      const filename = join
        ? `${clips[0].base}_joined_${clips.length}.${fmt}`
        : `${clips[0].base}_trimmed.${fmt}`;
      const statsText = `${HeliumShell.fmtBytes(blob.size)} · ${fmtSec(totalOut)} · ${fmt.toUpperCase()} · ${join ? `${clips.length} clips joined` : '1 clip trimmed'}`;
      setProgress(100, `${fmt.toUpperCase()} export complete`);
      showResult(blob, filename, statsText);
      ok = true;
      HeliumShell.toast(`${fmt.toUpperCase()} ready - ${HeliumShell.fmtBytes(blob.size)}`);
      try { resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
    } catch (err) {
      clearResult();
      const msg = errText(err, 'Export failed.');
      showError(msg);
      HeliumShell.toast(`Export failed: ${shortText(msg, 110)}`, true);
      console.error(err);
    } finally {
      if (ff) {
        for (const name of written) await HeliumFFmpeg.safeDelete(ff, name);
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
  addBtn.addEventListener('click', () => { if (!state.busy) fileInput.click(); });
  pickBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  new MutationObserver(() => { state.clips.forEach(c => { try { updateClipUI(c); } catch {} }); try { syncScrubberUI(); } catch {} }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  HeliumDemo.bindDemoButton(document.getElementById('tmDemoBtn'), async () => { const a = await HeliumDemo.makeVideoFile({ name: 'helium-clip-a.webm', variant: 0, durationMs: 2200 }); const b = await HeliumDemo.makeVideoFile({ name: 'helium-clip-b.webm', variant: 1, durationMs: 2200 }); await addFiles([a, b]); }, 'Recording demo…');

  downloadBtn.addEventListener('click', () => {
    if (downloadBtn.disabled || !state.resultBlob || !state.resultName) return;
    HeliumShell.saveBlob(state.resultBlob, state.resultName);
    HeliumShell.toast(`Saved ${state.resultName}`);
  });

  HeliumShell.wireDropzone(dropZone, fileInput, files => { addFiles(files); });

  // Initial state
  syncFormatUI();
  updateActiveUi();
  updateExportSummary();
  updateExportState();

  if (window.HeliumAI) {
    window.HeliumAI.init('trim-merge', {
      slug: '/trim-merge',
      apply(cfg) {
        if (!cfg || typeof cfg !== 'object') return;
        if (cfg.mode === 'single' || cfg.mode === 'join') {
          state.mode = cfg.mode;
        }
        if (typeof cfg.loop === 'boolean') {
          state.loop = cfg.loop;
          loopToggle.checked = cfg.loop;
        }
        const f = cfg.format || cfg.fmt;
        if (f && state.kind && FORMATS[state.kind] && FORMATS[state.kind].includes(f)) {
          state.fmt = f;
        }
        const clip = activeClip();
        if (clip) {
          if (cfg.inSec != null && isFinite(Number(cfg.inSec))) {
            clip.inSec = clamp(Number(cfg.inSec), 0, Math.max(0, clip.outSec - MIN_KEEP));
          }
          if (cfg.outSec != null && isFinite(Number(cfg.outSec))) {
            clip.outSec = clamp(Number(cfg.outSec), Math.min(clip.duration, clip.inSec + MIN_KEEP), clip.duration);
          }
          syncClipCard(clip);
        }
        syncFormatUI();
        updateActiveUi();
        updateExportSummary();
        updateExportState();
      },
      capture() {
        const clip = activeClip();
        return {
          mode: state.mode,
          format: state.fmt || 'mp4',
          loop: state.loop,
          clipsCount: state.clips.length,
          inSec: clip ? Number(clip.inSec.toFixed(2)) : 0,
          outSec: clip ? Number(clip.outSec.toFixed(2)) : 0
        };
      },
      describe(s) {
        return `Trim & Merge (mode ${s.mode}, format ${s.format}, loop ${s.loop ? 'on' : 'off'}, ${s.clipsCount} clips)`;
      }
    });
  }
})();
