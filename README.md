<p align="center">
  <img src="assets/logo.png" alt="Helium Tools Logo" width="96" height="96" />
</p>

<h1 align="center">Helium Tools</h1>

<p align="center">
  <strong>A 100% local, open-source creator suite in your browser.</strong><br />
  16 fast video, audio &amp; image tools powered by Whisper, FFmpeg.wasm, Web Audio, and HTML5 Canvas. Zero uploads, zero watermarks, MIT licensed.
</p>

<p align="center">
  <a href="https://helium-tools.pages.dev"><strong>Live Suite → helium-tools.pages.dev</strong></a> ·
  <a href="https://helium-tools.pages.dev/captions.html">Auto Captions</a> ·
  <a href="#all-16-tools">All 16 Tools</a> ·
  <a href="LICENSE">MIT License</a> ·
  <a href="THIRD_PARTY_NOTICES.md">Third-Party Notices</a>
</p>

<p align="center">
  <img src="assets/previews/studio-desktop.png" alt="Helium Tools Creator Suite Preview" width="100%" />
</p>

---

## All 16 Tools

Every tool shares a collapsible **left navigation sidebar (`[`)**, collapsible **right inspector (`]`)**, pure OLED `#000000` design, and runs **100% locally on your device**:

### Captions & Audio
| Tool | Route | What it does |
|---|---|---|
| **Auto Captions** | `/captions.html` | Local Whisper AI transcription (`Tiny`/`Base`/`Small`/`Large v3 Turbo`), Arabic/Darija/RTL + 9 Arabic fonts, 31 styles + custom builder, custom font upload, 14 animations, double-click inline edit, Video / Transparent No-BG Alpha / Chroma export, SRT/VTT import, ASS/SRT/VTT/JSON export |
| **Audio Cleaner** | `/audio-clean.html` | High-pass rumble cut, presence EQ, de-esser, compressor, noise gate, normalizer, presets, live A/B before/after preview |
| **Silence Cutter** | `/silence-cut.html` | Interactive waveform jump-cut editor - tune dB threshold, min silence & padding, preview skips, export cut video/audio |
| **Waveform & Extract** | `/waveform.html` | Extract MP3/WAV from video or generate reactive animated waveform/spectrum videos (Bars, Mirror, Ring, Wave) with Solid or Transparent No-BG Alpha export |

### Video Edit
| Tool | Route | What it does |
|---|---|---|
| **Trim & Merge** | `/trim-merge.html` | Cut & join one or multiple video/audio clips with per-clip In/Out trims and queue reordering (FFmpeg.wasm) |
| **Reframer** | `/reframe.html` | Turn 16:9 into 9:16 Shorts/Reels, 1:1, or 4:5 with a draggable crop box, blurred video or solid OLED background & safe zones |
| **Speed Changer** | `/speed.html` | Slow motion (`0.25×`), timelapses (`8×`), pitch preservation, and visual custom speed-ramp curves |
| **Video Collage** | `/collage.html` | Side-by-side, top/bottom, 3-up reaction & 2×2 split grids with gap/radius controls and per-clip audio mixing |

### Overlays & Motion
| Tool | Route | What it does |
|---|---|---|
| **Progress Bar** | `/progress-bar.html` | Burn retention/progress bars (solid, gradient, glow, segmented, fast-start retention boost) onto video or export as Transparent No-BG Alpha overlays |
| **Countdown & Timer** | `/timer.html` | Countdown, Count-Up & Numeric Counters with draggable multi-element canvas layers (text, live badges, progress bar/ring), custom font upload, Web Audio cues & 6 background modes (No BG transparent alpha PNG/WebM, OLED black, chroma green/blue, solid, gradient, image) |
| **Thumbnail Studio** | `/thumbnail.html` | Grab a video frame or drop an image, add draggable creator headlines/badges/watermarks, upload custom fonts, toggle Transparent No-BG PNG, photo adjustments & YouTube/Shorts safe zones |

### Convert & Export
| Tool | Route | What it does |
|---|---|---|
| **Convert & Shrink** | `/convert.html` | Convert & compress video (MP4/WebM), audio (MP3/WAV/OGG/M4A), and images (WebP/PNG/JPG) with CRF or target MB size |
| **GIF Maker** | `/gif-maker.html` | Pick start/end section, width, FPS & boomerang/reverse for crisp palette-optimized GIFs (FFmpeg.wasm) |
| **Upscaler** | `/upscale.html` | Real Swin2SR AI 2x/4x super-resolution (incl. JPEG Fix) via tiled local WASM worker, instant Lanczos-3 + CAS, 100%/200% zoom split preview & FFmpeg.wasm video upscaling |
| **Frame Grabber** | `/frame-grabber.html` | Step frame-by-frame, save native full-resolution frames (PNG/JPG/WebP + copy), or generate multi-frame contact sheets |
| **Privacy Scrubber** | `/privacy-scrub.html` | Inspect & strip EXIF, GPS, camera, and container metadata from images, videos, and audio locally |

---

## Run Locally & Verify

```bash
# Verify all 17 pages, syntax, links, JSON-LD & shared assets
node scripts/verify-suite.mjs

# Serve the static Cloudflare Pages suite locally
npx serve heliumtools-pages
```

### Deploy to Cloudflare Pages
Connect this repository in **Cloudflare Dashboard → Workers & Pages → Pages** with **Build output directory** set to `heliumtools-pages` (no build command needed).

---

## License

Released under the [MIT License](LICENSE) - © 2026 [UCursor](https://github.com/UCursor). Free for both personal and commercial use. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for runtime CDN attributions.
