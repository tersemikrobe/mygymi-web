(function (global) {
  "use strict";

  // Compact Reed-Solomon + Byte-mode QR Code Generator (Versions 1..10, ECC M/H)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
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

  function rsEncode(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const buf = new Uint8Array(data.length + ecCount);
    buf.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = buf[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          buf[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return buf.slice(data.length);
  }

  // Version tables for Byte mode: [totalDataCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
  // Index 1..10
  const SPEC_M = [
    null,
    [16, 10, 1, 16, 0, 0],
    [28, 16, 1, 28, 0, 0],
    [44, 26, 1, 44, 0, 0],
    [64, 18, 2, 32, 0, 0],
    [86, 24, 2, 43, 0, 0],
    [108, 16, 4, 27, 0, 0],
    [124, 18, 4, 31, 0, 0],
    [154, 22, 2, 38, 2, 39],
    [182, 22, 3, 36, 2, 37],
    [216, 26, 4, 43, 1, 44]
  ];

  const SPEC_H = [
    null,
    [9, 17, 1, 9, 0, 0],
    [16, 28, 1, 16, 0, 0],
    [26, 22, 2, 13, 0, 0],
    [36, 16, 4, 9, 0, 0],
    [46, 22, 2, 11, 2, 12],
    [60, 28, 4, 15, 0, 0],
    [66, 26, 4, 13, 1, 14],
    [86, 26, 4, 14, 2, 15],
    [100, 24, 4, 12, 4, 13],
    [122, 28, 6, 15, 2, 16]
  ];

  const ALIGN_POS = [
    [],
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50]
  ];

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return out;
  }

  function formatInfoBits(eccLevel, maskPattern) {
    // M = 00, H = 10
    const ecBits = eccLevel === "H" ? 2 : 0;
    const data = (ecBits << 3) | maskPattern;
    let d = data << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((d >> i) & 1) d ^= poly << (i - 10);
    }
    return ((data << 10) | d) ^ 0x5412;
  }

  function versionInfoBits(ver) {
    let d = ver << 12;
    const poly = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((d >> i) & 1) d ^= poly << (i - 12);
    }
    return (ver << 12) | d;
  }

  function encode(text, eccLevel) {
    const ecc = eccLevel === "H" ? "H" : "M";
    const specs = ecc === "H" ? SPEC_H : SPEC_M;
    const bytes = utf8Bytes(String(text || ""));

    let ver = 0;
    for (let v = 1; v <= 10; v++) {
      const charCountBits = v <= 9 ? 8 : 16;
      const maxBytes = Math.floor((specs[v][0] * 8 - 4 - charCountBits) / 8);
      if (bytes.length <= maxBytes) {
        ver = v;
        break;
      }
    }
    if (!ver) throw new Error("QR payload too long for versions 1..10");

    const spec = specs[ver];
    const totalData = spec[0];
    const ecPerBlock = spec[1];
    const g1Blocks = spec[2];
    const g1Data = spec[3];
    const g2Blocks = spec[4];
    const g2Data = spec[5];

    // Bit buffer
    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    }
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = totalData * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    let padToggle = true;
    while (bits.length < maxBits) {
      pushBits(padToggle ? 0xec : 0x11, 8);
      padToggle = !padToggle;
    }

    const dataBytes = new Uint8Array(totalData);
    for (let i = 0; i < totalData; i++) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
      dataBytes[i] = b;
    }

    // Split into blocks + compute RS
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < g1Blocks; b++) {
      const slice = dataBytes.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecPerBlock));
    }
    for (let b = 0; b < g2Blocks; b++) {
      const slice = dataBytes.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecPerBlock));
    }

    const finalBytes = [];
    const maxBlockLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxBlockLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) finalBytes.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalBytes.push(ecBlocks[b][i]);
      }
    }

    const size = ver * 4 + 17;
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, val) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      grid[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }

    function drawFinder(topR, leftC) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = topR + dr;
          const c = leftC + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inBox && (border || center));
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const pos = ALIGN_POS[ver];
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const r = pos[i];
        const c = pos[j];
        if (isFunc[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const on = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setFunc(r + dr, c + dc, on);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
      if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
    }

    // Dark module + reserve format areas
    setFunc(size - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, false);
      if (!isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, false);
    }
    if (ver >= 7) {
      const vBits = versionInfoBits(ver);
      for (let i = 0; i < 18; i++) {
        const bit = ((vBits >> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = i % 3;
        setFunc(a, size - 11 + b, bit);
        setFunc(size - 11 + b, a, bit);
      }
    }

    // Place data bits zig-zag
    let bitIdx = 0;
    const totalBits = finalBytes.length * 8;
    let upward = true;
    for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
      if (rightCol === 6) rightCol = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let k = 0; k < 2; k++) {
          const c = rightCol - k;
          if (!isFunc[r][c]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (finalBytes[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            grid[r][c] = bit;
          }
        }
      }
      upward = !upward;
    }

    // Evaluate all 8 masks and pick lowest penalty
    function maskBit(m, r, c) {
      switch (m) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
        case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
        case 7: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
        default: return false;
      }
    }

    function applyFormat(mat, m) {
      const fBits = formatInfoBits(ecc, m);
      for (let i = 0; i <= 5; i++) mat[8][i] = (fBits >> (14 - i)) & 1;
      mat[8][7] = (fBits >> 8) & 1;
      mat[8][8] = (fBits >> 7) & 1;
      mat[7][8] = (fBits >> 6) & 1;
      for (let i = 0; i <= 5; i++) mat[5 - i][8] = (fBits >> (5 - i)) & 1;
      for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = (fBits >> i) & 1;
      for (let i = 0; i < 7; i++) mat[size - 1 - i][8] = (fBits >> (14 - i)) & 1;
    }

    function penalty(mat) {
      let score = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (mat[r][c] === mat[r][c - 1]) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else run = 1;
        }
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (mat[r][c] === mat[r - 1][c]) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else run = 1;
        }
      }
      return score;
    }

    let bestMat = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const mat = grid.map((row, r) => row.map((v, c) => (isFunc[r][c] ? v : (maskBit(m, r, c) ? v ^ 1 : v))));
      applyFormat(mat, m);
      const sc = penalty(mat);
      if (sc < bestScore) {
        bestScore = sc;
        bestMat = mat;
      }
    }

    const modules = bestMat.map((row) => Array.from(row, (v) => v === 1));
    return { size: size, modules: modules };
  }

  function renderSVG(text, opts) {
    const o = opts || {};
    const qr = encode(text, o.ecc || "M");
    const margin = o.margin != null ? o.margin : 2;
    const total = qr.size + margin * 2;
    const fg = o.fg || "#0F172A";
    const bg = o.bg || "#FFFFFF";
    const sizeAttr = o.size ? ` width="${o.size}" height="${o.size}"` : "";

    let paths = "";
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          paths += `M${c + margin},${r + margin}h1v1h-1z`;
        }
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}"${sizeAttr} shape-rendering="crispEdges" role="img" aria-label="QR-Code"><rect width="${total}" height="${total}" fill="${bg}" rx="2"/><path d="${paths}" fill="${fg}"/></svg>`;
  }

  function renderCanvas(canvas, text, opts) {
    const o = opts || {};
    const qr = encode(text, o.ecc || "H");
    const px = o.size || 1024;
    const margin = o.margin != null ? o.margin : 4;
    const total = qr.size + margin * 2;
    const cell = px / total;
    const fg = o.fg || "#070E1E";
    const bg = o.bg || "#FFFFFF";

    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, px, px);

    ctx.fillStyle = fg;
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          const x = Math.floor((c + margin) * cell);
          const y = Math.floor((r + margin) * cell);
          const w = Math.ceil((c + margin + 1) * cell) - x;
          const h = Math.ceil((r + margin + 1) * cell) - y;
          ctx.fillRect(x, y, w, h);
        }
      }
    }

    if (o.logoImg && o.logoImg.complete && o.logoImg.naturalWidth > 0) {
      const boxSize = Math.round(px * 0.22);
      const bx = Math.round((px - boxSize) / 2);
      const by = Math.round((px - boxSize) / 2);
      const radius = Math.round(boxSize * 0.24);
      const pad = Math.round(boxSize * 0.10);

      ctx.save();
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(bx - pad, by - pad, boxSize + pad * 2, boxSize + pad * 2, radius + 4);
      ctx.fill();

      ctx.beginPath();
      ctx.roundRect(bx, by, boxSize, boxSize, radius);
      ctx.clip();
      ctx.drawImage(o.logoImg, bx, by, boxSize, boxSize);
      ctx.restore();
    }
  }

  const api = { encode: encode, renderSVG: renderSVG, renderCanvas: renderCanvas };
  global.MyGymiQR = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
