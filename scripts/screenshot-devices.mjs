import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';

const execFileAsync = promisify(execFile);

const root = path.resolve(process.cwd(), 'heliumtools-pages');
const outDir = path.resolve(process.cwd(), 'assets', 'previews', 'devices');
fs.mkdirSync(outDir, { recursive: true });

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
if (!fs.existsSync(edge)) {
  console.error('Edge not found at:', edge);
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  const full = path.join(root, rel);
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'credentialless'
  });
  fs.createReadStream(full).pipe(res);
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

const shots = [
  { name: 'landing-desktop.png', url: `${baseUrl}/index.html`, w: 1440, h: 900 },
  { name: 'landing-tablet.png', url: `${baseUrl}/index.html`, w: 768, h: 1024 },
  { name: 'timer-desktop.png', url: `${baseUrl}/timer.html`, w: 1440, h: 900 },
  { name: 'speed-desktop.png', url: `${baseUrl}/speed.html`, w: 1440, h: 900 },
  { name: 'collage-desktop.png', url: `${baseUrl}/collage.html`, w: 1440, h: 900 },
  { name: 'captions-desktop.png', url: `${baseUrl}/captions.html`, w: 1440, h: 900 },
  { name: 'convert-desktop.png', url: `${baseUrl}/convert.html`, w: 1440, h: 900 },
  { name: 'silence-desktop.png', url: `${baseUrl}/silence-cut.html`, w: 1440, h: 900 }
];

const sharedProf = path.join(os.tmpdir(), 'ht-edge-suite-prof');
fs.mkdirSync(sharedProf, { recursive: true });

for (const s of shots) {
  const dest = path.join(outDir, s.name);
  try {
    await execFileAsync(edge, [
      '--headless=new', '--disable-gpu', '--no-sandbox',
      '--virtual-time-budget=3500',
      `--user-data-dir=${sharedProf}`,
      `--window-size=${s.w},${s.h}`,
      `--screenshot=${dest}`,
      s.url
    ], { timeout: 35000 });
    const sz = fs.existsSync(dest) ? fs.statSync(dest).size : 0;
    console.log(`SHOT ${s.name.padEnd(22)} ${s.w}x${s.h} -> ${(sz / 1024).toFixed(1)} KB`);
  } catch (err) {
    console.error(`SHOT_ERR ${s.name}:`, err.message);
  }
}

server.close();
