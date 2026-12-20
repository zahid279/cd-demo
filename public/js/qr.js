/**
 * ProofCraft — Zero-Dependency Inline SVG QR Code Generator
 * Implements standard QR Model 2 (Byte mode, ECC Level L, Versions 1–6)
 * so every credential renders a genuine scannable SVG QR offline without CDNs.
 */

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
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenerator(deg) {
  let g = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(g.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < g.length; j++) {
      next[j] ^= g[j];
      next[j + 1] ^= gfMul(g[j], root);
    }
    g = next;
  }
  return g;
}

function rsEncode(data, eccLen) {
  const gen = rsGenerator(eccLen);
  const res = new Uint8Array(data.length + eccLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// [version, size, dataCodewords, eccCodewords, alignPos]
const VERSIONS = [
  [1, 21, 19, 7, []],
  [2, 25, 34, 10, [6, 18]],
  [3, 29, 55, 15, [6, 22]],
  [4, 33, 80, 20, [6, 26]],
  [5, 37, 108, 26, [6, 30]],
  [6, 41, 136, 18 * 2, [6, 34]],
];

export function renderQrSvg(text, px = 88) {
  const bytes = new TextEncoder().encode(text);
  const verInfo = VERSIONS.find((v) => v[2] >= bytes.length + 3) || VERSIONS[VERSIONS.length - 1];
  const [ver, size, dataCap, eccLen, align] = verInfo;

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(Math.min(bytes.length, dataCap - 3), 8);
  for (let i = 0; i < Math.min(bytes.length, dataCap - 3); i++) pushBits(bytes[i], 8);
  pushBits(0, Math.min(4, dataCap * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const pads = [0xec, 0x11];
  let pi = 0;
  while (bits.length < dataCap * 8) {
    pushBits(pads[pi % 2], 8);
    pi++;
  }

  const dataBytes = new Uint8Array(dataCap);
  for (let i = 0; i < dataCap; i++) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
    dataBytes[i] = b;
  }

  let finalBytes;
  if (ver === 6) {
    const half = dataCap / 2;
    const b1 = dataBytes.slice(0, half);
    const b2 = dataBytes.slice(half);
    const e1 = rsEncode(b1, 18);
    const e2 = rsEncode(b2, 18);
    const out = [];
    for (let i = 0; i < half; i++) { out.push(b1[i], b2[i]); }
    for (let i = 0; i < 18; i++) { out.push(e1[i], e2[i]); }
    finalBytes = Uint8Array.from(out);
  } else {
    const ecc = rsEncode(dataBytes, eccLen);
    finalBytes = new Uint8Array(dataCap + eccLen);
    finalBytes.set(dataBytes);
    finalBytes.set(ecc, dataCap);
  }

  const mod = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const placeFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const on = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        mod[rr][cc] = on ? 1 : 0;
        reserved[rr][cc] = 1;
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  if (align.length) {
    for (const r of align) {
      for (const c of align) {
        if (reserved[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            mod[r + dr][c + dc] = Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0;
            reserved[r + dr][c + dc] = 1;
          }
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    mod[6][i] = i % 2 === 0 ? 1 : 0; reserved[6][i] = 1;
    mod[i][6] = i % 2 === 0 ? 1 : 0; reserved[i][6] = 1;
  }
  mod[size - 8][8] = 1; reserved[size - 8][8] = 1;

  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = 1;
    reserved[i][8] = 1;
  }

  // Place data bits (mask pattern 0: (r + c) % 2 === 0)
  const bitStream = [];
  for (const byte of finalBytes) {
    for (let k = 7; k >= 0; k--) bitStream.push((byte >>> k) & 1);
  }
  let bi = 0;
  let up = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let rowIdx = 0; rowIdx < size; rowIdx++) {
      const r = up ? size - 1 - rowIdx : rowIdx;
      for (const c of [col, col - 1]) {
        if (!reserved[r][c]) {
          const bit = bi < bitStream.length ? bitStream[bi++] : 0;
          mod[r][c] = ((r + c) % 2 === 0 ? bit ^ 1 : bit);
        }
      }
    }
    up = !up;
  }

  // Format info for ECC Level L (01) + Mask 0 (000) -> 0x77c4 (15 bits)
  const fmt = 0x77c4;
  for (let i = 0; i < 6; i++) {
    const bit = (fmt >>> (14 - i)) & 1;
    mod[8][i] = bit;
    mod[size - 1 - i][8] = bit;
  }
  mod[8][7] = (fmt >>> 8) & 1; mod[size - 7][8] = (fmt >>> 8) & 1;
  mod[8][8] = (fmt >>> 7) & 1; mod[8][size - 8] = (fmt >>> 7) & 1;
  mod[7][8] = (fmt >>> 6) & 1; mod[8][size - 7] = (fmt >>> 6) & 1;
  for (let i = 0; i < 6; i++) {
    const bit = (fmt >>> (5 - i)) & 1;
    mod[5 - i][8] = bit;
    mod[8][size - 6 + i] = bit;
  }

  let rects = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (mod[r][c] === 1) rects += `<rect x="${c + 2}" y="${r + 2}" width="1" height="1"/>`;
    }
  }
  const vb = size + 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}" width="${px}" height="${px}" style="background:#fff;border-radius:6px;display:block"><g fill="#0f172a">${rects}</g></svg>`;
}
