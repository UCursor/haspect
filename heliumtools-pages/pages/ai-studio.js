(() => {
  'use strict';

  const { mountShell, toast, saveBlob } = window.HeliumShell;
  const AI = window.HeliumAI;

  mountShell({
    activeId: 'ai-studio',
    title: 'AI Co-Edit Studio',
    subtitle: 'Live co-edit links for ChatGPT, Claude & Cursor'
  });

  const PROD_ORIGIN = 'https://helium-tools.pages.dev';
  const PRETTY_HOST = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && !/^(127\.0\.0\.1|localhost)$/.test(location.hostname);

  const TOOLS_CATALOG = [
    // Audio & Voice (6)
    {
      id: 'captions', slug: '/captions', file: './captions.html', name: 'Auto Captions', cat: 'Audio & Voice', icon: 'closed_caption',
      engine: 'Whisper WebGPU/WASM + Canvas', desc: 'Local Whisper transcription, 31 subtitle styles, RTL/Arabic, transparent WebM alpha export.',
      defaults: { style: 'bold-pop', lang: 'en', model: 'base', font: 'Bricolage Grotesque', fontSize: 56, positionY: 78, wordsPerLine: 3, highlightColor: '#5668ff', animIn: 'pop', bgMode: 'video', _note: '3-word punchy captions with cobalt highlight' }
    },
    {
      id: 'audio-clean', slug: '/audio-clean', file: './audio-clean.html', name: 'Audio Cleaner', cat: 'Audio & Voice', icon: 'equalizer',
      engine: 'Web Audio DSP + WASM', desc: 'High-pass rumble cut, presence EQ, de-esser, compressor, gate, and -14 LUFS mastering.',
      defaults: { preset: 'podcast', hpf: 90, eq: 3.5, deEss: 3.0, lp: 16500, comp: 55, gate: -44, normOn: true, targetLufs: -14, _note: 'Broadcast voice cleanup targeting -14 LUFS' }
    },
    {
      id: 'silence-cut', slug: '/silence-cut', file: './silence-cut.html', name: 'Silence Cutter', cat: 'Audio & Voice', icon: 'content_cut',
      engine: 'Web Audio VAD + FFmpeg.wasm', desc: 'Automatic jump-cut pause removal with dB threshold, min silence, and speech padding.',
      defaults: { mode: 'jumpcut', threshold: -34, minSilence: 0.4, padding: 0.1, _note: 'Tight creator jump-cuts with 100ms speech padding' }
    },
    {
      id: 'waveform', slug: '/waveform', file: './waveform.html', name: 'Waveform', cat: 'Audio & Voice', icon: 'graphic_eq',
      engine: 'Web Audio Analyser + Canvas', desc: 'Extract WAV/MP3 audio or render reactive animated bars, mirror, ring, and wave videos.',
      defaults: { mode: 'video', visual: 'bars', aspect: '16:9', bgStyle: 'obsidian', barCount: 64, glow: 35, smoothing: 0.84, color: '#5668ff', videoFmt: 'webm', _note: '64-bar reactive cobalt waveform visualizer' }
    },
    {
      id: 'voice-fx', slug: '/voice-fx', file: './voice-fx.html', name: 'Voice FX', cat: 'Audio & Voice', icon: 'mic',
      engine: 'Web Audio FX Graph + Mic', desc: 'Studio radio warmth, pitch and formant shift, room reverb, delay, and vocal effects.',
      defaults: { preset: 'studio-radio', pitchSemitones: 0, formant: 0, reverb: 14, delayMs: 0, warmth: 40, robot: 0, outputFmt: 'wav', _note: 'Warm broadcast radio vocal chain' }
    },
    {
      id: 'audio-mixer', slug: '/audio-mixer', file: './audio-mixer.html', name: 'Audio Mixer', cat: 'Audio & Voice', icon: 'sliders',
      engine: 'OfflineAudioContext Multi-Track', desc: 'Mix voiceover, SFX, and music beds with automatic voice ducking and LUFS loudness.',
      defaults: { masterGain: 0, targetLufs: -14, autoDuck: true, duckDb: -14, duckAttackMs: 40, duckReleaseMs: 280, outputFmt: 'wav', _note: 'Auto-ducked voiceover + music bed mix' }
    },

    // Video (6)
    {
      id: 'trim-merge', slug: '/trim-merge', file: './trim-merge.html', name: 'Trim & Merge', cat: 'Video', icon: 'movie_edit',
      engine: 'FFmpeg.wasm', desc: 'Cut single clips or join multiple video and audio segments with per-clip In/Out trims.',
      defaults: { mode: 'single', start: 0, end: 15, fmt: 'mp4', streamCopy: true, _note: 'Fast lossless trim of first 15 seconds' }
    },
    {
      id: 'reframe', slug: '/reframe', file: './reframe.html', name: 'Reframer', cat: 'Video', icon: 'crop',
      engine: 'Canvas + FFmpeg.wasm', desc: 'Convert 16:9 into 9:16 Shorts/Reels, 1:1, or 4:5 with blur backdrop and safe zones.',
      defaults: { ratio: '9:16', mode: 'crop', zoom: 1.0, cx: 0.5, cy: 0.5, blur: 40, dim: 25, safe: true, platform: 'shorts', _note: 'Vertical 9:16 crop with Shorts safe-zone guides' }
    },
    {
      id: 'speed', slug: '/speed', file: './speed.html', name: 'Speed Changer', cat: 'Video', icon: 'speed',
      engine: 'FFmpeg.wasm Speed Ramp', desc: 'Slow-motion (0.25x), timelapse (8x), pitch-preserved audio, and visual speed-ramp curves.',
      defaults: { mode: 'ramp', speed: 1.25, audioMode: 'pitch', reverse: false, points: [{ t: 0, s: 1.0 }, { t: 0.35, s: 0.5 }, { t: 0.65, s: 0.5 }, { t: 1, s: 1.0 }], _note: 'Cinematic 0.5x mid-clip slow-mo ramp' }
    },
    {
      id: 'collage', slug: '/collage', file: './collage.html', name: 'Video Collage', cat: 'Video', icon: 'splitscreen',
      engine: 'Canvas + FFmpeg.wasm', desc: 'Combine 2 to 4 clips in side-by-side, top/bottom, or 2x2 split-screen grids.',
      defaults: { layout: '2-h', aspect: '16:9', fit: 'cover', gap: 8, radius: 12, bg: '#070917', engine: 'realtime', _note: 'Side-by-side 16:9 split-screen comparison' }
    },
    {
      id: 'color-grade', slug: '/color-grade', file: './color-grade.html', name: 'Color Grader', cat: 'Video', icon: 'palette',
      engine: 'WebGL 3D LUT + Canvas', desc: 'Apply 16 cinema LUTs, exposure, contrast, temperature, saturation, vignette, and film grain.',
      defaults: { lut: 'teal-amber', intensity: 75, exposure: 0.15, contrast: 12, saturation: 10, temperature: 6, tint: 0, vignette: 18, grain: 6, _note: 'Cinematic teal-amber LUT at 75% strength' }
    },
    {
      id: 'bg-remove', slug: '/bg-remove', file: './bg-remove.html', name: 'BG Remover', cat: 'Video', icon: 'cut',
      engine: 'Chroma Key + Alpha Cutout', desc: 'Remove solid or green/blue backgrounds with spill suppression and clean feathered alpha.',
      defaults: { mode: 'auto-cutout', keyColor: '#00ff00', similarity: 38, smoothness: 12, spill: 25, feather: 2, bgMode: 'transparent', bgColor: '#000000', _note: 'Transparent alpha cutout with spill suppression' }
    },

    // Design & Motion (8)
    {
      id: 'thumbnail', slug: '/image-editor', file: './thumbnail.html', name: 'Image Editor', cat: 'Design & Motion', icon: 'layers',
      engine: 'Multi-Layer HTML5 Canvas', desc: 'Multi-layer thumbnails and graphics with images, text, badges, custom fonts, and transparent PNG.',
      defaults: { width: 1280, height: 720, bgMode: 'gradient', bgColor: '#070917', bgColor2: '#4050d0', title: 'LOCAL AI STUDIO', badge: '100% FREE', font: 'Bricolage Grotesque', safeGuides: true, _note: '1280x720 YouTube thumbnail with cobalt gradient' }
    },
    {
      id: 'timer', slug: '/timer', file: './timer.html', name: 'Timers & Counters', cat: 'Design & Motion', icon: 'timer',
      engine: 'HTML5 Canvas + WebM Alpha', desc: 'Animated countdown, count-up, and numeric counters with transparent WebM alpha and cues.',
      defaults: { mode: 'countdown', from: 60, to: 0, duration: 60, style: 'bold-mono', font: 'JetBrains Mono', accent: '#5668ff', bgMode: 'nobg', soundCue: true, _note: '60-second transparent alpha countdown overlay' }
    },
    {
      id: 'progress-bar', slug: '/progress-bar', file: './progress-bar.html', name: 'Progress Bar', cat: 'Design & Motion', icon: 'linear_scale',
      engine: 'Canvas + FFmpeg.wasm', desc: 'Animated retention bars (solid, gradient, neon, chapters, pill, fast-start hook).',
      defaults: { style: 'gradient', position: 'bottom', height: 10, radius: 6, color1: '#5668ff', color2: '#38bdf8', ease: 'fast-start', pill: 'elapsed', bgMode: 'nobg', _note: 'Fast-start retention gradient bar for Shorts' }
    },
    {
      id: 'lower-thirds', slug: '/lower-thirds', file: './lower-thirds.html', name: 'Lower Thirds', cat: 'Design & Motion', icon: 'subtitles',
      engine: 'Canvas Motion + WebM Alpha', desc: 'Animated speaker name plates and callouts with spring easing and transparent alpha export.',
      defaults: { template: 'glass-pill', name: 'Alex Rivera', role: 'Founder, Helium Labs', accent: '#5668ff', theme: 'dark', position: 'bottom-left', anim: 'slide-spring', duration: 5, bgMode: 'nobg', _note: 'Spring-animated glass pill speaker lower third' }
    },
    {
      id: 'mockup', slug: '/mockup', file: './mockup.html', name: 'Mockup Studio', cat: 'Design & Motion', icon: 'devices',
      engine: '3D Perspective Canvas', desc: 'Place screenshots or clips inside MacBook, iPhone, iPad, or crisp browser frames.',
      defaults: { device: 'macbook-pro', theme: 'dark', bgStyle: 'cobalt-mesh', padding: 64, radius: 18, shadow: 65, tiltX: 6, tiltY: -8, aspect: '16:9', _note: 'Angled MacBook Pro hero launch mockup' }
    },
    {
      id: 'social-card', slug: '/social-card', file: './social-card.html', name: 'Code & Quote Card', cat: 'Design & Motion', icon: 'code_blocks',
      engine: 'Syntax Highlight Canvas', desc: 'Turn code snippets or podcast quotes into crisp shareable social graphics.',
      defaults: { mode: 'code', title: 'ai-bridge.js', language: 'javascript', code: "const url = HeliumAI.makeLiveUrl('/mockup', { device: 'macbook-pro', tiltY: -8 });", theme: 'cobalt-dark', bgPreset: 'indigo-bloom', padding: 48, radius: 16, windowDots: true, _note: 'Shareable syntax-highlighted code card' }
    },
    {
      id: 'pixel-dither', slug: '/pixel-dither', file: './pixel-dither.html', name: 'Pixel & Dither', cat: 'Design & Motion', icon: 'gradient',
      engine: 'Ordered Bayer / Floyd-Steinberg / ASCII', desc: 'Retro Bayer ordered dithering, error diffusion, halftone dots, custom palettes, and ASCII art.',
      defaults: { algo: 'bayer4', pixelSize: 3, palette: 'cobalt-mono', contrast: 18, brightness: 0, invert: false, asciiMode: false, _note: '3px 4x4 Bayer ordered cobalt dither' }
    },

    // Export & Utility (5)
    {
      id: 'upscale', slug: '/upscale', file: './upscale.html', name: 'Upscaler', cat: 'Export & Utility', icon: 'high_quality',
      engine: 'Swin2SR WASM AI + Lanczos-3 CAS', desc: 'Local Swin2SR 2x/4x AI super-resolution and Lanczos-3 CAS sharpening for images and video.',
      defaults: { engine: 'ai', aiModelKey: 'realworld-4x', scaleMode: '4x', sharp: 55, contrast: 6, denoise: 12, vib: 4, _note: '4x Real-World Swin2SR upscale + CAS detail' }
    },
    {
      id: 'convert', slug: '/convert', file: './convert.html', name: 'Convert & Shrink', cat: 'Export & Utility', icon: 'sync_alt',
      engine: 'FFmpeg.wasm + Canvas Encoder', desc: 'Convert and compress MP4/WebM, MP3/WAV/OGG, and WebP/PNG/JPG by CRF or target MB.',
      defaults: { format: 'mp4', crf: 22, targetMb: 0, imageFormat: 'webp', quality: 85, stripMeta: true, _note: 'Balanced H.264 MP4 (CRF 22) / WebP 85%' }
    },
    {
      id: 'gif-maker', slug: '/gif-maker', file: './gif-maker.html', name: 'GIF Maker', cat: 'Export & Utility', icon: 'gif_box',
      engine: 'FFmpeg.wasm 2-Pass Palette', desc: 'Trim clip ranges, pick width/FPS, forward/reverse/boomerang loops, crisp 2-pass palette GIF.',
      defaults: { start: 0, end: 4, outW: 480, fps: 15, mode: 'boomerang', _note: '480px 15fps boomerang loop GIF' }
    },
    {
      id: 'frame-grabber', slug: '/frame-grabber', file: './frame-grabber.html', name: 'Frame Grabber', cat: 'Export & Utility', icon: 'screenshot',
      engine: 'HTML5 Video + Full-Res Canvas', desc: 'Step frame-by-frame to save native PNG/JPG/WebP stills or multi-frame contact sheets.',
      defaults: { time: 2.5, format: 'png', quality: 95, contactSheet: false, cols: 4, rows: 3, _note: 'Native full-resolution lossless PNG frame' }
    },
    {
      id: 'qr-barcode', slug: '/qr-barcode', file: './qr-barcode.html', name: 'QR Studio', cat: 'Export & Utility', icon: 'qr_code_2',
      engine: 'Vector SVG + High-Res PNG', desc: 'Generate styled QR codes and barcodes with rounded modules, custom colors, and SVG/PNG export.',
      defaults: { data: 'https://helium-tools.pages.dev/ai', mode: 'qr', ecLevel: 'H', moduleStyle: 'rounded', fgColor: '#0c1240', bgColor: '#ffffff', accentColor: '#4050d0', margin: 4, size: 1024, _note: 'High-EC rounded cobalt QR for Helium AI Studio' }
    }
  ];

  const TOOL_BY_ID = new Map(TOOLS_CATALOG.map(t => [t.id, t]));
  const TOOL_BY_SLUG = new Map(TOOLS_CATALOG.map(t => [t.slug, t]));

  function findTool(key) {
    if (!key) return null;
    const raw = String(key).trim().toLowerCase();
    const clean = raw.replace(/^https?:\/\/[^/]+/, '').split('?')[0].replace(/\.html$/, '').replace(/\/+$/, '');
    const withSlash = clean.startsWith('/') ? clean : '/' + clean;
    const noSlash = clean.replace(/^\/+/, '');
    if (TOOL_BY_ID.has(noSlash)) return TOOL_BY_ID.get(noSlash);
    if (TOOL_BY_SLUG.has(withSlash)) return TOOL_BY_SLUG.get(withSlash);
    if (noSlash === 'image-editor' || noSlash === 'thumbnail') return TOOL_BY_ID.get('thumbnail');
    return null;
  }

  const WORKFLOW_PACKS = {
    shorts: {
      id: 'shorts',
      source: 'Ready Pack',
      title: 'YouTube Shorts Pack',
      description: 'Turn a raw landscape clip into a retention-optimized 9:16 Short with local Whisper captions, vertical framing, fast-start progress bar, and animated lower third.',
      steps: [
        {
          tool: 'captions',
          title: 'Generate Bold-Pop Auto Captions',
          note: 'Transcribe locally with Whisper Base and burn 3-word Shorts captions with cobalt highlight.',
          state: { style: 'bold-pop', lang: 'en', model: 'base', font: 'Bricolage Grotesque', fontSize: 58, positionY: 76, wordsPerLine: 3, highlightColor: '#5668ff', animIn: 'pop', bgMode: 'video', _note: 'Shorts Pack Step 1: 3-word punchy captions' }
        },
        {
          tool: 'reframe',
          title: 'Reframe 16:9 to Vertical 9:16',
          note: 'Center the speaker for vertical playback with YouTube Shorts safe-zone guides enabled.',
          state: { ratio: '9:16', mode: 'crop', zoom: 1.05, cx: 0.5, cy: 0.48, blur: 40, dim: 25, safe: true, platform: 'shorts', _note: 'Shorts Pack Step 2: 9:16 crop + safe zones' }
        },
        {
          tool: 'progress-bar',
          title: 'Add Fast-Start Retention Progress Bar',
          note: 'Export a transparent alpha gradient progress bar using the fast-start retention hook curve.',
          state: { style: 'gradient', position: 'bottom', height: 10, radius: 6, color1: '#5668ff', color2: '#38bdf8', ease: 'fast-start', pill: 'none', bgMode: 'nobg', _note: 'Shorts Pack Step 3: Fast-start retention bar' }
        },
        {
          tool: 'lower-thirds',
          title: 'Overlay Spring Lower Third Plate',
          note: 'Introduce the speaker or topic in the first 5 seconds with a clean transparent alpha title plate.',
          state: { template: 'glass-pill', name: 'Creator Name', role: 'Subscribe for weekly builds', accent: '#5668ff', theme: 'dark', position: 'bottom-left', anim: 'slide-spring', duration: 5, bgMode: 'nobg', _note: 'Shorts Pack Step 4: Animated speaker lower third' }
        }
      ]
    },
    podcast: {
      id: 'podcast',
      source: 'Ready Pack',
      title: 'Podcast Polish Pack',
      description: 'Clean spoken voice to -14 LUFS broadcast loudness, jump-cut dead air, render a reactive audiogram waveform, and design a shareable quote card.',
      steps: [
        {
          tool: 'audio-clean',
          title: 'Master Voice to -14 LUFS',
          note: 'Cut 90 Hz rumble, lift vocal clarity, tame sibilance, and normalize loudness to -14 LUFS.',
          state: { preset: 'podcast', hpf: 90, eq: 3.5, deEss: 3.0, lp: 16500, comp: 55, gate: -44, normOn: true, targetLufs: -14, _note: 'Podcast Pack Step 1: -14 LUFS studio voice chain' }
        },
        {
          tool: 'silence-cut',
          title: 'Auto-Cut Long Pauses & Breaths',
          note: 'Remove pauses below -34 dB longer than 0.45s while keeping natural 120ms speech padding.',
          state: { mode: 'jumpcut', threshold: -34, minSilence: 0.45, padding: 0.12, _note: 'Podcast Pack Step 2: Natural conversational silence trim' }
        },
        {
          tool: 'waveform',
          title: 'Render Reactive Audiogram Waveform',
          note: 'Create a 1:1 or 16:9 reactive 64-bar cobalt waveform video for clips and teasers.',
          state: { mode: 'video', visual: 'mirror', aspect: '1:1', bgStyle: 'obsidian', barCount: 64, glow: 40, smoothing: 0.86, color: '#34d399', videoFmt: 'webm', _note: 'Podcast Pack Step 3: Mirror audiogram visualizer' }
        },
        {
          tool: 'social-card',
          title: 'Design Social Quote Card',
          note: 'Turn the sharpest podcast takeaway into a crisp typographic card ready for X and LinkedIn.',
          state: { mode: 'quote', quote: 'Local browser AI lets creators keep full ownership of their raw footage with zero cloud latency.', author: 'Episode #42 Guest', handle: '@podcast', theme: 'emerald-dark', bgPreset: 'obsidian-grid', padding: 52, radius: 18, _note: 'Podcast Pack Step 4: Shareable episode quote card' }
        }
      ]
    },
    launch: {
      id: 'launch',
      source: 'Ready Pack',
      title: 'Launch Demo Pack',
      description: 'Package a product release with a 3D angled device mockup, syntax-highlighted code card, subtle color grade, and 4x Swin2SR neural upscaling.',
      steps: [
        {
          tool: 'mockup',
          title: 'Frame Product in 3D Device Mockup',
          note: 'Drop your UI screenshot or screen recording into an angled dark MacBook Pro hero frame.',
          state: { device: 'macbook-pro', theme: 'dark', bgStyle: 'cobalt-mesh', padding: 64, radius: 18, shadow: 65, tiltX: 6, tiltY: -8, aspect: '16:9', _note: 'Launch Pack Step 1: MacBook Pro 3D hero mockup' }
        },
        {
          tool: 'social-card',
          title: 'Create Shareable Code Card',
          note: 'Highlight the core 3-line API or CLI snippet in a studio dark card for changelog and socials.',
          state: { mode: 'code', title: 'launch.ts', language: 'typescript', code: "const live = HeliumAI.makeLiveUrl('/mockup', {\n  device: 'macbook-pro',\n  bgStyle: 'cobalt-mesh'\n});", theme: 'cobalt-dark', bgPreset: 'magenta-glow', padding: 48, radius: 16, windowDots: true, _note: 'Launch Pack Step 2: Launch snippet code card' }
        },
        {
          tool: 'color-grade',
          title: 'Polish Demo Footage with Cinema LUT',
          note: 'Apply clean contrast and subtle teal-amber tone balancing for crisp high-DPI playback.',
          state: { lut: 'studio-crisp', intensity: 60, exposure: 0.1, contrast: 10, saturation: 8, temperature: 4, tint: 0, vignette: 12, grain: 0, _note: 'Launch Pack Step 3: Crisp product demo grade' }
        },
        {
          tool: 'upscale',
          title: 'Upscale Key Visuals 4x with Swin2SR',
          note: 'Run local 4x Real-World Swin2SR neural super-resolution with CAS sharpening for retina decks.',
          state: { engine: 'ai', aiModelKey: 'realworld-4x', scaleMode: '4x', sharp: 55, contrast: 6, denoise: 10, vib: 4, _note: 'Launch Pack Step 4: 4x retina neural upscale' }
        }
      ]
    },
    meme: {
      id: 'meme',
      source: 'Ready Pack',
      title: 'Meme & Retro Pack',
      description: 'Cut out a subject with clean alpha, add meme captions and die-cut sticker outlines, style with retro Bayer dithering, and export a boomerang GIF.',
      steps: [
        {
          tool: 'bg-remove',
          title: 'Cut Out Subject with Clean Alpha',
          note: 'Isolate the reaction subject onto a transparent canvas with feathered edges and spill cleanup.',
          state: { mode: 'auto-cutout', keyColor: '#00ff00', similarity: 38, smoothness: 14, spill: 25, feather: 2, bgMode: 'transparent', _note: 'Meme Pack Step 1: Transparent sticker cutout' }
        },
        {
          tool: 'pixel-dither',
          title: 'Apply Retro 4x4 Bayer Pixel Dither',
          note: 'Stylize stills or avatars into crisp 3px ordered Bayer halftone and retro violet/cobalt tones.',
          state: { algo: 'bayer4', pixelSize: 3, palette: 'violet-oled', contrast: 20, brightness: 0, invert: false, asciiMode: false, _note: 'Meme Pack Step 3: 3px Bayer ordered dither' }
        },
        {
          tool: 'gif-maker',
          title: 'Export Looping Boomerang GIF',
          note: 'Render a crisp 480px 15fps 2-pass palette boomerang GIF ready for Discord, Slack, and X.',
          state: { start: 0, end: 3.5, outW: 480, fps: 15, mode: 'boomerang', _note: 'Meme Pack Step 4: 480px boomerang reaction GIF' }
        }
      ]
    }
  };

  // --- App State ---
  let activeTab = 'workflow';
  let currentPlan = clonePlan(WORKFLOW_PACKS.shorts);
  let activePackId = 'shorts';
  let doneMap = loadDoneMap(currentPlan);
  let openEditors = new Set();

  let builderCat = 'All';
  let builderToolId = 'captions';
  let builderStateObj = cloneObj(TOOL_BY_ID.get('captions').defaults);
  let builderJsonValid = true;
  let schemaMode = 'tools';

  function cloneObj(o) {
    return JSON.parse(JSON.stringify(o || {}));
  }

  function clonePlan(p) {
    return {
      id: p.id || ('custom-' + Date.now().toString(36)),
      source: p.source || 'AI Plan',
      title: String(p.title || 'Custom AI Workflow'),
      description: String(p.description || 'Editable multi-step Helium Tools workflow.'),
      steps: Array.isArray(p.steps) ? p.steps.map((st, idx) => normalizeStep(st, idx)) : []
    };
  }

  function normalizeStep(st, idx = 0) {
    const t = findTool(st.tool || st.slug || st.id) || TOOLS_CATALOG[0];
    const stateObj = (st.state && typeof st.state === 'object') ? cloneObj(st.state) : cloneObj(t.defaults);
    return {
      tool: t.id,
      title: String(st.title || `${t.name} Step ${idx + 1}`),
      note: String(st.note || stateObj._note || t.desc),
      state: stateObj
    };
  }

  function planStorageKey(plan) {
    const sig = (plan.id || plan.title || 'plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    return 'ht-ai-done-' + sig;
  }

  function safeHref(url) {
    const raw = String(url == null ? '' : url).trim();
    if (!raw) return '#';
    if (raw.startsWith('/') || raw.startsWith('./')) {
      return raw.startsWith('//') ? '#' : raw;
    }
    try {
      const u = new URL(raw, location.origin);
      if (u.protocol === 'https:' || (u.protocol === 'http:' && u.origin === location.origin)) {
        return u.href;
      }
    } catch {}
    return '#';
  }

  function loadDoneMap(plan) {
    try {
      const raw = localStorage.getItem(planStorageKey(plan));
      if (!raw || raw.length > 4096) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const clean = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (/^\d{1,3}$/.test(k) && typeof v === 'boolean') clean[k] = v;
      }
      return clean;
    } catch {
      return {};
    }
  }

  function saveDoneMap() {
    try {
      localStorage.setItem(planStorageKey(currentPlan), JSON.stringify(doneMap));
    } catch {}
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toFlatQuery(obj) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(obj || {})) {
      if (v === null || v === undefined) continue;
      if (typeof v === 'object') return null; // Nested objects require ?ai= base64url
      sp.set(k, String(v));
    }
    return sp.toString();
  }

  function makeToolStudioHref(tool, stateObj, useFlat = false) {
    const base = PRETTY_HOST ? tool.slug : tool.file;
    if (useFlat) {
      const flat = toFlatQuery(stateObj);
      if (flat) return `${base}?${flat}`;
    }
    const enc = AI.encodeState(stateObj || {});
    return `${base}?ai=${enc}`;
  }

  function makeToolShareUrl(tool, stateObj, useFlat = false) {
    if (useFlat) {
      const flat = toFlatQuery(stateObj);
      if (flat) return `${PROD_ORIGIN}${tool.slug}?${flat}`;
    }
    const enc = AI.encodeState(stateObj || {});
    return `${PROD_ORIGIN}${tool.slug}?ai=${enc}`;
  }

  function makePlanShareUrl(planObj) {
    const payload = {
      title: planObj.title,
      description: planObj.description,
      steps: planObj.steps.map(s => ({
        tool: s.tool,
        title: s.title,
        note: s.note,
        state: s.state
      }))
    };
    return `${PROD_ORIGIN}/ai?plan=${AI.encodeState(payload)}`;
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

  // --- DOM Helpers ---
  const $ = id => document.getElementById(id);

  // Build 49 pixel cells for .uiv-px-check (7x7 LED matrix)
  const PIXEL_CELLS_HTML = Array.from({ length: 49 }, (_, i) => `<span class="uiv-px-cell" style="--i:${i}"></span>`).join('');

  function renderPlan() {
    $('planTitle').textContent = currentPlan.title;
    $('planDesc').textContent = currentPlan.description;
    $('planSourceBadge').textContent = currentPlan.source || 'AI Plan';

    document.querySelectorAll('#aiPacksGrid .ai-pack-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.pack === activePackId);
    });

    const total = currentPlan.steps.length;
    let doneCount = 0;
    currentPlan.steps.forEach((_, i) => { if (doneMap[i]) doneCount++; });
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    $('planProgLabel').textContent = `${doneCount} of ${total} steps completed`;
    $('planProgPct').textContent = `${pct}%`;
    $('planProgFill').style.width = `${pct}%`;
    $('aiProgressPill').textContent = `${doneCount} / ${total} steps done`;

    const listEl = $('aiStepsList');
    if (!total) {
      listEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--muted);border:1px dashed var(--line2);border-radius:var(--r-md);">No steps in this workflow yet. Pick a 3D pack above or add a tool step below.</div>`;
    } else {
      listEl.innerHTML = currentPlan.steps.map((step, idx) => {
        const tool = findTool(step.tool) || TOOLS_CATALOG[0];
        const isDone = Boolean(doneMap[idx]);
        const isEdit = openEditors.has(idx);
        const studioHref = makeToolStudioHref(tool, step.state, false);
        const paramEntries = Object.entries(step.state || {}).filter(([k]) => !k.startsWith('_')).slice(0, 7);
        const chipsHtml = paramEntries.map(([k, v]) => {
          const valStr = typeof v === 'object' ? JSON.stringify(v) : String(v);
          return `<span class="ai-param-chip" title="${escHtml(k)}: ${escHtml(valStr)}"><b>${escHtml(k)}:</b> ${escHtml(valStr)}</span>`;
        }).join('');
        const extraCount = Math.max(0, Object.keys(step.state || {}).filter(k => !k.startsWith('_')).length - paramEntries.length);

        return `
          <article class="ai-step${isDone ? ' is-done' : ''}" data-step-idx="${idx}">
            <div class="ai-step-row">
              <div class="ai-step-check">
                <label class="uiv-px-check" title="Mark step ${idx + 1} complete">
                  <input type="checkbox" class="uiv-px-input" data-act="toggle-done" data-idx="${idx}" ${isDone ? 'checked' : ''} aria-label="Mark step ${idx + 1} completed" />
                  <span class="uiv-px-light" aria-hidden="true"></span>
                  <span class="uiv-px-monitor" aria-hidden="true">${PIXEL_CELLS_HTML}</span>
                </label>
              </div>

              <div class="ai-step-body">
                <div class="ai-step-head">
                  <div class="ai-step-ident">
                    <span class="ai-step-num">STEP ${String(idx + 1).padStart(2, '0')}</span>
                    <h3 class="ai-step-title">${escHtml(step.title)}</h3>
                    <span class="ai-step-slug"><span class="ms sm" style="font-size:13px;">${escHtml(tool.icon)}</span>${escHtml(tool.slug)}</span>
                  </div>
                  <div class="ai-step-btns">
                    <button type="button" class="btn btn-ghost btn-icon" data-act="move-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move step up" aria-label="Move step up"><span class="ms sm">arrow_upward</span></button>
                    <button type="button" class="btn btn-ghost btn-icon" data-act="move-down" data-idx="${idx}" ${idx === total - 1 ? 'disabled' : ''} title="Move step down" aria-label="Move step down"><span class="ms sm">arrow_downward</span></button>
                    <button type="button" class="btn btn-ghost btn-icon" data-act="remove" data-idx="${idx}" title="Remove step" aria-label="Remove step"><span class="ms sm">delete</span></button>
                  </div>
                </div>

                <p class="ai-step-note">${escHtml(step.note)}</p>

                <div class="ai-param-chips">
                  ${chipsHtml}
                  ${extraCount > 0 ? `<span class="ai-param-chip"><b>+${extraCount}</b> more</span>` : ''}
                </div>
              </div>
            </div>

            <div class="ai-step-foot">
              <div class="ai-step-btns">
                <button type="button" class="btn btn-xs" data-act="toggle-edit" data-idx="${idx}">
                  <span class="ms sm">${isEdit ? 'expand_less' : 'tune'}</span>${isEdit ? 'Hide JSON' : 'Edit Params'}
                </button>
                <button type="button" class="btn btn-xs" data-act="send-builder" data-idx="${idx}">
                  <span class="ms sm">link</span>Inspect in Builder
                </button>
                <button type="button" class="btn btn-xs" data-act="copy-step-url" data-idx="${idx}">
                  <span class="ms sm">content_copy</span>Copy ?ai=
                </button>
              </div>
              <a class="btn btn-primary btn-xs" href="${escHtml(studioHref)}" target="_blank" rel="noopener">
                Open Editable in Studio <span class="ms sm">arrow_forward</span>
              </a>
            </div>

            ${isEdit ? `
              <div class="ai-step-editor">
                <div class="ht-label-row">
                  <span>Step ${idx + 1} Live JSON Parameters (${escHtml(tool.name)})</span>
                  <span class="ai-status-ok" id="stepStatus-${idx}">Live editable</span>
                </div>
                <textarea class="ht-ai-textarea" id="stepArea-${idx}" spellcheck="false">${escHtml(JSON.stringify(step.state, null, 2))}</textarea>
                <div style="display:flex;justify-content:flex-end;gap:6px;">
                  <button type="button" class="btn btn-primary btn-xs" data-act="save-step-json" data-idx="${idx}"><span class="ms sm">check</span>Update Step Link</button>
                </div>
              </div>
            ` : ''}
          </article>
        `;
      }).join('');
    }

    if (!$('planJsonWrap').hidden) {
      $('planJsonArea').value = JSON.stringify({
        title: currentPlan.title,
        description: currentPlan.description,
        steps: currentPlan.steps
      }, null, 2);
    }

    syncAsideLaunchers();
  }

  // --- Workflow Events ---
  $('aiStepsList').addEventListener('change', e => {
    const inp = e.target.closest('input[data-act="toggle-done"]');
    if (!inp) return;
    const idx = Number(inp.dataset.idx);
    doneMap[idx] = inp.checked;
    saveDoneMap();
    const card = inp.closest('.ai-step');
    if (card) card.classList.toggle('is-done', inp.checked);
    const total = currentPlan.steps.length;
    let doneCount = 0;
    currentPlan.steps.forEach((_, i) => { if (doneMap[i]) doneCount++; });
    const pct = total ? Math.round((doneCount / total) * 100) : 0;
    $('planProgLabel').textContent = `${doneCount} of ${total} steps completed`;
    $('planProgPct').textContent = `${pct}%`;
    $('planProgFill').style.width = `${pct}%`;
    $('aiProgressPill').textContent = `${doneCount} / ${total} steps done`;
  });

  $('aiStepsList').addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    const idx = Number(btn.dataset.idx);
    const step = currentPlan.steps[idx];
    if (!step) return;
    const tool = findTool(step.tool) || TOOLS_CATALOG[0];

    if (act === 'move-up' && idx > 0) {
      [currentPlan.steps[idx - 1], currentPlan.steps[idx]] = [currentPlan.steps[idx], currentPlan.steps[idx - 1]];
      const prevDone = doneMap[idx - 1];
      doneMap[idx - 1] = doneMap[idx];
      doneMap[idx] = prevDone;
      saveDoneMap();
      openEditors.clear();
      renderPlan();
    } else if (act === 'move-down' && idx < currentPlan.steps.length - 1) {
      [currentPlan.steps[idx + 1], currentPlan.steps[idx]] = [currentPlan.steps[idx], currentPlan.steps[idx + 1]];
      const nextDone = doneMap[idx + 1];
      doneMap[idx + 1] = doneMap[idx];
      doneMap[idx] = nextDone;
      saveDoneMap();
      openEditors.clear();
      renderPlan();
    } else if (act === 'remove') {
      currentPlan.steps.splice(idx, 1);
      const rebuilt = {};
      currentPlan.steps.forEach((_, newI) => {
        const oldI = newI >= idx ? newI + 1 : newI;
        if (doneMap[oldI]) rebuilt[newI] = true;
      });
      doneMap = rebuilt;
      saveDoneMap();
      openEditors.clear();
      renderPlan();
      toast('Removed step from plan');
    } else if (act === 'toggle-edit') {
      if (openEditors.has(idx)) openEditors.delete(idx);
      else openEditors.add(idx);
      renderPlan();
    } else if (act === 'save-step-json') {
      const area = $(`stepArea-${idx}`);
      const status = $(`stepStatus-${idx}`);
      try {
        const parsed = JSON.parse(area.value);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Expected a JSON object');
        }
        currentPlan.steps[idx].state = parsed;
        if (parsed._note) currentPlan.steps[idx].note = String(parsed._note);
        openEditors.delete(idx);
        renderPlan();
        toast(`Updated ${tool.name} step parameters`);
      } catch (err) {
        if (status) {
          status.className = 'ai-status-err';
          status.textContent = 'Invalid JSON: ' + err.message;
        }
        toast('Invalid JSON: ' + err.message, true);
      }
    } else if (act === 'copy-step-url') {
      const url = makeToolShareUrl(tool, step.state, false);
      await copyText(url);
      toast(`Copied live ${tool.slug}?ai= link`);
    } else if (act === 'send-builder') {
      selectBuilderTool(tool.id, step.state);
      switchTab('builder');
      toast(`Loaded ${tool.name} into Live Link Builder`);
    }
  });

  // 3D Folder Pack clicks
  $('aiPacksGrid').addEventListener('click', e => {
    const btn = e.target.closest('.ai-pack-btn[data-pack]');
    if (!btn) return;
    const packId = btn.dataset.pack;
    const pack = WORKFLOW_PACKS[packId];
    if (!pack) return;
    activePackId = packId;
    currentPlan = clonePlan(pack);
    doneMap = loadDoneMap(currentPlan);
    openEditors.clear();
    renderPlan();
    toast(`Loaded ${pack.title}`);
  });

  // Add step selector
  const addSel = $('addStepToolSel');
  TOOLS_CATALOG.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = `${t.name} (${t.slug}) - ${t.cat}`;
    addSel.appendChild(opt);
  });

  $('addStepBtn').onclick = () => {
    const tool = TOOL_BY_ID.get(addSel.value);
    if (!tool) return;
    currentPlan.steps.push({
      tool: tool.id,
      title: `Configure ${tool.name}`,
      note: tool.defaults._note || tool.desc,
      state: cloneObj(tool.defaults)
    });
    activePackId = '';
    currentPlan.source = 'Custom Plan';
    renderPlan();
    toast(`Added ${tool.name} step`);
  };

  $('copyPlanUrlBtn').onclick = async () => {
    await copyText(makePlanShareUrl(currentPlan));
    toast('Copied /ai?plan= workflow URL');
  };

  $('togglePlanJsonBtn').onclick = () => {
    const wrap = $('planJsonWrap');
    wrap.hidden = !wrap.hidden;
    if (!wrap.hidden) {
      $('planJsonArea').value = JSON.stringify({
        title: currentPlan.title,
        description: currentPlan.description,
        steps: currentPlan.steps
      }, null, 2);
      $('planJsonStatus').className = 'ai-status-ok';
      $('planJsonStatus').textContent = 'Valid JSON';
    }
  };

  $('copyPlanJsonBtn').onclick = async () => {
    await copyText($('planJsonArea').value);
    toast('Workflow Plan JSON copied');
  };

  $('applyPlanJsonBtn').onclick = () => {
    try {
      const parsed = JSON.parse($('planJsonArea').value);
      applyIncomingPlanOrTool(parsed, 'Edited JSON');
      $('planJsonWrap').hidden = true;
      toast('Applied updated workflow plan');
    } catch (err) {
      $('planJsonStatus').className = 'ai-status-err';
      $('planJsonStatus').textContent = 'Error: ' + err.message;
      toast('Invalid plan JSON', true);
    }
  };

  $('resetChecksBtn').onclick = () => {
    doneMap = {};
    saveDoneMap();
    renderPlan();
    toast('Cleared step checkmarks');
  };

  // --- Tab 2: Live Editable Link Builder ---
  const BUILDER_CATS = ['All', 'Audio & Voice', 'Video', 'Design & Motion', 'Export & Utility'];

  function renderBuilderCats() {
    $('builderCats').innerHTML = BUILDER_CATS.map(cat => {
      const count = cat === 'All' ? TOOLS_CATALOG.length : TOOLS_CATALOG.filter(t => t.cat === cat).length;
      return `<button type="button" class="ai-cat-btn${cat === builderCat ? ' active' : ''}" data-cat="${escHtml(cat)}">${escHtml(cat)} (${count})</button>`;
    }).join('');
  }

  function renderBuilderGrid() {
    const q = ($('builderSearch').value || '').trim().toLowerCase();
    const list = TOOLS_CATALOG.filter(t => {
      if (builderCat !== 'All' && t.cat !== builderCat) return false;
      if (!q) return true;
      return (t.name + ' ' + t.slug + ' ' + t.cat + ' ' + t.desc).toLowerCase().includes(q);
    });
    $('builderToolGrid').innerHTML = list.map(t => `
      <button type="button" class="ai-tool-opt${t.id === builderToolId ? ' active' : ''}" data-tool="${escHtml(t.id)}" title="${escHtml(t.name)} (${escHtml(t.slug)})">
        <span class="ms sm">${escHtml(t.icon)}</span>
        <span class="lbl">${escHtml(t.name)}</span>
      </button>
    `).join('') || `<div style="grid-column:1/-1;padding:12px;color:var(--muted);text-align:center;">No tools matched "${escHtml(q)}"</div>`;
  }

  function selectBuilderTool(toolId, customState) {
    const tool = TOOL_BY_ID.get(toolId) || TOOLS_CATALOG[0];
    builderToolId = tool.id;
    builderStateObj = customState ? cloneObj(customState) : cloneObj(tool.defaults);
    $('builderToolIcon').textContent = tool.icon;
    $('builderToolName').textContent = tool.name;
    $('builderToolMeta').textContent = `${tool.slug} · ${tool.engine}`;
    $('builderJsonArea').value = JSON.stringify(builderStateObj, null, 2);
    builderJsonValid = true;
    renderBuilderGrid();
    syncBuilderPreview();
  }

  function syncBuilderPreview() {
    const tool = TOOL_BY_ID.get(builderToolId) || TOOLS_CATALOG[0];
    const useFlat = $('builderFlatToggle').checked;
    const statusEl = $('builderJsonStatus');

    try {
      const parsed = JSON.parse($('builderJsonArea').value);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Root must be a JSON object');
      }
      builderStateObj = parsed;
      builderJsonValid = true;
      const flatAttempt = useFlat ? toFlatQuery(parsed) : null;
      statusEl.className = 'ai-status-ok';
      statusEl.textContent = (useFlat && !flatAttempt)
        ? 'Valid JSON (nested values auto-use ?ai=)'
        : 'Valid JSON';
    } catch (err) {
      builderJsonValid = false;
      statusEl.className = 'ai-status-err';
      statusEl.textContent = 'Syntax error: ' + err.message;
    }

    const shareUrl = makeToolShareUrl(tool, builderStateObj, useFlat);
    const studioHref = makeToolStudioHref(tool, builderStateObj, useFlat);
    $('builderUrlPreview').textContent = shareUrl;
    $('builderUrlLen').textContent = `${shareUrl.length} chars`;
    $('builderOpenStudioBtn').href = safeHref(studioHref);

    const prompt = buildBuilderAiPrompt(tool, builderStateObj, shareUrl);
    const enc = encodeURIComponent(prompt);
    $('builderChatgptBtn').href = safeHref(`https://chatgpt.com/?q=${enc}`);
    $('builderClaudeBtn').href = safeHref(`https://claude.ai/new?q=${enc}`);
    $('builderCursorBtn').href = safeHref(`https://cursor.com/link/prompt?text=${enc}`);
    syncAsideLaunchers();
  }

  function buildBuilderAiPrompt(tool, stateObj, liveUrl) {
    const goal = ($('aiGoalInput').value || '').trim();
    const lines = [
      `Help me co-edit a live Helium Tools preset for ${tool.name} (${tool.slug}).`,
      goal ? `My goal: ${goal}` : `Refine the settings below to make the result sharper and more polished.`,
      `Live editable link: ${liveUrl}`,
      `Current editable JSON state:`,
      JSON.stringify(stateObj, null, 2),
      `Reply with an updated JSON object (same keys) AND a clickable https://helium-tools.pages.dev${tool.slug}?ai=<base64url> link so I can open your edits live on the canvas.`
    ];
    return lines.join('\n');
  }

  $('builderCats').addEventListener('click', e => {
    const b = e.target.closest('button[data-cat]');
    if (!b) return;
    builderCat = b.dataset.cat;
    renderBuilderCats();
    renderBuilderGrid();
  });

  $('builderSearch').addEventListener('input', renderBuilderGrid);

  $('builderToolGrid').addEventListener('click', e => {
    const b = e.target.closest('button[data-tool]');
    if (!b) return;
    selectBuilderTool(b.dataset.tool);
  });

  $('builderJsonArea').addEventListener('input', syncBuilderPreview);
  $('builderFlatToggle').addEventListener('change', syncBuilderPreview);

  $('builderResetBtn').onclick = () => {
    selectBuilderTool(builderToolId);
    toast('Reset to default tool JSON');
  };

  $('builderFormatBtn').onclick = () => {
    try {
      const parsed = JSON.parse($('builderJsonArea').value);
      $('builderJsonArea').value = JSON.stringify(parsed, null, 2);
      syncBuilderPreview();
      toast('Formatted JSON');
    } catch (err) {
      toast('Cannot format invalid JSON: ' + err.message, true);
    }
  };

  $('builderCopyLinkBtn').onclick = async () => {
    const tool = TOOL_BY_ID.get(builderToolId) || TOOLS_CATALOG[0];
    await copyText(makeToolShareUrl(tool, builderStateObj, $('builderFlatToggle').checked));
    toast(`Copied live ${tool.slug} link`);
  };

  $('builderAddToPlanBtn').onclick = () => {
    const tool = TOOL_BY_ID.get(builderToolId) || TOOLS_CATALOG[0];
    currentPlan.steps.push({
      tool: tool.id,
      title: `${tool.name} Custom Step`,
      note: builderStateObj._note || tool.desc,
      state: cloneObj(builderStateObj)
    });
    activePackId = '';
    currentPlan.source = 'Custom Plan';
    renderPlan();
    switchTab('workflow');
    toast(`Added ${tool.name} step to workflow`);
  };

  // --- Tab 3: AI Agent Integration & Schema Kit ---
  function buildSystemPrompt() {
    const incSchemas = $('optIncludeSchemas').checked;
    const incB64 = $('optIncludeB64').checked;
    const incPlan = $('optIncludePlan').checked;
    const incFlat = $('optIncludeFlat').checked;
    const preferDark = $('optPreferDark').checked;
    const strictJson = $('optStrictJson').checked;

    $('optThemeLabel').textContent = preferDark ? 'Prefer Dark OLED presets' : 'Prefer Crisp Light presets';

    const lines = [
      'You are an AI co-editor connected to Helium Tools (https://helium-tools.pages.dev), a 100% local in-browser creator suite with 24 tools and zero backend uploads.',
      'Full machine spec: https://helium-tools.pages.dev/llms.txt',
      '',
      'CORE RULE: Whenever the user asks to caption, edit video/audio, design graphics, build mockups, code cards, lower thirds, timers, or run a multi-step creator pipeline, generate clickable live editable Helium Tools links so every setting opens pre-configured on the interactive canvas.',
      `DEFAULT VISUAL PRESET: Prefer ${preferDark ? 'Dark OLED palettes (#070917 / #000000 surfaces, #5668ff cobalt accent, white ink)' : 'Crisp Light palettes (#ffffff / #eef0ff surfaces, #4050d0 cobalt accent, #0c1240 ink)'} unless the user asks otherwise.`,
      '',
      'SINGLE-TOOL LIVE LINK:',
      '  https://helium-tools.pages.dev/<slug>?ai=<base64url-json>',
      '  Always include a concise "_note" string inside the JSON describing your edit for the live AI Co-Edit banner.'
    ];

    if (incFlat) {
      lines.push(
        '',
        'FLAT QUERY-PARAM FALLBACK (for simple scalar settings without Base64URL):',
        '  https://helium-tools.pages.dev/<slug>?key1=val1&key2=val2&_note=Short+summary'
      );
    }

    if (incPlan) {
      lines.push(
        '',
        'MULTI-STEP WORKFLOW PLAN LINK:',
        '  https://helium-tools.pages.dev/ai?plan=<base64url-json>',
        '  Plan JSON schema:',
        '  { "title": "Workflow Title", "description": "Short overview", "steps": [ { "tool": "<tool-id>", "title": "Step Name", "note": "Why this step", "state": { ... } } ] }'
      );
    }

    if (incB64) {
      lines.push(
        '',
        'BASE64URL ENCODING:',
        '  1. Serialize compact UTF-8 JSON.',
        '  2. Base64-encode bytes, replace "+" with "-", "/" with "_", and strip trailing "=".',
        '  JS: btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"")',
        '  Python: base64.urlsafe_b64encode(json.dumps(obj, separators=(",",":")).encode()).decode().rstrip("=")'
      );
    }

    if (incSchemas) {
      lines.push('', 'ALL 24 TOOLS & PRIMARY EDITABLE KEYS:');
      for (const t of TOOLS_CATALOG) {
        const keys = Object.keys(t.defaults).filter(k => !k.startsWith('_')).join(', ');
        lines.push(`- ${t.slug} (id: ${t.id}) [${t.cat}] : ${keys}`);
      }
    }

    if (strictJson) {
      lines.push(
        '',
        'OUTPUT FORMAT:',
        '  Always provide (1) the clickable https://helium-tools.pages.dev/... link and (2) the exact raw JSON block in a fenced ```json code block so the user can also paste it into the AI Bridge modal.'
      );
    }

    return lines.join('\n');
  }

  function buildToolSchemaJson() {
    const toolSlugs = TOOLS_CATALOG.map(t => t.slug);
    const toolIds = TOOLS_CATALOG.map(t => t.id);

    if (schemaMode === 'openapi') {
      const paths = {
        '/ai': {
          get: {
            operationId: 'openAiWorkflowPlan',
            summary: 'Open a multi-step editable AI workflow plan in Helium AI Studio',
            parameters: [
              { name: 'plan', in: 'query', required: true, description: 'Base64URL-encoded JSON workflow object { title, description, steps: [{ tool, title, note, state }] }', schema: { type: 'string' } }
            ],
            responses: { '200': { description: 'Interactive AI Co-Edit Studio workflow runner HTML page' } }
          }
        }
      };
      for (const t of TOOLS_CATALOG) {
        const props = {};
        for (const [k, v] of Object.entries(t.defaults)) {
          props[k] = { type: Array.isArray(v) ? 'array' : typeof v, example: v };
        }
        paths[t.slug] = {
          get: {
            operationId: 'open_' + t.id.replace(/[^a-z0-9]+/g, '_'),
            summary: `Open ${t.name} pre-loaded with live editable AI state`,
            description: `${t.desc} Engine: ${t.engine}.`,
            parameters: [
              {
                name: 'ai',
                in: 'query',
                required: false,
                description: `Base64URL-encoded JSON state for ${t.name}. Supported keys: ${Object.keys(props).join(', ')}`,
                schema: { type: 'string' }
              }
            ],
            'x-helium-state-schema': { type: 'object', properties: props },
            responses: { '200': { description: `${t.name} live interactive HTML studio` } }
          }
        };
      }
      return JSON.stringify({
        openapi: '3.1.0',
        info: {
          title: 'Helium Tools AI Co-Edit Deep-Link API',
          version: '2.0.0',
          description: 'Zero-backend client-side deep-link protocol covering all 24 local Helium Tools studios and the /ai multi-step workflow runner.'
        },
        servers: [{ url: PROD_ORIGIN }],
        paths
      }, null, 2);
    }

    // OpenAI / Anthropic / Gemini Function-Calling Tool Schema
    const perToolSummary = {};
    for (const t of TOOLS_CATALOG) {
      perToolSummary[t.id] = {
        slug: t.slug,
        category: t.cat,
        keys: Object.keys(t.defaults).filter(k => !k.startsWith('_')),
        example: t.defaults
      };
    }

    return JSON.stringify({
      schema_version: 'helium-tools-ai-v2',
      base_url: PROD_ORIGIN,
      llms_txt: `${PROD_ORIGIN}/llms.txt`,
      tools: [
        {
          type: 'function',
          function: {
            name: 'build_helium_tool_link',
            description: 'Create a clickable https://helium-tools.pages.dev/<slug>?ai=<base64url> link that opens any of the 24 local Helium Tools pre-filled and live editable.',
            parameters: {
              type: 'object',
              required: ['slug', 'state'],
              properties: {
                slug: { type: 'string', enum: toolSlugs, description: 'Target Helium tool route slug' },
                state: { type: 'object', description: 'Editable tool JSON configuration (include _note string for banner summary)', additionalProperties: true }
              }
            }
          }
        },
        {
          type: 'function',
          function: {
            name: 'build_helium_workflow_plan',
            description: 'Create a clickable https://helium-tools.pages.dev/ai?plan=<base64url> multi-step workflow recipe where each step opens live in its Helium tool.',
            parameters: {
              type: 'object',
              required: ['title', 'steps'],
              properties: {
                title: { type: 'string', description: 'Short workflow title' },
                description: { type: 'string', description: 'Concise overview of the pipeline' },
                steps: {
                  type: 'array',
                  minItems: 1,
                  items: {
                    type: 'object',
                    required: ['tool', 'title', 'state'],
                    properties: {
                      tool: { type: 'string', enum: toolIds },
                      title: { type: 'string' },
                      note: { type: 'string' },
                      state: { type: 'object', additionalProperties: true }
                    }
                  }
                }
              }
            }
          }
        }
      ],
      catalog: perToolSummary
    }, null, 2);
  }

  function renderAgentTab() {
    const sysPrompt = buildSystemPrompt();
    $('agentSystemPrompt').value = sysPrompt;
    const enc = encodeURIComponent(sysPrompt + '\n\nReply "Ready to co-edit in Helium Tools" and ask what media project I want to build.');
    $('agentChatgptBtn').href = safeHref(`https://chatgpt.com/?q=${enc}`);
    $('agentClaudeBtn').href = safeHref(`https://claude.ai/new?q=${enc}`);
    $('agentCursorBtn').href = safeHref(`https://cursor.com/link/prompt?text=${enc}`);
    $('agentSchemaOut').value = buildToolSchemaJson();
  }

  ['optIncludeSchemas', 'optIncludeB64', 'optIncludePlan', 'optIncludeFlat', 'optPreferDark', 'optStrictJson'].forEach(id => {
    $(id).addEventListener('change', renderAgentTab);
  });

  $('schemaModeSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-schema]');
    if (!b) return;
    schemaMode = b.dataset.schema;
    $('schemaModeSeg').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
    $('agentSchemaOut').value = buildToolSchemaJson();
  });

  $('copySysPromptBtn').onclick = async () => {
    await copyText($('agentSystemPrompt').value);
    toast('System prompt copied');
  };

  $('copyLlmsUrlBtn').onclick = async () => {
    await copyText(`${PROD_ORIGIN}/llms.txt`);
    toast('Copied llms.txt URL');
  };

  $('copySchemaBtn').onclick = async () => {
    await copyText($('agentSchemaOut').value);
    toast('Schema JSON copied');
  };

  $('dlSchemaBtn').onclick = () => {
    const blob = new Blob([$('agentSchemaOut').value], { type: 'application/json;charset=utf-8' });
    const name = saveBlob(blob, `heliumtools_ai_${schemaMode}.json`);
    toast(`Downloaded ${name}`);
  };

  // --- Right Inspector: Co-Edit Launchers & Smart Paste Loader ---
  function getActiveContext() {
    if (activeTab === 'builder') {
      const tool = TOOL_BY_ID.get(builderToolId) || TOOLS_CATALOG[0];
      const url = makeToolShareUrl(tool, builderStateObj, $('builderFlatToggle').checked);
      return {
        label: tool.name,
        url,
        prompt: buildBuilderAiPrompt(tool, builderStateObj, url)
      };
    }
    const url = makePlanShareUrl(currentPlan);
    const goal = ($('aiGoalInput').value || '').trim();
    const compactPlan = {
      title: currentPlan.title,
      description: currentPlan.description,
      steps: currentPlan.steps
    };
    const prompt = [
      `I am running a multi-step workflow in Helium Tools AI Co-Edit Studio (${PROD_ORIGIN}/ai).`,
      goal ? `My goal: ${goal}` : `Help me customize or expand these workflow steps for my project.`,
      `Live workflow link: ${url}`,
      `Current workflow JSON:`,
      JSON.stringify(compactPlan, null, 2),
      `Reply with an updated JSON plan (same { title, description, steps } format) or a new ${PROD_ORIGIN}/ai?plan=<base64url> link so I can load it live.`
    ].join('\n');
    return { label: 'Workflow Plan', url, prompt };
  }

  function syncAsideLaunchers() {
    const ctx = getActiveContext();
    $('asideContextTag').textContent = ctx.label;
    const enc = encodeURIComponent(ctx.prompt);
    $('asideChatgptBtn').href = safeHref(`https://chatgpt.com/?q=${enc}`);
    $('asideClaudeBtn').href = safeHref(`https://claude.ai/new?q=${enc}`);
    $('asideCursorBtn').href = safeHref(`https://cursor.com/link/prompt?text=${enc}`);
  }

  $('aiGoalInput').addEventListener('input', () => {
    syncAsideLaunchers();
    if (activeTab === 'builder') syncBuilderPreview();
  });

  $('asideCopyPromptBtn').onclick = async () => {
    await copyText(getActiveContext().prompt);
    toast('Co-edit prompt copied');
  };

  $('asideCopyLinkBtn').onclick = async () => {
    await copyText(getActiveContext().url);
    toast('Live editable link copied');
  };

  function applyIncomingPlanOrTool(payload, sourceLabel = 'Loaded Payload') {
    if (!payload || typeof payload !== 'object') return false;

    // 1. Named pack shortcut (?pack=shorts|podcast|launch|meme)
    if (payload.pack && WORKFLOW_PACKS[String(payload.pack).toLowerCase()]) {
      const pid = String(payload.pack).toLowerCase();
      activePackId = pid;
      currentPlan = clonePlan(WORKFLOW_PACKS[pid]);
      currentPlan.source = sourceLabel;
      doneMap = loadDoneMap(currentPlan);
      openEditors.clear();
      renderPlan();
      switchTab('workflow');
      return true;
    }

    // 2. Multi-step workflow plan ({ steps: [...] }) or raw array of steps
    if (Array.isArray(payload)) {
      activePackId = '';
      currentPlan = clonePlan({ title: 'AI Workflow Plan', description: 'Loaded from AI step array.', source: sourceLabel, steps: payload });
      doneMap = loadDoneMap(currentPlan);
      openEditors.clear();
      renderPlan();
      switchTab('workflow');
      return true;
    }

    if (Array.isArray(payload.steps) && payload.steps.length) {
      activePackId = '';
      currentPlan = clonePlan({ ...payload, source: sourceLabel });
      doneMap = loadDoneMap(currentPlan);
      openEditors.clear();
      renderPlan();
      switchTab('workflow');
      return true;
    }

    // 3. Single tool object ({ tool: 'mockup', state: {...} }) or flat tool jump (?tool=mockup&...)
    if (payload.tool || payload.slug) {
      const tool = findTool(payload.tool || payload.slug);
      if (tool) {
        let st = payload.state && typeof payload.state === 'object' ? payload.state : null;
        if (!st) {
          st = { ...tool.defaults };
          for (const [k, v] of Object.entries(payload)) {
            if (k !== 'tool' && k !== 'slug') st[k] = v;
          }
        }
        selectBuilderTool(tool.id, st);
        switchTab('builder');
        return true;
      }
    }

    // 4. Fallback: raw single-tool state JSON applied to currently selected builder tool
    selectBuilderTool(builderToolId, payload);
    switchTab('builder');
    return true;
  }

  function parseSmartInput(rawText) {
    const s = String(rawText || '').trim();
    if (!s) throw new Error('Paste a Helium URL, Base64URL payload, or JSON first');

    // Full URL or relative path with query string
    if (/^(https?:\/\/|\/|\.\/)/i.test(s) && s.includes('?')) {
      const u = new URL(s, PROD_ORIGIN);
      const sp = u.searchParams;
      const encoded = sp.get('plan') || sp.get('ai') || sp.get('state');
      const targetTool = findTool(u.pathname);
      if (encoded) {
        const decoded = AI.decodeState(encoded);
        if (!decoded || typeof decoded !== 'object') throw new Error('Could not decode ?plan= or ?ai= payload');
        if (targetTool && !Array.isArray(decoded.steps)) {
          return { tool: targetTool.id, state: decoded };
        }
        return decoded;
      }
      const flat = {};
      for (const [k, v] of sp.entries()) {
        if (v === 'true') flat[k] = true;
        else if (v === 'false') flat[k] = false;
        else if (v !== '' && /^-?\d+(\.\d+)?$/.test(v)) flat[k] = Number(v);
        else flat[k] = v;
      }
      if (targetTool) return { tool: targetTool.id, state: flat };
      return flat;
    }

    // Raw JSON or raw Base64URL string
    const decoded = AI.decodeState(s);
    if (!decoded || typeof decoded !== 'object') throw new Error('Expected valid JSON, Base64URL, or Helium ?plan= / ?ai= URL');
    return decoded;
  }

  $('pasteLoadBtn').onclick = () => {
    try {
      const payload = parseSmartInput($('pasteInput').value);
      applyIncomingPlanOrTool(payload, 'Pasted AI Input');
      toast('Loaded AI payload live');
    } catch (err) {
      toast(err.message, true);
    }
  };

  $('loadSampleUrlBtn').onclick = () => {
    const sample = {
      title: 'AI Viral Product Teaser (Live ?plan= Demo)',
      description: 'Generated by an AI agent: 3-step teaser pipeline from raw screen recording to captioned 9:16 launch clip.',
      steps: [
        {
          tool: 'mockup',
          title: 'Wrap Recording in 3D MacBook Mockup',
          note: 'Angled cobalt hero backdrop for clean product framing.',
          state: { device: 'macbook-pro', theme: 'dark', bgStyle: 'cobalt-mesh', tiltX: 5, tiltY: -7, padding: 56, _note: 'AI Demo Step 1: 3D MacBook framing' }
        },
        {
          tool: 'captions',
          title: 'Add High-Contrast Launch Captions',
          note: 'Whisper Base 3-word captions styled with electric cobalt pop.',
          state: { style: 'bold-pop', lang: 'en', model: 'base', wordsPerLine: 3, highlightColor: '#5668ff', animIn: 'pop', _note: 'AI Demo Step 2: Launch captions' }
        },
        {
          tool: 'progress-bar',
          title: 'Burn Fast-Start Retention Bar',
          note: 'Accelerate early bar fill to keep viewers watching to the CTA.',
          state: { style: 'gradient', position: 'bottom', height: 10, color1: '#5668ff', color2: '#38bdf8', ease: 'fast-start', bgMode: 'nobg', _note: 'AI Demo Step 3: Retention bar' }
        }
      ]
    };
    const encoded = AI.encodeState(sample);
    try {
      const nextUrl = `${location.pathname}?plan=${encoded}`;
      history.replaceState(null, '', nextUrl);
    } catch {}
    $('pasteInput').value = `${PROD_ORIGIN}/ai?plan=${encoded}`;
    applyIncomingPlanOrTool(sample, 'Loaded from ?plan=');
    toast('Loaded live ?plan= demo URL');
  };

  // --- Main Tab Switching ---
  function switchTab(tab) {
    activeTab = tab;
    const tabs = $('aiMainTabs');
    tabs.querySelectorAll('input[type="radio"][data-tab]').forEach(inp => {
      const act = inp.dataset.tab === tab;
      inp.checked = act;
      const lbl = tabs.querySelector(`label[for="${inp.id}"]`);
      if (lbl) lbl.setAttribute('aria-selected', act ? 'true' : 'false');
    });
    $('tabWorkflow').hidden = tab !== 'workflow';
    $('tabBuilder').hidden = tab !== 'builder';
    $('tabAgent').hidden = tab !== 'agent';
    syncAsideLaunchers();
  }

  $('aiMainTabs').addEventListener('change', e => {
    const inp = e.target.closest('input[type="radio"][data-tab]');
    if (!inp) return;
    switchTab(inp.dataset.tab);
  });

  // --- Initial Render + AI Co-Edit Bridge Registration ---
  renderBuilderCats();
  selectBuilderTool('captions');
  renderPlan();
  renderAgentTab();

  AI.init('ai-studio', {
    slug: '/ai',
    apply(incoming) {
      applyIncomingPlanOrTool(incoming, 'Loaded from ?plan=');
    },
    capture() {
      if (activeTab === 'builder') {
        const tool = TOOL_BY_ID.get(builderToolId) || TOOLS_CATALOG[0];
        return { tool: tool.id, slug: tool.slug, state: builderStateObj };
      }
      return {
        title: currentPlan.title,
        description: currentPlan.description,
        steps: currentPlan.steps
      };
    },
    describe(incoming) {
      if (incoming && incoming.title) return `Loaded "${incoming.title}" (${Array.isArray(incoming.steps) ? incoming.steps.length : 0} steps)`;
      if (incoming && incoming.pack) return `Loaded ${incoming.pack} creator pack`;
      if (incoming && (incoming.tool || incoming.slug)) return `Loaded editable state for ${incoming.tool || incoming.slug}`;
      return 'Loaded AI co-edit workflow';
    }
  });
})();
