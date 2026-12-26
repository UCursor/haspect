# Third-Party Notices

Helium Tools is licensed under the **MIT License** (see [`LICENSE`](LICENSE), Copyright © 2026 UCursor).

This file covers the **runtime and CDN dependencies actually used or loaded** across the Helium Tools 15-tool creator suite. Dev-only build/test tools (`vite`, `vitest`, `typescript`, `esbuild`, `rollup`) and unused OS-specific optional packages are excluded.

## Runtime & CDN Dependencies

| Component | Version | License | Notes |
|---|---|---|---|
| [`@huggingface/transformers`](https://github.com/huggingface/transformers.js) | `3.7.2` (CDN worker) / `^3.8.1` (`package.json`) | Apache-2.0 | Local in-browser Whisper transcription (`captions.html`) |
| [`onnxruntime-web`](https://github.com/microsoft/onnxruntime) | `1.22.0-dev.20250409-89f8206ba4` | MIT | WebAssembly runtime used by `@huggingface/transformers` |
| [`@ffmpeg/ffmpeg`](https://github.com/ffmpegwasm/ffmpeg.wasm) | `0.12.10` (pinned CDN) | MIT | Browser FFmpeg.wasm wrapper for video/audio tools |
| [`@ffmpeg/core`](https://github.com/ffmpegwasm/ffmpeg.wasm) | `0.12.6` (pinned CDN) | LGPL-2.1 / MIT (FFmpeg core compiled to WASM) | Loaded lazily at runtime from jsDelivr CDN when FFmpeg tools are run; not bundled into the repo |
| [`@paper-design/shaders`](https://shaders.paper.design) | `0.0.84` (pinned CDN) | Apache-2.0 | WebGL2 Heatmap button effect |
| [`lenis`](https://github.com/darkroomengineering/lenis) | `1.1.20` (pinned CDN) | MIT | Smooth momentum scrolling across the suite (`shared/shell.js`) |
| [`gsap`](https://gsap.com) + `ScrollTrigger` | `3.12.7` (pinned CDN) | Standard GSAP "No Charge" License | Hero/scroll animations (`index.html`) |
| [`splitting`](https://splitting.js.org) | `1.1.0` (pinned CDN) | MIT | Character splitting for hero headline reveal (`index.html`) |
| [`typed.js`](https://github.com/mattboldt/typed.js) | `2.1.0` (pinned CDN) | MIT | Cycling tool highlights in hero (`index.html`) |
| [`vanilla-tilt`](https://github.com/micku7zu/vanilla-tilt.js) | `1.8.1` (pinned CDN) | MIT | 3D glare/tilt cards on bento directory (`index.html`) |
| [`canvas-confetti`](https://github.com/catdad/canvas-confetti) | `1.9.3` (pinned CDN) | ISC | Monochrome export completion burst (`shared/shell.js`) |

## Runtime-Fetched Models, Fonts & Icons (Not Bundled)

- **Whisper models (fetched at runtime from Hugging Face):** `onnx-community/whisper-{tiny,base,small,large-v3-turbo}_timestamped` and `Xenova/whisper-{tiny,base}.en`. Refer to each Hugging Face model card for its license terms.
- **Google Fonts & Material Symbols Rounded (`fonts.googleapis.com` CDN):** Typography (`Bricolage Grotesque`, `Space Grotesk`, `Inter`, `Plus Jakarta Sans`, `JetBrains Mono`, plus curated caption & Arabic fonts) and `Material Symbols Rounded` icons (Apache-2.0). Font/icon binaries are not bundled in `heliumtools-pages/`; verify individual SIL OFL-1.1 / Apache-2.0 terms if self-hosting.

## Node-Only Optional Dependency Note

- **`sharp` / `@img/sharp-libvips-*` (`LGPL-3.0-or-later`):** Pulled in transitively as optional Node.js dependencies of `@huggingface/transformers`. **Not** bundled or shipped in the static browser build (`heliumtools-pages/` or `dist/`).

## Project Assets & Vendor Trademarks

- **Project-owned:** `assets/logo.png`, `assets/favicon.png`, `assets/demo.wav`, `heliumtools-pages/demo.wav`, `assets/previews/studio-desktop.png`, and inline UI SVG icons.
- **Third-party brand marks (NOT MIT):** Inline SVGs inside the top-right **Agents** button in `captions.html` represent **Claude** (Anthropic, Inc.), **Cursor** (Anysphere, Inc.), and **ChatGPT** (OpenAI, Inc.) and remain subject to each vendor's trademark/brand guidelines.

---

## Referenced License Texts

### Apache License 2.0
Applies to `@huggingface/transformers`, `@paper-design/shaders`, and Google Material Symbols. Full text: [https://www.apache.org/licenses/LICENSE-2.0](https://www.apache.org/licenses/LICENSE-2.0)

### MIT License
Applies to `onnxruntime-web` (Copyright © Microsoft Corporation) and `@ffmpeg/ffmpeg`.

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
