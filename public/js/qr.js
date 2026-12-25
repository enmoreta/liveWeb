// Codis QR sense llibreries ni serveis externs: els enllaços porten el codi del control i no han de sortir d'aquí.
// Només el que cal: text en bytes, correcció d'errors M (es llegeix encara que se n'espatlli un 15 %) i versions 1 a 6 (fins a 106 caràcters).
const EC = [10, 16, 26, 18, 24, 16], BLOCS = [1, 1, 1, 2, 2, 4], TOTAL = [26, 44, 70, 100, 134, 172];

// Aritmètica de GF(256) per a Reed-Solomon
const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >>> 7) * 0x11d); r ^= ((b >>> i) & 1) * a; } return r; };
function divisor(grau) {
  const d = new Array(grau - 1).fill(0).concat(1);
  let arrel = 1;
  for (let i = 0; i < grau; i++) { for (let j = 0; j < grau; j++) { d[j] = mul(d[j], arrel); if (j + 1 < grau) d[j] ^= d[j + 1]; } arrel = mul(arrel, 2); }
  return d;
}
function residu(dades, div) {
  const r = div.map(() => 0);
  for (const b of dades) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => (r[i] ^= mul(c, f))); }
  return r;
}

const MASCARES = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

function penalitza(m) {
  const n = m.length; let p = 0, foscos = 0;
  for (const files of [m, m[0].map((_, x) => m.map((f) => f[x]))]) for (const f of files) {
    const t = f.map(Number).join("");
    for (const s of t.match(/0+|1+/g)) if (s.length >= 5) p += s.length - 2;
    for (let i = 0; i + 11 <= n; i++) { const s = t.slice(i, i + 11); if (s === "10111010000" || s === "00001011101") p += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    foscos += m[y][x];
    if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
  }
  return p + Math.floor(Math.abs((foscos * 20) / (n * n) - 10)) * 10;
}

// Matriu de 0 i 1
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const cap = (v) => TOTAL[v] - EC[v] * BLOCS[v];
  const v = TOTAL.findIndex((_, i) => bytes.length + 2 <= cap(i));
  if (v < 0) throw new Error("Text massa llarg per al QR");
  // Dades: mode (4 bits), llargada (8), text, final (4) i farciment
  const bits = "0100" + [bytes.length, ...bytes].map((b) => b.toString(2).padStart(8, "0")).join("") + "0000";
  const dades = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let f = 0xec; dades.length < cap(v); f ^= 0xec ^ 0x11) dades.push(f);
  // Blocs (els últims poden tenir un byte més) i intercalat
  const nb = BLOCS[v], curt = Math.floor(cap(v) / nb), llargs = cap(v) % nb, div = divisor(EC[v]);
  const blocs = []; let k = 0;
  for (let i = 0; i < nb; i++) { const d = dades.slice(k, (k += curt + (i >= nb - llargs ? 1 : 0))); blocs.push({ d, e: residu(d, div) }); }
  const seq = [];
  for (let i = 0; i <= curt; i++) for (const b of blocs) if (i < b.d.length) seq.push(b.d[i]);
  for (let i = 0; i < EC[v]; i++) for (const b of blocs) seq.push(b.e[i]);

  const n = 21 + v * 4;
  const m = Array.from({ length: n }, () => Array(n).fill(0)), fix = Array.from({ length: n }, () => Array(n).fill(false));
  const posa = (x, y, f) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = f ? 1 : 0; fix[y][x] = true; } };
  for (let i = 0; i < n; i++) { posa(6, i, i % 2 === 0); posa(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); posa(cx + dx, cy + dy, d !== 2 && d !== 4); }
  if (v) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) posa(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const format = (mascara) => {
    let r = mascara; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const f = ((mascara << 10) | r) ^ 0x5412, b = (i) => (f >>> i) & 1;
    for (let i = 0; i <= 5; i++) posa(8, i, b(i));
    posa(8, 7, b(6)); posa(8, 8, b(7)); posa(7, 8, b(8));
    for (let i = 9; i < 15; i++) posa(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) posa(n - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) posa(8, n - 15 + i, b(i));
    posa(8, n - 8, 1);
  };
  format(0);
  let i = 0;
  for (let dreta = n - 1; dreta >= 1; dreta -= 2) {
    if (dreta === 6) dreta = 5;
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
      const x = dreta - j, y = ((dreta + 1) & 2) === 0 ? n - 1 - vert : vert;
      if (!fix[y][x] && i < seq.length * 8) { m[y][x] = (seq[i >>> 3] >>> (7 - (i & 7))) & 1; i++; }
    }
  }
  const gira = (q) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fix[y][x] && MASCARES[q](x, y) === 0) m[y][x] ^= 1; };
  let millor = 0, minim = Infinity;
  for (let q = 0; q < 8; q++) { gira(q); format(q); const p = penalitza(m); if (p < minim) { minim = p; millor = q; } gira(q); }
  gira(millor); format(millor);
  return m;
}

// SVG amb el marge blanc de 4 mòduls que demana la norma
export function qrSvg(text) {
  const m = qr(text), n = m.length + 8;
  const d = m.flatMap((f, y) => f.map((c, x) => (c ? `M${x + 4} ${y + 4}h1v1h-1z` : ""))).join("");
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="Codi QR"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${d}"/></svg>`;
}
