(() => {
  if (!window.HeliumShell) return;
  const host = document.getElementById('capRailHost');
  const scrim = document.createElement('div');
  scrim.className = 'ht-scrim';
  const rail = document.createElement('aside');
  rail.className = 'ht-rail';
  rail.style.cssText = 'position:fixed;left:0;top:0;width:252px;height:100vh;transform:translateX(-100%);visibility:hidden;transition:transform 260ms cubic-bezier(0.32,0.72,0,1),visibility 0s linear 260ms;z-index:200;box-shadow:none;';
  let nav = '';
  let grp = '';
  for (const t of HeliumShell.TOOLS) {
    if (t.group !== grp) { grp = t.group; nav += '<div class="ht-rail-group">' + grp + '</div>'; }
    nav += '<a class="ht-rail-link' + (t.id === 'captions' ? ' active' : '') + '" href="' + t.href + '"><span class="ms sm">' + t.icon + '</span><span class="ht-label">' + t.name + '</span></a>';
  }
  rail.innerHTML = '<div class="ht-rail-head"><a class="ht-brand" href="./index.html">' + HeliumShell.LOGO_SVG + '<span>Helium Tools</span></a><button id="capRailClose" class="btn btn-ghost btn-icon" aria-label="Close menu"><span class="ms sm">close</span></button></div><nav class="ht-rail-nav">' + nav + '</nav>';
  host.append(scrim, rail);
  const setOpen = (open) => {
    rail.style.visibility = open ? 'visible' : 'hidden';
    rail.style.transition = open ? 'transform 260ms cubic-bezier(0.32,0.72,0,1),visibility 0s' : 'transform 220ms cubic-bezier(0.32,0.72,0,1),visibility 0s linear 220ms';
    rail.style.transform = open ? 'translateX(0)' : 'translateX(-100%)';
    rail.style.boxShadow = open ? '20px 0 60px rgba(0,0,0,.35)' : 'none';
    scrim.style.display = open ? 'block' : 'none';
  };
  const btn = document.getElementById('capSuiteToggle');
  if (btn) btn.onclick = () => setOpen(true);
  scrim.onclick = () => setOpen(false);
  rail.querySelector('#capRailClose').onclick = () => setOpen(false);
  const applyCapTheme = (mode) => {
    const isLight = mode === 'light';
    if (isLight) document.documentElement.setAttribute('data-theme', 'light');
    else document.documentElement.removeAttribute('data-theme');
    const ico = document.getElementById('capThemeIcon');
    if (ico) ico.textContent = isLight ? 'dark_mode' : 'light_mode';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isLight ? '#ffffff' : '#000000');
  };
  let saved = 'dark';
  try { saved = localStorage.getItem('ht-theme') || 'dark'; } catch {}
  applyCapTheme(saved);
  let extraFontsLoaded = false;
  const loadExtraCaptionFonts = () => {
    if (extraFontsLoaded) return;
    extraFontsLoaded = true;
    const lk = document.createElement('link');
    lk.rel = 'stylesheet';
    lk.href = 'https://fonts.googleapis.com/css2?family=Alexandria:wght@600;700;800;900&family=Anton&family=Archivo+Black&family=Aref+Ruqaa:wght@700&family=Bangers&family=Bebas+Neue&family=Cairo:wght@700;800;900&family=Changa:wght@600;700;800&family=Comic+Neue:wght@700&family=DM+Sans:wght@500;700;900&family=El+Messiri:wght@700&family=Fredoka:wght@600;700&family=IBM+Plex+Sans+Arabic:wght@500;700&family=Inclusive+Sans:ital@0;1&family=Lalezar&family=Luckiest+Guy&family=Oswald:wght@600;700&family=Playfair+Display:ital,wght@0,700;1,700&family=Plus+Jakarta+Sans:wght@500;700;800&family=Readex+Pro:wght@500;600;700&family=Rubik+Bubbles&family=Space+Grotesk:wght@500;700&family=Special+Elite&family=Syne:wght@700;800&family=Tajawal:wght@500;700;800&display=swap';
    document.head.appendChild(lk);
  };
  document.getElementById('fontSel')?.addEventListener('pointerdown', loadExtraCaptionFonts, { once: true });
  document.getElementById('fontSel')?.addEventListener('focus', loadExtraCaptionFonts, { once: true });
  document.getElementById('dropDemoBtn')?.addEventListener('click', loadExtraCaptionFonts, { once: true });
  document.getElementById('hdrUpload')?.addEventListener('click', loadExtraCaptionFonts, { once: true });
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', loadExtraCaptionFonts, { once: true }));
  const tBtn = document.getElementById('capThemeBtn');
  if (tBtn) {
    tBtn.onclick = () => {
      const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyCapTheme(next);
      try { localStorage.setItem('ht-theme', next); } catch {}
    };
  }
})();
