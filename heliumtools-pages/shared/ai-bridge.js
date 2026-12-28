/* Helium Tools - Interactive AI Co-Edit Bridge (zero-backend live editable state sharing) */
(() => {
  'use strict';

  function b64UrlEncode(str) {
    try {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch {
      return '';
    }
  }

  function b64UrlDecode(b64) {
    try {
      let s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
      while (s.length % 4) s += '=';
      const bin = atob(s);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch {
      return '';
    }
  }

  function encodeState(obj) {
    return b64UrlEncode(JSON.stringify(obj));
  }

  function decodeState(raw) {
    if (!raw) return null;
    try {
      const s = raw.trim();
      if (s.startsWith('{') || s.startsWith('[')) return JSON.parse(s);
      const dec = b64UrlDecode(s);
      return dec ? JSON.parse(dec) : null;
    } catch {
      return null;
    }
  }

  function parseIncomingPayload() {
    try {
      const sp = new URLSearchParams(location.search);
      const aiRaw = sp.get('ai') || sp.get('state') || sp.get('plan');
      if (aiRaw) {
        const parsed = decodeState(aiRaw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
      // Also accept friendly flat query params (?title=...&bg=...&style=...&from=...&to=...)
      const flat = {};
      let count = 0;
      for (const [k, v] of sp.entries()) {
        if (k === 'v' || k === 'utm_source' || k === 'utm_medium') continue;
        if (v === 'true') flat[k] = true;
        else if (v === 'false') flat[k] = false;
        else if (v !== '' && !Number.isNaN(Number(v)) && /^-?\d+(\.\d+)?$/.test(v)) flat[k] = Number(v);
        else flat[k] = v;
        count++;
      }
      if (count > 0) return flat;
    } catch {}
    return null;
  }

  function makeLiveUrl(slugOrPath, stateObj) {
    const origin = (typeof location !== 'undefined' && /^https?:/.test(location.protocol))
      ? location.origin
      : 'https://helium-tools.pages.dev';
    let path = slugOrPath || location.pathname;
    if (!path.startsWith('/')) path = '/' + path;
    const enc = encodeState(stateObj);
    return `${origin}${path}?ai=${enc}`;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
  }

  function buildRefinePrompt(toolId, stateObj, liveUrl) {
    return [
      `I am editing in Helium Tools (${toolId}) and want your help refining my current work.`,
      `Live editable link: ${liveUrl}`,
      `Current editable JSON state:`,
      JSON.stringify(stateObj, null, 2),
      `Reply with an updated JSON object (same keys) or a new Helium Tools ?ai= link so I can load your changes straight into the editor.`
    ].join('\n');
  }

  let activeBridge = null;

  function removeBar() {
    document.querySelectorAll('.ht-ai-bar, .ht-ai-modal-backdrop').forEach(el => el.remove());
  }

  function openJsonModal(bridge) {
    document.querySelectorAll('.ht-ai-modal-backdrop').forEach(el => el.remove());
    const current = bridge.capture ? bridge.capture() : {};
    const liveUrl = makeLiveUrl(bridge.slug, current);
    const refinePrompt = buildRefinePrompt(bridge.toolId, current, liveUrl);
    const encPrompt = encodeURIComponent(refinePrompt);

    const backdrop = document.createElement('div');
    backdrop.className = 'ht-ai-modal-backdrop';
    backdrop.innerHTML = `
      <div class="ht-ai-modal" role="dialog" aria-modal="true" aria-label="AI Co-Edit Bridge">
        <div class="ht-ai-modal-head">
          <div>
            <h3>AI Co-Edit Bridge</h3>
            <p>Work alongside ChatGPT, Claude, or Cursor. Every setting below stays 100% live and editable.</p>
          </div>
          <button type="button" class="btn btn-ghost btn-icon" id="htAiCloseBtn" aria-label="Close"><span class="ms sm">close</span></button>
        </div>

        <div class="ht-ai-modal-section">
          <div class="ht-ai-modal-row">
            <span class="ht-ai-modal-lbl">Continue editing with AI</span>
            <div class="ht-ai-launchers">
              <a class="ht-ai-ico-link" href="https://chatgpt.com/?q=${encPrompt}" target="_blank" rel="noopener" title="Send current state to ChatGPT">
                <img class="for-light" src="./shared/ai/chatgpt-icon-black.svg" alt="ChatGPT" width="18" height="18" />
                <img class="for-dark" src="./shared/ai/chatgpt-icon-white.svg" alt="ChatGPT" width="18" height="18" />
              </a>
              <a class="ht-ai-ico-link" href="https://claude.ai/new?q=${encPrompt}" target="_blank" rel="noopener" title="Send current state to Claude">
                <img src="./shared/ai/claude-spark.svg" alt="Claude" width="18" height="18" />
              </a>
              <a class="ht-ai-ico-link" href="https://cursor.com/link/prompt?text=${encPrompt}" target="_blank" rel="noopener" title="Send current state to Cursor">
                <img class="for-light" src="./shared/ai/cursor-cube-light.svg" alt="Cursor" width="17" height="19" />
                <img class="for-dark" src="./shared/ai/cursor-cube-dark.svg" alt="Cursor" width="17" height="19" />
              </a>
              <button type="button" class="btn btn-xs" id="htAiCopyLinkBtn"><span class="ms sm">link</span>Copy live link</button>
              <button type="button" class="btn btn-xs" id="htAiCopyPromptBtn"><span class="ms sm">content_copy</span>Copy prompt</button>
            </div>
          </div>
        </div>

        <div class="ht-ai-modal-section">
          <label class="ht-ai-modal-lbl" for="htAiJsonArea">Live Editable State JSON (paste AI output here &amp; apply)</label>
          <textarea id="htAiJsonArea" class="ht-ai-textarea" spellcheck="false">${JSON.stringify(current, null, 2)}</textarea>
          <div class="ht-ai-modal-foot">
            <span class="ht-ai-hint">Tip: AI can also give you a clickable <code>?ai=...</code> URL that opens this tool pre-filled.</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-xs" id="htAiRefreshBtn"><span class="ms sm">refresh</span>Read current</button>
              <button type="button" class="btn btn-primary btn-xs" id="htAiApplyBtn"><span class="ms sm">check</span>Apply to canvas</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const close = () => backdrop.remove();
    backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
    backdrop.querySelector('#htAiCloseBtn').onclick = close;
    const area = backdrop.querySelector('#htAiJsonArea');

    backdrop.querySelector('#htAiCopyLinkBtn').onclick = async () => {
      const st = bridge.capture ? bridge.capture() : current;
      await copyText(makeLiveUrl(bridge.slug, st));
      window.HeliumShell && window.HeliumShell.toast('Live editable link copied');
    };
    backdrop.querySelector('#htAiCopyPromptBtn').onclick = async () => {
      const st = bridge.capture ? bridge.capture() : current;
      await copyText(buildRefinePrompt(bridge.toolId, st, makeLiveUrl(bridge.slug, st)));
      window.HeliumShell && window.HeliumShell.toast('AI co-edit prompt copied');
    };
    backdrop.querySelector('#htAiRefreshBtn').onclick = () => {
      const st = bridge.capture ? bridge.capture() : {};
      area.value = JSON.stringify(st, null, 2);
    };
    backdrop.querySelector('#htAiApplyBtn').onclick = () => {
      try {
        const next = decodeState(area.value);
        if (!next || typeof next !== 'object') throw new Error('Expected a JSON object');
        if (bridge.apply) bridge.apply(next);
        window.HeliumShell && window.HeliumShell.toast('Applied AI state to editor');
        close();
      } catch (err) {
        window.HeliumShell && window.HeliumShell.toast('Invalid JSON: ' + err.message, true);
      }
    };
  }

  function mountCoEditBanner(bridge, incoming) {
    removeBar();
    const page = document.querySelector('.ht-page');
    if (!page) return;
    let summary = incoming._note || incoming._aiTitle || incoming.note || '';
    if (!summary && bridge.describe) {
      try {
        const liveState = bridge.capture ? bridge.capture() : incoming;
        summary = bridge.describe(liveState) || '';
      } catch {}
    }
    if (!summary) summary = 'Loaded editable AI preset';
    const bar = document.createElement('div');
    bar.className = 'ht-ai-bar';
    bar.innerHTML = `
      <div class="ht-ai-bar-l">
        <span class="ht-ai-dot" aria-hidden="true"></span>
        <span class="ht-ai-tag">AI Co-Edit</span>
        <span class="ht-ai-summary">${String(summary).replace(/[<>&"]/g, '')}</span>
      </div>
      <div class="ht-ai-bar-r">
        <button type="button" class="btn btn-xs" id="htAiBarSync"><span class="ms sm">sync_alt</span>Sync / Refine with AI</button>
        <button type="button" class="btn btn-xs" id="htAiBarCopy"><span class="ms sm">link</span>Copy link</button>
        <button type="button" class="btn btn-ghost btn-icon" id="htAiBarDismiss" aria-label="Dismiss banner"><span class="ms sm">close</span></button>
      </div>
    `;
    page.insertBefore(bar, page.firstChild);
    bar.querySelector('#htAiBarSync').onclick = () => openJsonModal(bridge);
    bar.querySelector('#htAiBarCopy').onclick = async () => {
      const st = bridge.capture ? bridge.capture() : incoming;
      await copyText(makeLiveUrl(bridge.slug, st));
      window.HeliumShell && window.HeliumShell.toast('Updated editable link copied');
    };
    bar.querySelector('#htAiBarDismiss').onclick = () => bar.remove();
  }

  function init(toolId, opts = {}) {
    removeBar();
    const toolMeta = (window.HeliumShell && window.HeliumShell.TOOLS || []).find(t => t.id === toolId);
    const slug = opts.slug || (toolMeta ? toolMeta.slug : '/' + toolId);
    activeBridge = {
      toolId,
      slug,
      pageEl: document.querySelector('.ht-page') || document.getElementById('ht-app'),
      apply: typeof opts.apply === 'function' ? opts.apply : null,
      capture: typeof opts.capture === 'function' ? opts.capture : null,
      describe: typeof opts.describe === 'function' ? opts.describe : null
    };

    const incoming = parseIncomingPayload();
    if (incoming && activeBridge.apply) {
      try {
        activeBridge.apply(incoming);
        mountCoEditBanner(activeBridge, incoming);
      } catch (err) {
        console.warn('[HeliumAI] Failed applying incoming payload:', err);
      }
    }
    return {
      incoming,
      openBridge: () => openJsonModal(activeBridge),
      makeUrl: st => makeLiveUrl(slug, st || (activeBridge.capture ? activeBridge.capture() : {}))
    };
  }

  function openCurrent() {
    if (activeBridge && (!activeBridge.pageEl || activeBridge.pageEl.isConnected)) {
      openJsonModal(activeBridge);
      return;
    }
    activeBridge = null;
    const aiHref = window.HeliumShell ? window.HeliumShell.buildLink('ai-studio') : './ai-studio.html';
    if (window.HeliumShell && window.HeliumShell.navigateSpa) window.HeliumShell.navigateSpa(aiHref);
    else location.href = aiHref;
  }

  window.HeliumAI = {
    init,
    openCurrent,
    encodeState,
    decodeState,
    makeLiveUrl,
    parseIncomingPayload,
    buildRefinePrompt
  };
})();
