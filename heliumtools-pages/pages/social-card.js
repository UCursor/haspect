(() => {
  'use strict';

  HeliumShell.mountShell({
    activeId: 'social-card',
    title: 'Code & Quote Card',
    subtitle: 'Code, quote & changelog image cards'
  });

  const GRADIENTS = [
    { id: 'cobalt-mist', name: 'Cobalt Mist', stops: ['#0d1338', '#4050d0', '#7f8eff'], radial: '#a5b4fc', angle: 135 },
    { id: 'tokyo-dawn', name: 'Tokyo Dawn', stops: ['#1a1b26', '#3b4261', '#7aa2f7'], radial: '#bb9af7', angle: 135 },
    { id: 'sunset-flare', name: 'Sunset Flare', stops: ['#4c1d95', '#db2777', '#fb923c'], radial: '#fde047', angle: 130 },
    { id: 'emerald-pulse', name: 'Emerald Pulse', stops: ['#064e3b', '#059669', '#34d399'], radial: '#a7f3d0', angle: 135 },
    { id: 'lavender-glass', name: 'Lavender Glass', stops: ['#c7d2fe', '#e9d5ff', '#fbcfe8'], radial: '#ffffff', angle: 135 },
    { id: 'midnight-indigo', name: 'Midnight Indigo', stops: ['#020617', '#0f172a', '#1e3a8a'], radial: '#38bdf8', angle: 145 },
    { id: 'peach-cream', name: 'Peach Cream', stops: ['#ffedd5', '#fecdd3', '#ddd6fe'], radial: '#ffffff', angle: 130 },
    { id: 'graphite-steel', name: 'Graphite Steel', stops: ['#18181b', '#27272a', '#52525b'], radial: '#a1a1aa', angle: 140 },
    { id: 'aurora-mint', name: 'Aurora Mint', stops: ['#083344', '#0284c7', '#2dd4bf'], radial: '#67e8f9', angle: 135 },
    { id: 'solar-gold', name: 'Solar Gold', stops: ['#451a03', '#d97706', '#facc15'], radial: '#fef08a', angle: 135 }
  ];

  const THEMES = {
    'tokyo-night': {
      name: 'Tokyo Night',
      isLight: false,
      bg: '#1a1b26',
      bar: '#16161e',
      border: 'rgba(169, 177, 214, 0.22)',
      text: '#c0caf5',
      muted: '#565f89',
      accent: '#7aa2f7',
      tokens: {
        comment: '#565f89',
        string: '#9ece6a',
        keyword: '#bb9af7',
        type: '#2ac3de',
        number: '#ff9e64',
        func: '#7aa2f7',
        operator: '#89ddff',
        tag: '#f7768e',
        attr: '#e0af68'
      }
    },
    'dracula': {
      name: 'Dracula',
      isLight: false,
      bg: '#282a36',
      bar: '#21222c',
      border: 'rgba(189, 147, 249, 0.28)',
      text: '#f8f8f2',
      muted: '#6272a4',
      accent: '#bd93f9',
      tokens: {
        comment: '#6272a4',
        string: '#f1fa8c',
        keyword: '#ff79c6',
        type: '#8be9fd',
        number: '#bd93f9',
        func: '#50fa7b',
        operator: '#ff79c6',
        tag: '#ff79c6',
        attr: '#50fa7b'
      }
    },
    'one-light': {
      name: 'One Light',
      isLight: true,
      bg: '#fafafa',
      bar: '#f0f1f4',
      border: 'rgba(15, 23, 42, 0.14)',
      text: '#383a42',
      muted: '#8f94a1',
      accent: '#4050d0',
      tokens: {
        comment: '#9ca0ad',
        string: '#50a14f',
        keyword: '#a626a4',
        type: '#c18401',
        number: '#986801',
        func: '#4078f2',
        operator: '#0184bc',
        tag: '#e45649',
        attr: '#986801'
      }
    },
    'helium-cobalt': {
      name: 'Helium Cobalt',
      isLight: false,
      bg: '#0c112a',
      bar: '#090d20',
      border: 'rgba(127, 142, 255, 0.36)',
      text: '#eef1ff',
      muted: '#6978c4',
      accent: '#7f8eff',
      tokens: {
        comment: '#6373bf',
        string: '#6ee7b7',
        keyword: '#93a1ff',
        type: '#67e8f9',
        number: '#fbbf24',
        func: '#c4b5fd',
        operator: '#7dd3fc',
        tag: '#f9a8d4',
        attr: '#fcd34d'
      }
    },
    'catppuccin': {
      name: 'Catppuccin',
      isLight: false,
      bg: '#1e1e2e',
      bar: '#181825',
      border: 'rgba(203, 166, 247, 0.25)',
      text: '#cdd6f4',
      muted: '#6c7086',
      accent: '#cba6f7',
      tokens: {
        comment: '#6c7086',
        string: '#a6e3a1',
        keyword: '#cba6f7',
        type: '#f9e2af',
        number: '#fab387',
        func: '#89b4fa',
        operator: '#89dceb',
        tag: '#f38ba8',
        attr: '#f9e2af'
      }
    },
    'monochrome': {
      name: 'Monochrome',
      isLight: false,
      bg: '#050507',
      bar: '#0e0e11',
      border: 'rgba(255, 255, 255, 0.16)',
      text: '#f4f4f5',
      muted: '#63636e',
      accent: '#ffffff',
      tokens: {
        comment: '#5e5e68',
        string: '#d4d4d8',
        keyword: '#ffffff',
        type: '#e4e4e7',
        number: '#a1a1aa',
        func: '#ffffff',
        operator: '#a1a1aa',
        tag: '#f4f4f5',
        attr: '#d4d4d8'
      }
    }
  };

  const SAMPLE_CODE = {
    javascript: {
      filename: 'stream.ts',
      code: `// Zero-backend local PNG export in Helium Tools
export async function exportCard(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject('Empty')), 'image/png');
  });

  return {
    name: \`heliumtools_card_0x\${Date.now().toString(16).slice(-4)}.png\`,
    sizeKB: (blob.size / 1024).toFixed(1),
    blob
  };
}`
    },
    python: {
      filename: 'render.py',
      code: `# Batch generate thumbnails locally with Pillow
from pathlib import Path

def resize_retina(src: Path, scale: int = 2) -> str:
    width, height = 1280 * scale, 720 * scale
    out = src.with_name(f"{src.stem}_{scale}x.png")
    print(f"Exported {out.name} ({width}x{height})")
    return str(out)`
    },
    rust: {
      filename: 'main.rs',
      code: `// Fast local frame pipeline in Rust
pub struct ExportConfig {
    pub width: u32,
    pub scale: u8,
    pub transparent: bool,
}

pub fn render_label(cfg: &ExportConfig) -> String {
    let tag = if cfg.transparent { "alpha" } else { "rgb" };
    format!("{}px @{}x ({})", cfg.width, cfg.scale, tag)
}`
    },
    blood: {
      filename: 'logger.bl',
      code: `// Algebraic effects in Blood
effect Log {
    op emit(msg: String) -> ();
}

fn render_card(name: String) -> i32 / {Log} {
    perform Log.emit("rendering frame");
    let scale: i32 = 2;
    return scale * 1080;
}

handle render_card("mockup") {
    emit(msg) => { resume(()); }
}`
    },
    html: {
      filename: 'card.html',
      code: `<!-- Helium glass surface -->
<article class="ht-card">
  <span class="badge">100% Local</span>
  <h2>Mockup Studio</h2>
  <p>Export crisp 2x Retina frames straight in browser.</p>
</article>`
    },
    bash: {
      filename: 'deploy.sh',
      code: `#!/usr/bin/env bash
# Deploy static creator tools locally
npm run build -- --mode production
ls -lh dist/*.html | head -n 5
echo "Ready on https://helium-tools.pages.dev"`
    }
  };

  const DEFAULT_STATE = {
    mode: 'code',
    gradient: 'cobalt-mist',
    transparent: false,
    chrome: 'macos',
    font: 'JetBrains Mono',
    padding: 56,
    width: 720,
    fontSize: 15,
    lineNumbers: true,
    showWatermark: true,
    watermark: '@heliumtools',
    theme: 'tokyo-night',
    exportScale: 2,
    // Code mode
    lang: 'javascript',
    filename: SAMPLE_CODE.javascript.filename,
    code: SAMPLE_CODE.javascript.code,
    // Quote mode
    author: 'Helium Tools',
    handle: '@heliumtools',
    verified: true,
    quote: 'Most creator utilities make you upload private assets just to add a browser frame or format a code snippet.\n\nEverything in Helium Tools runs 100% locally in your browser with crisp 2x/3x Retina export and live AI co-edit links.',
    timestamp: '2:40 PM · Dec 27, 2026',
    metrics: '42.8K Views',
    likes: '1,248 Likes · 294 Reposts',
    // Changelog mode
    version: 'v2.4.0',
    tag: 'RELEASE NOTES · DEC 2026',
    headline: 'Two brand-new local design studios',
    subheadline: 'Zero uploads, instant 2x/3x Retina export, and live AI Co-Edit URLs.',
    bullets: '+ Added Mockup Studio with MacBook, iPhone 16 Pro & 3D tilt\n+ Added Code & Quote Card studio with 6 editor themes\n* Improved Bayer dither and true alpha PNG transparency\n- Fixed font kerning on high-DPI Safari exports',
    footer: 'helium-tools.pages.dev'
  };

  const state = { ...DEFAULT_STATE };
  let avatarImg = null;
  let renderPending = false;

  const canvas = document.getElementById('scCanvas');
  const ctx = canvas.getContext('2d');
  const stage = document.getElementById('scStage');

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function roundRectPath(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function getFontCss(family, size, weight = 400) {
    if (family === 'JetBrains Mono') return `${weight} ${size}px "JetBrains Mono", ui-monospace, monospace`;
    if (family === 'Bricolage Grotesque') return `${weight} ${size}px "Bricolage Grotesque", system-ui, sans-serif`;
    return `${weight} ${size}px "Inter", system-ui, sans-serif`;
  }

  function getInitials(name) {
    const parts = String(name || 'HT').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'HT';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  // --- Single-Pass Lightweight Multi-Language Syntax Tokenizer ---
  const KEYWORDS = {
    javascript: new Set(['const', 'let', 'var', 'function', 'return', 'async', 'await', 'export', 'import', 'from', 'default', 'new', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'class', 'extends', 'interface', 'type', 'true', 'false', 'null', 'undefined', 'typeof', 'in', 'of']),
    python: new Set(['def', 'class', 'return', 'import', 'from', 'as', 'if', 'elif', 'else', 'for', 'in', 'while', 'try', 'except', 'finally', 'with', 'pass', 'break', 'continue', 'and', 'or', 'not', 'is', 'None', 'True', 'False', 'async', 'await', 'lambda', 'yield']),
    rust: new Set(['fn', 'let', 'mut', 'pub', 'struct', 'enum', 'impl', 'trait', 'for', 'in', 'while', 'loop', 'if', 'else', 'match', 'return', 'use', 'mod', 'where', 'async', 'await', 'const', 'static', 'ref', 'self', 'Self', 'true', 'false', 'Some', 'None', 'Ok', 'Err']),
    blood: new Set(['fn', 'let', 'mut', 'pub', 'struct', 'enum', 'impl', 'trait', 'effect', 'op', 'perform', 'handle', 'resume', 'deep', 'shallow', 'for', 'in', 'while', 'loop', 'if', 'else', 'match', 'return', 'use', 'mod', 'true', 'false', 'Self']),
    bash: new Set(['if', 'then', 'elif', 'else', 'fi', 'for', 'in', 'do', 'done', 'while', 'case', 'esac', 'function', 'return', 'export', 'local', 'echo', 'cd', 'ls', 'mkdir', 'rm', 'cp', 'mv', 'grep', 'head', 'tail', 'npm', 'git', 'curl', 'true', 'false'])
  };

  function tokenizeLine(line, lang) {
    const tokens = [];
    let i = 0;
    const n = line.length;

    if (lang === 'html') {
      while (i < n) {
        if (line.startsWith('<!--', i)) {
          const end = line.indexOf('-->', i + 4);
          const j = end === -1 ? n : end + 3;
          tokens.push({ type: 'comment', text: line.slice(i, j) });
          i = j;
          continue;
        }
        if (line[i] === '<') {
          const m = line.slice(i).match(/^<\/?([a-zA-Z0-9-]+)/);
          if (m) {
            tokens.push({ type: 'operator', text: line[i] === '<' && line[i + 1] === '/' ? '</' : '<' });
            i += (line[i + 1] === '/' ? 2 : 1);
            tokens.push({ type: 'tag', text: m[1] });
            i += m[1].length;
            while (i < n && line[i] !== '>') {
              if (line[i] === '"' || line[i] === "'") {
                const q = line[i];
                let j = i + 1;
                while (j < n && line[j] !== q) j++;
                tokens.push({ type: 'string', text: line.slice(i, Math.min(n, j + 1)) });
                i = j + 1;
              } else {
                const am = line.slice(i).match(/^([a-zA-Z-:]+)(?=\s*=)/);
                if (am) {
                  tokens.push({ type: 'attr', text: am[1] });
                  i += am[1].length;
                } else if (line[i] === '/' && line[i + 1] === '>') {
                  tokens.push({ type: 'operator', text: '/>' });
                  i += 2;
                  break;
                } else if (line[i] === '=') {
                  tokens.push({ type: 'operator', text: '=' });
                  i++;
                } else {
                  tokens.push({ type: 'plain', text: line[i] });
                  i++;
                }
              }
            }
            if (i < n && line[i] === '>') {
              tokens.push({ type: 'operator', text: '>' });
              i++;
            }
            continue;
          }
        }
        tokens.push({ type: 'plain', text: line[i] });
        i++;
      }
      return tokens;
    }

    const kw = KEYWORDS[lang] || KEYWORDS.javascript;
    const isHashComment = lang === 'python' || lang === 'bash';

    while (i < n) {
      // Comments
      if (!isHashComment && line[i] === '/' && line[i + 1] === '/') {
        tokens.push({ type: 'comment', text: line.slice(i) });
        break;
      }
      if (isHashComment && line[i] === '#') {
        tokens.push({ type: 'comment', text: line.slice(i) });
        break;
      }
      // Strings
      if (line[i] === '"' || line[i] === "'" || line[i] === '`') {
        const q = line[i];
        let j = i + 1;
        while (j < n) {
          if (line[j] === '\\' && j + 1 < n) { j += 2; continue; }
          if (line[j] === q) { j++; break; }
          j++;
        }
        tokens.push({ type: 'string', text: line.slice(i, j) });
        i = j;
        continue;
      }
      // Numbers
      if (/[0-9]/.test(line[i]) && (i === 0 || !/[a-zA-Z_$]/.test(line[i - 1]))) {
        const m = line.slice(i).match(/^(?:0x[0-9a-fA-F_]+|[0-9][0-9_.]*(?:u32|u64|i32|i64|f64|px|rem|em|%)?)/);
        if (m) {
          tokens.push({ type: 'number', text: m[0] });
          i += m[0].length;
          continue;
        }
      }
      // Identifiers
      if (/[a-zA-Z_$]/.test(line[i])) {
        const m = line.slice(i).match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
        const word = m[0];
        const nextChar = line.slice(i + word.length).match(/^\s*\(/);
        let type = 'plain';
        if (kw.has(word)) type = 'keyword';
        else if (nextChar) type = 'func';
        else if (/^[A-Z][a-zA-Z0-9]*$/.test(word) || /^(?:u8|u16|u32|u64|i32|i64|f32|f64|bool|str|usize)$/.test(word)) type = 'type';
        tokens.push({ type, text: word });
        i += word.length;
        continue;
      }
      // Operators
      const op = line.slice(i).match(/^(?:=>|->|==|!=|<=|>=|&&|\|\||::|\?\?|[=+\-*/<>!&|?:])/);
      if (op) {
        tokens.push({ type: 'operator', text: op[0] });
        i += op[0].length;
        continue;
      }
      tokens.push({ type: 'plain', text: line[i] });
      i++;
    }
    return tokens;
  }

  function wrapParagraph(c, text, maxW) {
    const out = [];
    const paras = String(text || '').split(/\r?\n/);
    for (let p = 0; p < paras.length; p++) {
      const para = paras[p];
      if (!para.trim()) {
        out.push('');
        continue;
      }
      const words = para.split(/\s+/);
      let line = '';
      for (const word of words) {
        const test = line ? line + ' ' + word : word;
        if (c.measureText(test).width > maxW && line) {
          out.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      if (line) out.push(line);
    }
    return out;
  }

  function drawBackground(c, w, h) {
    c.clearRect(0, 0, w, h);
    if (state.transparent) return;
    const g = GRADIENTS.find(x => x.id === state.gradient) || GRADIENTS[0];
    const rad = (g.angle || 135) * Math.PI / 180;
    const dx = Math.cos(rad) * w * 0.5;
    const dy = Math.sin(rad) * h * 0.5;
    const lg = c.createLinearGradient(w * 0.5 - dx, h * 0.5 - dy, w * 0.5 + dx, h * 0.5 + dy);
    lg.addColorStop(0, g.stops[0]);
    lg.addColorStop(0.55, g.stops[1]);
    lg.addColorStop(1, g.stops[2]);
    c.fillStyle = lg;
    c.fillRect(0, 0, w, h);

    const orb = c.createRadialGradient(w * 0.16, h * 0.12, 0, w * 0.16, h * 0.12, Math.max(w, h) * 0.6);
    orb.addColorStop(0, g.radial + '55');
    orb.addColorStop(1, g.radial + '00');
    c.fillStyle = orb;
    c.fillRect(0, 0, w, h);
  }

  function drawWindowChrome(c, x, y, w, theme, titleText, chromeStyle) {
    if (chromeStyle === 'borderless') return 0;
    const h = chromeStyle === 'macos' ? 44 : 36;
    if (chromeStyle === 'macos') {
      c.fillStyle = theme.bar;
      c.fillRect(x, y, w, h);
      c.fillStyle = theme.border;
      c.fillRect(x, y + h - 1, w, 1);

      const dotY = y + h * 0.5;
      ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
        c.beginPath();
        c.arc(x + 22 + i * 20, dotY, 6, 0, Math.PI * 2);
        c.fillStyle = col;
        c.fill();
      });
    } else {
      c.fillStyle = theme.isLight ? 'rgba(15,23,42,0.03)' : 'rgba(255,255,255,0.03)';
      c.fillRect(x, y, w, h);
      c.fillStyle = theme.border;
      c.fillRect(x, y + h - 1, w, 1);
    }
    if (titleText) {
      c.fillStyle = theme.muted;
      c.font = '500 12.5px "Inter", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(titleText, x + w * 0.5, y + h * 0.5 + 0.5);
      c.textAlign = 'left';
    }
    return h;
  }

  function drawVerifiedBadge(c, x, y, size) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.arc(size * 0.5, size * 0.5, size * 0.5, 0, Math.PI * 2);
    c.fillStyle = '#3b82f6';
    c.fill();
    c.beginPath();
    c.moveTo(size * 0.27, size * 0.52);
    c.lineTo(size * 0.43, size * 0.68);
    c.lineTo(size * 0.74, size * 0.34);
    c.strokeStyle = '#ffffff';
    c.lineWidth = Math.max(2, size * 0.12);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
    c.restore();
  }

  function drawWatermark(c, canvasW, canvasH, pad, theme) {
    if (!state.showWatermark || !state.watermark.trim()) return;
    const text = state.watermark.trim();
    const isLightBg = !state.transparent && ['lavender-glass', 'peach-cream'].includes(state.gradient);
    c.save();
    c.font = '600 12.5px "JetBrains Mono", monospace';
    c.textAlign = 'right';
    c.textBaseline = 'bottom';
    if (state.transparent) {
      c.fillStyle = theme.isLight ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.78)';
    } else {
      c.fillStyle = isLightBg ? 'rgba(12, 18, 64, 0.58)' : 'rgba(255, 255, 255, 0.68)';
    }
    c.fillText(text, canvasW - Math.max(18, pad * 0.65), canvasH - Math.max(12, pad * 0.36));
    c.restore();
  }

  // --- Main WYSIWYG Canvas Renderer ---
  function render() {
    renderPending = false;
    const theme = THEMES[state.theme] || THEMES['tokyo-night'];
    const pad = state.padding;
    const cardW = state.width;
    const scale = state.exportScale || 2;
    const cardR = state.chrome === 'borderless' ? 14 : 18;
    const wmSpace = state.showWatermark && state.watermark.trim() && pad < 36 ? 26 : 0;

    // Measure card height first using a dummy pass on ctx
    let chromeH = state.chrome === 'borderless' ? 0 : (state.chrome === 'macos' ? 44 : 36);
    let cardH = 300;
    let layoutData = null;

    if (state.mode === 'code') {
      const fSize = state.fontSize;
      const lineH = Math.round(fSize * 1.62);
      const lines = String(state.code || '').replace(/\r\n/g, '\n').split('\n');
      const innerPadX = 24;
      const innerPadY = 22;
      const numColW = state.lineNumbers ? Math.max(34, String(lines.length).length * fSize * 0.7 + 16) : 0;
      const bodyH = lines.length * lineH + innerPadY * 2;
      cardH = chromeH + bodyH;
      layoutData = { lines, fSize, lineH, innerPadX, innerPadY, numColW };
    } else if (state.mode === 'quote') {
      const innerPad = 32;
      const qSize = 21;
      const qLineH = Math.round(qSize * 1.48);
      ctx.font = getFontCss(state.font, qSize, 500);
      const qLines = wrapParagraph(ctx, state.quote, cardW - innerPad * 2);
      const headerH = 56;
      const footH = (state.timestamp || state.metrics || state.likes) ? 62 : 0;
      cardH = chromeH + innerPad + headerH + 18 + qLines.length * qLineH + footH + innerPad - (footH ? 8 : 0);
      layoutData = { innerPad, qSize, qLineH, qLines, headerH, footH };
    } else {
      const innerPad = 34;
      ctx.font = getFontCss(state.font === 'JetBrains Mono' ? 'Bricolage Grotesque' : state.font, 32, 800);
      const headLines = wrapParagraph(ctx, state.headline || 'Release Announcement', cardW - innerPad * 2);
      ctx.font = getFontCss('Inter', 15, 400);
      const subLines = state.subheadline ? wrapParagraph(ctx, state.subheadline, cardW - innerPad * 2) : [];
      const bulletItems = String(state.bullets || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      ctx.font = getFontCss('Inter', 14.5, 500);
      const wrappedBullets = bulletItems.map(raw => {
        let kind = 'note';
        let txt = raw;
        if (raw.startsWith('+ ')) { kind = 'add'; txt = raw.slice(2); }
        else if (raw.startsWith('* ') || raw.startsWith('~ ')) { kind = 'imp'; txt = raw.slice(2); }
        else if (raw.startsWith('- ')) { kind = 'fix'; txt = raw.slice(2); }
        const badgeW = kind === 'note' ? 24 : 78;
        const bLines = wrapParagraph(ctx, txt, cardW - innerPad * 2 - badgeW);
        return { kind, lines: bLines };
      });
      const bulletsH = wrappedBullets.reduce((acc, b) => acc + Math.max(28, b.lines.length * 22 + 8), 0);
      const footH = state.footer ? 42 : 0;
      cardH = chromeH + innerPad + 42 + headLines.length * 38 + (subLines.length ? 8 + subLines.length * 22 : 0) + 22 + bulletsH + footH + innerPad;
      layoutData = { innerPad, headLines, subLines, wrappedBullets, bulletsH, footH };
    }

    const totalW = Math.round(cardW + pad * 2);
    const totalH = Math.round(cardH + pad * 2 + wmSpace);

    canvas.width = Math.round(totalW * scale);
    canvas.height = Math.round(totalH * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // 1. Background
    drawBackground(ctx, totalW, totalH);

    const cx = pad;
    const cy = pad;

    // 2. Soft card drop shadow
    ctx.save();
    ctx.shadowColor = state.transparent ? 'rgba(0,0,0,0.28)' : 'rgba(5, 8, 22, 0.45)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 20;
    roundRectPath(ctx, cx, cy, cardW, cardH, cardR);
    ctx.fillStyle = theme.bg;
    ctx.fill();
    ctx.restore();

    // 3. Card clipped interior
    ctx.save();
    roundRectPath(ctx, cx, cy, cardW, cardH, cardR);
    ctx.clip();
    ctx.fillStyle = theme.bg;
    ctx.fillRect(cx, cy, cardW, cardH);

    const chromeTitle = state.mode === 'code'
      ? (state.filename || state.lang)
      : (state.mode === 'quote' ? (state.handle || '@heliumtools') : (state.version || 'changelog'));
    chromeH = drawWindowChrome(ctx, cx, cy, cardW, theme, chromeTitle, state.chrome);

    if (state.mode === 'code') {
      const { lines, fSize, lineH, innerPadX, innerPadY, numColW } = layoutData;
      ctx.font = getFontCss(state.font, fSize, 400);
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';

      lines.forEach((line, idx) => {
        const ly = cy + chromeH + innerPadY + idx * lineH;
        if (state.lineNumbers) {
          ctx.fillStyle = theme.muted;
          ctx.textAlign = 'right';
          ctx.fillText(String(idx + 1), cx + innerPadX + numColW - 14, ly);
          ctx.textAlign = 'left';
        }
        let cursorX = cx + innerPadX + numColW;
        const maxDrawX = cx + cardW - innerPadX;
        const tokens = tokenizeLine(line, state.lang);
        for (const tk of tokens) {
          if (cursorX > maxDrawX) break;
          ctx.fillStyle = tk.type === 'plain' ? theme.text : (theme.tokens[tk.type] || theme.text);
          ctx.fillText(tk.text, cursorX, ly);
          cursorX += ctx.measureText(tk.text).width;
        }
      });
    } else if (state.mode === 'quote') {
      const { innerPad, qSize, qLineH, qLines, headerH, footH } = layoutData;
      const hx = cx + innerPad;
      const hy = cy + chromeH + innerPad;

      // Avatar circle
      const avSize = 48;
      ctx.save();
      ctx.beginPath();
      ctx.arc(hx + avSize * 0.5, hy + avSize * 0.5, avSize * 0.5, 0, Math.PI * 2);
      ctx.clip();
      if (avatarImg) {
        const ir = avatarImg.width / Math.max(1, avatarImg.height);
        let sx = 0, sy = 0, sw = avatarImg.width, sh = avatarImg.height;
        if (ir > 1) { sw = avatarImg.height; sx = (avatarImg.width - sw) * 0.5; }
        else { sh = avatarImg.width; sy = (avatarImg.height - sh) * 0.5; }
        ctx.drawImage(avatarImg, sx, sy, sw, sh, hx, hy, avSize, avSize);
      } else {
        const avG = ctx.createLinearGradient(hx, hy, hx + avSize, hy + avSize);
        avG.addColorStop(0, '#5668ff');
        avG.addColorStop(1, '#a855f7');
        ctx.fillStyle = avG;
        ctx.fillRect(hx, hy, avSize, avSize);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 18px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getInitials(state.author), hx + avSize * 0.5, hy + avSize * 0.5 + 1);
      }
      ctx.restore();

      // Author + Verified + Handle
      const nx = hx + avSize + 14;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = theme.text;
      ctx.font = '700 17px "Bricolage Grotesque", "Inter", sans-serif';
      const authorTxt = state.author || 'Helium Tools';
      ctx.fillText(authorTxt, nx, hy + 4);
      if (state.verified) {
        const aw = ctx.measureText(authorTxt).width;
        drawVerifiedBadge(ctx, nx + aw + 7, hy + 5, 16);
      }
      ctx.fillStyle = theme.muted;
      ctx.font = '500 13.5px "Inter", sans-serif';
      ctx.fillText(state.handle || '@heliumtools', nx, hy + 26);

      // Quote mark accent
      ctx.fillStyle = theme.accent;
      ctx.globalAlpha = 0.25;
      ctx.font = '800 58px "Bricolage Grotesque", serif';
      ctx.textAlign = 'right';
      ctx.fillText('”', cx + cardW - innerPad, hy - 8);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';

      // Quote body
      ctx.fillStyle = theme.text;
      ctx.font = getFontCss(state.font, qSize, 500);
      qLines.forEach((line, i) => {
        ctx.fillText(line, hx, hy + headerH + 16 + i * qLineH);
      });

      // Footer divider + timestamp/metrics
      if (footH > 0) {
        const fy = cy + cardH - innerPad - footH + 14;
        ctx.fillStyle = theme.border;
        ctx.fillRect(hx, fy, cardW - innerPad * 2, 1);

        ctx.font = '500 12.5px "Inter", sans-serif';
        ctx.fillStyle = theme.muted;
        const metaTop = [state.timestamp, state.metrics].filter(Boolean).join(' · ');
        ctx.fillText(metaTop, hx, fy + 14);
        if (state.likes) {
          ctx.fillStyle = theme.text;
          ctx.font = '600 12.5px "JetBrains Mono", monospace';
          ctx.fillText(state.likes, hx, fy + 36);
        }
      }
    } else {
      // Changelog mode
      const { innerPad, headLines, subLines, wrappedBullets, footH } = layoutData;
      const x0 = cx + innerPad;
      let y = cy + chromeH + innerPad;

      // Version pill
      const vTxt = (state.version || 'v2.4.0').trim();
      ctx.font = '700 12.5px "JetBrains Mono", monospace';
      const vW = ctx.measureText(vTxt).width + 22;
      roundRectPath(ctx, x0, y, vW, 26, 99);
      ctx.fillStyle = theme.accent;
      ctx.fill();
      ctx.fillStyle = theme.accent === '#ffffff' ? '#050507' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(vTxt, x0 + vW * 0.5, y + 13.5);
      ctx.textAlign = 'left';

      // Tag next to pill
      if (state.tag) {
        ctx.fillStyle = theme.muted;
        ctx.font = '600 11.5px "JetBrains Mono", monospace';
        ctx.fillText(state.tag, x0 + vW + 12, y + 13.5);
      }

      y += 44;
      ctx.textBaseline = 'top';
      ctx.fillStyle = theme.text;
      ctx.font = getFontCss(state.font === 'JetBrains Mono' ? 'Bricolage Grotesque' : state.font, 32, 800);
      headLines.forEach(line => {
        ctx.fillText(line, x0, y);
        y += 38;
      });

      if (subLines.length) {
        y += 6;
        ctx.fillStyle = theme.muted;
        ctx.font = getFontCss('Inter', 15, 400);
        subLines.forEach(line => {
          ctx.fillText(line, x0, y);
          y += 22;
        });
      }

      y += 18;
      ctx.fillStyle = theme.border;
      ctx.fillRect(x0, y - 10, cardW - innerPad * 2, 1);

      const badgeStyles = {
        add: { label: 'NEW', bg: 'rgba(16, 185, 129, 0.18)', fg: theme.isLight ? '#047857' : '#6ee7b7' },
        imp: { label: 'BETTER', bg: 'rgba(99, 102, 241, 0.2)', fg: theme.isLight ? '#3730a3' : '#a5b4fc' },
        fix: { label: 'FIXED', bg: 'rgba(245, 158, 11, 0.18)', fg: theme.isLight ? '#b45309' : '#fcd34d' }
      };

      wrappedBullets.forEach(item => {
        if (item.kind === 'note') {
          ctx.beginPath();
          ctx.arc(x0 + 7, y + 9, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = theme.accent;
          ctx.fill();
          ctx.fillStyle = theme.text;
          ctx.font = '500 14.5px "Inter", sans-serif';
          item.lines.forEach((ln, li) => {
            ctx.fillText(ln, x0 + 22, y + li * 22);
          });
        } else {
          const bs = badgeStyles[item.kind];
          roundRectPath(ctx, x0, y, 64, 21, 6);
          ctx.fillStyle = bs.bg;
          ctx.fill();
          ctx.fillStyle = bs.fg;
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(bs.label, x0 + 32, y + 11);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillStyle = theme.text;
          ctx.font = '500 14.5px "Inter", sans-serif';
          item.lines.forEach((ln, li) => {
            ctx.fillText(ln, x0 + 76, y + 1 + li * 22);
          });
        }
        y += Math.max(28, item.lines.length * 22 + 8);
      });

      if (footH > 0) {
        const fy = cy + cardH - innerPad - 18;
        ctx.fillStyle = theme.border;
        ctx.fillRect(x0, fy - 12, cardW - innerPad * 2, 1);
        ctx.fillStyle = theme.accent;
        ctx.font = '600 12.5px "JetBrains Mono", monospace';
        ctx.fillText(state.footer, x0, fy);
      }
    }
    ctx.restore();

    // 4. Crisp outer card border
    roundRectPath(ctx, cx + 0.5, cy + 0.5, cardW - 1, cardH - 1, cardR);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // 5. Watermark / Handle
    drawWatermark(ctx, totalW, totalH, pad, theme);

    // Update UI metadata
    const tName = theme.name;
    const langSel = document.getElementById('scLangSelect');
    const langText = langSel && langSel.selectedOptions[0] ? langSel.selectedOptions[0].textContent : state.lang.toUpperCase();
    const modeLabel = state.mode === 'code' ? `Code · ${langText}` : (state.mode === 'quote' ? 'Quote Card' : 'Changelog');
    document.getElementById('scMetaInfo').textContent = `${modeLabel} · ${tName} · ${canvas.width} × ${canvas.height} (${state.exportScale}x)`;
    document.getElementById('scDimVal').textContent = `${canvas.width} × ${canvas.height}`;
    (() => { const b = document.getElementById('scExportBtn'); b.replaceChildren(); const ic = document.createElement('span'); ic.className = 'ms sm'; ic.textContent = 'download'; b.append(ic, document.createTextNode(`Export ${Number(state.exportScale) || 2}x PNG`)); })();
    const lc = String(state.code || '').split(/\r?\n/).length;
    document.getElementById('scLineCount').textContent = `${lc} line${lc === 1 ? '' : 's'}`;
    stage.classList.toggle('checker', Boolean(state.transparent));
  }

  function scheduleRender() {
    if (renderPending) return;
    renderPending = true;
    requestAnimationFrame(render);
  }

  // --- Sync Controls with State ---
  function syncUI() {
    document.querySelectorAll('#scModeSeg button').forEach(b => {
      const active = b.dataset.mode === state.mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.getElementById('scCodeEditor').hidden = state.mode !== 'code';
    document.getElementById('scQuoteEditor').hidden = state.mode !== 'quote';
    document.getElementById('scChangelogEditor').hidden = state.mode !== 'changelog';
    document.getElementById('scFontSizeField').hidden = state.mode !== 'code';
    document.getElementById('scLineNumsRow').hidden = state.mode !== 'code';

    document.getElementById('scLangSelect').value = state.lang;
    document.getElementById('scFilenameInput').value = state.filename;
    document.getElementById('scCodeArea').value = state.code;

    document.getElementById('scAuthorInput').value = state.author;
    document.getElementById('scHandleInput').value = state.handle;
    document.getElementById('scVerifiedToggle').checked = Boolean(state.verified);
    document.getElementById('scQuoteArea').value = state.quote;
    document.getElementById('scTimestampInput').value = state.timestamp;
    document.getElementById('scMetricsInput').value = state.metrics;
    document.getElementById('scLikesInput').value = state.likes;
    updateAvatarThumb();

    document.getElementById('scVersionInput').value = state.version;
    document.getElementById('scTagInput').value = state.tag;
    document.getElementById('scHeadlineInput').value = state.headline;
    document.getElementById('scSubheadlineInput').value = state.subheadline;
    document.getElementById('scBulletsArea').value = state.bullets;
    document.getElementById('scFooterInput').value = state.footer;

    document.querySelectorAll('#scThemeGrid .sc-theme-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.theme === state.theme);
    });
    document.getElementById('scThemeLabel').textContent = (THEMES[state.theme] && THEMES[state.theme].name) || state.theme;

    document.querySelectorAll('#scGradGrid .sc-grad-btn').forEach(b => {
      b.classList.toggle('active', !state.transparent && b.dataset.grad === state.gradient);
    });
    const gObj = GRADIENTS.find(g => g.id === state.gradient);
    document.getElementById('scBgLabel').textContent = state.transparent ? 'Transparent' : (gObj ? gObj.name : 'Gradient');
    document.getElementById('scTransparentToggle').checked = Boolean(state.transparent);

    document.querySelectorAll('#scChromeSeg button').forEach(b => {
      b.classList.toggle('active', b.dataset.chrome === state.chrome);
    });
    document.getElementById('scFontSelect').value = state.font;
    document.getElementById('scPadding').value = state.padding;
    document.getElementById('scPaddingVal').textContent = `${state.padding}px`;
    document.getElementById('scWidth').value = state.width;
    document.getElementById('scWidthVal').textContent = `${state.width}px`;
    document.getElementById('scFontSize').value = state.fontSize;
    document.getElementById('scFontSizeVal').textContent = `${state.fontSize}px`;
    document.getElementById('scLineNumsToggle').checked = Boolean(state.lineNumbers);
    document.getElementById('scWatermarkToggle').checked = Boolean(state.showWatermark);
    document.getElementById('scWatermarkField').hidden = !state.showWatermark;
    document.getElementById('scWatermarkInput').value = state.watermark;

    document.querySelectorAll('#scResSeg button').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.res) === Number(state.exportScale));
    });
  }

  function updateAvatarThumb() {
    const thumb = document.getElementById('scAvatarThumb');
    if (avatarImg && avatarImg.src) {
      (() => { thumb.replaceChildren(); const s = String(avatarImg.src || ''); if (s.startsWith('blob:') || s.startsWith('data:image/')) { const im = document.createElement('img'); im.src = s; im.alt = ''; thumb.appendChild(im); } })();
    } else {
      thumb.textContent = getInitials(state.author);
    }
  }

  // --- Populate Theme & Gradient Grids ---
  const themeGrid = document.getElementById('scThemeGrid');
  Object.entries(THEMES).forEach(([id, t]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sc-theme-btn';
    btn.dataset.theme = id;
    (() => { btn.replaceChildren(); const dot = document.createElement('span'); dot.className = 'sc-theme-dot'; dot.style.background = t.bg; dot.style.boxShadow = `inset 0 0 0 2px ${t.accent}`; const lbl = document.createElement('span'); lbl.textContent = t.name; btn.append(dot, lbl); })();
    btn.onclick = () => {
      state.theme = id;
      syncUI();
      scheduleRender();
    };
    themeGrid.appendChild(btn);
  });

  const gradGrid = document.getElementById('scGradGrid');
  GRADIENTS.forEach(g => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sc-grad-btn';
    btn.dataset.grad = g.id;
    btn.title = g.name;
    btn.setAttribute('aria-label', g.name);
    btn.style.background = `linear-gradient(${g.angle}deg, ${g.stops.join(', ')})`;
    btn.onclick = () => {
      state.gradient = g.id;
      state.transparent = false;
      syncUI();
      scheduleRender();
    };
    gradGrid.appendChild(btn);
  });

  // --- Event Bindings ---
  document.getElementById('scModeSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]');
    if (!b) return;
    state.mode = b.dataset.mode;
    if (state.mode !== 'code' && state.font === 'JetBrains Mono') state.font = 'Bricolage Grotesque';
    else if (state.mode === 'code' && state.font === 'Bricolage Grotesque') state.font = 'JetBrains Mono';
    syncUI();
    scheduleRender();
  });

  document.getElementById('scLangSelect').addEventListener('change', e => {
    const nextLang = e.target.value;
    const prevSample = SAMPLE_CODE[state.lang];
    state.lang = nextLang;
    if (prevSample && state.code.trim() === prevSample.code.trim() && SAMPLE_CODE[nextLang]) {
      state.code = SAMPLE_CODE[nextLang].code;
      state.filename = SAMPLE_CODE[nextLang].filename;
    }
    syncUI();
    scheduleRender();
  });

  [
    ['scFilenameInput', 'filename'],
    ['scCodeArea', 'code'],
    ['scAuthorInput', 'author'],
    ['scHandleInput', 'handle'],
    ['scQuoteArea', 'quote'],
    ['scTimestampInput', 'timestamp'],
    ['scMetricsInput', 'metrics'],
    ['scLikesInput', 'likes'],
    ['scVersionInput', 'version'],
    ['scTagInput', 'tag'],
    ['scHeadlineInput', 'headline'],
    ['scSubheadlineInput', 'subheadline'],
    ['scBulletsArea', 'bullets'],
    ['scFooterInput', 'footer'],
    ['scWatermarkInput', 'watermark']
  ].forEach(([id, key]) => {
    document.getElementById(id).addEventListener('input', e => {
      state[key] = e.target.value;
      if (key === 'author') updateAvatarThumb();
      scheduleRender();
    });
  });

  // Avatar Upload
  const avatarFile = document.getElementById('scAvatarFile');
  document.getElementById('scAvatarUploadBtn').onclick = () => avatarFile.click();
  avatarFile.addEventListener('change', () => {
    const f = avatarFile.files && avatarFile.files[0];
    if (!f || !f.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        avatarImg = img;
        updateAvatarThumb();
        scheduleRender();
        HeliumShell.toast('Avatar updated');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(f);
    avatarFile.value = '';
  });
  document.getElementById('scAvatarClearBtn').onclick = () => {
    avatarImg = null;
    updateAvatarThumb();
    scheduleRender();
  };

  document.getElementById('scVerifiedToggle').addEventListener('change', e => {
    state.verified = e.target.checked;
    scheduleRender();
  });
  document.getElementById('scTransparentToggle').addEventListener('change', e => {
    state.transparent = e.target.checked;
    syncUI();
    scheduleRender();
  });
  document.getElementById('scChromeSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-chrome]');
    if (!b) return;
    state.chrome = b.dataset.chrome;
    syncUI();
    scheduleRender();
  });
  document.getElementById('scFontSelect').addEventListener('change', e => {
    state.font = e.target.value;
    scheduleRender();
  });
  [
    ['scPadding', 'padding', 'scPaddingVal'],
    ['scWidth', 'width', 'scWidthVal'],
    ['scFontSize', 'fontSize', 'scFontSizeVal']
  ].forEach(([id, key, vid]) => {
    document.getElementById(id).addEventListener('input', e => {
      state[key] = Number(e.target.value);
      document.getElementById(vid).textContent = `${state[key]}px`;
      scheduleRender();
    });
  });
  document.getElementById('scLineNumsToggle').addEventListener('change', e => {
    state.lineNumbers = e.target.checked;
    scheduleRender();
  });
  document.getElementById('scWatermarkToggle').addEventListener('change', e => {
    state.showWatermark = e.target.checked;
    document.getElementById('scWatermarkField').hidden = !state.showWatermark;
    scheduleRender();
  });
  document.getElementById('scResSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-res]');
    if (!b) return;
    state.exportScale = Number(b.dataset.res) || 2;
    syncUI();
    scheduleRender();
  });

  document.getElementById('scResetBtn').onclick = () => {
    Object.assign(state, DEFAULT_STATE);
    avatarImg = null;
    syncUI();
    scheduleRender();
    HeliumShell.toast('Card reset to defaults');
  };

  // --- Export & Copy PNG ---
  function getPngBlob() {
    render();
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas export failed'));
      }, 'image/png');
    });
  }

  async function doExport() {
    try {
      const blob = await getPngBlob();
      const name = HeliumShell.saveBlob(blob, HeliumShell.makeFilename('social-card', 'png'));
      HeliumShell.toast(`Saved ${name}`);
    } catch (err) {
      HeliumShell.toast('Export failed: ' + err.message, true);
    }
  }

  async function doCopy() {
    try {
      const blob = await getPngBlob();
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        HeliumShell.toast('Copied PNG to clipboard');
      } else {
        HeliumShell.saveBlob(blob, HeliumShell.makeFilename('social-card', 'png'));
        HeliumShell.toast('Clipboard API unavailable, downloaded PNG instead');
      }
    } catch (err) {
      HeliumShell.toast('Could not copy PNG: ' + err.message, true);
    }
  }

  document.getElementById('scExportBtn').onclick = doExport;
  document.getElementById('scQuickExportBtn').onclick = doExport;
  document.getElementById('scCopyBtn').onclick = doCopy;
  document.getElementById('scQuickCopyBtn').onclick = doCopy;

  // --- AI Co-Edit Bridge ---
  function captureState() {
    return {
      mode: state.mode,
      gradient: state.gradient,
      transparent: state.transparent,
      chrome: state.chrome,
      font: state.font,
      padding: state.padding,
      width: state.width,
      fontSize: state.fontSize,
      lineNumbers: state.lineNumbers,
      showWatermark: state.showWatermark,
      watermark: state.watermark,
      theme: state.theme,
      exportScale: state.exportScale,
      lang: state.lang,
      filename: state.filename,
      code: state.code,
      author: state.author,
      handle: state.handle,
      verified: state.verified,
      quote: state.quote,
      timestamp: state.timestamp,
      metrics: state.metrics,
      likes: state.likes,
      version: state.version,
      tag: state.tag,
      headline: state.headline,
      subheadline: state.subheadline,
      bullets: state.bullets,
      footer: state.footer
    };
  }

  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    if (['code', 'quote', 'changelog'].includes(s.mode)) state.mode = s.mode;
    if (typeof s.gradient === 'string' && GRADIENTS.some(g => g.id === s.gradient)) state.gradient = s.gradient;
    if (typeof s.transparent === 'boolean') state.transparent = s.transparent;
    if (['macos', 'minimal', 'borderless'].includes(s.chrome)) state.chrome = s.chrome;
    if (['JetBrains Mono', 'Bricolage Grotesque', 'Inter'].includes(s.font)) state.font = s.font;
    if (typeof s.padding === 'number' && !Number.isNaN(s.padding)) state.padding = clamp(Math.round(s.padding), 16, 112);
    if (typeof s.width === 'number' && !Number.isNaN(s.width)) state.width = clamp(Math.round(s.width), 520, 980);
    if (typeof s.fontSize === 'number' && !Number.isNaN(s.fontSize)) state.fontSize = clamp(Math.round(s.fontSize), 12, 22);
    if (typeof s.lineNumbers === 'boolean') state.lineNumbers = s.lineNumbers;
    if (typeof s.showWatermark === 'boolean') state.showWatermark = s.showWatermark;
    if (typeof s.watermark === 'string') state.watermark = s.watermark;
    if (typeof s.theme === 'string' && THEMES[s.theme]) state.theme = s.theme;
    if ([2, 3].includes(Number(s.exportScale))) state.exportScale = Number(s.exportScale);

    if (typeof s.lang === 'string' && SAMPLE_CODE[s.lang]) state.lang = s.lang;
    ['filename', 'code', 'author', 'handle', 'quote', 'timestamp', 'metrics', 'likes', 'version', 'tag', 'headline', 'subheadline', 'bullets', 'footer'].forEach(k => {
      if (typeof s[k] === 'string') state[k] = s[k];
    });
    if (typeof s.verified === 'boolean') state.verified = s.verified;
    syncUI();
    scheduleRender();
  }

  function describeState(s) {
    const mode = s.mode || state.mode;
    const themeName = (THEMES[s.theme || state.theme] || THEMES['tokyo-night']).name;
    if (mode === 'code') return `Code card · ${(s.lang || state.lang).toUpperCase()} · ${themeName}`;
    if (mode === 'quote') return `Quote card · ${s.handle || state.handle} · ${themeName}`;
    return `Changelog card · ${s.version || state.version} · ${themeName}`;
  }

  const ai = window.HeliumAI ? window.HeliumAI.init('social-card', {
    slug: '/social-card',
    apply: applyState,
    capture: captureState,
    describe: describeState
  }) : null;

  document.getElementById('scCopyAiBtn').onclick = async () => {
    if (!ai) return;
    const url = ai.makeUrl(captureState());
    try {
      await navigator.clipboard.writeText(url);
      HeliumShell.toast('Live AI editable link copied');
    } catch {
      HeliumShell.toast('Open AI Bridge in the top bar to copy link');
    }
  };

  syncUI();
  render();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => scheduleRender());
  }
})();
