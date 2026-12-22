/**
 * =========================================================================
 * كلية علوم الحاسوب | الجامعة التكنولوجية
 * مولد الباركود ورمز QR بدون إنترنت (Pure Offline) — barcode.js
 * =========================================================================
 * يدعم:
 *  1) QR Code (ISO/IEC 18004 - Model 2 - Byte Mode UTF-8 - EC Level M - V1..V10)
 *  2) Code 128B Barcode (ASCII 32..127 مع checksum Mod-103)
 *  3) تنزيل رمز QR بصيغة PNG بدقة عالية
 */
(function (global) {
  'use strict';

  // ---------------- GF(256) لتشفير Reed-Solomon ----------------
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGenPoly(ecLen) {
    let g = [1];
    for (let i = 0; i < ecLen; i++) {
      const ng = new Array(g.length + 1).fill(0);
      const root = EXP[i];
      for (let j = 0; j < g.length; j++) {
        ng[j] ^= g[j];
        ng[j + 1] ^= gfMul(g[j], root);
      }
      g = ng;
    }
    return g;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGenPoly(ecLen);
    const msg = data.slice();
    for (let i = 0; i < ecLen; i++) msg.push(0);
    for (let i = 0; i < data.length; i++) {
      const coef = msg[i];
      if (coef !== 0) {
        for (let j = 1; j < gen.length; j++) {
          msg[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return msg.slice(data.length);
  }

  // مواصفات ISO/IEC 18004 (EC Level M) للإصدارات 1..10
  const QR_SPEC_M = {
    1:  { ec: 10, groups: [[1, 16]], align: [] },
    2:  { ec: 16, groups: [[1, 28]], align: [6, 18] },
    3:  { ec: 26, groups: [[1, 44]], align: [6, 22] },
    4:  { ec: 18, groups: [[2, 32]], align: [6, 26] },
    5:  { ec: 24, groups: [[2, 43]], align: [6, 30] },
    6:  { ec: 16, groups: [[4, 27]], align: [6, 34] },
    7:  { ec: 18, groups: [[4, 31]], align: [6, 22, 38] },
    8:  { ec: 22, groups: [[2, 38], [2, 39]], align: [6, 24, 42] },
    9:  { ec: 22, groups: [[3, 36], [2, 37]], align: [6, 26, 46] },
    10: { ec: 26, groups: [[4, 43], [1, 44]], align: [6, 28, 50] }
  };

  // BCH(15,5) لمعلومات التنسيق (EC Level M = 00) مع قناع 0x5412
  const FORMAT_M = [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0];

  // BCH(18,6) لمعلومات الإصدار (V7..V10)
  const VERSION_INFO = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };

  function toUTF8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(String(str)));
    }
    const bytes = [];
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c < 0xd800 || c >= 0xe000) {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      } else {
        i++;
        c = 0x10000 + (((c & 0x3ff) << 10) | (s.charCodeAt(i) & 0x3ff));
        bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return bytes;
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const spec = QR_SPEC_M[v];
      let dataCw = 0;
      for (const [nb, dc] of spec.groups) dataCw += nb * dc;
      const headerBits = v <= 9 ? 12 : 20;
      const maxBytes = Math.floor((dataCw * 8 - headerBits) / 8);
      if (byteLen <= maxBytes) return v;
    }
    return 10;
  }

  function buildCodewords(bytes, version) {
    const spec = QR_SPEC_M[version];
    let totalDataCw = 0;
    for (const [nb, dc] of spec.groups) totalDataCw += nb * dc;
    const countBits = version <= 9 ? 8 : 16;

    // الحد الأقصى للطول في حال تجاوز الإصدار 10
    const maxBytes = Math.floor((totalDataCw * 8 - 4 - countBits) / 8);
    const payload = bytes.length > maxBytes ? bytes.slice(0, maxBytes) : bytes;

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    pushBits(0b0100, 4);               // Byte mode
    pushBits(payload.length, countBits);
    for (const b of payload) pushBits(b, 8);

    const maxBits = totalDataCw * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      dataCw.push(byte);
    }

    const pads = [0xec, 0x11];
    let pi = 0;
    while (dataCw.length < totalDataCw) {
      dataCw.push(pads[pi % 2]);
      pi++;
    }

    // تقسيم الكتل وحساب RS EC لكل كتلة
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const [nb, dc] of spec.groups) {
      for (let b = 0; b < nb; b++) {
        const blk = dataCw.slice(offset, offset + dc);
        offset += dc;
        dataBlocks.push(blk);
        ecBlocks.push(rsEncode(blk, spec.ec));
      }
    }

    // تشابك الكتل (Interleaving)
    const out = [];
    const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      for (const blk of ecBlocks) out.push(blk[i]);
    }
    return out;
  }

  function makeMatrix(version) {
    const n = 17 + 4 * version;
    const mod = Array.from({ length: n }, () => new Array(n).fill(false));
    const isFunc = Array.from({ length: n }, () => new Array(n).fill(false));

    const setFunc = (r, c, dark) => {
      if (r >= 0 && r < n && c >= 0 && c < n) {
        mod[r][c] = !!dark;
        isFunc[r][c] = true;
      }
    };

    // Finder patterns + separators
    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= n || c < 0 || c >= n) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inOuter && (
            dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
          );
          setFunc(r, c, dark);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Alignment patterns (تُرسم قبل أنماط التوقيت)
    const align = QR_SPEC_M[version].align;
    for (const r of align) {
      for (const c of align) {
        if (isFunc[r][c]) continue; // تتداخل مع Finder
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(r + dr, c + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      const dark = i % 2 === 0;
      if (!isFunc[6][i]) setFunc(6, i, dark);
      if (!isFunc[i][6]) setFunc(i, 6, dark);
    }

    // Dark module
    setFunc(4 * version + 9, 8, true);

    // حجز مواقع Format Info
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][n - 1 - i]) setFunc(8, n - 1 - i, false);
      if (i < 7 && !isFunc[n - 1 - i][8]) setFunc(n - 1 - i, 8, false);
    }

    // Version Info للإصدارات >= 7
    if (version >= 7) {
      const vi = VERSION_INFO[version];
      for (let i = 0; i < 18; i++) {
        const dark = ((vi >> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = n - 11 + (i % 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    return { n, mod, isFunc };
  }

  function placeDataBits(mat, codewords) {
    const { n, mod, isFunc } = mat;
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let up = true;
    for (let c = n - 1; c >= 1; c -= 2) {
      if (c === 6) c = 5;
      for (let i = 0; i < n; i++) {
        const r = up ? (n - 1 - i) : i;
        for (let colOff = 0; colOff < 2; colOff++) {
          const cc = c - colOff;
          if (!isFunc[r][cc]) {
            let dark = false;
            if (bitIdx < totalBits) {
              dark = ((codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1;
              bitIdx++;
            }
            mod[r][cc] = dark;
          }
        }
      }
      up = !up;
    }
  }

  function maskFn(mask, r, c) {
    switch (mask) {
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

  function writeFormatInfo(mat, mask) {
    const { n, mod } = mat;
    const fmt = FORMAT_M[mask];
    const bit = (i) => ((fmt >> i) & 1) === 1;

    // النسخة الأولى حول الـ Finder العلوي الأيسر (ISO/IEC 18004)
    for (let i = 0; i <= 5; i++) mod[8][i] = bit(14 - i);
    mod[8][7] = bit(8);
    mod[8][8] = bit(7);
    mod[7][8] = bit(6);
    for (let i = 0; i <= 5; i++) mod[5 - i][8] = bit(5 - i);

    // النسخة الثانية
    for (let i = 0; i < 7; i++) mod[n - 1 - i][8] = bit(14 - i);
    for (let i = 0; i < 8; i++) mod[8][n - 8 + i] = bit(7 - i);
    mod[n - 8][8] = true; // Dark module
  }

  function computePenalty(mod, n) {
    let score = 0;
    // قاعدة 1: تشغيلات متتالية >= 5
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (mod[r][c] === mod[r][c - 1]) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (mod[r][c] === mod[r - 1][c]) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    // قاعدة 2: كتل 2x2
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = mod[r][c];
        if (mod[r][c + 1] === v && mod[r + 1][c] === v && mod[r + 1][c + 1] === v) score += 3;
      }
    }
    // قاعدة 3: أنماط شبيهة بـ Finder
    const p1 = [true, false, true, true, true, false, true, false, false, false, false];
    const p2 = [false, false, false, false, true, false, true, true, true, false, true];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c <= n - 11; c++) {
        let m1 = true, m2 = true;
        for (let k = 0; k < 11; k++) {
          if (mod[r][c + k] !== p1[k]) m1 = false;
          if (mod[r][c + k] !== p2[k]) m2 = false;
        }
        if (m1 || m2) score += 40;
      }
    }
    for (let c = 0; c < n; c++) {
      for (let r = 0; r <= n - 11; r++) {
        let m1 = true, m2 = true;
        for (let k = 0; k < 11; k++) {
          if (mod[r + k][c] !== p1[k]) m1 = false;
          if (mod[r + k][c] !== p2[k]) m2 = false;
        }
        if (m1 || m2) score += 40;
      }
    }
    // قاعدة 4: نسبة الوحدات الداكنة
    let dark = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (mod[r][c]) dark++;
    const pct = (dark * 100) / (n * n);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function encodeQR(text) {
    const bytes = toUTF8Bytes(text || 'UOTCS');
    const version = pickVersion(bytes.length);
    const codewords = buildCodewords(bytes, version);

    let bestScore = Infinity;
    let bestMat = null;
    for (let m = 0; m < 8; m++) {
      const mat = makeMatrix(version);
      placeDataBits(mat, codewords);
      for (let r = 0; r < mat.n; r++) {
        for (let c = 0; c < mat.n; c++) {
          if (!mat.isFunc[r][c] && maskFn(m, r, c)) {
            mat.mod[r][c] = !mat.mod[r][c];
          }
        }
      }
      writeFormatInfo(mat, m);
      const s = computePenalty(mat.mod, mat.n);
      if (s < bestScore) {
        bestScore = s;
        bestMat = mat;
      }
    }
    return { size: bestMat.n, modules: bestMat.mod, version };
  }

  function qrToSVGString(text, options) {
    const opts = Object.assign({ size: 176, margin: 4, dark: '#04568a', light: '#ffffff' }, options);
    const qr = encodeQR(text);
    const total = qr.size + opts.margin * 2;
    let paths = '';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          paths += `M${c + opts.margin},${r + opts.margin}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${opts.size}" height="${opts.size}" shape-rendering="crispEdges" role="img" aria-label="QR Code">
      <rect width="${total}" height="${total}" fill="${opts.light}"/>
      <path d="${paths}" fill="${opts.dark}"/>
    </svg>`;
  }

  function renderQR(container, text, options) {
    const el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return null;
    const svgStr = qrToSVGString(text, options);
    el.innerHTML = svgStr;
    return el.querySelector('svg');
  }

  function downloadQRAsPNG(text, filename, pxSize) {
    const size = pxSize || 640;
    const opts = { size, margin: 4, dark: '#04568a', light: '#ffffff' };
    const qr = encodeQR(text);
    const total = qr.size + opts.margin * 2;
    const cell = Math.floor(size / total);
    const dim = cell * total;

    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.light;
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = opts.dark;
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect((c + opts.margin) * cell, (r + opts.margin) * cell, cell, cell);
        }
      }
    }
    const link = document.createElement('a');
    link.download = filename || 'uotcs-qr.png';
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // ---------------- Code 128B Barcode (107 Verified Patterns) ----------------
  const C128_PATTERNS = [
    "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
    "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
    "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
    "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
    "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
    "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
    "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
    "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
    "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
    "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
    "114131","311141","411131","211412","211214","211232","2331112"
  ];

  function renderCode128(svgEl, text, options) {
    const el = typeof svgEl === 'string' ? document.querySelector(svgEl) : svgEl;
    if (!el) return;
    const opts = Object.assign({ height: 52, barWidth: 1.75, quietZone: 10, color: '#0f172a', fontSize: 11 }, options);
    const clean = String(text || 'UOTCS').replace(/[^\x20-\x7e]/g, '').trim() || 'UOTCS';

    const codes = [104]; // Start Code B
    let checksum = 104;
    for (let i = 0; i < clean.length; i++) {
      const val = clean.charCodeAt(i) - 32;
      codes.push(val);
      checksum += val * (i + 1);
    }
    codes.push(checksum % 103);
    codes.push(106); // Stop

    let x = opts.quietZone;
    const rects = [];
    for (const c of codes) {
      const pat = C128_PATTERNS[c];
      for (let i = 0; i < pat.length; i++) {
        const w = Number(pat[i]) * opts.barWidth;
        if (i % 2 === 0) {
          rects.push(`<rect x="${x.toFixed(2)}" y="4" width="${w.toFixed(2)}" height="${opts.height}" fill="${opts.color}"/>`);
        }
        x += w;
      }
    }
    const totalW = x + opts.quietZone;
    const totalH = opts.height + opts.fontSize + 12;

    el.setAttribute('viewBox', `0 0 ${totalW.toFixed(1)} ${totalH}`);
    el.setAttribute('width', '100%');
    el.setAttribute('height', String(totalH));
    el.setAttribute('shape-rendering', 'crispEdges');
    el.innerHTML =
      `<rect width="${totalW.toFixed(1)}" height="${totalH}" fill="#ffffff"/>` +
      rects.join('') +
      `<text x="${(totalW / 2).toFixed(1)}" y="${totalH - 3}" text-anchor="middle" fill="${opts.color}" font-family="monospace, sans-serif" font-size="${opts.fontSize}" font-weight="700" letter-spacing="1.2">${clean}</text>`;
  }

  global.UOTCS_BARCODE = {
    encodeQR,
    qrToSVGString,
    renderQR,
    downloadQRAsPNG,
    renderCode128
  };
})(window);
