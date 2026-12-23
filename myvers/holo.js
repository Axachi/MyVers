/* The MyVers hologram: a small WebGL2 drawing of your suit or your ship for the second screen.
   Every shape is our own and is made here from simple formulas when the page opens: no game models, no libraries.
     MVHolo.show(element, state)   draw into this element (one drawing at a time)
     MVHolo.stop()                 stop and take it off the page
   state: { kind: "suit" | "fighter" | "hornet" | "heavy" | "hauler" | "capital" | "rover" | "bike" | "mech", tint, bad, warn, accent: "#rrggbb", light: true on a light page,
            gear: {torso, arms, legs, pack, gun1, gun2, sidearm, hand: true/false, helmet: "head"|"left"|"hand"|"hook"|"off"},
            wear: {suit, torso, arms, legs, pack, helmet: "class name|shop name"} picks the armor shapes in suits.js, name: "Drake Cutlass Black" the hull in hulls.js,
            photo: a turning set of pictures of your own armor made by tools/suit-scan.py (one entry of models/suits/index.json), drawn in place of our own shapes,
            faces: [front, back, left, right] in % or null, faceCol: ["#rrggbb"], hdg, vs, speed, boost, gear3: 0..1, quantum, alert } */
(function () {
  "use strict";
  var W = window, FPS = 30;

  // ---------- vectors and matrices (column major, as WebGL wants them)
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  function id() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function move(x, y, z) { var m = id(); m[12] = x; m[13] = y; m[14] = z; return m; }
  function size(s) { var m = id(); m[0] = m[5] = m[10] = s; return m; }
  function rx(a) { var m = id(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }
  function ry(a) { var m = id(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }
  function rz(a) { var m = id(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; }
  function chain() { var m = arguments[0]; for (var i = 1; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }
  function persp(fov, asp, n, f) { var t = 1 / Math.tan(fov / 2), m = new Float32Array(16); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; }

  // ---------- shapes by distance formula: how far a point is from the surface (below 0 is inside)
  function ell(x, y, z, cx, cy, cz, a, b, c) { x -= cx; y -= cy; z -= cz; var k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; }
  function limb(x, y, z, a, b, r1, r2) { var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r1 - (r2 - r1) * t; }
  function box(x, y, z, cx, cy, cz, a, b, c, r) { x = Math.abs(x - cx) - a + r; y = Math.abs(y - cy) - b + r; z = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; }
  function mix(a, b, k) { var h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; } // melt two shapes together
  function groove(d, slab, depth) { return Math.max(d, -Math.max(slab, -(d + depth))); } // a panel line cut into the surface
  function range(v, lo, hi) { return Math.max(lo - v, v - hi); }

  // the body, 1.8 m tall, facing +z, feet at 0. Left and right are the same, so x is always positive here
  var SH = [.185, 1.445, -.012], EL = [.262, 1.165, -.03], WR = [.298, .925, .04], HIP = [.092, .93, 0], KN = [.122, .5, .02], AN = [.142, .095, -.022];
  function trunk(x, y, z) {
    var d = ell(x, y, z, 0, 1.33, -.008, .163, .19, .108);
    d = mix(d, ell(x, y, z, 0, 1.13, -.002, .132, .17, .094), .08);
    d = mix(d, ell(x, y, z, 0, .97, -.006, .148, .1, .102), .07);
    d = mix(d, limb(x, y, z, [.03, 1.47, -.02], [.165, 1.445, -.015], .054, .052), .05);
    d = mix(d, box(x, y, z, .05, 1.375, .05, .07, .055, .045, .03), .05);
    return mix(d, ell(x, y, z, .062, .93, -.05, .078, .08, .062), .05);
  }
  function neckHead(x, y, z) {
    var d = limb(x, y, z, [0, 1.47, -.022], [0, 1.6, -.002], .058, .05);
    var h = mix(ell(x, y, z, 0, 1.7, -.004, .077, .1, .096), ell(x, y, z, 0, 1.632, .034, .05, .05, .054), .05);
    h = mix(h, ell(x, y, z, 0, 1.672, .092, .012, .024, .016), .02);
    return mix(d, h, .03);
  }
  function arm(x, y, z) {
    var d = mix(ell(x, y, z, SH[0] + .008, SH[1] - .012, SH[2], .062, .072, .064), limb(x, y, z, SH, EL, .05, .039), .04);
    d = mix(d, ell(x, y, z, .222, 1.32, .012, .043, .085, .046), .03);
    d = mix(d, limb(x, y, z, EL, WR, .042, .027), .03);
    d = mix(d, ell(x, y, z, .276, 1.1, -.012, .043, .075, .045), .03);
    if (y > .96) return d; // the hand is further down
    d = mix(d, box(x, y, z, .303, .862, .058, .017, .047, .036, .014), .025);
    // a relaxed hand: four fingers side by side, curled a little, and the thumb in front
    for (var i = 0; i < 4; i++) { var fz = .032 + i * .0175, fl = i === 0 ? .012 : i === 3 ? .006 : 0; d = mix(d, limb(x, y, z, [.304, .825, fz], [.302, .79, fz + .004], .0105, .01), .008); d = mix(d, limb(x, y, z, [.302, .79, fz + .004], [.284, .755 + fl, fz + .008], .01, .0085), .006); }
    return mix(d, mix(limb(x, y, z, [.297, .885, .085], [.286, .845, .106], .013, .011), limb(x, y, z, [.286, .845, .106], [.279, .812, .108], .011, .009), .01), .015);
  }
  function leg(x, y, z) {
    var d = limb(x, y, z, HIP, KN, .087, .052);
    d = mix(d, ell(x, y, z, .112, .73, .018, .074, .17, .074), .04);
    d = mix(d, limb(x, y, z, KN, AN, .052, .034), .04);
    d = mix(d, ell(x, y, z, .132, .365, -.03, .052, .115, .053), .035);
    d = mix(d, limb(x, y, z, [.146, .052, -.045], [.168, .04, .12], .046, .036), .04);
    return Math.max(d, .004 - y);
  }
  function body(x, y, z) { x = Math.abs(x); return Math.min(mix(mix(trunk(x, y, z), neckHead(x, y, z), .04), arm(x, y, z), .035), mix(trunk(x, y, z), leg(x, y, z), .04)); }

  function rifle(x, y, z) {
    var d = Math.min(box(x, y, z, 0, .02, .06, .021, .036, .2, .008), box(x, y, z, 0, .01, -.25, .017, .042, .1, .008), box(x, y, z, 0, .022, .33, .018, .024, .09, .006));
    d = Math.min(d, limb(x, y, z, [0, .025, .4], [0, .025, .56], .011, .011), limb(x, y, z, [0, .025, .53], [0, .025, .58], .017, .017), limb(x, y, z, [0, .082, -.02], [0, .082, .13], .019, .019), box(x, y, z, 0, .06, .05, .008, .02, .03, .003));
    d = Math.min(d, limb(x, y, z, [0, -.02, -.07], [0, -.1, -.1], .017, .016), box(x, y, z + y * .25, 0, -.075, .12, .013, .06, .028, .006)); return groove(d, range(z, .2, .208), .01);
  }
  function pistol(x, y, z) { return Math.min(box(x, y, z, 0, .032, .05, .014, .02, .1, .006), limb(x, y, z, [0, .01, -.015], [0, -.075, -.038], .017, .016), box(x, y, z, 0, .008, .035, .007, .02, .03, .004)); }

  // turn a distance formula into a mesh ("surface nets"): one point in every cell the surface passes through
  function net(f, lo, hi, h) {
    var nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, v = new Float32Array(nx * ny * nz), at = new Int32Array(nx * ny * nz).fill(-1), i, j, k, n = 0, sy = nx, sz = nx * ny;
    // blocks far from the surface are filled with one value, which saves most of the work
    var B = 4, far = h * B * .866 * 1.4, bi, bj, bk;
    for (bk = 0; bk < nz; bk += B) for (bj = 0; bj < ny; bj += B) for (bi = 0; bi < nx; bi += B) {
      var c0 = f(lo[0] + (bi + 1.5) * h, lo[1] + (bj + 1.5) * h, lo[2] + (bk + 1.5) * h), skip = Math.abs(c0) > far;
      for (k = bk; k < Math.min(nz, bk + B); k++) for (j = bj; j < Math.min(ny, bj + B); j++) for (i = bi; i < Math.min(nx, bi + B); i++) v[i + j * sy + k * sz] = skip ? c0 : f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    }
    var pos = [], nor = [], tri = [], C = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (k = 0; k < nz - 1; k++) for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
      var o = i + j * sy + k * sz, m = 0, c, e; for (c = 0; c < 8; c++) if (v[o + C[c]] < 0) m |= 1 << c;
      if (m === 0 || m === 255) continue;
      var px = 0, py = 0, pz = 0, cnt = 0;
      for (e = 0; e < 12; e++) { var a = E[e][0], b = E[e][1]; if (((m >> a) & 1) === ((m >> b) & 1)) continue; var va = v[o + C[a]], t = va / (va - v[o + C[b]]);
        px += (a & 1) + t * ((b & 1) - (a & 1)); py += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); pz += (a >> 2) + t * ((b >> 2) - (a >> 2)); cnt++; }
      px = lo[0] + (i + px / cnt) * h; py = lo[1] + (j + py / cnt) * h; pz = lo[2] + (k + pz / cnt) * h;
      at[o] = pos.length / 3; var q = h * .35, f1 = f(px + q, py - q, pz - q), f2 = f(px - q, py - q, pz + q), f3 = f(px - q, py + q, pz - q), f4 = f(px + q, py + q, pz + q), g = norm([f1 - f2 - f3 + f4, f3 + f4 - f1 - f2, f2 + f4 - f1 - f3]), off = Math.max(-h * .5, Math.min(h * .5, (f1 + f2 + f3 + f4) / 4)); pos.push(px - g[0] * off, py - g[1] * off, pz - g[2] * off); nor.push(g[0], g[1], g[2]);
    }
    function quad(a, b, c, d, flip) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, b, c, d); else tri.push(a, b, c, b, d, c); }
    for (k = 1; k < nz - 1; k++) for (j = 1; j < ny - 1; j++) for (i = 1; i < nx - 1; i++) {
      var p = i + j * sy + k * sz, s0 = v[p] < 0;
      if (s0 !== v[p + 1] < 0) quad(at[p - sy - sz], at[p - sz], at[p - sy], at[p], !s0);
      if (s0 !== v[p + sy] < 0) quad(at[p - 1 - sz], at[p - sz], at[p - 1], at[p], s0);
      if (s0 !== v[p + sz] < 0) quad(at[p - 1 - sy], at[p - sy], at[p - 1], at[p], !s0);
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(tri) };
  }

  // ---------- the ship: rings of points joined into hulls. Nose towards +z, about 2 long
  function Hull() { this.t = []; this.l = []; }
  Hull.prototype.quad = function (a, b, c, d) { this.t.push([a, b, c], [a, c, d]); };
  Hull.prototype.rings = function (R, capA, capB) {
    var n = R[0].length, i, j, me = this;
    for (i = 0; i < R.length - 1; i++) for (j = 0; j < n; j++) this.quad(R[i][j], R[i][(j + 1) % n], R[i + 1][(j + 1) % n], R[i + 1][j]);
    function cap(r, flip) { var c = [0, 0, 0]; r.forEach(function (p) { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; }); for (var k = 0; k < n; k++) me.t.push(flip ? [c, r[(k + 1) % n], r[k]] : [c, r[k], r[(k + 1) % n]]); }
    if (capA !== false) cap(R[0], true); if (capB !== false) cap(R[R.length - 1], false); return this;
  };
  Hull.prototype.line = function (pts, close) { for (var i = 0; i < pts.length - (close ? 0 : 1); i++) this.l.push(pts[i], pts[(i + 1) % pts.length]); return this; };
  // a tube with a squared-off oval section: [z, middle y, half width, up, down, squareness]
  function tube(S, x0, n) { n = n || 28; return S.map(function (s) { var r = []; for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), e = 2 / s[5]; r.push([(x0 || 0) + Math.sign(c) * Math.pow(Math.abs(c), e) * s[2], s[1] + Math.sign(q) * Math.pow(Math.abs(q), e) * (q > 0 ? s[3] : s[4]), s[0]]); } return r; }); }
  // a wing: diamond sections from root to tip, each [x, y, front z, back z, thickness], thickness along up
  function wing(S, up) { up = up || [0, 1, 0]; return S.map(function (s) { var L = s[2] - s[3], t = s[4]; function p(z, k) { return [s[0] + up[0] * k * t, s[1] + up[1] * k * t, z]; } return [p(s[2], 0), p(s[2] - L * .3, 1), p(s[2] - L * .72, .8), p(s[3], 0), p(s[2] - L * .72, -.8), p(s[2] - L * .3, -1)]; }); }
  function flipX(R) { return R.map(function (r) { return r.map(function (p) { return [-p[0], p[1], p[2]]; }).reverse(); }); }
  function finish(h, deg) { // smooth where the surface bends gently, hard where it folds; the folds become the drawn lines
    var key = function (p) { return Math.round(p[0] * 4e3) + "," + Math.round(p[1] * 4e3) + "," + Math.round(p[2] * 4e3); }, V = {}, F = [], E = {}, cos = Math.cos((deg || 32) * Math.PI / 180), pos = [], nor = [], lines = h.l.slice();
    h.t.forEach(function (t) { var n = cross(sub(t[1], t[0]), sub(t[2], t[0])), a = Math.hypot(n[0], n[1], n[2]); if (a < 1e-9) return; F.push({ t: t, n: norm(n), w: n }); });
    F.forEach(function (f) { f.k = f.t.map(key); f.k.forEach(function (k) { (V[k] = V[k] || []).push(f); }); for (var i = 0; i < 3; i++) { var a = f.k[i], b = f.k[(i + 1) % 3], e = a < b ? a + "|" + b : b + "|" + a; (E[e] = E[e] || { p: [f.t[i], f.t[(i + 1) % 3]], f: [] }).f.push(f); } });
    F.forEach(function (f) { f.k.forEach(function (k, i) { var s = [0, 0, 0]; V[k].forEach(function (g) { if (dot(g.n, f.n) > cos) { s[0] += g.w[0]; s[1] += g.w[1]; s[2] += g.w[2]; } }); s = norm(s); pos.push(f.t[i][0], f.t[i][1], f.t[i][2]); nor.push(s[0], s[1], s[2]); }); });
    Object.keys(E).forEach(function (k) { var e = E[k]; if (e.f.length === 2 && dot(e.f[0].n, e.f[1].n) < cos) lines.push(e.p[0], e.p[1]); });
    var l = new Float32Array(lines.length * 3); lines.forEach(function (p, i) { l[i * 3] = p[0]; l[i * 3 + 1] = p[1]; l[i * 3 + 2] = p[2]; });
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), line: l };
  }
  function both(h, R, a, b) { h.rings(R, a, b); h.rings(flipX(R), b, a); }
  function fighter() {
    var h = new Hull(), F = [[1.02, -.028, .004, .004, .004, 2], [.9, -.026, .024, .02, .017, 2.2], [.72, -.018, .046, .037, .032, 2.5], [.5, -.006, .066, .052, .045, 2.8], [.25, .004, .086, .066, .055, 3], [.02, .008, .108, .076, .062, 3.2], [-.25, .01, .122, .08, .066, 3.4], [-.5, .01, .112, .074, .06, 3.2], [-.74, .01, .078, .052, .044, 2.8], [-.86, .012, .034, .03, .026, 2.4]];
    var R = tube(F); h.rings(R); [2, 4, 6, 7].forEach(function (i) { h.line(R[i], true); });
    // canopy
    var C = tube([[.62, .03, .006, .006, .02, 2], [.54, .036, .03, .036, .03, 2], [.42, .044, .042, .058, .03, 2], [.28, .052, .046, .062, .03, 2], [.12, .058, .038, .046, .03, 2], [-.06, .064, .012, .018, .02, 2]], 0, 20); var g = new Hull(); g.rings(C); g.line(C[2], true); g.line(C[3], true);
    // engine housings with intakes
    var N = tube([[.2, .004, .036, .044, .046, 5], [.17, .004, .05, .056, .058, 5], [-.1, .008, .058, .062, .06, 4.5], [-.45, .012, .06, .064, .06, 4], [-.72, .014, .054, .056, .054, 3], [-.88, .014, .044, .044, .044, 2.2]], .168, 24); both(h, N, false, false); h.line(N[2], true).line(flipX(N)[2], true).line(N[4], true).line(flipX(N)[4], true);
    var I = tube([[.2, .004, .036, .044, .046, 5], [.06, .004, .03, .036, .038, 5]], .168, 24).map(function (r) { return r.slice().reverse(); }); both(h, I, false, false);
    // main wings, swept, with a kink; tip rails with guns; canards; two canted tail fins; belly fins
    var A = wing([[.19, -.002, .14, -.58, .02], [.42, -.014, -.1, -.6, .014], [.74, -.034, -.36, -.64, .007]]); both(h, A);
    both(h, tube([[-.12, -.036, .004, .004, .004, 2], [-.2, -.036, .013, .013, .013, 2], [-.62, -.036, .015, .015, .015, 2], [-.72, -.036, .006, .006, .006, 2]], .75, 10));
    both(h, tube([[.36, -.04, .005, .005, .005, 2], [.06, -.04, .006, .006, .006, 2], [.04, -.04, .014, .014, .014, 2], [-.3, -.036, .016, .016, .016, 2], [-.4, -.036, .005, .005, .005, 2]], .44, 10));
    both(h, wing([[.05, -.018, .66, .5, .008], [.2, -.03, .53, .455, .004]]));
    both(h, wing([[.19, .055, -.42, -.84, .014], [.285, .3, -.72, -.94, .005]], [.93, -.36, 0])); both(h, wing([[.19, -.04, -.55, -.82, .01], [.27, -.13, -.7, -.85, .005]], [.75, .66, 0]));
    // panel lines on the wings
    [1, -1].forEach(function (s) { h.line([[s * .3, .012, .0], [s * .3, .012, -.57]]).line([[s * .24, .014, -.44], [s * .66, -.02, -.52]]); });
    return done(h, g, legs([[0, .52, -.12], [.15, -.3, -.12], [-.15, -.3, -.12]]), [[.168, .014, -.86, .043], [-.168, .014, -.86, .043]]);
  }
  // round engine glows [x, y, z, radius] and struts with a pad [x, z, y where they start]
  function done(h, g, l, G) { var o = []; G.forEach(function (e) { for (var i = 0; i < 20; i++) { var a = i / 20 * Math.PI * 2, b = (i + 1) / 20 * Math.PI * 2; o.push(e[0], e[1], e[2], e[0] + Math.cos(a) * e[3], e[1] + Math.sin(a) * e[3], e[2], e[0] + Math.cos(b) * e[3], e[1] + Math.sin(b) * e[3], e[2]); } }); return { hull: finish(h), glass: finish(g, 60), legs: l ? finish(l) : null, glow: new Float32Array(o) }; }
  function legs(P) { var L = new Hull(); P.forEach(function (p) { L.rings(tube([[p[1] + .012, p[2], .01, .06, .06, 2], [p[1] - .012, p[2], .01, .06, .06, 2]], p[0], 8)); L.rings(tube([[p[1] + .05, p[2] - .065, .024, .01, .01, 3], [p[1] - .05, p[2] - .065, .024, .01, .01, 3]], p[0], 8)); }); return L; }
  // a hull with cut-off corners: sections [z, middle y, half width, up, down, corner] from front to back
  function slab(S, x0) { x0 = x0 || 0; return S.map(function (s) { var w = s[2], u = s[3], d = s[4], c = Math.min(s[5] == null ? .02 : s[5], w * .95, u * .95 + .001, d * .95 + .001); return [[w, -d + c], [w, u - c], [w - c, u], [-w + c, u], [-w, u - c], [-w, -d + c], [-w + c, -d], [w - c, -d]].map(function (q) { return [x0 + q[0], s[1] + q[1], s[0]]; }); }); }
  function wheel(x, y, z, rad, wide) { function ring(k, q) { var o = []; for (var i = 0; i < 20; i++) { var a = i / 20 * Math.PI * 2; o.push([x + k, y + Math.sin(a) * q, z + Math.cos(a) * q]); } return o; } return [ring(-wide, rad * .5), ring(-wide, rad * .88), ring(-wide * .7, rad), ring(wide * .7, rad), ring(wide, rad * .88), ring(wide, rad * .5)]; }
  function dome(h, x, y, z, rad, k) { h.rings([[1, 0], [.95, .35], [.7, .72], [.3, .95]].map(function (q) { var o = []; for (var i = 0; i < 14; i++) { var a = i / 14 * Math.PI * 2; o.push([x + Math.cos(a) * rad * q[0], y + k * rad * .7 * q[1], z + Math.sin(a) * rad * q[0]]); } return o; })); }
  function gun(h, x, y, z, len, th) { th = th || .008; h.rings(tube([[z + len, y, th, th, th, 2], [z, y, th * 1.5, th * 1.5, th * 1.5, 2]], x, 8)); }

  // a Hornet type: blunt nose, box intakes, a round dome on its back, wide drooping wings, two raised tail booms with a crossbar, one engine
  function hornet() {
    var h = new Hull(), g = new Hull();
    var B = slab([[.98, -.03, .05, .02, .03, .01], [.86, -.03, .066, .045, .06, .015], [.62, -.02, .08, .075, .085, .02], [.4, -.01, .1, .095, .1, .025], [.12, -.005, .15, .095, .11, .035], [-.12, 0, .135, .09, .1, .035], [-.24, 0, .1, .07, .08, .03]]); h.rings(B); [1, 2, 3, 5].forEach(function (i) { h.line(B[i], true); });
    var C = slab([[.8, .015, .04, .006, .01, .003], [.68, .055, .05, .035, .02, .022], [.52, .085, .055, .045, .02, .026], [.4, .095, .05, .035, .02, .022]]); g.rings(C); g.line(C[1], true).line(C[2], true);
    // box intakes beside the cockpit: open in front, their outer side running back into the wing
    function shift(R, x) { return R.map(function (r, i) { return r.map(function (q) { return [q[0] + x[i], q[1], q[2]]; }); }); }
    var I = shift(slab([[.6, -.035, .07, .055, .06, .012], [.45, -.03, .1, .065, .065, .015], [.3, -.025, .11, .06, .06, .02], [.16, -.02, .08, .045, .045, .015]]), [.185, .22, .25, .23]); both(h, I, false, false); h.line(I[1], true).line(flipX(I)[1], true);
    var M = shift(slab([[.6, -.035, .07, .055, .06, .012], [.5, -.035, .05, .035, .04, .01]]), [.185, .19]).map(function (r) { return r.slice().reverse(); }); both(h, M, false, false);
    [-.06, -.035, -.01].forEach(function (y) { [1, -1].forEach(function (k) { h.line([[k * .125, y, .585], [k * .245, y, .585]]); }); });
    // the dome, with a step round its edge and slots in front
    function ring(r, y) { var o = []; for (var i = 0; i < 36; i++) { var a = i / 36 * Math.PI * 2; o.push([Math.cos(a) * r, y, .14 + Math.sin(a) * r]); } return o; }
    var D = [ring(.235, .03), ring(.27, .06), ring(.27, .095), ring(.235, .11), ring(.225, .14), ring(.17, .175), ring(.08, .192)]; h.rings(D); h.line(D[2], true).line(D[4], true);
    [1, -1].forEach(function (k) { for (var i = 0; i < 4; i++) h.line([[k * (.06 + i * .034), .165 - i * .008, .285 - i * .014], [k * (.075 + i * .034), .14 - i * .006, .335 - i * .022]]); h.line([[k * .1, .185, .2], [k * .1, .185, -.02]]); }); h.line([[-.1, .185, .06], [.1, .185, .06]]);
    // main wings, drooping, with a plate hanging from the tip and a gun under it; a smaller wing behind each
    both(h, wing([[.24, .02, .33, -.02, .026], [.5, .005, .26, .0, .018], [.91, -.05, .11, -.02, .008]])); both(h, wing([[.905, -.045, .11, -.02, .008], [.93, -.145, .06, -.03, .005]], [1, .25, 0]));
    both(h, tube([[.24, -.095, .006, .006, .006, 2], [.13, -.095, .007, .007, .007, 2], [.12, -.095, .014, .016, .016, 3], [-.02, -.09, .014, .016, .016, 3]], .79, 10));
    both(h, wing([[.22, .05, .08, -.14, .014], [.45, .055, -.01, -.13, .009], [.66, .055, -.1, -.145, .004]]));
    [1, -1].forEach(function (k) { h.line([[k * .5, .024, .24], [k * .5, .024, .01]]).line([[k * .3, .034, .12], [k * .84, -.03, .03]]); });
    // tail booms: tall slabs that rise toward the back, joined by the crossbar
    var T = shift(slab([[.0, .1, .03, .035, .05, .012], [-.12, .13, .036, .06, .085, .014], [-.4, .175, .032, .055, .07, .013], [-.72, .225, .026, .045, .05, .011], [-.88, .25, .018, .03, .025, .008], [-.94, .262, .008, .012, .01, .003]]), [.235, .255, .275, .295, .305, .31]); both(h, T); [1, 2, 3].forEach(function (i) { h.line(T[i], true).line(flipX(T)[i], true); });
    h.rings(wing([[-.285, .245, -.655, -.785, .013], [.285, .245, -.655, -.785, .013]])); [.16, -.16].forEach(function (x) { h.line([[x, .26, -.67], [x, .26, -.77]]); });
    // the engine between them
    var E = tube([[-.18, .0, .115, .1, .1, 2], [-.24, .0, .135, .125, .125, 2], [-.38, .0, .13, .12, .12, 2], [-.42, .0, .092, .088, .088, 2], [-.5, .0, .088, .084, .084, 2], [-.58, .0, .074, .072, .072, 2]], 0, 28); h.rings(E); [1, 2, 3, 4].forEach(function (i) { h.line(E[i], true); });
    both(h, tube([[-.06, .015, .012, .012, .012, 2], [-.14, .015, .042, .042, .042, 2], [-.3, .015, .042, .042, .042, 2], [-.38, .015, .014, .014, .014, 2]], .17, 14)); gun(h, .03, -.1, .7, .13, .006); gun(h, -.03, -.1, .7, .13, .006);
    return done(h, g, legs([[0, .62, -.1], [.2, -.02, -.09], [-.2, -.02, -.09]]), [[0, 0, -.585, .06]]);
  }

  // a multi-crew ship: long body, side pods with big engines, turrets above and below
  function heavy() {
    var h = new Hull(), g = new Hull(), R = slab([[.98, -.045, .035, .02, .02, .01], [.86, -.035, .085, .045, .04, .02], [.62, -.015, .125, .085, .065, .035], [.3, 0, .145, .105, .08, .04], [-.1, .005, .17, .12, .095, .045], [-.5, .01, .165, .115, .09, .045], [-.78, .015, .12, .085, .07, .03]]); h.rings(R); [2, 3, 4, 5].forEach(function (i) { h.line(R[i], true); });
    g.rings(slab([[.84, .012, .03, .006, .02, .004], [.7, .045, .066, .035, .03, .02], [.5, .075, .075, .042, .03, .02], [.34, .09, .05, .02, .03, .01]]));
    both(h, wing([[.13, .02, .3, -.5, .032], [.36, .035, .08, -.48, .026], [.5, .03, -.02, -.44, .02]]));
    var N = slab([[.2, .025, .045, .045, .05, .02], [.1, .025, .072, .075, .078, .03], [-.42, .025, .078, .08, .08, .03], [-.68, .025, .06, .06, .06, .025], [-.78, .025, .048, .048, .048, .02]], .54); both(h, N, false); [1, 2, 3].forEach(function (i) { h.line(N[i], true).line(flipX(N)[i], true); });
    both(h, wing([[.6, .04, -.1, -.5, .014], [.86, -.05, -.32, -.56, .006]])); both(h, wing([[.52, .1, -.42, -.76, .012], [.58, .3, -.68, -.9, .005]], [.97, -.24, 0]));
    dome(h, 0, .12, -.22, .07, 1); dome(h, 0, -.085, .1, .06, -1); [.022, -.022].forEach(function (x) { gun(h, x, .145, -.17, .22); gun(h, x, -.11, .14, .18); }); both(h, tube([[.62, -.07, .008, .008, .008, 2], [.24, -.07, .015, .015, .015, 2]], .16, 10));
    return done(h, g, legs([[0, .6, -.13], [.2, -.4, -.13], [-.2, -.4, -.13]]), [[.54, .025, -.785, .042], [-.54, .025, -.785, .042], [.06, .02, -.785, .034], [-.06, .02, -.785, .034]]);
  }
  // a cargo ship: a bridge in front, a spine with containers on both sides, engines at the back
  function hauler() {
    var h = new Hull(), g = new Hull(), B = slab([[.96, -.05, .06, .03, .03, .015], [.86, -.03, .13, .07, .055, .03], [.62, 0, .16, .115, .085, .04], [.46, .005, .13, .1, .085, .03]]); h.rings(B); h.line(B[1], true).line(B[2], true);
    g.rings(slab([[.87, .035, .05, .008, .02, .004], [.76, .068, .1, .036, .03, .02], [.62, .1, .1, .036, .03, .02], [.54, .115, .07, .008, .03, .006]]));
    var K = slab([[.48, .02, .055, .055, .055, .015], [-.52, .02, .055, .055, .055, .015]]); h.rings(K);
    [.3, .02, -.26].forEach(function (z) { [[.165, .1], [.165, -.095], [.37, .1], [.37, -.095]].forEach(function (c) { var w = .095, q = slab([[z + .125, c[1], w, .088, .088, .012], [z - .125, c[1], w, .088, .088, .012]], c[0]); both(h, q);
      [-.06, 0, .06].forEach(function (k) { h.line([[c[0] + w, c[1] - .075, z + k], [c[0] + w, c[1] + .075, z + k]]).line([[-c[0] - w, c[1] - .075, z + k], [-c[0] - w, c[1] + .075, z + k]]); if (c[1] > 0) h.line([[c[0] - .08, c[1] + .088, z + k], [c[0] + .08, c[1] + .088, z + k]]).line([[-c[0] + .08, c[1] + .088, z + k], [-c[0] - .08, c[1] + .088, z + k]]); }); }); });
    var E = slab([[-.42, .01, .2, .13, .12, .04], [-.52, .01, .3, .15, .14, .05], [-.76, .01, .28, .14, .13, .05], [-.84, .01, .22, .1, .1, .04]]); h.rings(E); h.line(E[1], true).line(E[2], true);
    var N = tube([[-.4, .02, .05, .06, .06, 4], [-.5, .02, .075, .085, .085, 4], [-.78, .02, .07, .08, .08, 3], [-.9, .02, .055, .06, .06, 2.4]], .4, 20); both(h, N); h.line(N[1], true).line(flipX(N)[1], true); dome(h, 0, .16, -.62, .06, 1); [.02, -.02].forEach(function (x) { gun(h, x, .182, -.58, .17); });
    return done(h, g, legs([[.09, .68, -.13], [-.09, .68, -.13], [.27, -.62, -.16], [-.27, -.62, -.16]]), [[.4, .02, -.905, .05], [-.4, .02, -.905, .05], [.1, .01, -.845, .055], [-.1, .01, -.845, .055]]);
  }
  // a capital ship: a long tapering hull with a stepped tower, hangar notches and rows of windows
  function capital() {
    var h = new Hull(), g = new Hull(), R = slab([[1.1, -.03, .02, .015, .015, .006], [.9, -.025, .07, .04, .035, .02], [.5, -.01, .115, .07, .065, .03], [.05, 0, .16, .085, .085, .035], [-.4, 0, .2, .095, .095, .04], [-.75, .005, .19, .09, .09, .04], [-.9, .005, .15, .07, .07, .03]]); h.rings(R); R.slice(1, 6).forEach(function (q) { h.line(q, true); });
    [[.56, .3, -.68, .075, .06], [.18, .11, -.62, .055, .11], [-.18, .1, -.52, .04, .155]].forEach(function (d, i) { var q = slab([[d[0], .075 + i * .045, d[1] * .3, .02, .03, .01], [d[0] - .14, .075 + i * .045, d[1] * .62, .035, .03, .015], [d[2], .075 + i * .045, d[1] * .62, .035, .03, .015], [d[2] - .06, .075 + i * .045, d[1] * .4, .015, .03, .01]]); h.rings(q); h.line(q[1], true); });
    g.rings(slab([[-.24, .215, .03, .01, .01, .004], [-.3, .222, .05, .022, .02, .008], [-.4, .222, .05, .022, .02, .008]]));
    both(h, slab([[.34, -.01, .02, .03, .03, .01], [.2, -.01, .05, .05, .05, .02], [-.6, -.01, .06, .06, .06, .02], [-.74, -.01, .035, .035, .035, .012]], .245)); both(h, wing([[.28, 0, -.3, -.78, .02], [.46, -.05, -.56, -.86, .008]])); both(h, wing([[.12, .08, -.55, -.88, .014], [.2, .27, -.78, -.98, .005]], [.92, -.38, 0]));
    [.075, .035, -.03].forEach(function (y, i) { [1, -1].forEach(function (sd) { for (var z = .4; z > -.62; z -= .05) { var w = .115 + (.5 - z) * .094; if (i < 2) h.l.push([sd * (w + .003), y - .035, z], [sd * (w + .001), y - .035, z - .022]); } }); });
    [[.085, .5], [.12, .12], [-.085, .5], [-.12, .12]].forEach(function (t) { dome(h, t[0], .06 + (t[1] < .3 ? .012 : 0), t[1], .03, 1); gun(h, t[0], .078, t[1] + .02, .1, .005); }); dome(h, 0, -.08, .2, .045, -1); gun(h, 0, -.1, .23, .14, .007);
    return done(h, g, legs([[0, .6, -.09], [.14, -.45, -.12], [-.14, -.45, -.12]]), [[.09, .03, -.905, .038], [-.09, .03, -.905, .038], [.09, -.035, -.905, .03], [-.09, -.035, -.905, .03], [0, 0, -.905, .036]]);
  }
  // a six-wheeled rover; its wheels stand on the floor
  function rover() {
    var h = new Hull(), g = new Hull(), R = slab([[.66, -.12, .17, .03, .05, .02], [.54, -.09, .235, .07, .08, .03], [.3, -.07, .25, .13, .1, .04], [.12, -.05, .25, .16, .12, .04], [-.48, -.05, .25, .16, .12, .04], [-.64, -.06, .225, .13, .1, .04]]); h.rings(R); [1, 2, 3, 4].forEach(function (i) { h.line(R[i], true); });
    g.rings(slab([[.52, -.015, .17, .01, .02, .006], [.3, .06, .185, .05, .04, .02], [.14, .1, .185, .05, .04, .02], [.06, .115, .16, .02, .04, .01]]));
    [.44, -.04, -.46].forEach(function (z) { var w = wheel(.305, -.215, z, .135, .052); both(h, w); h.line(w[1], true).line(w[4], true).line(flipX(w)[1], true).line(flipX(w)[4], true); both(h, slab([[z + .17, -.075, .05, .008, .008, .004], [z + .09, -.05, .055, .01, .01, .005], [z - .09, -.05, .055, .01, .01, .005], [z - .17, -.075, .05, .008, .008, .004]], .3)); });
    dome(h, 0, .11, -.22, .1, 1); [.03, -.03].forEach(function (x) { gun(h, x, .145, -.14, .34, .01); }); h.rings(slab([[-.4, .13, .16, .03, .03, .01], [-.58, .13, .16, .03, .03, .01]])); h.line([[.2, .1, -.55], [.2, .34, -.6]]);
    return done(h, g, null, [[.16, -.08, .612, .026], [-.16, -.08, .612, .026]]);
  }
  // a hoverbike: a slim body to sit on, with a lift pad in front and one behind
  function bike() {
    var h = new Hull(), g = new Hull(), R = slab([[.62, -.06, .025, .02, .02, .008], [.44, -.03, .06, .05, .045, .02], [.2, 0, .075, .075, .06, .025], [-.02, -.01, .06, .045, .06, .02], [-.3, 0, .065, .05, .06, .02], [-.5, .03, .05, .045, .05, .02], [-.66, .05, .025, .02, .02, .008]]); h.rings(R); h.line(R[1], true).line(R[2], true).line(R[4], true);
    [[.52, .105, .16], [-.5, .115, .17]].forEach(function (p) { [1, -1].forEach(function (sd) { var q = []; [[1, .02], [1, -.02], [.72, -.03], [.72, .03]].concat([[1, .02]]).forEach(function (k) { var o = []; for (var i = 0; i < 26; i++) { var a = i / 26 * Math.PI * 2; o.push([sd * (p[2] + .04) + Math.cos(a) * p[1] * k[0], -.075 + k[1], p[0] + Math.sin(a) * p[1] * 1.25 * k[0]]); } q.push(o); }); h.rings(q, false, false); h.line(q[0], true); for (var b = 0; b < 3; b++) { var a = b * 1.047 + .3; h.line([[sd * (p[2] + .04) + Math.cos(a) * p[1] * .72, -.075, p[0] + Math.sin(a) * p[1] * .9], [sd * (p[2] + .04) - Math.cos(a) * p[1] * .72, -.075, p[0] - Math.sin(a) * p[1] * .9]]); } });
      both(h, wing([[.03, -.05, p[0] + .05, p[0] - .06, .02], [p[2] - .03, -.075, p[0] + .035, p[0] - .045, .012]])); });
    g.rings(slab([[.4, .03, .03, .006, .02, .003], [.27, .1, .055, .03, .03, .012], [.2, .13, .045, .02, .05, .01]])); both(h, wing([[.04, .09, .2, .16, .01], [.16, .105, .16, .125, .009]])); both(h, slab([[.02, -.09, .03, .008, .008, .003], [-.16, -.1, .035, .01, .01, .004]], .1));
    [.035, -.035].forEach(function (x) { gun(h, x, -.08, .4, .25, .007); }); return done(h, g, null, [[0, .05, -.665, .026], [.2, -.075, -.66, .014], [-.2, -.075, -.66, .014]]);
  }
  // a walking power suit, standing on the floor
  function mech() {
    var h = new Hull(), g = new Hull(); function b(x, y, z, w, u, d, c) { var q = slab([[z + d, y, w * .86, u * .86, u * .86, c || .02], [z + d * .7, y, w, u, u, c || .02], [z - d * .7, y, w, u, u, c || .02], [z - d, y, w * .86, u * .86, u * .86, c || .02]], x); if (x) both(h, q); else h.rings(q); }
    b(0, .3, -.03, .2, .17, .15, .05); b(0, .1, -.03, .13, .05, .1); b(0, .32, -.23, .15, .14, .06); g.rings(slab([[.17, .33, .09, .06, .06, .03], [.13, .33, .13, .1, .1, .04], [.08, .33, .13, .1, .1, .04]]));
    b(.29, .38, -.02, .08, .075, .1, .03); b(.33, .2, .03, .05, .1, .055); b(.34, .03, .13, .06, .065, .15); gun(h, .34, .03, .26, .14, .022); gun(h, -.34, .03, .26, .14, .022); b(.14, -.02, 0, .065, .1, .08); b(.15, -.17, .03, .055, .06, .07); b(.15, -.27, -.02, .06, .06, .07); b(.15, -.335, .04, .08, .025, .14, .012);
    return done(h, g, null, [[.07, .34, -.295, .028], [-.07, .34, -.295, .028]]);
  }

  // a hull from hulls.js: runs its recipe, then scales it to fit
  function recipe(fn) {
    var h = new Hull(), g = new Hull(), G = [], stand = false, q;
    function put(R, x, to, a, b) { if (x) both(to || h, R, a, b); else (to || h).rings(R, a, b); return R; }
    function edges(R, x) { for (var i = 1; i < R.length - 1; i++) { h.line(R[i], true); if (x) h.line(flipX(R)[i], true); } }
    function moved(R, S, k, x) { return R.map(function (ring, i) { var d = x + (S[i][k] || 0); return d ? ring.map(function (p) { return [p[0] + d, p[1], p[2]]; }) : ring; }); }
    function hullOf(S, x) { return moved(slab(S.map(function (s) { return [s[0], s[1], s[2], s[3], s[4], s[5] || Math.min(s[2], s[3], s[4]) * .4]; })), S, 6, x || 0); }
    function round(S, x) { return moved(tube(S.map(function (s) { return [s[0], s[1], s[2], s[3], s[4] == null ? s[3] : s[4], 2.2]; }), 0, 20), S, 5, x || 0); }
    function blade(S) { var a = S[0], b = S[S.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return wing(S, [-dy / l, dx / l, 0]); }
    function sides(x, f) { f(x); if (x) f(-x); }
    q = {
      b: function (x, S) { edges(put(hullOf(S, x), x), x); return q; }, t: function (x, S) { edges(put(round(S, x), x), x); return q; },
      w: function (S) { both(h, blade(S)); return q; }, f: function (S) { h.rings(blade(S)); return q; },
      c: function (S, x) { var R = put(hullOf(S.map(function (s) { return s.slice(0, 5); }), x), x, g); for (var i = 1; i < R.length - 1; i++) { g.line(R[i], true); if (x) g.line(flipX(R)[i], true); } return q; },
      n: function (x, y, a, b, r) { var l = a - b; q.t(x, [[a, y, r * .8, r * .8], [a - l * .15, y, r, r], [a - l * .7, y, r, r], [b, y, r * .78, r * .78]]); return q.e(x, y, b - .4, r * .66); },
      e: function (x, y, z, r) { sides(x, function (k) { G.push([k, y, z, r]); }); return q; },
      x: function (x, y, z, a, b, c) { var k = Math.min(a, b, c) * .2; put(hullOf([[z + c, y, a, b, b, k], [z - c, y, a, b, b, k]], x), x); return q; },
      d: function (x, y, z, r, k) { sides(x, function (v) { dome(h, v, y, z, r, k || 1); }); return q; },
      g: function (x, y, z, l, t) { t = t || 1; sides(x, function (v) { h.rings(tube([[z + l, y, t, t, t, 2], [z, y, t * 1.5, t * 1.5, t * 1.5, 2]], v, 8)); }); return q; },
      o: function (x, y, z, r, w) { var R = wheel(x, y, z, r, w); put(R, x); h.line(R[1], true).line(R[4], true); if (x) h.line(flipX(R)[1], true).line(flipX(R)[4], true); return q; },
      p: function (x, y, z, r) { sides(x, function (v) { var R = [[1, .12], [1, -.12], [.72, -.18], [.72, .18], [1, .12]].map(function (k) { var o = []; for (var i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2; o.push([v + Math.cos(a) * r * k[0], y + r * k[1], z + Math.sin(a) * r * k[0]]); } return o; }); h.rings(R, false, false); h.line(R[0], true); for (var b = 0; b < 3; b++) { var a = b * 1.047 + .3, c = Math.cos(a) * r * .72, d = Math.sin(a) * r * .72; h.line([[v + c, y, z + d], [v - c, y, z - d]]); } }); return q; },
      l: function (P) { h.line(P); h.line(P.map(function (p) { return [-p[0], p[1], p[2]]; })); return q; }, land: function () { stand = true; return q; }
    };
    fn(q);
    var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], all = [h, g];
    all.forEach(function (o) { o.t.forEach(function (t) { t.forEach(function (p) { for (var i = 0; i < 3; i++) { if (p[i] < lo[i]) lo[i] = p[i]; if (p[i] > hi[i]) hi[i] = p[i]; } }); }); });
    var mid = (lo[2] + hi[2]) / 2, far = .01; all.forEach(function (o) { o.t.forEach(function (t) { t.forEach(function (p) { far = Math.max(far, Math.hypot(p[0], p[2] - mid)); }); }); }); // a wide ship keeps its corners inside the panel when it turns
    var k = (stand ? .87 : 1) * Math.min(1.96 / (hi[2] - lo[2]), .96 / Math.max(hi[0], .01), (stand ? .95 : .84) / (hi[1] - lo[1]), 1.02 / far), cz = mid, low = stand ? -.35 : Math.max(-.33, -(hi[1] - lo[1]) * k / 2 - .02), dy = low - lo[1] * k;
    function fit(p) { return [p[0] * k, p[1] * k + dy, (p[2] - cz) * k]; }
    all.forEach(function (o) { o.t = o.t.map(function (t) { return t.map(fit); }); o.l = o.l.map(fit); });
    G = G.map(function (e) { var p = fit(e); return [p[0], p[1], p[2], e[3] * k]; });
    var feet = null; if (!stand) { feet = [[0, .5], [.14, -.32], [-.14, -.32]].map(function (f) { var y = 0; h.t.forEach(function (t) { t.forEach(function (p) { if (Math.abs(p[0] - f[0]) < .12 && Math.abs(p[2] - f[1]) < .2 && p[1] < y) y = p[1]; }); }); return [f[0], f[1], y - .015]; }); }
    if (!g.t.length) g.rings(tube([[.01, 0, .001, .001, .001, 2], [0, 0, .001, .001, .001, 2]], 0, 4));
    if (!G.length) G.push([0, 0, 0, .0001]);
    var o = done(h, g, feet && legs(feet), G); o.stand = stand; return o;
  }
  // real ship models, only when you put them in myvers/models/ yourself (tools/ship-model.py makes them): name of the ship -> [file, 1 when it stands on the floor, turn]
  function plain(n) { return String(n || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  var found = {};
  function realOf(S) { // a special edition we do not know gets the model of the ship its name starts with
    var R = W.MVModels, n = S.name; if (!R || !n) return null; if (found.of !== R) found = { of: R }; if (found[n] !== undefined) return found[n]; var p = plain(n), b = "";
    if (!R[p]) for (var k in R) if (k.length > 8 && k.length > b.length && p.indexOf(k) === 0) b = k; return found[n] = R[p] || R[b] || null;
  }
  function hullKey(S) { var r = realOf(S); if (r && M["real:" + r[0]] !== false) return "real:" + r[0]; var H = window.MVHulls, k = H && S.name ? H.find(S.name) : ""; return k ? "hull:" + k : "ship:" + S.kind; }

  // ---------- WebGL
  var gl, cv, P = {}, M = {}, box0 = null, S = null, raf = 0, last = 0, T0 = 0, dead = false, fb = null, ed = null, drag = { yaw: 0, on: false, at: 0 }, amt = {}, view = { yaw: 0, bank: 0, pitch: 0, warp: 0, hdg: null, turn: 0 }, hit = [0, 0, 0, 0], wasFaces = null;
  var MESH_V = "layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform mat4 vp, m; uniform vec3 eye; uniform vec4 mo; uniform vec2 yw; uniform float gl0; out vec3 N, V, W; float hs(float n){ return fract(sin(n*12.9898)*43758.5453); }" +
    // the figure is alive: mo = time, on, where the head looks, how deep it breathes. Everything it wears and carries moves with it
    " vec3 ty(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, c*v.z - s*v.x); } void main(){ vec4 w = m * vec4(p,1.); N = mat3(m) * n; if (mo.y > 0.) { float c = yw.x, s = yw.y, t = mo.x; vec3 q = vec3(c*w.x - s*w.z, w.y, s*w.x + c*w.z), k = vec3(c*N.x - s*N.z, N.y, s*N.x + c*N.z);" +
    " float br = sin(t*1.55)*mo.w, up = smoothstep(.9,1.3,q.y), ch = up*(1. - smoothstep(1.45,1.56,q.y)), ar = smoothstep(.19,.27,abs(q.x))*(1. - smoothstep(1.2,1.42,q.y))*smoothstep(.45,.75,q.y), hd = smoothstep(1.5,1.6,q.y), sd = sign(q.x);" +
    " q.z *= 1. + .028*br*ch; q.x *= 1. + .012*br*ch*(1. - ar); q.y += .0045*br*smoothstep(1.2,1.42,q.y); float d = 1.42 - q.y; q.z += ar*d*(.045*sin(t*.8 + sd*.7) + .02*sin(t*1.7 + sd*2.)); q.x += ar*d*sd*(.02 + .02*sin(t*.63 + sd));" +
    " float tw = up*.07*sin(t*.42); q = ty(q, tw); k = ty(k, tw); q = ty(q, hd*mo.z); k = ty(k, hd*mo.z); float sh = smoothstep(.08,.95,q.y); q.x += .017*sin(t*.42)*sh; q.y -= .003*(1. - cos(t*.84))*sh;" +
    " w.xyz = vec3(c*q.x + s*q.z, q.y, c*q.z - s*q.x); N = vec3(c*k.x + s*k.z, k.y, c*k.z - s*k.x); } W = w.xyz; V = eye - w.xyz; gl_Position = vp * w;" +
    // now and then the picture slips sideways for a moment, like a real projection
    " if (gl0 > 0.) { float i = floor(mo.x*18.), y0 = .15 + 1.5*hs(floor(mo.x/7.) + 3.); gl_Position.x += gl_Position.w*gl0*(hs(i) - .35)*.05*step(abs(W.y - y0), .03 + .07*hs(i + 9.)); } }";
  // every colour is written as (colour * strength, strength) and added up; the last step turns that into a see-through picture
  var MESH_F = "in vec3 N, V, W; uniform vec3 col; uniform vec4 k; uniform float t, sweep, lines, form; out vec4 o; void main(){ vec3 n = normalize(N), v = normalize(V); float f = abs(dot(n,v)), rim = pow(1.-f, k.z);" +
    " float sc = mix(.14, .27, form), scan = 1. - sc + sc * sin(W.y * lines - t * 3.); float d = W.y - sweep, band = exp(-d*d*420.) + .35 * smoothstep(-.35,0.,d) * step(d,0.); float lit = .5 + .5 * dot(n, normalize(vec3(.35,.8,.5)));" +
    " float sd = max(dot(n, normalize(vec3(-.8,.25,.35))), 0.), lo = max(-n.y, 0.) * .5 + smoothstep(.8, 0., W.y) * .3; float a = (k.x * mix(.55 + .75*lit, .02 + 1.75*lit*lit*lit, form) + form * step(.02, k.y) * (.62*sd*sd*sd + .1*lo) + k.y * rim) * scan * (1. - form*.12*step(.93, fract(sin(floor(t*12.))*437.5))) + band * (.12 + .5*rim) * step(.02, k.y); a *= k.w; vec3 c = mix(col, vec3(1), clamp(rim*rim*.55 + band*.12, 0., .7)); o = vec4(c*a, a); }";
  // the figure: dark inside, a strong light from behind on one side, a weak one on the other, crisp scan lines
  var SUIT_F = "in vec3 N, V, W; uniform vec3 col; uniform vec4 k; uniform float t, sweep, lines; out vec4 o; void main(){ vec3 n = normalize(N), v = normalize(V); if (dot(n,v) < 0.) n = -n; float f = dot(n,v), rim = pow(1.-f, 3.);" +
    " float key = max(dot(n, normalize(vec3(.86,.3,.02))), 0.), side = max(dot(n, normalize(vec3(-.93,.12,.1))), 0.), front = max(dot(n, normalize(vec3(.42,.62,.66))), 0.);" +
    " float lit = .8*pow(key,1.9) + .3*pow(side,2.4) + .5*pow(front,3.) + .08*max(n.y,0.) + .05; float s = sin(W.y*lines - t*2.5), scan = mix(.84, 1., smoothstep(-.55,.25,s));" +
    " float d = W.y - sweep, band = exp(-d*d*900.) * .16 * step(.05, k.y); float a = (.035 + k.x*.35 + step(.05,k.y)*lit + k.y*.62*rim) * scan * (1. - .1*step(.94, fract(sin(floor(t*12.))*437.5))) + band; a *= k.w;" +
    " vec3 deep = mix(col*col, col, .35), c = mix(deep, col, smoothstep(.04,.4,a)); c = mix(c, vec3(1), smoothstep(.62,1.25,a)*.6); o = vec4(c*a, min(1., a + .1*k.w*step(.05,k.y))); }";
  // a real ship model: a solid, dark body with light from above and one side, so every panel shows
  var REAL_F = "in vec3 N, V, W; uniform vec3 col; uniform vec4 k; uniform float t, lines; out vec4 o; void main(){ vec3 n = normalize(N), v = normalize(V); if (dot(n,v) < 0.) n = -n; float f = dot(n,v), rim = pow(1.-f, 2.6);" +
    " float a = .12 + .62*pow(max(dot(n, normalize(vec3(.6,.7,.3))), 0.), 1.8) + .13*max(dot(n, normalize(vec3(-.9,.15,.4))), 0.) + .4*rim; a *= (.9 + .1*sin(W.y*lines - t*3.)) * k.w; vec3 c = mix(col*mix(.55, 1., smoothstep(.05,.5,a)), vec3(1), smoothstep(.6,1.2,a)*.5); o = vec4(c*a, min(1., a + .35*k.w)); }";
  // the suit's drawn lines: its directions and distances go into a picture of their own, and every sudden change there becomes a line
  var EDGE_F = "in vec3 N, V, W; uniform vec3 eye; uniform float id; out vec4 o; void main(){ vec3 n = normalize(N); if (dot(n,V) < 0.) n = -n; float d = clamp((length(V) - id) * .5 + .5, 0., 1.) * 255.; o = vec4(n.xz * .5 + .5, floor(d) / 255., fract(d)); }";
  var INK_F = "in vec2 u; uniform sampler2D s; uniform vec3 col; uniform vec2 d; uniform float a; out vec4 o; vec4 g(vec2 p){ vec4 c = texture(s, p); return vec4(c.xy * 2. - 1., (c.z * 255. + c.w) / 255. * 2., 0.); }" +
    " float e(vec2 p){ vec4 c = g(p), l = g(p - vec2(d.x,0.)), r = g(p + vec2(d.x,0.)), b = g(p - vec2(0.,d.y)), t = g(p + vec2(0.,d.y)); float n = max(length(l.xy - r.xy), length(b.xy - t.xy)), z = max(abs(l.z + r.z - 2.*c.z), abs(b.z + t.z - 2.*c.z)); return max(smoothstep(.42, 1.15, n) * .55, smoothstep(.014, .04, z) * .8); }" +
    " void main(){ vec2 h = d * .5; float i = (e(u + h*vec2(.5,.5)) + e(u + h*vec2(-.5,.5)) + e(u + h*vec2(.5,-.5)) + e(u + h*vec2(-.5,-.5))) * .25 * a; o = vec4(mix(col, vec3(1), .18) * i, i); }";
  var LINE_V = "layout(location=0) in vec3 p; uniform mat4 vp, m; void main(){ gl_Position = vp * m * vec4(p,1.); gl_Position.z -= .0006 * gl_Position.w; }";
  var FLAT_F = "uniform vec3 col; uniform float a; out vec4 o; void main(){ o = vec4(col*a, a); }";
  // your own armor from pictures: two neighbouring views, each moved part of the way to the other, so the turn is smooth. In a view red is
  // light and shadow, green the drawn lines, blue the distance to the outline
  var PHOTO_V = "uniform mat4 vp; uniform vec4 r; out vec2 u; out float y; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); u = vec2(q.x, 1. - q.y); y = mix(r.z, r.w, q.y); gl_Position = vp * vec4(mix(r.x, r.y, q.x), y, 0., 1.); }";
  var PHOTO_F = "in vec2 u; in float y; uniform sampler2D s, mv; uniform vec3 col; uniform vec4 g; uniform vec2 px; uniform float i, st, t, sweep, lines, light; out vec4 o;" +
    " vec2 cell(float n, vec2 p){ n = mod(n, g.z); p = clamp(p, 1.5/px, 1. - 1.5/px); return vec2((mod(n, g.x) + p.x) / g.x, (floor(n / g.x) + p.y) / g.y); }" +
    " void main(){ float n = floor(i), k = i - n; vec2 f = (texture(mv, cell(n, u)).rg * 255. - 128.) / g.w / px; vec3 v = mix(texture(s, cell(n, u - f*k)).rgb, texture(s, cell(n + 1., u + f*(1.-k))).rgb, k);" +
    " float d = (v.b*255. - 32.) / 4., w = fwidth(d) * .6 + .35, in1 = smoothstep(-w, w, d); if (in1 < .004) discard; float L = v.r, e = v.g, rim = exp(-max(d,0.)/2.6), soft = exp(-max(d,0.)/13.), a;" +
    " if (st < .5) a = .05 + .6*pow(L,1.5) + .5*e + .6*rim + .14*soft; else if (st < 1.5) a = .05 + .09*L + .3*e + .75*rim + .4*soft; else a = .02 + .95*clamp(e*1.5 - .12, 0., 1.) + .8*rim;" +
    " float b = y - sweep, scan = mix(.84, 1., smoothstep(-.55, .25, sin(y*lines - t*2.5))); a = a * scan * (1. - .1*step(.94, fract(sin(floor(t*12.))*437.5))) + exp(-b*b*900.) * .16; a = (a + light*.16) * in1;" +
    " vec3 c = mix(mix(col*col, col, .35), col, smoothstep(.04, .4, a)); c = mix(c, vec3(1), smoothstep(.7, 1.35, a) * .6); o = vec4(c*a, in1 * (st < .5 ? .85 : .45)); }";
  // the light ring on the floor
  var DISC_V = "uniform mat4 vp; uniform vec2 at; uniform float r; out vec2 q; void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; gl_Position = vp * vec4(q.x*r, at.x, q.y*r, 1.); }";
  var DISC_F = "in vec2 q; uniform vec3 col; uniform float t, mode; out vec4 o; float ring(float r, float w, float d){ return 1. - smoothstep(w, w + fwidth(d)*1.5, abs(d-r)); } void main(){ float d = length(q), a = atan(q.y,q.x) / 6.2831853 + .5; if (d > 1.) discard;" +
    " float i = .20 * pow(1.-d, 1.6); i += .5 * ring(.62,.004,d) + .22 * ring(.36,.002,d); float tick = step(.8, fract(a*72.)); i += .55 * tick * step(.9,d) * step(d,.945); i += .8 * step(.72, fract(a*6.)) * step(.955,d) * step(d,.985) * step(fract(a*36.),.9);" +
    " float s = fract(a*3. + t*.05); i += .85 * step(s,.34) * ring(.73,.009,d); s = fract(a*2. - t*.08); i += .5 * step(s,.18) * ring(.8,.004,d); s = fract(a + t*.1); i += .16 * smoothstep(.72,1.,s) * step(d,.62) * mode;" +
    " vec2 g = abs(fract(q*9.) - .5); i += .05 * (1.-d) * smoothstep(.47,.5,max(g.x,g.y)); o = vec4(col*i, i); }";
  // curved walls: the shield faces, and the light beam around the suit
  var WALL_V = "uniform mat4 vp; uniform vec4 g; uniform vec2 h; out vec2 q; void main(){ int i = gl_VertexID; float u = float(i >> 1) / 40., v = float(i & 1); float a = mix(g.x, g.y, u), r = mix(g.z, g.w, v); q = vec2(u, v); gl_Position = vp * vec4(sin(a)*r, mix(h.x,h.y,v), cos(a)*r, 1.); }";
  var WALL_F = "in vec2 q; uniform vec3 col; uniform vec4 k; uniform float t; out vec4 o; float hex(vec2 p){ p = abs(p); return max(p.x*.866 + p.y*.5, p.y); } void main(){ float i;" +
    " if (k.x < .5) { i = k.y * pow(1.-q.y, 1.7) * (.8 + .2*sin(q.y*90. - t*4.)); } else { vec2 p = vec2(q.x*k.z, q.y*4.2); vec2 r = vec2(1.732,1.), h = r*.5; vec2 a = mod(p,r)-h, b = mod(p-h,r)-h; vec2 c = dot(a,a) < dot(b,b) ? a : b; float e = smoothstep(.40,.49,hex(c.yx));" +
    " float ex = smoothstep(0.,.02,q.x)*smoothstep(1.,.98,q.x), edge = 1.-smoothstep(0.,.035,q.y), up = pow(1.-q.y,1.15); i = ex * (edge*.95 + up*(.10 + .42*e) * k.y + up * k.w * (.55 + .8*e)) * (.85 + .15*sin(q.y*60. - t*5.)); } o = vec4(col*i, i); }";
  // drifting specks, and the star streaks in quantum
  var DUST_V = "uniform mat4 vp; uniform float t, px; uniform vec3 s; out float b; float h(float n){ return fract(sin(n)*43758.5453); } void main(){ float i = float(gl_VertexID), a = h(i*1.7)*6.283, r = sqrt(h(i*3.1))*s.x, l = fract(h(i*7.7) + t*(.02 + .05*h(i*5.3))); b = sin(l*3.1416) * (.35 + .65*h(i*9.1)); gl_Position = vp * vec4(cos(a)*r, l*s.y + s.z, sin(a)*r, 1.); gl_PointSize = px * (.8 + 1.6*h(i*2.3)); }";
  var DUST_F = "in float b; uniform vec3 col; uniform float a; out vec4 o; void main(){ float d = length(gl_PointCoord-.5); float i = smoothstep(.5,.1,d)*b*a; o = vec4(col*i, i); }";
  var STAR_V = "uniform mat4 vp; uniform float t; out float b; float h(float n){ return fract(sin(n)*43758.5453); } void main(){ float i = float(gl_VertexID >> 1), e = float(gl_VertexID & 1), a = h(i*1.3)*6.283, r = .5 + 2.4*h(i*4.7), sp = 1.6 + 2.6*h(i*8.1), z = 4. - fract(h(i*2.9) + t*sp*.22)*9.; b = (1.-e) * smoothstep(-5.,-1.,z) * smoothstep(4.,2.6,z) * (.4 + .6*h(i*6.1)); gl_Position = vp * vec4(cos(a)*r, sin(a)*r*.7, z + e*(.5 + sp*.42), 1.); }";
  var STAR_F = "in float b; uniform vec3 col; uniform float a; out vec4 o; void main(){ float i = b*a; o = vec4(mix(col,vec3(1),.45)*i, i); }";
  var QUAD_V = "out vec2 u; void main(){ u = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(u*2.-1., 0., 1.); }";
  var BLUR_F = "in vec2 u; uniform sampler2D s; uniform vec2 d; out vec4 o; void main(){ o = texture(s,u)*.227; o += (texture(s,u+d*1.385)+texture(s,u-d*1.385))*.316; o += (texture(s,u+d*3.231)+texture(s,u-d*3.231))*.0703; }";
  var LAST_F = "in vec2 u; uniform sampler2D s, g; uniform float light, glow; out vec4 o; void main(){ vec4 c = texture(s,u) + texture(g,u)*glow; float a = clamp(c.a, 0., 1.); vec3 h = c.rgb / max(c.a, .001); vec3 r = mix(c.rgb, h*a, light); o = vec4(min(r, vec3(1)), max(a*mix(.8,1.,light), 0.)); o.rgb = mix(o.rgb, min(o.rgb, vec3(o.a)), light); }";

  function prog(v, f) {
    var p = gl.createProgram(), u = {}, n, i;
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    for (n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p: p, u: u };
  }
  function buf(kind, data) { var b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; }
  function up(m) {
    var o = { n: m.idx ? m.idx.length : m.pos.length / 3, idx: !!m.idx, va: gl.createVertexArray() }; gl.bindVertexArray(o.va);
    buf(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    if (m.nor) { buf(gl.ARRAY_BUFFER, m.nor); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); }
    if (m.idx) buf(gl.ELEMENT_ARRAY_BUFFER, m.idx); gl.bindVertexArray(null);
    if (m.line && m.line.length) o.line = up({ pos: m.line }); return o;
  }
  // a model file: points and directions as small whole numbers, triangles, and the edge lines. Scaled the way recipe() scales our own shapes
  function real(b, stand, spin) {
    var d = new DataView(b), n = d.getUint32(4, true), t = d.getUint32(8, true), l = d.getUint32(12, true); if (d.getUint32(0, true) !== 0x314d564d || b.byteLength !== 16 + n * 12 + t * 12 + l * 4) throw Error("not a ship model");
    var pos = new Int16Array(b, 16, n * 4), nor = new Int8Array(b, 16 + n * 8, n * 4), i, x, y, z, far = .01, hx = .01, lo = 9, hi = -9, zl = .01, U = 1 / 32767, c = Math.cos(spin || 0), s = Math.sin(spin || 0);
    for (i = 0; i < n * 4; i += 4) { x = pos[i] * U; y = pos[i + 1] * U; z = pos[i + 2] * U; far = Math.max(far, x * x + z * z); hx = Math.max(hx, Math.abs(c * x + s * z)); zl = Math.max(zl, Math.abs(c * z - s * x)); if (y < lo) lo = y; if (y > hi) hi = y; }
    var k = (stand ? .87 : 1) * Math.min(.98 / zl, .96 / hx, (stand ? .95 : .84) / (hi - lo), 1.02 / Math.sqrt(far)), dy = (stand ? -.35 : Math.max(-.33, -(hi - lo) * k / 2 - .02)) - lo * k;
    // how crowded the model is: many small parts would burn out to white, so their lines and surfaces shine less
    var tri = new Uint32Array(b, 16 + n * 12, t * 3), ln = new Uint32Array(b, 16 + n * 12 + t * 12, l), len = 0, area = 0, q = k * U, p, r, v, ux, uy, uz, vx, vy, vz;
    for (i = 0; i < l; i += 2) { p = ln[i] * 4; r = ln[i + 1] * 4; len += Math.hypot(pos[p] - pos[r], pos[p + 1] - pos[r + 1], pos[p + 2] - pos[r + 2]); }
    for (i = 0; i < t * 3; i += 3) { p = tri[i] * 4; r = tri[i + 1] * 4; v = tri[i + 2] * 4; ux = pos[r] - pos[p]; uy = pos[r + 1] - pos[p + 1]; uz = pos[r + 2] - pos[p + 2]; vx = pos[v] - pos[p]; vy = pos[v + 1] - pos[p + 1]; vz = pos[v + 2] - pos[p + 2]; area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; }
    var room = 8 * hx * zl * k * k; len *= q / room; area *= q * q / room;
    var o = { n: t * 3, idx: true, thin: Math.min(1, Math.pow(80 / len, .8)), thick: Math.min(1, Math.pow(1.5 / area, .8)), va: gl.createVertexArray(), edges: { n: l, va: gl.createVertexArray() } }, vb = [buf(gl.ARRAY_BUFFER, pos), buf(gl.ARRAY_BUFFER, nor)];
    [[o.va, tri], [o.edges.va, ln]].forEach(function (g) {
      gl.bindVertexArray(g[0]); gl.bindBuffer(gl.ARRAY_BUFFER, vb[0]); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 8, 0); gl.bindBuffer(gl.ARRAY_BUFFER, vb[1]); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0); vb.push(buf(gl.ELEMENT_ARRAY_BUFFER, g[1])); }); gl.bindVertexArray(null);
    return { real: true, at: performance.now(), free: function () { vb.forEach(function (x) { gl.deleteBuffer(x); }); gl.deleteVertexArray(o.va); gl.deleteVertexArray(o.edges.va); }, stand: !!stand, hull: o, fit: chain(move(0, dy, 0), ry(spin || 0), size(k)), glow: null };
  }
  // meshes are made one at a time, so the page never stalls for long
  var MAKE = {
    rifle: function () { return net(rifle, [-.04, -.16, -.37], [.04, .12, .62], .007); }, pistol: function () { return net(pistol, [-.035, -.11, -.08], [.035, .07, .17], .006); }
  };
  var A = null, worn = {}, SHIPS = { fighter: fighter, hornet: hornet, heavy: heavy, hauler: hauler, capital: capital, rover: rover, bike: bike, mech: mech }, making = false;
  // which armor meshes the worn things need. A part that was taken off keeps its shape while it fades
  function dress() {
    if (!A) A = W.MVSuits({ ell: ell, limb: limb, box: box, mix: mix, groove: groove, range: range, net: net, trunk: trunk, arm: arm, leg: leg, neckHead: neckHead, body: body });
    var g = S.gear || {}, n = S.wear || {}, all = A.whole(n.torso); worn.body = A.key("body", n.suit, (g.torso ? "t" : "") + (g.arms || all ? "a" : "") + (g.legs || all ? "l" : ""));
    ["torso", "arms", "legs", "pack"].forEach(function (k) { if (g[k] || (all && (k === "arms" || k === "legs"))) worn[k] = A.key(k, g[k] ? n[k] : n.torso); });
    worn.all = all; if (g.helmet && g.helmet !== "off") { worn.helmet = A.key("helmet", n.helmet); worn.visor = A.key("visor", n.helmet); }
    return [worn.body, worn.torso, worn.arms, worn.legs, worn.helmet, worn.visor, worn.pack, "rifle", "pistol"].filter(Boolean);
  }
  // the pictures of your armor: loaded once, the last set is kept. Until they are here, or when they are missing, our own shapes show
  var pic = null;
  function photo(e) {
    if (!e) return null; var k = e.id + "?" + e.v; if (pic && pic.k === k) return pic.ok ? pic : null;
    if (pic && pic.t) pic.t.forEach(function (x) { gl.deleteTexture(x); }); var me = pic = { k: k, e: e, ok: false, bad: false, t: null };
    Promise.all(["", "-move"].map(function (x) { return fetch("models/suits/" + e.id + x + ".webp?" + e.v).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); }); })).then(function (im) {
      if (dead || pic !== me) return; if (Math.max(im[0].width, im[0].height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw 0; gl.activeTexture(gl.TEXTURE0);
      me.t = im.map(function (m) { var x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, m); m.close();
        [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); }); return x; }); me.ok = true;
    }).catch(function () { me.bad = true; make(); }); return null;
  }
  function modelGet(f) { return fetch("models/" + f).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }); }
  function wait(on) { if (cv && cv.parentNode) cv.parentNode.classList.toggle("loading", on); }
  function tidy(k) { // looking through the whole Shipyard must not fill the memory: the last eight models stay
    var l = Object.keys(M).filter(function (x) { return M[x] && M[x].real && x !== k; }).sort(function (a, b) { return M[a].at - M[b].at; }); while (l.length > 7) { var o = l.shift(); M[o].free(); delete M[o]; }
  }
  function make() {
    if (making || !S || dead || (S.photo && !(pic && pic.bad))) return; var k = (S.kind === "suit" ? dress() : [hullKey(S)]).find(function (x) { return !M[x]; }); if (!k) return;
    making = true;
    if (k.indexOf("real:") === 0) { var w = realOf(S); wait(true); (W.MVModelGet || modelGet)(w[0]).then(function (b) { if (!dead) { M[k] = real(b, w[1], w[2]); tidy(k); } }).catch(function () { M[k] = false; }).then(function () { making = false; wait(false); make(); }); return; } // without its file the ship gets our own shape
    setTimeout(function () { making = false; if (dead) return;
      if (k.indexOf("p:") === 3 || k.indexOf("l:") === 3) { var f = k[0] === "h" ? recipe(window.MVHulls.get(k.slice(5))) : SHIPS[k.slice(5)](); M[k] = { stand: f.stand, hull: up(f.hull), glass: up(f.glass), legs: f.legs && up(f.legs), glow: up({ pos: f.glow }) }; } else M[k] = up(MAKE[k] ? MAKE[k]() : A.make(k));
      make(); }, 0);
  }

  function target(w, h) { // a smoothed picture, plus two small ones for the glow
    if (fb && fb.w === w && fb.h === h) return; if (fb) { gl.deleteFramebuffer(fb.ms); fb.rb.forEach(function (r) { gl.deleteRenderbuffer(r); }); fb.t.forEach(function (x) { gl.deleteFramebuffer(x.f); gl.deleteTexture(x.t); }); }
    var n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); fb = { w: w, h: h, ms: gl.createFramebuffer(), rb: [c, d], t: [] };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    [1, 4, 4].forEach(function (s) { var x = { w: Math.max(1, w / s | 0), h: Math.max(1, h / s | 0), t: gl.createTexture(), f: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, x.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, x.w, x.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x.t, 0); fb.t.push(x); });
  }

  var hexes = {};
  function rgb(c) { if (hexes[c]) return hexes[c]; var m = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(String(c || "").trim()), h = m ? m[1] : "4cc3d6"; if (h.length === 3) h = h.replace(/./g, "$&$&"); return hexes[c] = [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  function ease(k, to, dt, sp) { var v = amt[k] == null ? to : amt[k]; v += (to - v) * Math.min(1, dt * (sp || 4)); if (Math.abs(to - v) < .002) v = to; return amt[k] = v; }

  function setup() {
    cv = document.createElement("canvas"); cv.className = "h3d"; cv.setAttribute("aria-hidden", "true");
    gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" }); if (!gl) return false;
    P.mesh = prog(MESH_V, MESH_F); P.suit = prog(MESH_V, SUIT_F); P.real = prog(MESH_V, REAL_F); P.line = prog(LINE_V, FLAT_F); P.edge = prog(MESH_V, EDGE_F); P.ink = prog(QUAD_V, INK_F); P.disc = prog(DISC_V, DISC_F); P.wall = prog(WALL_V, WALL_F); P.photo = prog(PHOTO_V, PHOTO_F); P.dust = prog(DUST_V, DUST_F); P.star = prog(STAR_V, STAR_F); P.blur = prog(QUAD_V, BLUR_F); P.last = prog(QUAD_V, LAST_F);
    M.none = gl.createVertexArray();
    cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); dead = true; cancelAnimationFrame(raf); raf = 0; if (W.MVHolo.onlost) W.MVHolo.onlost(); });
    cv.addEventListener("pointerdown", function (e) { drag.on = true; drag.x = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener("pointermove", function (e) { if (!drag.on) return; drag.yaw += (e.clientX - drag.x) * .009; drag.x = e.clientX; drag.at = performance.now(); });
    ["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, function () { drag.on = false; drag.at = performance.now(); }); });
    return true;
  }

  function frame(now) {
    raf = 0; if (!S || dead || !cv.isConnected) return; raf = requestAnimationFrame(frame);
    if (document.hidden || now - last < 1000 / FPS - 3) return; var dt = Math.min(.1, (now - last) / 1000); last = now;
    var r = cv.getBoundingClientRect(), q = Math.min(1.5, W.devicePixelRatio || 1), w = Math.round(r.width * q), h = Math.round(r.height * q); if (w < 8 || h < 8) return;
    var big = Math.max(w, h); if (big > 1400) { w = Math.round(w * 1400 / big); h = Math.round(h * 1400 / big); } if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    draw((now - T0) / 1000, dt, w, h);
  }

  function draw(t, dt, w, h) {
    var still = W.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, suit = S.kind === "suit", asp = w / h, tint = rgb(S.tint), acc = rgb(S.accent), bad = rgb(S.bad), L = S.light ? 1 : 0, eye, vp, fov = suit ? .42 : .5, i;
    if (still) t = 0;
    if (!drag.on && now2() - drag.at > 6000) drag.yaw += (Math.round(drag.yaw / (Math.PI * 2)) * Math.PI * 2 - drag.yaw) * Math.min(1, dt * 1.5); // turns back by itself
    target(w, h);
    // the camera: a little above, far enough back that everything fits
    var pitch = suit ? .13 : .47, hh = suit ? .97 : .74, hw = suit ? .5 : 1.02, dist = Math.max(hh / Math.tan(fov / 2), hw / Math.tan(fov / 2) / asp) + (suit ? .14 : .3), mid = suit ? .93 : -.02;
    eye = [0, mid + Math.sin(pitch) * dist, Math.cos(pitch) * dist]; vp = chain(persp(fov, asp, .1, 40), move(0, 0, -dist), rx(pitch), move(0, -mid, 0));

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(M.none);
    function use(p, col, a) { gl.useProgram(P[p].p); var u = P[p].u; if (u.mo) { gl.uniform4f(u.mo, t, suit && !still ? 1 : 0, look, S.bpm > 100 ? 1.5 : 1); gl.uniform2f(u.yw, Math.cos(turn), Math.sin(turn)); gl.uniform1f(u.gl0, suit && !still && t % 7 < .3 ? 1 : 0); } if (u.vp) gl.uniformMatrix4fv(u.vp, false, vp); if (u.t) gl.uniform1f(u.t, t); if (u.col) gl.uniform3fv(u.col, col); if (u.a && a != null) gl.uniform1f(u.a, a); return u; }
    var turn = drag.yaw + (still ? .45 : .35 + t * .24), look = still ? 0 : .42 * Math.sin(t * .37) * Math.sin(t * .23 + 1); // a slow turn all the way round, looking about
    var u, floor = suit ? -.005 : -.36, warp = suit ? 0 : ease("warp", S.quantum ? 1 : 0, dt, 1.6);
    if (warp > .01) { u = use("star", acc, warp * .9); gl.drawArrays(gl.LINES, 0, 260); }
    u = use("disc", acc); gl.uniform2f(u.at, floor, 0); gl.uniform1f(u.r, suit ? .6 : 1.26); gl.uniform1f(u.mode, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    u = use("dust", acc, .7); gl.uniform1f(u.px, h / 260); gl.uniform3f(u.s, suit ? .5 : 1.2, suit ? 1.9 : 1, floor); gl.drawArrays(gl.POINTS, 0, suit ? 46 : 60);

    // the parts: [mesh, matrix, colour, [fill, edge, edge sharpness, strength], own lines]
    var parts = [], sweep, m0;
    function part(k, m, col, fill, rim, pw, a) { if (L && suit) fill += col === acc ? .3 : .22; k = typeof k === "string" ? M[k] : k; if (k && a > .01) parts.push([k, m, col, [fill, rim, pw, a]]); }
    var ship = !suit && M[hullKey(S)], stands = ship && ship.stand != null ? ship.stand : S.kind === "rover" || S.kind === "mech"; // those two stand on the floor: no floating, no nose up
    var ph = suit && photo(S.photo);
    if (ph) sweep = -.2 + (t * .42 % 2.6);
    else if (suit) {
      m0 = ry(turn); sweep = -.2 + (t * .42 % 2.6); var g = S.gear || {}, a = {}, hm = g.helmet, hp, at = function (x, y, z) { var q = A ? A.pose(x, y, z) : [x, y, z]; return move(q[0], q[1], q[2]); };
      ["torso", "arms", "legs", "pack", "gun1", "gun2", "sidearm", "hand"].forEach(function (k) { a[k] = ease(k, g[k] || (worn.all && g.torso && (k === "arms" || k === "legs")) ? 1 : 0, dt, 3); });
      if (M[worn.body]) worn.shown = worn.body; part(worn.shown, m0, tint, .07, .75 - .2 * a.torso, 1.9, 1);
      part(worn.torso, m0, acc, .07, 1.05, 1.7, a.torso); part(worn.arms, m0, acc, .07, 1.05, 1.7, a.arms); part(worn.legs, m0, acc, .07, 1.05, 1.7, a.legs);
      part(worn.pack, mul(m0, move(0, 1.31, -.2)), acc, .06, .95, 1.75, a.pack);
      if (hm === "head" || hm === "left" || hm === "hand" || hm === "hook") { // on the head, or at the hip: the game takes it in the left hand first and then hangs it on the belt
        hp = hm === "head" ? m0 : chain(m0, move(hm === "hand" ? -.23 : .23, .95, -.06), ry(hm === "hand" ? -1.3 : 1.3), rz(hm === "hand" ? .25 : -.25), size(.96), move(0, -1.69, 0));
        part(worn.helmet, hp, acc, .07, 1.05, 1.7, 1); var clear = worn.visor && A.glass(worn.visor) === "clear"; part(worn.visor, hp, hm === "head" ? acc : tint, clear ? .05 : .55, clear ? .9 : .9, clear ? 1.8 : 1.2, 1); }
      var back = -.155 - .13 * a.pack; // longer guns hang on the back, outside the pack
      part("rifle", chain(m0, move(-.1, 1.12, back), rz(.2), rx(-Math.PI / 2), rz(Math.PI / 2)), tint, .22, .9, 1.6, a.gun1); part("rifle", chain(m0, move(.1, 1.12, back - .012), rz(-.2), rx(-Math.PI / 2), rz(-Math.PI / 2)), tint, .22, .9, 1.6, a.gun2);
      part("pistol", chain(m0, at(-.215, .78, .0), rx(1.45), rz(0)), tint, .24, .9, 1.6, a.sidearm); part(g.small ? "pistol" : "rifle", chain(m0, at(-.302, .87, .08), rx(.5), ry(.12)), tint, .3, 1.1, 1.5, a.hand);
    } else {
      // the ship leans into its turns and lifts its nose when it climbs
      if (S.hdg != null) { if (view.hdg != null && S.hdg !== view.hdg) { var dd = ((S.hdg - view.hdg + 540) % 360) - 180; view.turn = dd / Math.max(.2, t - (view.ht || 0)); view.ht = t; } else if (t - (view.ht || 0) > 1.2) view.turn = 0; if (view.hdg == null) view.ht = t; view.hdg = S.hdg; }
      var bank = ease("bank", still ? 0 : Math.max(-.6, Math.min(.6, view.turn * .03)), dt, 2), nose = ease("nose", still ? 0 : Math.max(-.32, Math.min(.32, Math.atan2(S.vs || 0, Math.max(60, S.speed || 0)) * .6)), dt, 1.5);
      m0 = chain(ry(drag.yaw), ry(Math.PI + .62 + (still ? 0 : Math.sin(t * .16) * .3) * (1 - warp) - warp * .22), stands ? move(0, .005, 0) : move(0, still ? .04 : .04 + Math.sin(t * .9) * .012, 0), rx(stands ? 0 : -nose), rz(stands ? 0 : bank * (S.kind === "capital" ? .35 : 1)), size(.98)); sweep = -9;
      var sw = still ? -9 : Math.sin(t * .5) * .8; view.sweep = sw; var legs = ease("legs3", S.gear3 || 0, dt, 2.2);
      if (ship) part(ship.hull, ship.fit ? mul(m0, ship.fit) : m0, tint, .06, .85, 1.9, 1); if (ship) part(ship.glass, m0, acc, .3, .8, 1.5, 1); if (ship) part(ship.legs, mul(m0, move(0, .1 * (1 - legs), 0)), tint, .2, .8, 1.6, legs);
    }
    gl.disable(gl.CULL_FACE);
    var style = S.style === "xray" || S.style === "wire" ? S.style : "solid", model = ship && ship.real, near = Math.max(.45, Math.min(1, Math.min(w, h * 1.4) / 850)); // lines stay one dot wide, so a small picture needs weaker ones
    function each(xray, solid) { u = use(suit ? "suit" : model && !xray ? "real" : "mesh", acc); gl.uniform3fv(u.eye, eye); gl.uniform1f(u.sweep, sweep); if (!suit) gl.uniform1f(u.form, 0); gl.uniform1f(u.lines, suit ? Math.min(450, h * .62) : Math.min(260, h * .45)); parts.forEach(function (p) { if (solid && p[3][3] < .5) return; gl.uniformMatrix4fv(u.m, false, p[1]); gl.uniform3fv(u.col, p[2]); var k = p[3]; gl.uniform4f(u.k, xray ? (suit && style === "xray" ? .13 : .012) : k[0], xray ? (suit ? style === "xray" ? .049 : .035 : model ? .13 * p[0].thick : style === "xray" ? .42 : .13) : k[1], xray ? k[2] + .6 : k[2], k[3]); gl.bindVertexArray(p[0].va); if (p[0].idx) gl.drawElements(gl.TRIANGLES, p[0].n, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.TRIANGLES, 0, p[0].n); }); }
    function edges(a) { u = use("line", tint); parts.forEach(function (p) { var e = p[0].edges || p[0].line; if (!e) return; gl.uniformMatrix4fv(u.m, false, p[1]); gl.uniform1f(u.a, a * p[3][3] * (p[0].thin ? p[0].thin * near : 1)); gl.bindVertexArray(e.va); if (p[0].edges) gl.drawElements(gl.LINES, e.n, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.LINES, 0, e.n); }); }
    if (style === "xray") { each(true); edges(model ? .07 : .3); }              // everything shines through
    else if (style === "wire" && suit) each(true);                              // a breath of body between the lines
    else if (style === "wire") edges(model ? .05 : .16);                        // the lines behind, faintly
    else if (!model) each(true);                                                // faintly through everything
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.colorMask(false, false, false, false); each(false, suit); // what is in front
    gl.colorMask(true, true, true, true); gl.depthMask(false);
    if (style === "solid" && (suit || model)) { gl.blendColor(.1, .1, .1, .1); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR); each(false, true); gl.blendFunc(gl.ONE, gl.ONE); } // the suit, or a real ship, hides most of what is behind it
    if (style === "solid") each(false);    // and that part drawn brightly
    if (ship) {
      if (style === "wire") edges(model ? .55 : .85); else if (style === "solid") edges(model ? .5 : .6);
      var burn = ease("burn", S.quantum ? 1.6 : S.boost ? 1.3 : S.speed ? .35 + Math.min(.5, S.speed / 900) : .08, dt, 3); u = use("line", acc.map(function (c) { return c * .5 + .5; }), burn * (still ? 1 : .9 + .1 * Math.sin(t * 31))); gl.uniformMatrix4fv(u.m, false, m0); if (ship.glow) { gl.bindVertexArray(ship.glow.va); gl.drawArrays(gl.TRIANGLES, 0, ship.glow.n); }
    }
    gl.bindVertexArray(M.none);
    if (suit) { u = use("wall", acc.map(function (c) { return c * c; })); gl.uniform4f(u.g, 0, Math.PI * 2, .43, .5); gl.uniform2f(u.h, floor, 1.5); gl.uniform4f(u.k, 0, .03, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 82); }
    else walls();
    gl.disable(gl.DEPTH_TEST);
    if (ph) {
      var e = ph.e, z = 1.82 / e.fig, half = e.cell[0] / 2 * z; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = use("photo", acc); gl.uniform1i(u.s, 0); gl.uniform1i(u.mv, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ph.t[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ph.t[0]);
      gl.uniform4f(u.r, -half, half, -e.foot * z, (e.cell[1] - e.foot) * z); gl.uniform4f(u.g, e.cols, Math.ceil(e.views / e.cols), e.views, e.flow); gl.uniform2f(u.px, e.cell[0], e.cell[1]); gl.uniform1f(u.st, style === "xray" ? 1 : style === "wire" ? 2 : 0); gl.uniform1f(u.sweep, still ? -9 : sweep); gl.uniform1f(u.lines, Math.min(450, h * .62)); gl.uniform1f(u.light, L);
      var at1 = (turn / (Math.PI * 2) - .5) % 1; gl.uniform1f(u.i, Math.min(e.views - 1e-3, (at1 < 0 ? at1 + 1 : at1) * e.views)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.blendFunc(gl.ONE, gl.ONE); // the pictures start behind you
    } else if (suit) ink();

    // resolve, blur the glow, and put it all on the page
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb.t[0].f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(P.blur.p); gl.uniform1i(P.blur.u.s, 0);
    [[0, 1, 1, 0], [1, 2, 0, 1], [2, 1, 1.9, 0], [1, 2, 0, 1.9]].forEach(function (b) { var to = fb.t[b[1]]; gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, fb.t[b[0]].t); gl.uniform2f(P.blur.u.d, b[2] / to.w, b[3] / to.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(P.last.p); gl.uniform1i(P.last.u.s, 0); gl.uniform1i(P.last.u.g, 1); gl.uniform1f(P.last.u.light, L); gl.uniform1f(P.last.u.glow, L ? (suit ? .1 : .25) : suit ? .42 : .7); gl.bindTexture(gl.TEXTURE_2D, fb.t[0].t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fb.t[2].t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE0);

    function ink() {
      var W2 = w * 2, H2 = h * 2;
      if (!ed || ed.w !== W2 || ed.h !== H2) {
        if (ed) { gl.deleteFramebuffer(ed.f); gl.deleteTexture(ed.t); gl.deleteRenderbuffer(ed.d); }
        ed = { w: W2, h: H2, f: gl.createFramebuffer(), t: gl.createTexture(), d: gl.createRenderbuffer() }; gl.bindTexture(gl.TEXTURE_2D, ed.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W2, H2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
        gl.bindRenderbuffer(gl.RENDERBUFFER, ed.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W2, H2); gl.bindFramebuffer(gl.FRAMEBUFFER, ed.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ed.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ed.d);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, ed.f); gl.viewport(0, 0, W2, H2); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(.5, .5, 1, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      u = use("edge", acc); gl.uniform3fv(u.eye, eye); gl.uniform1f(u.id, dist);
      parts.forEach(function (p) { if (p[3][3] < .5) return; gl.uniformMatrix4fv(u.m, false, p[1]); gl.bindVertexArray(p[0].va); gl.drawElements(gl.TRIANGLES, p[0].n, gl.UNSIGNED_INT, 0); });
      gl.bindVertexArray(M.none); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms); gl.viewport(0, 0, w, h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ed.t);
      u = use("ink", acc, (L ? .9 : 1) * (style === "xray" ? .8 : style === "wire" ? 2 : 1)); gl.uniform1i(u.s, 0); gl.uniform2f(u.d, 1 / W2, 1 / H2); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // one curved wall per shield face, turned with the ship: front, back, left, right as the game sends them
    function walls() {
      var f = S.faces, yaw = drag.yaw + Math.PI + .62 + (still ? 0 : Math.sin(t * .16) * .3) * (1 - warp) - warp * .22, A = !f || f.length < 2 ? [[-3.1, 3.1]] : f.length === 2 ? [[-1.46, 1.46], [Math.PI - 1.46, Math.PI + 1.46]] : [[-.66, .66], [Math.PI - .66, Math.PI + .66], [Math.PI / 2 - .66, Math.PI / 2 + .66], [-Math.PI / 2 - .66, -Math.PI / 2 + .66]];
      if (!f && S.shields == null) return; var v = f && f.length ? f : [S.shields];
      v.slice(0, A.length).forEach(function (x, n) {
        if (wasFaces && wasFaces.length === v.length && x < wasFaces[n] - 1) hit[n] = 1; hit[n] = Math.max(0, (hit[n] || 0) - dt * 1.6);
        var lv = ease("face" + n, x, dt, 5) / 100, c = rgb(S.faceCol && S.faceCol[n] || S.accent), high = .1 + .34 * lv;
        u = use("wall", hit[n] > .3 ? bad : c); gl.uniform4f(u.g, A[n][0] + yaw, A[n][1] + yaw, 1.1, 1.14); gl.uniform2f(u.h, floor, floor + high); gl.uniform4f(u.k, 1, .35 + .65 * lv, (A[n][1] - A[n][0]) * 8.5, hit[n]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 82); });
      wasFaces = v.slice();
    }
  }
  function now2() { return performance.now(); }

  W.MVHolo = {
    ok: function () { if (dead) return false; if (gl) return true; try { if (!setup()) dead = true; } catch (e) { dead = true; if (W.console) console.warn("Hologram off:", e.message); } return !dead; },
    has: function (kind) { return kind === "suit" ? !!W.MVSuits : !!SHIPS[kind]; },
    show: function (el, state) {
      if (!this.ok()) return false; if (S && (S.kind !== state.kind || S.name !== state.name)) { wasFaces = null; view.hdg = null; amt = {}; drag.yaw = 0; } S = state;
      if (cv.parentNode !== el) el.appendChild(cv); make(); if (!raf) { last = performance.now(); if (!T0) T0 = last; raf = requestAnimationFrame(frame); } return true;
    },
    again: function () { for (var k in M) if (M[k] === false) delete M[k]; make(); }, // models that did not come: ask once more
    stop: function () { cancelAnimationFrame(raf); raf = 0; S = null; if (cv && cv.parentNode) cv.remove(); }
  };
})();
