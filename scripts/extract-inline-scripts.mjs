#!/usr/bin/env node
/**
 * extract-inline-scripts.mjs
 *
 * Extracts inline <script> blocks from all *.html files in Helium Tools
 * into ./pages/<route>.js (or .mjs for ES modules), verifies syntax with
 * `node --check`, audits for inline `on*=` HTML event handlers, and tightens
 * `script-src` in `_headers` by removing `'unsafe-inline'` once no inline
 * handlers remain.
 *
 * Usage:
 *   node extract-inline-scripts.mjs                 # auto-detects ./heliumtools-pages or .
 *   node extract-inline-scripts.mjs --dry-run       # preview changes without writing
 *   node extract-inline-scripts.mjs --dir ./public  # explicit site root
 *   node extract-inline-scripts.mjs --force-csp     # strip 'unsafe-inline' even if on*= warnings exist
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const FORCE_CSP = args.includes("--force-csp");
const dirFlagIdx = args.indexOf("--dir");
const CACHE_VER = "20261229d";

function resolveSiteDir() {
  if (dirFlagIdx !== -1 && args[dirFlagIdx + 1]) {
    return path.resolve(args[dirFlagIdx + 1]);
  }
  const sub = path.resolve("heliumtools-pages");
  if (fs.existsSync(sub) && fs.statSync(sub).isDirectory()) {
    return sub;
  }
  return process.cwd();
}

const SITE_DIR = resolveSiteDir();
const PAGES_DIR = path.join(SITE_DIR, "pages");

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const INLINE_HANDLER_RE = /\s(on(?:click|change|input|submit|keydown|keyup|keypress|mousedown|mouseup|mouseover|mouseout|focus|blur|load|error|dragover|drop))\s*=\s*["']/gi;

const NON_JS_TYPES = new Set([
  "application/ld+json",
  "application/json",
  "importmap",
  "speculationrules",
  "text/plain",
  "text/template",
  "x-shader/x-vertex",
  "x-shader/x-fragment"
]);

function getAttr(attrs, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const m = attrs.match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

function findInlineHandlers(html) {
  const stripped = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => m.replace(/[^\n]/g, " "))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (m) => m.replace(/[^\n]/g, " "));
  const hits = [];
  const lines = stripped.split("\n");
  lines.forEach((line, idx) => {
    let m;
    INLINE_HANDLER_RE.lastIndex = 0;
    while ((m = INLINE_HANDLER_RE.exec(line)) !== null) {
      hits.push({ line: idx + 1, attr: m[1].toLowerCase() });
    }
  });
  return hits;
}

function main() {
  const htmlFiles = fs
    .readdirSync(SITE_DIR)
    .filter((f) => f.endsWith(".html"))
    .sort();

  if (htmlFiles.length === 0) {
    console.error(`No .html files found in ${SITE_DIR}. Pass --dir <path> to specify your site root.`);
    process.exit(1);
  }

  console.log(`Site root: ${SITE_DIR}`);
  console.log(`Found ${htmlFiles.length} HTML files${DRY_RUN ? " (DRY RUN)" : ""}.\n`);

  if (!DRY_RUN) {
    fs.mkdirSync(PAGES_DIR, { recursive: true });
  }

  const extractedFiles = [];
  const handlerWarnings = [];
  let modifiedPages = 0;

  for (const file of htmlFiles) {
    const fullPath = path.join(SITE_DIR, file);
    const base = path.basename(file, ".html");
    const original = fs.readFileSync(fullPath, "utf8");

    const handlers = findInlineHandlers(original);
    if (handlers.length > 0) {
      handlerWarnings.push({ file, handlers });
    }

    let scriptIndex = 0;
    const updated = original.replace(SCRIPT_RE, (fullMatch, rawAttrs, body) => {
      if (/\bsrc\s*=/i.test(rawAttrs)) return fullMatch;
      const typeVal = (getAttr(rawAttrs, "type") || "").trim().toLowerCase();
      if (typeVal && NON_JS_TYPES.has(typeVal)) return fullMatch;

      const trimmed = body.trim();
      if (!trimmed) return fullMatch;

      scriptIndex++;
      const isModule = typeVal === "module";
      const ext = isModule ? "mjs" : "js";
      const outName = scriptIndex === 1 ? `${base}.${ext}` : `${base}-${scriptIndex}.${ext}`;
      const outPath = path.join(PAGES_DIR, outName);

      extractedFiles.push({ outPath, outName, sourceHtml: file, isModule, bytes: Buffer.byteLength(trimmed, "utf8") });

      if (!DRY_RUN) {
        fs.writeFileSync(outPath, `${trimmed}\n`, "utf8");
      }

      const relSrc = `./pages/${outName}?v=${CACHE_VER}`;
      return isModule
        ? `<script type="module" src="${relSrc}"></script>`
        : `<script defer src="${relSrc}"></script>`;
    });

    if (updated !== original) {
      modifiedPages++;
      if (!DRY_RUN) {
        fs.writeFileSync(fullPath, updated, "utf8");
      }
      console.log(`  [OK] ${file} -> extracted ${scriptIndex} inline script(s)`);
    }
  }

  console.log(`\nExtracted ${extractedFiles.length} script(s) across ${modifiedPages} page(s).`);

  // Syntax check extracted JS/MJS files
  if (!DRY_RUN && extractedFiles.length > 0) {
    let syntaxErrors = 0;
    for (const item of extractedFiles) {
      try {
        execFileSync(process.execPath, ["--check", item.outPath], { stdio: "pipe" });
      } catch (err) {
        syntaxErrors++;
        console.error(`  [SYNTAX ERROR] ${item.outName}: ${err.stderr?.toString().trim() || err.message}`);
      }
    }
    if (syntaxErrors > 0) {
      console.error(`\nAborting CSP update due to ${syntaxErrors} syntax error(s).`);
      process.exit(1);
    }
    console.log(`Syntax check passed for all ${extractedFiles.length} extracted file(s).`);
  }

  // Report any inline HTML event handlers
  if (handlerWarnings.length > 0) {
    console.log("\nInline HTML event handlers found (convert these to addEventListener before dropping 'unsafe-inline'):");
    for (const w of handlerWarnings) {
      const list = w.handlers.map((h) => `L${h.line}:${h.attr}`).join(", ");
      console.log(`  - ${w.file}: ${list}`);
    }
  } else {
    console.log("\nZero inline HTML on*= event handlers found.");
  }

  // Tighten _headers CSP
  const headersPath = path.join(SITE_DIR, "_headers");
  if (fs.existsSync(headersPath)) {
    if (handlerWarnings.length > 0 && !FORCE_CSP) {
      console.log("\nSkipped removing 'unsafe-inline' from _headers script-src until inline handlers above are converted (or pass --force-csp).");
    } else {
      const headersRaw = fs.readFileSync(headersPath, "utf8");
      const headersNext = headersRaw.replace(
        /(script-src\b[^;\r\n]*)/gi,
        (directive) => directive.replace(/\s*'unsafe-inline'/g, "")
      );
      if (headersNext !== headersRaw) {
        if (!DRY_RUN) {
          fs.writeFileSync(headersPath, headersNext, "utf8");
        }
        console.log("\n[OK] Removed 'unsafe-inline' from script-src in _headers.");
      } else {
        console.log("\n_headers already has no 'unsafe-inline' in script-src.");
      }
    }
  } else {
    console.log("\nNo _headers file found in site root; skipped CSP update.");
  }
}

main();