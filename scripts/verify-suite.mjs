import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), 'heliumtools-pages');

const expectedPages = [
  'index.html', 'explore.html', 'ai-studio.html',
  'captions.html', 'convert.html', 'audio-clean.html',
  'silence-cut.html', 'waveform.html', 'voice-fx.html', 'audio-mixer.html',
  'trim-merge.html', 'reframe.html', 'speed.html', 'collage.html', 'color-grade.html',
  'progress-bar.html', 'timer.html', 'thumbnail.html',
  'mockup.html', 'social-card.html', 'lower-thirds.html',
  'bg-remove.html', 'pixel-dither.html', 'qr-barcode.html',
  'gif-maker.html', 'upscale.html', 'frame-grabber.html'
];

const expectedAssets = [
  'shared/studio.css', 'shared/shell.js', 'shared/ai-bridge.js', 'shared/ffmpeg-helper.js', 'shared/helium-wasm.js', 'shared/helium_dsp.wasm', 'shared/logo.png',
  'shared/ai/chatgpt-icon-black.svg', 'shared/ai/chatgpt-icon-white.svg', 'shared/ai/claude-spark.svg', 'shared/ai/cursor-cube-light.svg', 'shared/ai/cursor-cube-dark.svg',
  'robots.txt', 'sitemap.xml', 'llms.txt', '_headers', '_redirects',
  '.well-known/ard.json', '.well-known/discord', 'demo.wav'
];

let failures = 0;
const report = [];

function fail(file, msg) {
  failures++;
  report.push(`FAIL [${file}]: ${msg}`);
}

for (const a of expectedAssets) {
  const full = path.join(root, a);
  if (!fs.existsSync(full)) fail(a, 'Missing required asset');
}

// Validate ard.json
try {
  const ard = JSON.parse(fs.readFileSync(path.join(root, '.well-known/ard.json'), 'utf8'));
  if (!ard.specVersion || !Array.isArray(ard.entries)) {
    fail('.well-known/ard.json', 'Missing specVersion or entries array');
  }
} catch (err) {
  fail('.well-known/ard.json', `Invalid JSON: ${err.message}`);
}

// Validate shared JS files
for (const jsRel of ['shared/shell.js', 'shared/demo-media.js', 'shared/ai-bridge.js', 'shared/ffmpeg-helper.js']) {
  const full = path.join(root, jsRel);
  if (fs.existsSync(full)) {
    const code = fs.readFileSync(full, 'utf8');
    try { new Function(code); }
    catch (err) { fail(jsRel, `JS syntax error: ${err.message}`); }
    if (/\bauto_awesome\b/i.test(code)) {
      fail(jsRel, 'Forbidden auto_awesome AI sparkle icon detected');
    }
    if (jsRel === 'shared/ffmpeg-helper.js' && !code.includes('allowCrossOriginModuleWorkers')) {
      fail(jsRel, 'Missing cross-origin module worker shim');
    }
  }
}

const pageStats = [];

for (const page of expectedPages) {
  const full = path.join(root, page);
  if (!fs.existsSync(full)) {
    fail(page, 'Missing page');
    continue;
  }
  const html = fs.readFileSync(full, 'utf8');
  let pageErrors = 0;
  const pFail = (msg) => { pageErrors++; fail(page, msg); };

  if (!/<meta\s+name="viewport"/i.test(html)) pFail('Missing viewport meta tag');
  if (!/<title>[^<]+<\/title>/i.test(html)) pFail('Missing <title>');
  if (!/<link\s+rel="canonical"/i.test(html)) pFail('Missing canonical URL');
  if (!/<link[^>]+rel="icon"/i.test(html)) pFail('Missing favicon link');
  if (/\blucide\b/i.test(html)) pFail('Forbidden Lucide reference detected');
  if (/\bauto_awesome\b/i.test(html)) pFail('Forbidden auto_awesome AI sparkle icon detected');
  if (page !== 'captions.html' && /\u2014/.test(html)) pFail('Em dash (—) detected');
  if (!html.includes('./shared/studio.css')) pFail('Missing ./shared/studio.css');
  if (!html.includes('./shared/shell.js')) pFail('Missing ./shared/shell.js');
  if (page !== 'captions.html') {
    const base = path.basename(page, '.html');
    const extJs = path.join(root, 'pages', `${base}.js`);
    const extSrc = fs.existsSync(extJs) ? fs.readFileSync(extJs, 'utf8') : '';
    if (!/\bmountShell\s*\(/.test(html) && !/\bmountShell\s*\(/.test(extSrc)) {
      pFail('Missing mountShell() call');
    }
  }
  if (page !== 'captions.html' && page !== 'index.html' && page !== 'explore.html' && page !== 'ai-studio.html' && !/class="[^"]*ht-workspace/.test(html)) {
    pFail('Missing .ht-workspace class (needed for collapsible right sidebar)');
  }

  // Validate inline scripts & JSON-LD
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    const attrs = scripts[i][1] || '';
    const body = (scripts[i][2] || '').trim();
    if (!body || /\bsrc=/i.test(attrs) || /type="module"/i.test(attrs)) continue;
    if (/application\/ld\+json/i.test(attrs)) {
      try { JSON.parse(body); }
      catch (err) { pFail(`JSON-LD block #${i + 1} invalid: ${err.message}`); }
    } else {
      try { new Function(body); }
      catch (err) { pFail(`Inline script #${i + 1} syntax error: ${err.message}`); }
    }
  }

  // Check relative href/src links (supports Cloudflare Pages clean URLs + _redirects aliases)
  const aliases = { 'ai': 'ai-studio.html', 'image-editor': 'thumbnail.html' };
  const relLinks = [...html.matchAll(/(?:href|src)="\.\/([^"#?]+)"/gi)];
  for (const m of relLinks) {
    const seg = m[1];
    const target = path.join(root, seg);
    const asHtml = path.join(root, seg + '.html');
    const asAlias = aliases[seg] ? path.join(root, aliases[seg]) : null;
    if (!fs.existsSync(target) && !fs.existsSync(asHtml) && !(asAlias && fs.existsSync(asAlias))) {
      pFail(`Broken relative link: ./${seg}`);
    }
  }

  pageStats.push({ page, kb: (Buffer.byteLength(html) / 1024).toFixed(1), status: pageErrors ? `FAIL(${pageErrors})` : 'OK' });
}

console.log('\n=== HELIUM TOOLS SUITE VERIFICATION ===');
for (const s of pageStats) {
  console.log(`  ${s.status.padEnd(8)} ${s.page.padEnd(20)} ${s.kb.padStart(6)} KB`);
}
if (report.length) {
  console.log('\n=== ERRORS ===');
  for (const r of report) console.log(' ', r);
  process.exit(1);
}
console.log(`\nALL ${expectedPages.length} PAGES & ${expectedAssets.length} SHARED ASSETS PASSED.`);
