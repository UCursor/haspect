# Third-Party Notices

Helium Tools is licensed under the **MIT License** (see [`LICENSE`](LICENSE), Copyright &copy; 2026 UCursor).

This file documents the runtime/CDN dependencies, adapted open-source UI components, fetched models/fonts, and third-party brand marks used across the **24-tool Helium Tools suite + AI Co-Edit Studio**. Dev-only build/test tools (`vite`, `vitest`, `typescript`, `esbuild`, `rollup`) are excluded from the browser runtime.

> Note: This file is provided for transparency and open-source compliance. It is not formal legal advice.

---

## Runtime & CDN Dependencies

| Component | Version | License | Notes |
|---|---|---|---|
| [`@huggingface/transformers`](https://github.com/huggingface/transformers.js) | `3.7.2` (CDN worker) / `^3.8.1` (`package.json`) | Apache-2.0 | Local in-browser Whisper transcription (`captions.html`) |
| [`onnxruntime-web`](https://github.com/microsoft/onnxruntime) | `1.22.0-dev.20250409-89f8206ba4` | MIT | WebAssembly runtime used by `@huggingface/transformers` |
| [`@ffmpeg/ffmpeg`](https://github.com/ffmpegwasm/ffmpeg.wasm) | `0.12.10` (pinned CDN) | MIT | Browser FFmpeg.wasm wrapper for video/audio tools |
| [`@ffmpeg/core`](https://github.com/ffmpegwasm/ffmpeg.wasm) | `0.12.6` (pinned CDN) | LGPL-2.1 / MIT | FFmpeg core compiled to WASM; loaded lazily from jsDelivr CDN |
| [`@paper-design/shaders`](https://shaders.paper.design) | `0.0.84` (pinned CDN) | Apache-2.0 | WebGL2 Heatmap button effect |
| [`lenis`](https://github.com/darkroomengineering/lenis) | `1.1.20` (pinned CDN) | MIT | Smooth momentum scrolling (`shared/shell.js`) |
| [`gsap`](https://gsap.com) + `ScrollTrigger` | `3.12.7` (pinned CDN) | Standard GSAP "No Charge" License | Scroll/motion helpers |
| [`splitting`](https://splitting.js.org) | `1.1.0` (pinned CDN) | MIT | Text splitting helper |
| [`typed.js`](https://github.com/mattboldt/typed.js) | `2.1.0` (pinned CDN) | MIT | Typing animation helper |
| [`vanilla-tilt`](https://github.com/micku7zu/vanilla-tilt.js) | `1.8.1` (pinned CDN) | MIT | Card tilt helper |
| [`canvas-confetti`](https://github.com/catdad/canvas-confetti) | `1.9.3` (pinned CDN) | ISC | Export completion burst (`shared/shell.js`) |

---

## Adapted UI Components & Design Patterns

All adapted snippets are rewritten in zero-dependency vanilla HTML/CSS/JS inside `heliumtools-pages/shared/studio.css`, `heliumtools-pages/shared/shell.js`, and `heliumtools-pages/index.html`, with colors synced to Helium Tools' Light and Dark theme tokens.

### Magic UI, Aceternity UI & SmoothUI

| Library | Adapted Elements | License | Source |
|---|---|---|---|
| **Magic UI** | `Animated Shiny Text`, `Border Beam`, `Marquee`, `Animated Beam`, `Number Ticker` | MIT | [magicui.design](https://magicui.design) |
| **Aceternity UI** | `Card Spotlight`, `Animated Tabs`, `Wobble Card`, `Bento Grid` | MIT / Aceternity Terms | [ui.aceternity.com](https://ui.aceternity.com) |
| **SmoothUI** | Floating capability chips & tactile pill motion | MIT | [smoothui.dev](https://smoothui.dev) |

### Uiverse.io Components (MIT License)

| Element | Author | Source | Adapted Class |
|---|---|---|---|
| Glass Checkbox | Shammy2002 | [evil-shrimp-6](https://uiverse.io/Shammy2002/evil-shrimp-6) | `.uiv-glass-check` |
| Toggle Switch | WhiteNervosa | [ancient-bullfrog-71](https://uiverse.io/WhiteNervosa/ancient-bullfrog-71) | `.uiv-switch` |
| Pixel Checkbox | dexter-st | [rotten-jellyfish-30](https://uiverse.io/dexter-st/rotten-jellyfish-30) | `.uiv-px-check` |
| 3D Folder Card | Cobp (Fabio Cobb) | [mighty-pig-13](https://uiverse.io/Cobp/mighty-pig-13) | `.uiv-folder-card` |
| Animated Underline Input | WhiteNervosa | [bad-mole-33](https://uiverse.io/WhiteNervosa/bad-mole-33) | `.uiv-underline` |
| Cloud Upload Icon Tile | Yaya Mohamed (`Yaya12085`) | [yellow-goat-62](https://uiverse.io/Yaya12085/yellow-goat-62) | `.uiv-upload-ico` |
| Filled Volume Slider | Galahad (`Galahhad`) | [happy-dodo-17](https://uiverse.io/Galahhad/happy-dodo-17) | `.uiv-vol` |
| Three-Body Loader | Gabriel (`dovatgabriel`) | [tidy-walrus-92](https://uiverse.io/dovatgabriel/tidy-walrus-92) | `.uiv-three-body` |
| Expanding Fill CTA | Harsh Gupta (`gharsh11032000`) | [foolish-sloth-90](https://uiverse.io/gharsh11032000/foolish-sloth-90) | `.uiv-fill-btn` |
| Back to Top Button | Vinod Jangid (`vinodjangid07`) | [afraid-falcon-17](https://uiverse.io/vinodjangid07/afraid-falcon-17) | `.uiv-backtop` |
| Gradient Pop Tooltip | mrhyddenn | [brown-penguin-10](https://uiverse.io/mrhyddenn/brown-penguin-10) | `.uiv-tip` |
| Accessible Radio Tabs | Zain Muhammad (`Zain-Muhammad`) | [friendly-bat-41](https://uiverse.io/Zain-Muhammad/friendly-bat-41) | `.uiv-radio-tabs` |
| 3D Tilt Radio Pane | A random coding guy (`Saiyed-Tanvir`) | [stale-parrot-18](https://uiverse.io/Saiyed-Tanvir/stale-parrot-18) | `.uiv-pane` |
| Five-Bar Equalizer | satyam (`satyamchaudharydev`) | [ugly-bulldog-75](https://uiverse.io/satyamchaudharydev/ugly-bulldog-75) | `.uiv-eq` |
| Stroke Checkbox | Andrew Manzyk (`andrew-manzyk`) | [ancient-turtle-91](https://uiverse.io/andrew-manzyk/ancient-turtle-91) | `.uiv-stroke-check` |
| Notebook Checkbox [Rustic] | AatreyuShau (Rusty) | [little-dingo-13](https://uiverse.io/AatreyuShau/little-dingo-13) | `.uiv-nb-check` |

Each component also retains its inline attribution header comment in `heliumtools-pages/shared/studio.css`.

---

## Runtime-Fetched Models, Fonts & Icons (Not Bundled)

- **Whisper models (fetched at runtime from Hugging Face):** `onnx-community/whisper-{tiny,base,small,large-v3-turbo}_timestamped` and `Xenova/whisper-{tiny,base}.en`. Refer to each model card for license terms.
- **Google Fonts &amp; Material Symbols Rounded (`fonts.googleapis.com` CDN):** Typography (`Bricolage Grotesque`, `Space Grotesk`, `Inter`, `Plus Jakarta Sans`, `JetBrains Mono`, plus curated caption and Arabic fonts) and `Material Symbols Rounded` icons (Apache-2.0). Font and icon binaries are not bundled inside `heliumtools-pages/`; review individual SIL OFL-1.1 / Apache-2.0 terms if self-hosting.

## Node-Only Optional Dependency Note

- **`sharp` / `@img/sharp-libvips-*` (`LGPL-3.0-or-later`):** Pulled in transitively as optional Node.js dependencies of `@huggingface/transformers`. **Not** bundled or shipped in the static browser build (`heliumtools-pages/`).

## Project Assets &amp; Vendor Trademarks

- **Project-owned:** `assets/logo.png`, `assets/favicon.png`, `assets/demo.wav`, `heliumtools-pages/demo.wav`, `assets/previews/*.png`, and custom inline SVG tool thumbnails in `explore.html`.
- **Third-party brand marks (NOT MIT):** Icons in `heliumtools-pages/shared/ai/` represent **ChatGPT** (OpenAI, Inc.), **Claude** (Anthropic, Inc.), and **Cursor** (Anysphere, Inc.), and remain subject to each vendor's trademark and brand guidelines.

---

## Referenced License Texts

### Apache License 2.0
Applies to `@huggingface/transformers`, `@paper-design/shaders`, and Google Material Symbols. Full text: [https://www.apache.org/licenses/LICENSE-2.0](https://www.apache.org/licenses/LICENSE-2.0). Significant modifications to adapted files are documented inline in source headers.

### MIT License
Applies to Helium Tools itself, `onnxruntime-web` (Copyright &copy; Microsoft Corporation), `@ffmpeg/ffmpeg`, and the attributed Uiverse.io / Magic UI components listed above.

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
