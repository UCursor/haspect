/* Helium Tools - Lazy FFmpeg.wasm Loader (100% Local Browser Processing) */
(() => {
  'use strict';

  // Route cross-origin ESM workers through a same-origin Blob loader so
  // @ffmpeg/ffmpeg@0.12.10 can spawn its CDN worker without a SecurityError.
  (function allowCrossOriginModuleWorkers() {
    const NativeWorker = window.Worker;
    if (!NativeWorker || NativeWorker.__heliumPatched) return;
    function HeliumWorker(url, options) {
      try {
        const abs = new URL(String(url), document.baseURI);
        if (options && options.type === 'module' && abs.origin !== location.origin) {
          const loader = URL.createObjectURL(
            new Blob([`import ${JSON.stringify(abs.href)};`], { type: 'text/javascript' })
          );
          return new NativeWorker(loader, options);
        }
      } catch { /* fall through to native Worker */ }
      return new NativeWorker(url, options);
    }
    HeliumWorker.prototype = NativeWorker.prototype;
    Object.setPrototypeOf(HeliumWorker, NativeWorker);
    HeliumWorker.__heliumPatched = true;
    window.Worker = HeliumWorker;
  })();

  let instance = null;
  let loadPromise = null;
  let activeProgressCb = null;
  let activeLogCb = null;

  async function toBlobUrl(url, mimeType) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch ${url} (${res.status})`);
    const buf = await res.arrayBuffer();
    return URL.createObjectURL(new Blob([buf], { type: mimeType }));
  }

  async function getFFmpeg({ onStatus, onProgress, onLog } = {}) {
    activeProgressCb = onProgress || null;
    activeLogCb = onLog || null;
    if (instance) return instance;
    if (loadPromise) return loadPromise;

    loadPromise = (async () => {
      try {
        if (onStatus) onStatus('Loading FFmpeg.wasm engine (~30 MB, cached after first run)...');
        const mod = await import('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js');
        const { FFmpeg } = mod;
        const ff = new FFmpeg();
        ff.on('progress', ({ progress }) => {
          if (activeProgressCb && typeof progress === 'number') {
            activeProgressCb(Math.max(0, Math.min(1, progress)));
          }
        });
        ff.on('log', ({ message }) => {
          if (activeLogCb) activeLogCb(message);
        });

        const coreBase = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';
        const [coreURL, wasmURL] = await Promise.all([
          toBlobUrl(`${coreBase}/ffmpeg-core.js`, 'text/javascript'),
          toBlobUrl(`${coreBase}/ffmpeg-core.wasm`, 'application/wasm')
        ]);
        await ff.load({ coreURL, wasmURL });
        instance = ff;
        if (onStatus) onStatus('FFmpeg.wasm ready');
        return ff;
      } catch (err) {
        loadPromise = null;
        throw err;
      }
    })();

    return loadPromise;
  }

  async function writeFile(ff, name, fileOrUint8) {
    const data = fileOrUint8 instanceof Uint8Array
      ? fileOrUint8
      : new Uint8Array(await fileOrUint8.arrayBuffer());
    await ff.writeFile(name, data);
  }

  async function safeDelete(ff, name) {
    try { await ff.deleteFile(name); } catch {}
  }

  function extOf(name, fallback = 'mp4') {
    const m = (name || '').match(/\.([a-z0-9]+)$/i);
    return m ? m[1].toLowerCase() : fallback;
  }

  window.HeliumFFmpeg = { getFFmpeg, writeFile, safeDelete, extOf };
})();
