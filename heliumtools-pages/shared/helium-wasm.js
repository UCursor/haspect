/* Helium Tools - Rust WebAssembly DSP & Image Kernel Bridge */
(() => {
  'use strict';

  let exportsRef = null;
  let loadPromise = null;

  async function load() {
    if (exportsRef) return exportsRef;
    if (loadPromise) return loadPromise;

    loadPromise = (async () => {
      try {
        const resp = await fetch('./shared/helium_dsp.wasm');
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const bytes = await resp.arrayBuffer();
        const { instance } = await WebAssembly.instantiate(bytes, {});
        exportsRef = instance.exports;
        return exportsRef;
      } catch (err) {
        console.warn('[HeliumWasm] Fallback to JS kernel:', err && err.message ? err.message : err);
        loadPromise = null;
        return null;
      }
    })();

    return loadPromise;
  }

  function resizeLanczos3(srcRgba, srcW, srcH, dstW, dstH) {
    if (!exportsRef) return null;
    const ex = exportsRef;
    const srcLen = srcW * srcH * 4;
    const dstLen = dstW * dstH * 4;
    const srcPtr = ex.alloc(srcLen);
    const dstPtr = ex.alloc(dstLen);
    if (!srcPtr || !dstPtr) {
      if (srcPtr) ex.dealloc(srcPtr, srcLen);
      if (dstPtr) ex.dealloc(dstPtr, dstLen);
      return null;
    }
    try {
      new Uint8Array(ex.memory.buffer, srcPtr, srcLen).set(
        srcRgba instanceof Uint8Array ? srcRgba : new Uint8Array(srcRgba.buffer, srcRgba.byteOffset, srcLen)
      );
      const rc = ex.lanczos3_resize_rgba(srcPtr, srcW, srcH, dstPtr, dstW, dstH);
      if (rc !== 0) return null;
      return new Uint8ClampedArray(new Uint8Array(ex.memory.buffer, dstPtr, dstLen).slice());
    } finally {
      ex.dealloc(srcPtr, srcLen);
      ex.dealloc(dstPtr, dstLen);
    }
  }

  function enhanceCAS(rgba, w, h, sharpPct, contrastPct, denoisePct, vibPct, origRgba, blendPct) {
    if (!exportsRef) return false;
    const ex = exportsRef;
    const len = w * h * 4;
    const bufPtr = ex.alloc(len);
    const origPtr = origRgba ? ex.alloc(len) : 0;
    if (!bufPtr || (origRgba && !origPtr)) {
      if (bufPtr) ex.dealloc(bufPtr, len);
      if (origPtr) ex.dealloc(origPtr, len);
      return false;
    }
    try {
      new Uint8Array(ex.memory.buffer, bufPtr, len).set(
        rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer, rgba.byteOffset, len)
      );
      if (origPtr && origRgba) {
        new Uint8Array(ex.memory.buffer, origPtr, len).set(
          origRgba instanceof Uint8Array ? origRgba : new Uint8Array(origRgba.buffer, origRgba.byteOffset, len)
        );
      }
      const rc = ex.cas_enhance_rgba(bufPtr, w, h, sharpPct, contrastPct, denoisePct, vibPct, origPtr, blendPct);
      if (rc !== 0) return false;
      rgba.set(new Uint8Array(ex.memory.buffer, bufPtr, len));
      return true;
    } finally {
      ex.dealloc(bufPtr, len);
      if (origPtr) ex.dealloc(origPtr, len);
    }
  }

  function computeRmsPeaks(pcmFloat32, numBins) {
    if (!exportsRef) return null;
    const ex = exportsRef;
    const n = pcmFloat32.length;
    const inBytes = n * 4;
    const outBytes = numBins * 4;
    const inPtr = ex.alloc(inBytes);
    const outPtr = ex.alloc(outBytes);
    if (!inPtr || !outPtr) {
      if (inPtr) ex.dealloc(inPtr, inBytes);
      if (outPtr) ex.dealloc(outPtr, outBytes);
      return null;
    }
    try {
      new Float32Array(ex.memory.buffer, inPtr, n).set(pcmFloat32);
      const rc = ex.compute_rms_peaks(inPtr, n, outPtr, numBins);
      if (rc !== 0) return null;
      return new Float32Array(new Float32Array(ex.memory.buffer, outPtr, numBins).slice());
    } finally {
      ex.dealloc(inPtr, inBytes);
      ex.dealloc(outPtr, outBytes);
    }
  }

  function gateAndNormalize(pcmFloat32, threshold, attackCoeff, releaseCoeff, targetPeak) {
    if (!exportsRef) return null;
    const ex = exportsRef;
    const n = pcmFloat32.length;
    const bytes = n * 4;
    const ptr = ex.alloc(bytes);
    if (!ptr) return null;
    try {
      new Float32Array(ex.memory.buffer, ptr, n).set(pcmFloat32);
      const outPeak = ex.apply_gate_and_normalize(ptr, n, threshold, attackCoeff, releaseCoeff, targetPeak);
      pcmFloat32.set(new Float32Array(ex.memory.buffer, ptr, n));
      return outPeak;
    } finally {
      ex.dealloc(ptr, bytes);
    }
  }

  window.HeliumWasm = {
    load,
    isReady: () => Boolean(exportsRef),
    resizeLanczos3,
    enhanceCAS,
    computeRmsPeaks,
    gateAndNormalize
  };

  // Start warm-loading immediately in the background
  load();
})();
