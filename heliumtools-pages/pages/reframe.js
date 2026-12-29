(() => {
  'use strict';
  HeliumShell.mountShell({ activeId: 'reframe', title: 'Reframer', subtitle: '16:9 → 9:16 · 1:1 · 4:5 - crop, blur-fit or solid fill' });
  const { toast, saveBlob, fmtTime, fmtBytes, wireDropzone } = HeliumShell;
  const $ = id => document.getElementById(id);
  const vid = $('vid'), cv = $('cv'), ov = $('ov'), mm = $('mm'), cwrap = $('cwrap');
  const pctx = cv.getContext('2d'), mctx = mm.getContext('2d');

  /* ---------- recorder helpers (fps-locked canvas capture + WebAudio) ---------- */
  const Rec = {
    pickMime(pref) {
      if (typeof MediaRecorder === 'undefined') return null;
      const mp4 = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'];
      const webm = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=av1,opus', 'video/webm'];
      const order = pref === 'webm' ? webm.concat(mp4) : mp4.concat(webm);
      for (const m of order) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch {} }
      return null;
    },
    ext: m => (/mp4/.test(m || '') ? 'mp4' : 'webm'),
    ticker(ms, cb) {
      let w = null, id = 0, url = '';
      const fallback = () => { if (w) { try { w.terminate(); } catch {} w = null; } if (url) { URL.revokeObjectURL(url); url = ''; } if (!id) id = setInterval(cb, ms); };
      try {
        url = URL.createObjectURL(new Blob([`let t=0;onmessage=e=>{if(e.data==='go'){clearInterval(t);t=setInterval(()=>postMessage(1),${ms});}else{clearInterval(t);}};`], { type: 'text/javascript' }));
        w = new Worker(url);
        w.onmessage = () => cb();
        w.onerror = fallback;
        w.postMessage('go');
      } catch { fallback(); }
      return { stop() { if (w) { try { w.postMessage('stop'); w.terminate(); } catch {} w = null; } if (url) { URL.revokeObjectURL(url); url = ''; } if (id) { clearInterval(id); id = 0; } } };
    },
    ensureAudio(el) {
      if (el.__ht) return el.__ht;
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaElementSource(el);
      const mon = ctx.createGain(); const rec = ctx.createGain();
      const dest = ctx.createMediaStreamDestination();
      src.connect(mon); mon.connect(ctx.destination);
      src.connect(rec); rec.connect(dest);
      el.__ht = { ctx, src, mon, rec, dest };
      return el.__ht;
    },
    seek(v, t) {
      return new Promise(res => {
        if (Math.abs(v.currentTime - t) < 0.001 && v.readyState >= 2) return res();
        let done = false; const fin = () => { if (done) return; done = true; v.removeEventListener('seeked', fin); res(); };
        v.addEventListener('seeked', fin); v.currentTime = t; setTimeout(fin, 2000);
      });
    }
  };

  /* ---------- state ---------- */
  const RATIOS = { '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '16:9': [16, 9] };
  const S = { loaded: false, file: null, url: '', vw: 0, vh: 0, ratio: '9:16', mode: 'crop', crop: { cx: .5, cy: .5, zoom: 1 }, blur: 40, dim: 25, fitScale: 100, fitY: 50, color: '#000000', safe: false, platform: 'shorts' };
  let dirty = true, exporting = false, cancelled = false, scrubbing = false, resultUrl = '', resultBlob = null, resultName = '';
  const HAS_FILTER = (() => { try { return 'filter' in CanvasRenderingContext2D.prototype; } catch { return false; } })();
  const bgc = document.createElement('canvas'), tinyc = document.createElement('canvas');
  const ec = document.createElement('canvas');

  const SAFE = {
    shorts: { name: 'YouTube Shorts', top: .09, bottom: .21, right: .16, rTop: .42, left: .04 },
    tiktok: { name: 'TikTok', top: .10, bottom: .24, right: .18, rTop: .38, left: .05 },
    reels: { name: 'Instagram Reels', top: .12, bottom: .20, right: .15, rTop: .45, left: .04 }
  };

  /* ---------- geometry ---------- */
  function outSize(short) {
    const [rw, rh] = RATIOS[S.ratio];
    let W, H;
    if (rw <= rh) { W = short; H = short * rh / rw; } else { H = short; W = short * rw / rh; }
    return [Math.round(W / 2) * 2, Math.round(H / 2) * 2];
  }
  function cropRect(A) {
    const { vw, vh } = S; const c = S.crop;
    let sw, sh;
    if (vw / vh > A) { sh = vh; sw = vh * A; } else { sw = vw; sh = vw / A; }
    sw /= c.zoom; sh /= c.zoom;
    let sx = c.cx * vw - sw / 2, sy = c.cy * vh - sh / 2;
    sx = Math.max(0, Math.min(vw - sw, sx)); sy = Math.max(0, Math.min(vh - sh, sy));
    c.cx = (sx + sw / 2) / vw; c.cy = (sy + sh / 2) / vh;
    return { sx, sy, sw, sh };
  }

  /* ---------- drawing ---------- */
  function drawBlurBg(ctx, W, H) {
    const vw = S.vw, vh = S.vh;
    const bw = Math.max(24, Math.round(W / 6)), bh = Math.max(24, Math.round(H / 6));
    if (bgc.width !== bw || bgc.height !== bh) { bgc.width = bw; bgc.height = bh; }
    const b = bgc.getContext('2d');
    const k = Math.min(W, H) / 1080 * (bw / W);
    const px = S.blur * k;
    const sc = Math.max(bw / vw, bh / vh) * (1 + Math.min(0.35, px / bw * 1.2));
    const dw = vw * sc, dh = vh * sc, dx = (bw - dw) / 2, dy = (bh - dh) / 2;
    b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
    b.fillStyle = '#000'; b.fillRect(0, 0, bw, bh);
    if (HAS_FILTER) {
      b.save(); b.filter = `blur(${px.toFixed(2)}px)`; b.drawImage(vid, dx, dy, dw, dh); b.restore();
    } else {
      const f = Math.max(1, 1 + S.blur / 6);
      const tw = Math.max(4, Math.round(bw / f)), th = Math.max(4, Math.round(bh / f));
      if (tinyc.width !== tw || tinyc.height !== th) { tinyc.width = tw; tinyc.height = th; }
      const t = tinyc.getContext('2d'); t.imageSmoothingQuality = 'high';
      t.drawImage(vid, dx * tw / bw, dy * th / bh, dw * tw / bw, dh * th / bh);
      b.drawImage(tinyc, 0, 0, tw, th, 0, 0, bw, bh);
    }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bgc, 0, 0, W, H);
    if (S.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${S.dim / 100})`; ctx.fillRect(0, 0, W, H); }
  }
  function drawFrame(ctx, W, H) {
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (!S.vw) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); return; }
    try {
      if (S.mode === 'crop') {
        const r = cropRect(W / H);
        ctx.drawImage(vid, r.sx, r.sy, r.sw, r.sh, 0, 0, W, H);
        return;
      }
      if (S.mode === 'blur') drawBlurBg(ctx, W, H);
      else { ctx.fillStyle = S.color; ctx.fillRect(0, 0, W, H); }
      const sc = Math.min(W / S.vw, H / S.vh) * S.fitScale / 100;
      const dw = S.vw * sc, dh = S.vh * sc;
      ctx.drawImage(vid, (W - dw) / 2, (H - dh) * S.fitY / 100, dw, dh);
    } catch { /* frame not ready yet */ }
  }
  function drawMini() {
    if (!S.loaded || S.mode !== 'crop') return;
    const w = mm.width, h = mm.height;
    try { mctx.drawImage(vid, 0, 0, w, h); } catch {}
    const r = cropRect(cv.width / cv.height);
    const x = r.sx / S.vw * w, y = r.sy / S.vh * h, rw = r.sw / S.vw * w, rh = r.sh / S.vh * h;
    mctx.fillStyle = 'rgba(0,0,0,.62)';
    mctx.fillRect(0, 0, w, y); mctx.fillRect(0, y + rh, w, h - y - rh);
    mctx.fillRect(0, y, x, rh); mctx.fillRect(x + rw, y, w - x - rw, rh);
    mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.strokeRect(x + 1, y + 1, rw - 2, rh - 2);
    mctx.fillStyle = '#fff';
    for (const [cx, cy] of [[x, y], [x + rw, y], [x, y + rh], [x + rw, y + rh]]) mctx.fillRect(cx - 3, cy - 3, 6, 6);
    $('cropInfo').textContent = Math.round(S.crop.zoom * 100) + '%';
  }
  function drawSafe() {
    const dpr = window.devicePixelRatio || 1;
    const w = cwrap.clientWidth, h = cwrap.clientHeight;
    if (!w || !h) return;
    ov.width = Math.round(w * dpr); ov.height = Math.round(h * dpr);
    const c = ov.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    if (!S.safe) return;
    const g = SAFE[S.platform];
    const red = 'rgba(239,68,68,.26)', redLine = 'rgba(239,68,68,.9)';
    const fs = Math.max(9, Math.min(12, w / 34));
    c.font = `600 ${fs}px Inter, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const zones = [
      { x: 0, y: 0, w, h: g.top * h, t: 'Search / header' },
      { x: 0, y: h * (1 - g.bottom), w, h: g.bottom * h, t: 'Title · channel · music' },
      { x: w * (1 - g.right), y: h * g.rTop, w: g.right * w, h: h * (1 - g.bottom - g.rTop), t: 'Like · share', vertical: true }
    ];
    for (const z of zones) {
      c.fillStyle = red; c.fillRect(z.x, z.y, z.w, z.h);
      c.save(); c.beginPath(); c.rect(z.x, z.y, z.w, z.h); c.clip();
      c.strokeStyle = 'rgba(239,68,68,.35)'; c.lineWidth = 1;
      for (let i = -h; i < w + h; i += 9) { c.beginPath(); c.moveTo(z.x + i, z.y); c.lineTo(z.x + i - z.h, z.y + z.h); c.stroke(); }
      c.restore();
      c.fillStyle = '#fff';
      if (z.vertical) { c.save(); c.translate(z.x + z.w / 2, z.y + z.h / 2); c.rotate(-Math.PI / 2); c.fillText(z.t, 0, 0); c.restore(); }
      else c.fillText(z.t, z.x + z.w / 2, z.y + z.h / 2);
    }
    c.setLineDash([5, 4]); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.2;
    c.strokeRect(w * g.left, g.top * h, w * (1 - g.left - g.right), h * (1 - g.top - g.bottom));
    c.setLineDash([]);
    c.fillStyle = 'rgba(0,0,0,.7)'; const label = g.name + ' safe area'; const tw = c.measureText(label).width + 12;
    c.fillRect(w * g.left + 4, g.top * h + 4, tw, fs + 8); c.fillStyle = '#fff'; c.textAlign = 'left';
    c.fillText(label, w * g.left + 10, g.top * h + 8 + fs / 2);
  }

  /* ---------- layout ---------- */
  function applyPreviewSize() {
    const [W, H] = outSize(540);
    cv.width = W; cv.height = H;
    const [oW, oH] = outSize(+$('qSel').value);
    $('outInfo').textContent = `${oW}×${oH}`; $('qInfo').textContent = `${oW}×${oH}`;
    fitStage(); dirty = true;
  }
  function fitStage() {
    const box = $('stage'); const availW = box.clientWidth - 24; if (availW <= 0) return;
    const maxH = Math.max(260, window.innerHeight * 0.62);
    const A = cv.width / cv.height;
    const w = Math.max(80, Math.min(availW, maxH * A)), h = w / A;
    cwrap.style.width = w + 'px'; cwrap.style.height = h + 'px';
    drawSafe();
  }
  new ResizeObserver(fitStage).observe($('stage'));
  window.addEventListener('resize', fitStage);

  /* ---------- loading ---------- */
  function resetCrop() { S.crop = { cx: .5, cy: .5, zoom: 1 }; $('zoom').value = 100; $('zoomVal').textContent = '100%'; dirty = true; }
  function loadFile(f) {
    if (!f) return;
    if (!/^video\//.test(f.type) && !/\.(mp4|mov|webm|mkv|m4v|avi|ogv)$/i.test(f.name)) return toast('Please choose a video file', true);
    if (exporting) return toast('Finish or cancel the export first', true);
    if (S.url) URL.revokeObjectURL(S.url);
    S.file = f; S.url = URL.createObjectURL(f); S.loaded = false;
    vid.pause(); vid.loop = false; vid.src = S.url; vid.load();
  }
  vid.addEventListener('loadedmetadata', () => {
    S.vw = vid.videoWidth; S.vh = vid.videoHeight;
    if (!S.vw || !S.vh) { toast('This file has no decodable video track', true); return; }
    S.loaded = true; resetCrop();
    mm.width = 480; mm.height = Math.max(40, Math.round(480 * S.vh / S.vw));
    $('drop').hidden = true; $('editor').hidden = false; $('srcCard').hidden = false; $('exportBtn').disabled = false;
    $('iName').textContent = S.file.name; $('iName').title = S.file.name;
    $('iDim').textContent = `${S.vw}×${S.vh}`; $('iDur').textContent = fmtTime(vid.duration); $('iBytes').textContent = fmtBytes(S.file.size);
    applyPreviewSize(); vid.currentTime = Math.min(0.05, vid.duration || 0);
    updatePlayIcon();
  });
  vid.addEventListener('loadeddata', () => { dirty = true; });
  vid.addEventListener('seeked', () => { dirty = true; });
  vid.addEventListener('error', () => { if (S.url) toast('Could not decode this video in your browser', true); });
  vid.addEventListener('play', updatePlayIcon); vid.addEventListener('pause', updatePlayIcon); vid.addEventListener('ended', updatePlayIcon);

  wireDropzone($('drop'), $('fileInput'), files => loadFile(files[0]));
  $('browseBtn').onclick = e => { e.stopPropagation(); $('fileInput').click(); };
  HeliumDemo.bindDemoButton($('rfDemoBtn'), async () => loadFile(await HeliumDemo.makeVideoFile({ name: 'helium-reframe-demo.webm', durationMs: 2600 })), 'Recording demo…');
  $('replaceBtn').onclick = () => $('fileInput').click();
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => { if (e.target.closest && e.target.closest('#drop')) return; e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) loadFile(f); });

  /* ---------- transport ---------- */
  function updatePlayIcon() { $('playBtn').firstElementChild.textContent = vid.paused || vid.ended ? 'play_arrow' : 'pause'; }
  function resumeAudio() { if (vid.__ht && vid.__ht.ctx.state === 'suspended') vid.__ht.ctx.resume(); }
  function togglePlay() {
    if (!S.loaded || exporting) return;
    resumeAudio();
    if (vid.paused || vid.ended) { if (vid.ended) vid.currentTime = 0; vid.play().catch(() => {}); } else vid.pause();
  }
  function updateTransport() {
    const d = vid.duration || 0;
    if (!scrubbing && d) $('seek').value = Math.round(vid.currentTime / d * 1000);
    $('timeTxt').textContent = `${fmtTime(vid.currentTime)} / ${fmtTime(d)}`;
  }
  $('playBtn').onclick = togglePlay;
  $('backBtn').onclick = () => { if (!exporting) { vid.currentTime = Math.max(0, vid.currentTime - 5); } };
  $('fwdBtn').onclick = () => { if (!exporting) { vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 5); } };
  $('seek').addEventListener('input', e => { if (exporting) return; scrubbing = true; vid.currentTime = (e.target.value / 1000) * (vid.duration || 0); dirty = true; });
  $('seek').addEventListener('change', () => { scrubbing = false; });
  $('muteBtn').onclick = () => { vid.muted = !vid.muted; $('muteBtn').firstElementChild.textContent = vid.muted ? 'volume_off' : 'volume_up'; $('muteBtn').classList.toggle('on', vid.muted); };
  $('loopBtn').onclick = () => { vid.loop = !vid.loop; $('loopBtn').classList.toggle('on', vid.loop); };
  document.addEventListener('keydown', e => {
    if (!S.loaded || e.target.tagName === 'BUTTON' || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range') return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'ArrowLeft' && e.target.type !== 'range') { e.preventDefault(); $('backBtn').click(); }
    else if (e.key === 'ArrowRight' && e.target.type !== 'range') { e.preventDefault(); $('fwdBtn').click(); }
  });

  /* ---------- crop interaction: main preview ---------- */
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    if (!S.loaded) return;
    drag = { x: e.clientX, y: e.clientY, cx: S.crop.cx, cy: S.crop.cy, moved: 0 };
    if (S.mode === 'crop') { cv.setPointerCapture(e.pointerId); cv.classList.add('grabbing'); }
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || S.mode !== 'crop') return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    const rect = cv.getBoundingClientRect(); const r = cropRect(cv.width / cv.height);
    S.crop.cx = drag.cx - dx * (r.sw / rect.width) / S.vw;
    S.crop.cy = drag.cy - dy * (r.sh / rect.height) / S.vh;
    dirty = true;
  });
  const endDrag = e => {
    if (!drag) return; const wasClick = drag.moved < 4; drag = null; cv.classList.remove('grabbing');
    if (wasClick && e.type === 'pointerup') togglePlay();
  };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  function zoomBy(f) { S.crop.zoom = Math.max(1, Math.min(4, S.crop.zoom * f)); $('zoom').value = Math.round(S.crop.zoom * 100); $('zoomVal').textContent = Math.round(S.crop.zoom * 100) + '%'; dirty = true; }
  const wheelZoom = e => { if (S.mode !== 'crop') return; e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); };
  cv.addEventListener('wheel', wheelZoom, { passive: false });
  mm.addEventListener('wheel', wheelZoom, { passive: false });

  /* mini-map */
  let mdrag = null;
  const mmPos = e => { const r = mm.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  mm.addEventListener('pointerdown', e => {
    if (!S.loaded) return; mm.setPointerCapture(e.pointerId);
    const p = mmPos(e); const r = cropRect(cv.width / cv.height);
    const inside = p.x >= r.sx / S.vw && p.x <= (r.sx + r.sw) / S.vw && p.y >= r.sy / S.vh && p.y <= (r.sy + r.sh) / S.vh;
    mdrag = inside ? { ox: p.x - S.crop.cx, oy: p.y - S.crop.cy } : { ox: 0, oy: 0 };
    if (!inside) { S.crop.cx = p.x; S.crop.cy = p.y; }
    dirty = true;
  });
  mm.addEventListener('pointermove', e => { if (!mdrag) return; const p = mmPos(e); S.crop.cx = p.x - mdrag.ox; S.crop.cy = p.y - mdrag.oy; dirty = true; });
  mm.addEventListener('pointerup', () => { mdrag = null; }); mm.addEventListener('pointercancel', () => { mdrag = null; });

  /* ---------- settings ---------- */
  $('ratioGrid').addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b) return;
    S.ratio = b.dataset.r; [...$('ratioGrid').children].forEach(x => x.classList.toggle('active', x === b));
    S.framingPreset = null; syncFramingRow();
    applyPreviewSize();
  });
  function setMode(m) {
    S.mode = m;
    [...$('modeSeg').children].forEach(x => x.classList.toggle('active', x.dataset.m === m));
    $('grpCrop').hidden = m !== 'crop'; $('grpBlur').hidden = m !== 'blur'; $('grpSolid').hidden = m !== 'solid'; $('grpFit').hidden = m === 'crop';
    $('miniCard').hidden = m !== 'crop';
    cv.classList.toggle('crop', m === 'crop'); dirty = true; if (m === 'crop') requestAnimationFrame(fitStage);
  }
  $('modeSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setMode(b.dataset.m); S.framingPreset = null; syncFramingRow(); } });

  const FRAMING_PRESETS = {
    'blur-fill': { label: '9:16 Blur Fill', ratio: '9:16', mode: 'blur', blur: 40, dim: 25 },
    'center-crop': { label: '9:16 Center Crop', ratio: '9:16', mode: 'crop', zoom: 1, cx: .5, cy: .5 },
    'square': { label: '1:1 Square', ratio: '1:1', mode: 'crop', zoom: 1, cx: .5, cy: .5 },
    'portrait45': { label: '4:5 Portrait', ratio: '4:5', mode: 'crop', zoom: 1, cx: .5, cy: .5 },
    'cinema169': { label: '16:9 Cinema', ratio: '16:9', mode: 'crop', zoom: 1, cx: .5, cy: .5 }
  };
  function syncFramingRow() {
    document.querySelectorAll('[data-frame]').forEach(b => b.classList.toggle('on', b.dataset.frame === S.framingPreset));
  }
  function syncSettingsUI() {
    [...$('ratioGrid').children].forEach(x => x.classList.toggle('active', x.dataset.r === S.ratio));
    setMode(S.mode);
    $('zoom').value = Math.round(S.crop.zoom * 100); $('zoomVal').textContent = Math.round(S.crop.zoom * 100) + '%';
    $('blur').value = S.blur; $('blurVal').textContent = S.blur + ' px';
    $('dim').value = S.dim; $('dimVal').textContent = S.dim + '%';
    $('fitScale').value = S.fitScale; $('fitVal').textContent = S.fitScale + '%';
    $('fitY').value = S.fitY; $('fitYVal').textContent = S.fitY + '%';
    $('bgColor').value = S.color;
    $('safeChk').checked = Boolean(S.safe); $('platform').value = S.platform;
    syncFramingRow();
    drawSafe();
  }
  function applyFramingPreset(id) {
    const p = FRAMING_PRESETS[id];
    if (!p) return false;
    S.framingPreset = id;
    S.ratio = p.ratio;
    if (p.mode) S.mode = p.mode;
    if (p.zoom != null) S.crop.zoom = p.zoom;
    if (p.cx != null) S.crop.cx = p.cx;
    if (p.cy != null) S.crop.cy = p.cy;
    if (p.blur != null) S.blur = p.blur;
    if (p.dim != null) S.dim = p.dim;
    syncSettingsUI();
    applyPreviewSize();
    dirty = true;
    return true;
  }
  document.querySelectorAll('[data-frame]').forEach(btn => {
    btn.addEventListener('click', () => applyFramingPreset(btn.dataset.frame));
  });
  const bind = (id, key, valId, fmt, num = true) => {
    $(id).addEventListener('input', e => { S[key] = num ? +e.target.value : e.target.value; if (valId) $(valId).textContent = fmt(S[key]); dirty = true; });
  };
  bind('blur', 'blur', 'blurVal', v => v + ' px'); bind('dim', 'dim', 'dimVal', v => v + '%');
  bind('fitScale', 'fitScale', 'fitVal', v => v + '%'); bind('fitY', 'fitY', 'fitYVal', v => v + '%');
  bind('bgColor', 'color', null, null, false);
  $('zoom').addEventListener('input', e => { S.crop.zoom = e.target.value / 100; $('zoomVal').textContent = e.target.value + '%'; dirty = true; });
  $('centerBtn').onclick = () => { S.crop.cx = .5; S.crop.cy = .5; dirty = true; };
  $('resetCropBtn').onclick = resetCrop;
  $('oledBtn').onclick = () => { S.color = '#000000'; $('bgColor').value = '#000000'; dirty = true; };
  $('whiteBtn').onclick = () => { S.color = '#ffffff'; $('bgColor').value = '#ffffff'; dirty = true; };
  $('safeChk').onchange = e => { S.safe = e.target.checked; drawSafe(); };
  $('platform').onchange = e => { S.platform = e.target.value; drawSafe(); };
  $('qSel').onchange = applyPreviewSize;

  /* ---------- render loop ---------- */
  function loop() {
    requestAnimationFrame(loop);
    if (!S.loaded) return;
    if (!vid.paused || dirty || vid.seeking) {
      drawFrame(pctx, cv.width, cv.height);
      if (S.mode === 'crop') drawMini();
      updateTransport(); dirty = false;
    }
  }
  requestAnimationFrame(loop);
  setMode('crop');

  /* ---------- export ---------- */
  const setProg = (p, txt) => { $('progFill').style.width = (p * 100).toFixed(1) + '%'; $('progPct').textContent = Math.round(p * 100) + '%'; if (txt) $('progTxt').textContent = txt; };
  const onVis = () => { if (exporting && document.hidden) toast('Keep this tab visible while exporting for best results', true); };
  document.addEventListener('visibilitychange', onVis);

  async function doExport() {
    if (exporting || !S.loaded) return;
    const dur = vid.duration;
    if (!isFinite(dur) || dur <= 0) return toast('Video duration is unavailable', true);
    const fps = +$('fpsSel').value, short = +$('qSel').value, withAudio = $('audioChk').checked;
    const [W, H] = outSize(short);
    const mime = Rec.pickMime($('fmtSel').value);
    if (!mime) return toast('Your browser cannot record video (MediaRecorder unsupported)', true);
    const want = $('fmtSel').value;
    if ((want === 'mp4' && !/mp4/.test(mime)) || (want === 'webm' && !/webm/.test(mime))) toast(`${want.toUpperCase()} unavailable here - using ${Rec.ext(mime).toUpperCase()}`);

    const saved = { rate: vid.playbackRate, loop: vid.loop, muted: vid.muted, time: vid.currentTime, paused: vid.paused };
    exporting = true; cancelled = false;
    $('panel').classList.add('locked'); $('exportCfg').classList.add('locked');
    $('exportBtn').hidden = true; $('cancelBtn').hidden = false; $('prog').hidden = false; $('result').hidden = true;
    setProg(0, 'Preparing…');
    let ticker = null, recorder = null, A = null, blob = null;
    const chunks = [];
    try {
      vid.pause(); vid.loop = false; vid.playbackRate = 1; vid.muted = false;
      await Rec.seek(vid, 0);
      ec.width = W; ec.height = H;
      const ectx = ec.getContext('2d', { alpha: false });
      drawFrame(ectx, W, H);
      let stream = ec.captureStream(0);
      let vtrack = stream.getVideoTracks()[0];
      let manual = !!(vtrack && typeof vtrack.requestFrame === 'function');
      if (!manual) { stream.getTracks().forEach(t => t.stop()); stream = ec.captureStream(fps); vtrack = null; }
      if (withAudio) {
        try {
          A = Rec.ensureAudio(vid); await A.ctx.resume();
          A.mon.gain.value = 0; A.rec.gain.value = 1;
          A.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
        } catch (err) { console.warn('Audio capture unavailable', err); toast('Audio capture unavailable - exporting video only', true); }
      }
      const bps = Math.round(Math.min(30e6, Math.max(3e6, W * H * fps * 0.12)));
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps, audioBitsPerSecond: 192000 });
      recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise(res => { recorder.onstop = res; });
      let ended = false;
      const finishPromise = new Promise(res => {
        const done = () => { if (!ended) { ended = true; res(); } };
        vid.addEventListener('ended', done, { once: true });
        ticker = Rec.ticker(1000 / fps, () => {
          if (!exporting || ended) return;
          if (cancelled) return done();
          if (vid.paused && !vid.ended) vid.play().catch(() => {});
          drawFrame(ectx, W, H); if (manual && vtrack) vtrack.requestFrame();
          setProg(Math.min(1, vid.currentTime / dur), 'Recording…');
          if (vid.currentTime >= dur - 0.03) done();
        });
      });
      recorder.start(1000);
      if (manual && vtrack) vtrack.requestFrame();
      await vid.play();
      await finishPromise;
      drawFrame(ectx, W, H); if (manual && vtrack) vtrack.requestFrame();
      await new Promise(r => setTimeout(r, 160));
      ticker.stop(); ticker = null; vid.pause();
      if (recorder.state !== 'inactive') recorder.stop();
      await stopped;
      if (!cancelled) blob = new Blob(chunks, { type: (recorder.mimeType || mime).split(';')[0] });
    } catch (err) {
      console.error(err); toast('Export failed: ' + (err && err.message || err), true);
    } finally {
      if (ticker) ticker.stop();
      try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch {}
      vid.pause(); vid.playbackRate = saved.rate; vid.loop = saved.loop; vid.muted = saved.muted;
      if (A) A.mon.gain.value = 1;
      await Rec.seek(vid, saved.time);
      if (!saved.paused) vid.play().catch(() => {});
      exporting = false; dirty = true;
      $('panel').classList.remove('locked'); $('exportCfg').classList.remove('locked');
      $('exportBtn').hidden = false; $('cancelBtn').hidden = true; $('prog').hidden = true;
    }
    if (cancelled) return toast('Export cancelled');
    if (!blob || !blob.size) return toast('Export produced an empty file - try WebM or a lower frame rate', true);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultBlob = blob; resultUrl = URL.createObjectURL(blob);
    const base = S.file.name.replace(/\.[^.]+$/, '');
    resultName = `${base}_${S.ratio.replace(':', 'x')}.${Rec.ext(blob.type)}`;
    $('resVid').src = resultUrl; $('result').hidden = false;
    $('resInfo').textContent = `${Rec.ext(blob.type).toUpperCase()} · ${fmtBytes(blob.size)}`;
    toast('Export ready');
  }
  $('exportBtn').onclick = doExport;
  $('cancelBtn').onclick = () => { cancelled = true; };
  $('dlBtn').onclick = () => { if (resultBlob) saveBlob(resultBlob, resultName); };

  window.HeliumAI && HeliumAI.init('reframe', {
    slug: '/reframe',
    capture() {
      return {
        preset: S.framingPreset || null,
        framingPreset: S.framingPreset || null,
        quickPreset: S.framingPreset || null,
        aspect: S.ratio, ratio: S.ratio, targetRatio: S.ratio,
        fill: S.mode, fillMode: S.mode, mode: S.mode, bgMode: S.mode,
        blur: Number(S.blur), dim: Number(S.dim),
        zoom: Number(S.crop.zoom), zoomPercent: Math.round(S.crop.zoom * 100),
        panX: Number(S.crop.cx), panY: Number(S.crop.cy),
        cx: Number(S.crop.cx), cy: Number(S.crop.cy),
        safeZones: Boolean(S.safe), safeZone: Boolean(S.safe), safe: Boolean(S.safe),
        platform: S.platform,
        format: $('fmtSel').value, fmt: $('fmtSel').value,
        fps: Number($('fpsSel').value),
        quality: Number($('qSel').value), shortSide: Number($('qSel').value),
        includeAudio: $('audioChk').checked, audio: $('audioChk').checked,
        bgColor: S.color, color: S.color,
        fitScale: Number(S.fitScale), fitY: Number(S.fitY)
      };
    },
    apply(s) {
      if (!s || typeof s !== 'object') return;
      const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v)));
      const has = k => s[k] != null && Number.isFinite(Number(s[k]));
      const parseBool = v => v === true || v === 1 || v === '1' || v === 'true';
      let presetId = s.framingPreset || s.quickPreset || s.preset || s.framePreset;
      if (presetId != null) {
        let key = String(presetId).trim();
        if (!FRAMING_PRESETS[key]) {
          const slug = key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          const alias = { '9-16-blur-fill': 'blur-fill', 'blurfill': 'blur-fill', '9-16-center-crop': 'center-crop', 'centercrop': 'center-crop', '1-1-square': 'square', 'square': 'square', '4-5-portrait': 'portrait45', 'portrait': 'portrait45', '16-9-cinema': 'cinema169', 'cinema': 'cinema169' };
          key = alias[slug] || alias[slug.replace(/-/g, '')] || slug;
        }
        if (FRAMING_PRESETS[key]) applyFramingPreset(key);
      }
      const ratioRaw = s.aspect || s.ratio || s.targetRatio;
      if (ratioRaw != null && RATIOS[String(ratioRaw)]) S.ratio = String(ratioRaw);
      const fillRaw = s.fillMode || s.fill || s.bgMode || s.mode;
      if (fillRaw != null) {
        const f = String(fillRaw).trim().toLowerCase().replace(/[\s_]+/g, '-');
        if (f === 'blur' || f === 'blur-fit' || f === 'blur-fill') S.mode = 'blur';
        else if (f === 'crop' || f === 'crop-fill' || f === 'center-crop' || f === 'fill') S.mode = 'crop';
        else if (f === 'solid' || f === 'fit' || f === 'solid-fill') S.mode = 'solid';
      }
      if (has('blur')) S.blur = clampNum(s.blur, 0, 100);
      if (has('dim')) S.dim = clampNum(s.dim, 0, 80);
      if (has('zoomPercent')) S.crop.zoom = clampNum(Number(s.zoomPercent) / 100, 1, 4);
      else if (has('zoom')) { let z = Number(s.zoom); if (z > 4) z = z / 100; S.crop.zoom = clampNum(z, 1, 4); }
      const panVal = (v) => { let n = Number(v); if (Math.abs(n) > 1) n = n / 100; return n < 0 ? 0.5 + n : n; };
      if (has('panX') || has('cx') || has('centerX')) S.crop.cx = clampNum(panVal(s.panX != null ? s.panX : (s.cx != null ? s.cx : s.centerX)), 0, 1);
      if (has('panY') || has('cy') || has('centerY')) S.crop.cy = clampNum(panVal(s.panY != null ? s.panY : (s.cy != null ? s.cy : s.centerY)), 0, 1);
      if (has('fitScale')) S.fitScale = clampNum(s.fitScale, 40, 100);
      if (has('fitY')) S.fitY = clampNum(s.fitY, 0, 100);
      const colorRaw = s.bgColor || s.color || s.backgroundColor;
      if (colorRaw != null && /^#[0-9a-f]{6}$/i.test(String(colorRaw))) S.color = String(colorRaw);
      const safeRaw = s.safeZones !== undefined ? s.safeZones : (s.safeZone !== undefined ? s.safeZone : (s.safe !== undefined ? s.safe : s.showSafeZones));
      if (safeRaw !== undefined) S.safe = parseBool(safeRaw);
      if (s.platform != null) {
        const pl = String(s.platform).trim().toLowerCase();
        if (pl === 'tiktok') S.platform = 'tiktok';
        else if (pl === 'reels' || pl === 'instagram' || pl === 'instagram-reels' || pl === 'ig-reels') S.platform = 'reels';
        else if (pl === 'shorts' || pl === 'youtube' || pl === 'youtube-shorts' || pl === 'yt-shorts') S.platform = 'shorts';
      }
      const fmtRaw = s.format || s.fmt || s.outputFormat;
      if (fmtRaw != null && ['auto', 'mp4', 'webm'].indexOf(String(fmtRaw).toLowerCase()) !== -1) $('fmtSel').value = String(fmtRaw).toLowerCase();
      if (has('fps')) { const fv = String(Math.round(Number(s.fps))); if ([...$('fpsSel').options].some(o => o.value === fv)) $('fpsSel').value = fv; }
      const qRaw = s.quality !== undefined ? s.quality : s.shortSide;
      if (qRaw != null) {
        const qDigits = String(qRaw).replace(/[^0-9]/g, '');
        if (qDigits && [...$('qSel').options].some(o => o.value === qDigits)) $('qSel').value = qDigits;
      }
      const audioRaw = s.includeAudio !== undefined ? s.includeAudio : (s.audio !== undefined ? s.audio : s.withAudio);
      if (audioRaw !== undefined) $('audioChk').checked = parseBool(audioRaw);
      if (ratioRaw != null || fillRaw != null || has('zoom') || has('zoomPercent') || has('panX') || has('panY') || has('cx') || has('cy')) {
        if (!presetId) S.framingPreset = null;
      }
      syncSettingsUI();
      applyPreviewSize();
      dirty = true;
    },
    describe(s) {
      if (!s || typeof s !== 'object') return 'Reframer settings';
      const parts = [];
      const presetName = s.framingPreset || s.quickPreset || s.preset;
      if (presetName && FRAMING_PRESETS[String(presetName)]) parts.push(FRAMING_PRESETS[String(presetName)].label);
      const ratio = s.aspect || s.ratio || s.targetRatio;
      if (ratio) parts.push(String(ratio));
      const fill = s.fillMode || s.fill || s.bgMode || s.mode;
      if (fill) parts.push(String(fill === 'blur' ? 'Blur fill' : fill));
      if (s.zoom != null) parts.push(`Zoom ${Number(s.zoom) > 4 ? Math.round(Number(s.zoom)) : Math.round(Number(s.zoom) * 100)}%`);
      const safeRaw = s.safeZones !== undefined ? s.safeZones : s.safe;
      if (safeRaw != null) parts.push(safeRaw === true || safeRaw === 'true' ? `Safe zones on (${s.platform || 'Shorts'})` : 'Safe zones off');
      if (s.format || s.fmt) parts.push(`Format ${s.format || s.fmt}`);
      return parts.length ? parts.join(' | ') : 'Reframer settings';
    }
  });
})();
