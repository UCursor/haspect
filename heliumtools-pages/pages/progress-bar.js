(() => {
  'use strict';

  const { mountShell, toast, saveBlob, fmtTime, fmtBytes, wireDropzone } = window.HeliumShell;
  mountShell({
    activeId: 'progress-bar',
    title: 'Progress Bar',
    subtitle: 'Retention bars for Shorts & YouTube'
  });

  const $ = id => document.getElementById(id);
  const cv = $('cv');
  const ctx = cv.getContext('2d', { alpha: true });
  const ec = document.createElement('canvas');

  const vid = document.createElement('video');
  vid.preload = 'auto';
  vid.playsInline = true;
  vid.crossOrigin = 'anonymous';
  vid.loop = true;

  const state = {
    file: null,
    url: '',
    vw: 1920,
    vh: 1080,
    duration: 10,
    loaded: false,
    bgMode: 'nobg',
    simTime: 3.5,
    simPlaying: false,
    simLastTs: 0,
    style: 'solid',
    chapMode: 'auto',
    chapCount: 4,
    chapBreaks: '',
    position: 'bottom',
    height: 8,
    inset: 0,
    radius: 4,
    trackOp: 0.28,
    color1: '#ffffff',
    color2: '#f59e0b',
    ease: 'linear',
    pill: 'none',
    engine: 'realtime',
    loop: true,
    muted: false,
    pillText: '',
    pillFontName: 'JetBrains Mono',
    pillFontStack: '"JetBrains Mono", ui-monospace, monospace'
  };

  let dirty = true;
  let exporting = false;
  let cancelled = false;
  let resultBlob = null;
  let resultUrl = '';
  let resultName = 'video-progress.webm';
  let audioCtx = null;
  let audioSrc = null;
  let monGain = null;
  let recGain = null;

  function ensureAudio() {
    if (audioCtx) return { ctx: audioCtx, monGain, recGain };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
    audioSrc = audioCtx.createMediaElementSource(vid);
    monGain = audioCtx.createGain();
    recGain = audioCtx.createGain();
    audioSrc.connect(monGain);
    monGain.connect(audioCtx.destination);
    audioSrc.connect(recGain);
    return { ctx: audioCtx, monGain, recGain };
  }

  function applyEase(t) {
    const x = Math.max(0, Math.min(1, t));
    if (state.ease === 'fast-start') {
      // Retention hook curve: fast start that eases toward completion
      return 1 - Math.pow(1 - x, 2.35);
    }
    return x;
  }

  function formatCompact(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  function parseChapterFractions(duration) {
    if (duration <= 0) return [];
    if (state.chapMode === 'auto') {
      const n = Math.max(2, Math.min(12, state.chapCount));
      const arr = [];
      for (let i = 1; i < n; i++) arr.push(i / n);
      return arr;
    }
    const raw = (state.chapBreaks || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);
    const fracs = [];
    for (const tok of raw) {
      let sec = NaN;
      if (tok.includes(':')) {
        const parts = tok.split(':').map(Number);
        if (parts.length === 2 && isFinite(parts[0]) && isFinite(parts[1])) {
          sec = parts[0] * 60 + parts[1];
        } else if (parts.length === 3 && parts.every(isFinite)) {
          sec = parts[0] * 3600 + parts[1] * 60 + parts[2];
        }
      } else {
        sec = Number(tok);
      }
      if (isFinite(sec) && sec > 0.2 && sec < duration - 0.2) {
        fracs.push(sec / duration);
      }
    }
    fracs.sort((a, b) => a - b);
    return fracs;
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

  function computeBarRect(W, H) {
    const scale = Math.max(0.6, Math.min(2.2, Math.min(W, H) / 720));
    let bh = Math.max(2, Math.round(state.height * scale));
    if (state.style === 'broadcast') bh = Math.round(bh * 1.9);
    const isPillLike = state.style === 'pill' || state.style === 'glasspill';
    const baseInset = isPillLike ? Math.max(12, state.inset) : state.inset;
    const inset = Math.round(baseInset * scale);
    let radius = isPillLike ? bh / 2 : Math.round(state.radius * scale);
    if (state.style === 'broadcast') radius = Math.round(3 * scale);
    if (state.style === 'retro') radius = Math.max(1, Math.round(2 * scale));
    if (state.style === 'bug') radius = bh / 2;
    const x = inset;
    let w = Math.max(20, W - inset * 2);
    if (state.style === 'bug') w = Math.min(w, Math.round(W * 0.46));
    const y = state.position === 'top' ? inset : Math.max(0, H - inset - bh);
    return { x, y, w, h: bh, radius, scale };
  }

  function drawOverlay(c, W, H, curTime, duration) {
    const rawP = duration > 0 ? Math.max(0, Math.min(1, curTime / duration)) : 0;
    const p = applyEase(rawP);
    const rect = computeBarRect(W, H);
    const { x, y, w, h, radius, scale } = rect;
    const fw = Math.max(0, w * p);

    c.save();

    if (state.style === 'chapters' || state.style === 'retro') {
      const fracs = parseChapterFractions(duration);
      const pts = [0, ...fracs, 1];
      const gap = Math.max(3, Math.round(4 * scale));
      for (let i = 0; i < pts.length - 1; i++) {
        const s0 = x + pts[i] * w + (i > 0 ? gap / 2 : 0);
        const s1 = x + pts[i + 1] * w - (i < pts.length - 2 ? gap / 2 : 0);
        const sw = Math.max(2, s1 - s0);
        // Track
        c.fillStyle = `rgba(255, 255, 255, ${state.trackOp.toFixed(3)})`;
        roundedRectPath(c, s0, y, sw, h, radius);
        c.fill();
        // Segment fill
        const fillEnd = x + fw;
        const clamped = Math.max(0, Math.min(sw, fillEnd - s0));
        if (clamped > 0.5) {
          c.save();
          roundedRectPath(c, s0, y, sw, h, radius);
          c.clip();
          const g = c.createLinearGradient(x, y, x + w, y);
          g.addColorStop(0, state.color1);
          g.addColorStop(1, state.color2);
          c.fillStyle = g;
          c.fillRect(s0, y, clamped, h);
          c.restore();
        }
      }
    } else if (state.style === 'minimal' || state.style === 'oled' || state.style === 'editorial') {
      const mh = Math.max(2, Math.round(Math.min(h, (state.style === 'minimal' ? 4 : 3.5) * scale)));
      const my = state.position === 'top' ? y : y + (h - mh);
      if (state.style !== 'oled' && state.trackOp > 0) {
        c.fillStyle = `rgba(255, 255, 255, ${state.trackOp.toFixed(3)})`;
        c.fillRect(x, my, w, mh);
      }
      if (fw > 0.5) {
        c.fillStyle = state.color1;
        c.fillRect(x, my, fw, mh);
        if (state.style === 'editorial') {
          const side = Math.max(7, Math.round(mh * 3));
          c.save();
          c.translate(x + fw, my + mh / 2);
          c.rotate(Math.PI / 4);
          c.shadowColor = state.color1;
          c.shadowBlur = side * 1.4;
          c.fillStyle = state.color1;
          c.fillRect(-side / 2, -side / 2, side, side);
          c.restore();
        } else {
          const dotR = Math.max(4, Math.round(mh * (state.style === 'oled' ? 1.8 : 2.2)));
          c.beginPath();
          c.shadowColor = state.color1;
          c.shadowBlur = dotR * 2;
          c.fillStyle = state.color1;
          c.arc(x + fw, my + mh / 2, dotR, 0, Math.PI * 2);
          c.fill();
          c.shadowBlur = 0;
        }
      }
    } else if (state.style === 'pill' || state.style === 'glasspill') {
      const pad = Math.max(2, Math.round(3 * scale));
      const outerR = (h + pad * 2) / 2;
      if (state.style === 'glasspill') {
        c.fillStyle = 'rgba(255, 255, 255, 0.14)';
      } else {
        c.fillStyle = `rgba(0, 0, 0, ${Math.min(0.88, Math.max(0.2, state.trackOp + 0.35)).toFixed(3)})`;
      }
      roundedRectPath(c, x - pad, y - pad, w + pad * 2, h + pad * 2, outerR);
      c.fill();
      c.strokeStyle = state.style === 'glasspill' ? 'rgba(255, 255, 255, 0.4)' : 'rgba(255, 255, 255, 0.2)';
      c.lineWidth = Math.max(1, scale);
      c.stroke();
      if (fw > 0.5) {
        c.save();
        roundedRectPath(c, x, y, w, h, h / 2);
        c.clip();
        const g = c.createLinearGradient(x, y, x + w, y);
        g.addColorStop(0, state.color1);
        g.addColorStop(1, state.color2);
        c.fillStyle = g;
        roundedRectPath(c, x, y, Math.max(h * 0.6, fw), h, h / 2);
        c.fill();
        c.restore();
      }
    } else {
      // solid | gradient | neon
      if (state.trackOp > 0) {
        c.fillStyle = `rgba(255, 255, 255, ${state.trackOp.toFixed(3)})`;
        roundedRectPath(c, x, y, w, h, radius);
        c.fill();
      }
      if (fw > 0.5) {
        if (state.style === 'neon' || state.style === 'neoncyber') {
          c.save();
          c.shadowColor = state.color1;
          c.shadowBlur = Math.max(10, h * 2.4);
          if (state.style === 'neoncyber') {
            const ng = c.createLinearGradient(x, y, x + w, y);
            ng.addColorStop(0, state.color1);
            ng.addColorStop(1, state.color2);
            c.fillStyle = ng;
          } else {
            c.fillStyle = state.color1;
          }
          roundedRectPath(c, x, y, fw, h, radius);
          c.fill();
          c.shadowBlur = Math.max(4, h * 0.9);
          c.fill();
          c.restore();
        } else if (state.style === 'gradient' || state.style === 'broadcast') {
          c.save();
          roundedRectPath(c, x, y, w, h, radius);
          c.clip();
          const g = c.createLinearGradient(x, y, x + w, y);
          g.addColorStop(0, state.color1);
          g.addColorStop(1, state.color2);
          c.fillStyle = g;
          roundedRectPath(c, x, y, fw, h, radius);
          c.fill();
          c.restore();
        } else {
          c.save();
          roundedRectPath(c, x, y, w, h, radius);
          c.clip();
          c.fillStyle = state.color1;
          roundedRectPath(c, x, y, fw, h, radius);
          c.fill();
          c.restore();
        }
      }
    }

    // Optional elapsed / remaining time pill
    if ((state.pill !== 'none' || state.pillText) && duration > 0) {
      let label = '';
      if (state.pillText) label = state.pillText;
      else if (state.pill === 'elapsed') label = formatCompact(curTime);
      else if (state.pill === 'remaining') label = `-${formatCompact(Math.max(0, duration - curTime))}`;
      else label = `${formatCompact(curTime)} / ${formatCompact(duration)}`;

      const fs = Math.max(11, Math.round(13 * scale));
      c.font = `600 ${fs}px ${state.pillFontStack}`;
      const tw = c.measureText(label).width;
      const px = Math.round(9 * scale);
      const py = Math.round(5 * scale);
      const pw = tw + px * 2;
      const ph = fs + py * 2;
      const margin = Math.round(10 * scale);
      const rx = Math.max(margin, x + w - pw - (state.inset === 0 ? margin : 0));
      const ry = state.position === 'top'
        ? Math.min(H - ph - margin, y + h + margin)
        : Math.max(margin, y - ph - margin);

      c.fillStyle = 'rgba(0, 0, 0, 0.78)';
      roundedRectPath(c, rx, ry, pw, ph, ph / 2);
      c.fill();
      c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      c.lineWidth = Math.max(1, scale * 0.9);
      c.stroke();

      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, rx + pw / 2, ry + ph / 2 + 0.5);
    }

    c.restore();
  }

  function drawFrame(c, W, H, curTime) {
    c.clearRect(0, 0, W, H);
    if (state.bgMode === 'nobg') {
      // Pure transparent alpha overlay
    } else if (state.bgMode === 'chroma') {
      c.fillStyle = '#00ff00';
      c.fillRect(0, 0, W, H);
    } else if (state.bgMode === 'black') {
      c.fillStyle = '#000000';
      c.fillRect(0, 0, W, H);
    } else {
      c.fillStyle = '#000000';
      c.fillRect(0, 0, W, H);
      if (state.loaded && vid.readyState >= 2) {
        c.drawImage(vid, 0, 0, W, H);
      }
    }
    drawOverlay(c, W, H, curTime, state.duration);
  }

  function currentTimeNow() {
    return state.loaded ? vid.currentTime : state.simTime;
  }

  function updateTransport() {
    const t = currentTimeNow();
    const playing = state.loaded ? !vid.paused : state.simPlaying;
    $('timeTxt').textContent = `${fmtTime(t)} / ${fmtTime(state.duration)}`;
    $('seek').value = state.duration > 0 ? Math.round((t / state.duration) * 1000) : 0;
    $('playBtn').querySelector('.ms').textContent = playing ? 'pause' : 'play_arrow';
    $('muteBtn').querySelector('.ms').textContent = state.muted ? 'volume_off' : 'volume_up';
    $('loopBtn').style.opacity = state.loop ? '1' : '0.45';
    syncPbToggles();
  }

  function setPbCheck(id, val) {
    const el = $(id);
    if (el) el.checked = Boolean(val);
  }

  function syncPbToggles() {
    setPbCheck('pbLoopToggle', state.loop);
    setPbCheck('pbMuteToggle', state.muted);
    setPbCheck('pbEaseToggle', state.ease === 'fast-start');
    setPbCheck('pbAlphaToggle', state.bgMode === 'nobg');
  }

  function loadVideo(file) {
    if (!file) return;
    if (!file.type.startsWith('video/') && !/\.(mp4|mov|webm|mkv|m4v|avi)$/i.test(file.name)) {
      return toast('Please choose a valid video file', true);
    }
    if (state.url) URL.revokeObjectURL(state.url);
    state.file = file;
    state.url = URL.createObjectURL(file);
    state.loaded = false;
    vid.src = state.url;
    vid.loop = state.loop;

    vid.onloadedmetadata = () => {
      state.vw = vid.videoWidth || 1280;
      state.vh = vid.videoHeight || 720;
      state.duration = isFinite(vid.duration) ? vid.duration : 0;
      state.loaded = true;
      cv.width = state.vw;
      cv.height = state.vh;
      $('drop').hidden = true;
      $('editor').hidden = false;
      $('pbStandaloneBar').hidden = true;
      $('srcDetailsCard').hidden = false;
      $('clearVidBtn').hidden = false;
      $('exportBtn').disabled = false;
      // Switch to Video BG automatically when a video is uploaded
      const vb = document.querySelector('#pbBgSeg button[data-pbbg="video"]');
      if (vb) vb.click();
      $('dimPill').textContent = `${state.vw}x${state.vh}`;
      $('iName').textContent = file.name;
      $('iDim').textContent = `${state.vw}x${state.vh}`;
      $('iDur').textContent = fmtTime(state.duration);
      $('iBytes').textContent = fmtBytes(file.size);
      vid.currentTime = Math.min(0.01, state.duration);
      updateTransport();
      dirty = true;
    };
    vid.onseeked = () => { dirty = true; updateTransport(); };
    vid.onerror = () => toast('Could not decode this video format in your browser', true);
  }

  // Wire dropzone & buttons
  wireDropzone($('drop'), $('fileInput'), files => loadVideo(files[0]));
  $('browseBtn').onclick = e => { e.stopPropagation(); $('fileInput').click(); };
  $('replaceBtn').onclick = () => $('fileInput').click();

  function togglePlay() {
    if (exporting) return;
    if (state.loaded) {
      if (vid.paused) {
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    } else {
      state.simPlaying = !state.simPlaying;
      state.simLastTs = performance.now();
      if (state.simPlaying && state.simTime >= state.duration - 0.02) state.simTime = 0;
    }
    dirty = true;
    updateTransport();
  }

  $('playBtn').onclick = togglePlay;
  cv.onclick = togglePlay;
  $('backBtn').onclick = () => {
    if (state.loaded) vid.currentTime = Math.max(0, vid.currentTime - 5);
    else { state.simTime = Math.max(0, state.simTime - 5); dirty = true; updateTransport(); }
  };
  $('fwdBtn').onclick = () => {
    if (state.loaded) vid.currentTime = Math.min(state.duration, vid.currentTime + 5);
    else { state.simTime = Math.min(state.duration, state.simTime + 5); dirty = true; updateTransport(); }
  };
  $('seek').oninput = e => {
    const t = (Number(e.target.value) / 1000) * state.duration;
    if (state.loaded) vid.currentTime = t;
    else { state.simTime = t; updateTransport(); }
    dirty = true;
  };
  $('muteBtn').onclick = () => {
    state.muted = !state.muted;
    vid.muted = state.muted;
    updateTransport();
  };
  $('loopBtn').onclick = () => {
    state.loop = !state.loop;
    vid.loop = state.loop;
    updateTransport();
  };
  $('pbLoopToggle').onchange = e => {
    state.loop = e.target.checked;
    vid.loop = state.loop;
    dirty = true;
    updateTransport();
  };
  $('pbMuteToggle').onchange = e => {
    state.muted = e.target.checked;
    vid.muted = state.muted;
    updateTransport();
  };
  $('pbEaseToggle').onchange = e => {
    state.ease = e.target.checked ? 'fast-start' : 'linear';
    document.querySelectorAll('#easeSeg button').forEach(b => b.classList.toggle('active', b.dataset.ease === state.ease));
    dirty = true;
  };
  $('pbAlphaToggle').onchange = e => {
    const target = document.querySelector(e.target.checked ? '#pbBgSeg button[data-pbbg="nobg"]' : '#pbBgSeg button[data-pbbg="black"]');
    if (target) target.click();
  };
  document.addEventListener('keydown', e => {
    if (exporting || e.target.matches('input, select, textarea, button')) return;
    if (e.code === 'Space' && state.loaded) {
      e.preventDefault();
      togglePlay();
    }
  });

  // Controls binding
  $('styleGrid').addEventListener('click', e => {
    const b = e.target.closest('.pb-style-btn');
    if (!b) return;
    state.style = b.dataset.style;
    document.querySelectorAll('#styleGrid .pb-style-btn').forEach(x => x.classList.toggle('active', x === b));
    document.querySelectorAll('#lookGrid .pb-look').forEach(x => x.classList.remove('active'));
    $('chapterCfg').hidden = state.style !== 'chapters' && state.style !== 'retro';
    dirty = true;
  });

  $('chapModeSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.chapMode = b.dataset.cm;
    [...$('chapModeSeg').children].forEach(x => x.classList.toggle('active', x === b));
    $('chapAutoField').hidden = state.chapMode !== 'auto';
    $('chapCustomField').hidden = state.chapMode !== 'custom';
    dirty = true;
  });
  $('chapCount').oninput = e => {
    state.chapCount = Number(e.target.value);
    $('chapCountVal').textContent = String(state.chapCount);
    dirty = true;
  };
  $('chapBreaks').oninput = e => {
    state.chapBreaks = e.target.value;
    dirty = true;
  };

  $('posSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.position = b.dataset.pos;
    [...$('posSeg').children].forEach(x => x.classList.toggle('active', x === b));
    dirty = true;
  });
  $('heightRange').oninput = e => {
    state.height = Number(e.target.value);
    $('heightVal').textContent = `${state.height} px`;
    dirty = true;
  };
  $('insetRange').oninput = e => {
    state.inset = Number(e.target.value);
    $('insetVal').textContent = `${state.inset} px`;
    dirty = true;
  };
  $('radiusRange').oninput = e => {
    state.radius = Number(e.target.value);
    $('radiusVal').textContent = `${state.radius} px`;
    dirty = true;
  };
  $('trackOpRange').oninput = e => {
    const v = Number(e.target.value);
    state.trackOp = v / 100;
    $('trackOpVal').textContent = `${v}%`;
    dirty = true;
  };

  function setColors(c1, c2) {
    if (c1) {
      state.color1 = c1;
      $('color1').value = c1;
      $('color1Hex').textContent = c1.toUpperCase();
    }
    if (c2) {
      state.color2 = c2;
      $('color2').value = c2;
      $('color2Hex').textContent = c2.toUpperCase();
    }
    document.querySelectorAll('#swatches .pb-swatch').forEach(sw => {
      sw.classList.toggle('active', sw.dataset.c1.toLowerCase() === state.color1.toLowerCase());
    });
    dirty = true;
  }
  $('color1').oninput = e => setColors(e.target.value, null);
  $('color2').oninput = e => setColors(null, e.target.value);
  document.querySelectorAll('#swatches .pb-swatch').forEach(sw => {
    sw.onclick = () => setColors(sw.dataset.c1, sw.dataset.c2);
  });

  $('easeSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.ease = b.dataset.ease;
    [...$('easeSeg').children].forEach(x => x.classList.toggle('active', x === b));
    dirty = true;
  });
  $('pillSel').onchange = e => { state.pill = e.target.value; dirty = true; };

  $('engineSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    state.engine = b.dataset.engine;
    [...$('engineSeg').children].forEach(x => x.classList.toggle('active', x === b));
    $('engineNote').textContent = state.engine === 'ffmpeg'
      ? 'FFmpeg.wasm loads lazily (~30 MB, cached locally) and burns the progress bar directly into H.264 MP4 using overlaid canvas layers with exact easing.'
      : 'Fast WebM records the exact canvas preview (including neon glow, chapters, and time pill) with audio. Convert the output to MP4 right after, or pick FFmpeg MP4 for direct burn-in.';
  });

  // Render loop (works for BOTH standalone animated overlay AND uploaded video!)
  function loop(now) {
    requestAnimationFrame(loop);
    if (exporting) return;
    if (state.loaded) {
      if (!vid.paused || dirty || vid.seeking) {
        drawFrame(ctx, cv.width, cv.height, vid.currentTime);
        updateTransport();
        dirty = false;
      }
    } else {
      if (state.simPlaying) {
        const dt = Math.min(0.1, Math.max(0, (now - state.simLastTs) / 1000));
        state.simLastTs = now;
        state.simTime += dt;
        if (state.simTime >= state.duration) {
          if (state.loop) state.simTime = 0;
          else { state.simTime = state.duration; state.simPlaying = false; }
        }
        dirty = true;
      }
      if (dirty) {
        drawFrame(ctx, cv.width, cv.height, state.simTime);
        updateTransport();
        dirty = false;
      }
    }
  }
  requestAnimationFrame(loop);

  function setProg(p, txt) {
    const c = Math.max(0, Math.min(1, p));
    $('progFill').style.width = `${(c * 100).toFixed(1)}%`;
    $('progPct').textContent = `${Math.round(c * 100)}%`;
    if (txt) $('progTxt').textContent = txt;
  }

  function seekSafe(v, target) {
    return new Promise(res => {
      const clamped = Math.max(0, Math.min(Math.max(0, (v.duration || 0) - 0.02), target));
      if (Math.abs(v.currentTime - clamped) < 0.04) return res();
      let done = false;
      const fin = () => { if (!done) { done = true; v.removeEventListener('seeked', fin); res(); } };
      v.addEventListener('seeked', fin, { once: true });
      setTimeout(fin, 450);
      try { v.currentTime = clamped; } catch { fin(); }
    });
  }

  function pickWebmMime() {
    const list = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    for (const m of list) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
    }
    return '';
  }

  function baseOutName() {
    return (state.file ? state.file.name.replace(/\.[^.]+$/, '') : 'video') + '-progress';
  }

  function showResult(blob, name) {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultBlob = blob;
    resultUrl = URL.createObjectURL(blob);
    resultName = name;
    $('resVid').src = resultUrl;
    $('result').hidden = false;
    const isWebm = name.toLowerCase().endsWith('.webm');
    $('remuxBtn').hidden = !isWebm;
    $('resInfo').textContent = `${isWebm ? 'WEBM' : 'MP4'} / ${fmtBytes(blob.size)}`;
    toast('Export ready');
  }

  async function canvasToUint8(c) {
    const blob = await new Promise(res => c.toBlob(res, 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function exportRealtime() {
    const fps = Number($('fpsSel').value) || 30;
    const keepAudio = $('audioSel').value === 'keep';
    const mime = pickWebmMime();
    if (!mime) throw new Error('MediaRecorder WebM is unavailable in this browser');

    const W = state.vw, H = state.vh, dur = Math.max(0.5, state.duration);
    const saved = { loop: vid.loop, muted: vid.muted, time: vid.currentTime, paused: vid.paused };
    const wantAlpha = state.bgMode === 'nobg';
    ec.width = W;
    ec.height = H;
    const ectx = ec.getContext('2d', { alpha: wantAlpha });

    let A = null;
    let recorder = null;
    let ticker = null;
    const chunks = [];

    try {
      if (state.loaded) {
        vid.pause();
        vid.loop = false;
        vid.muted = false;
        await seekSafe(vid, 0);
      }
      drawFrame(ectx, W, H, 0);

      const stream = ec.captureStream(fps);
      if (state.loaded && keepAudio) {
        try {
          A = ensureAudio();
          if (A) {
            await A.ctx.resume();
            const dest = A.ctx.createMediaStreamDestination();
            A.monGain.gain.value = 0;
            A.recGain.gain.value = 1;
            A.recGain.connect(dest);
            dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
            A._tempDest = dest;
          }
        } catch (err) {
          console.warn('Audio capture unavailable', err);
          toast('Audio capture unavailable, exporting video only', true);
        }
      }

      const bps = Math.round(Math.min(20e6, Math.max(4e6, W * H * fps * 0.14)));
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps, audioBitsPerSecond: 192000 });
      recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise(res => { recorder.onstop = res; });

      let ended = false;
      const donePromise = new Promise(res => {
        const fin = () => { if (!ended) { ended = true; res(); } };
        if (state.loaded) {
          vid.addEventListener('ended', fin, { once: true });
          ticker = setInterval(() => {
            if (cancelled) return fin();
            drawFrame(ectx, W, H, vid.currentTime);
            setProg(dur > 0 ? vid.currentTime / dur : 0, `Recording ${fmtTime(vid.currentTime)} / ${fmtTime(dur)}...`);
            if (vid.currentTime >= dur - 0.03) fin();
          }, Math.round(1000 / fps));
        } else {
          const startTs = performance.now();
          ticker = setInterval(() => {
            if (cancelled) return fin();
            const el = (performance.now() - startTs) / 1000;
            const ct = Math.min(dur, el);
            drawFrame(ectx, W, H, ct);
            setProg(ct / dur, `Rendering overlay ${fmtTime(ct)} / ${fmtTime(dur)}...`);
            if (el >= dur) fin();
          }, Math.round(1000 / fps));
        }
      });

      recorder.start(500);
      if (state.loaded) await vid.play();
      await donePromise;
      drawFrame(ectx, W, H, dur);
      await new Promise(r => setTimeout(r, 120));
      clearInterval(ticker);
      ticker = null;
      if (state.loaded) vid.pause();
      if (recorder.state !== 'inactive') recorder.stop();
      await stopped;

      if (cancelled) return null;
      return { blob: new Blob(chunks, { type: (recorder.mimeType || mime).split(';')[0] }), name: `heliumtools_progress_bar.webm` };
    } finally {
      if (ticker) clearInterval(ticker);
      try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch {}
      if (state.loaded) {
        vid.pause();
        vid.loop = saved.loop;
        vid.muted = saved.muted;
        if (A) {
          A.monGain.gain.value = 1;
          if (A._tempDest) {
            try { A.recGain.disconnect(A._tempDest); } catch {}
            A._tempDest = null;
          }
        }
        await seekSafe(vid, saved.time);
      }
    }
  }

  async function exportFFmpeg() {
    const fps = Number($('fpsSel').value) || 30;
    const keepAudio = $('audioSel').value === 'keep';
    const W = state.vw % 2 === 0 ? state.vw : state.vw - 1;
    const H = state.vh % 2 === 0 ? state.vh : state.vh - 1;
    const dur = state.duration;

    setProg(0.03, 'Loading FFmpeg.wasm...');
    const ff = await window.HeliumFFmpeg.getFFmpeg({
      onStatus: msg => setProg(0.05, msg),
      onProgress: p => setProg(0.14 + p * 0.82, `Burning progress bar (${Math.round(p * 100)}%)...`)
    });
    if (cancelled) return null;

    const ext = window.HeliumFFmpeg.extOf(state.file.name, 'mp4');
    const inName = `in.${ext}`;
    const outName = 'out.mp4';
    await window.HeliumFFmpeg.writeFile(ff, inName, state.file);

    // Prepare exact raster layers for track, full fill, and chapter dividers
    const r = computeBarRect(W, H);
    const bx = Math.max(0, Math.round(r.x));
    const by = Math.max(0, Math.round(r.y));
    const bw = Math.max(4, Math.min(W - bx, Math.round(r.w)));
    const bh = Math.max(2, Math.min(H - by, Math.round(r.h)));
    const pad = (state.style === 'pill' || state.style === 'glasspill') ? Math.max(2, Math.round(3 * r.scale)) : 0;
    const cw = Math.min(W, bw + pad * 2);
    const ch = Math.min(H, bh + pad * 2);
    const ox = Math.max(0, bx - pad);
    const oy = Math.max(0, by - pad);

    // Track canvas
    const trk = document.createElement('canvas');
    trk.width = cw;
    trk.height = ch;
    const tctx = trk.getContext('2d');
    if (state.style === 'pill' || state.style === 'glasspill') {
      tctx.fillStyle = state.style === 'glasspill'
        ? 'rgba(255,255,255,0.28)'
        : `rgba(0,0,0,${Math.min(0.88, Math.max(0.2, state.trackOp + 0.35)).toFixed(3)})`;
      roundedRectPath(tctx, 0, 0, cw, ch, ch / 2);
      tctx.fill();
      tctx.strokeStyle = 'rgba(255,255,255,0.22)';
      tctx.lineWidth = Math.max(1, r.scale);
      tctx.stroke();
    } else if (state.trackOp > 0) {
      tctx.fillStyle = `rgba(255,255,255,${state.trackOp.toFixed(3)})`;
      roundedRectPath(tctx, pad, pad, bw, bh, r.radius);
      tctx.fill();
    }

    // Fill canvas (100% width inside bar bounds)
    const fil = document.createElement('canvas');
    fil.width = bw;
    fil.height = bh;
    const fctx = fil.getContext('2d');
    if (state.style === 'solid' || state.style === 'minimal' || state.style === 'oled' || state.style === 'editorial' || state.style === 'bug') {
      fctx.fillStyle = state.color1;
      roundedRectPath(fctx, 0, 0, bw, bh, r.radius);
      fctx.fill();
    } else if (state.style === 'neon' || state.style === 'neoncyber') {
      fctx.fillStyle = state.color1;
      roundedRectPath(fctx, 0, 0, bw, bh, r.radius);
      fctx.fill();
      fctx.fillStyle = 'rgba(255,255,255,0.35)';
      roundedRectPath(fctx, 0, Math.round(bh * 0.18), bw, Math.max(1, Math.round(bh * 0.36)), r.radius);
      fctx.fill();
    } else {
      const g = fctx.createLinearGradient(0, 0, bw, 0);
      g.addColorStop(0, state.color1);
      g.addColorStop(1, state.color2);
      fctx.fillStyle = g;
      roundedRectPath(fctx, 0, 0, bw, bh, state.style === 'pill' ? bh / 2 : r.radius);
      fctx.fill();
    }

    await window.HeliumFFmpeg.writeFile(ff, 'trk.png', await canvasToUint8(trk));
    await window.HeliumFFmpeg.writeFile(ff, 'fil.png', await canvasToUint8(fil));

    const easedExpr = state.ease === 'fast-start'
      ? `(1-pow(1-min(1,t/${Math.max(0.1, dur).toFixed(3)}),2.35))`
      : `min(1,t/${Math.max(0.1, dur).toFixed(3)})`;

    const filters = [
      `[0:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,fps=${fps}[base]`,
      `[base][1:v]overlay=${ox}:${oy}[withtrk]`,
      `color=c=0x00000000:s=${bw}x${bh}:r=${fps}:d=${Math.max(0.5, dur).toFixed(3)},format=rgba[barbg]`,
      `[barbg][2:v]overlay=x='-${bw}+${bw}*${easedExpr}':y=0:eval=frame:shortest=1[anim]`
    ];

    const cmd = [
      '-i', inName,
      '-loop', '1', '-i', 'trk.png',
      '-loop', '1', '-i', 'fil.png'
    ];

    if (state.style === 'chapters' || state.style === 'retro') {
      const fracs = parseChapterFractions(dur);
      const div = document.createElement('canvas');
      div.width = bw;
      div.height = bh;
      const dctx = div.getContext('2d');
      const gap = Math.max(3, Math.round(4 * r.scale));
      dctx.fillStyle = 'rgba(0,0,0,0.85)';
      for (const f of fracs) {
        dctx.fillRect(Math.round(f * bw - gap / 2), 0, gap, bh);
      }
      await window.HeliumFFmpeg.writeFile(ff, 'div.png', await canvasToUint8(div));
      cmd.push('-loop', '1', '-i', 'div.png');
      filters.push(`[anim][3:v]overlay=0:0:shortest=1[animdiv]`);
      filters.push(`[withtrk][animdiv]overlay=${bx}:${by}:shortest=1,format=yuv420p[vout]`);
    } else {
      filters.push(`[withtrk][anim]overlay=${bx}:${by}:shortest=1,format=yuv420p[vout]`);
    }

    cmd.push('-filter_complex', filters.join(';'), '-map', '[vout]');
    if (keepAudio) {
      cmd.push('-map', '0:a?', '-c:a', 'aac', '-b:a', '192k');
    } else {
      cmd.push('-an');
    }
    cmd.push(
      '-t', dur.toFixed(3),
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '21',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outName
    );

    setProg(0.12, 'Encoding MP4...');
    await ff.exec(cmd);
    const data = await ff.readFile(outName);
    await window.HeliumFFmpeg.safeDelete(ff, inName);
    await window.HeliumFFmpeg.safeDelete(ff, outName);
    await window.HeliumFFmpeg.safeDelete(ff, 'trk.png');
    await window.HeliumFFmpeg.safeDelete(ff, 'fil.png');
    await window.HeliumFFmpeg.safeDelete(ff, 'div.png');

    if (cancelled) return null;
    return { blob: new Blob([data.buffer], { type: 'video/mp4' }), name: `${baseOutName()}.mp4` };
  }

  async function remuxToMp4() {
    if (!resultBlob || exporting) return;
    exporting = true;
    cancelled = false;
    $('panel').classList.add('pb-locked');
    $('exportCfg').classList.add('pb-locked');
    $('exportBtn').hidden = true;
    $('cancelBtn').hidden = false;
    $('prog').hidden = false;
    $('remuxBtn').disabled = true;
    setProg(0.05, 'Loading FFmpeg.wasm...');
    try {
      const ff = await window.HeliumFFmpeg.getFFmpeg({
        onStatus: msg => setProg(0.08, msg),
        onProgress: p => setProg(0.15 + p * 0.82, `Converting to MP4 (${Math.round(p * 100)}%)...`)
      });
      await window.HeliumFFmpeg.writeFile(ff, 'src.webm', resultBlob);
      await ff.exec([
        '-i', 'src.webm',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
        'conv.mp4'
      ]);
      const data = await ff.readFile('conv.mp4');
      await window.HeliumFFmpeg.safeDelete(ff, 'src.webm');
      await window.HeliumFFmpeg.safeDelete(ff, 'conv.mp4');
      showResult(new Blob([data.buffer], { type: 'video/mp4' }), `${baseOutName()}.mp4`);
    } catch (err) {
      console.error(err);
      toast('MP4 conversion failed: ' + (err && err.message ? err.message : String(err)), true);
    } finally {
      exporting = false;
      $('panel').classList.remove('pb-locked');
      $('exportCfg').classList.remove('pb-locked');
      $('exportBtn').hidden = false;
      $('cancelBtn').hidden = true;
      $('prog').hidden = true;
      $('remuxBtn').disabled = false;
    }
  }

  async function doExport() {
    if (exporting) return;
    exporting = true;
    cancelled = false;
    $('panel').classList.add('pb-locked');
    $('exportCfg').classList.add('pb-locked');
    $('exportBtn').hidden = true;
    $('cancelBtn').hidden = false;
    $('prog').hidden = false;
    $('result').hidden = true;
    setProg(0, 'Preparing...');
    try {
      const useFfmpeg = state.loaded && state.engine === 'ffmpeg' && state.bgMode !== 'nobg';
      const out = useFfmpeg ? await exportFFmpeg() : await exportRealtime();
      if (cancelled) toast('Export cancelled');
      else if (out && out.blob && out.blob.size > 0) showResult(out.blob, out.name);
      else toast('Export produced an empty file', true);
    } catch (err) {
      console.error(err);
      toast('Export failed: ' + (err && err.message ? err.message : String(err)), true);
    } finally {
      exporting = false;
      $('panel').classList.remove('pb-locked');
      $('exportCfg').classList.remove('pb-locked');
      $('exportBtn').hidden = false;
      $('cancelBtn').hidden = true;
      $('prog').hidden = true;
      dirty = true;
    }
  }

  // Standalone size & duration controls + Remove Video + Stage drop
  $('pbSizeSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-w]');
    if (!b || state.loaded) return;
    [...$('pbSizeSeg').children].forEach(x => x.classList.toggle('active', x === b));
    state.vw = Number(b.dataset.w);
    state.vh = Number(b.dataset.h);
    cv.width = state.vw;
    cv.height = state.vh;
    $('dimPill').textContent = `${state.vw}x${state.vh}`;
    dirty = true;
  });
  $('pbDurInput').oninput = e => {
    if (state.loaded) return;
    const v = Math.max(1, Math.min(600, Number(e.target.value) || 10));
    state.duration = v;
    state.simTime = Math.min(state.simTime, v);
    updateTransport();
    dirty = true;
  };
  $('clearVidBtn').onclick = () => {
    vid.pause();
    if (state.url) URL.revokeObjectURL(state.url);
    state.url = '';
    state.file = null;
    state.loaded = false;
    state.vw = 1920;
    state.vh = 1080;
    state.duration = Math.max(1, Number($('pbDurInput').value) || 10);
    state.simTime = Math.min(3.5, state.duration * 0.35);
    cv.width = state.vw;
    cv.height = state.vh;
    $('dimPill').textContent = `${state.vw}x${state.vh}`;
    $('pbStandaloneBar').hidden = false;
    $('srcDetailsCard').hidden = true;
    $('clearVidBtn').hidden = true;
    const nb = document.querySelector('#pbBgSeg button[data-pbbg="nobg"]');
    if (nb) nb.click();
    updateTransport();
    dirty = true;
  };
  const pbStage = $('pbStage');
  pbStage.addEventListener('dragover', e => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
  });
  pbStage.addEventListener('drop', e => {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) loadVideo(e.dataTransfer.files[0]);
  });

  const pbBgSeg = $('pbBgSeg');
  if (pbBgSeg) {
    pbBgSeg.addEventListener('click', e => {
      const b = e.target.closest('button[data-pbbg]');
      if (!b) return;
      state.bgMode = b.dataset.pbbg;
      pbBgSeg.querySelectorAll('button').forEach(btn => btn.classList.toggle('active', btn === b));
      if (pbStage) pbStage.style.background = state.bgMode === 'nobg'
        ? 'repeating-conic-gradient(#171717 0% 25%, #090909 0% 50%) 50% / 18px 18px'
        : '#000000';
      if (state.bgMode === 'nobg' && state.engine === 'ffmpeg') {
        const rt = document.querySelector('#engineSeg button[data-engine="realtime"]');
        if (rt) rt.click();
      }
      dirty = true;
    });
  }

  $('exportBtn').onclick = doExport;
  $('cancelBtn').onclick = () => { cancelled = true; $('progTxt').textContent = 'Cancelling...'; };
  $('dlBtn').onclick = () => { if (resultBlob) saveBlob(resultBlob, resultName); };
  $('remuxBtn').onclick = remuxToMp4;

  // One-click looks, full UI sync, and Helium AI co-edit bridge
  const PB_STYLE_NAMES = {
    solid: 'Solid Flat',
    gradient: 'Soft Gradient',
    neon: 'Glowing Neon',
    chapters: 'Segmented Chapters',
    pill: 'Pill Floating',
    minimal: 'Minimal Thin Line',
    broadcast: 'Broadcast Red',
    neoncyber: 'Neon Cyber',
    glasspill: 'Glass Pill',
    editorial: 'Editorial Serif',
    retro: 'Retro Strip',
    oled: 'OLED Minimal',
    bug: 'Score Bug'
  };

  const PB_LOOKS = {
    broadcastRed: { style: 'broadcast', color1: '#ef4444', color2: '#991b1b', position: 'top', height: 14, inset: 0, radius: 3, trackOp: 0.35, pill: 'none', pillText: '', ease: 'linear', bgMode: 'nobg' },
    neonCyber: { style: 'neoncyber', color1: '#22d3ee', color2: '#e879f9', position: 'bottom', height: 10, inset: 16, radius: 12, trackOp: 0.18, pill: 'both', pillText: '', ease: 'linear', bgMode: 'nobg' },
    glassPill: { style: 'glasspill', color1: '#ffffff', color2: '#bae6fd', position: 'bottom', height: 12, inset: 24, radius: 12, trackOp: 0.3, pill: 'elapsed', pillText: '', ease: 'linear', bgMode: 'nobg' },
    editorialSerif: { style: 'editorial', color1: '#c8a96a', color2: '#f5efe4', position: 'bottom', height: 5, inset: 0, radius: 0, trackOp: 0.15, pill: 'elapsed', pillText: '', pillFontName: 'Georgia', ease: 'linear', bgMode: 'black' },
    retroStrip: { style: 'retro', color1: '#f59e0b', color2: '#b45309', position: 'bottom', height: 16, inset: 0, radius: 2, trackOp: 0.25, chapMode: 'auto', chapCount: 5, pill: 'none', pillText: '', ease: 'linear', bgMode: 'nobg' },
    oledMinimal: { style: 'oled', color1: '#ffffff', color2: '#a3a3a3', position: 'bottom', height: 4, inset: 0, radius: 0, trackOp: 0, pill: 'none', pillText: '', ease: 'linear', bgMode: 'nobg' },
    scoreBug: { style: 'bug', color1: '#22c55e', color2: '#10b981', position: 'bottom', height: 12, inset: 20, radius: 6, trackOp: 0.2, pill: 'remaining', pillText: '', ease: 'linear', bgMode: 'nobg' }
  };

  function pillStackFor(name) {
    const n = String(name || '').toLowerCase();
    if (n.includes('serif') || n.includes('georgia') || n.includes('playfair') || n.includes('times')) return 'Georgia, "Times New Roman", serif';
    if (n.includes('mono') || n.includes('jetbrains')) return '"JetBrains Mono", ui-monospace, monospace';
    if (n.includes('bricolage')) return '"Bricolage Grotesque", sans-serif';
    if (n.includes('inter')) return '"Inter", sans-serif';
    const clean = String(name || 'Inter').replace(/["']/g, '').trim() || 'Inter';
    return `"${clean}", sans-serif`;
  }

  function pbFontNameFromAI(v) {
    if (typeof v !== 'string' || !v.trim()) return null;
    const t = v.trim().toLowerCase();
    if (t.includes('serif') || t.includes('georgia') || t.includes('playfair') || t.includes('times')) return 'Georgia';
    if (t.includes('mono') || t.includes('jetbrains')) return 'JetBrains Mono';
    if (t.includes('bricolage')) return 'Bricolage Grotesque';
    if (t.includes('inter')) return 'Inter';
    return v.trim().split(',')[0].replace(/["']/g, '').trim() || null;
  }

  function syncPbUI() {
    state.pillFontStack = pillStackFor(state.pillFontName);
    if (state.bgMode === 'nobg' && state.engine === 'ffmpeg') state.engine = 'realtime';
    document.querySelectorAll('#styleGrid .pb-style-btn').forEach(b => b.classList.toggle('active', b.dataset.style === state.style));
    $('chapterCfg').hidden = state.style !== 'chapters' && state.style !== 'retro';
    document.querySelectorAll('#chapModeSeg button').forEach(b => b.classList.toggle('active', b.dataset.cm === state.chapMode));
    $('chapAutoField').hidden = state.chapMode !== 'auto';
    $('chapCustomField').hidden = state.chapMode !== 'custom';
    $('chapCount').value = String(state.chapCount);
    $('chapCountVal').textContent = String(state.chapCount);
    $('chapBreaks').value = state.chapBreaks || '';
    document.querySelectorAll('#posSeg button').forEach(b => b.classList.toggle('active', b.dataset.pos === state.position));
    $('heightRange').value = String(state.height);
    $('heightVal').textContent = `${state.height} px`;
    $('insetRange').value = String(state.inset);
    $('insetVal').textContent = `${state.inset} px`;
    $('radiusRange').value = String(state.radius);
    $('radiusVal').textContent = `${state.radius} px`;
    const trackPct = Math.round(state.trackOp * 100);
    $('trackOpRange').value = String(trackPct);
    $('trackOpVal').textContent = `${trackPct}%`;
    $('color1').value = state.color1;
    $('color1Hex').textContent = state.color1.toUpperCase();
    $('color2').value = state.color2;
    $('color2Hex').textContent = state.color2.toUpperCase();
    document.querySelectorAll('#swatches .pb-swatch').forEach(sw => {
      sw.classList.toggle('active', sw.dataset.c1.toLowerCase() === state.color1.toLowerCase());
    });
    document.querySelectorAll('#easeSeg button').forEach(b => b.classList.toggle('active', b.dataset.ease === state.ease));
    $('pillSel').value = state.pill;
    document.querySelectorAll('#pbBgSeg button').forEach(b => b.classList.toggle('active', b.dataset.pbbg === state.bgMode));
    if (pbStage) {
      pbStage.style.background = state.bgMode === 'nobg'
        ? 'repeating-conic-gradient(#171717 0% 25%, #090909 0% 50%) 50% / 18px 18px'
        : '#000000';
    }
    document.querySelectorAll('#engineSeg button').forEach(b => b.classList.toggle('active', b.dataset.engine === state.engine));
    $('engineNote').textContent = state.engine === 'ffmpeg'
      ? 'FFmpeg.wasm loads lazily (~30 MB, cached locally) and burns the progress bar directly into H.264 MP4 using overlaid canvas layers with exact easing.'
      : 'Fast WebM records the exact canvas preview (including neon glow, chapters, and time pill) with audio. Convert the output to MP4 right after, or pick FFmpeg MP4 for direct burn-in.';
    if (!state.loaded) {
      if (cv.width !== state.vw || cv.height !== state.vh) {
        cv.width = state.vw;
        cv.height = state.vh;
      }
      $('dimPill').textContent = `${state.vw}x${state.vh}`;
      document.querySelectorAll('#pbSizeSeg button[data-w]').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.w) === state.vw && Number(b.dataset.h) === state.vh);
      });
      $('pbDurInput').value = String(state.duration);
    }
    syncPbToggles();
    updateTransport();
    dirty = true;
  }

  function applyPbLook(name) {
    const look = PB_LOOKS[name];
    if (!look) return;
    Object.assign(state, look);
    syncPbUI();
    document.querySelectorAll('#lookGrid .pb-look').forEach(b => b.classList.toggle('active', b.dataset.look === name));
  }

  document.querySelectorAll('#lookGrid .pb-look').forEach(btn => {
    btn.onclick = () => applyPbLook(btn.dataset.look);
  });

  function applyPbAI(s) {
    if (!s || typeof s !== 'object') return;
    const str = v => (typeof v === 'string' ? v : null);
    const num = v => {
      const n = Number(v);
      return v !== undefined && v !== null && v !== '' && isFinite(n) ? n : null;
    };
    const bool = v => (typeof v === 'boolean' ? v : null);
    const isHex = v => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim());
    const L0 = Array.isArray(s.layers) && s.layers[0] && typeof s.layers[0] === 'object' ? s.layers[0] : {};
    const src = { ...L0, ...s };
    delete src.layers;
    const styleRaw = str(src.style);
    if (styleRaw) {
      const hit = PB_STYLE_NAMES[styleRaw] ? styleRaw
        : Object.keys(PB_STYLE_NAMES).find(k => k === styleRaw.toLowerCase())
          || Object.keys(PB_STYLE_NAMES).find(k => PB_STYLE_NAMES[k].toLowerCase().includes(styleRaw.toLowerCase()));
      if (hit) state.style = hit;
    }
    const wN = num(src.width);
    const hN = num(src.height);
    const canvasPair = wN !== null && hN !== null && wN > 40 && hN > 40;
    const barH = num(src.barHeight ?? src.barThickness ?? src.thickness);
    if (barH !== null) state.height = Math.max(2, Math.min(24, Math.round(barH)));
    else if (!canvasPair && hN !== null && hN <= 40) state.height = Math.max(2, Math.min(24, Math.round(hN)));
    const posRaw = str(src.position ?? src.pos);
    if (posRaw && ['top', 'bottom'].includes(posRaw.toLowerCase())) state.position = posRaw.toLowerCase();
    const insetN = num(src.inset);
    if (insetN !== null) state.inset = Math.max(0, Math.min(48, Math.round(insetN)));
    const radN = num(src.radius);
    if (radN !== null) state.radius = Math.max(0, Math.min(24, Math.round(radN)));
    const trackN = num(src.trackOp ?? src.trackOpacity);
    if (trackN !== null) state.trackOp = Math.max(0, Math.min(1, trackN > 1 ? trackN / 100 : trackN));
    const c1 = str(src.color1 ?? src.primary ?? src.from ?? src.fill);
    if (c1 && isHex(c1)) state.color1 = c1.trim().toLowerCase();
    const c2 = str(src.color2 ?? src.accent ?? src.to ?? src.gradientTo);
    if (c2 && isHex(c2)) state.color2 = c2.trim().toLowerCase();
    if (Array.isArray(src.gradient) && src.gradient.length >= 2) {
      if (isHex(String(src.gradient[0]))) state.color1 = String(src.gradient[0]).toLowerCase();
      if (isHex(String(src.gradient[1]))) state.color2 = String(src.gradient[1]).toLowerCase();
      if (state.style === 'solid') state.style = 'gradient';
    }
    if (src.gradient === true && state.style === 'solid') state.style = 'gradient';
    const easeRaw = str(src.ease ?? src.easing);
    if (easeRaw) {
      const e = easeRaw.toLowerCase().replace(/_/g, '-');
      if (e === 'fast-start' || e === 'faststart') state.ease = 'fast-start';
      else if (e === 'linear') state.ease = 'linear';
    }
    const pillRaw = str(src.pill ?? src.timePill ?? src.pillMode);
    if (pillRaw && ['none', 'elapsed', 'remaining', 'both'].includes(pillRaw.toLowerCase())) state.pill = pillRaw.toLowerCase();
    const pillTextRaw = str(src.pillText ?? src.title ?? src.label ?? src.text);
    if (pillTextRaw !== null) {
      state.pillText = pillTextRaw;
      if (state.pill === 'none' && !pillRaw) state.pill = 'elapsed';
    }
    const fontName = pbFontNameFromAI(str(src.font));
    if (fontName) state.pillFontName = fontName;
    const chapModeRaw = str(src.chapMode);
    if (chapModeRaw && ['auto', 'custom'].includes(chapModeRaw.toLowerCase())) state.chapMode = chapModeRaw.toLowerCase();
    const chapN = num(src.chapCount ?? src.segments ?? src.chapters);
    if (chapN !== null) state.chapCount = Math.max(2, Math.min(12, Math.round(chapN)));
    if (str(src.chapBreaks ?? src.breaks) !== null) state.chapBreaks = str(src.chapBreaks ?? src.breaks);
    let bg = str(src.bgMode ?? src.bg ?? src.background);
    if (src.transparent === true || src.noBg === true || src.noBG === true || src.alpha === true) bg = 'nobg';
    if (bg) {
      const b = bg.toLowerCase();
      if (b === 'nobg' || b === 'none' || b === 'alpha' || b === 'transparent') state.bgMode = 'nobg';
      else if (['black', 'chroma', 'video'].includes(b)) state.bgMode = b;
    }
    const engRaw = str(src.engine);
    if (engRaw && ['realtime', 'ffmpeg'].includes(engRaw.toLowerCase())) state.engine = engRaw.toLowerCase();
    if (bool(src.loop) !== null) { state.loop = bool(src.loop); vid.loop = state.loop; }
    if (bool(src.muted) !== null) { state.muted = bool(src.muted); vid.muted = state.muted; }
    if (!state.loaded) {
      const vwN = num(src.vw ?? src.canvasWidth ?? src.videoWidth ?? (canvasPair ? wN : null));
      const vhN = num(src.vh ?? src.canvasHeight ?? src.videoHeight ?? (canvasPair ? hN : null));
      if (vwN !== null && vwN >= 160) state.vw = Math.round(vwN);
      if (vhN !== null && vhN >= 160) state.vh = Math.round(vhN);
      const durN = num(src.duration ?? src.durationSec ?? src.dur);
      if (durN !== null) {
        state.duration = Math.max(1, Math.min(600, durN));
        state.simTime = Math.min(state.simTime, state.duration);
      }
    }
    const fpsN = num(src.fps);
    if (fpsN === 24 || fpsN === 30) $('fpsSel').value = String(fpsN);
    if (str(src.audio) === 'mute' || str(src.audio) === 'keep') $('audioSel').value = str(src.audio);
    else if (bool(src.keepAudio) !== null) $('audioSel').value = bool(src.keepAudio) ? 'keep' : 'mute';
    syncPbUI();
  }

  function capturePbAI() {
    return {
      style: state.style,
      height: state.height,
      barHeight: state.height,
      position: state.position,
      inset: state.inset,
      radius: state.radius,
      trackOp: state.trackOp,
      color1: state.color1,
      color2: state.color2,
      primary: state.color1,
      accent: state.color2,
      ease: state.ease,
      pill: state.pill,
      pillText: state.pillText,
      title: state.pillText,
      label: state.pillText,
      font: state.pillFontName,
      chapMode: state.chapMode,
      chapCount: state.chapCount,
      chapBreaks: state.chapBreaks,
      bgMode: state.bgMode,
      transparent: state.bgMode === 'nobg',
      engine: state.engine,
      loop: state.loop,
      muted: state.muted,
      duration: Math.round(state.duration * 100) / 100,
      vw: state.vw,
      vh: state.vh,
      width: state.vw,
      canvasHeight: state.vh,
      fps: Number($('fpsSel').value) || 30,
      audio: $('audioSel').value
    };
  }

  function describePbAI(s) {
    try {
      const st = s && PB_STYLE_NAMES[s.style];
      let txt = st ? `${st} bar` : 'Progress bar';
      if (s && s.position) txt += `, ${s.position}`;
      const hgt = s && (s.barHeight ?? s.height);
      if (hgt) txt += `, ${hgt}px`;
      if (s && (s.transparent === true || s.bgMode === 'nobg' || s.bg === 'nobg')) txt += ', transparent BG';
      return txt;
    } catch {
      return 'Loaded editable AI preset';
    }
  }

  if (window.HeliumAI && window.HeliumAI.init) {
    window.HeliumAI.init('progress-bar', {
      slug: '/progress-bar',
      apply: applyPbAI,
      capture: capturePbAI,
      describe: describePbAI
    });
  }
})();
