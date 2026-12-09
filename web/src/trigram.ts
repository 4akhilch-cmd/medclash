/**
 * Pure TypeScript MD5 + 64-dim L2-normalised character trigram vector.
 * Matches Python: hashlib.md5(trigram.encode("utf-8")).digest() / hex mod 64.
 */

function rotateLeft(x: number, n: number): number {
  return (x << n) | (x >>> (32 - n));
}

function addUnsigned(a: number, b: number): number {
  return (a + b) | 0;
}

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);

export function md5Bytes(input: string): Uint8Array {
  const utf8 = new TextEncoder().encode(input);
  const origBitLen = utf8.length * 8;

  const padLen = (56 - ((utf8.length + 1) % 64) + 64) % 64;
  const totalLen = utf8.length + 1 + padLen + 8;
  const msg = new Uint8Array(totalLen);
  msg.set(utf8);
  msg[utf8.length] = 0x80;

  const view = new DataView(msg.buffer);
  view.setUint32(totalLen - 8, origBitLen >>> 0, true);
  view.setUint32(totalLen - 4, Math.floor(origBitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const M = new Uint32Array(16);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let j = 0; j < 16; j++) {
      M[j] = view.getUint32(offset + j * 4, true);
    }

    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F: number;
      let g: number;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }

      const temp = D;
      D = C;
      C = B;
      const sum = addUnsigned(addUnsigned(A, F), addUnsigned(K[i], M[g]));
      B = addUnsigned(B, rotateLeft(sum, S[i]));
      A = temp;
    }

    a0 = addUnsigned(a0, A);
    b0 = addUnsigned(b0, B);
    c0 = addUnsigned(c0, C);
    d0 = addUnsigned(d0, D);
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, a0 >>> 0, true);
  outView.setUint32(4, b0 >>> 0, true);
  outView.setUint32(8, c0 >>> 0, true);
  outView.setUint32(12, d0 >>> 0, true);
  return out;
}

export function normalizeBrandKey(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '');
}

/**
 * Compute 64-dim L2-normalised character-trigram vector for a brand name.
 * Uses `int.from_bytes(md5, 'big') % 64` == `md5Bytes[15] & 63` (last byte mod 64).
 */
export function trigramVector(text: string, dims = 64): number[] {
  const clean = text.toLowerCase().trim();
  const vec = new Float64Array(dims);
  if (!clean) return Array.from(vec);

  const padded = `  ${clean}  `;
  for (let i = 0; i <= padded.length - 3; i++) {
    const tri = padded.slice(i, i + 3);
    const digest = md5Bytes(tri);
    // int(hexdigest, 16) % 64 == last byte & 63
    const bucket = digest[15] & (dims - 1);
    vec[bucket] += 1;
  }

  let normSq = 0;
  for (let i = 0; i < dims; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < dims; i++) {
      vec[i] = Math.round((vec[i] / norm) * 1e6) / 1e6;
    }
  }
  return Array.from(vec);
}
