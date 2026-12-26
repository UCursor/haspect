/* Helium Tools - Blood WebAssembly DSP & Image Kernel Bridge (24.2 KB, zero imports, caps: []) */
(() => {
  'use strict';

  let exportsRef = null;
  let loadPromise = null;

  async function load() {
    if (exportsRef) return exportsRef;
    if (loadPromise) return loadPromise;

    loadPromise = (async () => {
      try {
        const resp = await fetch('./shared/helium_dsp.wasm?v=20261226e');
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const bytes = await resp.arrayBuffer();
        const { instance } = await WebAssembly.instantiate(bytes, {});
        const ex = instance.exports;
        if (typeof ex.__wasm_call_ctors === 'function') ex.__wasm_call_ctors();
        exportsRef = ex;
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
    const srcPtr = ex.blood_alloc(srcLen, 16) >>> 0;
    const dstPtr = ex.blood_alloc(dstLen, 16) >>> 0;
    if (!srcPtr || !dstPtr) {
      if (srcPtr) ex.blood_free(srcPtr, srcLen);
      if (dstPtr) ex.blood_free(dstPtr, dstLen);
      return null;
    }
    try {
      new Uint8Array(ex.memory.buffer, srcPtr, srcLen).set(
        srcRgba instanceof Uint8Array ? srcRgba : new Uint8Array(srcRgba.buffer, srcRgba.byteOffset, srcLen)
      );
      const rc = ex.lanczos3_resize_rgba(srcPtr, srcLen, srcW, srcH, dstPtr, dstLen, dstW, dstH);
      if (rc !== 0) return null;
      return new Uint8ClampedArray(new Uint8Array(ex.memory.buffer, dstPtr, dstLen).slice());
    } finally {
      ex.blood_free(srcPtr, srcLen);
      ex.blood_free(dstPtr, dstLen);
    }
  }

  function enhanceCAS(rgba, w, h, sharpPct, contrastPct, denoisePct, vibPct, origRgba, blendPct) {
    if (!exportsRef) return false;
    const ex = exportsRef;
    const len = w * h * 4;
    const bufPtr = ex.blood_alloc(len, 16) >>> 0;
    const origPtr = origRgba ? (ex.blood_alloc(len, 16) >>> 0) : 0;
    if (!bufPtr || (origRgba && !origPtr)) {
      if (bufPtr) ex.blood_free(bufPtr, len);
      if (origPtr) ex.blood_free(origPtr, len);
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
      const rc = ex.cas_enhance_rgba(
        bufPtr, len, w, h,
        sharpPct, contrastPct, denoisePct, vibPct,
        origPtr, origRgba ? len : 0, blendPct
      );
      if (rc !== 0) return false;
      rgba.set(new Uint8Array(ex.memory.buffer, bufPtr, len));
      return true;
    } finally {
      ex.blood_free(bufPtr, len);
      if (origPtr) ex.blood_free(origPtr, len);
    }
  }

  function computeRmsPeaks(pcmFloat32, numBins) {
    if (!exportsRef) return null;
    const ex = exportsRef;
    const n = pcmFloat32.length;
    const inBytes = n * 4;
    const outBytes = numBins * 4;
    const inPtr = ex.blood_alloc(inBytes, 16) >>> 0;
    const outPtr = ex.blood_alloc(outBytes, 16) >>> 0;
    if (!inPtr || !outPtr) {
      if (inPtr) ex.blood_free(inPtr, inBytes);
      if (outPtr) ex.blood_free(outPtr, outBytes);
      return null;
    }
    try {
      new Float32Array(ex.memory.buffer, inPtr, n).set(pcmFloat32);
      const rc = ex.compute_rms_peaks(inPtr, n, outPtr, numBins);
      if (rc !== 0) return null;
      return new Float32Array(new Float32Array(ex.memory.buffer, outPtr, numBins).slice());
    } finally {
      ex.blood_free(inPtr, inBytes);
      ex.blood_free(outPtr, outBytes);
    }
  }

  function gateAndNormalize(pcmFloat32, threshold, attackCoeff, releaseCoeff, targetPeak) {
    if (!exportsRef) return null;
    const ex = exportsRef;
    const n = pcmFloat32.length;
    const bytes = n * 4;
    const ptr = ex.blood_alloc(bytes, 16) >>> 0;
    if (!ptr) return null;
    try {
      new Float32Array(ex.memory.buffer, ptr, n).set(pcmFloat32);
      const outPeak = ex.apply_gate_and_normalize(ptr, n, threshold, attackCoeff, releaseCoeff, targetPeak);
      pcmFloat32.set(new Float32Array(ex.memory.buffer, ptr, n));
      return outPeak;
    } finally {
      ex.blood_free(ptr, bytes);
    }
  }

  window.HeliumWasm = {
    engine: 'blood-wasm',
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
