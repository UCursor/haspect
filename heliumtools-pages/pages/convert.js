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
    activeId: 'convert',
    title: 'Convert & Shrink',
    subtitle: 'Compress video, audio & images to the formats you need'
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

  const MIME = {
    mp4: 'video/mp4', webm: 'video/webm',
    mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4',
    webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg'
  };
  const FORMAT_META = {
    mp4:  { label: 'MP4',  hint: 'H.264 · AAC' },
    webm: { label: 'WebM', hint: 'VP8 · Vorbis' },
    mp3:  { label: 'MP3',  hint: 'LAME · 16-bit' },
    wav:  { label: 'WAV',  hint: 'PCM 16-bit' },
    ogg:  { label: 'OGG',  hint: 'Vorbis' },
    m4a:  { label: 'M4A',  hint: 'AAC audio' },
    webp: { label: 'WebP', hint: 'Canvas encode' },
    png:  { label: 'PNG',  hint: 'Canvas · lossless' },
    jpg:  { label: 'JPG',  hint: 'Canvas · JPEG' }
  };
  const FORMATS = {
    video: ['mp4', 'webm'],
    audio: ['mp3', 'wav', 'ogg', 'm4a'],
    image: ['webp', 'png', 'jpg']
  };
  const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'm4v', 'avi']);
  const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'oga', 'm4a', 'flac', 'aac', 'opus']);
  const IMAGE_EXTS = new Set(['webp', 'png', 'jpg', 'jpeg', 'bmp', 'avif']);

  const defaultSettings = () => ({
    imageQuality: 82,
    crf: 28,
    audioKbps: 192,
    maxWidth: 1280,
    resolution: 'original',
    targetOn: false,
    targetMb: 10,
    mute: false,
    platformPreset: ''
  });

  const state = {
    file: null, kind: '', ext: '', base: '', fmt: '',
    origUrl: '', resultUrl: '', resultBlob: null, resultName: '', resultKind: '',
    image: null, imageSeq: 0, imageBusy: false, imgDebounce: 0,
    busy: false,
    media: { duration: 0, width: 0, height: 0 },
    settings: defaultSettings()
  };

  // DOM references
  const dropCard = $('dropCard');
  const dropZone = $('dropZone');
  const pickBtn = $('pickBtn');
  const fileInput = $('fileInput');
  const workspace = $('workspace');
  const kindIcon = $('kindIcon');
  const kindLabel = $('kindLabel');
  const metaRes = $('metaRes');
  const metaDur = $('metaDur');
  const metaSize = $('metaSize');
  const stageBadgeText = $('stageBadgeText');
  const stage = $('stage');
  const changeBtn = $('changeBtn');
  const previewImg = $('previewImg');
  const origVideo = $('origVideo');
  const origAudio = $('origAudio');
  const audioArt = $('audioArt');
  const audioArtName = $('audioArtName');
  const fileLine = $('fileLine');
  const targetLine = $('targetLine');
  const resultCard = $('resultCard');
  const resBadge = $('resBadge');
  const resPreviewWrap = $('resPreviewWrap');
  const resVideo = $('resVideo');
  const resAudioWrap = $('resAudioWrap');
  const resAudio = $('resAudio');
  const beforeSize = $('beforeSize');
  const afterSize = $('afterSize');
  const beforeSubLabel = $('beforeSubLabel');
  const afterSubLabel = $('afterSubLabel');
  const beforeBar = $('beforeBar');
  const afterBar = $('afterBar');
  const savingsPill = $('savingsPill');
  const resultSub = $('resultSub');
  const downloadBtn = $('downloadBtn');
  const downloadLabel = $('downloadLabel');
  const fmtHint = $('fmtHint');
  const fmtSeg = $('fmtSeg');
  const qualityField = $('qualityField');
  const qualityLabel = $('qualityLabel');
  const qualityVal = $('qualityVal');
  const qualityRange = $('qualityRange');
  const qualityHint = $('qualityHint');
  const resizeField = $('resizeField');
  const resizeVal = $('resizeVal');
  const resizeSelect = $('resizeSelect');
  const resizeHint = $('resizeHint');
  const resolutionField = $('resolutionField');
  const resVal = $('resVal');
  const resSeg = $('resSeg');
  const resSegBtns = Array.from(resSeg.querySelectorAll('button'));
  const resHint = $('resHint');
  const targetField = $('targetField');
  const targetToggle = $('targetToggle');
  const targetMb = $('targetMb');
  const bitrateHint = $('bitrateHint');
  const muteField = $('muteField');
  const muteToggle = $('muteToggle');
  const pngNote = $('pngNote');
  const wavNote = $('wavNote');
  const convertBtn = $('convertBtn');
  const convertLabel = $('convertLabel');
  const progBox = $('progBox');
  const progLabel = $('progLabel');
  const progPct = $('progPct');
  const progFill = $('progFill');
  const errBox = $('errBox');
  const presetStrip = $('presetStrip');
  const presetHint = $('presetHint');
  const presetBtns = presetStrip ? Array.from(presetStrip.querySelectorAll('[data-preset]')) : [];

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

  // ---------- Kind detection & image decoding ----------
  function detectKind(file) {
    const ext = HeliumFFmpeg.extOf(file.name || '', '');
    const mime = String(file.type || '').toLowerCase();
    if (IMAGE_EXTS.has(ext) || (mime.startsWith('image/') && ext !== 'gif' && ext !== 'svg')) return 'image';
    if (AUDIO_EXTS.has(ext) || mime.startsWith('audio/')) return 'audio';
    if (VIDEO_EXTS.has(ext) || mime.startsWith('video/')) return 'video';
    return '';
  }

  async function decodeImageFile(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
        return {
          source: bmp,
          width: bmp.width,
          height: bmp.height,
          close: () => { try { bmp.close(); } catch {} }
        };
      } catch { /* fall through to <img> decoding */ }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      if (!img.naturalWidth || !img.naturalHeight) throw new Error('Image has no dimensions.');
      return {
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        close: () => URL.revokeObjectURL(url)
      };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  // ---------- Result card management ----------
  function clearResult() {
    if (state.resultUrl) {
      URL.revokeObjectURL(state.resultUrl);
      state.resultUrl = '';
    }
    state.resultBlob = null;
    state.resultName = '';
    state.resultKind = '';
    resultCard.hidden = true;
    resPreviewWrap.hidden = true;
    resVideo.hidden = true;
    resAudioWrap.hidden = true;
    try { resVideo.pause(); } catch {}
    try { resAudio.pause(); } catch {}
    resVideo.removeAttribute('src');
    resAudio.removeAttribute('src');
    try { resVideo.load(); } catch {}
    try { resAudio.load(); } catch {}
    updateButtons();
  }

  function invalidateForEdit() {
    if (state.busy) return;
    errBox.hidden = true;
    if (state.kind === 'image') return;
    clearResult();
  }

  function showResultCard({ kind, url, filename, beforeBytes, afterBytes, beforeSub, afterSub }) {
    const maxBytes = Math.max(beforeBytes || 1, afterBytes || 1, 1);
    beforeSize.textContent = HeliumShell.fmtBytes(beforeBytes);
    afterSize.textContent = HeliumShell.fmtBytes(afterBytes);
    beforeSubLabel.textContent = beforeSub;
    afterSubLabel.textContent = afterSub;
    beforeBar.style.width = `${Math.max(2, Math.min(100, (beforeBytes / maxBytes) * 100))}%`;
    afterBar.style.width = `${Math.max(2, Math.min(100, (afterBytes / maxBytes) * 100))}%`;

    const diff = beforeBytes - afterBytes;
    const pct = beforeBytes > 0 ? (diff / beforeBytes) * 100 : 0;
    savingsPill.classList.remove('grew', 'same');
    if (Math.abs(diff) < 1) {
      savingsPill.textContent = 'Same size';
      savingsPill.classList.add('same');
      resultSub.textContent = `${filename}`;
    } else if (diff > 0) {
      savingsPill.textContent = `−${pct.toFixed(1)}% smaller`;
      resultSub.textContent = `${HeliumShell.fmtBytes(diff)} saved · ${filename}`;
    } else {
      savingsPill.textContent = `+${Math.abs(pct).toFixed(1)}% larger`;
      savingsPill.classList.add('grew');
      resultSub.textContent = `${HeliumShell.fmtBytes(-diff)} larger · ${filename}`;
    }

    resBadge.innerHTML = '<span class="ms sm">check_circle</span>Ready';
    resPreviewWrap.hidden = kind === 'image';
    resVideo.hidden = true;
    resAudioWrap.hidden = true;
    try { resVideo.pause(); } catch {}
    try { resAudio.pause(); } catch {}
    resVideo.removeAttribute('src');
    resAudio.removeAttribute('src');

    if (kind === 'video') {
      resVideo.hidden = false;
      resVideo.src = url;
      resVideo.load();
    } else if (kind === 'audio') {
      resAudioWrap.hidden = false;
      resAudio.hidden = false;
      resAudio.src = url;
      resAudio.load();
    }
    downloadLabel.textContent = `Download ${state.fmt.toUpperCase()}`;
    resultCard.hidden = false;
    updateButtons();
  }

  // ---------- Session reset ----------
  function resetSession() {
    clearTimeout(state.imgDebounce);
    clearTimeout(progHideTimer);
    state.imageSeq++;
    try { origVideo.pause(); origVideo.removeAttribute('src'); origVideo.load(); } catch {}
    try { origAudio.pause(); origAudio.removeAttribute('src'); origAudio.load(); } catch {}
    if (state.origUrl) {
      URL.revokeObjectURL(state.origUrl);
      state.origUrl = '';
    }
    clearResult();
    if (state.image) {
      try { state.image.close(); } catch {}
      state.image = null;
    }
    previewImg.removeAttribute('src');
    previewImg.hidden = true;
    origVideo.hidden = true;
    origAudio.hidden = true;
    audioArt.hidden = true;
    stage.classList.remove('is-image', 'is-audio');
    errBox.hidden = true;
    progBox.hidden = true;
    state.imageBusy = false;
    state.busy = false;
    state.file = null;
    state.kind = '';
    state.ext = '';
    state.base = '';
    state.fmt = '';
    state.media = { duration: 0, width: 0, height: 0 };
    state.settings = defaultSettings();
    fmtSeg.innerHTML = '';
    fmtHint.textContent = '-';
    updateButtons();
  }

  // ---------- Media plans ----------
  function crfWord(crf) {
    if (crf <= 20) return 'Near-lossless';
    if (crf <= 25) return 'High quality';
    if (crf <= 30) return 'Balanced';
    if (crf <= 34) return 'Smaller file';
    return 'Max compression';
  }

  function computeVideoDims() {
    const sw = state.media.width, sh = state.media.height;
    if (!sw || !sh) return null;
    const mode = state.settings.resolution;
    if (mode === 'original') {
      const w = Math.max(2, Math.floor(sw / 2) * 2);
      const h = Math.max(2, Math.floor(sh / 2) * 2);
      return { w, h, sw, sh, changed: w !== sw || h !== sh };
    }
    const res = Number(mode) || 1080;
    const portrait = sh > sw;
    const boxes = {
      1080: portrait ? [1080, 1920] : [1920, 1080],
      720: portrait ? [720, 1280] : [1280, 720],
      480: portrait ? [480, 854] : [854, 480]
    };
    const box = boxes[res] || boxes[1080];
    const factor = Math.min(1, box[0] / sw, box[1] / sh);
    const w = Math.max(2, Math.round((sw * factor) / 2) * 2);
    const h = Math.max(2, Math.round((sh * factor) / 2) * 2);
    return { w, h, sw, sh, changed: w !== sw || h !== sh };
  }

  function computeTargetPlan() {
    const dur = state.media.duration;
    if (!(dur > 0) || state.kind === 'image' || state.fmt === 'wav') return null;
    const rawMb = Number(targetMb.value);
    if (!Number.isFinite(rawMb) || rawMb <= 0) return null;
    const targetMB = clamp(rawMb, 0.5, 500);
    const totalKbps = (targetMB * 1024 * 1024 * 8) / dur / 1000;

    if (state.kind === 'video') {
      const hasAudio = !state.settings.mute;
      let audioKbps = hasAudio ? (totalKbps < 280 ? 64 : 128) : 0;
      const overhead = Math.max(12, totalKbps * 0.035);
      let videoKbps = Math.floor(totalKbps - audioKbps - overhead);
      let tight = false;
      if (videoKbps < 80) {
        tight = true;
        videoKbps = Math.max(24, Math.floor(totalKbps - audioKbps - overhead));
      }
      videoKbps = Math.min(videoKbps, 200000);
      return { targetMB, totalKbps, videoKbps, audioKbps, hasAudio, tight };
    }

    const overhead = Math.max(8, totalKbps * 0.02);
    let audioKbps = Math.floor(totalKbps - overhead);
    const tight = audioKbps < 64;
    audioKbps = Math.max(32, Math.min(320, audioKbps));
    return { targetMB, totalKbps, audioKbps, tight };
  }

  function targetModeActive() {
    return Boolean(state.settings.targetOn) &&
      (state.kind === 'video' || state.kind === 'audio') &&
      state.fmt !== 'wav' &&
      state.media.duration > 0 &&
      computeTargetPlan() !== null;
  }

  // ---------- One-click platform presets ----------
  const PLATFORM_PRESETS = {
    'discord':        { label: 'Discord 8 MB',        targetMb: 8,  videoFmt: 'mp4', audioFmt: 'mp3', imageFmt: 'webp' },
    'discord-nitro':  { label: 'Discord Nitro 25 MB', targetMb: 25, videoFmt: 'mp4', audioFmt: 'mp3', imageFmt: 'webp' },
    'whatsapp':       { label: 'WhatsApp 16 MB',      targetMb: 16, videoFmt: 'mp4', audioFmt: 'mp3', imageFmt: 'webp' },
    'x-twitter':      { label: 'X / Twitter 50 MB',   targetMb: 50, videoFmt: 'mp4', audioFmt: 'mp3', imageFmt: 'webp' },
    'web-hero-webp':  { label: 'Web Hero WebP',       targetMb: 0,  videoFmt: '',    audioFmt: '',    imageFmt: 'webp' }
  };
  function normalizePresetId(raw) {
    const v = String(raw == null ? '' : raw).toLowerCase().trim().replace(/\s+/g, '-');
    if (!v || v === 'custom' || v === 'none') return '';
    if (PLATFORM_PRESETS[v]) return v;
    if (v.includes('nitro')) return 'discord-nitro';
    if (v.includes('discord')) return 'discord';
    if (v.includes('whatsapp')) return 'whatsapp';
    if (v.includes('twitter') || v === 'x' || v.includes('x-twitter')) return 'x-twitter';
    if (v.includes('webp') || v.includes('web-hero') || v.includes('hero')) return 'web-hero-webp';
    return '';
  }
  function syncPresetUI() {
    const active = state.settings.platformPreset || '';
    presetBtns.forEach(b => b.classList.toggle('active', b.dataset.preset === active));
    if (presetHint) presetHint.textContent = active && PLATFORM_PRESETS[active] ? PLATFORM_PRESETS[active].label : 'One click';
  }
  function applyPlatformPreset(rawId, opts) {
    const id = normalizePresetId(rawId);
    if (!id || state.busy) return false;
    const preset = PLATFORM_PRESETS[id];
    const s = state.settings;
    s.platformPreset = id;
    if (id === 'web-hero-webp') {
      s.targetOn = false;
      s.imageQuality = 82;
      s.maxWidth = 1920;
      if (state.kind === 'image') state.fmt = 'webp';
      else if (state.kind && opts && opts.announce) HeliumShell.toast('Web Hero WebP works with image files - load an image to use it.', true);
    } else {
      s.targetMb = preset.targetMb;
      s.targetOn = state.kind === 'video' || state.kind === 'audio';
      s.imageQuality = 82;
      s.crf = 30;
      s.audioKbps = 192;
      s.maxWidth = 1280;
      if (state.kind === 'video') state.fmt = preset.videoFmt;
      else if (state.kind === 'audio') state.fmt = preset.audioFmt;
      else if (state.kind === 'image') state.fmt = preset.imageFmt;
    }
    if (state.kind && state.fmt) {
      syncFormatUI();
      if (state.kind === 'image') runImageConvert();
      else invalidateForEdit();
    } else {
      targetToggle.checked = Boolean(s.targetOn);
      targetMb.value = String(s.targetMb);
      muteToggle.checked = Boolean(s.mute);
      syncPresetUI();
      pendingAiState = { ...(pendingAiState || {}), platformPreset: id };
    }
    if (opts && opts.announce) HeliumShell.toast(`Preset applied: ${preset.label}`);
    return true;
  }
  function clearPlatformPreset() {
    if (state.settings.platformPreset) state.settings.platformPreset = '';
  }

  // ---------- UI sync ----------
  function renderFormatSeg() {
    fmtSeg.innerHTML = '';
    const list = FORMATS[state.kind] || [];
    for (const id of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.fmt = id;
      b.textContent = FORMAT_META[id].label;
      b.addEventListener('click', () => setFormat(id));
      fmtSeg.appendChild(b);
    }
  }

  function updateControlLabels() {
    const kind = state.kind, s = state.settings;
    if (kind === 'image') {
      qualityLabel.textContent = 'Quality';
      qualityVal.textContent = `${s.imageQuality}%`;
      qualityHint.textContent = 'Higher quality means larger files. PNG ignores this slider.';
      resizeVal.textContent = s.maxWidth ? `${s.maxWidth} px` : 'Original';
      resizeHint.textContent = 'Never upscales - smaller images keep their original size.';
    } else if (kind === 'video') {
      const active = targetModeActive();
      qualityLabel.textContent = 'CRF quality (lower = better)';
      qualityVal.textContent = active ? 'Auto (target)' : `${s.crf} · ${crfWord(s.crf)}`;
      qualityHint.textContent = active
        ? 'Target size is active - video bitrate is calculated from duration automatically.'
        : 'Lower CRF = higher quality and bigger file. 28 is a balanced default.';
    } else if (kind === 'audio') {
      const active = targetModeActive();
      qualityLabel.textContent = 'Audio bitrate';
      qualityVal.textContent = active ? 'Auto (target)' : `${s.audioKbps} kbps`;
      qualityHint.textContent = active
        ? 'Target size is active - audio bitrate is calculated from duration automatically.'
        : 'Higher bitrate = better audio quality and larger file.';
    }
  }

  function updateResHint() {
    if (state.kind !== 'video') return;
    const dims = computeVideoDims();
    const mode = state.settings.resolution;
    resVal.textContent = mode === 'original' ? 'Original' : `${mode}p`;
    if (!dims) {
      resHint.textContent = 'Source dimensions load with the preview. Output matches the source.';
      return;
    }
    if (mode === 'original') {
      resHint.textContent = dims.changed
        ? `Output ${dims.w}×${dims.h} - rounded to even for H.264 compatibility.`
        : `Native source resolution (${dims.w}×${dims.h}).`;
    } else {
      resHint.textContent = dims.changed
        ? `Output ${dims.w}×${dims.h} - aspect ratio kept, never upscales.`
        : `Already fits ${mode}p - stays ${dims.w}×${dims.h}.`;
    }
  }

  function updateBitrateHint() {
    bitrateHint.classList.remove('warn');
    if (state.kind === 'image') return;
    if (state.fmt === 'wav') {
      bitrateHint.textContent = 'WAV uses fixed uncompressed 16-bit PCM.';
      return;
    }
    if (!state.settings.targetOn) {
      bitrateHint.textContent = state.kind === 'video'
        ? `CRF ${state.settings.crf} constant quality - enable to hit a target MB size.`
        : `${state.settings.audioKbps} kbps constant bitrate - enable to hit a target MB size.`;
      return;
    }
    if (!(state.media.duration > 0)) {
      bitrateHint.textContent = 'Duration unavailable for this file - CRF / chosen bitrate will be used instead.';
      bitrateHint.classList.add('warn');
      return;
    }
    const plan = computeTargetPlan();
    if (!plan) {
      bitrateHint.textContent = 'Enter a valid target size in MB.';
      bitrateHint.classList.add('warn');
      return;
    }
    if (state.kind === 'video') {
      const audioTxt = plan.hasAudio ? ` + ${plan.audioKbps} kbps audio` : ' · muted';
      bitrateHint.textContent = `${plan.targetMB} MB ÷ ${HeliumShell.fmtTime(state.media.duration)} ≈ ${plan.totalKbps.toFixed(0)} kbps total → ${plan.videoKbps} kbps video${audioTxt}.${plan.tight ? ' Very small target - quality will be rough.' : ''}`;
    } else {
      bitrateHint.textContent = `${plan.targetMB} MB ÷ ${HeliumShell.fmtTime(state.media.duration)} ≈ ${plan.totalKbps.toFixed(0)} kbps → ${plan.audioKbps} kbps ${state.fmt.toUpperCase()}.${plan.tight ? ' Very low bitrate for this duration.' : ''}`;
    }
    if (plan.tight) bitrateHint.classList.add('warn');
  }

  function updateTargetLine() {
    const kind = state.kind, fmt = state.fmt, s = state.settings;
    if (!kind) { targetLine.textContent = '-'; return; }
    if (kind === 'image') {
      const m = state.media;
      let outDims = `${m.width}×${m.height}`;
      if (s.maxWidth && m.width > s.maxWidth) {
        const sc = s.maxWidth / m.width;
        outDims = `${s.maxWidth}×${Math.max(1, Math.round(m.height * sc))}`;
      }
      targetLine.textContent = `Output ${fmt.toUpperCase()} · ${outDims} px`;
    } else if (kind === 'video') {
      const dims = computeVideoDims();
      targetLine.textContent = `Output ${fmt.toUpperCase()}${dims ? ` · ${dims.w}×${dims.h}` : ''}${targetModeActive() ? ' · target size' : ` · CRF ${s.crf}`}`;
    } else {
      const bits = fmt === 'wav' ? '16-bit PCM' : targetModeActive() ? 'target size' : `${s.audioKbps} kbps`;
      targetLine.textContent = `Output ${fmt.toUpperCase()} · ${bits}`;
    }
  }

  function updateMetaPills() {
    const kind = state.kind;
    metaSize.textContent = state.file ? HeliumShell.fmtBytes(state.file.size) : '-';
    if (kind === 'video') {
      metaRes.hidden = false;
      metaDur.hidden = false;
      metaRes.textContent = state.media.width ? `${state.media.width}×${state.media.height}` : 'Size unknown';
      metaDur.textContent = state.media.duration > 0 ? HeliumShell.fmtTime(state.media.duration) : 'Duration unknown';
    } else if (kind === 'audio') {
      metaRes.hidden = true;
      metaDur.hidden = false;
      metaDur.textContent = state.media.duration > 0 ? HeliumShell.fmtTime(state.media.duration) : 'Duration unknown';
    } else if (kind === 'image') {
      metaRes.hidden = false;
      metaDur.hidden = true;
      metaRes.textContent = state.media.width ? `${state.media.width}×${state.media.height} px` : '-';
    }
    fileLine.textContent = state.file ? `${state.file.name} · ${HeliumShell.fmtBytes(state.file.size)}` : '-';
    audioArtName.textContent = state.file ? state.file.name : 'audio';
  }

  function updateButtons() {
    const kind = state.kind, fmt = state.fmt, busy = state.busy;
    const isImage = kind === 'image', isVideo = kind === 'video', isAudio = kind === 'audio';
    presetBtns.forEach(b => { b.disabled = busy; });
    fmtSeg.querySelectorAll('button').forEach(b => { b.disabled = busy; });
    resSegBtns.forEach(b => { b.disabled = busy; });
    resizeSelect.disabled = busy;
    targetToggle.disabled = busy || !(isVideo || isAudio) || fmt === 'wav' || !(state.media.duration > 0);
    targetMb.disabled = busy || !targetToggle.checked || !(isVideo || isAudio) || fmt === 'wav' || !(state.media.duration > 0);
    muteToggle.disabled = busy;
    changeBtn.disabled = busy;
    convertBtn.hidden = isImage || !kind;
    convertBtn.disabled = busy;
    const targetActive = (isVideo || (isAudio && fmt !== 'wav')) && targetModeActive();
    const isLosslessPng = isImage && fmt === 'png';
    qualityRange.disabled = busy || targetActive || isLosslessPng;
    if (qualityField) qualityField.style.opacity = isLosslessPng ? '0.45' : '';
    const presetFieldEl = $('presetField');
    if (presetFieldEl) {
      presetFieldEl.querySelectorAll('.cv-preset-btn').forEach(btn => {
        const isImgPreset = btn.dataset.preset === 'web-hero-webp';
        btn.hidden = isImage ? !isImgPreset : (isAudio && isImgPreset);
      });
    }
    convertLabel.textContent = busy ? 'Converting…' : `Convert to ${fmt ? fmt.toUpperCase() : ''}`;
    downloadBtn.disabled = busy || state.imageBusy || !state.resultBlob || state.resultKind !== kind;
  }

  function syncFormatUI() {
    const kind = state.kind, fmt = state.fmt;
    if (!kind || !fmt) return;
    const isImage = kind === 'image', isVideo = kind === 'video', isAudio = kind === 'audio';
    fmtSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.fmt === fmt));
    fmtHint.textContent = FORMAT_META[fmt].hint;

    qualityField.hidden = isAudio && fmt === 'wav';
    resizeField.hidden = !isImage;
    resolutionField.hidden = !isVideo;
    targetField.hidden = !(isVideo || (isAudio && fmt !== 'wav'));
    muteField.hidden = !isVideo;
    pngNote.hidden = !(isImage && fmt === 'png');
    wavNote.hidden = !(isAudio && fmt === 'wav');

    if (isImage) {
      qualityRange.min = '10'; qualityRange.max = '100'; qualityRange.step = '1';
      qualityRange.value = String(state.settings.imageQuality);
    } else if (isVideo) {
      qualityRange.min = '18'; qualityRange.max = '38'; qualityRange.step = '1';
      qualityRange.value = String(state.settings.crf);
    } else {
      qualityRange.min = '64'; qualityRange.max = '320'; qualityRange.step = '32';
      qualityRange.value = String(state.settings.audioKbps);
    }
    const mwStr = String(state.settings.maxWidth || 0);
    if (!Array.from(resizeSelect.options).some(o => o.value === mwStr)) {
      const opt = document.createElement('option');
      opt.value = mwStr;
      opt.textContent = mwStr === '0' ? 'Original (no resize)' : `${mwStr} px`;
      resizeSelect.appendChild(opt);
    }
    resizeSelect.value = mwStr;
    syncPresetUI();
    resSegBtns.forEach(b => b.classList.toggle('active', b.dataset.res === state.settings.resolution));
    targetToggle.checked = Boolean(state.settings.targetOn);
    targetMb.value = String(state.settings.targetMb);
    muteToggle.checked = Boolean(state.settings.mute);
    stage.classList.toggle('is-image', isImage);
    stage.classList.toggle('is-audio', isAudio);

    updateControlLabels();
    updateResHint();
    updateBitrateHint();
    updateTargetLine();
    updateButtons();
  }

  function setupForFile() {
    const kind = state.kind, ext = state.ext;
    if (kind === 'image') state.fmt = 'webp';
    else if (kind === 'video') state.fmt = ext === 'webm' ? 'webm' : 'mp4';
    else state.fmt = 'mp3';

    kindIcon.textContent = kind === 'image' ? 'image' : kind === 'audio' ? 'graphic_eq' : 'movie';
    kindLabel.textContent = kind === 'image' ? 'Image' : kind === 'audio' ? 'Audio' : 'Video';
    renderFormatSeg();
    syncFormatUI();
  }

  // ---------- Image pipeline (instant Canvas encoding) ----------
  function scheduleImageConvert(delay = 70) {
    if (state.kind !== 'image') return;
    clearTimeout(state.imgDebounce);
    state.imgDebounce = setTimeout(() => { runImageConvert(); }, delay);
  }

  async function runImageConvert() {
    if (state.kind !== 'image' || !state.image) return;
    clearTimeout(state.imgDebounce);
    const seq = ++state.imageSeq;
    const img = state.image;
    const fmt = state.fmt;
    const s = state.settings;
    const maxW = Number(s.maxWidth) || 0;
    const scale = maxW > 0 ? Math.min(1, maxW / img.width) : 1;
    const ow = Math.max(1, Math.round(img.width * scale));
    const oh = Math.max(1, Math.round(img.height * scale));
    const quality = clamp(Number(s.imageQuality) || 82, 10, 100);
    const mime = MIME[fmt];

    state.imageBusy = true;
    stageBadgeText.textContent = 'Encoding image…';
    updateButtons();

    try {
      const canvas = document.createElement('canvas');
      canvas.width = ow;
      canvas.height = oh;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D is unavailable in this browser.');
      if (fmt === 'jpg') {
        // JPEG has no alpha channel - flatten transparency onto white.
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, ow, oh);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      try {
        ctx.drawImage(img.source, 0, 0, img.width, img.height, 0, 0, ow, oh);
      } catch {
        throw new Error('Could not draw this image to the canvas.');
      }
      const blob = await new Promise(resolve => {
        canvas.toBlob(resolve, mime, fmt === 'png' ? undefined : quality / 100);
      });
      canvas.width = 0;
      canvas.height = 0;
      if (seq !== state.imageSeq || state.kind !== 'image') return;
      if (!blob) throw new Error(`Canvas could not encode ${fmt.toUpperCase()} in this browser.`);
      if (blob.type && blob.type !== mime) {
        throw new Error(`This browser encoded ${blob.type} instead of ${mime}.`);
      }

      const url = URL.createObjectURL(blob);
      previewImg.src = url;
      previewImg.alt = `Converted ${fmt.toUpperCase()} preview (${ow}×${oh})`;
      try { await previewImg.decode(); } catch {}
      if (seq !== state.imageSeq || state.kind !== 'image') {
        URL.revokeObjectURL(url);
        return;
      }

      if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
      state.resultUrl = url;
      state.resultBlob = blob;
      state.resultKind = 'image';
      state.resultName = `${state.base}_${ow}x${oh}.${fmt}`;
      state.imageBusy = false;
      errBox.hidden = true;
      stageBadgeText.textContent = 'Converted preview';
      showResultCard({
        kind: 'image',
        url,
        filename: state.resultName,
        beforeBytes: state.file.size,
        afterBytes: blob.size,
        beforeSub: `${state.ext.toUpperCase()} · ${img.width}×${img.height}`,
        afterSub: `${fmt.toUpperCase()} · ${ow}×${oh}`
      });
      updateButtons();
    } catch (err) {
      if (seq !== state.imageSeq) return;
      state.imageBusy = false;
      clearResult();
      if (state.origUrl) previewImg.src = state.origUrl;
      stageBadgeText.textContent = 'Original preview';
      const msg = errText(err, 'Image conversion failed.');
      showError(msg);
      HeliumShell.toast(`Image conversion failed: ${shortText(msg, 90)}`, true);
      updateButtons();
    }
  }

  function setFormat(id) {
    if (state.busy || !FORMATS[state.kind] || !FORMATS[state.kind].includes(id) || id === state.fmt) return;
    clearPlatformPreset();
    state.fmt = id;
    syncFormatUI();
    if (state.kind === 'image') {
      errBox.hidden = true;
      runImageConvert();
    } else {
      invalidateForEdit();
    }
  }

  // ---------- Media metadata ----------
  function onMediaMeta() {
    updateMetaPills();
    updateControlLabels();
    updateResHint();
    updateBitrateHint();
    updateTargetLine();
    updateButtons();
  }

  origVideo.addEventListener('loadedmetadata', () => {
    if (state.kind !== 'video') return;
    state.media.width = origVideo.videoWidth || 0;
    state.media.height = origVideo.videoHeight || 0;
    state.media.duration = Number.isFinite(origVideo.duration) && origVideo.duration > 0 ? origVideo.duration : 0;
    onMediaMeta();
  });
  origVideo.addEventListener('error', () => {
    if (state.kind !== 'video' || !state.file) return;
    updateMetaPills();
    updateResHint();
    updateBitrateHint();
    updateButtons();
    HeliumShell.toast('Browser preview unavailable for this video - conversion may still work.', true);
  });
  origAudio.addEventListener('loadedmetadata', () => {
    if (state.kind !== 'audio') return;
    state.media.duration = Number.isFinite(origAudio.duration) && origAudio.duration > 0 ? origAudio.duration : 0;
    onMediaMeta();
  });
  origAudio.addEventListener('error', () => {
    if (state.kind !== 'audio' || !state.file) return;
    updateMetaPills();
    updateBitrateHint();
    updateButtons();
    HeliumShell.toast('Browser preview unavailable for this audio file - conversion may still work.', true);
  });

  // ---------- Load a file ----------
  async function loadFile(file) {
    if (!file) return;
    if (state.busy) {
      HeliumShell.toast('A conversion is running - wait for it to finish.', true);
      return;
    }
    const kind = detectKind(file);
    if (!kind) {
      HeliumShell.toast('Unsupported file - choose a video, audio file, or raster image.', true);
      return;
    }

    resetSession();
    state.file = file;
    state.kind = kind;
    state.ext = HeliumFFmpeg.extOf(file.name || '', kind === 'image' ? 'png' : kind === 'video' ? 'mp4' : 'mp3');
    state.base = (file.name || 'media').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_') || 'media';
    state.settings = defaultSettings();
    stageBadgeText.textContent = 'Original preview';
    previewImg.hidden = true;
    origVideo.hidden = true;
    origAudio.hidden = true;
    audioArt.hidden = true;
    updateMetaPills();

    if (kind === 'image') {
      let decoded;
      try {
        decoded = await decodeImageFile(file);
      } catch {
        resetSession();
        dropCard.hidden = false;
        workspace.hidden = true;
        HeliumShell.toast('Could not decode this image in your browser.', true);
        return;
      }
      if (state.file !== file) {
        try { decoded.close(); } catch {}
        return;
      }
      state.image = decoded;
      state.media.width = decoded.width;
      state.media.height = decoded.height;
      state.origUrl = URL.createObjectURL(file);
      previewImg.hidden = false;
      previewImg.src = state.origUrl;
      previewImg.alt = `${file.name} preview`;
      setupForFile();
      if (pendingAiState) { const p = pendingAiState; pendingAiState = null; applyAiState(p, { fromLoad: true, deferImage: true }); }
      updateMetaPills();
      dropCard.hidden = true;
      workspace.hidden = false;
      runImageConvert();
      HeliumShell.toast(`Loaded ${file.name}`);
      return;
    }

    state.origUrl = URL.createObjectURL(file);
    setupForFile();
    if (pendingAiState) { const p = pendingAiState; pendingAiState = null; applyAiState(p, { fromLoad: true }); }
    updateMetaPills();
    dropCard.hidden = true;
    workspace.hidden = false;
    if (kind === 'video') {
      origVideo.hidden = false;
      origVideo.src = state.origUrl;
      origVideo.load();
    } else {
      origAudio.hidden = false;
      audioArt.hidden = false;
      origAudio.src = state.origUrl;
      origAudio.load();
    }
    HeliumShell.toast(`Loaded ${file.name}`);
  }

  // ---------- Control event wiring ----------
  function setBusy(busy) {
    state.busy = busy;
    if (busy) errBox.hidden = true;
    updateButtons();
  }

  qualityRange.addEventListener('input', () => {
    if (state.busy) return;
    const v = Number(qualityRange.value);
    if (state.kind === 'video') state.settings.crf = v;
    else if (state.kind === 'audio') state.settings.audioKbps = v;
    else state.settings.imageQuality = v;
    clearPlatformPreset();
    syncPresetUI();
    updateControlLabels();
    updateBitrateHint();
    updateTargetLine();
    if (state.kind === 'image') scheduleImageConvert(60);
    else invalidateForEdit();
  });

  resizeSelect.addEventListener('change', () => {
    if (state.busy || state.kind !== 'image') return;
    state.settings.maxWidth = Number(resizeSelect.value) || 0;
    clearPlatformPreset();
    syncPresetUI();
    updateControlLabels();
    updateTargetLine();
    scheduleImageConvert(20);
  });

  resSegBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (state.busy || state.kind !== 'video') return;
      state.settings.resolution = btn.dataset.res;
      clearPlatformPreset();
      syncPresetUI();
      resSegBtns.forEach(b => b.classList.toggle('active', b === btn));
      updateResHint();
      updateTargetLine();
      invalidateForEdit();
    });
  });

  targetToggle.addEventListener('change', () => {
    if (state.busy) return;
    state.settings.targetOn = targetToggle.checked;
    clearPlatformPreset();
    syncPresetUI();
    updateControlLabels();
    updateBitrateHint();
    updateTargetLine();
    updateButtons();
    invalidateForEdit();
  });

  targetMb.addEventListener('input', () => {
    if (state.busy) return;
    const v = Number(targetMb.value);
    state.settings.targetMb = Number.isFinite(v) ? v : 0;
    clearPlatformPreset();
    syncPresetUI();
    updateControlLabels();
    updateBitrateHint();
    updateTargetLine();
    updateButtons();
    invalidateForEdit();
  });

  targetMb.addEventListener('change', () => {
    if (state.busy) return;
    const raw = Number(targetMb.value);
    const v = clamp(Number.isFinite(raw) && raw > 0 ? raw : 10, 0.5, 500);
    targetMb.value = String(Math.round(v * 10) / 10);
    state.settings.targetMb = Number(targetMb.value);
    clearPlatformPreset();
    syncPresetUI();
    updateControlLabels();
    updateBitrateHint();
    updateTargetLine();
    updateButtons();
    invalidateForEdit();
  });

  muteToggle.addEventListener('change', () => {
    if (state.busy) return;
    state.settings.mute = muteToggle.checked;
    updateBitrateHint();
    updateTargetLine();
    invalidateForEdit();
  });

  convertBtn.addEventListener('click', runFFmpegConvert);
  changeBtn.addEventListener('click', () => fileInput.click());
  pickBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  HeliumDemo.bindDemoButton(document.getElementById('cvDemoBtn'), async () => loadFile(await HeliumDemo.makeImageFile({ name: 'helium-convert-demo.png', width: 640, height: 400 })), 'Loading demo…');

  downloadBtn.addEventListener('click', () => {
    if (downloadBtn.disabled || !state.resultBlob || !state.resultName) return;
    HeliumShell.saveBlob(state.resultBlob, state.resultName);
    HeliumShell.toast(`Saved ${state.resultName}`);
  });

  HeliumShell.wireDropzone(dropZone, fileInput, files => loadFile(files[0]));

  // ---------- FFmpeg command builders ----------
  function buildVideoArgs(fmt, inName, outName, dims, targetPlan, s) {
    const args = ['-y', '-i', inName, '-map', '0:v:0'];
    if (!s.mute) args.push('-map', '0:a:0?');
    const needScale = Boolean(dims && (dims.w !== dims.sw || dims.h !== dims.sh));

    if (fmt === 'mp4') {
      args.push('-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p');
      if (needScale) args.push('-vf', `scale=${dims.w}:${dims.h}:flags=lanczos`);
      if (targetPlan) {
        const v = targetPlan.videoKbps;
        args.push('-b:v', `${v}k`, '-maxrate', `${Math.ceil(v * 1.5)}k`, '-bufsize', `${Math.ceil(v * 2)}k`);
      } else {
        args.push('-crf', String(s.crf));
      }
      if (s.mute) {
        args.push('-an');
      } else {
        const ab = targetPlan ? targetPlan.audioKbps : 128;
        args.push('-c:a', 'aac', '-b:a', `${ab}k`);
      }
      args.push('-movflags', '+faststart', '-f', 'mp4', outName);
    } else if (fmt === 'webm') {
      // VP8 (libvpx) + Vorbis: in this single-threaded ffmpeg.wasm core the
      // higher profile encoder always traps ("memory access out of bounds"),
      // while VP8 + libvorbis encode every input reliably.
      args.push('-c:v', 'libvpx', '-deadline', 'good', '-cpu-used', '5', '-pix_fmt', 'yuv420p');
      if (needScale) args.push('-vf', `scale=${dims.w}:${dims.h}:flags=lanczos`);
      if (targetPlan) args.push('-b:v', `${targetPlan.videoKbps}k`);
      else args.push('-b:v', '0', '-crf', String(clamp(Math.round(s.crf), 4, 63)));
      if (s.mute) {
        args.push('-an');
      } else {
        const ab = targetPlan ? targetPlan.audioKbps : 128;
        args.push('-c:a', 'libvorbis', '-b:a', `${ab}k`);
      }
      args.push('-f', 'webm', outName);
    }
    return args;
  }

  function buildAudioArgs(fmt, inName, outName, targetPlan, s) {
    const args = ['-y', '-i', inName, '-vn', '-map', '0:a:0'];
    if (fmt === 'wav') {
      args.push('-c:a', 'pcm_s16le', '-f', 'wav', outName);
      return args;
    }
    const kbps = targetPlan ? targetPlan.audioKbps : s.audioKbps;
    if (fmt === 'mp3') {
      args.push('-c:a', 'libmp3lame', '-b:a', `${kbps}k`, '-f', 'mp3', outName);
    } else if (fmt === 'm4a') {
      args.push('-c:a', 'aac', '-b:a', `${kbps}k`, '-movflags', '+faststart', '-f', 'ipod', outName);
    } else {
      args.push('-c:a', 'libvorbis', '-b:a', `${kbps}k`, '-f', 'ogg', outName);
    }
    return args;
  }

  function buildBeforeSub(kind, dims, duration, ext) {
    const extLabel = (ext || '').toUpperCase() || 'SOURCE';
    if (kind === 'video') {
      return `${extLabel} original${dims ? ` · ${dims.sw}×${dims.sh}` : ''}${duration > 0 ? ` · ${HeliumShell.fmtTime(duration)}` : ''}`;
    }
    return `${extLabel} original${duration > 0 ? ` · ${HeliumShell.fmtTime(duration)}` : ''}`;
  }

  function buildAfterSub(kind, fmt, dims, duration, targetPlan, s) {
    if (kind === 'video') {
      const bits = targetPlan ? `${targetPlan.videoKbps} kbps target` : `CRF ${s.crf}`;
      return `${fmt.toUpperCase()} · ${dims ? `${dims.w}×${dims.h}` : 'source size'}${duration > 0 ? ` · ${HeliumShell.fmtTime(duration)}` : ''} · ${bits}${s.mute ? ' · muted' : ''}`;
    }
    const bits = fmt === 'wav' ? 'PCM 16-bit' : targetPlan ? `${targetPlan.audioKbps} kbps target` : `${s.audioKbps} kbps`;
    return `${fmt.toUpperCase()} · ${bits}${duration > 0 ? ` · ${HeliumShell.fmtTime(duration)}` : ''}`;
  }

  // ---------- FFmpeg pipeline (video & audio) ----------
  async function runFFmpegConvert() {
    if (state.busy || (state.kind !== 'video' && state.kind !== 'audio') || !state.file) return;

    const kind = state.kind;
    const fmt = state.fmt;
    const file = state.file;
    const ext = state.ext;
    const s = { ...state.settings };
    const duration = state.media.duration;
    const dims = kind === 'video' ? computeVideoDims() : null;
    const targetPlan = targetModeActive() ? computeTargetPlan() : null;
    const logs = [];
    let ff = null;
    let inName = '';
    let outName = '';
    let ok = false;

    clearResult();
    errBox.hidden = true;
    setBusy(true);
    showProgress(0, 'Preparing conversion…');

    try {
      ff = await HeliumFFmpeg.getFFmpeg({
        onStatus: msg => { if (state.busy) setProgress(0, msg || 'Loading FFmpeg.wasm engine…'); },
        onProgress: p => { if (state.busy) setProgress(4 + clamp(Number(p) || 0, 0, 1) * 95, `Encoding ${fmt.toUpperCase()} locally…`); },
        onLog: msg => {
          if (typeof msg !== 'string') return;
          logs.push(msg);
          if (logs.length > 120) logs.shift();
        }
      });

      inName = `cv_in.${ext || (kind === 'video' ? 'mp4' : 'mp3')}`;
      outName = `cv_out.${fmt}`;
      setProgress(2, 'Reading file locally…');
      await HeliumFFmpeg.writeFile(ff, inName, file);
      setProgress(4, `Encoding ${fmt.toUpperCase()} locally…`);

      const args = kind === 'video'
        ? buildVideoArgs(fmt, inName, outName, dims, targetPlan, s)
        : buildAudioArgs(fmt, inName, outName, targetPlan, s);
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
      if (!blob.size) throw new Error('The converted file came back empty. Try another format or setting.');

      const url = URL.createObjectURL(blob);
      state.resultUrl = url;
      state.resultBlob = blob;
      state.resultKind = kind;
      state.resultName = `${state.base}_converted.${fmt}`;

      const beforeSub = buildBeforeSub(kind, dims, duration, ext);
      const afterSub = buildAfterSub(kind, fmt, dims, duration, targetPlan, s);
      setProgress(100, `${fmt.toUpperCase()} conversion complete`);
      showResultCard({
        kind,
        url,
        filename: state.resultName,
        beforeBytes: file.size,
        afterBytes: blob.size,
        beforeSub,
        afterSub
      });
      ok = true;
      HeliumShell.toast(`${fmt.toUpperCase()} ready - ${HeliumShell.fmtBytes(blob.size)}`);
      try { resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
    } catch (err) {
      clearResult();
      const msg = errText(err, 'Conversion failed.');
      showError(msg);
      HeliumShell.toast(`Conversion failed: ${shortText(msg, 110)}`, true);
      console.error(err);
    } finally {
      if (ff) {
        if (inName) await HeliumFFmpeg.safeDelete(ff, inName);
        if (outName) await HeliumFFmpeg.safeDelete(ff, outName);
      }
      setBusy(false);
      if (ok) {
        setProgress(100, `${fmt.toUpperCase()} conversion complete`);
        hideProgressSoon(1400);
      } else {
        clearTimeout(progHideTimer);
        progBox.hidden = true;
      }
    }
  }

  // ---------- HeliumAI bidirectional co-editing ----------
  function applyAiState(obj, opts) {
    if (!obj || typeof obj !== 'object') return;
    if (state.busy && !(opts && opts.fromLoad)) { pendingAiState = { ...(pendingAiState || {}), ...obj }; return; }
    const s = state.settings;
    const pick = (...keys) => { for (const k of keys) if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k]; return undefined; };
    const presetId = normalizePresetId(pick('platformPreset', 'preset', 'platform'));
    let fmtNorm = '';
    const fmtRaw = pick('format', 'fmt', 'outputFormat', 'output');
    if (fmtRaw !== undefined) fmtNorm = String(fmtRaw).toLowerCase().trim().replace(/^\./, '').replace(/^image\//, '');
    if (fmtNorm === 'jpeg') fmtNorm = 'jpg';
    if (presetId) applyPlatformPreset(presetId, {});
    if (fmtNorm && FORMAT_META[fmtNorm]) {
      if (!state.kind) pendingAiState = { ...(pendingAiState || {}), format: fmtNorm };
      else if ((FORMATS[state.kind] || []).includes(fmtNorm)) state.fmt = fmtNorm;
    }
    const crfRaw = pick('crf');
    if (crfRaw !== undefined && Number.isFinite(Number(crfRaw))) s.crf = clamp(Math.round(Number(crfRaw)), 18, 38);
    const iqRaw = pick('imageQuality', 'imagequality');
    if (iqRaw !== undefined && Number.isFinite(Number(iqRaw))) s.imageQuality = clamp(Math.round(Number(iqRaw)), 10, 100);
    const akRaw = pick('audioKbps', 'audioBitrate', 'audioQuality');
    if (akRaw !== undefined && Number.isFinite(Number(akRaw))) s.audioKbps = clamp(Math.max(64, Math.round(Number(akRaw) / 32) * 32), 64, 320);
    const qRaw = pick('quality');
    if (qRaw !== undefined && Number.isFinite(Number(qRaw))) {
      const q = Math.round(Number(qRaw));
      if (state.kind === 'image') s.imageQuality = clamp(q, 10, 100);
      else if (state.kind === 'audio') s.audioKbps = clamp(Math.max(64, Math.round(q / 32) * 32), 64, 320);
      else if (state.kind === 'video') s.crf = clamp(q, 18, 38);
      else { s.imageQuality = clamp(q, 10, 100); s.crf = clamp(q, 18, 38); }
    }
    const resRaw = pick('resolution', 'res');
    if (resRaw !== undefined) {
      const r = String(resRaw).toLowerCase().replace(/p$/, '').trim();
      if (r === 'original' || r === '0' || r === '') s.resolution = 'original';
      else if (r === '1080' || r === '720' || r === '480') s.resolution = r;
    }
    const mwRaw = pick('maxWidth', 'width', 'maxwidth');
    if (mwRaw !== undefined && Number.isFinite(Number(mwRaw))) s.maxWidth = clamp(Math.round(Number(mwRaw)), 0, 7680);
    const tmRaw = pick('targetMb', 'targetMB', 'targetSize', 'target');
    const tOnRaw = pick('targetOn');
    if (tmRaw !== undefined && Number.isFinite(Number(tmRaw)) && Number(tmRaw) > 0) {
      s.targetMb = clamp(Number(tmRaw), 0.5, 500);
      if (tOnRaw === undefined) s.targetOn = state.kind === 'video' || state.kind === 'audio' || s.targetOn;
    }
    if (tOnRaw !== undefined) s.targetOn = tOnRaw === true || tOnRaw === 'true' || tOnRaw === 1 || tOnRaw === '1';
    const muteRaw = pick('mute', 'muted', 'silent');
    if (muteRaw !== undefined) s.mute = muteRaw === true || muteRaw === 'true' || muteRaw === 1 || muteRaw === '1';
    if (presetId && (fmtNorm || tmRaw !== undefined)) s.platformPreset = '';
    targetToggle.checked = Boolean(s.targetOn);
    targetMb.value = String(s.targetMb);
    muteToggle.checked = Boolean(s.mute);
    if (state.kind && state.fmt) {
      syncFormatUI();
      if (state.kind === 'image' && state.image && !(opts && opts.deferImage)) runImageConvert();
      else if (state.kind !== 'image') invalidateForEdit();
    } else {
      pendingAiState = { ...(pendingAiState || {}), ...obj };
      syncPresetUI();
      updateButtons();
    }
  }
  function captureAiState() {
    const s = state.settings;
    return {
      tool: 'convert',
      kind: state.kind || '',
      format: state.fmt || '',
      quality: state.kind === 'image' ? s.imageQuality : state.kind === 'audio' ? s.audioKbps : s.crf,
      crf: s.crf,
      imageQuality: s.imageQuality,
      audioKbps: s.audioKbps,
      targetOn: Boolean(s.targetOn),
      targetMb: s.targetMb,
      resolution: s.resolution,
      maxWidth: s.maxWidth,
      mute: Boolean(s.mute),
      platformPreset: s.platformPreset || ''
    };
  }
  function describeAiState(st) {
    const c = st && typeof st === 'object' && (st.format || st.crf !== undefined) ? st : captureAiState();
    const parts = [];
    parts.push(c.format ? `Convert to ${String(c.format).toUpperCase()}` : 'Convert settings');
    if (c.platformPreset && PLATFORM_PRESETS[c.platformPreset]) parts.push(PLATFORM_PRESETS[c.platformPreset].label);
    if (c.targetOn) parts.push(`target ${c.targetMb} MB`);
    else if (c.kind === 'video') parts.push(`CRF ${c.crf}`);
    else if (c.kind === 'audio') parts.push(`${c.audioKbps} kbps`);
    else if (c.kind === 'image') parts.push(`quality ${c.imageQuality}%`);
    if (c.kind === 'video' && c.resolution && c.resolution !== 'original') parts.push(`${c.resolution}p`);
    if (c.kind === 'image' && c.maxWidth) parts.push(`max ${c.maxWidth}px`);
    if (c.mute) parts.push('muted');
    return parts.join(', ');
  }

  presetBtns.forEach(b => b.addEventListener('click', () => applyPlatformPreset(b.dataset.preset, { announce: true })));

  // Initial state
  updateButtons();
  if (window.HeliumAI) HeliumAI.init('convert', { apply: applyAiState, capture: captureAiState, describe: describeAiState });
})();
