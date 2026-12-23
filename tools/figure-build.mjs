// Turns a human 3D model into myvers/figure.js, the body the armor hologram is built around.
//   node tools/figure-build.mjs path/to/male_body.glb
// Made for "Male Body" by Alexander Antipov, CC BY 4.0: https://sketchfab.com/3d-models/male-body-15a422001834483c9750ce6117d59cc1
// The model is put in our stance, smoothed, split in four parts, and stored as distances to its surface on a grid.
import fs from "fs";
const file = process.argv[2]; if (!file) { console.error("Give the .glb file."); process.exit(1); }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ramp = (v, a, b) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const line = (y, P) => { if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, b] = [P[i - 1], P[i]]; return b[1] * ramp(y, a[0], b[0]) + a[1] * (1 - ramp(y, a[0], b[0])); } return P[P.length - 1][1]; };

// ---------- read the file
const b = fs.readFileSync(file), L = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + L)), B = b.subarray(28 + L);
function read(i) { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3 }[a.type], z = { 5126: 4, 5125: 4, 5123: 2 }[a.componentType], s = v.byteStride || n * z, o = (v.byteOffset || 0) + (a.byteOffset || 0), out = []; for (let k = 0; k < a.count; k++) for (let q = 0; q < n; q++) { const at = o + k * s + q * z; out.push(z === 2 ? B.readUInt16LE(at) : a.componentType === 5126 ? B.readFloatLE(at) : B.readUInt32LE(at)); } return out; }
let V = [], F = []; const same = new Map();
(function walk(i, M) {
  const n = j.nodes[i], m = n.matrix || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], T = Array(16).fill(0); if (n.rotation || n.scale || n.translation) throw Error("This file places its parts in a way this script does not read.");
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) T[c * 4 + r] += M[k * 4 + r] * m[c * 4 + k];
  if (n.mesh != null) for (const p of j.meshes[n.mesh].primitives) {
    const P = read(p.attributes.POSITION), I = read(p.indices), id = []; for (let k = 0; k < P.length; k += 3) { const q = [0, 1, 2].map(r => T[r] * P[k] + T[4 + r] * P[k + 1] + T[8 + r] * P[k + 2] + T[12 + r]), key = q.map(v => Math.round(v * 500)).join(); if (!same.has(key)) { same.set(key, V.length); V.push(q); } id.push(same.get(key)); }
    for (let k = 0; k < I.length; k += 3) { const f = [id[I[k]], id[I[k + 1]], id[I[k + 2]]]; if (f[0] !== f[1] && f[1] !== f[2] && f[0] !== f[2]) F.push(f); }
  }
  (n.children || []).forEach(c => walk(c, T));
})(j.scenes[j.scene || 0].nodes[0], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
let lo = Infinity, hi = -Infinity; for (const v of V) { lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]); } const k0 = 1.8 / (hi - lo); V = V.map(v => [v[0] * k0, (v[1] - lo) * k0, v[2] * k0]);

// ---------- what belongs to the arm, and our stance: the arms come down, the legs a little together
const armAt = V.map(v => { const x = Math.abs(v[0]), y = v[1]; return y < .7 ? 0 : ramp(x - (y < 1.3 ? .186 + (1.3 - y) * .29 : .186 - (y - 1.3) * .09), -.045, .045); });
const rise = y => line(y, [[1, 0], [1.38, .026], [1.5, .01], [1.6, .014], [1.8, 0]]);
const SM = [.187, 1.415, -.045], EM = [.336, 1.196, -.056], WM = [.466, 1.008, .077], SH = [.183, 1.445, -.012], EL = [.262, 1.165, -.03], WR = [.298, .925, .04];
function bone(p, a, b2, A, B2) { // the turn that lays bone a-b2 on bone A-B2, stretched along it
  const d = sub(b2, a), D = sub(B2, A), l = len(d), l2 = len(D), u = d.map(v => v / l), w = D.map(v => v / l2), c = cross(u, w), s = len(c), co = dot(u, w), e = c.map(v => v / s); let q = sub(p, a); const t = dot(q, u); q = q.map((v, i) => v + u[i] * t * (l2 / l - 1));
  const x = cross(e, q), g = dot(e, q) * (1 - co); return q.map((v, i) => A[i] + v * co + x[i] * s + e[i] * g);
}
let W3 = V.map((v, i) => {
  const s = v[0] < 0 ? -1 : 1, p = [v[0] * s, v[1], v[2]], y = p[1], w = armAt[i];
  const body = [p[0] + line(y, [[.1, -.022], [.5, -.006], [.8, 0]]), y + rise(y), y > .02 ? p[2] + line(y, [[.1, .03], [.5, .028], [.9, .012], [1.34, .012], [1.5, .005], [1.62, 0]]) - (p[2] + .02) * line(y, [[1.1, 0], [1.3, .09], [1.45, .09], [1.54, 0]]) : p[2] + .03];
  if (!w) return [body[0] * s, body[1], body[2]];
  const up = bone(p, SM, EM, SH, EL), down = bone(p, EM, WM, EL, WR), mid = sub(WM, SM), e = ramp(dot(sub(p, EM), mid) / len(mid), -.045, .045), a = up.map((v2, n) => v2 * (1 - e) + down[n] * e);
  return [0, 1, 2].map(n => (body[n] * (1 - w) + a[n] * w) * (n ? 1 : s));
});
// cloth lies smooth over the body: even it out, but leave the face alone
const near = V.map(() => new Set()); for (const f of F) for (let i = 0; i < 3; i++) { near[f[i]].add(f[(i + 1) % 3]); near[f[i]].add(f[(i + 2) % 3]); }
for (let n = 0; n < 12; n++) { const q = n % 2 ? -.52 : .5; W3 = W3.map((v, i) => { const k = q * (V[i][1] > 1.53 ? 0 : 1), N = [...near[i]], m = [0, 0, 0]; for (const o of N) for (let r = 0; r < 3; r++) m[r] += W3[o][r] / N.length; return v.map((c, r) => c + (m[r] - c) * k); }); }
{ const by = V.map((v, i) => i).filter(i => Math.abs(W3[i][0]) < .06 && W3[i][1] > .74 && W3[i][1] < .93 && W3[i][2] > 0); for (let n = 0; n < 14; n++) { const add = by.map(i => { const N = [...near[i]], m = [0, 0, 0]; for (const o of N) for (let r = 0; r < 3; r++) m[r] += W3[o][r] / N.length; return m; }); by.forEach((i, n2) => { W3[i] = add[n2]; }); } }

// ---------- four parts that overlap a little, each closed towards a point inside the body
const leg = (v) => v[1] - (.8 + Math.abs(v[0]) * .95);
const PART = {
  trunk: { in: i => armAt[i] < .75 && leg(V[i]) > -.03 && V[i][1] < 1.53, tip: c => c[1] > 1.2 && Math.abs(c[0]) < .11 ? [0, 1.5, -.02] : c[1] > 1.2 ? [Math.sign(c[0]) * .196, 1.43, -.012] : [0, .88, 0], cell: .012, lo: [0, .72, -.2], hi: [.27, 1.6, .19] },
  arm: { in: i => armAt[i] > .25 && V[i][0] > 0, tip: () => [.15, 1.43, -.012], cell: .01, lo: [.08, .86, -.13], hi: [.35, 1.55, .13] },
  leg: { in: i => armAt[i] < .5 && leg(V[i]) < .03 && V[i][0] > -.0005, tip: () => [.08, .96, 0], cell: .012, lo: [0, -.02, -.16], hi: [.26, 1.06, .2] },
  head: { in: i => V[i][1] > 1.495, tip: () => [0, 1.44, -.025], cell: .006, lo: [0, 1.42, -.15], hi: [.13, 1.84, .16] }
};
function distance(p, T) { // to the nearest triangle
  let best = 1e9; for (const t of T) {
    const g = Math.hypot(p[0] - t.c[0], p[1] - t.c[1], p[2] - t.c[2]) - t.r; if (g > 0 && g * g >= best) continue;
    const { a, u, v, uu, uv, vv, D } = t, w = sub(p, a), wu = dot(w, u), wv = dot(w, v); let s = (vv * wu - uv * wv) / D, q = (uu * wv - uv * wu) / D;
    if (s < 0 || q < 0 || s + q > 1) { let bs = 0, bq = 0, bd = 1e9; const go = (x, y) => { const e = [w[0] - u[0] * x - v[0] * y, w[1] - u[1] * x - v[1] * y, w[2] - u[2] * x - v[2] * y], d = dot(e, e); if (d < bd) { bd = d; bs = x; bq = y; } }, cl = x => x < 0 ? 0 : x > 1 ? 1 : x; go(cl(wu / uu), 0); go(0, cl(wv / vv)); const h = cl((wv - wu + uu - uv) / (uu - 2 * uv + vv)); go(1 - h, h); s = bs; q = bq; }
    const e = [w[0] - u[0] * s - v[0] * q, w[1] - u[1] * s - v[1] * q, w[2] - u[2] * s - v[2] * q], d = dot(e, e); if (d < best) best = d;
  } return Math.sqrt(best);
}
const AB = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; let out = [];
for (const [name, P] of Object.entries(PART)) {
  const S = F.filter(f => f.every(P.in)), open = new Map(); for (const f of S) for (let i = 0; i < 3; i++) { const a = f[i], c = f[(i + 1) % 3]; if (!open.delete(c + "," + a)) open.set(a + "," + c, [a, c]); }
  const T = S.map(f => f.map(i => W3[i])); for (const [a, c] of open.values()) T.push([W3[c], W3[a], P.tip(W3[a])]);
  const Q = T.map(([a, c, d]) => { const u = sub(c, a), v = sub(d, a), uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), m = [0, 1, 2].map(i => (a[i] + c[i] + d[i]) / 3); return { a, u, v, uu, uv, vv, D: uu * vv - uv * uv, c: m, r: Math.max(len(sub(a, m)), len(sub(c, m)), len(sub(d, m))) }; }).filter(t => t.D > 1e-16);
  const n = [0, 1, 2].map(i => Math.round((P.hi[i] - P.lo[i]) / P.cell) + 1); let s = "", bad = 0; const row = Array(n[2]);
  const G = []; for (let z = 0; z < n[2]; z++) G.push([]);
  for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) {
    const px = P.lo[0] + x * P.cell, py = P.lo[1] + y * P.cell, jx = px + 1.37e-5, jy = py + 2.11e-5, hits = []; // where a line along z goes in and out
    for (const t of Q) { const D = t.u[0] * t.v[1] - t.u[1] * t.v[0]; if (!D) continue; const wx = jx - t.a[0], wy = jy - t.a[1], s1 = (wx * t.v[1] - wy * t.v[0]) / D, q1 = (t.u[0] * wy - t.u[1] * wx) / D; if (s1 >= 0 && q1 >= 0 && s1 + q1 <= 1) hits.push([t.a[2] + t.u[2] * s1 + t.v[2] * q1, D > 0 ? -1 : 1]); }
    if (hits.length % 2) bad++;
    for (let z = 0; z < n[2]; z++) { const pz = P.lo[2] + z * P.cell; let turns = 0; for (const h of hits) if (h[0] < pz) turns += h[1]; const d = distance([px, py, pz], Q) * (turns > 0 ? -1 : 1), v = Math.max(0, Math.min(4095, Math.round(2048 + d * 10000))); G[z].push(AB[v >> 6] + AB[v & 63]); }
  }
  for (const r of G) s += r.join(""); // x runs fastest, then y, then z
  console.log(name, S.length + " faces", n.join("x"), Math.round(s.length / 1024) + " KB", bad ? bad + " open lines" : "closed"); out.push(`    ${name}: [${P.cell}, ${JSON.stringify(P.lo)}, ${JSON.stringify(n)}, "${s}"]`);
}
fs.writeFileSync("myvers/figure.js", `/* The body under the armor in the on-foot hologram, as distances to its surface. Made by tools/figure-build.mjs, do not edit by hand.
   Based on "Male Body" by Alexander Antipov (https://sketchfab.com/3d-models/male-body-15a422001834483c9750ce6117d59cc1),
   licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: new stance, smoothed, split in parts. */
window.MVFigure = (function () {
  "use strict";
  var AB = "${AB}", D = {
${out.join(",\n")}
  }, at = {}, i, F = {}; for (i = 0; i < 64; i++) at[AB.charCodeAt(i)] = i;
  // each part becomes a function: how far a point is from the skin, below 0 is inside. x is never below 0
  Object.keys(D).forEach(function (k) {
    var d = D[k], h = d[0], lo = d[1], n = d[2], s = d[3], nx = n[0], ny = n[1], nz = n[2], V = null, X = nx - 1.501, Y = ny - 1.501, Z = nz - 1.501;
    function load() { V = new Float32Array(nx * ny * nz); for (var i = 0; i < V.length; i++) V[i] = (at[s.charCodeAt(i * 2)] * 64 + at[s.charCodeAt(i * 2 + 1)] - 2048) / 10000; s = d = D[k] = null; }
    F[k] = function (x, y, z) {
      if (!V) load(); x = (x - lo[0]) / h; y = (y - lo[1]) / h; z = (z - lo[2]) / h; if (x < 0 && !lo[0]) x = -x;
      var a = x < .5 ? .5 : x > X ? X : x, b = y < .5 ? .5 : y > Y ? Y : y, c = z < .5 ? .5 : z > Z ? Z : z, out = a === x && b === y && c === z ? 0 : Math.sqrt((x - a) * (x - a) * (x < .5 && !lo[0] ? 0 : 1) + (y - b) * (y - b) + (z - c) * (z - c)) * h;
      var i = Math.round(a), j = Math.round(b), l = Math.round(c), o = i + nx * (j + ny * l); if (V[o] > .06) { // far away: a quick answer will do
        i = a | 0; j = b | 0; l = c | 0; a -= i; b -= j; c -= l; o = i + nx * (j + ny * l); var p = o + nx * ny;
        return out + ((V[o] * (1 - a) + V[o + 1] * a) * (1 - b) + (V[o + nx] * (1 - a) + V[o + nx + 1] * a) * b) * (1 - c) + ((V[p] * (1 - a) + V[p + 1] * a) * (1 - b) + (V[p + nx] * (1 - a) + V[p + nx + 1] * a) * b) * c;
      }
      a -= i; b -= j; c -= l; var a0 = .5 * (.5 - a) * (.5 - a), a2 = .5 * (.5 + a) * (.5 + a), a1 = 1 - a0 - a2, b0 = .5 * (.5 - b) * (.5 - b), b2 = .5 * (.5 + b) * (.5 + b), b1 = 1 - b0 - b2, c0 = .5 * (.5 - c) * (.5 - c), c2 = .5 * (.5 + c) * (.5 + c), sum = 0, q, w, r, e;
      for (q = -1; q < 2; q++) { w = q < 0 ? c0 : q ? c2 : 1 - c0 - c2; r = o + q * nx * ny; e = i ? 1 : -1; // the middle of the body mirrors itself
        sum += w * (b0 * (a0 * V[r - nx - e] + a1 * V[r - nx] + a2 * V[r - nx + 1]) + b1 * (a0 * V[r - e] + a1 * V[r] + a2 * V[r + 1]) + b2 * (a0 * V[r + nx - e] + a1 * V[r + nx] + a2 * V[r + nx + 1])); }
      return sum + out;
    };
  });
  return F;
})();
`); console.log("figure.js", Math.round(fs.statSync("myvers/figure.js").size / 1024) + " KB");
