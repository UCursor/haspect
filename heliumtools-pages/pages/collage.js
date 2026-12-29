(() => {
  'use strict';

  const { mountShell, toast, saveBlob, fmtTime, fmtBytes, wireDropzone } = window.HeliumShell;
  mountShell({
    activeId: 'collage',
    title: 'Video Collage',
    subtitle: 'Split-screen, stacked & 2x2 video grids'
  });

  const $ = id => document.getElementById(id);
  const cv = $('cv');
  const ctx = cv.getContext('2d', { alpha: false });
  const ec = document.createElement('canvas');
  const slotFileInput = $('slotFileInput');

  const LAYOUTS = {
    '2-h': { name: '2-Up Side-by-Side', count: 2 },
    '2-v': { name: '2-Up Stacked Vertical', count: 2 },
    '3-bento': { name: '3-Up Bento', count: 3 },
    '4-grid': { name: '4-Up 2x2 Grid', count: 4 }
  };

  const ASPECTS = {
    '16:9': [1280, 720],
    '9:16': [720, 1280],
    '1:1': [1080, 1080]
  };

  function makeEmptySlot() {
    return {
      file: null,
      url: '',
      type: null, // 'video' | 'image'
      el: null,
      width: 0,
      height: 0,
      duration: 0,
      hasAudio: false,
      muted: false,
      solo: false,
      volume: 1,
      offset: 0,
      ready: false
    };
  }

  const state = {
    layout: '2-h',
    aspect: '16:9',
    fit: 'cover',
    gap: 8,
    radius: 12,
    bg: '#000000',
    imgDur: 5,
    engine: 'realtime',
    playing: false,
    loop: true,
    masterMute: false,
    time: 0,
    slots: [makeEmptySlot(), makeEmptySlot(), makeEmptySlot(), makeEmptySlot()]
  };

  let pendingSlotIndex = -1;
  let lastTick = 0;
  let dirty = true;
  let exporting = false;
  let cancelled = false;
  let resultBlob = null;
  let resultUrl = '';
  let resultName = 'collage.webm';

  // Per-video Web Audio nodes cached once per HTMLVideoElement
  let audioCtx = null;
  const mediaNodeMap = new WeakMap();

  function getAudioGraph(videoEl) {
    if (mediaNodeMap.has(videoEl)) return mediaNodeMap.get(videoEl);
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    const src = audioCtx.createMediaElementSource(videoEl);
    const monGain = audioCtx.createGain();
    const recGain = audioCtx.createGain();
    src.connect(monGain);
    monGain.connect(audioCtx.destination);
    src.connect(recGain);
    const node = { src, monGain, recGain };
    mediaNodeMap.set(videoEl, node);
    return node;
  }

  function activeSlotCount() {
    return LAYOUTS[state.layout].count;
  }

  function getVisibleSlots() {
    return state.slots.slice(0, activeSlotCount());
  }

  function getLoadedVisibleSlots() {
    return getVisibleSlots().filter(s => s.file && s.ready);
  }

  function getAnyLoadedCount() {
    return state.slots.filter(s => s.file).length;
  }

  function getSlotEffectiveDuration(slot) {
    if (!slot || !slot.file) return 0;
    if (slot.type === 'image') return state.imgDur;
    return Math.max(0, (slot.duration || 0) - Math.max(0, slot.offset || 0));
  }

  function getTotalDuration() {
    const loaded = getLoadedVisibleSlots();
    if (!loaded.length) return 0;
    let maxVid = 0;
    let hasImg = false;
    for (const s of loaded) {
      if (s.type === 'video') maxVid = Math.max(maxVid, getSlotEffectiveDuration(s));
      else hasImg = true;
    }
    if (maxVid > 0) return maxVid;
    return hasImg ? state.imgDur : 0;
  }

  function getSlotGain(slot) {
    const vis = getVisibleSlots();
    const anySolo = vis.some(s => s.file && s.type === 'video' && s.solo);
    if (!slot.file || slot.type !== 'video') return 0;
    if (anySolo && !slot.solo) return 0;
    if (slot.muted && !slot.solo) return 0;
    return Math.max(0, Math.min(1, slot.volume));
  }

  function applyAudioGains(forExport = false) {
    const master = (forExport || state.masterMute) ? 0 : 1;
    state.slots.forEach((s, idx) => {
      if (!s.el || s.type !== 'video') return;
      const inView = idx < activeSlotCount();
      const g = inView ? getSlotGain(s) : 0;
      if (mediaNodeMap.has(s.el)) {
        const node = mediaNodeMap.get(s.el);
        s.el.muted = false;
        s.el.volume = 1;
        node.monGain.gain.value = g * master;
        node.recGain.gain.value = g;
      } else {
        s.el.muted = (master === 0 || g === 0);
        s.el.volume = Math.max(0, Math.min(1, g));
      }
    });
  }

  function getCellRects(W, H, layoutId, gap) {
    const g = Math.max(0, gap);
    if (layoutId === '2-h') {
      const cw = Math.max(2, (W - g * 3) / 2);
      const ch = Math.max(2, H - g * 2);
      return [
        { x: g, y: g, w: cw, h: ch },
        { x: g * 2 + cw, y: g, w: cw, h: ch }
      ];
    }
    if (layoutId === '2-v') {
      const cw = Math.max(2, W - g * 2);
      const ch = Math.max(2, (H - g * 3) / 2);
      return [
        { x: g, y: g, w: cw, h: ch },
        { x: g, y: g * 2 + ch, w: cw, h: ch }
      ];
    }
    if (layoutId === '3-bento') {
      const leftW = Math.max(2, Math.round((W - g * 3) * 0.56));
      const rightW = Math.max(2, (W - g * 3) - leftW);
      const fullH = Math.max(2, H - g * 2);
      const halfH = Math.max(2, (H - g * 3) / 2);
      return [
        { x: g, y: g, w: leftW, h: fullH },
        { x: g * 2 + leftW, y: g, w: rightW, h: halfH },
        { x: g * 2 + leftW, y: g * 2 + halfH, w: rightW, h: halfH }
      ];
    }
    // 4-grid
    const cw = Math.max(2, (W - g * 3) / 2);
    const ch = Math.max(2, (H - g * 3) / 2);
    return [
      { x: g, y: g, w: cw, h: ch },
      { x: g * 2 + cw, y: g, w: cw, h: ch },
      { x: g, y: g * 2 + ch, w: cw, h: ch },
      { x: g * 2 + cw, y: g * 2 + ch, w: cw, h: ch }
    ];
  }

  function roundedRectPath(c, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    if (rr === 0) {
      c.rect(x, y, w, h);
    } else {
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
    }
    c.closePath();
  }

  function drawMediaFit(c, el, sw, sh, dx, dy, dw, dh, fit) {
    if (!sw || !sh) return;
    const sa = sw / sh;
    const da = dw / dh;
    if (fit === 'cover') {
      let sx = 0, sy = 0, cw = sw, ch = sh;
      if (sa > da) {
        cw = sh * da;
        sx = (sw - cw) / 2;
      } else {
        ch = sw / da;
        sy = (sh - ch) / 2;
      }
      c.drawImage(el, sx, sy, cw, ch, dx, dy, dw, dh);
    } else {
      let rw = dw, rh = dh, rx = dx, ry = dy;
      if (sa > da) {
        rh = dw / sa;
        ry = dy + (dh - rh) / 2;
      } else {
        rw = dh * sa;
        rx = dx + (dw - rw) / 2;
      }
      c.fillStyle = '#050505';
      c.fillRect(dx, dy, dw, dh);
      c.drawImage(el, 0, 0, sw, sh, rx, ry, rw, rh);
    }
  }

  function drawComposite(c, W, H, isExport) {
    c.fillStyle = state.bg;
    c.fillRect(0, 0, W, H);
    const rects = getCellRects(W, H, state.layout, state.gap);
    const count = activeSlotCount();
    const scaleRadius = state.radius * (W / ASPECTS[state.aspect][0]);

    for (let i = 0; i < count; i++) {
      const r = rects[i];
      const slot = state.slots[i];
      c.save();
      roundedRectPath(c, r.x, r.y, r.w, r.h, scaleRadius);
      c.clip();

      if (slot && slot.file && slot.ready && slot.el) {
        const effDur = getSlotEffectiveDuration(slot);
        if (slot.type === 'image') {
          drawMediaFit(c, slot.el, slot.width, slot.height, r.x, r.y, r.w, r.h, state.fit);
        } else {
          const pastEnd = state.time > effDur + 0.05;
          if (slot.el.readyState >= 2) {
            drawMediaFit(c, slot.el, slot.width, slot.height, r.x, r.y, r.w, r.h, state.fit);
          } else {
            c.fillStyle = '#0a0a0a';
            c.fillRect(r.x, r.y, r.w, r.h);
          }
          if (pastEnd && !isExport) {
            c.fillStyle = 'rgba(0,0,0,0.45)';
            c.fillRect(r.x, r.y, r.w, r.h);
          }
        }
      } else {
        c.fillStyle = '#0c0c0c';
        c.fillRect(r.x, r.y, r.w, r.h);
        if (!isExport) {
          c.strokeStyle = 'rgba(255,255,255,0.16)';
          c.setLineDash([8, 6]);
          c.lineWidth = 2;
          roundedRectPath(c, r.x + 2, r.y + 2, Math.max(2, r.w - 4), Math.max(2, r.h - 4), Math.max(0, scaleRadius - 2));
          c.stroke();
          c.setLineDash([]);
          c.fillStyle = '#737373';
          c.font = `600 ${Math.max(14, Math.round(W * 0.018))}px Inter, system-ui, sans-serif`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`Slot ${i + 1} empty`, r.x + r.w / 2, r.y + r.h / 2);
        }
      }
      c.restore();
    }
  }

  function updateCanvasDims() {
    const [W, H] = ASPECTS[state.aspect];
    cv.width = W;
    cv.height = H;
    $('outInfo').textContent = `${W}x${H}`;
    dirty = true;
  }

  function updateTransport() {
    const total = getTotalDuration();
    $('timeTxt').textContent = `${fmtTime(state.time)} / ${fmtTime(total)}`;
    $('seek').value = total > 0 ? Math.round((state.time / total) * 1000) : 0;
    const icon = $('playBtn').querySelector('.ms');
    icon.textContent = state.playing ? 'pause' : 'play_arrow';
    $('masterMuteBtn').querySelector('.ms').textContent = state.masterMute ? 'volume_off' : 'volume_up';
    $('loopBtn').classList.toggle('btn-primary', false);
    $('loopBtn').style.opacity = state.loop ? '1' : '0.45';
  }

  function seekVideoSafe(v, target) {
    return new Promise(resolve => {
      if (!isFinite(target)) return resolve();
      const clamped = Math.max(0, Math.min(Math.max(0, (v.duration || 0) - 0.02), target));
      if (Math.abs(v.currentTime - clamped) < 0.04) return resolve();
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        v.removeEventListener('seeked', finish);
        resolve();
      };
      v.addEventListener('seeked', finish, { once: true });
      setTimeout(finish, 450);
      try { v.currentTime = clamped; } catch { finish(); }
    });
  }

  function syncVideosToTime(t, forceSeek = false) {
    const count = activeSlotCount();
    state.slots.forEach((s, idx) => {
      if (!s.el || s.type !== 'video' || !s.ready) return;
      if (idx >= count) {
        if (!s.el.paused) s.el.pause();
        return;
      }
      const target = Math.max(0, (s.offset || 0) + t);
      const maxT = Math.max(0, (s.duration || 0) - 0.02);
      const clamped = Math.min(maxT, target);
      const shouldEnd = target >= maxT;

      if (shouldEnd) {
        if (!s.el.paused) s.el.pause();
        if (forceSeek && Math.abs(s.el.currentTime - maxT) > 0.1) {
          try { s.el.currentTime = maxT; } catch {}
        }
        return;
      }

      if (forceSeek || Math.abs(s.el.currentTime - clamped) > (state.playing ? 0.28 : 0.05)) {
        try { s.el.currentTime = clamped; } catch {}
      }

      if (state.playing && !exporting) {
        if (s.el.paused) s.el.play().catch(() => {});
      } else if (!exporting) {
        if (!s.el.paused) s.el.pause();
      }
    });
  }

  function setPlaying(next) {
    const total = getTotalDuration();
    if (next && total <= 0) return;
    if (next && state.time >= total - 0.05) state.time = 0;
    state.playing = next;
    lastTick = performance.now();
    if (audioCtx && audioCtx.state === 'suspended' && next) {
      audioCtx.resume().catch(() => {});
    }
    applyAudioGains(false);
    syncVideosToTime(state.time, false);
    if (!next) {
      state.slots.forEach(s => { if (s.el && s.type === 'video') s.el.pause(); });
    }
    updateTransport();
    dirty = true;
  }

  function loadFileIntoSlot(file, index) {
    if (!file) return;
    const isVid = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v|avi)$/i.test(file.name);
    const isImg = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
    if (!isVid && !isImg) return toast('Unsupported file type. Use video or image files.', true);

    const prev = state.slots[index];
    if (prev && prev.url) URL.revokeObjectURL(prev.url);
    if (prev && prev.el && prev.type === 'video') prev.el.pause();

    const slot = makeEmptySlot();
    slot.file = file;
    slot.url = URL.createObjectURL(file);
    slot.type = isVid ? 'video' : 'image';
    state.slots[index] = slot;

    if (isVid) {
      const v = document.createElement('video');
      v.src = slot.url;
      v.preload = 'auto';
      v.playsInline = true;
      v.crossOrigin = 'anonymous';
      slot.el = v;
      v.addEventListener('loadedmetadata', () => {
        slot.width = v.videoWidth || 1280;
        slot.height = v.videoHeight || 720;
        slot.duration = isFinite(v.duration) ? v.duration : 0;
        slot.ready = true;
        v.currentTime = Math.min(0.01, slot.duration);
        refreshUI();
        dirty = true;
      }, { once: true });
      v.addEventListener('seeked', () => { dirty = true; });
      v.addEventListener('error', () => {
        toast(`Could not decode ${file.name}`, true);
        clearSlot(index);
      }, { once: true });
    } else {
      const img = new Image();
      img.onload = () => {
        slot.width = img.naturalWidth || 1280;
        slot.height = img.naturalHeight || 720;
        slot.duration = state.imgDur;
        slot.ready = true;
        refreshUI();
        dirty = true;
      };
      img.onerror = () => {
        toast(`Could not read image ${file.name}`, true);
        clearSlot(index);
      };
      img.src = slot.url;
      slot.el = img;
    }

    refreshUI();
  }

  function handleIncomingFiles(files, targetIdx = -1) {
    if (!files || !files.length) return;
    if (targetIdx >= 0 && targetIdx < 4) {
      loadFileIntoSlot(files[0], targetIdx);
      return;
    }
    let idx = 0;
    for (const f of files) {
      while (idx < 4 && state.slots[idx].file) idx++;
      if (idx >= 4) {
        toast('Maximum 4 clips reached');
        break;
      }
      loadFileIntoSlot(f, idx);
      idx++;
    }
    const totalLoaded = getAnyLoadedCount();
    if (totalLoaded >= 4 && state.layout !== '4-grid') {
      setLayout('4-grid');
    } else if (totalLoaded === 3 && activeSlotCount() < 3) {
      setLayout('3-bento');
    }
  }

  function clearSlot(idx) {
    const s = state.slots[idx];
    if (s && s.el && s.type === 'video') s.el.pause();
    if (s && s.url) URL.revokeObjectURL(s.url);
    state.slots[idx] = makeEmptySlot();
    if (getLoadedVisibleSlots().length === 0) {
      setPlaying(false);
      state.time = 0;
    }
    refreshUI();
    dirty = true;
  }

  function swapSlots(a, b) {
    if (a < 0 || b < 0 || a >= activeSlotCount() || b >= activeSlotCount()) return;
    const tmp = state.slots[a];
    state.slots[a] = state.slots[b];
    state.slots[b] = tmp;
    applyAudioGains(false);
    syncVideosToTime(state.time, true);
    refreshUI();
    dirty = true;
  }

  function renderSlots() {
    const host = $('slotList');
    const count = activeSlotCount();
    host.innerHTML = '';

    let activeLoaded = 0;
    for (let i = 0; i < count; i++) {
      const s = state.slots[i];
      if (s.file) activeLoaded++;
      const card = document.createElement('div');
      card.className = 'vc-slot';
      card.dataset.idx = String(i);

      const nameText = s.file ? s.file.name : `Empty slot ${i + 1}`;
      const head = document.createElement('div');
      head.className = 'vc-slot-head';
      head.innerHTML = `
        <div class="vc-slot-title">
          <span class="vc-slot-num">${i + 1}</span>
          <span class="vc-slot-name ${s.file ? '' : 'empty'}" title="${nameText.replace(/"/g, '&quot;')}">${nameText}</span>
        </div>
        <div class="vc-slot-actions">
          <button type="button" class="vc-mini-btn" data-act="prev" title="Swap earlier" ${i === 0 ? 'disabled' : ''}><span class="ms sm">arrow_back</span></button>
          <button type="button" class="vc-mini-btn" data-act="next" title="Swap later" ${i === count - 1 ? 'disabled' : ''}><span class="ms sm">arrow_forward</span></button>
          <button type="button" class="vc-mini-btn" data-act="pick" title="Replace clip"><span class="ms sm">upload_file</span></button>
          ${s.file ? `<button type="button" class="vc-mini-btn" data-act="remove" title="Remove clip"><span class="ms sm">close</span></button>` : ''}
        </div>
      `;
      card.appendChild(head);

      if (!s.file) {
        const empty = document.createElement('div');
        empty.className = 'vc-slot-empty';
        empty.innerHTML = `<span class="ms">add_circle</span><span>Drop or click to load clip</span>`;
        empty.onclick = () => { pendingSlotIndex = i; slotFileInput.click(); };
        card.appendChild(empty);
      } else {
        const meta = document.createElement('div');
        meta.className = 'vc-slot-meta';
        const kindLabel = s.type === 'image' ? 'IMAGE' : 'VIDEO';
        const dimLabel = s.ready ? `${s.width}x${s.height}` : 'Loading...';
        const durLabel = s.type === 'video' ? fmtTime(s.duration) : `${state.imgDur}s`;
        meta.innerHTML = `<span>${kindLabel} / ${dimLabel}</span><span>${durLabel}</span>`;
        card.appendChild(meta);

        if (s.type === 'video') {
          const audRow = document.createElement('div');
          audRow.className = 'vc-slot-ctrl';
          audRow.innerHTML = `
            <button type="button" class="vc-chip-btn ${s.muted ? 'on' : ''}" data-act="mute" title="Mute slot">M</button>
            <button type="button" class="vc-chip-btn solo ${s.solo ? 'on' : ''}" data-act="solo" title="Solo slot">S</button>
            <input class="ht-range" type="range" min="0" max="100" step="1" value="${Math.round(s.volume * 100)}" data-act="vol" aria-label="Slot ${i + 1} volume" />
            <span class="vc-val" style="font-size:10.5px;min-width:30px;text-align:right">${Math.round(s.volume * 100)}%</span>
          `;
          card.appendChild(audRow);

          const offRow = document.createElement('div');
          offRow.className = 'vc-offset-row';
          offRow.innerHTML = `
            <span>Start offset</span>
            <input type="number" min="0" max="${Math.max(0, (s.duration || 0) - 0.1).toFixed(1)}" step="0.1" value="${s.offset.toFixed(1)}" data-act="offset" aria-label="Slot ${i + 1} start offset seconds" />
            <span style="color:var(--muted)">sec</span>
          `;
          card.appendChild(offRow);
        }
      }

      // Wire buttons inside slot
      card.querySelectorAll('[data-act]').forEach(el => {
        const act = el.dataset.act;
        if (act === 'prev') el.onclick = () => swapSlots(i, i - 1);
        else if (act === 'next') el.onclick = () => swapSlots(i, i + 1);
        else if (act === 'pick') el.onclick = () => { pendingSlotIndex = i; slotFileInput.click(); };
        else if (act === 'remove') el.onclick = () => clearSlot(i);
        else if (act === 'mute') el.onclick = () => {
          s.muted = !s.muted;
          if (s.muted && s.solo) s.solo = false;
          applyAudioGains(false);
          renderSlots();
        };
        else if (act === 'solo') el.onclick = () => {
          s.solo = !s.solo;
          if (s.solo) s.muted = false;
          applyAudioGains(false);
          renderSlots();
        };
        else if (act === 'vol') el.oninput = e => {
          s.volume = Number(e.target.value) / 100;
          if (s.volume > 0 && s.muted) s.muted = false;
          const label = e.target.nextElementSibling;
          if (label) label.textContent = `${e.target.value}%`;
          applyAudioGains(false);
        };
        else if (act === 'offset') el.onchange = e => {
          const maxOff = Math.max(0, (s.duration || 0) - 0.2);
          s.offset = Math.max(0, Math.min(maxOff, Number(e.target.value) || 0));
          e.target.value = s.offset.toFixed(1);
          const total = getTotalDuration();
          if (state.time > total) state.time = 0;
          syncVideosToTime(state.time, true);
          updateTransport();
          dirty = true;
        };
      });

      // Drag and drop directly onto slot
      let depth = 0;
      card.addEventListener('dragenter', e => { e.preventDefault(); depth++; card.classList.add('drag'); });
      card.addEventListener('dragover', e => e.preventDefault());
      card.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) card.classList.remove('drag'); });
      card.addEventListener('drop', e => {
        e.preventDefault();
        depth = 0;
        card.classList.remove('drag');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          handleIncomingFiles(Array.from(e.dataTransfer.files), i);
        }
      });

      host.appendChild(card);
    }

    $('slotCountPill').textContent = `${activeLoaded} / ${count} active`;
  }

  function refreshUI() {
    const anyLoaded = getAnyLoadedCount() > 0;
    $('drop').hidden = anyLoaded;
    $('editor').hidden = !anyLoaded;
    $('exportBtn').disabled = getLoadedVisibleSlots().length < 1;
    renderSlots();
    updateTransport();
    applyAudioGains(false);
  }

  function setLayout(id) {
    state.layout = id;
    document.querySelectorAll('#layoutGrid .vc-layout-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.layout === id);
    });
    if (id === '2-v' && state.aspect === '16:9') setAspect('9:16');
    syncVideosToTime(state.time, false);
    refreshUI();
    dirty = true;
  }

  function setAspect(id) {
    state.aspect = id;
    document.querySelectorAll('#aspectGrid .vc-opt').forEach(b => {
      b.classList.toggle('active', b.dataset.aspect === id);
    });
    updateCanvasDims();
  }

  // Wire dropzones and pickers
  wireDropzone($('drop'), $('mainInput'), files => handleIncomingFiles(files));
  $('browseBtn').onclick = e => { e.stopPropagation(); $('mainInput').click(); };
  HeliumDemo.bindDemoButton($('vcDemoBtn'), async () => { const a = await HeliumDemo.makeVideoFile({ name: 'helium-collage-a.webm', variant: 0, durationMs: 2200 }); const b = await HeliumDemo.makeVideoFile({ name: 'helium-collage-b.webm', variant: 1, durationMs: 2200 }); handleIncomingFiles([a, b]); }, 'Recording demo…');
  $('addMoreBtn').onclick = () => {
    const idx = state.slots.slice(0, activeSlotCount()).findIndex(s => !s.file);
    if (idx === -1) {
      if (activeSlotCount() < 4) {
        const nextLayout = activeSlotCount() === 2 ? '3-bento' : '4-grid';
        setLayout(nextLayout);
        pendingSlotIndex = activeSlotCount() - 1;
      } else {
        return toast('All 4 slots are full. Replace or remove a clip first.');
      }
    } else {
      pendingSlotIndex = idx;
    }
    slotFileInput.click();
  };
  slotFileInput.addEventListener('change', () => {
    if (slotFileInput.files && slotFileInput.files.length) {
      handleIncomingFiles(Array.from(slotFileInput.files), pendingSlotIndex);
    }
    slotFileInput.value = '';
    pendingSlotIndex = -1;
  });

  // Wire controls
  $('layoutGrid').addEventListener('click', e => {
    const b = e.target.closest('.vc-layout-btn');
    if (b) setLayout(b.dataset.layout);
  });
  $('aspectGrid').addEventListener('click', e => {
    const b = e.target.closest('.vc-opt');
    if (b) setAspect(b.dataset.aspect);
  });
  $('fitSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.fit = b.dataset.fit;
    [...$('fitSeg').children].forEach(x => x.classList.toggle('active', x === b));
    dirty = true;
  });
  $('gapRange').oninput = e => {
    state.gap = Number(e.target.value);
    $('gapVal').textContent = `${state.gap} px`;
    dirty = true;
  };
  $('radiusRange').oninput = e => {
    state.radius = Number(e.target.value);
    $('radiusVal').textContent = `${state.radius} px`;
    dirty = true;
  };
  $('imgDurRange').oninput = e => {
    state.imgDur = Number(e.target.value);
    $('imgDurVal').textContent = `${state.imgDur} s`;
    updateTransport();
    renderSlots();
    dirty = true;
  };
  function setBg(hex) {
    state.bg = hex;
    $('bgColor').value = hex;
    $('bgHex').textContent = hex.toUpperCase();
    document.querySelectorAll('.vc-swatch').forEach(sw => {
      sw.classList.toggle('active', sw.dataset.bg.toLowerCase() === hex.toLowerCase());
    });
    dirty = true;
  }
  $('bgColor').oninput = e => setBg(e.target.value);
  document.querySelectorAll('.vc-swatch').forEach(sw => {
    sw.onclick = () => setBg(sw.dataset.bg);
  });

  $('engineSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.engine = b.dataset.engine;
    [...$('engineSeg').children].forEach(x => x.classList.toggle('active', x === b));
    $('engineNote').textContent = state.engine === 'ffmpeg'
      ? 'FFmpeg.wasm loads lazily (~30 MB, cached locally) and renders H.264 MP4 using hstack/vstack/xstack + amix. Sharp edges apply on FFmpeg filter export.'
      : 'Fast WebM captures the live canvas with rounded corners and real-time Web Audio mixing. Switch to FFmpeg MP4 for H.264 output using hstack/vstack/xstack + amix.';
  });

  // Transport controls
  $('playBtn').onclick = () => setPlaying(!state.playing);
  cv.onclick = () => { if (getLoadedVisibleSlots().length) setPlaying(!state.playing); };
  $('backBtn').onclick = () => {
    state.time = Math.max(0, state.time - 5);
    syncVideosToTime(state.time, true);
    updateTransport();
    dirty = true;
  };
  $('fwdBtn').onclick = () => {
    state.time = Math.min(getTotalDuration(), state.time + 5);
    syncVideosToTime(state.time, true);
    updateTransport();
    dirty = true;
  };
  $('seek').oninput = e => {
    const total = getTotalDuration();
    state.time = (Number(e.target.value) / 1000) * total;
    syncVideosToTime(state.time, true);
    updateTransport();
    dirty = true;
  };
  $('masterMuteBtn').onclick = () => {
    state.masterMute = !state.masterMute;
    applyAudioGains(false);
    updateTransport();
  };
  $('loopBtn').onclick = () => {
    state.loop = !state.loop;
    updateTransport();
  };
  document.addEventListener('keydown', e => {
    if (exporting || e.target.matches('input, select, textarea, button')) return;
    if (e.code === 'Space' && getLoadedVisibleSlots().length) {
      e.preventDefault();
      setPlaying(!state.playing);
    }
  });

  // Animation loop
  function frame(now) {
    requestAnimationFrame(frame);
    if (exporting) return;
    const total = getTotalDuration();
    if (state.playing && total > 0) {
      const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
      lastTick = now;
      state.time += dt;
      if (state.time >= total) {
        if (state.loop) {
          state.time = 0;
          syncVideosToTime(0, true);
        } else {
          state.time = total;
          setPlaying(false);
        }
      } else {
        syncVideosToTime(state.time, false);
      }
      dirty = true;
      updateTransport();
    } else {
      lastTick = now;
    }

    if (dirty && getAnyLoadedCount() > 0) {
      drawComposite(ctx, cv.width, cv.height, false);
      dirty = false;
    }
  }
  requestAnimationFrame(frame);

  function setProg(p, txt) {
    $('progFill').style.width = `${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%`;
    $('progPct').textContent = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
    if (txt) $('progTxt').textContent = txt;
  }

  function pickWebmMime() {
    const candidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    for (const m of candidates) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
    }
    return '';
  }

  function showResult(blob, name) {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultBlob = blob;
    resultUrl = URL.createObjectURL(blob);
    resultName = name;
    $('resVid').src = resultUrl;
    $('result').hidden = false;
    const ext = (name.split('.').pop() || 'MP4').toUpperCase();
    $('resInfo').textContent = `${ext} / ${fmtBytes(blob.size)}`;
    toast('Collage export ready');
  }

  async function exportRealtime() {
    const [W, H] = ASPECTS[state.aspect];
    const fps = Number($('fpsSel').value) || 30;
    const wantAudio = $('audioSel').value === 'mix';
    const total = getTotalDuration();
    if (total <= 0) return toast('Add at least one clip first', true);

    const mime = pickWebmMime();
    if (!mime) return toast('MediaRecorder WebM is not supported in this browser', true);

    setPlaying(false);
    ec.width = W;
    ec.height = H;
    const ectx = ec.getContext('2d', { alpha: false });

    const vis = getVisibleSlots();
    await Promise.all(vis.map(s => (s.type === 'video' && s.el && s.ready) ? seekVideoSafe(s.el, s.offset || 0) : Promise.resolve()));
    state.time = 0;
    drawComposite(ectx, W, H, true);

    const stream = ec.captureStream(fps);
    let mixDest = null;
    if (wantAudio) {
      const videoSlots = vis.filter(s => s.file && s.type === 'video' && s.ready && getSlotGain(s) > 0);
      if (videoSlots.length > 0) {
        try {
          if (!audioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AC();
          }
          await audioCtx.resume();
          mixDest = audioCtx.createMediaStreamDestination();
          videoSlots.forEach(s => {
            const node = getAudioGraph(s.el);
            if (node) node.recGain.connect(mixDest);
          });
          applyAudioGains(true);
          mixDest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
        } catch (err) {
          console.warn('Audio mixing unavailable', err);
          toast('Audio mixing unavailable, exporting video only', true);
        }
      }
    }

    const bps = Math.round(Math.min(18e6, Math.max(4e6, W * H * fps * 0.14)));
    const chunks = [];
    let recorder = null;
    let timer = null;
    try {
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps, audioBitsPerSecond: 192000 });
      recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise(res => { recorder.onstop = res; });

      recorder.start(500);
      vis.forEach(s => {
        if (s.type === 'video' && s.el && s.ready) {
          s.el.play().catch(() => {});
        }
      });

      const t0 = performance.now();
      await new Promise(resolve => {
        timer = setInterval(() => {
          if (cancelled) { clearInterval(timer); timer = null; return resolve(); }
          const elapsed = (performance.now() - t0) / 1000;
          state.time = Math.min(total, elapsed);
          vis.forEach(s => {
            if (s.type === 'video' && s.el && s.ready) {
              const eff = getSlotEffectiveDuration(s);
              if (elapsed >= eff && !s.el.paused) s.el.pause();
            }
          });
          drawComposite(ectx, W, H, true);
          setProg(elapsed / total, `Recording ${fmtTime(Math.min(elapsed, total))} / ${fmtTime(total)}...`);
          if (elapsed >= total) {
            clearInterval(timer);
            timer = null;
            resolve();
          }
        }, Math.round(1000 / fps));
      });

      vis.forEach(s => { if (s.type === 'video' && s.el) s.el.pause(); });
      if (recorder.state !== 'inactive') recorder.stop();
      await stopped;

      if (cancelled) return null;
      const blob = new Blob(chunks, { type: (recorder.mimeType || mime).split(';')[0] });
      return { blob, name: `helium-collage-${state.aspect.replace(':', 'x')}.webm` };
    } finally {
      if (timer) clearInterval(timer);
      vis.forEach(s => { if (s.type === 'video' && s.el) s.el.pause(); });
      try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch {}
      if (mixDest) {
        vis.forEach(s => {
          if (s.type === 'video' && s.el && mediaNodeMap.has(s.el)) {
            try { mediaNodeMap.get(s.el).recGain.disconnect(mixDest); } catch {}
          }
        });
      }
      applyAudioGains(false);
    }
  }

  let activeProbeCb = null;
  function attachProbeListener(ff) {
    if (ff.__htProbeAttached) return;
    ff.__htProbeAttached = true;
    ff.on('log', ({ message }) => {
      if (activeProbeCb) activeProbeCb(message);
    });
  }

  async function probeHasAudio(ff, filename) {
    attachProbeListener(ff);
    let found = false;
    activeProbeCb = msg => {
      if (/Stream #\d+:\d+.*Audio:/i.test(msg)) found = true;
    };
    try {
      await ff.exec(['-i', filename, '-t', '0.1', '-f', 'null', '-']);
    } catch {}
    activeProbeCb = null;
    return found;
  }

  async function exportFFmpeg() {
    const [W, H] = ASPECTS[state.aspect];
    const fps = Number($('fpsSel').value) || 30;
    const wantAudio = $('audioSel').value === 'mix';
    const total = getTotalDuration();
    if (total <= 0) return toast('Add at least one clip first', true);

    setProg(0.02, 'Loading FFmpeg.wasm...');
    const ff = await window.HeliumFFmpeg.getFFmpeg({
      onStatus: msg => setProg(0.05, msg),
      onProgress: p => setProg(0.1 + p * 0.85, `Encoding MP4 (${Math.round(p * 100)}%)...`)
    });
    if (cancelled) return null;

    const vis = getVisibleSlots();
    const count = vis.length;
    const rects = getCellRects(W, H, state.layout, state.gap);
    const args = [];
    const written = [];
    const bgHex = state.bg.replace('#', '0x');
    const filterParts = [];
    const audioInputs = [];

    // Write inputs
    for (let i = 0; i < count; i++) {
      const s = vis[i];
      if (!s.file || !s.ready) {
        // Generate color filler source matching cell dimensions
        const rw = Math.max(2, Math.round(rects[i].w / 2) * 2);
        const rh = Math.max(2, Math.round(rects[i].h / 2) * 2);
        args.push('-f', 'lavfi', '-t', total.toFixed(3), '-i', `color=c=#0c0c0c:s=${rw}x${rh}:r=${fps}`);
      } else {
        const ext = window.HeliumFFmpeg.extOf(s.file.name, s.type === 'image' ? 'png' : 'mp4');
        const fname = `in_${i}.${ext}`;
        await window.HeliumFFmpeg.writeFile(ff, fname, s.file);
        written.push(fname);
        if (s.type === 'image') {
          args.push('-loop', '1', '-t', total.toFixed(3), '-i', fname);
        } else {
          if (s.offset > 0) args.push('-ss', s.offset.toFixed(3));
          args.push('-t', total.toFixed(3), '-i', fname);
          if (wantAudio && getSlotGain(s) > 0) {
            const hasAud = await probeHasAudio(ff, fname);
            if (hasAud) audioInputs.push({ idx: i, gain: getSlotGain(s) });
          }
        }
      }
      if (cancelled) break;
    }

    if (cancelled) {
      for (const f of written) await window.HeliumFFmpeg.safeDelete(ff, f);
      return null;
    }

    // Build video filter using hstack / vstack (when gap is 0) or xstack (with exact layout & fill color)
    const even = v => Math.max(2, Math.round(v / 2) * 2);
    for (let i = 0; i < count; i++) {
      const rw = even(rects[i].w);
      const rh = even(rects[i].h);
      if (state.fit === 'cover') {
        filterParts.push(`[${i}:v]fps=${fps},scale=${rw}:${rh}:force_original_aspect_ratio=increase,crop=${rw}:${rh},setsar=1[v${i}]`);
      } else {
        filterParts.push(`[${i}:v]fps=${fps},scale=${rw}:${rh}:force_original_aspect_ratio=decrease,pad=${rw}:${rh}:(ow-iw)/2:(oh-ih)/2:color=#050505,setsar=1[v${i}]`);
      }
    }

    if (state.gap === 0 && state.layout === '2-h') {
      filterParts.push(`[v0][v1]hstack=inputs=2,format=yuv420p[vout]`);
    } else if (state.gap === 0 && state.layout === '2-v') {
      filterParts.push(`[v0][v1]vstack=inputs=2,format=yuv420p[vout]`);
    } else {
      const layoutExpr = rects.map(r => `${Math.round(r.x)}_${Math.round(r.y)}`).join('|');
      const labels = rects.map((_, i) => `[v${i}]`).join('');
      const baseIdx = count;
      args.push('-f', 'lavfi', '-t', total.toFixed(3), '-i', `color=c=${bgHex}:s=${W}x${H}:r=${fps}`);
      filterParts.push(`${labels}xstack=inputs=${count}:layout=${layoutExpr}:fill=${bgHex}[stack]`);
      filterParts.push(`[${baseIdx}:v][stack]overlay=0:0:shortest=1,format=yuv420p[vout]`);
    }

    // Audio mix filter
    let mapAudio = false;
    if (audioInputs.length === 1) {
      const a = audioInputs[0];
      filterParts.push(`[${a.idx}:a]volume=${a.gain.toFixed(3)},apad[aout]`);
      mapAudio = true;
    } else if (audioInputs.length > 1) {
      const alabels = [];
      audioInputs.forEach((a, k) => {
        filterParts.push(`[${a.idx}:a]volume=${a.gain.toFixed(3)}[a${k}]`);
        alabels.push(`[a${k}]`);
      });
      filterParts.push(`${alabels.join('')}amix=inputs=${audioInputs.length}:duration=longest:dropout_transition=2:normalize=0[aout]`);
      mapAudio = true;
    }

    const outName = 'collage_out.mp4';
    const cmd = [
      ...args,
      '-filter_complex', filterParts.join(';'),
      '-map', '[vout]'
    ];
    if (mapAudio) {
      cmd.push('-map', '[aout]', '-c:a', 'aac', '-b:a', '192k');
    } else {
      cmd.push('-an');
    }
    cmd.push(
      '-t', total.toFixed(3),
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '22',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outName
    );

    setProg(0.12, 'Compositing with FFmpeg.wasm...');
    await ff.exec(cmd);
    const data = await ff.readFile(outName);
    await window.HeliumFFmpeg.safeDelete(ff, outName);
    for (const f of written) await window.HeliumFFmpeg.safeDelete(ff, f);

    if (cancelled) return null;
    const blob = new Blob([data.buffer], { type: 'video/mp4' });
    return { blob, name: `helium-collage-${state.aspect.replace(':', 'x')}.mp4` };
  }

  async function doExport() {
    if (exporting || getLoadedVisibleSlots().length < 1) return;
    exporting = true;
    cancelled = false;
    setPlaying(false);
    $('panel').classList.add('vc-locked');
    $('exportCfg').classList.add('vc-locked');
    $('exportBtn').hidden = true;
    $('cancelBtn').hidden = false;
    $('prog').hidden = false;
    $('result').hidden = true;
    setProg(0, 'Preparing export...');

    try {
      const out = state.engine === 'ffmpeg' ? await exportFFmpeg() : await exportRealtime();
      if (cancelled) {
        toast('Export cancelled');
      } else if (out && out.blob && out.blob.size > 0) {
        showResult(out.blob, out.name);
      } else {
        toast('Export returned an empty file', true);
      }
    } catch (err) {
      console.error(err);
      toast('Export failed: ' + (err && err.message ? err.message : String(err)), true);
    } finally {
      exporting = false;
      $('panel').classList.remove('vc-locked');
      $('exportCfg').classList.remove('vc-locked');
      $('exportBtn').hidden = false;
      $('cancelBtn').hidden = true;
      $('prog').hidden = true;
      syncVideosToTime(state.time, true);
      dirty = true;
    }
  }

  $('exportBtn').onclick = doExport;
  $('cancelBtn').onclick = () => {
    cancelled = true;
    $('progTxt').textContent = 'Cancelling...';
  };
  $('dlBtn').onclick = () => {
    if (resultBlob) saveBlob(resultBlob, resultName);
  };

  updateCanvasDims();
  refreshUI();

  if (window.HeliumAI) {
    window.HeliumAI.init('collage', {
      slug: '/collage',
      apply(cfg) {
        if (!cfg || typeof cfg !== 'object') return;
        const layoutAlias = { 'grid-2x2': '4-grid', '2x2': '4-grid', 'side-by-side': '2-h', 'stacked': '2-v', 'bento': '3-bento' };
        const lay = layoutAlias[cfg.layout] || cfg.layout;
        if (lay && LAYOUTS[lay]) setLayout(lay);
        if (cfg.aspect && ASPECTS[cfg.aspect]) setAspect(cfg.aspect);
        if (cfg.fit === 'cover' || cfg.fit === 'contain') {
          state.fit = cfg.fit;
          [...$('fitSeg').children].forEach(x => x.classList.toggle('active', x.dataset.fit === cfg.fit));
        }
        const gVal = cfg.gap ?? cfg.gapPx;
        if (gVal != null && isFinite(Number(gVal))) {
          state.gap = Math.max(0, Math.min(48, Math.round(Number(gVal))));
          $('gapRange').value = String(state.gap);
          $('gapVal').textContent = `${state.gap} px`;
        }
        const rVal = cfg.radius ?? cfg.borderRadius;
        if (rVal != null && isFinite(Number(rVal))) {
          state.radius = Math.max(0, Math.min(64, Math.round(Number(rVal))));
          $('radiusRange').value = String(state.radius);
          $('radiusVal').textContent = `${state.radius} px`;
        }
        if (typeof cfg.bg === 'string' && /^#[0-9a-f]{6}$/i.test(cfg.bg)) {
          setBg(cfg.bg);
        }
        if (cfg.imgDur != null && isFinite(Number(cfg.imgDur))) {
          state.imgDur = Math.max(1, Math.min(30, Number(cfg.imgDur)));
          $('imgDurRange').value = String(state.imgDur);
          $('imgDurVal').textContent = `${state.imgDur} s`;
        }
        if (cfg.engine === 'realtime' || cfg.engine === 'ffmpeg') {
          state.engine = cfg.engine;
          [...$('engineSeg').children].forEach(x => x.classList.toggle('active', x.dataset.engine === cfg.engine));
        }
        if (typeof cfg.loop === 'boolean') state.loop = cfg.loop;
        updateCanvasDims();
        refreshUI();
        dirty = true;
      },
      capture() {
        return {
          layout: state.layout,
          aspect: state.aspect,
          fit: state.fit,
          gap: state.gap,
          radius: state.radius,
          bg: state.bg,
          imgDur: state.imgDur,
          engine: state.engine,
          loop: state.loop
        };
      },
      describe(s) {
        return `Video Collage (${s.layout}, ${s.aspect}, fit ${s.fit}, gap ${s.gap}px, radius ${s.radius}px, bg ${s.bg})`;
      }
    });
  }
})();
