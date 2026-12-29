(() => {
  'use strict';

  HeliumShell.mountShell({
    activeId: 'home',
    title: 'Helium Tools',
    subtitle: ''
  });

  if (HeliumShell.wireSpotlights) HeliumShell.wireSpotlights(document);

  const AI_PROMPT =
    'I am using Helium Tools (https://helium-tools.pages.dev), an open-source suite of 24 local in-browser creator tools with an interactive AI Co-Edit bridge. Full tool & ?ai= URL schema: https://helium-tools.pages.dev/llms.txt. You can send me live editable links like https://helium-tools.pages.dev/timer?ai=<base64url-json>, /image-editor?ai=..., /lower-thirds?ai=..., /social-card?ai=..., /mockup?ai=..., /color-grade?ai=..., /pixel-dither?ai=..., /qr-barcode?ai=..., or multi-step plans at /ai?plan=<base64url-json> so I can open your work live in the editor and tweak it with you. Help me build my edit!';

  const encodedPrompt = encodeURIComponent(AI_PROMPT);
  const gptLink = document.getElementById('aiLinkChatgpt');
  const claudeLink = document.getElementById('aiLinkClaude');
  const cursorLink = document.getElementById('aiLinkCursor');
  if (gptLink) gptLink.href = 'https://chatgpt.com/?q=' + encodedPrompt;
  if (claudeLink) claudeLink.href = 'https://claude.ai/new?q=' + encodedPrompt;
  if (cursorLink) cursorLink.href = 'https://cursor.com/link/prompt?text=' + encodedPrompt;

  const exploreLink = document.getElementById('heroExploreLink');
  if (exploreLink) exploreLink.setAttribute('href', HeliumShell.buildLink('explore'));
  const aiStudioLink = document.getElementById('heroAiStudioLink');
  if (aiStudioLink) aiStudioLink.setAttribute('href', HeliumShell.buildLink('ai-studio'));

  // Aceternity Animated Tabs inside the Runner-style Studio Window
  const stageMeta = {
    captions: { addr: 'helium-tools.pages.dev/captions', href: HeliumShell.buildLink('captions') },
    'audio-clean': { addr: 'helium-tools.pages.dev/audio-clean', href: HeliumShell.buildLink('audio-clean') },
    'silence-cut': { addr: 'helium-tools.pages.dev/silence-cut', href: HeliumShell.buildLink('silence-cut') },
    thumbnail: { addr: 'helium-tools.pages.dev/image-editor', href: HeliumShell.buildLink('thumbnail') },
    timer: { addr: 'helium-tools.pages.dev/timer', href: HeliumShell.buildLink('timer') }
  };
  const tabWrap = document.getElementById('heroStageTabs');
  const tabPill = document.getElementById('stageTabPill');
  const winAddr = document.getElementById('winAddr');
  const winOpenBtn = document.getElementById('winOpenBtn');

  function moveTabPill(btn) {
    if (!btn || !tabPill) return;
    tabPill.style.width = btn.offsetWidth + 'px';
    tabPill.style.transform = 'translateX(' + btn.offsetLeft + 'px)';
  }
  function setStage(id) {
    if (!stageMeta[id]) return;
    tabWrap.querySelectorAll('.stage-tab').forEach(b => {
      const on = b.dataset.stage === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) moveTabPill(b);
    });
    document.querySelectorAll('.win-rail-item').forEach(b => b.classList.toggle('active', b.dataset.stageNav === id));
    document.querySelectorAll('.win-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === id));
    if (winAddr) winAddr.textContent = stageMeta[id].addr;
    if (winOpenBtn) winOpenBtn.setAttribute('href', stageMeta[id].href);
  }
  if (tabWrap) {
    const activeTab = tabWrap.querySelector('.stage-tab.active');
    requestAnimationFrame(() => moveTabPill(activeTab));
    window.addEventListener('resize', () => moveTabPill(tabWrap.querySelector('.stage-tab.active')), { passive: true });
    tabWrap.addEventListener('click', e => {
      const b = e.target.closest('.stage-tab');
      if (b) setStage(b.dataset.stage);
    });
    document.querySelectorAll('.win-rail-item').forEach(b => {
      b.addEventListener('click', () => setStage(b.dataset.stageNav));
    });
  }

  // Signature Bayer-dither Copy prompt for AI button
  const copyAiBtn = document.getElementById('copyAiPromptBtn');
  const copyAiTxt = document.getElementById('copyAiPromptTxt');
  const copyAiIco = document.getElementById('copyAiPromptIco');
  const spotCv = document.getElementById('btnSpotDither');
  let triggerSpotPulse = () => {};

  if (spotCv && copyAiBtn) {
    const sCtx = spotCv.getContext('2d');
    const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let sw = 1, sh = 1, sImg = null, hover = 0, tHover = 0, pulse = 0, rafId = 0;
    let px = 0.9, tpx = 0.9, py = 0.5, tpy = 0.5;
    const resizeSpot = () => {
      const r = copyAiBtn.getBoundingClientRect();
      sw = Math.max(1, Math.ceil(r.width / 2));
      sh = Math.max(1, Math.ceil(r.height / 2));
      spotCv.width = sw; spotCv.height = sh;
      sImg = sCtx.createImageData(sw, sh);
    };
    const renderSpot = () => {
      if (!spotCv.isConnected || !sImg) return;
      const d = sImg.data;
      const light = document.documentElement.getAttribute('data-theme') === 'light';
      const cr = light ? 12 : 4, cg = light ? 16 : 6, cb = light ? 36 : 16;
      const aspect = sw / Math.max(1, sh);
      const radius = 0.16 + hover * 0.04 + pulse * 0.18;
      const rippleR = (1 - pulse) * 1.15;
      for (let y = 0; y < sh; y++) {
        const yn = y / Math.max(1, sh - 1);
        const row = (y & 3) * 4;
        for (let x = 0; x < sw; x++) {
          const xn = x / Math.max(1, sw - 1);
          const dist = Math.hypot((xn - px) * aspect, yn - py) / aspect;
          let field = Math.max(0, 1.12 - dist / Math.max(0.06, radius));
          field = Math.max(field, Math.max(0, (xn - 0.85) / 0.15) * 0.96);
          if (pulse > 0.01) field += Math.exp(-Math.pow((dist - rippleR) * 14, 2)) * pulse * 1.05;
          const i = (y * sw + x) * 4;
          if (field > (B4[row + (x & 3)] + 0.5) / 16) { d[i] = cr; d[i + 1] = cg; d[i + 2] = cb; d[i + 3] = 235; }
          else { d[i + 3] = 0; }
        }
      }
      sCtx.putImageData(sImg, 0, 0);
    };
    const tick = () => {
      hover += (tHover - hover) * 0.18; px += (tpx - px) * 0.18; py += (tpy - py) * 0.18;
      pulse *= 0.88; if (pulse < 0.008) pulse = 0;
      renderSpot();
      if (pulse > 0 || Math.abs(hover - tHover) > 0.005) rafId = requestAnimationFrame(tick); else rafId = 0;
    };
    const wake = () => { if (!reduced && !rafId) rafId = requestAnimationFrame(tick); };
    triggerSpotPulse = () => { if (reduced) { renderSpot(); return; } pulse = 1; wake(); };
    resizeSpot(); renderSpot();
    window.addEventListener('resize', () => { resizeSpot(); renderSpot(); }, { passive: true });
    copyAiBtn.addEventListener('pointerenter', () => { tHover = 1; wake(); });
    copyAiBtn.addEventListener('pointerleave', () => { tHover = 0; tpx = 0.9; tpy = 0.5; wake(); });
    new MutationObserver(() => renderSpot()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  if (copyAiBtn) {
    const origHtml = copyAiTxt ? copyAiTxt.innerHTML : '';
    let tmr = 0;
    copyAiBtn.onclick = async () => {
      triggerSpotPulse();
      try { await navigator.clipboard.writeText(AI_PROMPT); } catch {
        const ta = document.createElement('textarea'); ta.value = AI_PROMPT;
        ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta);
        ta.select(); document.execCommand('copy'); ta.remove();
      }
      copyAiBtn.classList.add('copied');
      if (copyAiIco) copyAiIco.textContent = 'check';
      if (copyAiTxt) copyAiTxt.textContent = 'Copied prompt';
      HeliumShell.toast('AI prompt copied to clipboard');
      clearTimeout(tmr);
      tmr = setTimeout(() => {
        copyAiBtn.classList.remove('copied');
        if (copyAiIco) copyAiIco.textContent = 'content_copy';
        if (copyAiTxt) copyAiTxt.innerHTML = origHtml;
      }, 2000);
    };
  }

  // Clarasight-inspired halftone Bayer 4x4 sky dither
  (() => {
    const cv = document.getElementById('heroDither');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const CELL = 3;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 1, h = 1, img = null, last = 0;
    const size = () => {
      const r = cv.getBoundingClientRect();
      w = Math.max(1, Math.ceil(r.width / CELL));
      h = Math.max(1, Math.ceil(r.height / CELL));
      cv.width = w; cv.height = h;
      img = ctx.createImageData(w, h);
    };
    const draw = now => {
      if (!cv.isConnected || !img) return;
      const light = document.documentElement.getAttribute('data-theme') === 'light';
      const cr = light ? 64 : 138, cg = light ? 80 : 154, cb = light ? 208 : 255;
      const d = img.data;
      const t = now * 0.00028;
      for (let y = 0; y < h; y++) {
        const yn = y / Math.max(1, h - 1);
        const row = (y & 3) * 4;
        const band = light
          ? Math.pow(Math.max(0, (yn - 0.56) / 0.44), 1.65)
          : Math.exp(-Math.pow((yn - 0.62) * 2.4, 2)) * 0.72;
        for (let x = 0; x < w; x++) {
          const xn = x / w;
          const wave = 0.5 + 0.5 * Math.sin(xn * 5.2 + t * 2.0 + Math.sin(xn * 2.1 - t) * 1.2);
          const dx = xn - 0.5, dy = yn - 0.55;
          const radial = light ? 1 : Math.exp(-(dx * dx * 3.1 + dy * dy * 2.4));
          const f = band * (0.58 + 0.42 * wave) * radial;
          const i = (y * w + x) * 4;
          if (f > (B[row + (x & 3)] + 0.5) / 16) {
            d[i] = cr; d[i + 1] = cg; d[i + 2] = cb;
            d[i + 3] = light ? Math.round(45 + 165 * band) : Math.round(40 + 175 * f);
          } else { d[i + 3] = 0; }
        }
      }
      ctx.putImageData(img, 0, 0);
    };
    const loop = now => {
      if (!cv.isConnected) return;
      if (!document.hidden && now - last > 48) { last = now; draw(now); }
      requestAnimationFrame(loop);
    };
    size(); draw(performance.now());
    if (!reduced) requestAnimationFrame(loop);
    window.addEventListener('resize', () => { size(); draw(performance.now()); }, { passive: true });
    new MutationObserver(() => draw(performance.now())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  })();

  // Walkie-inspired circular dot-matrix pulsing orb
  (() => {
    const cv = document.getElementById('walkieOrb');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drawOrb = now => {
      if (!cv.isConnected) return;
      const light = document.documentElement.getAttribute('data-theme') === 'light';
      ctx.clearRect(0, 0, cv.width, cv.height);
      const cx = cv.width / 2, cy = cv.height / 2, R = 82, step = 12;
      const t = now * 0.0022;
      for (let y = -R; y <= R; y += step) {
        for (let x = -R; x <= R; x += step) {
          const dist = Math.hypot(x, y);
          if (dist > R) continue;
          const norm = 1 - dist / R;
          const wave = 0.5 + 0.5 * Math.sin(dist * 0.08 - t);
          const rad = 1.6 + norm * 2.2 * (0.65 + 0.35 * wave);
          ctx.fillStyle = light
            ? `rgba(64, 80, 208, ${(0.22 + norm * 0.72 * (0.7 + 0.3 * wave)).toFixed(2)})`
            : `rgba(148, 162, 255, ${(0.22 + norm * 0.75 * (0.7 + 0.3 * wave)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(cx + x, cy + y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
    const loop = now => { if (!cv.isConnected) return; if (!document.hidden) drawOrb(now); requestAnimationFrame(loop); };
    drawOrb(performance.now());
    if (!reduced) requestAnimationFrame(loop);
  })();

  // Static honest metrics (24, 0, 100%) - no count-up lag.
})();
