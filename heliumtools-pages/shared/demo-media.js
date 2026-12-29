/**
 * Helium Tools - Shared Zero-Asset Synthetic Demo Media Generator
 * Generates short local WAV, animated WebM video, and crisp test PNG Files
 * entirely in the browser so visitors can try any tool in one click.
 */
(() => {
  'use strict';

  function writeAscii(view, offset, str) {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  }

  function encodeWavMono16(samples, sampleRate) {
    const numSamples = samples.length;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    writeAscii(view, 0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeAscii(view, 8, 'WAVE');
    writeAscii(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeAscii(view, 36, 'data');
    view.setUint32(40, numSamples * 2, true);
    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  /**
   * 5.4s mono WAV with speech-like harmonic bursts, light hiss floor (for Audio Cleaner),
   * and a clear 1.5s silent gap (1.45s - 2.95s) plus a 0.75s pause (4.05s - 4.80s)
   * so Silence Cutter immediately detects dead air.
   */
  function makeAudioFile(opts = {}) {
    const name = opts.name || 'helium-demo-audio.wav';
    const sampleRate = opts.sampleRate || 22050;
    const duration = opts.duration || 5.4;
    const total = Math.floor(sampleRate * duration);
    const samples = new Float32Array(total);
    const segments = [
      { s: 0.15, e: 1.45, f0: 195 },
      { s: 2.95, e: 4.05, f0: 220 },
      { s: 4.80, e: 5.25, f0: 175 }
    ];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 1073741823.5) - 1;
    };

    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      let val = 0;
      let inSpeech = false;
      for (const seg of segments) {
        if (t >= seg.s && t <= seg.e) {
          inSpeech = true;
          const u = t - seg.s;
          const len = seg.e - seg.s;
          const fade = Math.min(1, u / 0.04, (len - u) / 0.06);
          const syll = 0.55 + 0.45 * Math.sin(u * Math.PI * 5.2);
          const pitch = seg.f0 + 28 * Math.sin(u * Math.PI * 2.4);
          const voiced =
            0.52 * Math.sin(2 * Math.PI * pitch * u) +
            0.26 * Math.sin(2 * Math.PI * pitch * 2.0 * u) +
            0.12 * Math.sin(2 * Math.PI * pitch * 3.0 * u);
          val = voiced * fade * syll * 0.72 + rand() * 0.012;
          break;
        }
      }
      // Subtle floor only during quiet room parts outside dead-air silence
      if (!inSpeech && opts.withNoiseFloor) {
        val = rand() * 0.008;
      }
      samples[i] = val;
    }
    const blob = encodeWavMono16(samples, sampleRate);
    return new File([blob], name, { type: 'audio/wav' });
  }

  function pickVideoMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = [
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4'
    ];
    return candidates.find(m => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
  }

  function drawDemoFrame(ctx, w, h, p, variant) {
    const isAlt = variant % 2 === 1;
    const g = ctx.createLinearGradient(0, 0, w, h);
    if (isAlt) {
      g.addColorStop(0, '#0f172a');
      g.addColorStop(0.55, '#1e1b4b');
      g.addColorStop(1, '#312e81');
    } else {
      g.addColorStop(0, '#050816');
      g.addColorStop(0.55, '#111942');
      g.addColorStop(1, '#27359c');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle hairline grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    const step = Math.round(w / 12);
    for (let x = step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Smooth orbiting geometric shapes
    const ang = p * Math.PI * 2 + (isAlt ? Math.PI : 0);
    const cx = w * 0.5 + Math.cos(ang) * w * 0.14;
    const cy = h * 0.48 + Math.sin(ang * 1.2) * h * 0.12;
    const r = Math.min(w, h) * 0.17;
    const rg = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
    rg.addColorStop(0, isAlt ? '#fcd34d' : '#a5b4fc');
    rg.addColorStop(0.55, isAlt ? '#d97706' : '#4050d0');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Accent pill ring
    const bx = w * (0.14 + 0.72 * p);
    const by = h * (0.72 - 0.14 * Math.sin(p * Math.PI));
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Clean label & timecode
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(h * 0.085)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isAlt ? 'HELIUM DEMO · CLIP B' : 'HELIUM DEMO · CLIP A', w * 0.5, h * 0.42);

    ctx.fillStyle = 'rgba(226,232,255,0.82)';
    ctx.font = `600 ${Math.round(h * 0.048)}px "JetBrains Mono", ui-monospace, monospace`;
    const secs = (p * 3.0).toFixed(2);
    ctx.fillText(`00:0${secs}  ·  ${w}x${h}`, w * 0.5, h * 0.55);

    // Bottom progress rail
    const pad = w * 0.12;
    const barW = w - pad * 2;
    const barY = h * 0.86;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(pad, barY, barW, 5);
    ctx.fillStyle = isAlt ? '#f59e0b' : '#7f8eff';
    ctx.fillRect(pad, barY, barW * p, 5);
  }

  // Minimal EBML Info.Duration patcher so Chromium MediaRecorder WebM files
  // report a finite duration (never Infinity:0NaN) in <video> elements.
  async function fixWebmDuration(blob, durationMs) {
    try {
      const buf = new Uint8Array(await blob.arrayBuffer());
      const readVintLen = (b) => {
        for (let i = 0; i < 8; i++) if (b & (0x80 >> i)) return i + 1;
        return 0;
      };
      const readVintVal = (arr, pos, len, keepMarker = false) => {
        let v = keepMarker ? arr[pos] : (arr[pos] & (0xff >> len));
        for (let i = 1; i < len; i++) v = v * 256 + arr[pos + i];
        return v;
      };
      const writeVint = (val, len) => {
        const out = new Uint8Array(len);
        let n = val;
        for (let i = len - 1; i >= 0; i--) { out[i] = n & 0xff; n = Math.floor(n / 256); }
        out[0] |= (0x80 >> (len - 1));
        return out;
      };
      // Locate Info element (0x1549A966) inside Segment (0x18538067)
      let infoIdPos = -1;
      for (let i = 0; i < Math.min(buf.length - 4, 256); i++) {
        if (buf[i] === 0x15 && buf[i + 1] === 0x49 && buf[i + 2] === 0xa9 && buf[i + 3] === 0x66) {
          infoIdPos = i;
          break;
        }
      }
      if (infoIdPos < 0) return blob;
      const sizePos = infoIdPos + 4;
      const sizeLen = readVintLen(buf[sizePos]);
      if (!sizeLen) return blob;
      const infoSize = readVintVal(buf, sizePos, sizeLen, false);
      if (infoSize === 0 || infoSize > buf.length) return blob;
      const infoEnd = sizePos + sizeLen + infoSize;

      // Build 11-byte Duration element: ID 0x4489 + size 0x88 + float64(durationMs)
      const durElem = new Uint8Array(11);
      durElem[0] = 0x44; durElem[1] = 0x89; durElem[2] = 0x88;
      new DataView(durElem.buffer).setFloat64(3, Math.max(100, durationMs), false);

      // Check if Duration element already exists inside Info
      for (let p = sizePos + sizeLen; p < infoEnd - 1; ) {
        const idLen = readVintLen(buf[p]);
        if (!idLen) break;
        const elemId = readVintVal(buf, p, idLen, true);
        const sLen = readVintLen(buf[p + idLen]);
        if (!sLen) break;
        const sVal = readVintVal(buf, p + idLen, sLen, false);
        if (elemId === 0x4489) {
          const dv = new DataView(buf.buffer, buf.byteOffset + p + idLen + sLen, sVal);
          if (sVal === 8) dv.setFloat64(0, durationMs, false);
          else if (sVal === 4) dv.setFloat32(0, durationMs, false);
          return new Blob([buf], { type: blob.type });
        }
        p += idLen + sLen + sVal;
      }

      // Insert Duration right at the end of Info and bump Info size (plus Segment size if finite)
      const newInfoSize = infoSize + durElem.length;
      const newSizeBytes = writeVint(newInfoSize, sizeLen);
      const maxForLen = Math.pow(2, 7 * sizeLen) - 2;
      if (newInfoSize > maxForLen) return blob;
      const out = new Uint8Array(buf.length + durElem.length);
      out.set(buf.subarray(0, sizePos), 0);
      out.set(newSizeBytes, sizePos);
      out.set(buf.subarray(sizePos + sizeLen, infoEnd), sizePos + sizeLen);
      out.set(durElem, infoEnd);
      out.set(buf.subarray(infoEnd), infoEnd + durElem.length);
      return new Blob([out], { type: blob.type });
    } catch {
      return blob;
    }
  }

  /**
   * Generates a ~2.8-3.0s animated WebM video File using Canvas + MediaRecorder.
   */
  function makeVideoFile(opts = {}) {
    const name = opts.name || (opts.variant ? 'helium-demo-clip-b.webm' : 'helium-demo-clip-a.webm');
    const width = opts.width || 640;
    const height = opts.height || 360;
    const durationMs = opts.durationMs || 2800;
    const fps = opts.fps || 24;
    const variant = opts.variant || 0;

    return new Promise((resolve, reject) => {
      const mime = pickVideoMime();
      if (!mime || !HTMLCanvasElement.prototype.captureStream) {
        reject(new Error('Your browser does not support in-browser video demo recording.'));
        return;
      }
      const cv = document.createElement('canvas');
      cv.width = width;
      cv.height = height;
      const ctx = cv.getContext('2d');
      drawDemoFrame(ctx, width, height, 0, variant);

      const stream = cv.captureStream(fps);
      const track = stream.getVideoTracks && stream.getVideoTracks()[0];
      let timer = null;

      let rec;
      try {
        rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1400000 });
      } catch {
        rec = new MediaRecorder(stream);
      }
      const chunks = [];
      rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      rec.onerror = err => {
        if (timer) clearInterval(timer);
        reject(err.error || new Error('Demo recording failed'));
      };
      rec.onstop = async () => {
        if (timer) clearInterval(timer);
        stream.getTracks().forEach(t => { try { t.stop(); } catch {} });
        const actualMs = Math.max(500, performance.now() - start);
        const type = (rec.mimeType || mime || 'video/webm').split(';')[0];
        let blob = new Blob(chunks, { type });
        if (type.includes('webm')) blob = await fixWebmDuration(blob, actualMs);
        const ext = type.includes('mp4') ? 'mp4' : 'webm';
        const finalName = name.replace(/\.(webm|mp4)$/i, '.' + ext);
        resolve(new File([blob], finalName, { type }));
      };

      const start = performance.now();
      const totalMs = Math.max(1200, durationMs);
      rec.start(100);
      timer = setInterval(() => {
        const elapsed = performance.now() - start;
        const p = Math.min(1, elapsed / totalMs);
        drawDemoFrame(ctx, width, height, p, variant);
        if (track && typeof track.requestFrame === 'function') {
          try { track.requestFrame(); } catch {}
        }
        if (elapsed >= totalMs) {
          clearInterval(timer);
          timer = null;
          setTimeout(() => {
            if (rec.state !== 'inactive') rec.stop();
          }, 120);
        }
      }, Math.max(20, Math.round(1000 / fps)));
    });
  }

  /**
   * Generates a crisp synthetic test PNG for Upscaler and Convert & Shrink.
   */
  function makeImageFile(opts = {}) {
    const name = opts.name || 'helium-demo-sample.png';
    const width = opts.width || 640;
    const height = opts.height || 400;
    return new Promise((resolve, reject) => {
      const cv = document.createElement('canvas');
      cv.width = width;
      cv.height = height;
      const ctx = cv.getContext('2d');

      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, '#070b1e');
      bg.addColorStop(0.5, '#192563');
      bg.addColorStop(1, '#3b4fd8');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Fine resolution grid
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      }
      for (let y = 0; y <= height; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
      }

      // Crisp geometric spheres
      const drawSphere = (cx, cy, r, c1, c2) => {
        const rg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.08, cx, cy, r);
        rg.addColorStop(0, c1);
        rg.addColorStop(1, c2);
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      };
      drawSphere(width * 0.24, height * 0.56, 72, '#fde68a', '#b45309');
      drawSphere(width * 0.78, height * 0.36, 56, '#bae6fd', '#0369a1');
      drawSphere(width * 0.68, height * 0.72, 34, '#a7f3d0', '#047857');

      // Sharp test typography
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 34px Inter, system-ui, sans-serif';
      ctx.fillText('HELIUM TEST CARD', width * 0.5, height * 0.22);

      ctx.fillStyle = 'rgba(226,232,255,0.9)';
      ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText(`${width}x${height} PNG  ·  100% LOCAL SYNTHETIC SAMPLE`, width * 0.5, height * 0.32);

      // Color swatch ramp bar
      const colors = ['#0f172a', '#334155', '#64748b', '#94a3b8', '#e2e8f0', '#4050d0', '#38bdf8', '#22c55e', '#f59e0b', '#ef4444'];
      const bw = 44, bh = 22, gap = 6;
      const startX = (width - (colors.length * bw + (colors.length - 1) * gap)) / 2;
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(startX + i * (bw + gap), height - 46, bw, bh);
      });

      cv.toBlob(blob => {
        if (!blob) return reject(new Error('Could not generate demo PNG'));
        resolve(new File([blob], name, { type: 'image/png' }));
      }, 'image/png');
    });
  }

  /**
   * Wire a "Try demo" button with busy state & safe error toast.
   */
  function bindDemoButton(btn, fn, busyLabel = 'Preparing demo…') {
    if (!btn) return;
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      if (btn.disabled) return;
      const origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = busyLabel;
      try {
        await fn();
      } catch (err) {
        if (window.HeliumShell && HeliumShell.toast) {
          HeliumShell.toast(err && err.message ? err.message : 'Failed to load demo', true);
        }
      } finally {
        btn.innerHTML = origHtml;
        btn.disabled = false;
      }
    });
  }

  window.HeliumDemo = { makeAudioFile, makeVideoFile, makeImageFile, bindDemoButton };
})();
