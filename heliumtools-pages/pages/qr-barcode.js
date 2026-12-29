(() => {
  'use strict';

  const { mountShell, toast, saveBlob, makeFilename } = window.HeliumShell;
  mountShell({
    activeId: 'qr-barcode',
    title: 'QR Studio',
    subtitle: 'Styled QR codes with SVG & PNG export'
  });

  // =========================================================================
  // Genuine Zero-Dependency ISO/IEC 18004 QR Code Encoder (Versions 1-10)
  // Byte mode (UTF-8), Reed-Solomon GF(256), ECC L/M/Q/H, 8-mask penalty opt.
  // =========================================================================
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsCompute(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  }

  const ALIGN_POS = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50]
  };

  // [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
  const EC_TABLE = {
    1:  { L: [7,  1, 19, 0, 0],  M: [10, 1, 16, 0, 0],  Q: [13, 1, 13, 0, 0],  H: [17, 1, 9,  0, 0] },
    2:  { L: [10, 1, 34, 0, 0],  M: [16, 1, 28, 0, 0],  Q: [22, 1, 22, 0, 0],  H: [28, 1, 16, 0, 0] },
    3:  { L: [15, 1, 55, 0, 0],  M: [26, 1, 44, 0, 0],  Q: [18, 2, 17, 0, 0],  H: [22, 2, 13, 0, 0] },
    4:  { L: [20, 1, 80, 0, 0],  M: [18, 2, 32, 0, 0],  Q: [26, 2, 24, 0, 0],  H: [16, 4, 9,  0, 0] },
    5:  { L: [26, 1, 108, 0, 0], M: [24, 2, 43, 0, 0],  Q: [18, 2, 15, 2, 16], H: [22, 2, 11, 2, 12] },
    6:  { L: [18, 2, 68, 0, 0],  M: [16, 4, 27, 0, 0],  Q: [24, 4, 19, 0, 0],  H: [28, 4, 15, 0, 0] },
    7:  { L: [20, 2, 78, 0, 0],  M: [18, 4, 31, 0, 0],  Q: [18, 2, 14, 4, 15], H: [26, 4, 13, 1, 14] },
    8:  { L: [24, 2, 97, 0, 0],  M: [22, 2, 38, 2, 39], Q: [22, 4, 18, 2, 19], H: [26, 4, 14, 2, 15] },
    9:  { L: [30, 2, 116, 0, 0], M: [22, 3, 36, 2, 37], Q: [20, 4, 16, 4, 17], H: [24, 4, 12, 4, 13] },
    10: { L: [18, 2, 68, 2, 69], M: [26, 4, 43, 1, 44], Q: [24, 6, 19, 2, 20], H: [28, 6, 15, 2, 16] }
  };

  const ECC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };
  const ECC_RECOVERY = { L: '7% recovery', M: '15% recovery', Q: '25% recovery', H: '30% recovery' };

  function bchFormat(data5) {
    let d = data5 << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((d >> i) & 1) d ^= poly << (i - 10);
    }
    return ((data5 << 10) | d) ^ 0x5412;
  }

  function bchVersion(ver) {
    let d = ver << 12;
    const poly = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((d >> i) & 1) d ^= poly << (i - 12);
    }
    return (ver << 12) | d;
  }

  function maskBit(maskId, r, c) {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function calcPenalty(mat, size) {
    let score = 0;
    // N1: runs of 5+ same-color modules
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (mat[r][c] === mat[r][c - 1]) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (mat[r][c] === mat[r - 1][c]) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    // N2: 2x2 blocks of same color
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = mat[r][c];
        if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
          score += 3;
        }
      }
    }
    // N3: finder-like 1:1:3:1:1 patterns with 4 light modules on either side
    const checkSeq = arr => {
      let pts = 0;
      for (let i = 0; i <= arr.length - 11; i++) {
        const p1 = arr[i]===1 && arr[i+1]===0 && arr[i+2]===1 && arr[i+3]===1 && arr[i+4]===1 && arr[i+5]===0 && arr[i+6]===1 && arr[i+7]===0 && arr[i+8]===0 && arr[i+9]===0 && arr[i+10]===0;
        const p2 = arr[i]===0 && arr[i+1]===0 && arr[i+2]===0 && arr[i+3]===0 && arr[i+4]===1 && arr[i+5]===0 && arr[i+6]===1 && arr[i+7]===1 && arr[i+8]===1 && arr[i+9]===0 && arr[i+10]===1;
        if (p1 || p2) pts += 40;
      }
      return pts;
    };
    for (let r = 0; r < size; r++) score += checkSeq(mat[r]);
    const col = new Uint8Array(size);
    for (let c = 0; c < size; c++) {
      for (let r = 0; r < size; r++) col[r] = mat[r][c];
      score += checkSeq(col);
    }
    // N4: dark module ratio balance
    let dark = 0;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += mat[r][c];
    const pct = (dark * 100) / (size * size);
    const k = Math.min(Math.abs(Math.floor(pct / 5) * 5 - 50), Math.abs(Math.ceil(pct / 5) * 5 - 50));
    score += (k / 5) * 10;
    return score;
  }

  function encodeQR(text, eccLevel) {
    const utf8 = new TextEncoder().encode(text || ' ');
    const ecc = EC_TABLE[1][eccLevel] ? eccLevel : 'M';

    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const [, g1b, g1d, g2b, g2d] = EC_TABLE[v][ecc];
      const capBytes = g1b * g1d + g2b * g2d;
      const ccBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + ccBits + utf8.length * 8;
      if (neededBits <= capBytes * 8) { version = v; break; }
    }
    if (!version) {
      throw new Error(`Payload too long (${utf8.length} bytes) for QR Version 1-10 at ECC ${ecc}. Try lowering ECC to L or shortening the text.`);
    }

    const [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = EC_TABLE[version][ecc];
    const totalData = g1Blocks * g1Data + g2Blocks * g2Data;
    const ccBits = version <= 9 ? 8 : 16;

    // Bit buffer
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(utf8.length, ccBits);
    for (let i = 0; i < utf8.length; i++) pushBits(utf8[i], 8);
    // Terminator (up to 4 zero bits)
    const term = Math.min(4, totalData * 8 - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    // Byte align
    while (bits.length % 8 !== 0) bits.push(0);
    // Pad codewords 0xEC, 0x11
    const dataCw = new Uint8Array(totalData);
    for (let i = 0; i < bits.length / 8; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      dataCw[i] = b;
    }
    let pi = bits.length / 8;
    let padToggle = true;
    while (pi < totalData) {
      dataCw[pi++] = padToggle ? 0xec : 0x11;
      padToggle = !padToggle;
    }

    // Split into blocks & compute Reed-Solomon ECC
    const blocksData = [];
    const blocksEc = [];
    let offset = 0;
    for (let i = 0; i < g1Blocks; i++) {
      const slice = dataCw.slice(offset, offset + g1Data);
      blocksData.push(slice);
      blocksEc.push(rsCompute(slice, ecPerBlock));
      offset += g1Data;
    }
    for (let i = 0; i < g2Blocks; i++) {
      const slice = dataCw.slice(offset, offset + g2Data);
      blocksData.push(slice);
      blocksEc.push(rsCompute(slice, ecPerBlock));
      offset += g2Data;
    }

    // Interleave data codewords, then EC codewords
    const streamBits = [];
    const pushByte = byte => { for (let i = 7; i >= 0; i--) streamBits.push((byte >> i) & 1); };
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < blocksData.length; b++) {
        if (i < blocksData[b].length) pushByte(blocksData[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < blocksEc.length; b++) pushByte(blocksEc[b][i]);
    }
    // Remainder bits (V2-V6 = 7)
    const remBits = (version >= 2 && version <= 6) ? 7 : 0;
    for (let i = 0; i < remBits; i++) streamBits.push(0);

    // Build base matrix with function patterns
    const size = 17 + 4 * version;
    const base = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, v) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        base[r][c] = v ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    const placeFinder = (tr, tc) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = tr + dr;
          const c = tc + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          let val = 0;
          if (inOuter) {
            const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            val = (onBorder || inCenter) ? 1 : 0;
          }
          setFunc(r, c, val);
        }
      }
    };

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Alignment patterns
    const ap = ALIGN_POS[version];
    for (const r of ap) {
      for (const c of ap) {
        if ((r < 9 && c < 9) || (r < 9 && c > size - 9) || (r > size - 9 && c < 9)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const onEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2;
            const isCenter = dr === 0 && dc === 0;
            setFunc(r + dr, c + dc, (onEdge || isCenter) ? 1 : 0);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0 ? 1 : 0;
      setFunc(6, i, dark);
      setFunc(i, 6, dark);
    }

    // Dark module
    setFunc(4 * version + 9, 8, 1);

    // Reserve format info cells
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        setFunc(8, i, 0);
        setFunc(i, 8, 0);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      setFunc(size - 1 - i, 8, 0);
    }
    setFunc(4 * version + 9, 8, 1);

    // Version info for V7-V10
    if (version >= 7) {
      const vBits = bchVersion(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const a = Math.floor(i / 3);
        const b = (i % 3) + size - 11;
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Zig-zag data placement
    let bi = 0;
    let upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!isFunc[r][c]) {
            base[r][c] = bi < streamBits.length ? streamBits[bi++] : 0;
          }
        }
      }
      upward = !upward;
    }

    // Evaluate all 8 masks and pick the lowest penalty
    let bestMask = 0;
    let bestScore = Infinity;
    let bestMatrix = null;

    const writeFormat = (mat, mId) => {
      const fmt = bchFormat((ECC_FORMAT_BITS[ecc] << 3) | mId);
      // Copy 1: around top-left finder (bit 0 LSB at (0,8) to bit 14 MSB at (8,0))
      const tlBits = [
        [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[7,8],[8,8],
        [8,7],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0]
      ];
      for (let i = 0; i < 15; i++) {
        const [r1, c1] = tlBits[i];
        mat[r1][c1] = (fmt >> i) & 1;
      }
      // Copy 2: top-right row 8 (bit 0..7) & bottom-left col 8 (bit 8..14)
      for (let i = 0; i < 8; i++) {
        mat[8][size - 1 - i] = (fmt >> i) & 1;
      }
      for (let i = 8; i < 15; i++) {
        mat[size - 15 + i][8] = (fmt >> i) & 1;
      }
      mat[4 * version + 9][8] = 1;
    };

    for (let m = 0; m < 8; m++) {
      const cand = base.map((row, r) => row.map((val, c) =>
        isFunc[r][c] ? val : (val ^ (maskBit(m, r, c) ? 1 : 0))
      ));
      writeFormat(cand, m);
      const s = calcPenalty(cand, size);
      if (s < bestScore) {
        bestScore = s;
        bestMask = m;
        bestMatrix = cand;
      }
    }

    return { matrix: bestMatrix, size, version, ecc, mask: bestMask, byteLength: utf8.length };
  }

  // =========================================================================
  // UI State, Content Builders, Styling & SVG/PNG Export
  // =========================================================================
  const DEFAULTS = {
    mode: 'url',
    url: 'https://helium-tools.pages.dev',
    wifiSsid: 'HeliumStudio',
    wifiPass: 'create-local-2026',
    wifiEnc: 'WPA',
    wifiHidden: false,
    text: 'Helium Tools: 100% local creator suite.',
    emailTo: 'hello@example.com',
    emailSubject: 'Quick question',
    emailBody: '',
    vcardName: 'Alex Rivera',
    vcardOrg: 'Helium Studio',
    vcardTitle: 'Creative Director',
    vcardPhone: '+1-555-0148',
    vcardEmail: 'alex@heliumstudio.dev',
    vcardUrl: 'https://helium-tools.pages.dev',
    moduleStyle: 'squircle',
    eyeStyle: 'rounded',
    useGradient: true,
    fgColor: '#4050d0',
    fgColor2: '#151c63',
    gradAngle: 135,
    bgColor: '#ffffff',
    transparent: false,
    ecc: 'M',
    quietZone: 4,
    logoEnabled: false,
    logoMode: 'helium',
    logoScale: 20,
    frameStyle: 'none',
    frameText: 'SCAN ME',
    showGuide: false
  };

  const state = Object.assign({}, DEFAULTS);
  let customLogoDataUrl = '';
  let heliumLogoDataUrl = '';
  let currentQr = null;
  let lastSvgString = '';

  const MODE_LABELS = {
    url: 'Website URL',
    wifi: 'Wi-Fi Login',
    text: 'Plain Text',
    email: 'Email Link',
    vcard: 'vCard Contact'
  };

  const $ = id => document.getElementById(id);
  const el = {
    preview: $('qrPreview'),
    verBadge: $('qrVerBadge'),
    eccBadge: $('qrEccBadge'),
    scanBadge: $('qrScanBadge'),
    contrastBadge: $('qrContrastBadge'),
    payloadPreview: $('qrPayloadPreview'),
    byteBadge: $('qrByteBadge'),
    modeLabel: $('qrModeLabel'),
    url: $('qrUrl'),
    wifiSsid: $('qrWifiSsid'),
    wifiEnc: $('qrWifiEnc'),
    wifiPass: $('qrWifiPass'),
    wifiHidden: $('qrWifiHidden'),
    text: $('qrText'),
    emailTo: $('qrEmailTo'),
    emailSubject: $('qrEmailSubject'),
    emailBody: $('qrEmailBody'),
    vcardName: $('qrVcardName'),
    vcardOrg: $('qrVcardOrg'),
    vcardTitle: $('qrVcardTitle'),
    vcardPhone: $('qrVcardPhone'),
    vcardEmail: $('qrVcardEmail'),
    vcardUrl: $('qrVcardUrl'),
    useGrad: $('qrUseGrad'),
    fg1: $('qrFg1'),
    fg2: $('qrFg2'),
    fg1Hex: $('qrFg1Hex'),
    fg2Hex: $('qrFg2Hex'),
    fg2Wrap: $('qrFg2Wrap'),
    gradAngleWrap: $('qrGradAngleWrap'),
    gradAngle: $('qrGradAngle'),
    angleVal: $('qrAngleVal'),
    transparent: $('qrTransparent'),
    bgWrap: $('qrBgWrap'),
    bgColor: $('qrBgColor'),
    bgHex: $('qrBgHex'),
    logoEnabled: $('qrLogoEnabled'),
    logoOpts: $('qrLogoOpts'),
    logoHeliumBtn: $('qrLogoHeliumBtn'),
    logoUploadBtn: $('qrLogoUploadBtn'),
    logoInput: $('qrLogoInput'),
    logoScale: $('qrLogoScale'),
    logoScaleVal: $('qrLogoScaleVal'),
    frameTextWrap: $('qrFrameTextWrap'),
    frameText: $('qrFrameText'),
    eccPct: $('qrEccPct'),
    quiet: $('qrQuiet'),
    quietVal: $('qrQuietVal'),
    guide: $('qrGuide')
  };

  // Preload Helium logo as data URI so SVG exports are 100% self-contained
  function preloadHeliumLogo() {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 256, 256);
        heliumLogoDataUrl = c.toDataURL('image/png');
        if (state.logoEnabled && state.logoMode === 'helium') render();
      } catch {}
    };
    img.src = './shared/logo.png';
  }

  function escapeXml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function wifiEsc(s) {
    return String(s || '').replace(/([\\;,:"])/g, '\\$1');
  }

  function buildPayload() {
    if (state.mode === 'wifi') {
      const enc = state.wifiEnc || 'WPA';
      const ssid = wifiEsc(state.wifiSsid);
      const pass = enc === 'nopass' ? '' : wifiEsc(state.wifiPass);
      const h = state.wifiHidden ? 'true' : 'false';
      return `WIFI:T:${enc};S:${ssid};P:${pass};H:${h};;`;
    }
    if (state.mode === 'text') return state.text || ' ';
    if (state.mode === 'email') {
      const to = encodeURIComponent((state.emailTo || '').trim()).replace(/%40/g, '@');
      const qs = [];
      if (state.emailSubject) qs.push('subject=' + encodeURIComponent(state.emailSubject));
      if (state.emailBody) qs.push('body=' + encodeURIComponent(state.emailBody));
      return `mailto:${to}${qs.length ? '?' + qs.join('&') : ''}`;
    }
    if (state.mode === 'vcard') {
      const fn = (state.vcardName || '').trim();
      const parts = fn.split(/\s+/);
      const first = parts[0] || '';
      const last = parts.slice(1).join(' ');
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${last};${first};;;`,
        `FN:${fn}`,
        state.vcardOrg ? `ORG:${state.vcardOrg}` : '',
        state.vcardTitle ? `TITLE:${state.vcardTitle}` : '',
        state.vcardPhone ? `TEL:${state.vcardPhone}` : '',
        state.vcardEmail ? `EMAIL:${state.vcardEmail}` : '',
        state.vcardUrl ? `URL:${state.vcardUrl}` : '',
        'END:VCARD'
      ].filter(Boolean).join('\n');
    }
    return (state.url || '').trim() || 'https://helium-tools.pages.dev';
  }

  function hexLuminance(hex) {
    const clean = String(hex || '#000000').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map(x => x + x).join('') : clean.padEnd(6, '0');
    const r = parseInt(full.slice(0, 2), 16) / 255;
    const g = parseInt(full.slice(2, 4), 16) / 255;
    const b = parseInt(full.slice(4, 6), 16) / 255;
    const lin = c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function contrastRatio(h1, h2) {
    const l1 = hexLuminance(h1);
    const l2 = hexLuminance(h2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function isFinderZone(r, c, size) {
    return (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
  }

  function buildQrSvg(qr, includeGuide) {
    const { matrix, size } = qr;
    const q = Math.max(1, Math.min(8, state.quietZone | 0));
    const mod = 10; // vector coordinate units per module
    const qrPx = size * mod;
    const padPx = q * mod;
    const innerSize = qrPx + padPx * 2;

    const frame = state.frameStyle || 'none';
    const label = (state.frameText || 'SCAN ME').trim().toUpperCase();
    const topBand = frame === 'top' ? 68 : 0;
    const bottomBand = frame === 'bottom' ? 76 : (frame === 'pill' ? 64 : 0);
    const totalW = innerSize;
    const totalH = innerSize + topBand + bottomBand;
    const qrOffY = topBand + padPx;

    const fillRef = state.useGradient ? 'url(#qrFgGrad)' : state.fgColor;
    const bgHex = state.bgColor;
    const angle = (state.gradAngle || 135) * Math.PI / 180;
    const x1 = (50 - Math.cos(angle) * 50).toFixed(1) + '%';
    const y1 = (50 - Math.sin(angle) * 50).toFixed(1) + '%';
    const x2 = (50 + Math.cos(angle) * 50).toFixed(1) + '%';
    const y2 = (50 + Math.sin(angle) * 50).toFixed(1) + '%';

    // Logo cutout bounds in module coordinates
    const hasLogo = state.logoEnabled && (state.logoMode === 'upload' ? Boolean(customLogoDataUrl) : Boolean(heliumLogoDataUrl));
    const logoRatio = Math.max(0.12, Math.min(0.26, state.logoScale / 100));
    const cutoutPx = hasLogo ? qrPx * logoRatio : 0;
    const cutPad = mod * 0.9;
    const cutX = padPx + (qrPx - cutoutPx) / 2;
    const cutY = qrOffY + (qrPx - cutoutPx) / 2;
    const cutBoxR = (cutoutPx + cutPad * 2) * 0.5;
    const qrCx = size / 2;
    const qrCy = size / 2;
    const logoModHalf = hasLogo ? ((cutoutPx + cutPad * 1.6) / 2) / mod : 0;

    let defs = '';
    if (state.useGradient) {
      defs = `<defs><linearGradient id="qrFgGrad" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0%" stop-color="${state.fgColor}"/><stop offset="100%" stop-color="${state.fgColor2}"/></linearGradient></defs>`;
    }

    let bgEl = '';
    if (!state.transparent) {
      const cardR = frame === 'none' ? 24 : 28;
      bgEl = `<rect x="0" y="0" width="${totalW}" height="${frame === 'pill' ? innerSize : totalH}" rx="${cardR}" fill="${bgHex}"/>`;
    }

    // Build data module shapes (skipping finder eyes and logo cutout)
    const parts = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!matrix[r][c]) continue;
        if (isFinderZone(r, c, size)) continue;
        if (hasLogo && Math.abs(c + 0.5 - qrCx) < logoModHalf && Math.abs(r + 0.5 - qrCy) < logoModHalf) continue;

        const x = padPx + c * mod;
        const y = qrOffY + r * mod;
        if (state.moduleStyle === 'dots') {
          parts.push(`<circle cx="${x + mod / 2}" cy="${y + mod / 2}" r="${(mod * 0.44).toFixed(2)}"/>`);
        } else if (state.moduleStyle === 'diamond') {
          const cx = x + mod / 2;
          const cy = y + mod / 2;
          const d = mod * 0.48;
          parts.push(`<polygon points="${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}"/>`);
        } else if (state.moduleStyle === 'squircle') {
          parts.push(`<rect x="${(x + 0.45).toFixed(2)}" y="${(y + 0.45).toFixed(2)}" width="${(mod - 0.9).toFixed(2)}" height="${(mod - 0.9).toFixed(2)}" rx="3.1"/>`);
        } else {
          parts.push(`<rect x="${x}" y="${y}" width="${mod + 0.25}" height="${mod + 0.25}"/>`);
        }
      }
    }

    // Finder eyes
    const eyes = [];
    const drawEye = (tr, tc) => {
      const ex = padPx + tc * mod;
      const ey = qrOffY + tr * mod;
      const outer = 7 * mod;
      const mid = 5 * mod;
      const inner = 3 * mod;
      if (state.eyeStyle === 'circle') {
        const cx = ex + outer / 2;
        const cy = ey + outer / 2;
        eyes.push(
          `<circle cx="${cx}" cy="${cy}" r="${outer / 2 - mod / 2}" fill="none" stroke="${fillRef}" stroke-width="${mod}"/>`,
          `<circle cx="${cx}" cy="${cy}" r="${inner / 2}" fill="${fillRef}"/>`
        );
      } else if (state.eyeStyle === 'rounded') {
        eyes.push(
          `<rect x="${ex + mod / 2}" y="${ey + mod / 2}" width="${outer - mod}" height="${outer - mod}" rx="${mod * 1.45}" fill="none" stroke="${fillRef}" stroke-width="${mod}"/>`,
          `<rect x="${ex + 2 * mod}" y="${ey + 2 * mod}" width="${inner}" height="${inner}" rx="${mod * 0.72}" fill="${fillRef}"/>`
        );
      } else {
        eyes.push(
          `<path d="M${ex},${ey}h${outer}v${outer}h-${outer}z M${ex + mod},${ey + mod}v${mid}h${mid}v-${mid}z" fill="${fillRef}" fill-rule="evenodd"/>`,
          `<rect x="${ex + 2 * mod}" y="${ey + 2 * mod}" width="${inner}" height="${inner}" fill="${fillRef}"/>`
        );
      }
    };
    drawEye(0, 0);
    drawEye(0, size - 7);
    drawEye(size - 7, 0);

    // Optional Center Logo
    let logoEl = '';
    if (hasLogo) {
      const src = state.logoMode === 'upload' ? customLogoDataUrl : heliumLogoDataUrl;
      const backFill = state.transparent ? '#ffffff' : bgHex;
      const bx = cutX - cutPad;
      const by = cutY - cutPad;
      const bw = cutoutPx + cutPad * 2;
      logoEl = `
        <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bw.toFixed(1)}" rx="${(bw * 0.24).toFixed(1)}" fill="${backFill}"/>
        <image href="${escapeXml(src)}" x="${cutX.toFixed(1)}" y="${cutY.toFixed(1)}" width="${cutoutPx.toFixed(1)}" height="${cutoutPx.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>
      `;
    }

    // Optional Frame Badge
    let frameEl = '';
    if (frame !== 'none' && label) {
      const fontSize = Math.max(20, Math.min(34, Math.round(innerSize * 0.085)));
      if (frame === 'bottom') {
        const fy = innerSize + 6;
        frameEl = `
          <rect x="${padPx}" y="${innerSize - 10}" width="${qrPx}" height="${bottomBand - 8}" rx="18" fill="${fillRef}"/>
          <text x="${totalW / 2}" y="${fy + (bottomBand - 20) / 2 + fontSize * 0.3}" text-anchor="middle" fill="${state.transparent ? '#ffffff' : (hexLuminance(state.fgColor) > 0.65 ? '#0b0d17' : '#ffffff')}" font-family="Bricolage Grotesque, Inter, sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="2.4">${escapeXml(label)}</text>
        `;
      } else if (frame === 'top') {
        frameEl = `
          <rect x="${padPx}" y="14" width="${qrPx}" height="${topBand - 16}" rx="16" fill="${fillRef}"/>
          <text x="${totalW / 2}" y="${14 + (topBand - 16) / 2 + fontSize * 0.32}" text-anchor="middle" fill="${hexLuminance(state.fgColor) > 0.65 ? '#0b0d17' : '#ffffff'}" font-family="Bricolage Grotesque, Inter, sans-serif" font-weight="800" font-size="${fontSize}" letter-spacing="2.2">${escapeXml(label)}</text>
        `;
      } else if (frame === 'pill') {
        const pw = Math.min(totalW - 24, Math.max(150, label.length * fontSize * 0.72 + 44));
        const px = (totalW - pw) / 2;
        const py = innerSize + 12;
        const ph = 44;
        frameEl = `
          <rect x="${px.toFixed(1)}" y="${py}" width="${pw.toFixed(1)}" height="${ph}" rx="${ph / 2}" fill="${fillRef}"/>
          <text x="${totalW / 2}" y="${py + ph / 2 + fontSize * 0.29}" text-anchor="middle" fill="${hexLuminance(state.fgColor) > 0.65 ? '#0b0d17' : '#ffffff'}" font-family="Bricolage Grotesque, Inter, sans-serif" font-weight="800" font-size="${Math.round(fontSize * 0.86)}" letter-spacing="2.2">${escapeXml(label)}</text>
        `;
      }
    }

    // Optional Preview-Only Finder & Quiet Zone Matrix Guide
    let guideEl = '';
    if (includeGuide) {
      const fSize = 7 * mod;
      guideEl = `
        <g pointer-events="none" opacity="0.88">
          <rect x="${padPx}" y="${qrOffY}" width="${qrPx}" height="${qrPx}" fill="none" stroke="#22c55e" stroke-width="2" stroke-dasharray="6 4"/>
          <rect x="${padPx}" y="${qrOffY}" width="${fSize}" height="${fSize}" fill="rgba(255,59,108,0.12)" stroke="#ff3b6c" stroke-width="2"/>
          <rect x="${padPx + (size - 7) * mod}" y="${qrOffY}" width="${fSize}" height="${fSize}" fill="rgba(255,59,108,0.12)" stroke="#ff3b6c" stroke-width="2"/>
          <rect x="${padPx}" y="${qrOffY + (size - 7) * mod}" width="${fSize}" height="${fSize}" fill="rgba(255,59,108,0.12)" stroke="#ff3b6c" stroke-width="2"/>
        </g>
      `;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" shape-rendering="geometricPrecision">${defs}${bgEl}<g fill="${fillRef}">${parts.join('')}</g>${eyes.join('')}${logoEl}${frameEl}${guideEl}</svg>`;
  }

  function updateScannability(qr) {
    const bgRef = state.transparent ? '#ffffff' : state.bgColor;
    const c1 = contrastRatio(state.fgColor, bgRef);
    const c2 = state.useGradient ? contrastRatio(state.fgColor2, bgRef) : c1;
    const worst = Math.min(c1, c2);
    el.contrastBadge.textContent = `Contrast: ${worst.toFixed(1)}:1`;

    let status = 'ok';
    let msg = 'Scannable';
    if (worst < 2.6) {
      status = 'bad';
      msg = 'Low contrast';
    } else if (state.quietZone < 2) {
      status = 'warn';
      msg = 'Tight quiet zone';
    } else if (state.logoEnabled && state.ecc === 'L') {
      status = 'warn';
      msg = 'Use ECC Q/H for logo';
    } else if (state.logoEnabled && state.logoScale > 23 && state.ecc !== 'H') {
      status = 'warn';
      msg = 'Logo large for ECC ' + state.ecc;
    } else if (worst < 4.0) {
      status = 'warn';
      msg = 'Fair contrast';
    }

    el.scanBadge.className = 'ht-pill ' + (status === 'ok' ? 'qr-scan-ok' : status === 'warn' ? 'qr-scan-warn' : 'qr-scan-bad');
    (() => { el.scanBadge.replaceChildren(); const ic = document.createElement('span'); ic.className = 'ms sm'; ic.textContent = status === 'ok' ? 'verified' : status === 'warn' ? 'warning' : 'error'; el.scanBadge.append(ic, document.createTextNode(String(msg == null ? '' : msg))); })();
    el.verBadge.textContent = `V${qr.version} (${qr.size}x${qr.size})`;
    el.eccBadge.textContent = `ECC ${qr.ecc}`;
    el.byteBadge.textContent = `${qr.byteLength} bytes`;
  }

  function render() {
    const payload = buildPayload();
    el.payloadPreview.textContent = payload.replace(/\n/g, ' | ');

    try {
      const qr = encodeQR(payload, state.ecc);
      currentQr = qr;
      lastSvgString = buildQrSvg(qr, false);
      const previewSvg = state.showGuide ? buildQrSvg(qr, true) : lastSvgString;
      el.preview.innerHTML = previewSvg;
      updateScannability(qr);
    } catch (err) {
      currentQr = null;
      lastSvgString = '';
      (() => { el.preview.replaceChildren(); const d = document.createElement('div'); d.className = 'qr-error-box'; d.textContent = String(err && err.message ? err.message : 'QR error'); el.preview.appendChild(d); })();
      el.scanBadge.className = 'ht-pill qr-scan-bad';
      (() => { el.scanBadge.replaceChildren(); const ic = document.createElement('span'); ic.className = 'ms sm'; ic.textContent = 'error'; el.scanBadge.append(ic, document.createTextNode('Overflow')); })();
    }
  }

  function svgToPngBlob(pxSize, cb) {
    if (!lastSvgString) { toast('Nothing to export yet', true); return; }
    const parser = new DOMParser();
    const doc = parser.parseFromString(lastSvgString, 'image/svg+xml');
    const svgEl = doc.documentElement;
    const vb = (svgEl.getAttribute('viewBox') || '0 0 100 100').split(/\s+/).map(Number);
    const aspect = vb[3] / Math.max(1, vb[2]);
    const outW = pxSize;
    const outH = Math.round(pxSize * aspect);

    const blob = new Blob([lastSvgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = outW;
      c.height = outH;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, outW, outH);
      URL.revokeObjectURL(url);
      c.toBlob(pngBlob => cb(pngBlob), 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast('Could not rasterize SVG', true);
    };
    img.src = url;
  }

  function syncUI() {
    el.modeLabel.textContent = MODE_LABELS[state.mode] || 'Website URL';
    document.querySelectorAll('.qr-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === state.mode));
    $('qrFormUrl').hidden = state.mode !== 'url';
    $('qrFormWifi').hidden = state.mode !== 'wifi';
    $('qrFormText').hidden = state.mode !== 'text';
    $('qrFormEmail').hidden = state.mode !== 'email';
    $('qrFormVcard').hidden = state.mode !== 'vcard';

    el.url.value = state.url;
    el.wifiSsid.value = state.wifiSsid;
    el.wifiEnc.value = state.wifiEnc;
    el.wifiPass.value = state.wifiPass;
    el.wifiHidden.checked = Boolean(state.wifiHidden);
    el.text.value = state.text;
    el.emailTo.value = state.emailTo;
    el.emailSubject.value = state.emailSubject;
    el.emailBody.value = state.emailBody;
    el.vcardName.value = state.vcardName;
    el.vcardOrg.value = state.vcardOrg;
    el.vcardTitle.value = state.vcardTitle;
    el.vcardPhone.value = state.vcardPhone;
    el.vcardEmail.value = state.vcardEmail;
    el.vcardUrl.value = state.vcardUrl;

    document.querySelectorAll('.qr-shape-btn').forEach(b => b.classList.toggle('active', b.dataset.shape === state.moduleStyle));
    document.querySelectorAll('.qr-eye-btn').forEach(b => b.classList.toggle('active', b.dataset.eye === state.eyeStyle));
    document.querySelectorAll('.qr-frame-btn').forEach(b => b.classList.toggle('active', b.dataset.frame === state.frameStyle));
    document.querySelectorAll('.qr-ecc-btn').forEach(b => b.classList.toggle('active', b.dataset.ecc === state.ecc));

    el.useGrad.checked = Boolean(state.useGradient);
    el.fg1.value = state.fgColor;
    el.fg2.value = state.fgColor2;
    el.fg1Hex.textContent = state.fgColor;
    el.fg2Hex.textContent = state.fgColor2;
    el.fg2Wrap.hidden = !state.useGradient;
    el.gradAngleWrap.hidden = !state.useGradient;
    el.gradAngle.value = state.gradAngle;
    el.angleVal.textContent = `${state.gradAngle}°`;

    el.transparent.checked = Boolean(state.transparent);
    el.bgWrap.hidden = Boolean(state.transparent);
    el.bgColor.value = state.bgColor;
    el.bgHex.textContent = state.bgColor;

    el.logoEnabled.checked = Boolean(state.logoEnabled);
    el.logoOpts.hidden = !state.logoEnabled;
    el.logoHeliumBtn.classList.toggle('btn-primary', state.logoMode !== 'upload');
    el.logoUploadBtn.classList.toggle('btn-primary', state.logoMode === 'upload');
    el.logoScale.value = state.logoScale;
    el.logoScaleVal.textContent = `${state.logoScale}%`;

    el.frameTextWrap.hidden = state.frameStyle === 'none';
    el.frameText.value = state.frameText;

    el.eccPct.textContent = ECC_RECOVERY[state.ecc] || '15% recovery';
    el.quiet.value = state.quietZone;
    el.quietVal.textContent = `${state.quietZone} mod`;
    el.guide.checked = Boolean(state.showGuide);
  }

  // Bindings
  document.querySelectorAll('.qr-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.mode = btn.dataset.mode; syncUI(); render(); });
  });
  document.querySelectorAll('.qr-shape-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.moduleStyle = btn.dataset.shape; syncUI(); render(); });
  });
  document.querySelectorAll('.qr-eye-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.eyeStyle = btn.dataset.eye; syncUI(); render(); });
  });
  document.querySelectorAll('.qr-frame-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.frameStyle = btn.dataset.frame; syncUI(); render(); });
  });
  document.querySelectorAll('.qr-ecc-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.ecc = btn.dataset.ecc; syncUI(); render(); });
  });
  document.querySelectorAll('.qr-swatch').forEach(btn => {
    btn.addEventListener('click', () => {
      state.fgColor = btn.dataset.c1;
      state.fgColor2 = btn.dataset.c2;
      state.bgColor = btn.dataset.bg;
      state.useGradient = btn.dataset.grad === '1';
      state.transparent = false;
      syncUI();
      render();
    });
  });

  const bindVal = (node, key) => {
    node.addEventListener('input', () => { state[key] = node.value; render(); });
  };
  bindVal(el.url, 'url');
  bindVal(el.wifiSsid, 'wifiSsid');
  bindVal(el.wifiPass, 'wifiPass');
  bindVal(el.text, 'text');
  bindVal(el.emailTo, 'emailTo');
  bindVal(el.emailSubject, 'emailSubject');
  bindVal(el.emailBody, 'emailBody');
  bindVal(el.vcardName, 'vcardName');
  bindVal(el.vcardOrg, 'vcardOrg');
  bindVal(el.vcardTitle, 'vcardTitle');
  bindVal(el.vcardPhone, 'vcardPhone');
  bindVal(el.vcardEmail, 'vcardEmail');
  bindVal(el.vcardUrl, 'vcardUrl');
  bindVal(el.frameText, 'frameText');

  el.wifiEnc.addEventListener('change', () => { state.wifiEnc = el.wifiEnc.value; render(); });
  el.wifiHidden.addEventListener('change', () => { state.wifiHidden = el.wifiHidden.checked; render(); });

  el.useGrad.addEventListener('change', () => { state.useGradient = el.useGrad.checked; syncUI(); render(); });
  el.fg1.addEventListener('input', () => { state.fgColor = el.fg1.value; el.fg1Hex.textContent = state.fgColor; render(); });
  el.fg2.addEventListener('input', () => { state.fgColor2 = el.fg2.value; el.fg2Hex.textContent = state.fgColor2; render(); });
  el.gradAngle.addEventListener('input', () => { state.gradAngle = Number(el.gradAngle.value); el.angleVal.textContent = `${state.gradAngle}°`; render(); });

  el.transparent.addEventListener('change', () => { state.transparent = el.transparent.checked; syncUI(); render(); });
  el.bgColor.addEventListener('input', () => { state.bgColor = el.bgColor.value; el.bgHex.textContent = state.bgColor; render(); });

  el.logoEnabled.addEventListener('change', () => {
    state.logoEnabled = el.logoEnabled.checked;
    if (state.logoEnabled && (state.ecc === 'L' || state.ecc === 'M')) {
      state.ecc = 'H';
      toast('Switched to ECC H for reliable logo scanning');
    }
    syncUI();
    render();
  });
  el.logoHeliumBtn.addEventListener('click', () => { state.logoMode = 'helium'; syncUI(); render(); });
  el.logoUploadBtn.addEventListener('click', () => el.logoInput.click());
  el.logoInput.addEventListener('change', () => {
    const f = el.logoInput.files && el.logoInput.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      customLogoDataUrl = String(reader.result || '');
      state.logoMode = 'upload';
      state.logoEnabled = true;
      syncUI();
      render();
      toast('Center logo embedded');
    };
    reader.readAsDataURL(f);
    el.logoInput.value = '';
  });
  el.logoScale.addEventListener('input', () => { state.logoScale = Number(el.logoScale.value); el.logoScaleVal.textContent = `${state.logoScale}%`; render(); });

  el.quiet.addEventListener('input', () => { state.quietZone = Number(el.quiet.value); el.quietVal.textContent = `${state.quietZone} mod`; render(); });
  el.guide.addEventListener('change', () => { state.showGuide = el.guide.checked; render(); });

  $('qrExportSvgBtn').addEventListener('click', () => {
    if (!lastSvgString) return;
    const saved = saveBlob(new Blob([lastSvgString], { type: 'image/svg+xml;charset=utf-8' }), makeFilename('qr-studio', 'svg'));
    toast(`Saved ${saved}`);
  });
  $('qrExport1024Btn').addEventListener('click', () => {
    svgToPngBlob(1024, blob => {
      if (!blob) return;
      const saved = saveBlob(blob, makeFilename('qr-studio', 'png'));
      toast(`Saved 1024px ${saved}`);
    });
  });
  $('qrExport2048Btn').addEventListener('click', () => {
    svgToPngBlob(2048, blob => {
      if (!blob) return;
      const saved = saveBlob(blob, makeFilename('qr-studio', 'png'));
      toast(`Saved 2048px ${saved}`);
    });
  });
  $('qrCopySvgBtn').addEventListener('click', async () => {
    if (!lastSvgString) return;
    try { await navigator.clipboard.writeText(lastSvgString); toast('Vector SVG copied'); }
    catch { toast('Copy failed', true); }
  });
  $('qrCopyPngBtn').addEventListener('click', () => {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      toast('Clipboard image copy unavailable', true);
      return;
    }
    svgToPngBlob(1024, async blob => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast('1024px PNG copied to clipboard');
      } catch {
        toast('Clipboard write blocked', true);
      }
    });
  });
  $('qrCopyPayloadBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(buildPayload()); toast('QR content copied'); }
    catch { toast('Copy failed', true); }
  });
  $('qrResetBtn').addEventListener('click', () => {
    Object.assign(state, DEFAULTS);
    customLogoDataUrl = '';
    syncUI();
    render();
    toast('Reset QR Studio');
  });

  preloadHeliumLogo();

  if (window.HeliumAI) {
    window.HeliumAI.init('qr-barcode', {
      apply(s) {
        if (!s || typeof s !== 'object') return;
        if (s.mode && MODE_LABELS[s.mode]) state.mode = s.mode;
        const strKeys = ['url','wifiSsid','wifiPass','wifiEnc','text','emailTo','emailSubject','emailBody','vcardName','vcardOrg','vcardTitle','vcardPhone','vcardEmail','vcardUrl','fgColor','fgColor2','bgColor','frameText'];
        strKeys.forEach(k => { if (typeof s[k] === 'string') state[k] = s[k]; });
        if (s.moduleStyle && ['square','dots','squircle','diamond'].includes(s.moduleStyle)) state.moduleStyle = s.moduleStyle;
        if (s.eyeStyle && ['square','rounded','circle'].includes(s.eyeStyle)) state.eyeStyle = s.eyeStyle;
        if (s.frameStyle && ['none','bottom','top','pill'].includes(s.frameStyle)) state.frameStyle = s.frameStyle;
        if (s.ecc && ['L','M','Q','H'].includes(s.ecc)) state.ecc = s.ecc;
        if (s.gradAngle != null) state.gradAngle = Math.max(0, Math.min(360, Number(s.gradAngle)));
        if (s.quietZone != null) state.quietZone = Math.max(1, Math.min(8, Math.round(Number(s.quietZone))));
        if (s.logoScale != null) state.logoScale = Math.max(12, Math.min(26, Math.round(Number(s.logoScale))));
        if (typeof s.useGradient === 'boolean') state.useGradient = s.useGradient;
        if (typeof s.transparent === 'boolean') state.transparent = s.transparent;
        if (typeof s.wifiHidden === 'boolean') state.wifiHidden = s.wifiHidden;
        if (typeof s.logoEnabled === 'boolean') state.logoEnabled = s.logoEnabled;
        if (typeof s.showGuide === 'boolean') state.showGuide = s.showGuide;
        if (s.logoMode === 'helium' || s.logoMode === 'upload') state.logoMode = s.logoMode;
        syncUI();
        render();
      },
      capture() {
        return Object.assign({}, state);
      },
      describe(s) {
        const mode = MODE_LABELS[s.mode || state.mode] || 'QR';
        const shape = s.moduleStyle || state.moduleStyle;
        const fr = s.frameText && (s.frameStyle || state.frameStyle) !== 'none' ? ` · "${s.frameText}"` : '';
        return `${mode} · ${shape}${fr}`;
      }
    });
  }

  syncUI();
  render();
})();
