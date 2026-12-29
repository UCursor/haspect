<p align="center">
  <img src="assets/logo.png" alt="Helium Tools Logo" width="88" height="88" />
</p>

<h1 align="center">Helium Tools</h1>

<p align="center">
  <strong>24 local video, audio &amp; image tools plus an interactive AI Co-Edit Studio.</strong><br />
  100% browser-based, powered by Whisper AI, FFmpeg.wasm, Local WebAssembly, Web Audio, and HTML5 Canvas. Zero uploads, zero accounts, zero watermarks, MIT licensed.
</p>

<p align="center">
  <a href="https://helium-tools.pages.dev"><strong>Live Suite</strong></a> &nbsp;&middot;&nbsp;
  <a href="https://helium-tools.pages.dev/explore"><strong>Explore Tools</strong></a> &nbsp;&middot;&nbsp;
  <a href="https://helium-tools.pages.dev/ai"><strong>AI Co-Edit Studio</strong></a> &nbsp;&middot;&nbsp;
  <a href="https://helium-tools.pages.dev/captions">Auto Captions</a> &nbsp;&middot;&nbsp;
  <a href="https://helium-tools.pages.dev/llms.txt">llms.txt</a> &nbsp;&middot;&nbsp;
  <a href="LICENSE">MIT License</a>
</p>

<p align="center">
  <img src="assets/previews/home-dark.png" alt="Helium Tools Landing Page (Dark Mode)" width="100%" />
</p>

<p align="center">
  <img src="assets/previews/home-light.png" alt="Helium Tools Landing Page (Light Mode)" width="49%" />
  <img src="assets/previews/explore-dark.png" alt="Helium Tools Explore Gallery" width="49%" />
</p>

---

## Highlights

- **100% Local &amp; Private** — Media never leaves your machine. Transcription, encoding, denoising, upscaling, and rendering run inside browser memory using WebAssembly, Web Audio, and Canvas.
- **Free &amp; Open Source (MIT)** — No sign-up walls, no subscriptions, and no watermarks on exported files.
- **Bidirectional AI Co-Edit Links** — Copy a live editable `?ai=` URL directly into ChatGPT, Claude, or Cursor. Your assistant returns an updated link that reopens cleanly with your new settings applied.
- **Light &amp; Dark Themes** — Unified Helium Cobalt palette with collapsible left navigation (`[`) and right inspector (`]`).

---

## Screenshots

| Explore Gallery (Light Mode) | Timer &amp; Counter Studio | Image Editor |
|---|---|---|
| <img src="assets/previews/explore-light.png" alt="Explore Gallery Light Mode" width="100%" /> | <img src="assets/previews/timer-studio.png" alt="Timer and Counter Studio" width="100%" /> | <img src="assets/previews/image-editor.png" alt="Multi-Layer Image Editor" width="100%" /> |

---

## All 24 Local Tools + AI Co-Edit Studio

### AI Co-Edit
| Tool | Route | What it does |
|---|---|---|
| **AI Co-Edit Studio** | `/ai` | Bidirectional live `?ai=` URLs, multi-step `/ai?plan=` workflow runner, and Agent &amp; Schema Kit for ChatGPT, Claude, and Cursor |

### Audio &amp; Voice
| Tool | Route | What it does |
|---|---|---|
| **Auto Captions** | `/captions` | Local Whisper AI word-synced transcription, Arabic/RTL + 9 Arabic fonts, 39 caption styles, 14 animations, inline editing, SRT/VTT/ASS/JSON &amp; transparent alpha WebM export |
| **Audio Cleaner** | `/audio-clean` | High-pass rumble cut, presence EQ, de-esser, compressor, noise gate, `-14 LUFS` loudness normalizer, presets, and live A/B comparison |
| **Silence Cutter** | `/silence-cut` | Auto jump-cut dead air with interactive waveform, dB threshold, padding, and MP4/EDL/SRT export |
| **Waveform &amp; Extract** | `/waveform` | Extract WAV/MP3/M4A audio from video or render reactive animated waveform visualizers |
| **Voice FX Studio** | `/voice-fx` | Local pitch, radio, robot, telephone, and reverb DSP chain with live mic preview |
| **Audio Mixer** | `/audio-mixer` | Multi-track audio mixer with level controls, auto-ducking under speech, and offline stereo WAV export |

### Video Editing
| Tool | Route | What it does |
|---|---|---|
| **Trim &amp; Merge** | `/trim-merge` | Cut and join video/audio clips with per-clip In/Out trims and queue reordering (FFmpeg.wasm) |
| **Reframer** | `/reframe` | Convert 16:9 to 9:16 Shorts/Reels, 1:1, or 4:5 with draggable crop box, blurred/solid fill, and safe-zone guides |
| **Speed Changer** | `/speed` | Slow-motion (`0.25x`), timelapse (`8x`), reverse playback, pitch preservation, and visual speed-ramp curves |
| **Video Collage** | `/collage` | Side-by-side, stacked 9:16, 3-up reaction, and 2x2 split-screen grids with per-clip audio mixing |
| **Color Grader &amp; LUTs** | `/color-grade` | Exposure, contrast, curves, 16 Cinema LUTs (`.cube`), histogram, and split before/after compare |
| **BG &amp; Chroma Remover** | `/bg-remove` | Local chroma key and spill suppression with transparent alpha WebM/PNG export |

### Design &amp; Motion
| Tool | Route | What it does |
|---|---|---|
| **Image Editor** | `/image-editor` | Multi-layer images, text, badges, stickers, custom fonts, video frame backdrops, and transparent No-BG PNG export |
| **Timers &amp; Counters** | `/timer` | Countdowns, count-ups, and numeric counters with draggable layers, Web Audio cues, and transparent alpha WebM export |
| **Progress Bar** | `/progress-bar` | Animated retention bars (solid, gradient, glow, segmented, fast-start) burned into video or exported as alpha overlays |
| **Lower Thirds** | `/lower-thirds` | 12 animated broadcast title plates with customizable text, colors, timing, and alpha WebM export |
| **Mockup Studio** | `/mockup` | Wrap screenshots and recordings inside MacBook, iPhone, and browser frames with soft shadows and tilt |
| **Code &amp; Quote Card** | `/social-card` | Turn code snippets or quotes into crisp shareable social graphics with syntax themes and PNG export |
| **Pixel &amp; Dither** | `/pixel-dither` | 4x4/8x8 Bayer ordered dithering, Floyd-Steinberg, halftone dots, custom palettes, and ASCII art export |

### Export &amp; Utility
| Tool | Route | What it does |
|---|---|---|
| **AI Upscaler** | `/upscale` | Local Swin2SR AI 2x/4x super-resolution plus instant Local WebAssembly Lanczos-3 + CAS sharpening and FFmpeg.wasm video upscaling |
| **Convert &amp; Shrink** | `/convert` | Transcode MP4/WebM, MP3/WAV/OGG/M4A, and WebP/PNG/JPG by CRF or exact target MB size |
| **GIF Maker** | `/gif-maker` | Range-selected palette-optimized forward, reverse, or boomerang GIFs (FFmpeg.wasm) |
| **Frame Grabber** | `/frame-grabber` | Frame-by-frame stepping, full-resolution PNG/JPG/WebP stills, and burst contact sheets |
| **QR Studio** | `/qr-barcode` | ISO/IEC 18004 styled QR codes with custom colors, quiet zone, and crisp SVG/PNG export |

---

## Run Locally &amp; Verify

```bash
# Verify all 27 pages, inline scripts, relative links, JSON-LD & shared assets
node scripts/verify-suite.mjs

# Serve the static Cloudflare Pages suite locally
npx serve heliumtools-pages
```

### Deploy to Cloudflare Pages
Connect this repository in **Cloudflare Dashboard → Workers &amp; Pages → Pages** with **Build output directory** set to `heliumtools-pages` (no build command needed). Clean pretty URLs, `/image-editor → /thumbnail`, `/ai → /ai-studio`, `sitemap.xml`, `robots.txt`, and `llms.txt` are configured via `heliumtools-pages/_redirects` and `heliumtools-pages/_headers`.

---

## AI Co-Edit Workflow (`?ai=` Links)

Every studio tool can export and load live editable state via URL parameters:

```text
https://helium-tools.pages.dev/timer?ai=<base64url-json>
https://helium-tools.pages.dev/image-editor?ai=<base64url-json>
https://helium-tools.pages.dev/ai?plan=<base64url-json>
```

Full machine-readable tool schemas and prompt recipes are served at [`/llms.txt`](https://helium-tools.pages.dev/llms.txt) and [`/.well-known/ard.json`](https://helium-tools.pages.dev/.well-known/ard.json).

---

## Tech Stack
- **Transcription**: Local Whisper AI (`@huggingface/transformers`)
- **Video / Audio Encoding**: `FFmpeg.wasm` + `Web Audio API`
- **DSP &amp; Image Kernels**: Local WebAssembly (`shared/helium_dsp.wasm`)
- **Graphics &amp; Overlays**: HTML5 Canvas 2D, SVG, WebGL
- **UI**: Zero-dependency static HTML/CSS/JS with Light &amp; Dark theme tokens

## Credits &amp; Licensing

Helium Tools is released under the [MIT License](LICENSE) &copy; 2026 [UCursor](https://github.com/UCursor). Free for both personal and commercial use.

All third-party notices, copyright headers, and full permissive license texts are shipped directly in the repository (and served in the static bundle at [`/THIRD_PARTY_NOTICES.txt`](https://helium-tools.pages.dev/THIRD_PARTY_NOTICES.txt)):

| Category | License | Where it lives |
|---|---|---|
| **Helium Tools source** | MIT | [`LICENSE`](LICENSE) / [`LICENSES/MIT.txt`](LICENSES/MIT.txt) |
| **Runtime &amp; CDN libs** (`onnxruntime-web`, `@ffmpeg/ffmpeg`, `lenis`, `splitting`, `typed.js`, `vanilla-tilt`, `canvas-confetti`) | MIT / ISC | [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md#runtime--cdn-dependencies) |
| **Apache-2.0 libs &amp; icons** (`@huggingface/transformers`, `@paper-design/shaders`, Material Symbols) | Apache-2.0 | [`LICENSES/APACHE-2.0.txt`](LICENSES/APACHE-2.0.txt) |
| **Adapted UI snippets** (Magic UI, Aceternity UI, SmoothUI, 16 Uiverse.io authors) | MIT / Terms | Inline headers in [`shared/studio.css`](heliumtools-pages/shared/studio.css) &amp; [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md#adapted-ui-components--design-patterns) |
| **Fonts &amp; Whisper models** (fetched at runtime, not bundled) | SIL OFL-1.1 / Model cards | [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md#runtime-fetched-models-fonts--icons-not-bundled) |
| **Vendor brand marks** (ChatGPT, Claude, Cursor) | Vendor guidelines (**not** MIT) | [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md#project-assets--vendor-trademarks) |

A subtle **Notices** link is also included in the sidebar footer of every page in the live suite.
