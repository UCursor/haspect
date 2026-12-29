(() => {
  'use strict';

  HeliumShell.mountShell({
    activeId: 'frame-grabber',
    title: 'Frame Grabber',
    subtitle: 'Full-resolution video frames & burst contact sheets'
  });

  const $ = id => document.getElementById(id);
  const dropCard = $('dropCard');
  const dropZone = $('dropZone');
  const pickVideoBtn = $('pickVideoBtn');
  const fileInput = $('fileInput');
  const studio = $('studio');
  const videoEl = $('videoEl');
  const sheetCanvas = $('sheetCanvas');
  const transport = $('transport');
  const sheetActions = $('sheetActions');
  const scrubber = $('scrubber');
  const timeReadout = $('timeReadout');
  const frameReadout = $('frameReadout');
  const playBtn = $('playBtn');
  const playIcon = $('playIcon');
  const jumpInput = $('jumpInput');
  const metaRes = $('metaRes');
  const metaDur = $('metaDur');
  const nativeDim = $('nativeDim');
  const qualityField = $('qualityField');
  const qualityRange = $('qualityRange');
  const qualityVal = $('qualityVal');
  const fpsSelect = $('fpsSelect');
  const fpsInfo = $('fpsInfo');
  const filenamePreview = $('filenamePreview');
  const burstProg = $('burstProg');
  const burstProgLabel = $('burstProgLabel');
  const burstProgPct = $('burstProgPct');
  const burstProgFill = $('burstProgFill');
  const sheetMeta = $('sheetMeta');
  const dlSheetBtn = $('dlSheetBtn');
  const dlBurstFramesBtn = $('dlBurstFramesBtn');
  const burnInToggle = $('burnInToggle');
  const burnInHint = $('burnInHint');
  const gridHint = $('gridHint');
  const galleryCard = $('galleryCard');
  const galleryTitle = $('galleryTitle');
  const galleryGrid = $('galleryGrid');

  let objectUrl = '';
  let baseName = 'frame';
  let mime = 'image/png';
  let ext = 'png';
  let burstCols = 3;
  let burstRows = 3;
  let burstCount = 9;
  let timestampBurnIn = false;
  let pendingAiTime = null;
  let burstBg = '#000000';
  let currentView = 'video';
  let busyBurst = false;
  let capturedFrames = []; // { id, time, blob, url, filename, w, h }
  let burstFrames = [];
  let hasSheet = false;

  const offCanvas = document.createElement('canvas');
  const offCtx = offCanvas.getContext('2d');

  function fmtPrecise(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const secStr = rem.toFixed(3).padStart(6, '0');
    return hrs > 0
      ? `${hrs}:${String(mins).padStart(2, '0')}:${secStr}`
      : `${mins}:${secStr}`;
  }

  function fmtStamp(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const totalMs = Math.round(s * 1000);
    const ms = totalMs % 1000;
    const totalSec = Math.floor(totalMs / 1000);
    const secInt = totalSec % 60;
    const mins = Math.floor(totalSec / 60);
    const pad2 = n => String(n).padStart(2, '0');
    return `${pad2(mins)}:${pad2(secInt)}.${String(ms).padStart(3, '0')}`;
  }

  function drawTimecode(ctx, x, y, w, h, sec) {
    if (!ctx || !w || !h) return;
    const label = fmtStamp(sec);
    const fs = Math.max(13, Math.round(Math.min(w * 0.03, h * 0.1)));
    ctx.save();
    ctx.font = `600 ${fs}px 'JetBrains Mono', ui-monospace, monospace`;
    const tw = ctx.measureText(label).width;
    const padX = Math.round(fs * 0.55);
    const bh = Math.round(fs * 1.7);
    const margin = Math.max(8, Math.round(fs * 0.55));
    const bx = x + w - tw - padX * 2 - margin;
    const by = y + h - bh - margin;
    ctx.fillStyle = 'rgba(0,0,0,0.74)';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, tw + padX * 2, bh, Math.round(fs * 0.35));
    else ctx.rect(bx, by, tw + padX * 2, bh);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + padX, by + bh / 2 + 0.5);
    ctx.restore();
  }

  function syncGridUI() {
    document.querySelectorAll('#gridSeg button').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.cols) === burstCols && Number(b.dataset.rows) === burstRows);
    });
    if (gridHint) gridHint.textContent = `${burstCols}x${burstRows}`;
  }
  function setGrid(cols, rows) {
    const c = Math.max(1, Math.min(8, Math.round(Number(cols) || burstCols)));
    const r = Math.max(1, Math.min(8, Math.round(Number(rows) || burstRows)));
    burstCols = c;
    burstRows = r;
    burstCount = c * r;
    syncGridUI();
  }
  function setBurnIn(on) {
    timestampBurnIn = Boolean(on);
    if (burnInToggle) burnInToggle.checked = timestampBurnIn;
    if (burnInHint) {
      burnInHint.textContent = timestampBurnIn
        ? `On - stamps ${fmtStamp(videoEl.currentTime || 0)} bottom-right on stills and sheets.`
        : 'Off - clean frames. On stamps timecode bottom-right.';
    }
  }
  function setQualityPct(q) {
    const v = Math.max(40, Math.min(100, Math.round(Number(q) || 92)));
    qualityRange.value = String(v);
    qualityVal.textContent = `${v}%`;
  }
  function setCaptureFormat(fmtRaw, extRaw) {
    let f = String(fmtRaw || '').toLowerCase().trim();
    let e = String(extRaw || '').toLowerCase().trim();
    if (f === 'jpg' || f === 'jpeg' || f === 'image/jpg') { f = 'image/jpeg'; e = 'jpg'; }
    else if (f === 'png') { f = 'image/png'; e = 'png'; }
    else if (f === 'webp') { f = 'image/webp'; e = 'webp'; }
    if (e === 'jpeg') e = 'jpg';
    let btn = null;
    document.querySelectorAll('#fmtSeg button').forEach(b => { if (b.dataset.fmt === f || b.dataset.ext === e) btn = b; });
    if (!btn) return false;
    document.querySelectorAll('#fmtSeg button').forEach(x => x.classList.remove('active'));
    btn.classList.add('active');
    mime = btn.dataset.fmt;
    ext = btn.dataset.ext;
    qualityField.hidden = mime === 'image/png';
    updateReadout();
    return true;
  }

  function fmtStampFile(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const whole = Math.floor(s % 60);
    const ms = Math.round((s - Math.floor(s)) * 1000);
    return `${String(m).padStart(2, '0')}-${String(whole).padStart(2, '0')}-${String(ms).padStart(3, '0')}`;
  }

  function parseTimestamp(raw) {
    const s = (raw || '').trim();
    if (!s) return NaN;
    if (!s.includes(':')) return parseFloat(s);
    const parts = s.split(':').map(Number);
    if (parts.some(Number.isNaN)) return NaN;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return NaN;
  }

  function getFps() {
    return parseFloat(fpsSelect.value) || 30;
  }

  function updateReadout() {
    const dur = videoEl.duration || 0;
    const cur = videoEl.currentTime || 0;
    timeReadout.textContent = `${fmtPrecise(cur)} / ${fmtPrecise(dur)}`;
    frameReadout.textContent = `F ${Math.round(cur * getFps())}`;
    scrubber.value = dur > 0 ? String(cur) : '0';
    filenamePreview.textContent = `${baseName}_${fmtStampFile(cur)}.${ext}`;
  }

  function setView(view) {
    currentView = view;
    document.querySelectorAll('#viewSeg button').forEach(b => {
      b.classList.toggle('active', b.dataset.view === view);
    });
    const showVideo = view === 'video';
    videoEl.hidden = !showVideo;
    transport.hidden = !showVideo;
    sheetCanvas.hidden = showVideo;
    sheetActions.hidden = showVideo;
  }

  function loadFile(files) {
    const file = files[0];
    if (!file || !file.type.startsWith('video/')) {
      HeliumShell.toast('Please choose a valid video file.', true);
      return;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    baseName = (file.name || 'frame').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_') || 'frame';
    videoEl.src = objectUrl;
    hasSheet = false;
    burstFrames = [];
    dlSheetBtn.disabled = true;
    dlBurstFramesBtn.disabled = true;
    sheetMeta.textContent = 'No contact sheet yet';
    setView('video');
    dropCard.hidden = true;
    studio.hidden = false;
    HeliumShell.toast(`Loaded ${file.name}`);
  }

  videoEl.addEventListener('loadedmetadata', () => {
    const w = videoEl.videoWidth || 0;
    const h = videoEl.videoHeight || 0;
    const dur = videoEl.duration || 0;
    scrubber.max = String(dur || 1);
    scrubber.step = String(Math.max(0.001, 1 / getFps() / 2));
    metaRes.textContent = `${w}×${h}`;
    nativeDim.textContent = `${w}×${h} px`;
    metaDur.textContent = HeliumShell.fmtTime(dur);
    if (dur > 0) videoEl.currentTime = Math.min(0.1, dur * 0.05);
    updateReadout();
    if (pendingAiTime != null && dur > 0) {
      const t = pendingAiTime;
      pendingAiTime = null;
      seekTo(t);
    }
  });

  videoEl.addEventListener('timeupdate', updateReadout);
  videoEl.addEventListener('seeked', updateReadout);
  videoEl.addEventListener('play', () => { playIcon.textContent = 'pause'; });
  videoEl.addEventListener('pause', () => { playIcon.textContent = 'play_arrow'; });

  function seekTo(sec) {
    const dur = videoEl.duration || 0;
    if (!dur) return;
    videoEl.pause();
    videoEl.currentTime = Math.max(0, Math.min(dur, sec));
  }

  function seekAsync(sec) {
    return new Promise(resolve => {
      const target = Math.max(0, Math.min(videoEl.duration || 0, sec));
      if (Math.abs(videoEl.currentTime - target) < 0.002 && videoEl.readyState >= 2) {
        requestAnimationFrame(() => resolve());
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        videoEl.removeEventListener('seeked', finish);
        resolve();
      };
      const timer = setTimeout(finish, 1800);
      videoEl.addEventListener('seeked', finish, { once: true });
      videoEl.currentTime = target;
    });
  }

  function captureCanvasBlob(targetMime = mime, quality = Number(qualityRange.value) / 100) {
    const w = videoEl.videoWidth;
    const h = videoEl.videoHeight;
    if (!w || !h) return Promise.resolve(null);
    offCanvas.width = w;
    offCanvas.height = h;
    offCtx.drawImage(videoEl, 0, 0, w, h);
    if (timestampBurnIn) drawTimecode(offCtx, 0, 0, w, h, videoEl.currentTime || 0);
    return new Promise(resolve => {
      offCanvas.toBlob(blob => resolve(blob ? { blob, w, h } : null), targetMime, targetMime === 'image/png' ? undefined : quality);
    });
  }

  async function downloadCurrentFrame() {
    if (!videoEl.videoWidth) return;
    const res = await captureCanvasBlob();
    if (!res) { HeliumShell.toast('Could not capture frame.', true); return; }
    const name = `${baseName}_${fmtStampFile(videoEl.currentTime)}.${ext}`;
    HeliumShell.saveBlob(res.blob, name);
    HeliumShell.toast(`Saved ${name} (${res.w}×${res.h} · ${HeliumShell.fmtBytes(res.blob.size)})`);
  }

  async function copyCurrentFrame() {
    if (!videoEl.videoWidth) return;
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      HeliumShell.toast('Clipboard image copy is not supported in this browser.', true);
      return;
    }
    try {
      const res = await captureCanvasBlob('image/png', 1);
      if (!res) throw new Error('empty');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': res.blob })]);
      HeliumShell.toast(`Copied PNG frame (${res.w}×${res.h})`);
    } catch {
      HeliumShell.toast('Clipboard copy blocked - use Download Frame instead.', true);
    }
  }

  function addToGallery(item) {
    capturedFrames.unshift(item);
    renderGallery();
  }

  function renderGallery() {
    galleryCard.hidden = capturedFrames.length === 0;
    galleryTitle.textContent = `Captured Frames (${capturedFrames.length})`;
    galleryGrid.innerHTML = '';
    for (const f of capturedFrames) {
      const card = document.createElement('div');
      card.className = 'fg-thumb';
      card.innerHTML = `
        <img src="${f.url}" alt="Frame at ${fmtPrecise(f.time)}" title="Click to jump to ${fmtPrecise(f.time)}" />
        <div class="fg-thumb-bar">
          <span class="tabular">${fmtPrecise(f.time)}</span>
          <div class="fg-thumb-actions">
            <button type="button" class="btn btn-ghost btn-icon" data-act="dl" title="Download"><span class="ms sm">download</span></button>
            <button type="button" class="btn btn-ghost btn-icon" data-act="rm" title="Remove"><span class="ms sm">close</span></button>
          </div>
        </div>
      `;
      card.querySelector('img').onclick = () => {
        setView('video');
        seekTo(f.time);
      };
      card.querySelector('[data-act="dl"]').onclick = () => HeliumShell.saveBlob(f.blob, f.filename);
      card.querySelector('[data-act="rm"]').onclick = () => {
        URL.revokeObjectURL(f.url);
        capturedFrames = capturedFrames.filter(x => x.id !== f.id);
        renderGallery();
      };
      galleryGrid.appendChild(card);
    }
  }

  async function pinCurrentFrame() {
    if (!videoEl.videoWidth) return;
    const res = await captureCanvasBlob();
    if (!res) return;
    const time = videoEl.currentTime;
    const filename = `${baseName}_${fmtStampFile(time)}.${ext}`;
    const url = URL.createObjectURL(res.blob);
    addToGallery({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()), time, blob: res.blob, url, filename, w: res.w, h: res.h });
    HeliumShell.toast(`Pinned frame at ${fmtPrecise(time)}`);
  }

  async function generateContactSheet() {
    if (busyBurst || !videoEl.duration || !videoEl.videoWidth) return;
    busyBurst = true;
    videoEl.pause();
    const prevTime = videoEl.currentTime;
    const cols = burstCols;
    const rows = burstRows;
    const count = cols * rows;
    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;
    const dur = videoEl.duration;
    const showStamp = $('burstTimestamps').checked;
    const useGaps = $('burstGaps').checked;

    const gap = useGaps ? 16 : 0;
    const targetTotalW = Math.min(2400, cols * Math.min(vw, 960));
    const cellW = Math.floor((targetTotalW - gap * (cols + 1)) / cols);
    const cellH = Math.max(120, Math.round(cellW * (vh / vw)));
    const sheetW = cols * cellW + gap * (cols + 1);
    const sheetH = rows * cellH + gap * (rows + 1);

    sheetCanvas.width = sheetW;
    sheetCanvas.height = sheetH;
    const sCtx = sheetCanvas.getContext('2d');
    sCtx.fillStyle = burstBg;
    sCtx.fillRect(0, 0, sheetW, sheetH);

    burstFrames = [];
    burstProg.hidden = false;
    $('genBurstBtn').disabled = true;

    const startFrac = 0.03;
    const endFrac = 0.97;
    try {
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0.5 : startFrac + (endFrac - startFrac) * (i / (count - 1));
        const t = dur * frac;
        burstProgLabel.textContent = `Capturing frame ${i + 1} of ${count}…`;
        const pct = Math.round(((i) / count) * 100);
        burstProgPct.textContent = `${pct}%`;
        burstProgFill.style.width = `${pct}%`;

        await seekAsync(t);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = gap + col * (cellW + gap);
        const y = gap + row * (cellH + gap);

        sCtx.drawImage(videoEl, x, y, cellW, cellH);

        if (useGaps) {
          sCtx.strokeStyle = burstBg === '#ffffff' ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.14)';
          sCtx.lineWidth = 1;
          sCtx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
        }

        if (showStamp) {
          const label = fmtPrecise(t).replace(/\.(\d)\d\d$/, '.$1');
          const fontSize = Math.max(13, Math.round(cellW * 0.034));
          sCtx.font = `600 ${fontSize}px 'JetBrains Mono', monospace`;
          const tw = sCtx.measureText(label).width;
          const padX = Math.round(fontSize * 0.55);
          const bh = Math.round(fontSize * 1.65);
          const bx = x + 10;
          const by = y + cellH - bh - 10;
          sCtx.fillStyle = 'rgba(0, 0, 0, 0.78)';
          sCtx.beginPath();
          sCtx.roundRect(bx, by, tw + padX * 2, bh, 6);
          sCtx.fill();
          sCtx.fillStyle = '#ffffff';
          sCtx.textBaseline = 'middle';
          sCtx.fillText(label, bx + padX, by + bh / 2 + 0.5);
        }

        if (timestampBurnIn) drawTimecode(sCtx, x, y, cellW, cellH, t);

        // Save full-res individual frame blob for batch download
        const cap = await captureCanvasBlob();
        if (cap) {
          burstFrames.push({
            blob: cap.blob,
            filename: `${baseName}_burst_${String(i + 1).padStart(2, '0')}_${fmtStampFile(t)}.${ext}`
          });
        }
      }

      burstProgPct.textContent = '100%';
      burstProgFill.style.width = '100%';
      hasSheet = true;
      dlSheetBtn.disabled = false;
      dlBurstFramesBtn.disabled = burstFrames.length === 0;
      sheetMeta.textContent = `${count} frames · ${sheetW}×${sheetH} px`;
      setView('sheet');
      HeliumShell.toast(`Contact sheet ready (${cols}×${rows})`);
    } finally {
      await seekAsync(prevTime);
      busyBurst = false;
      $('genBurstBtn').disabled = false;
      setTimeout(() => { burstProg.hidden = true; }, 500);
    }
  }

  // Wiring
  HeliumShell.wireDropzone(dropZone, fileInput, loadFile);
  pickVideoBtn.onclick = e => { e.stopPropagation(); fileInput.click(); };
  HeliumDemo.bindDemoButton(document.getElementById('fgDemoBtn'), async () => loadFile([await HeliumDemo.makeVideoFile({ name: 'helium-frame-demo.webm', durationMs: 2600 })]), 'Recording demo…');
  $('swapBtn').onclick = () => fileInput.click();

  document.querySelectorAll('#viewSeg button').forEach(b => {
    b.onclick = () => setView(b.dataset.view);
  });

  document.querySelectorAll('#fmtSeg button').forEach(b => {
    b.onclick = () => setCaptureFormat(b.dataset.fmt, b.dataset.ext);
  });

  qualityRange.oninput = () => { qualityVal.textContent = `${qualityRange.value}%`; };
  fpsSelect.onchange = () => {
    fpsInfo.textContent = `${fpsSelect.value} fps`;
    scrubber.step = String(Math.max(0.001, 1 / getFps() / 2));
    updateReadout();
  };

  document.querySelectorAll('#gridSeg button').forEach(b => {
    b.onclick = () => setGrid(Number(b.dataset.cols), Number(b.dataset.rows));
  });

  if (burnInToggle) burnInToggle.onchange = () => setBurnIn(burnInToggle.checked);
  syncGridUI();

  document.querySelectorAll('.fg-swatch').forEach(s => {
    s.onclick = () => {
      document.querySelectorAll('.fg-swatch').forEach(x => x.classList.remove('active'));
      s.classList.add('active');
      burstBg = s.dataset.bg;
    };
  });

  scrubber.oninput = () => seekTo(Number(scrubber.value));
  playBtn.onclick = () => { if (videoEl.paused) videoEl.play(); else videoEl.pause(); };
  $('stepBack1s').onclick = () => seekTo(videoEl.currentTime - 1);
  $('stepFwd1s').onclick = () => seekTo(videoEl.currentTime + 1);
  $('stepBack1f').onclick = () => seekTo(videoEl.currentTime - 1 / getFps());
  $('stepFwd1f').onclick = () => seekTo(videoEl.currentTime + 1 / getFps());

  function doJump() {
    const t = parseTimestamp(jumpInput.value);
    if (Number.isNaN(t)) { HeliumShell.toast('Enter seconds or mm:ss.ms', true); return; }
    seekTo(t);
  }
  $('jumpBtn').onclick = doJump;
  jumpInput.addEventListener('keydown', e => { if (e.key === 'Enter') doJump(); });

  $('captureBtn').onclick = downloadCurrentFrame;
  $('copyBtn').onclick = copyCurrentFrame;
  $('pinBtn').onclick = pinCurrentFrame;
  $('genBurstBtn').onclick = generateContactSheet;

  dlSheetBtn.onclick = () => {
    if (!hasSheet) return;
    sheetCanvas.toBlob(blob => {
      if (!blob) return;
      HeliumShell.saveBlob(blob, `${baseName}_contact-sheet_${burstCount}.png`);
      HeliumShell.toast('Downloaded contact sheet PNG');
    }, 'image/png');
  };

  dlBurstFramesBtn.onclick = async () => {
    for (let i = 0; i < burstFrames.length; i++) {
      HeliumShell.saveBlob(burstFrames[i].blob, burstFrames[i].filename);
      await new Promise(r => setTimeout(r, 180));
    }
    HeliumShell.toast(`Downloaded ${burstFrames.length} frames`);
  };

  $('dlAllStripBtn').onclick = async () => {
    for (let i = 0; i < capturedFrames.length; i++) {
      HeliumShell.saveBlob(capturedFrames[i].blob, capturedFrames[i].filename);
      await new Promise(r => setTimeout(r, 180));
    }
    HeliumShell.toast(`Downloaded ${capturedFrames.length} pinned frames`);
  };

  $('clearStripBtn').onclick = () => {
    capturedFrames.forEach(f => URL.revokeObjectURL(f.url));
    capturedFrames = [];
    renderGallery();
  };

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (studio.hidden || currentView !== 'video') return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      seekTo(videoEl.currentTime - (e.shiftKey ? 1 : 1 / getFps()));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      seekTo(videoEl.currentTime + (e.shiftKey ? 1 : 1 / getFps()));
    } else if (e.key === ' ') {
      e.preventDefault();
      if (videoEl.paused) videoEl.play(); else videoEl.pause();
    } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      downloadCurrentFrame();
    }
  });

  // ---------- HeliumAI bidirectional co-editing ----------
  function parseBoolFg(v) { return v === true || v === 'true' || v === 1 || v === '1' || v === 'on'; }
  function applyAiState(obj) {
    if (!obj || typeof obj !== 'object') return;
    const pick = (...keys) => { for (const k of keys) if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k]; return undefined; };
    const fmtRaw = pick('format', 'fmt', 'ext', 'mime', 'fileFormat');
    if (fmtRaw !== undefined) setCaptureFormat(fmtRaw, '');
    const qRaw = pick('quality', 'qualityPct', 'jpegQuality');
    if (qRaw !== undefined && Number.isFinite(Number(qRaw))) {
      let q = Number(qRaw);
      if (q <= 1) q = q * 100;
      setQualityPct(q);
    }
    const gridRaw = pick('grid', 'layout', 'gridPreset');
    const colsRaw = pick('cols', 'columns', 'col');
    const rowsRaw = pick('rows', 'row');
    if (gridRaw !== undefined) {
      const m = String(gridRaw).toLowerCase().replace('×', 'x').match(/(\d+)\s*x\s*(\d+)/);
      if (m) setGrid(Number(m[1]), Number(m[2]));
    } else if (colsRaw !== undefined || rowsRaw !== undefined) {
      setGrid(colsRaw !== undefined ? Number(colsRaw) : burstCols, rowsRaw !== undefined ? Number(rowsRaw) : burstRows);
    } else {
      const cntRaw = pick('count', 'frames', 'frameCount');
      if (cntRaw !== undefined && Number.isFinite(Number(cntRaw)) && Number(cntRaw) > 0) {
        const n = Math.round(Number(cntRaw));
        const cols = Math.ceil(Math.sqrt(n));
        setGrid(cols, Math.ceil(n / cols));
      }
    }
    const burnRaw = pick('timestampBurnIn', 'burnIn', 'burn-in', 'timecodeBurnIn');
    if (burnRaw !== undefined) setBurnIn(parseBoolFg(burnRaw));
    const viewRaw = pick('view');
    if (viewRaw === 'sheet' || viewRaw === 'video') setView(viewRaw);
    const timeRaw = pick('time', 'seek', 'currentTime', 'timestamp', 't');
    if (timeRaw !== undefined) {
      const t = typeof timeRaw === 'string' ? parseTimestamp(timeRaw) : Number(timeRaw);
      if (Number.isFinite(t)) {
        if (videoEl.duration > 0) seekTo(t);
        else pendingAiTime = t;
      }
    }
    updateReadout();
  }
  function captureAiState() {
    const t = Number(videoEl.currentTime) || 0;
    return {
      tool: 'frame-grabber',
      format: ext,
      mime: mime,
      quality: Number(qualityRange.value) || 92,
      grid: `${burstCols}x${burstRows}`,
      cols: burstCols,
      rows: burstRows,
      count: burstCount,
      timestampBurnIn: Boolean(timestampBurnIn),
      time: Math.round(t * 1000) / 1000,
      view: currentView
    };
  }
  function describeAiState(st) {
    const c = st && typeof st === 'object' && st.format ? st : captureAiState();
    const parts = [];
    parts.push(`${String(c.format || 'png').toUpperCase()} frames`);
    if (String(c.format || '').toLowerCase() !== 'png') parts.push(`quality ${c.quality}%`);
    parts.push(`grid ${c.cols}x${c.rows}`);
    parts.push(c.timestampBurnIn ? 'timestamp burn-in on' : 'timestamp burn-in off');
    parts.push(`at ${fmtStamp(c.time || 0)}`);
    return parts.join(', ');
  }

  if (window.HeliumAI) HeliumAI.init('frame-grabber', { apply: applyAiState, capture: captureAiState, describe: describeAiState });
})();
