/* Helium Tools - Shared Left Sidebar Navigation & Common Utilities */
(() => {
  'use strict';

  const PRETTY_HOST = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && !/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const routeFor = (slug, fallback) => PRETTY_HOST ? slug : fallback;

  const TOOLS = [
    { group: 'Suite', id: 'home', name: 'Home', slug: '/', href: routeFor('/', './index.html'), icon: 'grid_view', desc: 'Landing page' },
    { group: 'Suite', id: 'explore', name: 'Explore', slug: '/explore', href: routeFor('/explore', './explore.html'), icon: 'explore', desc: 'All 24 tools' },
    { group: 'Suite', id: 'ai-studio', name: 'AI Studio', slug: '/ai', href: routeFor('/ai', './ai-studio.html'), icon: 'terminal', desc: 'AI co-edit & workflows', featured: true },

    { group: 'Audio & Voice', id: 'captions', name: 'Auto Captions', slug: '/captions', href: routeFor('/captions', './captions.html'), icon: 'closed_caption', desc: 'Subtitles & styles', featured: true },
    { group: 'Audio & Voice', id: 'audio-clean', name: 'Audio Cleaner', slug: '/audio-clean', href: routeFor('/audio-clean', './audio-clean.html'), icon: 'equalizer', desc: 'EQ, gate & LUFS' },
    { group: 'Audio & Voice', id: 'silence-cut', name: 'Silence Cutter', slug: '/silence-cut', href: routeFor('/silence-cut', './silence-cut.html'), icon: 'content_cut', desc: 'Jump-cut pauses' },
    { group: 'Audio & Voice', id: 'waveform', name: 'Waveform', slug: '/waveform', href: routeFor('/waveform', './waveform.html'), icon: 'graphic_eq', desc: 'Extract & visualize' },
    { group: 'Audio & Voice', id: 'voice-fx', name: 'Voice FX', slug: '/voice-fx', href: routeFor('/voice-fx', './voice-fx.html'), icon: 'mic', desc: 'Voice effects & mic' },
    { group: 'Audio & Voice', id: 'audio-mixer', name: 'Audio Mixer', slug: '/audio-mixer', href: routeFor('/audio-mixer', './audio-mixer.html'), icon: 'sliders', desc: 'Multi-track & ducking' },

    { group: 'Video', id: 'trim-merge', name: 'Trim & Merge', slug: '/trim-merge', href: routeFor('/trim-merge', './trim-merge.html'), icon: 'movie_edit', desc: 'Cut & join clips' },
    { group: 'Video', id: 'reframe', name: 'Reframer', slug: '/reframe', href: routeFor('/reframe', './reframe.html'), icon: 'crop', desc: '9:16 / 1:1 / 4:5 crop' },
    { group: 'Video', id: 'speed', name: 'Speed Changer', slug: '/speed', href: routeFor('/speed', './speed.html'), icon: 'speed', desc: 'Slow-mo & ramps' },
    { group: 'Video', id: 'collage', name: 'Video Collage', slug: '/collage', href: routeFor('/collage', './collage.html'), icon: 'splitscreen', desc: 'Split-screen grids' },
    { group: 'Video', id: 'color-grade', name: 'Color Grader', slug: '/color-grade', href: routeFor('/color-grade', './color-grade.html'), icon: 'palette', desc: '16 LUTs & grading' },
    { group: 'Video', id: 'bg-remove', name: 'BG Remover', slug: '/bg-remove', href: routeFor('/bg-remove', './bg-remove.html'), icon: 'cut', desc: 'Chroma & alpha cutout' },

    { group: 'Design & Motion', id: 'thumbnail', name: 'Image Editor', slug: '/image-editor', href: routeFor('/image-editor', './thumbnail.html'), icon: 'layers', desc: 'Multi-layer editor', featured: true },
    { group: 'Design & Motion', id: 'timer', name: 'Timers & Counters', slug: '/timer', href: routeFor('/timer', './timer.html'), icon: 'timer', desc: 'Count down, up & numbers', featured: true },
    { group: 'Design & Motion', id: 'progress-bar', name: 'Progress Bar', slug: '/progress-bar', href: routeFor('/progress-bar', './progress-bar.html'), icon: 'linear_scale', desc: 'Animated bars' },
    { group: 'Design & Motion', id: 'lower-thirds', name: 'Lower Thirds', slug: '/lower-thirds', href: routeFor('/lower-thirds', './lower-thirds.html'), icon: 'subtitles', desc: 'Animated title plates' },
    { group: 'Design & Motion', id: 'mockup', name: 'Mockup Studio', slug: '/mockup', href: routeFor('/mockup', './mockup.html'), icon: 'devices', desc: 'Mac, phone & browser' },
    { group: 'Design & Motion', id: 'social-card', name: 'Code & Quote Card', slug: '/social-card', href: routeFor('/social-card', './social-card.html'), icon: 'code_blocks', desc: 'Shareable code & quotes' },
    { group: 'Design & Motion', id: 'pixel-dither', name: 'Pixel & Dither', slug: '/pixel-dither', href: routeFor('/pixel-dither', './pixel-dither.html'), icon: 'gradient', desc: 'Bayer, halftone & ASCII' },

    { group: 'Export & Utility', id: 'upscale', name: 'Upscaler', slug: '/upscale', href: routeFor('/upscale', './upscale.html'), icon: 'high_quality', desc: 'Sharpen & enlarge', featured: true },
    { group: 'Export & Utility', id: 'convert', name: 'Convert & Shrink', slug: '/convert', href: routeFor('/convert', './convert.html'), icon: 'sync_alt', desc: 'Format & compress' },
    { group: 'Export & Utility', id: 'gif-maker', name: 'GIF Maker', slug: '/gif-maker', href: routeFor('/gif-maker', './gif-maker.html'), icon: 'gif_box', desc: 'Looping GIFs' },
    { group: 'Export & Utility', id: 'frame-grabber', name: 'Frame Grabber', slug: '/frame-grabber', href: routeFor('/frame-grabber', './frame-grabber.html'), icon: 'screenshot', desc: 'Save video stills' },
    { group: 'Export & Utility', id: 'qr-barcode', name: 'QR Studio', slug: '/qr-barcode', href: routeFor('/qr-barcode', './qr-barcode.html'), icon: 'qr_code_2', desc: 'Styled SVG & PNG QR' }
  ];

  const LOGO_SVG = `<img src="./shared/logo.png" width="24" height="24" alt="" aria-hidden="true" />`;

  function buildSidebar(activeId) {
    const rail = document.createElement('aside');
    rail.className = 'ht-rail';
    rail.setAttribute('aria-label', 'Helium Tools navigation');

    let navHtml = '';
    let lastGroup = '';
    for (const t of TOOLS) {
      if (t.group !== lastGroup) {
        lastGroup = t.group;
        if (t.group !== 'Suite') {
          navHtml += `<div class="ht-rail-group" data-group="${t.group}">${t.group}</div>`;
        }
      }
      const cls = t.id === activeId ? 'ht-rail-link active' : 'ht-rail-link';
      navHtml += `<a class="${cls}" data-id="${t.id}" data-group="${t.group}" href="${t.href}" data-name="${t.name.toLowerCase()} ${t.desc.toLowerCase()} ${t.slug}" title="${t.name}"><span class="ht-ico-pill"><span class="ms sm">${t.icon}</span></span><span class="ht-label">${t.name}</span></a>`;
    }

    rail.innerHTML = `
      <div class="ht-rail-head">
        <a class="ht-brand" href="${routeFor('/', './index.html')}">${LOGO_SVG}<span>Helium Tools</span></a>
        <button id="htCollapseBtn" type="button" class="btn btn-ghost btn-icon" title="Collapse sidebar" aria-label="Collapse sidebar">
          <span class="ms sm">dock_to_left</span>
        </button>
      </div>
      <div class="ht-rail-search">
        <span class="ms sm ht-rail-search-ico" aria-hidden="true">search</span>
        <input id="htRailSearch" type="search" placeholder="Jump to tool..." aria-label="Filter tools" />
      </div>
      <nav class="ht-rail-nav">${navHtml}</nav>
      <div class="ht-rail-foot">
        <a href="https://github.com/UCursor/helium-tools" target="_blank" rel="noopener" title="MIT License on GitHub"><span class="ms sm">code</span><span class="ht-foot-text">GitHub</span></a>
        <a href="https://github.com/UCursor/helium-tools/blob/main/THIRD_PARTY_NOTICES.md" target="_blank" rel="noopener" class="ht-foot-text">Notices</a>
      </div>
    `;
    return rail;
  }

  let activeServiceId = 'suite';

  const SLUG_MAP = { thumbnail: 'image_editor' };

  function sanitizeSlug(s) {
    const key = String(s || activeServiceId || 'file').toLowerCase();
    if (SLUG_MAP[key]) return SLUG_MAP[key];
    return key.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'file';
  }

  function randomHex(len = 4) {
    try {
      const bytes = new Uint8Array(Math.ceil(len / 2));
      crypto.getRandomValues(bytes);
      return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').slice(0, len);
    } catch {
      return Math.floor(Math.random() * Math.pow(16, len)).toString(16).padStart(len, '0');
    }
  }

  function makeFilename(service, ext) {
    const slug = sanitizeSlug(service || activeServiceId);
    const cleanExt = String(ext || 'bin').toLowerCase().replace(/^\.+/, '').replace(/[^a-z0-9]/g, '') || 'bin';
    return `heliumtools_${slug}_0x${randomHex(4)}.${cleanExt}`;
  }

  function ensureHeliumFilename(filename) {
    const raw = String(filename || '');
    if (/^heliumtools_[a-z0-9_]+_0x[0-9a-f]+\.[a-z0-9]+$/i.test(raw)) return raw;
    const m = raw.match(/\.([a-z0-9]+)$/i);
    const ext = m ? m[1].toLowerCase() : 'bin';
    return makeFilename(activeServiceId, ext);
  }

  function mountUnifiedDitherShader() {
    if (document.getElementById('htShaderBg')) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'htShaderBg';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(canvas, document.body.firstChild);

    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) { canvas.remove(); return; }

    const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
    const fs = `
      precision mediump float;
      uniform vec2 u_res;
      uniform vec2 u_mouse;
      uniform float u_time;
      uniform float u_light;

      float bayer4(vec2 pos) {
        vec2 p = mod(floor(pos), 4.0);
        int idx = int(p.y) * 4 + int(p.x);
        float m = 0.0;
        if (idx == 0) m = 0.0;  else if (idx == 1) m = 8.0;  else if (idx == 2) m = 2.0;  else if (idx == 3) m = 10.0;
        else if (idx == 4) m = 12.0; else if (idx == 5) m = 4.0;  else if (idx == 6) m = 14.0; else if (idx == 7) m = 6.0;
        else if (idx == 8) m = 3.0;  else if (idx == 9) m = 11.0; else if (idx == 10) m = 1.0; else if (idx == 11) m = 9.0;
        else if (idx == 12) m = 15.0; else if (idx == 13) m = 7.0; else if (idx == 14) m = 13.0; else m = 5.0;
        return m / 16.0;
      }

      void main() {
        // Refined fine 2px 4x4 ordered Bayer dither - smooth organic Helium cobalt-indigo (#4050d0) glow
        float cell = 2.0;
        vec2 cellPos = floor(gl_FragCoord.xy / cell);
        vec2 uv = (cellPos * cell) / u_res;
        float aspect = u_res.x / max(u_res.y, 1.0);
        vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

        float t = u_time * 0.22;
        float mx = (u_mouse.x - 0.5) * 0.32;
        float my = (u_mouse.y - 0.5) * 0.14;

        // Smooth domain-warped mist rising organically from the bottom edge (no sharp zig-zags)
        vec2 q = p;
        q.x += sin(p.y * 2.1 + t) * 0.18 + cos(p.x * 1.4 - t * 0.6) * 0.08;
        q.y += cos(p.x * 2.4 - t * 0.7) * 0.09;

        float bottom = pow(clamp(1.0 - uv.y * 2.2, 0.0, 1.0), 1.55);
        float swell = 0.5 + 0.5 * sin(q.x * 2.0 + t * 0.6);
        float cursor = exp(-length(p - vec2(mx * aspect, -0.42 + my)) * 2.8) * 0.14;
        float field = clamp(bottom * (0.55 + 0.45 * swell) + cursor, 0.0, 1.0);
        field = smoothstep(0.08, 0.96, field);

        // Subtle crisp 4x4 Bayer dither across tonal steps
        float d = (bayer4(cellPos) - 0.5) * 0.15;
        float band = clamp(floor((field + d) * 6.0 + 0.5) / 6.0, 0.0, 1.0);

        // Dark mode: rich midnight sapphire -> crisp Helium cobalt #4050d0 -> vibrant #6375ff dither
        vec3 d0 = vec3(0.027, 0.035, 0.090);
        vec3 d1 = vec3(0.095, 0.125, 0.360);
        vec3 d2 = vec3(0.251, 0.314, 0.816);
        vec3 d3 = vec3(0.388, 0.459, 1.000);
        vec3 dark = mix(d0, d1, smoothstep(0.0, 0.45, band));
        dark = mix(dark, d2, smoothstep(0.45, 0.85, band));
        dark = mix(dark, d3, smoothstep(0.85, 1.0, band) * 0.65);

        // Light mode: crisp sky-indigo tint -> vibrant Helium #4050d0 dither at bottom
        vec3 l0 = vec3(0.933, 0.941, 1.000);
        vec3 l1 = vec3(0.835, 0.859, 0.995);
        vec3 l2 = vec3(0.580, 0.635, 0.970);
        vec3 l3 = vec3(0.251, 0.314, 0.816);
        vec3 light = mix(l0, l1, smoothstep(0.0, 0.48, band));
        light = mix(light, l2, smoothstep(0.48, 0.86, band));
        light = mix(light, l3, smoothstep(0.86, 1.0, band) * 0.55);

        gl_FragColor = vec4(mix(dark, light, u_light), 1.0);
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };
    const vSh = compile(gl.VERTEX_SHADER, vs);
    const fSh = compile(gl.FRAGMENT_SHADER, fs);
    if (!vSh || !fSh) { canvas.remove(); return; }

    const prog = gl.createProgram();
    gl.attachShader(prog, vSh);
    gl.attachShader(prog, fSh);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const locP = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(locP);
    gl.vertexAttribPointer(locP, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uLight = gl.getUniformLocation(prog, 'u_light');

    let mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5;
    window.addEventListener('pointermove', e => {
      tx = e.clientX / Math.max(1, window.innerWidth);
      ty = 1.0 - e.clientY / Math.max(1, window.innerHeight);
    }, { passive: true });

    const resize = () => {
      canvas.width = Math.max(1, Math.floor(window.innerWidth));
      canvas.height = Math.max(1, Math.floor(window.innerHeight));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let raf = 0;
    const draw = now => {
      mx += (tx - mx) * 0.06;
      my += (ty - my) * 0.06;
      const isLight = document.documentElement.getAttribute('data-theme') === 'light' ? 1.0 : 0.0;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uMouse, mx, my);
      gl.uniform1f(uTime, (now - t0) * 0.001);
      gl.uniform1f(uLight, isLight);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduced && !document.hidden) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !reduced) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
    });
    new MutationObserver(() => { if (reduced || document.hidden) draw(performance.now()); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  function mountShell({ activeId, title, subtitle, actionsHtml = '' }) {
    mountUnifiedDitherShader();
    activeServiceId = sanitizeSlug(activeId || 'suite');

    // In-place SPA update: keep sidebar, topbar, and live WebGL shader mounted!
    if (window.__htSpaSwapping && document.querySelector('.ht-layout')) {
      updateShellInPlace({ activeId, title, subtitle, actionsHtml });
      return;
    }

    const root = document.getElementById('ht-app') || document.body;
    const existingChildren = Array.from(root.childNodes);

    // Tag initial page-scoped <style> blocks so SPA navigation swaps them cleanly
    document.head.querySelectorAll('style:not([data-ht-page])').forEach(st => st.setAttribute('data-ht-page', '1'));

    const layout = document.createElement('div');
    layout.className = 'ht-layout';
    layout.classList.toggle('home-mode', activeId === 'home');
    document.documentElement.classList.toggle('ht-is-home', activeId === 'home');
    if (localStorage.getItem('ht-rail-collapsed') === '1') {
      layout.classList.add('rail-collapsed');
    }
    if (localStorage.getItem('ht-right-collapsed') === '1') {
      layout.classList.add('right-collapsed');
    }
    const savedTheme = localStorage.getItem('ht-theme') || 'light';
    if (savedTheme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }

    const rail = buildSidebar(activeId);
    const scrim = document.createElement('div');
    scrim.className = 'ht-scrim';

    const main = document.createElement('div');
    main.className = 'ht-main';

    const content = document.createElement('main');
    content.className = 'ht-page';
    for (const node of existingChildren) content.appendChild(node);
    const hasRightPanel = Boolean(content.querySelector('.ht-workspace > :nth-child(2)'));

    if (title) {
      const topbar = document.createElement('header');
      topbar.className = 'ht-topbar';
      const exploreHref = routeFor('/explore', './explore.html');
      const exploreActive = activeId === 'explore' ? ' active' : '';
      topbar.innerHTML = `
        <div class="ht-topbar-left">
          <button id="htMobMenuBtn" type="button" class="btn btn-ghost btn-icon ht-mob-menu" aria-label="Open tools menu">
            <span class="ms">menu</span>
          </button>
          <a class="ht-topbar-logo" href="${routeFor('/', './index.html')}" aria-label="Helium Tools Home">${LOGO_SVG}</a>
          <h1 class="ht-topbar-title">${title}</h1>
          ${subtitle ? `<span class="ht-topbar-sub">${subtitle}</span>` : ''}
        </div>
        <div class="ht-topbar-right">
          ${actionsHtml}
          <span class="uiv-tip-host" id="htAiTipHost"${activeId === 'home' ? ' style="display:none;"' : ''}>
            <button type="button" id="htAiCoEditBtn" class="btn btn-xs" aria-label="AI Co-Edit Bridge" aria-describedby="htAiTip" style="height:30px;padding:0 10px;border-radius:9px;">
              <span class="ms sm">terminal</span>
              <span class="ht-star-label">AI Bridge</span>
            </button>
            <span class="uiv-tip" id="htAiTip" role="tooltip">AI Co-Edit Bridge</span>
          </span>
          <span class="uiv-tip-host">
            <a id="htExploreBtn" class="btn btn-xs ht-explore-btn${exploreActive}" href="${exploreHref}" aria-label="Explore all 25 tools" aria-describedby="htExploreTip" style="height:30px;padding:0 10px;border-radius:9px;">
              <span class="ms sm">explore</span>
              <span class="ht-star-label">Explore</span>
            </a>
            <span class="uiv-tip" id="htExploreTip" role="tooltip">Explore all 25 tools</span>
          </span>
          <span class="uiv-tip-host">
            <a class="ht-gh-btn" href="https://github.com/UCursor/helium-tools" target="_blank" rel="noopener" aria-label="Star Helium Tools on GitHub" aria-describedby="htGhTip">
              <span class="ms sm ht-gh-star" aria-hidden="true">star</span>
              <span class="ht-star-label">Star on GitHub</span>
            </a>
            <span class="uiv-tip" id="htGhTip" role="tooltip">Open GitHub repo</span>
          </span>
          <div class="ht-theme-pill" id="htThemeSeg" role="group" aria-label="Color theme">
            <button type="button" data-theme-val="light" class="ht-theme-opt${savedTheme === 'light' ? ' active' : ''}" title="Light mode" aria-pressed="${savedTheme === 'light' ? 'true' : 'false'}">
              <span class="ms sm" aria-hidden="true">light_mode</span><span class="ht-star-label">Light</span>
            </button>
            <button type="button" data-theme-val="dark" class="ht-theme-opt${savedTheme !== 'light' ? ' active' : ''}" title="Dark mode" aria-pressed="${savedTheme !== 'light' ? 'true' : 'false'}">
              <span class="ms sm" aria-hidden="true">dark_mode</span><span class="ht-star-label">Dark</span>
            </button>
          </div>
          ${hasRightPanel ? `<button id="htRightCollapseBtn" type="button" class="btn btn-ghost btn-icon ht-right-toggle" title="Toggle right sidebar (])" aria-label="Toggle right sidebar"><span class="ms sm">dock_to_right</span></button>` : ''}
        </div>
      `;
      main.appendChild(topbar);
    }

    main.appendChild(content);

    layout.appendChild(rail);
    layout.appendChild(scrim);
    layout.appendChild(main);

    root.innerHTML = '';
    root.appendChild(layout);
    mountGlobalBackTop();
    mountProgressLoaders();

    // Light / Dark Mode segmented switch
    const themeSeg = document.getElementById('htThemeSeg');
    if (themeSeg) {
      themeSeg.addEventListener('click', e => {
        const b = e.target.closest('button[data-theme-val]');
        if (!b) return;
        const val = b.dataset.themeVal;
        themeSeg.querySelectorAll('button').forEach(x => {
          const on = x === b;
          x.classList.toggle('active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        if (val === 'light') {
          document.documentElement.setAttribute('data-theme', 'light');
          try { localStorage.setItem('ht-theme', 'light'); } catch {}
          toast('Light mode');
        } else {
          document.documentElement.removeAttribute('data-theme');
          try { localStorage.setItem('ht-theme', 'dark'); } catch {}
          toast('Dark mode');
        }
      });
    }

    // Collapse toggle (left sidebar)
    const colBtn = document.getElementById('htCollapseBtn');
    if (colBtn) {
      colBtn.title = 'Collapse sidebar ([)';
      colBtn.onclick = () => {
        const collapsed = layout.classList.toggle('rail-collapsed');
        try { localStorage.setItem('ht-rail-collapsed', collapsed ? '1' : '0'); } catch {}
        window.dispatchEvent(new Event('resize'));
      };
      document.addEventListener('keydown', e => {
        if (e.key === '[' && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
          e.preventDefault();
          colBtn.click();
        }
      });
    }

    // Collapse toggle (right inspector sidebar)
    const rightBtn = document.getElementById('htRightCollapseBtn');
    const syncRightBtn = () => {
      if (!rightBtn) return;
      const isCol = layout.classList.contains('right-collapsed');
      rightBtn.classList.toggle('active', isCol);
      rightBtn.setAttribute('aria-pressed', isCol ? 'true' : 'false');
      rightBtn.title = isCol ? 'Expand right sidebar (])' : 'Collapse right sidebar (])';
    };
    if (rightBtn) {
      syncRightBtn();
      rightBtn.onclick = () => {
        const collapsed = layout.classList.toggle('right-collapsed');
        try { localStorage.setItem('ht-right-collapsed', collapsed ? '1' : '0'); } catch {}
        syncRightBtn();
        window.dispatchEvent(new Event('resize'));
      };
      document.addEventListener('keydown', e => {
        if (e.key === ']' && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
          e.preventDefault();
          rightBtn.click();
        }
      });
    }

    // AI Co-Edit Bridge topbar button
    const aiBtn = document.getElementById('htAiCoEditBtn');
    if (aiBtn) {
      aiBtn.onclick = () => {
        if (window.HeliumAI) window.HeliumAI.openCurrent();
        else navigateSpa(routeFor('/ai', './ai-studio.html'), true);
      };
    }

    // Mobile drawer toggle
    const mobBtn = document.getElementById('htMobMenuBtn');
    if (mobBtn) mobBtn.onclick = () => layout.classList.toggle('mob-open');
    scrim.onclick = () => layout.classList.remove('mob-open');

    // Track recently used tool (for Command Palette quick access)
    recordRecent(activeId);

    // Bind zero-refresh SPA router + hover prefetch once
    initSpaRouter();

    // Quick tool filter (also hides empty group headings)
    const search = document.getElementById('htRailSearch');
    if (search) {
      search.oninput = () => {
        const q = search.value.trim().toLowerCase();
        const visibleGroups = new Set();
        rail.querySelectorAll('.ht-rail-link').forEach(a => {
          const hide = Boolean(q && !a.dataset.name.includes(q));
          a.hidden = hide;
          if (!hide && a.dataset.group) visibleGroups.add(a.dataset.group);
        });
        rail.querySelectorAll('.ht-rail-group').forEach(g => {
          g.hidden = Boolean(q && !visibleGroups.has(g.dataset.group));
        });
      };
    }

    // Bind suite-wide Ctrl+K / Cmd+K Command Palette once
    if (!window.__htCmdkBound) {
      window.__htCmdkBound = true;
      document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          openCommandPalette();
        }
      });
    }
  }

  let cmdkBackdrop = null;
  function closeCommandPalette() {
    if (cmdkBackdrop) { cmdkBackdrop.remove(); cmdkBackdrop = null; }
  }
  function openCommandPalette() {
    if (cmdkBackdrop) { closeCommandPalette(); return; }
    let recentIds = [];
    try { recentIds = JSON.parse(localStorage.getItem('ht-recent') || '[]'); } catch {}

    const actions = [
      { kind: 'action', id: 'act-theme', name: 'Toggle Light / Dark Mode', desc: 'Switch workspace appearance', icon: 'contrast', group: 'Quick', run: () => {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        const btn = document.querySelector(`#htThemeSeg button[data-theme-val="${isLight ? 'dark' : 'light'}"]`);
        if (btn) btn.click();
      }},
      { kind: 'action', id: 'act-rail', name: 'Toggle Left Sidebar', desc: 'Shortcut: [', icon: 'dock_to_left', group: 'Quick', run: () => {
        const btn = document.getElementById('htCollapseBtn');
        if (btn) btn.click();
      }},
      { kind: 'action', id: 'act-gh', name: 'Star on GitHub', desc: 'UCursor/helium-tools', icon: 'star', group: 'Quick', run: () => {
        window.open('https://github.com/UCursor/helium-tools', '_blank', 'noopener');
      }}
    ];

    cmdkBackdrop = document.createElement('div');
    cmdkBackdrop.className = 'ht-cmdk-backdrop';
    cmdkBackdrop.setAttribute('role', 'dialog');
    cmdkBackdrop.setAttribute('aria-modal', 'true');
    cmdkBackdrop.setAttribute('aria-label', 'Command palette');
    cmdkBackdrop.innerHTML = `
      <div class="ht-cmdk-dialog">
        <div class="ht-cmdk-row">
          <span class="ms sm" style="color:var(--muted);">search</span>
          <input id="htCmdkInp" type="text" placeholder="Jump to any tool or action..." autocomplete="off" />
          <kbd style="font-family:var(--font-mono);font-size:10px;color:var(--muted);border:1px solid var(--line);padding:2px 6px;border-radius:5px;">ESC</kbd>
        </div>
        <div class="ht-cmdk-list" id="htCmdkList"></div>
        <div class="ht-cmdk-foot"><span>↑ ↓ navigate · Enter run</span><span>Ctrl K anywhere</span></div>
      </div>
    `;
    cmdkBackdrop.addEventListener('click', e => { if (e.target === cmdkBackdrop) closeCommandPalette(); });
    document.body.appendChild(cmdkBackdrop);

    const inp = cmdkBackdrop.querySelector('#htCmdkInp');
    const listEl = cmdkBackdrop.querySelector('#htCmdkList');
    let sel = 0;
    let items = [];

    const render = () => {
      const q = (inp.value || '').trim().toLowerCase();
      const recentTools = !q ? recentIds.map(id => TOOLS.find(t => t.id === id)).filter(Boolean) : [];
      const toolMatches = TOOLS.filter(t => !q || (t.name + ' ' + t.desc + ' ' + t.group).toLowerCase().includes(q));
      const actMatches = actions.filter(a => !q || (a.name + ' ' + a.desc).toLowerCase().includes(q));

      items = [...recentTools, ...toolMatches.filter(t => !recentTools.includes(t)), ...actMatches];
      sel = Math.min(sel, Math.max(0, items.length - 1));

      if (!items.length) {
        listEl.innerHTML = `<div style="padding:22px;text-align:center;color:var(--muted);font-size:12px;">No matching tools or actions</div>`;
        return;
      }

      let html = '';
      let idx = 0;
      const emit = (item, label) => {
        const cls = 'ht-cmdk-item' + (idx === sel ? ' selected' : '');
        html += `<button type="button" class="${cls}" data-i="${idx}"><span class="ms sm">${item.icon}</span><span>${item.name}<small>${item.desc}</small></span><span class="ht-cmdk-tag">${label}</span></button>`;
        idx++;
      };
      if (recentTools.length) {
        html += `<div class="ht-cmdk-sec">Recent</div>`;
        recentTools.forEach(t => emit(t, 'Recent'));
      }
      const restTools = toolMatches.filter(t => !recentTools.includes(t));
      if (restTools.length) {
        html += `<div class="ht-cmdk-sec">Tools</div>`;
        restTools.forEach(t => emit(t, t.group));
      }
      if (actMatches.length) {
        html += `<div class="ht-cmdk-sec">Actions</div>`;
        actMatches.forEach(a => emit(a, 'Action'));
      }
      listEl.innerHTML = html;
      listEl.querySelectorAll('.ht-cmdk-item').forEach(btn => {
        btn.addEventListener('click', () => runItem(items[Number(btn.dataset.i)]));
      });
    };

    const runItem = item => {
      if (!item) return;
      closeCommandPalette();
      if (item.run) item.run();
      else if (item.href) navigateSpa(item.href);
    };

    inp.addEventListener('input', () => { sel = 0; render(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closeCommandPalette(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, items.length); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + Math.max(1, items.length)) % Math.max(1, items.length); render(); }
      else if (e.key === 'Enter' && items[sel]) { e.preventDefault(); runItem(items[sel]); }
    });
    render();
    inp.focus();
  }

  let toastTimer = 0;
  function toast(msg, isError = false) {
    let el = document.getElementById('ht-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ht-toast';
      el.className = 'ht-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('err', Boolean(isError));
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), isError ? 4200 : 2400);
  }

  // Real CDN Libraries (lazy-loaded): Lenis smooth scroll + canvas-confetti export burst
  const REDUCED_MOTION = () => Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let confettiLoad = null;
  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  function initLenis() {
    if (REDUCED_MOTION() || window.innerWidth <= 820) return;
    loadScriptOnce('https://cdn.jsdelivr.net/npm/lenis@1.1.20/dist/lenis.min.js')
      .then(() => {
        if (typeof window.Lenis !== 'function' || window.__htLenis) return;
        const lenis = new window.Lenis({ duration: 1.05, smoothWheel: true, touchMultiplier: 1.2 });
        window.__htLenis = lenis;
        function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
        requestAnimationFrame(raf);
      })
      .catch(() => {});
  }

  function microBurst() {
    if (REDUCED_MOTION()) return;
    if (typeof window.confetti === 'function') {
      window.confetti({
        particleCount: 28,
        spread: 58,
        startVelocity: 26,
        origin: { y: 0.88 },
        colors: ['#ffffff', '#d4d4d8', '#737373', '#f59e0b'],
        ticks: 110,
        disableForReducedMotion: true
      });
      return;
    }
    if (!confettiLoad) {
      confettiLoad = loadScriptOnce('https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js')
        .then(() => {
          if (typeof window.confetti === 'function') {
            window.confetti({
              particleCount: 28,
              spread: 58,
              startVelocity: 26,
              origin: { y: 0.88 },
              colors: ['#ffffff', '#d4d4d8', '#737373', '#f59e0b'],
              ticks: 110,
              disableForReducedMotion: true
            });
          }
        })
        .catch(() => {});
    }
  }

  initLenis();

  function saveBlob(blob, filename) {
    const finalName = ensureHeliumFilename(filename);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    microBurst();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return finalName;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = (s % 60).toFixed(1).padStart(4, '0');
    return `${m}:${r}`;
  }

  function fmtBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(2)} MB`;
  }

  // Uiverse.io upload icon tile (Yaya12085/yellow-goat-62, MIT) injected into shared dropzones
  const UIV_UPLOAD_SVG = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M7 10V9C7 6.23858 9.23858 4 12 4C14.7614 4 17 6.23858 17 9V10C19.2091 10 21 11.7909 21 14C21 15.4806 20.1956 16.8084 19 17.5M7 10C4.79086 10 3 11.7909 3 14C3 15.4806 3.8044 16.8084 5 17.5M7 10C7.43285 10 7.84965 10.0688 8.24006 10.1959M12 12V21M12 12L15 15M12 12L9 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function injectUploadIcon(el) {
    if (!el || el.querySelector(':scope > .uiv-upload-ico')) return;
    const ico = document.createElement('span');
    ico.className = 'uiv-upload-ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = UIV_UPLOAD_SVG;
    el.insertBefore(ico, el.firstChild);
    el.classList.add('has-uiv-upload');
  }

  // Uiverse.io Back to Top button (vinodjangid07/afraid-falcon-17, MIT), mounted once on <body>
  function syncBackTop() {
    const btn = document.getElementById('htBackTop');
    if (!btn) return;
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    btn.classList.toggle('is-visible', y > 420);
  }

  function mountGlobalBackTop() {
    let btn = document.getElementById('htBackTop');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'htBackTop';
      btn.type = 'button';
      btn.className = 'uiv-backtop';
      btn.setAttribute('aria-label', 'Back to top');
      btn.innerHTML = '<svg class="uiv-backtop-ico" viewBox="0 0 384 512" aria-hidden="true"><path d="M214.6 41.4c-12.5-12.5-32.8-12.5-45.3 0l-160 160c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L160 141.2V448c0 17.7 14.3 32 32 32s32-14.3 32-32V141.2L329.4 246.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-160-160z"/></svg>';
      btn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      document.body.appendChild(btn);
    }
    if (!document.getElementById('htHandDrawnSvg')) {
      const holder = document.createElement('div');
      holder.id = 'htHandDrawnSvg';
      holder.innerHTML = '<svg height="0" width="0" style="position:absolute;pointer-events:none" aria-hidden="true"><filter id="handDrawnNoise"><feTurbulence result="noise" numOctaves="8" baseFrequency="0.1" type="fractalNoise"></feTurbulence><feDisplacementMap yChannelSelector="G" xChannelSelector="R" scale="3" in2="noise" in="SourceGraphic"></feDisplacementMap></filter></svg>';
      document.body.appendChild(holder);
    }
    syncBackTop();
    if (!window.__htBackTopBound) {
      window.__htBackTopBound = true;
      window.addEventListener('scroll', syncBackTop, { passive: true });
      window.addEventListener('resize', syncBackTop, { passive: true });
    }
  }

  // Uiverse.io three-body orbital loader (dovatgabriel/tidy-walrus-92, MIT) inside active progress cards
  function mountProgressLoaders() {
    document.querySelectorAll('.ht-prog').forEach(prog => {
      if (prog.querySelector('#planProgFill')) return;
      const meta = prog.querySelector('.ht-prog-meta');
      if (!meta || meta.querySelector('.uiv-three-body')) return;
      const loader = document.createElement('div');
      loader.className = 'uiv-three-body';
      loader.setAttribute('aria-hidden', 'true');
      loader.innerHTML = '<div class="uiv-three-body-dot"></div><div class="uiv-three-body-dot"></div><div class="uiv-three-body-dot"></div>';
      meta.insertBefore(loader, meta.firstChild);
    });
  }

  function wireDropzone(el, input, onFiles) {
    if (!el || !input) return;
    injectUploadIcon(el);
    el.addEventListener('click', e => { if (!e.target.closest('button, label, input')) input.click(); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => {
      if (input.files && input.files.length) onFiles(Array.from(input.files));
      input.value = '';
    });
    let depth = 0;
    el.addEventListener('dragenter', e => { e.preventDefault(); depth++; el.classList.add('drag'); });
    el.addEventListener('dragover', e => e.preventDefault());
    el.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) el.classList.remove('drag'); });
    el.addEventListener('drop', e => {
      e.preventDefault();
      depth = 0;
      el.classList.remove('drag');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        onFiles(Array.from(e.dataTransfer.files));
      }
    });
  }

  // --- Zero-Refresh Same-Origin SPA Router (keeps sidebar + WebGL shader alive!) ---
  const pageCache = new Map();
  let loadedExternalScripts = null;
  let activePageCleanups = [];
  let spaBusy = false;

  function recordRecent(activeId) {
    if (!activeId || activeId === 'home' || activeId === 'explore' || activeId === 'ai-studio') return;
    try {
      const prev = JSON.parse(localStorage.getItem('ht-recent') || '[]').filter(x => x !== activeId);
      prev.unshift(activeId);
      localStorage.setItem('ht-recent', JSON.stringify(prev.slice(0, 5)));
    } catch {}
  }

  function updateShellInPlace({ activeId, title, subtitle }) {
    const layout = document.querySelector('.ht-layout');
    if (!layout) return;
    layout.classList.toggle('home-mode', activeId === 'home');
    document.documentElement.classList.toggle('ht-is-home', activeId === 'home');
    layout.querySelectorAll('.ht-rail-link').forEach(a => {
      const isAct = a.dataset.id === activeId;
      a.classList.toggle('active', isAct);
    });
    const titleEl = layout.querySelector('.ht-topbar-title');
    if (titleEl && title) titleEl.textContent = title;
    const subEl = layout.querySelector('.ht-topbar-sub');
    if (subEl) subEl.textContent = subtitle || '';
    const exploreBtn = document.getElementById('htExploreBtn');
    if (exploreBtn) {
      exploreBtn.setAttribute('href', routeFor('/explore', './explore.html'));
      exploreBtn.classList.toggle('active', activeId === 'explore');
    }
    const aiBtn = document.getElementById('htAiCoEditBtn');
    const aiHost = document.getElementById('htAiTipHost');
    if (aiBtn) aiBtn.style.display = activeId === 'home' ? 'none' : '';
    if (aiHost) aiHost.style.display = activeId === 'home' ? 'none' : '';
    syncBackTop();
    mountProgressLoaders();
    const rightGroup = layout.querySelector('.ht-topbar-right');
    const content = layout.querySelector('.ht-page');
    const hasRightPanel = Boolean(content && content.querySelector('.ht-workspace > :nth-child(2)'));
    let rightBtn = document.getElementById('htRightCollapseBtn');
    if (hasRightPanel && !rightBtn && rightGroup) {
      rightBtn = document.createElement('button');
      rightBtn.id = 'htRightCollapseBtn';
      rightBtn.type = 'button';
      rightBtn.className = 'btn btn-ghost btn-icon ht-right-toggle';
      rightBtn.title = 'Toggle right sidebar (])';
      rightBtn.setAttribute('aria-label', 'Toggle right sidebar');
      rightBtn.innerHTML = '<span class="ms sm">dock_to_right</span>';
      rightBtn.onclick = () => {
        const col = layout.classList.toggle('right-collapsed');
        try { localStorage.setItem('ht-right-collapsed', col ? '1' : '0'); } catch {}
        rightBtn.classList.toggle('active', col);
        window.dispatchEvent(new Event('resize'));
      };
      rightGroup.appendChild(rightBtn);
    } else if (rightBtn) {
      rightBtn.hidden = !hasRightPanel;
    }
    layout.classList.remove('mob-open');
    recordRecent(activeId);
  }

  function isSpaEligibleUrl(rawHref) {
    if (!rawHref) return null;
    try {
      const u = new URL(rawHref, location.href);
      if (u.origin !== location.origin) return null;
      const p = u.pathname.replace(/\/+$/, '') || '/';
      // Captions is a large standalone studio: let it navigate natively with View Transitions
      if (p === '/captions' || p.endsWith('/captions.html')) return null;
      const match = TOOLS.find(t => {
        if (t.id === 'captions') return false;
        const slugPath = t.slug === '/' ? '/' : t.slug;
        const htmlFile = t.id === 'home' ? '/index.html' : '/' + t.id + '.html';
        return p === slugPath || p === htmlFile || (t.id === 'thumbnail' && p === '/thumbnail.html') || (t.id === 'ai-studio' && p === '/ai-studio.html');
      });
      if (!match) return null;
      return u.href;
    } catch {
      return null;
    }
  }

  async function fetchPageHtml(url) {
    const key = url.split('#')[0];
    if (pageCache.has(key)) return pageCache.get(key);
    const resp = await fetch(key, { credentials: 'same-origin', cache: 'no-cache' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const html = await resp.text();
    pageCache.set(key, html);
    return html;
  }

  function ensureExternalScript(src) {
    if (!loadedExternalScripts) {
      loadedExternalScripts = new Set(
        Array.from(document.scripts).map(s => {
          const raw = s.getAttribute('src') || '';
          return raw ? raw.split('?')[0].replace(/^\.\//, '') : '';
        }).filter(Boolean)
      );
    }
    const norm = src.split('?')[0].replace(/^\.\//, '');
    if (loadedExternalScripts.has(norm) || norm.endsWith('shell.js')) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = () => { loadedExternalScripts.add(norm); resolve(); };
      el.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(el);
    });
  }

  function runWithTrackedListeners(fn) {
    const origDocAdd = document.addEventListener.bind(document);
    const origWinAdd = window.addEventListener.bind(window);
    const cleanups = [];
    document.addEventListener = function(type, listener, options) {
      origDocAdd(type, listener, options);
      cleanups.push(() => document.removeEventListener(type, listener, options));
    };
    window.addEventListener = function(type, listener, options) {
      origWinAdd(type, listener, options);
      cleanups.push(() => window.removeEventListener(type, listener, options));
    };
    try {
      fn();
    } finally {
      document.addEventListener = origDocAdd;
      window.addEventListener = origWinAdd;
    }
    return cleanups;
  }

  async function navigateSpa(href, push = true) {
    const targetUrl = isSpaEligibleUrl(href);
    if (!targetUrl) {
      window.location.href = href;
      return;
    }
    if (push && targetUrl.split('#')[0] === location.href.split('#')[0]) return;
    if (spaBusy) return;
    spaBusy = true;

    const mainEl = document.querySelector('.ht-page');
    if (mainEl) mainEl.classList.add('ht-swapping');

    try {
      const [html] = await Promise.all([
        fetchPageHtml(targetUrl),
        new Promise(r => setTimeout(r, 90))
      ]);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const nextApp = doc.getElementById('ht-app');
      if (!nextApp || !mainEl) {
        window.location.href = targetUrl;
        return;
      }

      // Clean up previous SPA page's global listeners & media streams
      while (activePageCleanups.length) {
        try { activePageCleanups.pop()(); } catch {}
      }

      // Swap page-scoped styles
      document.head.querySelectorAll('style[data-ht-page]').forEach(s => s.remove());
      doc.head.querySelectorAll('style').forEach(st => {
        const clone = document.createElement('style');
        clone.setAttribute('data-ht-page', '1');
        clone.textContent = st.textContent;
        document.head.appendChild(clone);
      });

      // Update title + swap main content without touching sidebar/topbar/WebGL shader!
      document.title = doc.title;
      mainEl.innerHTML = nextApp.innerHTML;
      mainEl.scrollTop = 0;
      window.scrollTo(0, 0);

      // Load any missing shared helper script once (ffmpeg-helper.js, helium-wasm.js)
      const extSrcs = Array.from(doc.querySelectorAll('script[src]')).map(s => s.getAttribute('src'));
      for (const src of extSrcs) {
        if (src && !src.includes('shell.js') && /^(\.\/|\/)?shared\//.test(src)) {
          await ensureExternalScript(src);
        }
      }

      // Run target page's inline IIFE script cleanly in place
      const inlineScripts = Array.from(doc.querySelectorAll('script:not([src])'))
        .filter(s => !/ld\+json/i.test(s.getAttribute('type') || ''));

      window.__htSpaSwapping = true;
      try {
        const newCleanups = [];
        for (const s of inlineScripts) {
          const code = s.textContent || '';
          const c = runWithTrackedListeners(() => {
            new Function(code)();
          });
          newCleanups.push(...c);
        }
        activePageCleanups = newCleanups;
      } finally {
        window.__htSpaSwapping = false;
      }

      // Push URL only after swap and page script succeed
      if (push) history.pushState({ htSpa: true }, '', targetUrl);
    } catch (err) {
      console.warn('[HeliumSPA] Fallback navigation:', err);
      window.location.href = targetUrl;
    } finally {
      if (mainEl) requestAnimationFrame(() => mainEl.classList.remove('ht-swapping'));
      spaBusy = false;
    }
  }

  function initSpaRouter() {
    if (window.__htSpaBound) return;
    window.__htSpaBound = true;

    // Seed data-id on rail links once
    document.querySelectorAll('.ht-rail-link').forEach((a, i) => {
      if (TOOLS[i]) a.dataset.id = TOOLS[i].id;
    });

    // Prefetch internal pages on hover (0ms instant clicks!)
    document.addEventListener('pointerenter', e => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      const u = isSpaEligibleUrl(a.getAttribute('href'));
      if (u) fetchPageHtml(u).catch(() => {});
    }, true);

    // Intercept clicks for zero-refresh transitions
    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const raw = a.getAttribute('href');
      if (raw && raw.startsWith('#')) {
        const targetEl = document.querySelector(raw);
        if (targetEl) {
          e.preventDefault();
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }
      const u = isSpaEligibleUrl(raw);
      if (!u) return;
      e.preventDefault();
      navigateSpa(u, true);
    });

    // Support browser Back / Forward instantaneously too
    window.addEventListener('popstate', () => {
      if (isSpaEligibleUrl(location.href)) navigateSpa(location.href, false);
    });
  }

  function wireWobbleCards(scope = document) {
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scope.querySelectorAll('.wobble-card').forEach(card => {
      if (card.dataset.wobbleBound === '1') return;
      card.dataset.wobbleBound = '1';
      if (reduced) return;
      const inner = card.querySelector('.wobble-card-inner');
      let raf = 0;
      let lx = 0, ly = 0;
      const apply = () => {
        raf = 0;
        card.style.transform = `translate3d(${lx}px, ${ly}px, 0) scale3d(1, 1, 1)`;
        if (inner) inner.style.transform = `translate3d(${-lx}px, ${-ly}px, 0) scale3d(1.03, 1.03, 1)`;
      };
      card.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const rect = card.getBoundingClientRect();
        lx = (e.clientX - (rect.left + rect.width / 2)) / 20;
        ly = (e.clientY - (rect.top + rect.height / 2)) / 20;
        if (!raf) raf = requestAnimationFrame(apply);
      }, { passive: true });
      card.addEventListener('pointerleave', () => {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        card.style.transform = 'translate3d(0px, 0px, 0) scale3d(1, 1, 1)';
        if (inner) inner.style.transform = 'translate3d(0px, 0px, 0) scale3d(1, 1, 1)';
      });
    });
  }

  function wireSpotlights(root = document) {
    root.querySelectorAll('.ac-spotlight').forEach(el => {
      if (el.dataset.spBound) return;
      el.dataset.spBound = '1';
      el.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--sp-x', `${(e.clientX - r.left).toFixed(1)}px`);
        el.style.setProperty('--sp-y', `${(e.clientY - r.top).toFixed(1)}px`);
        el.style.setProperty('--sp-o', '1');
      }, { passive: true });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--sp-o', '0');
      });
    });
  }

  function buildLink(id) {
    const t = TOOLS.find(x => x.id === id);
    return t ? t.href : './index.html';
  }

  window.HeliumShell = { TOOLS, mountShell, navigateSpa, buildLink, openCommandPalette, wireWobbleCards, wireSpotlights, toast, saveBlob, makeFilename, fmtTime, fmtBytes, wireDropzone, injectUploadIcon, LOGO_SVG };
})();
