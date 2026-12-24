/* The armor for the on-foot hologram: every set gets the weight, plates and helmet type it has in the game.
   Made from our own formulas (holo.js hands over its tools), after how the armor looks in pictures; no game models.
     var A = MVSuits(tools);  A.key("helmet", "cds_legacy_armor_heavy_helmet_01|Balor HCH Helmet") -> "helmet:3"   A.make("helmet:3") -> mesh */
window.MVSuits = function (T) {
  "use strict";
  var mix = T.mix, groove = T.groove, range = T.range, abs = Math.abs, max = Math.max, min = Math.min;
  // the same shapes as in holo.js, with a quicker square root: they run millions of times
  function hyp(a, b, c) { return Math.sqrt(c === undefined ? a * a + b * b : a * a + b * b + c * c); }
  function ell(x, y, z, cx, cy, cz, a, b, c) { x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c; var k = Math.sqrt(x * x + y * y + z * z), q; x /= a; y /= b; z /= c; q = Math.sqrt(x * x + y * y + z * z); return q < 1e-9 ? -min(a, b, c) : k * (k - 1) / q; }
  function limb(x, y, z, a, b, r1, r2) { var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t; x -= a[0]; y -= a[1]; z -= a[2]; t = (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t; x -= dx * t; y -= dy * t; z -= dz * t; return Math.sqrt(x * x + y * y + z * z) - r1 - (r2 - r1) * t; }
  function box(x, y, z, cx, cy, cz, a, b, c, r) { x = abs(x - cx) - a + r; y = abs(y - cy) - b + r; z = abs(z - cz) - c + r; var m = max(x, y, z); if (m <= 0) return m - r; if (x < 0) x = 0; if (y < 0) y = 0; if (z < 0) z = 0; return Math.sqrt(x * x + y * y + z * z) - r; }
  // the body under the clothes: lean, 1.8 m tall, facing +z. x is always positive, both sides are alike
  var SH = [.183, 1.445, -.012], EL = [.262, 1.165, -.03], WR = [.298, .925, .04], HIP = [.09, .93, 0], KN = [.122, .5, .02], AN = [.142, .095, -.022];
  function trunk(x, y, z) {
    var d = ell(x, y, z, 0, 1.335, -.008, .16, .185, .104);
    d = mix(d, ell(x, y, z, 0, 1.13, -.002, .124, .17, .088), .07); d = mix(d, ell(x, y, z, 0, .97, -.006, .142, .1, .098), .06);
    d = mix(d, limb(x, y, z, [.03, 1.472, -.02], [.165, 1.447, -.015], .05, .047), .05); d = mix(d, box(x, y, z, .052, 1.375, .048, .068, .052, .043, .03), .045);
    return mix(d, ell(x, y, z, .06, .925, -.048, .074, .078, .06), .045);
  }
  var FING = [[.0, .3, .0], [.0175, .0, .0], [.035, .006, .006], [.0515, .016, .014]]; // each finger: place, how much shorter, how much more bent
  function arm(x, y, z) {
    var d = mix(ell(x, y, z, SH[0] + .007, SH[1] - .012, SH[2], .049, .064, .053), limb(x, y, z, SH, EL, .044, .034), .035);
    d = mix(d, ell(x, y, z, .221, 1.325, .01, .037, .08, .041), .025); d = mix(d, limb(x, y, z, EL, WR, .036, .024), .025); d = mix(d, ell(x, y, z, .274, 1.1, -.014, .037, .072, .04), .025);
    if (y > .96) return d;
    d = mix(d, box(x, y, z, .301, .868, .056, .0125, .042, .034, .011), .02);
    // four fingers that curl more towards the little one, and the thumb across the front
    for (var i = 0; i < 4; i++) { var f = FING[i], fz = .03 + f[0], c = f[2], l = i ? f[1] : .008, k = [.303, .828 + l * .3, fz], m = [.3 - c * .5, .795 + l * .5, fz + .004], e = [.289 - c, .77 + l, fz + .006]; d = mix(d, min(limb(x, y, z, k, m, .0094, .0088), limb(x, y, z, m, e, .0088, .0078), limb(x, y, z, e, [.274 - c, .751 + l, fz + .005], .0078, .0066)), .003); }
    if (y < .832) for (i = 0; i < 3; i++) d = max(d, .0022 - abs(z - .0388 - i * .0174 - (.83 - y) * .06));
    return mix(d, min(limb(x, y, z, [.296, .892, .078], [.287, .853, .1], .0125, .0105), limb(x, y, z, [.287, .853, .1], [.279, .817, .104], .0105, .0082)), .01);
  }
  function head(x, y, z) {
    var n = mix(limb(x, y, z, [0, 1.46, -.026], [0, 1.6, -.008], .054, .049), limb(x, y, z, [.016, 1.465, .026], [.05, 1.62, -.012], .008, .009), .022); if (y < 1.53) return n;
    var h = mix(ell(x, y, z, 0, 1.722, -.014, .073, .082, .09), box(x + (1.64 - y) * .32, y, z, 0, 1.655, .022, .05, .062, .052, .03), .04);  // skull and jaw
    h = mix(h, ell(x, y, z, 0, 1.6, .068, .022, .016, .016), .02); h = mix(h, ell(x, y, z, .044, 1.672, .056, .016, .012, .016), .02);               // chin, cheekbones
    h = mix(h, limb(x, y, z, [0, 1.713, .076], [.036, 1.712, .066], .008, .007), .014);                                                             // brow
    h = max(h, -(ell(x, y, z, .031, 1.695, .088, .0155, .009, .014))); h = mix(h, ell(x, y, z, .031, 1.694, .064, .0125, .0105, .0125), .004);          // eyes
    h = mix(h, limb(x, y, z, [0, 1.703, .078], [0, 1.664, .096], .0065, .0095), .008); h = mix(h, ell(x, y, z, .0095, 1.661, .087, .007, .006, .009), .006); // nose
    h = mix(h, ell(x, y, z, 0, 1.633, .074, .023, .0085, .01), .012); if (z > .05 && x < .03) h += .0022 * near(y + x * .08, 1.634, .0036) * (1 - ramp(x, .017, .027));                         // mouth
    h = min(h, max(ell(x, y, z, .076, 1.682, -.012, .009, .03, .018), -ell(x, y, z, .086, 1.684, -.006, .006, .018, .009)));                             // ears
    return mix(n, h, .022);
  }
  function leg(x, y, z) {
    var d = limb(x, y, z, HIP, KN, .077, .046); d = mix(d, ell(x, y, z, .109, .74, .016, .066, .17, .067), .035); d = mix(d, limb(x, y, z, KN, AN, .045, .03), .035);
    d = mix(d, ell(x, y, z, .13, .365, -.028, .045, .11, .047), .03); d = mix(d, limb(x, y, z, [.145, .046, -.042], [.162, .034, .1], .036, .03), .035); return max(d, .004 - y);
  }
  // figure.js holds a real body to build on. Its parts fit together exactly, so they need no melting; the hands and feet stay our own, made for gloves and boots
  var FIG = window.MVFigure, near1 = FIG ? .006 : 1, OUT = FIG ? .029 : 0, NECK = FIG ? .086 : .074; // OUT: how much further forward its belly is
  if (FIG) {
    var arm0 = arm, leg0 = leg; trunk = FIG.trunk; head = FIG.head;
    arm = function (x, y, z) { var k = ramp(y, .925, .985); return k <= 0 ? arm0(x, y, z) : k >= 1 ? FIG.arm(x, y, z) : arm0(x, y, z) * (1 - k) + FIG.arm(x, y, z) * k; };
    leg = function (x, y, z) { var k = ramp(y, .09, .17); return k <= 0 ? leg0(x, y, z) : k >= 1 ? FIG.leg(x, y, z) : leg0(x, y, z) * (1 - k) + FIG.leg(x, y, z) * k; };
  }
  function join(a, b, k) { return mix(a, b, FIG ? near1 : k); }
  // turn a distance formula into a mesh ("surface nets"): one point in every cell the surface passes through. Space is searched in big blocks, then small ones
  function net(f, lo, hi, h) {
    var nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, sy = nx, sz = nx * ny, v = new Float32Array(sz * nz), at = new Int32Array(sz * nz).fill(-1), i, j, k, e, c;
    var B = 8; function look(a, b, g, n) {
      if (a >= nx || b >= ny || g >= nz) return; var m = (n - 1) / 2, c0 = f(lo[0] + (a + m) * h, lo[1] + (b + m) * h, lo[2] + (g + m) * h), i, j, k, x1 = min(nx, a + n), y1 = min(ny, b + n), z1 = min(nz, g + n);
      if (abs(c0) > h * n * 1.02 + .006) { for (k = g; k < z1; k++) for (j = b; j < y1; j++) v.fill(c0, a + j * sy + k * sz, x1 + j * sy + k * sz); return; }
      if (n === 2) { for (k = g; k < z1; k++) for (j = b; j < y1; j++) for (i = a; i < x1; i++) v[i + j * sy + k * sz] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); return; }
      n /= 2; for (k = 0; k < 8; k++) look(a + (k & 1) * n, b + (k >> 1 & 1) * n, g + (k >> 2) * n, n);
    }
    for (k = 0; k < nz; k += B) for (j = 0; j < ny; j += B) for (i = 0; i < nx; i += B) look(i, j, k, B);
    var pos = [], nor = [], tri = [], C = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], q = h * .42;
    for (k = 0; k < nz - 1; k++) for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
      var o = i + j * sy + k * sz, m = 0; for (c = 0; c < 8; c++) if (v[o + C[c]] < 0) m |= 1 << c;
      if (m === 0 || m === 255) continue; var px = 0, py = 0, pz = 0, n = 0;
      for (e = 0; e < 12; e++) { var a = E[e][0], b = E[e][1]; if (((m >> a) & 1) === ((m >> b) & 1)) continue; var va = v[o + C[a]], t = va / (va - v[o + C[b]]); px += (a & 1) + t * ((b & 1) - (a & 1)); py += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); pz += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
      px = lo[0] + (i + px / n) * h; py = lo[1] + (j + py / n) * h; pz = lo[2] + (k + pz / n) * h; at[o] = pos.length / 3;
      var f1 = f(px + q, py - q, pz - q), f2 = f(px - q, py - q, pz + q), f3 = f(px - q, py + q, pz - q), f4 = f(px + q, py + q, pz + q), gx = f1 - f2 - f3 + f4, gy = f3 + f4 - f1 - f2, gz = f2 + f4 - f1 - f3, l = hyp(gx, gy, gz) || 1, off = max(-h * .5, min(h * .5, (f1 + f2 + f3 + f4) / 4)) / l;
      pos.push(px - gx * off, py - gy * off, pz - gz * off); nor.push(gx / l, gy / l, gz / l);
    }
    function quad(a, b, c, d, flip) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, b, c, d); else tri.push(a, b, c, b, d, c); }
    for (k = 1; k < nz - 1; k++) for (j = 1; j < ny - 1; j++) for (i = 1; i < nx - 1; i++) {
      var p = i + j * sy + k * sz, s0 = v[p] < 0;
      if (s0 !== v[p + 1] < 0) quad(at[p - sy - sz], at[p - sz], at[p - sy], at[p], !s0); if (s0 !== v[p + sy] < 0) quad(at[p - 1 - sz], at[p - sz], at[p - 1], at[p], s0); if (s0 !== v[p + sz] < 0) quad(at[p - 1 - sy], at[p - sy], at[p - 1], at[p], !s0);
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(tri) };
  }
  function cham(a, b, c) { return max(a, b, (a + b + c) * .7071); }                 // cut one shape by another, with a slanted edge
  function cut(d, e, no) { if (no > .004 || e > .0085) return d; e = 1 - e * e / 7.3e-5; return d + .0052 * e * e * (no > 0 ? 1 - no / .004 : 1); }                       // a V-shaped seam: e = distance to its line, not where no > 0
  function disc2(x, y, z, cy, back) { return cham(hyp(x, y - cy) - .03, max(z - back, -.152 - z), .006); } // a round buckle on the back
  function disc(x, y, z, cy, cz, r, out) { return cham(hyp(y - cy, z - cz) - r, max(x - out, .085 - x), .006); } // a round cap on the side of a helmet

  // ---------- which look belongs to which set. The first match wins; the text is "class name|shop name"
  var LOOK = {
    helmet: [
      [/tailwind|vgl_flightsuit/i, { type: "visor", tail: 1, round: 1 }],
      [/novikov|pembroke|stirling|zeus.explor|clda_env|utility_heavy_helmet.*(?!corbel|palatino)hazard/i, { type: "dome", big: 1 }],
      [/odyssey|caudillo/i, { type: "dome", face: 1, ear: .8 }], [/venture|rsi_explorer/i, { type: "dome", band: 1 }], [/horizon|deckcrew/i, { type: "dome", bars: 1, lamp: 1 }], [/chiron|outback/i, { type: "dome", ear: 1.5, low: 1 }], [/strata|racing|calva|giocoso|neutrino|350r/i, { type: "visor", tall: 1, brow: .6 }],
      [/corbel/i, { type: "box", tall: 1, ear: 1.4 }], [/palatino/i, { type: "box" }], [/geist/i, { type: "box", slab: 1 }], [/wrecker/i, { type: "box", rough: 1 }],
      [/argus|truedef/i, { type: "goggles" }], [/butcher/i, { type: "mask", horns: 1, snout: 1 }], [/manticore/i, { type: "filter", horns: .6 }], [/deadhead/i, { type: "mask", mohawk: 1, ear: 1.3 }], [/death.s head|skullcap/i, { type: "mask", spikes: 1 }], [/carrion/i, { type: "mask", crest: 1, brow: .5 }], [/bokto/i, { type: "visor", tall: 1, tusks: 1, round: 1 }],
      [/paladin/i, { type: "slit", beak: 1 }], [/overlord|dust devil/i, { type: "slit", rough: 1 }], [/vanduul|berserker/i, { type: "slit", horns: .5 }],
      [/fortifier|citadel/i, { type: "filter", ear: 1.6, can: 1 }], [/oracle|lynx/i, { type: "filter", brow: .5 }], [/artimex/i, { type: "filter", hood: 1 }], [/microid/i, { type: "filter", hood: 1, soft: 1 }], [/antium/i, { type: "filter", round: 1, tall: 1 }], [/sangar|plague|viral/i, { type: "filter", can: 1 }], [/tailwind|xanthule|flight helmet|flightsuit/i, { type: "visor", round: 1, tall: 1, ear: .9, pilot: 1 }],
      [/morningstar|inquisitor/i, { type: "mask", spikes: .5, snout: .5 }], [/calico|dustup|arden|hill horror|bear|parasite/i, { type: "mask" }], [/defiance/i, { type: "mask", ear: 1.5, brow: .4 }], [/aves|aztalan|xy.kara|voidripper|mandible|kitten|tengubi/i, { type: "mask", beak: 1 }],
      [/bul-h4|superheavy/i, { type: "visor", tall: 1, round: 1 }], [/monolith/i, { type: "visor", tall: 1, round: 1, brow: .5 }], [/adp|balor/i, { type: "visor", brow: 1.2, ear: 1.3 }], [/g-2|orc|fbl|morozov|testudo/i, { type: "visor", brow: .9, ear: 1 }],
      [/heavy/i, { type: "visor", brow: 1.2, ear: 1.3 }], [/./, { type: "visor", ear: 1 }]],
    torso: [
      [/superheavy|bul-h4/i, { w: "huge", t: .05, chest: 1.5, collar: .05, guard: 1, belt: 1 }], [/_suit|exploration suit|hazard/i, { w: "exo", t: .048, round: 1, collar: .03, console: 1, lo: .9 }],
      [/citadel|monolith|monde/i, { t: .036, round: 1, collar: .026, panel: 1 }], [/corbel|antium/i, { t: .036, chest: 1.35, collar: .034, guard: .7, console: 1 }], [/palatino/i, { t: .03, round: .6, collar: .036, skirt: 1 }], [/dust devil|overlord/i, { t: .032, chest: 1.2, collar: .022, belt: 1, cape: 1 }], [/bokto/i, { t: .03, chest: 1.1, collar: .02, skirt: 1, belt: 1 }],
      [/deckcrew|macflex/i, { t: .018, chest: .8, collar: .03, strap: 1, belt: 1 }], [/venture|rsi_explorer/i, { t: .017, chest: .75, collar: .026, strap: .5 }], [/inquisitor|aves|stitcher/i, { t: .022, chest: .85, collar: .014, ribs: 1 }], [/orc-mkv|cds_legacy_armor_medium/i, { t: .024, chest: 1, collar: .018, ribs: .6 }], [/clash|carrion|piecemeal|outback|aztalan/i, { t: .021, chest: .9, collar: .02, strap: 1, belt: 1 }], [/microid/i, { t: .018, chest: .7, collar: .024, skirt: 1, strap: 1 }], [/testudo|truedef/i, { t: .022, chest: .95, collar: .012, panel: 1, belt: .6 }], [/strata|aril/i, { t: .024, chest: 1.1, collar: .024, console: 1, belt: 1 }],
      [/heavy/i, { t: .036, chest: 1.3, collar: .028, guard: .5, belt: 1 }], [/medium/i, { t: .026, chest: 1, collar: .02, belt: .7 }], [/light/i, { t: .016, chest: .7, collar: .013 }], [/./, { t: .024, chest: 1, collar: .02, belt: .7 }]],
    arms: [
      [/superheavy|bul-h4/i, { t: .034, pad: 1.4, cuff: 1.5 }], [/_suit|exploration suit|hazard/i, { t: .03, pad: .9, loose: 1 }], [/citadel|monolith|dust devil|overlord/i, { t: .024, pad: 1.32, cuff: 1.1, tier: 1 }], [/strata/i, { t: .018, pad: 1.2, cuff: 1.2, square: 1 }], [/bokto|clash|butcher/i, { t: .022, pad: 1.15, cuff: 1.2, spikes: 1 }], [/deckcrew|venture|rsi_explorer/i, { t: .014, pad: .82, cuff: .8 }],
      [/heavy/i, { t: .024, pad: 1.22, cuff: 1.25, square: 1 }], [/medium/i, { t: .016, pad: 1, cuff: 1 }], [/light/i, { t: .011, pad: .8, cuff: .7, bare: 1 }], [/./, { t: .016, pad: 1, cuff: 1 }]],
    legs: [
      [/superheavy|bul-h4/i, { t: .04, knee: 1.4, side: 1 }], [/_suit|exploration suit|hazard/i, { t: .036, knee: 1, loose: 1 }], [/citadel|monolith|palatino/i, { t: .03, knee: 1.15, side: 1 }], [/deckcrew|venture|rsi_explorer/i, { t: .016, knee: .95, pouch: 1 }], [/truedef|testudo|clash|strata/i, { t: .018, knee: 1.1, pouch: 1 }],
      [/heavy/i, { t: .03, knee: 1.25, side: 1 }], [/medium/i, { t: .021, knee: 1, side: .6 }], [/light/i, { t: .013, knee: .85, bare: 1 }], [/./, { t: .021, knee: 1, side: .6 }]],
    pack: [
      [/superheavy|ammo carrier/i, { w: .15, h: .17, d: .08, drum: 1 }], [/novikov|clda_env|rucksack/i, { w: .13, h: .24, d: .07, roll: 1, tanks: 0 }], [/pembroke|stirling|zeus|warden|heavy/i, { w: .15, h: .225, d: .075, tanks: 1, top: 1 }], [/workpack|light/i, { w: .1, h: .145, d: .045, tanks: 0 }], [/./, { w: .125, h: .185, d: .062, tanks: 1 }]],
    body: [[/tailwind|vgl_flightsuit/i, { flight: 1, tail: 1 }], [/xanthule|syfb_flightsuit/i, { flight: 1, xan: 1 }], [/flight|pilot|racing/i, { flight: 1 }], [/./, {}]]
  };

  // ---------- helmets
  function shell(p, x, y, z) {
    if (p.tail) return max(ell(x, y, z, 0, 1.712, -.004, .127, .137, .143), 1.578 - y + z * .1);
    if (p.type === "box") return box(x, y, z - (y - 1.7) * .12, 0, 1.705, -.002, .104 + (y - 1.7) * .08, p.tall ? .148 : .134, .122, .036);
    if (p.type === "dome") return p.big ? ell(x, y, z, 0, 1.7, .002, .143, .16, .155) : ell(x, y, z, 0, 1.7, .006, .123, .152, .146);
    var k = p.round ? 1.05 : p.type === "mask" || p.type === "slit" ? .95 : 1;
    var d = mix(ell(x, y, z, 0, 1.714, -.014, .117 * k, .124 * k, .138 * k), box(x + (1.7 - y) * .2, y, z + (1.7 - y) * .15, 0, 1.635, .035, p.type === "mask" ? .068 : .08, .062, .088, .03), .045);
    return max(mix(d, box(x, y, z, 0, 1.63, -.06, .07, .07, .06, .03), .04), x - .11 * k, z + x * .55 - .148 * k);
  }
  function hole(p, x, y, z) { // where you look out
    if (p.tail) return max(range(y, 1.58, 1.766 - x * .12), .004 - z + max(0, y - 1.7) * .25);
    if (p.type === "box") return p.slab ? max(range(y, 1.68, 1.8), .03 - z, x - .09) : max(range(y, 1.6 + x * .25, 1.8), .06 - z, x - .074);
    if (p.type === "mask") return max(range(y, 1.683 + x * .22, 1.708 + x * .38), .016 - x, x - .073, .04 - z);
    if (p.type === "slit") return max(range(y, 1.7 + x * .12, 1.717 + x * .16), x - .1, .03 - z);
    if (p.type === "filter") return p.tall ? max(range(y, 1.69 - x * .1, 1.83), .03 - z, x - .112) : max(range(y, 1.684 - x * .08, 1.748 - x * .1), .035 - z, x - .104);
    return p.tall ? max(range(y, 1.615 + x * .25, 1.782 - x * .2), .035 - z, x - .1) : max(range(y, 1.65 - x * .1, 1.752 - x * .22), .035 - z, x - .112);
  }
  function domeFrame(p, x, y, z) { // the solid part round a glass dome: back, chin and what crosses the top
    if (p.face) { var o = max((hyp(x / .1, (y - 1.708) / .088) - 1) * .085, .012 - z + (y - 1.7) * .12); return max(shell(p, x, y, z) - .006, -o, 1.548 - y); } // one big window
    var s = shell(p, x, y, z), f = min(z + .012 + (y - 1.7) * (p.low ? .5 : .22), y - (p.low ? 1.6 : 1.612) + (z > .05 ? 0 : -.02));
    if (p.band) f = min(f, max(abs(x) - .02, 1.76 - y), max(abs(x - .098) - .016, .06 - z)); if (p.bars) f = min(f, max(abs(x - .088) - .008, -z)); if (p.big) f = min(f, 1.79 - y);
    return max(s - .008, f, 1.545 - y);
  }
  function helmet(p) {
    return function (x, y, z) {
      x = abs(x); var d, s = shell(p, x, y, z);
      if (p.tail) { // smooth round shell, a hard band round the back up to the ear pivots, a bubble visor, a ribbed roll-neck
        d = max(s, -max(hole(p, x, y, z), -(s + .016)));
        d = min(d, cham(s - .009, max(y - 1.668 - max(0, -.06 - z) * .35, z + .008), .005)); d = cut(d, abs(x - .034), max(1.72 - y, z - .1)); d = cut(d, abs(x - .062 - (1.8 - y) * .1), max(1.72 - y, z - .08));
        d = min(d, disc(x, y, z, 1.69, .0, .031, .138)); d = cut(d, abs(hyp(y - 1.69, z) - .019), .12 - x);
        return min(d, cham(hyp(x, z + .014) - .07 - .0025 * Math.sin(Math.atan2(x, z + .014) * 34), range(y, 1.5, 1.6), .004));
      }
      if (p.type === "dome") { d = max(domeFrame(p, x, y, z), -(s + .02)); d = min(d, hyp(hyp(x, z) - (p.big ? .125 : .1), y - 1.556) - (p.big ? .03 : .02)); if (p.lamp) d = min(d, limb(x, y, z, [.112, 1.79, -.01], [.118, 1.79, .045], .018, .015)); }
      else if (p.type === "goggles") { d = max(s, 1.565 - y, -max(y - 1.722, 1.6 - y, .03 - z, x - .075)); d = mix(d, box(x, y, z, 0, 1.735, .118, .088, .016, .026, .01), .012); d = min(d, limb(x, y, z, [.028, 1.705, .11], [.028, 1.703, .162], .02, .023), limb(x, y, z, [.075, 1.71, .085], [.086, 1.708, .134], .018, .021)); }
      else { d = max(s, 1.565 - y); d = max(d, -max(hole(p, x, y, z), -(d + .02))); }
      if (p.type === "box" && !p.slab) d = groove(d, range(y, 1.585, 1.592), .008);
      if (p.type === "mask" || p.type === "slit") { d = groove(d, max(x - .004, 1.72 - y), .008); d = groove(d, max(abs(x - .034 - (1.68 - y) * .3) - .004, y - 1.665, .02 - z), .008); d = mix(d, box(x, y, z, .078, 1.64, .06, .016, .036, .036, .01), .012); }
      if (p.type === "visor" || p.type === "filter") { d = groove(d, max(range(x, .03, .034), 1.765 - y), .008); d = cut(d, abs(z + .045 + (y - 1.7) * .25), 1.6 - y); d = cut(d, abs(y - 1.632 - x * .12), .02 - z); }
      if (p.type === "visor" && !p.pilot) d = mix(d, box(x, y, z - (1.62 - y) * .3, 0, 1.604, .116, .034, .016, .018, .008), .01);
      if (p.face) { d = cut(d, abs((hyp(x / .1, (y - 1.708) / .088) - 1.16) * .085), -.03 - z); d = cut(d, abs(z + .05), 1.6 - y); d = min(d, box(x, y, z, .1, 1.625, .035, .012, .014, .03, .005)); }
      if (p.type === "filter") { d = mix(d, limb(x, y, z, [0, 1.64, .1], [0, 1.622, .146], .046, .034), .02); d = min(d, limb(x, y, z, [.05, 1.622, .118], [.078, 1.606, .142], .021, .025)); if (!p.soft) d = min(d, limb(x, y, z, [.07, 1.61, .11], [.125, 1.585, .01], .013, .013)); if (p.can) d = min(d, limb(x, y, z, [0, 1.602, .16], [.052, 1.602, .152], .026, .026)); d = cut(d, abs(z - .14)); }
      if (p.pilot) { // a pilot's helmet: a rim round the visor, a neck seal and an air hose to the back
        d = min(d, max(shell(p, x, y, z) - .009, abs(max(range(y, 1.615 + x * .25, 1.782 - x * .2), x - .1) - .008) - .008, .02 - z)); d = min(d, cham(hyp(hyp(x, z + .012) - .092, (y - 1.565) * .7) - .024, y - 1.6, .005), max(shell(p, x, y, z) - .008, abs(x) - .02, 1.76 - y));
        d = min(d, limb(x, y, z, [0, 1.6, -.125], [0, 1.5, -.155], .02, .017) + .003 * Math.sin(y * 420)); d = cut(d, abs(y - 1.79 + z * .3), z - .03);
      }
      if (p.brow) d = mix(d, box(x, y, z - (y - 1.77) * .3, 0, 1.775, .094, .088, .02 * p.brow + .006, .026, .012), .014);
      if (p.ear) { d = min(d, disc(x, y, z, 1.69, -.02, .026 * p.ear + .012, .117 + .009 * p.ear)); d = cut(d, abs(hyp(y - 1.69, z + .02) - .019 * p.ear - .006), .1 - x); }
      if (p.beak) { d = mix(d, limb(x, y, z, [0, 1.745, .125], [0, 1.6, .152], .012, .02), .03); d = cut(d, abs(y - 1.8 + z * .2)); }
      if (p.snout) { d = mix(d, box(x + (1.63 - y) * .3, y, z + (y - 1.63) * .3, 0, 1.628, .118, .04, .034, .018 + .024 * p.snout, .012), .015); d = cut(d, abs(abs(y - 1.628) - .011), .1 - z); }
      if (p.horns) d = min(d, limb(x, y, z, [.085, 1.79, 0], [.085 + .075 * p.horns, 1.84, .01], .024, .019), limb(x, y, z, [.085 + .075 * p.horns, 1.84, .01], [.085 + .06 * p.horns, 1.84 + .085 * p.horns, .04], .019, .004));
      if (p.tusks) d = min(d, limb(x, y, z, [.092, 1.69, .1], [.09, 1.6, .148], .015, .014), limb(x, y, z, [.09, 1.6, .148], [.07, 1.55, .175], .014, .004), limb(x, y, z, [.09, 1.79, .02], [.13, 1.86, .04], .014, .004));
      if (p.mohawk) d = min(d, max(box(x, y, z, 0, 1.845, -.03, .009, .075, .115, .006), hyp(y - 1.7, z + .02) - .212));
      if (p.crest) [0, .045, .09].forEach(function (a) { d = min(d, limb(x, y, z, [a * .7, 1.82, 0], [a * 1.5, 1.915 - a * .4, -.015], .006, .004)); }), d = min(d, max(abs(hyp(x, y - 1.76) - .125) - .004, abs(z + .012) - .005, 1.83 - y));
      if (p.spikes) [[.05, 1.82, .05], [.09, 1.775, .02], [.03, 1.835, -.03]].forEach(function (a) { d = min(d, limb(x, y, z, a, [a[0] * 1.35, a[1] + .045 * p.spikes, a[2] * 1.3], .012, .002)); });
      if (p.rough) { d = mix(d, box(x, y, z, .07, 1.79, .03, .03, .03, .06, .006), .008); d = cut(d, abs(y - 1.65 - x * .3)); d = min(d, box(x, y, z, .117, 1.72, 0, .01, .05, .05, .004)); }
      if (p.hood) d = min(d, max(ell(x, y, z, 0, 1.7, -.03, .14, .165, .14), z - .052 - (y > 1.8 ? .02 : 0), 1.5 - y, -(ell(x, y, z, 0, 1.7, -.025, .125, .15, .13))));
      return d;
    };
  }
  function visor(p) {
    return function (x, y, z) {
      x = abs(x); var s = shell(p, x, y, z);
      if (p.tail) return max(s - .006, hole(p, x, y, z) - .004, -(s + .008));
      if (p.type === "dome") return max(s, -(domeFrame(p, x, y, z) - .003), -(s + .012), 1.58 - y);
      if (p.type === "goggles") return min(hyp(x - .028, y - 1.703, z - .176) - .02, hyp(x - .088, y - 1.708, z - .147) - .018);
      return max(s + .008, hole(p, x, y, z) + .004, -(s + .022));
    };
  }

  // ---------- the body plates
  function puffTorso(p) {
    return function (x, y, z) {
      x = abs(x); var lo = p.lo || 1.03, t = trunk(x, y, z), c = p.chest || 0, i, d = max(t - p.t, range(y, lo, 1.5), .045 - hyp(x - .222, y - 1.44, z) + (p.w ? .02 : .03));
      if (p.round) d = max(mix(d, ell(x, y, z, 0, 1.31, .008, .158 + .03 * p.round, .2, .112 + .045 * p.round), .05), range(y, lo, 1.51));
      if (c) { d = mix(d, box(x, y, z, .068 * min(c, 1.15), 1.365, .088 + .012 * c, .064 * min(c, 1.2), .08 * min(c, 1.1), .026 + .01 * c, .022), .018); d = mix(d, box(x, y, z, .062, 1.36, -.1 - .008 * c, .058, .095, .024 + .008 * c, .018), .02); }
      d = mix(d, hyp(hyp(x / 1.05, z + .014) - .084 - p.collar * .3, (y - 1.505 - p.collar * .3) * (p.guard ? .5 : .8)) - p.collar, .012);
      if (p.guard) d = min(d, max(abs(hyp(x / 1.25, z + .02) - .125 - .02 * p.guard) - .012, range(y, 1.45, 1.53 + .05 * p.guard + z * .25)));
      if (p.ribs) for (i = 0; i < 6; i++) d = groove(d, max(abs(y - 1.075 - i * .043 - x * .28) - .004, .014 - x), .013 * p.ribs + .003);
      else { d = groove(d, range(y, 1.246, 1.257), .014); d = groove(d, range(y, 1.158, 1.168), .012); if (c) d = groove(d, max(range(x, .096, .106), y - 1.246), .01); }
      if (p.panel) d = mix(d, box(x, y, z, 0, 1.3, .112 + p.t, .07, .1, .02, .012), .008);
      if (p.console) { d = min(d, box(x, y, z, 0, 1.29, .128 + p.t * .8, .062, .036, .02, .008)); d = min(d, limb(x, y, z, [.06, 1.29, .13 + p.t * .7], [.13, 1.2, .09 + p.t * .5], .012, .012)); }
      if (p.strap) d = min(d, max(abs(x - .1 + (y - 1.25) * .12) - .016, t - p.t - .013, range(y, 1.06, 1.5)), box(x, y, z, .1, 1.335, .1 + p.t, .026, .03, .016, .007));
      if (p.belt) { d = min(d, max(t - p.t - .008, range(y, 1.028, 1.062))); d = min(d, box(x, y, z, .046, 1.02, .1 + p.t * .6, .03, .036, .02, .009), box(x, y, z, .14, 1.012, .05, .02, .038, .034, .009)); }
      if (p.skirt) d = min(d, max(abs(ell(x, y, z, 0, .97, 0, .2, .4, .16)) - .008, range(y, .7, 1.04), .022 - x));
      if (p.cape) d = min(d, max(abs(z + .15 + (1.45 - y) * .06 + Math.sin(x * 60) * .006) - .006, x - .15 - (1.5 - y) * .06, range(y, .42, 1.5)));
      return d;
    };
  }
  function torso(p) {
    if (p.w === "exo") return puffTorso(p);
    var t = p.t, c = p.chest || 1, big = t > .02, n = p.ribs ? 6 : 3, gap = p.ribs ? .03 : .056;
    return function (x, y, z) {
      x = abs(x); var tr = trunk(x, y, z), h = y - 1.365, d, i, l, q;
      // breastplate: slanted faces, a V-shaped lower edge and seams
      var F = p.round ? ell(x, y, z, 0, 1.34, .002, .16 + t * .7, .175, .118 + t * 1.2) : max(z * .9 + x * .43 - .112 - t * 1.25, z * .87 + h * .5 - .108 - t * 1.2, z * .92 - h * .4 - .11 - t * 1.2, tr - t * 2.1);
      d = cham(F, max(y - 1.476 + x * .22, 1.228 + x * .34 - y, x - .15 - t * .5, .004 - z), .012);
      d = cut(d, abs(y - 1.41 + x * .45)); d = cut(d, abs(x), y - 1.4);
      if (c > 1.05) d = min(d, cham(F - .009, max(range(y - x * .2, 1.312, 1.366), range(x, .028, .112), -z), .006));
      if (p.panel) d = min(d, cham(F - .012, max(range(y, 1.27, 1.375), x - .062, -z), .006));
      // back, shoulder straps and the layer under the plates
      q = cham(max(tr - t * 1.4, -z * .96 + x * .2 - .118 - t), max(z + .02, range(y, 1.14 + x * .3, 1.478 - x * .2), x - .15), .01); q = cut(q, abs(x - .05), y - 1.42); q = cut(q, abs(y - 1.27 - x * .3));
      d = min(d, q, cham(tr - t * .85, max(range(x, .05, .135), 1.4 - y), .006), max(tr - .007, range(y, 1.02, 1.49), .06 - hyp(x - .215, y - 1.44)));
      // belly: plates that slide over each other, and the flanks
      for (i = 0; i < n; i++) { l = 1.178 - i * gap; d = min(d, cham(tr - t * (.95 - .22 * i / n), max(range(y - x * .3, l, l + gap * .84), x - (p.ribs ? .125 : .084), -z), .005)); }
      if (!p.ribs) d = min(d, cham(tr - t * .7, max(range(y - x * .3, 1.066, 1.14), .092 - x, abs(z) - .07), .006), cham(tr - t * .8, max(range(y - x * .3, 1.147, 1.215), .092 - x, abs(z) - .08), .006));
      // collar
      d = min(d, cham(abs(hyp(x * .95, z + .016) - .082 - p.collar * .5) - .009 - p.collar * .2, range(y - z * .12, 1.47, 1.505 + p.collar * .9), .004));
      if (p.guard) d = min(d, cham(abs(hyp(x / 1.3, z + .02) - .128 - .02 * p.guard) - .009, range(y + z * .2, 1.45, 1.54 + .05 * p.guard), .006));
      // belt, and the plates that hang from it
      d = min(d, cham(tr - .014 - t * .3, range(y, 1.004, 1.036), .004), box(x, y, z, 0, 1.02, .104 + t * .4, .028, .022, .016, .005));
      if (p.belt) d = min(d, box(x, y, z, .062, 1.008, .098 + t * .4, .022, .03, .02, .007), box(x, y, z, .15 + t * .3, 1.0, .03, .02, .036, .034, .008), box(x, y, z, .07, 1.008, -.112 - t * .3, .034, .03, .018, .008));
      l = min(tr, leg(x, y, z)); d = min(d, cham(l - t * .5 - .004, max(y - .99, .868 + x * 1.05 - y, -z), .006));
      if (big) d = min(d, cham(l - t * .95, max(range(y + abs(z) * .5, .858, .985), .128 - x), .008));
      if (p.console) { d = min(d, box(x, y, z, 0, 1.285, .124 + t * 1.2, .058, .034, .016, .006)); d = groove(d, max(range(x, .012, .016), abs(y - 1.285) - .024, .12 - z), .006); d = min(d, limb(x, y, z, [.058, 1.28, .125 + t], [.128, 1.18, .08 + t], .009, .009)); }
      if (p.strap) d = min(d, cham(tr - t * 1.5 - .014, max(abs(x - .1 + (y - 1.25) * .12) - .015, range(y, 1.05, 1.49)), .004), box(x, y, z, .1, 1.3, .108 + t * 1.2, .024, .028, .016, .006), box(x, y, z, .1, 1.225, .1 + t * 1.2, .022, .026, .016, .006));
      if (p.skirt) d = min(d, max(abs(ell(x, y, z, 0, .97, 0, .2, .4, .16)) - .007, range(y, .7, 1.04), .022 - x));
      if (p.cape) d = min(d, max(abs(z + .15 + (1.45 - y) * .06 + Math.sin(x * 60) * .006) - .007, x - .15 - (1.5 - y) * .06, range(y, .42, 1.5)));
      return d;
    };
  }
  function arms(p) {
    return function (x, y, z) {
      x = abs(x); var a = arm(x, y, z), k = p.pad, t = p.t, d, q, s;
      if (p.loose) { d = max(a - t, range(y, .915, 1.47), .175 - x); d = groove(d, range(y, 1.3, 1.31), .012); d = groove(d, range(y, 1.165, 1.177), .014); d = min(d, max(a - t - .012, range(y, .925, .97)), box(x, y, z, .318, 1.05, .01, .018, .05, .034, .01)); return min(d, max(a - .014, y - .915)); }
      // shoulder plate, cut on a slant, with a second plate sliding out from under it
      s = (x - .2) * .35; q = ell(x, y, z, .216, 1.435, -.012, .084 * k, .088 * k, .09 * k);
      if (p.square) q = max(q - .006, x * .86 + y * .5 - .985 - .012 * k, abs(z + .012) * .8 + x * .6 - .2 - .012 * k);
      d = cham(q, max(1.398 - s - y, .15 - x, (y - 1.505) * .6 + (.17 - x)), .008); d = cut(d, abs(y - 1.42 + s)); if (k > .9) d = cut(d, abs(z + .012), 1.42 - s - y);
      d = min(d, cham(ell(x, y, z, .222, 1.41, -.012, .07 * k, .088 * k, .076 * k), max(range(y + s, 1.352, 1.392), .17 - x), .005));
      if (p.tier) d = min(d, cham(ell(x, y, z, .228, 1.36, -.012, .072 * k, .09, .076 * k), max(range(y + s, 1.302, 1.345), .18 - x), .005));
      d = max(d, -(a - .003));
      if (p.spikes) d = min(d, limb(x, y, z, [.25, 1.5, 0], [.3, 1.57, 0], .015, .002), limb(x, y, z, [.27, 1.47, .03], [.345, 1.51, .05], .014, .002));
      // upper arm: only the outside is covered
      if (!p.bare) d = min(d, cham(a - t * .8, max(range(y - z * .25, 1.215, p.tier ? 1.29 : 1.335), (1.4 - y) * -.02 + .24 - x), .006));
      // elbow, forearm plate that widens towards the elbow, wrist, glove with knuckles
      d = min(d, cham(ell(x, y, z, .268, 1.165, -.05, .042 + t * .3, .046 + t * .3, .03 + t * .3), .012 + z, .004));
      q = cham(a - t * (.55 + (y - .95) * 4 * min(1, p.cuff * .7)), range(y + z * .35, .955, 1.112), .006); q = cut(q, abs(z - .012 - (1.05 - y) * .25), .28 - x); q = cut(q, abs(y + z * .35 - 1.065));
      d = min(d, q); if (p.cuff > .75) d = min(d, box(x - (1.03 - y) * .1, y, z, .312 + t * .5, 1.03, .004, .009 + .004 * p.cuff, .05 * min(p.cuff, 1.15), .02 * p.cuff, .005));
      return min(d, max(a - .0025, y - .93), cham(a - .011, range(y, .91, .94), .002));
    };
  }
  function legs(p) {
    return function (x, y, z) {
      x = abs(x); var l = leg(x, y, z), k = p.knee, t = p.t, d, q, s = (x - .11);
      if (p.loose) { d = max(l - t, range(y, .1, .96), .012 - x); d = groove(d, range(y, .7, .712), .014); d = groove(d, range(y, .4, .412), .014); d = groove(d, range(y, .22, .23), .012); d = min(d, box(x, y, z, .122, .51, .075, .042, .055, .026, .014), box(x, y, z, .195, .72, .01, .02, .07, .045, .012)); }
      else {
        // thigh: a plate over the front and outside, higher at the hip, held by straps
        q = max(l - t * (.75 + (y - .6) * 1.4), z * .92 + abs(s) * .4 - .082 - t); d = cham(q, max(.605 + z * .2 - y, y - .815 - s * 1.1, .028 - z - s * 1.5 - .02), .008);
        d = cut(d, abs(y - .725 - s * .6)); if (!p.bare) d = cut(d, abs(s - .02), y - .72);
        d = min(d, cham(l - .01, range(y, .655, .678), .003), cham(l - .01, range(y, .745, .768), .003));
        if (p.side) d = min(d, cham(box(x, y, z, .182 + t * .5, .735, .0, .01 + .008 * p.side, .068, .04, .008), abs(z) * .7 + y - .81, .004));
        // knee: a cap with a smaller plate above it
        d = min(d, cham(max(ell(x, y, z, .124, .505, .045 + t * .5, .06 * k, .064 * k, .044 * k), z + abs(s - .014) * .6 - .098 - t * .5), .02 - z, .006), cham(l - t * .7, max(range(y - abs(s) * .3, .562, .592), -z), .005)); d = cut(d, abs(abs(y - .505) - .026 * k), .05 - z);
        // shin: a ridged plate in front, a thinner one round the calf
        q = max(l - t * (.8 + (y - .13) * .8), z * .9 + abs(s - .024) * .55 - .056 - t * .95 - (y - .13) * .05); q = cham(q, max(.128 - y, y - .428 - z * .25, -.004 - z), .007); q = cut(q, abs(y - .2 - abs(s - .024) * .5)); q = cut(q, abs(s - .024), max(y - .4, .2 - y));
        d = min(d, q); if (!p.bare) d = min(d, cham(l - t * .65, max(range(y + z * .3, .17, .4), z + .012), .006));
      }
      if (p.pouch) d = min(d, box(x, y, z, .196, .745, .012, .022, .05, .04, .008), box(x, y, z, .19, .77, .012, .03, .014, .046, .005));
      return min(d, boot(x, y, z, l, .011 + t * .15));
    };
  }
  function boot(x, y, z, l, t) { // a sole, a toe cap and two straps
    var d = max(l - t, y - .175 - z * .3, .001 - y), s = l - t - .007; d = min(d, cham(s, range(y, .001, .024), .003), cham(l - t - .006, max(y - .062, .085 - z, .02 - y), .004));
    return min(d, cham(l - t - .006, range(y - z * .3, .148, .176), .003), cham(l - t - .005, range(y + z * .55, .098, .118), .003));
  }
  function pack(p) { // drawn round its own middle
    return function (x, y, z) {
      x = abs(x); var d = box(x, y, z, 0, 0, 0, p.w, p.h, p.d, .028);
      if (p.drum) { d = min(d, limb(x, y, z, [0, -.02, -.06], [.12, -.02, -.06], .1, .1)); return groove(d, max(abs(x - .06) - .004, z + .05), .01); }
      if (p.tanks) d = mix(d, limb(x, y, z, [p.w + .02, -p.h * .7, .008], [p.w + .02, p.h * .6, .008], .035, .035), .014);
      if (p.top) d = min(d, box(x, y, z, 0, p.h + .004, -.004, p.w * .72, .032, p.d * .8, .012));
      if (p.roll) d = min(d, limb(x, y, z, [0, -p.h - .034, -.01], [p.w * .95, -p.h - .034, -.01], .04, .04), limb(x, y, z, [0, p.h + .02, -.01], [p.w * .9, p.h + .02, -.01], .032, .032));
      d = mix(d, box(x, y, z, 0, -p.h * .22, -p.d, p.w * .64, p.h * .46, .028, .016), .014); d = groove(d, range(y, p.h * .37, p.h * .37 + .01), .014); return groove(d, max(range(x, .044, .051), y - p.h * .32), .01);
    };
  }
  // the VGL Tailwind flight suit: bomber jacket with a puffy collar, a small winged pack high on the back with two ribbed hoses over the
  // shoulders, a chest plate with a grille, a fitted waist with round buckles and hanging straps, straight trousers over the boots
  function tailwind(X, x, y, z, t, a, l, d) {
    if (y < .8) return min(X < 0 && y > .5 ? min(d, cham(l - .027, max(range(y, .61, .77), abs(z - .005) - .046, .045 - (x - .11)), .004), cham(l - .031, max(range(y, .725, .775), abs(z - .005) - .048, .045 - (x - .11)), .003)) : d, y < .4 ? min(cham(l - .0215, range(y, .083, .1), .002), boot(x, y, z, l, .0085)) : 9, max(a - .002, y - .945));
    function pipe(pts, r) { if (y < 1.25) return 9; var m = 9; for (var i = 1; i < pts.length; i++) m = min(m, limb(X, y, z, pts[i - 1], pts[i], r, r)); return m; }
    var rib = y < 1.25 ? 0 : .0016 * Math.sin((y - z) * 400 + x * 210), low = min(t, l), q, u;
    // collar: thick, higher at the back, open in front, stitched into sections
    q = y - 1.523 + z * .3; u = hyp(x, z + .012); d = mix(d, max(hyp(u - .112, q * .7) - .041 + .004 * abs(Math.sin(Math.atan2(x, -z - .012) * 5)), z > .04 ? .052 - x : -1), .012); d = min(d, hyp(u - .158, q + .045) - .0065);
    // jacket: yoke seams, a waistband, oval elbow patches and ribbed cuffs
    d = cut(d, abs(y - 1.385 - x * .25), max(z, .06 - x)); d = cut(d, abs(y - 1.335 + (x - .2) * .5), .175 - x); d = min(d, cham(a - .0115, max((hyp((y - 1.15) / .075, (x - .27) / .05) - 1) * .05, z + .035), .004)); d = min(d, cham(a - .0125 - .0014 * Math.sin(y * 620), range(y, .94, .985), .003));
    // the pack on the back
    if (z < .02) {
      q = 1.475 - y; d = min(d, cham(t - .066, max(range(y, 1.255 - x * .1, 1.47), x - .032 - q * .28), .012), cham(t - .05, max(range(y, 1.17 + x * .12, 1.44), x - .055 - q * .42, .02 + q * .28 - x), .01), cham(t - .078, max(range(y, 1.437, 1.472), x - .026), .005));
      d = cut(d, abs(y - 1.37 - max(0, x - .02) * .6), x - .07); d = cut(d, abs(x - .034 - q * .27), range(y, 1.27, 1.46)); d = cut(d, abs(abs(y - 1.35) % .012 - .006), max(abs(x - .092 - (1.35 - y) * .36) - .01, range(y, 1.29, 1.4)));
    }
    // the hoses: over both shoulders; the left one loops across the chest
    q = pipe([[.017, 1.462, -.182], [.06, 1.555, -.185], [.118, 1.6, -.12], [.162, 1.57, -.03], [.158, 1.505, .06]], .0125);
    u = pipe([[-.017, 1.462, -.182], [-.06, 1.555, -.185], [-.118, 1.6, -.12], [-.162, 1.57, -.03], [-.158, 1.505, .055], [-.12, 1.44, .115]], .0125);
    d = min(d, q + rib, u + rib, pipe([[.158, 1.505, .06], [.145, 1.42, .13], [.12, 1.33, .165], [.07, 1.285, .172], [.015, 1.295, .16]], .0125) + rib);
    // chest plate with the grille on the right side, and a small valve where the hose ends
    d = min(d, cham(t - .034, max(range(y, 1.285, 1.43 - x * .25), x - .118, -z), .01), box(X, y, z, .0, 1.3, .142, .02, .016, .016, .005)); q = box(X, y, z, -.055, 1.37, .131, .027, .044, .02, .006); d = min(d, q > .004 ? q : q + (abs(X + .055) < .019 && abs(y - 1.37) < .035 ? .0035 * (1 + Math.sin(y * 640)) : 0)); d = cut(d, abs(y - 1.315), max(-z, x - .118));
    // waist: a stiff fitted band with panels, round buckles behind the hips, and the straps that hang from them
    d = min(d, cham(t - .0215, range(y, .99 - max(0, .06 - x) * .4, 1.125), .008)); d = cut(d, abs(y - 1.075), .24 - x); d = cut(d, abs(x - .055 - abs(y - 1.06) * .5), range(y, 1.0, 1.13)); d = cut(d, x, max(-z, y - 1.24));
    d = min(d, cham(hyp(x - .088, y - 1.085) - .021, max(t - .034, z), .004), cham(low - .0265, max(abs(x - .088 - (1.07 - y) * .12) - .0125, range(y, .84, 1.07)), .003), cham(low - .0275, max(abs(x - .112) - .0125, range(y, .85, 1.24), -z), .003));
    // front of the hips: quilted seams shaped like a deep U, and a slanted pocket on each side
    q = .965 + min(max(0, x - .04) * 1.7, .06); d = cut(d, abs(y - q), max(-z, x - .13)); d = cut(d, abs(y - .9 + (x - .1) * 1.1) * .67, max(.01 - z, abs(x - .115) - .034));
    return min(d, max(a - .002, y - .945)); // gloves; the trousers, a box pocket on the right thigh and the boots are at the top
  }
  // the Xanthule flight suit: slim cloth under hard plates, a folded cowl that stands out behind the neck, layered shoulder caps with a
  // point, a wedge on the chest over slanted ribs, a cloth flap and skirt, flared forearm guards and knee-high boots
  var xanT, xanA, xanL, xanH;
  function xanthule(X, x, y, z, t, a, l, d, T0, A0, L0) { // T0, A0, L0: no armor over the torso, arms, legs
    if (!xanT) {
      xanT = drawing("F 21 -5,140.5 2,140.8 5.4,144 8,150 14.5,149 10,139.5 5.4,130.5 .3,120.5 -5,120.5|LF -5,131 5.6,132.4|LF 0,138.4 3,138.8 7.4,143 10.6,149|" +
        "F 15 10.4,141.4 13,143 17,137 17.6,124.6 13.4,127.6 11.8,133.4|" + [0, 1, 2].map(function (i) { var u = i * 2.2, v = i * 2.8; return "PF 13 .95 " + (4.4 + u) + "," + (127 + v) + " " + (6.2 + u) + "," + (119.4 + v) + " 18," + (113.4 + v * 1.12) + "|"; }).join("") +
        "LF 0,109.6 3.6,109.6 7,116.6 5,123|" +
        "B 14 -5,146 12,146 15.5,137 16.5,126 9,117 5,113.5 -5,113.5|LB 16,133 7,122|LB 16,128.6 6.6,117.6|LB 14.6,137.6 7.4,127.6|LB 0,122 0,113|", "torso");
      xanH = drawing("F 11 5.4,94 7,101.4 10.4,105.6 19,108 19,102.6 12.6,101 8.8,96|PB 10 2.1 -5,105.2 19,105.4|DS 17 1 105.4 2.3|DS 21 1 105.4 1.3|", "torso");
      xanA = drawing("R 9 97 111.6|S 14 -6,99 4.4,98 6,108 4,114.6 -2,117 -7.6,113|LS -6,104 5.6,106|QS 19 -.6 111.8 1.3 1.3|R 8 93.4 96.4|S 7 -4,92.6 4.4,92.6 4,86.6 -3,87.4|LS 0,136 0,122|", "arms");
      xanL = drawing("S 13 -3.6,85 2.6,83.6 4.6,76 3.4,67 1,58.6 -2.4,66 -4.4,76|LS -1,82 1.4,73 0,63|R 10 9 45.5 -.55|F 15 -6.4,43 -7,49.6 0,54.6 7,49.6 6.4,43 0,46.4|F 11 -6.6,50.6 -6.8,53.4 0,59 6.8,53.4 6.6,50.6 0,56|B 14 -7,40 -7,46.4 0,43.6 7,46.4 7,40 0,37.6|LS -1,42 1,14|LF -5,18 0,15.4 5,18|", "legs");
    }
    var q, e, w, m, u;
    if (T0 && L0 && y > .66 && y < 1.07) { // the skirt: a flap in front with stitched lines, a panel on each side, one long edge at the back
      e = max(0, 1.05 - y) * .1; w = .121 + e * .7; q = (hyp(x / (.156 + e), (z + .014) / w) - 1) * w + .0022 * Math.sin(X * 52 + y * 5) * ramp(y, 1.0, .85);
      m = z > 0 ? min(max(x - .078 - (y > .8 ? (y - .8) * .05 : (y - .8) * .22), .712 + x * .12 - y), max(.093 - x, .775 - (x - .09) * .2 - y)) : .8 - x * .15 - y;
      u = cut(q, abs(x - .02), max(.05 - z, y - 1.02)); u = cut(u, abs(x - .052 + (y - .8) * .06), max(.05 - z, y - 1.02)); u = cut(u, x, max(z, y - 1.0)); // stitched lines, on the outside only
      d = min(d, max(q + (u - q) * .7 - .0045, -.0075 - q, m, y - 1.05)); d = xanH(X, x, y, z, min(t, l, max(q - .0045, y - 1.05)), d);
    }
    if (T0 && y > .84) d = xanT(X, x, y, z, min(t, l), d); if (A0 && x > .15) d = xanA(X, x, y, z, a, d); if (L0 && y < .92) d = xanL(X, x, y, z, l, d);
    if (T0 && y > 1.15 && z < .12) { // the cowl: a slanted top, a keel down the back, open round the neck; its edges run over the shoulders to the wedge
      q = max((z + .06) * -.486 + (y - 1.592) * .874 + x * .34, (z + .202) * -.93 - (y - 1.506) * .275 + x * .24, x - .07 - (y - 1.22) * .4, (z + .06) * .7 + (y - 1.595) * .714 + x * .3, z - .06, 1.2 - y) * .93; q = max(q, y > 1.45 ? .086 - hyp(x, z + .014) : -1);
      q = cut(q, abs(y - 1.494 + x * .2 - (z + .19) * .3), z + .06); q = cut(q, abs(x - .052 - (y - 1.3) * .24), max(z + .05, y - 1.46));
      d = min(d, q); d = min(d, limb(x, y, z, [.108, 1.488, .02], [.07, 1.437, .094], .015, .011));
    }
    if (T0 && y > 1.44 && y < 1.54) d = min(d, cham(abs(hyp(x, z + .014) - .07 - (1.5 - y) * .25) - .0055, range(y - z * .12, 1.455, 1.522), .003)); // the inner collar
    if (T0 && A0 && x > .11 && y > 1.28) { // shoulder caps: a lower layer with a point on the upper arm, an upper one drawn out to the side, and a fin along the inner edge
      e = abs(z + .012); q = cham(ell(x, y, z, .207, 1.41, -.014, .063, .118, .069), max(1.308 + e * .95 - y, .155 - x), .004);
      m = mix(ell(x, y, z, .2, 1.442, -.012, .08, .076, .083), limb(x, y, z, [.235, 1.475, -.014], [.288, 1.474, -.016], .046, .026), .05); m = cham(m, max(1.412 + e * .22 - (x - .2) * .12 - y, .152 - x), .004);
      m = min(m, max(abs(x - .157 - (y - 1.45) * .12) - .0048, hyp(y - 1.436, z + .012) - .096 - max(0, y - 1.48) * .25, 1.425 - y));
      d = min(d, max(q, -.02 - q), m);
    }
    if (A0 && x > .25 && y > .95 && y < 1.26) { // the forearm guard flares out to a point above the elbow
      e = x - .3 - max(0, y - 1.04) * .2; d = min(d, cham(abs(e) - .0052, max(1.02 - y, abs(z + .022 - (1.1 - y) * .28) - .049 + max(0, y - 1.165) * .72, y - 1.23), .003));
    }
    return min(d, y > .94 ? 9 : max(a - .002, y - .945), y < .3 ? boot(x, y, z, l, .0085) : 9);
  }
  // under = the armor worn over it ("t" torso, "a" arms, "l" legs): no padding there, or it would stick out through thin plates
  function near(v, c, w) { v = (v - c) / w; return v > 2.6 || v < -2.6 ? 0 : Math.exp(-v * v); }
  function ridge(u) { u = 1 - abs(Math.sin(u)); return u * u * u; }
  function body(p, under) {
    var T0 = !/t/.test(under), A0 = !/a/.test(under), L0 = !/l/.test(under);
    return function (X, y, z) {
      var x = abs(X), t = y > .74 ? x > .26 ? x - .19 : trunk(x, y, z) : 9, a = x > .09 && y > .68 ? arm(x, y, z) : 9, l = y < 1.1 ? x > .28 ? x - .21 : leg(x, y, z) : 9, hd = y > 1.34 ? x > .2 ? x - .1 : head(x, y, z) : 9, s = x - .11, f = p.flight, d, q;
      if (f) { // a flight suit: looser cloth with folds, a harness and a life vest
        // folds gather where the cloth has to bend: elbows, armpits, waist, hips, knees, and where it is tucked into gloves and boots
        var side = X < 0 ? 1.7 : 0;
        var raw = min(t, a, l, hd); if (raw > (p.xan ? .2 : .13)) return raw - (p.xan ? .15 : .08); if (raw < -.05) return raw;
        var warp = Math.sin(y * 19 + side) * .9 + Math.sin(z * 31 - y * 13 + side * 2) * .8, some = Math.sin(z * 47 + x * 23 + y * 16 + side * 3); some = some > 0 ? .25 + .75 * some : .25; // no two folds are alike, and none runs all the way round
        var fa = a < .05 ? .0075 * some * (near(y, 1.17, .055) + .6 * near(y, .995, .028) + .4 * near(y, 1.37, .05)) * ridge(y * 44 + z * 52 + warp) : 0;
        var fl = l < .055 ? .0085 * some * (near(y, .505, .07) + (p.tail ? 1 : .7) * near(y, p.tail ? .15 : .262, .05) + .5 * near(y, .84, .05)) * (p.xan && y < .47 ? 0 : 1) * ridge(y * 40 + (z < 0 ? -1 : 1) * s * 44 + z * 16 + warp) + .0022 * Math.sin(s * 58 + z * 40 + y * 7 + side) * near(y, .66, .13) : 0;
        var ft = t < .05 ? .005 * some * near(y, 1.14, .045) * ridge(y * 46 - x * 36 + warp) : 0;
        var hem = p.tail ? .085 : .2, A = a - (y > .945 ? .0065 + .003 * near(y, 1.0, .03) + fa : 0), G = l - (y > hem ? .0105 + (p.tail ? .007 * near(y, .3, .2) : .005 * near(y, .27, .05)) + fl : .001), B = t - .009 - .003 * near(y, 1.1, .05) - ft; if (p.tail) { A -= .0045 * near(y, 1.3, .12); B -= y > 1.12 ? .006 * ramp(y, 1.12, 1.17) : 0; } if (p.xan) { A += .0035; G += .005; B += .0045; }
        d = min(join(join(B, hd, .03), A, .035), join(B, G, .04)); if (!p.xan) d = cut(d, x, max(.96 - y, -z, y - 1.5)); d = cut(d, abs(y - 1.4 + x * .3), max(z, x - .16)); d = cut(d, abs(z + .008), max(range(y, .25, .93), .12 - x));
        if (p.xan) return xanthule(X, x, y, z, t, a, l, d, T0, A0, L0);
        if (d > .11) return d - .075; if (d < -.045) return d; // far from the cloth there is nothing to draw: skip the details
        if (p.tail) return tailwind(X, x, y, z, t, a, l, min(d, max(hd - .012 - .002 * Math.sin(Math.atan2(x, z + .015) * 34), range(y, 1.48, 1.56))));
        // the life vest: a thick collar and two pads down the chest, with a buckle
        d = min(d, cham(t - .046, max(abs(x - .083 + (1.3 - y) * .06) - .036, range(y, 1.2, 1.47), -.02 - z), .012), max(hyp(hyp(x, z + .02) - .098, (y - 1.497) * .8) - .027, z - .06)); d = cut(d, abs(y - 1.335), max(-z, x - .13));
        // the harness: straps crossing on the back to one ring, round the chest, and loops round the thighs
        var st = min(max(abs(x - .02 - max(0, y - 1.25) * .42) - .015, range(y, 1.24, 1.47), z), max(abs(x - .02 - max(0, 1.25 - y) * .4) - .015, range(y, 1.0, 1.26), z), range(y, 1.19, 1.215), max(abs(x - .06) - .014, range(y, 1.0, 1.2), -z));
        d = min(d, cham(t - .029, st, .004), max(disc2(x, y, z, 1.25, -.02), -.2 - z), box(x, y, z, 0, 1.203, .128 + OUT * .6, .026, .021, .01, .005), cham(l - .034, max(abs(y - .81 - s * .3) - .014, .012 - x), .004));
        // pockets: thighs, shins and the upper arm; and a pouch on the hip
        d = min(d, cham(l - .036, max(range(y, .6, .755), .035 - s * .6 - z, abs(s) - .05), .006), cham(l - .034, max(range(y, .3, .41), abs(z + .012) - .04, .03 - s), .006), cham(a - .024, max(range(y, 1.28, 1.37), abs(z + .01) - .032, .2 - x), .005), box(x, y, z, .165, .93, -.02, .022, .045, .035, .008)); d = cut(d, abs(y - .725), max(.0 - z, abs(s) - .05, l - .04)); 
      } else {
        d = min(join(join(t - .005, hd, .04), a - (y > .93 ? .005 : 0), .035), join(t - .005, l - (y > .2 ? .005 : 0), .04));
        // cloth panels: seams that follow the body
        d = cut(d, abs(y - 1.4 + x * .55), max(z < 0 ? 1 : -1, x - .15)); d = cut(d, abs(x - .098 + (1.2 - y) * .12), range(y, 1.05, 1.36)); d = cut(d, abs(x - .06), max(range(y, 1.05, 1.42), z));
        d = cut(d, abs(z + .008), max(range(y, .6, .93), .12 - x)); d = cut(d, abs(y - .66 - s * .7), -.02 - z); d = cut(d, abs(y - 1.335 + (x - .2) * .4), .17 - x); d = cut(d, abs(y - 1.055), .24 - x);
        // ribbed cloth where it has to bend: the waist, the elbows and behind the knees
        q = Math.sin(y * 330) * .0024; if (y > 1.06 && y < 1.2 && x > .1 - (1.2 - y) * .1) d += q; if (x > .2 && y > 1.13 && y < 1.21) d += q * .5; if (y > .45 && y < .56 && z < .02) d += q;
        // padding: chest, shoulders, thighs, knees and shins
        if (T0) d = min(d, cham(t - .015, max(range(y - x * .25, 1.262, 1.372 - x * .5), range(x, .016, .108), -z), .006)); if (A0) d = min(d, cham(a - .015, max(range(y + (x - .2) * .5, 1.36, 1.46), .2 - x), .006));
        if (L0) d = min(d, cham(l - .015, max(range(y, .6, .8 + s * .8), .02 - s - z * .3), .006));
        if (L0) d = min(d, cham(l - .02, max(range(y, .452, .558), .03 - z, abs(s - .012) - .042), .008), cham(l - .014, max(range(y - abs(s - .02) * .4, .22, .42), .012 - z), .006)); d = cut(d, abs(y - .505), .04 - z);
        // a small life support unit on the chest and one on the back
        if (T0) d = min(d, box(x, y, z, 0, 1.225, .1 + OUT, .036, .024, .014, .006), cham(t - .024, max(range(y, 1.18, 1.4 - x * .3), x - .066, z), .008), limb(x, y, z, [.036, 1.225, .1 + OUT], [.105, 1.17, .05 + OUT], .006, .006));
      }
      d = min(d, cham(hyp(hyp(x, z + .016) - NECK, y - 1.508) - .017, range(y, 1.496, 1.522), .003));                     // neck ring
      d = min(d, cham(t - .014, range(y, 1.0, 1.03), .003), box(x, y, z, 0, 1.015, .104 + OUT, .022, .019, .012, .005), box(x, y, z, .142 + OUT * .6, 1.005, .02, .018, .028, .028, .006)); // belt
      d = min(d, max(a - .0018, y - .93), cham(a - .0075, range(y, .918, .945), .002), box(X, y, z, .314, 1.0, .03, .012, .034, .024, .006));   // gloves, and the mobiGlas on the left arm
      d = min(d, boot(x, y, z, l, .0075), max(l - (f ? .012 : .008), range(y, .1, .25))); return f ? min(d, cham(l - .017, min(range(y, .225, .25), range(y, .125, .145)), .003)) : d;
    };
  }

  // ---------- drawn sets: every set is a drawing, traced by eye from how the armor looks in pictures. Lengths in cm, thickness in mm.
  // One item per "|". F, B, S = seen from the front, the back, the side; a small first letter = on one side only (x above 0 is the wearer's left).
  //   F th x,y ..      plate with this outline          LF x,y ..        seam                  PF th w x,y ..   strap along a line, w = half width
  //   QF th x y hx hy  square pad or pouch              DF th x y r      round disc            GF th x y hx hy pitch   pad with ribs
  //   NF depth x,y ..  dent                             R th y0 y1 tilt  band all round        U th y0 y1 pitch wave   thick quilted layer
  //   X x y z hx hy hz r tz tx   box, turned tz and tx degrees            E x y z a b c ymin slope   cap, a piece of a ball
  //   T r rib x,y,z .. hose     H r1 r2 x,y,z x,y,z   horn     C r th y0 y1 tilt open   collar     KF th flare y0 x,y ..   hanging cloth     V th y0 y1   vest
  // On arms and legs x and z are measured from the middle of the limb; X, E, T and H always use real places
  function outline(P) {
    var n = P.length, x0 = 9, x1 = -9, y0 = 9, y1 = -9, i; for (i = 0; i < n; i++) { x0 = min(x0, P[i][0]); x1 = max(x1, P[i][0]); y0 = min(y0, P[i][1]); y1 = max(y1, P[i][1]); }
    return function (x, y) {
      var q = max(x0 - x, x - x1, y0 - y, y - y1); if (q > .02) return q; var m = 9, inside = false;
      for (var i = 0, j = n - 1; i < n; j = i++) {
        var a = P[i], b = P[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], h = (wx * ex + wy * ey) / (ex * ex + ey * ey); h = h < 0 ? 0 : h > 1 ? 1 : h; ex = wx - ex * h; ey = wy - ey * h; q = ex * ex + ey * ey; if (q < m) m = q;
        if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
      }
      m = Math.sqrt(m); return inside ? -m : m;
    };
  }
  function trail(P) {
    return function (x, y) { var m = 9; for (var i = 1; i < P.length; i++) { var a = P[i - 1], ex = P[i][0] - a[0], ey = P[i][1] - a[1], wx = x - a[0], wy = y - a[1], h = (wx * ex + wy * ey) / (ex * ex + ey * ey); h = h < 0 ? 0 : h > 1 ? 1 : h; m = min(m, hyp(wx - ex * h, wy - ey * h)); } return m; };
  }
  var AXIS = { torso: null, helmet: null, arms: [[1.445, .185, -.012], [1.165, .262, -.03], [.925, .298, .04]], legs: [[.93, .092, 0], [.5, .122, .02], [.095, .142, -.022]] }, GATE = { torso: [.0, .0, .07], helmet: [.0, .0, .03], arms: [0, 0, 0], legs: [0, 0, 0] };
  function drawing(text, part) {
    var G = GATE[part], ax = AXIS[part], thick = 0, items = text.split("|").filter(Boolean).map(function (t) {
      var w = t.trim().split(/\s+/), k = w.shift(), up = k.toUpperCase(), one = k !== up, a = up[0], side = up[1] || (/[FBS]/.test(a) ? a : ""), pts = w.filter(function (v) { return v.indexOf(",") > 0; }).map(function (v) { return v.split(",").map(function (n) { return n / 100; }); }), n = w.filter(function (v) { return v.indexOf(",") < 0; }).map(Number);
      var g = side === "F" ? function (x, z) { return G[0] - z; } : side === "B" ? function (x, z) { return z - G[1]; } : function (x, z) { return G[2] - x; }, th = n[0] / 1000, m, lo = 9, hi = -9, bev = .006; pts.forEach(function (p) { lo = min(lo, p[1]); hi = max(hi, p[1]); });
      function flat(m2) { return function (X, x, y, z, s, d) { if (s - th >= d) return d; var h = side === "S" ? z : one ? X : x; return cham(s - th, max(m2(h, y), g(x, z)), bev); }; }
      var f, c = n.map(function (v) { return v / 100; }); if (part === "arms" && (a === "E" || a === "X")) { c[0] -= c[0] < 0 ? -.007 : .007; if (a === "E") { c[3] *= .9; c[4] *= .93; c[5] *= .9; } }
      if (a === "L") { m = trail(pts); return { cut: 1, lo: lo, hi: hi, f: function (X, x, y, z) { return g(x, z) > .01 ? 1 : m(side === "S" ? z : one ? X : x, y); } }; }
      if (a === "N") { m = outline(pts); return { dent: 1, lo: lo, hi: hi, f: function (X, x, y, z, s) { return max(m(side === "S" ? z : one ? X : x, y), g(x, z), -(s + th)); } }; }
      if ("FBS".indexOf(a) >= 0 && k.length === 1) { thick = max(thick, th); bev = min(.007, .0025 + th * .13); m = outline(pts); f = flat(m); }
      else if (a === "P") { thick = max(thick, th); m = trail(pts); lo -= c[1]; hi += c[1]; bev = .003; f = flat(function (h, y) { return m(h, y) - c[1]; }); }
      else if (a === "Q" || a === "G") { thick = max(thick, th); lo = c[2] - c[4]; hi = c[2] + c[4]; bev = .004; f = flat(function (h, y) { return max(abs(h - c[1]) - c[3], abs(y - c[2]) - c[4]); }); if (a === "G") { m = f; f = function (X, x, y, z, s, d0) { var d = m(X, x, y, z, s, d0); return d > .01 ? d : max(d, s - th + .0035 + .0035 * Math.sin(y * 6.283 / c[5])); }; } }
      else if (a === "D") { thick = max(thick, th); lo = c[2] - c[3]; hi = c[2] + c[3]; f = flat(function (h, y) { return hyp(h - c[1], y - c[2]) - c[3]; }); }
      else if (a === "R") { thick = max(thick, th); lo = c[1] - .05; hi = c[2] + .05; f = function (X, x, y, z, s) { return cham(s - th, range(y + z * (n[3] || 0), c[1], c[2]), .004); }; }
      else if (a === "U") { thick = max(thick, th * 1.3); lo = c[1]; hi = c[2]; f = function (X, x, y, z, s) { return cham(s - th * (.8 + .25 * abs(Math.sin((y + (n[4] || 0) * .01 * Math.sin(z * 30 + x * 20)) * 3.1416 / c[3]))), range(y, c[1], c[2]), .012); }; }
      else if (a === "V") { th = max(th, .0095); thick = max(thick, th); lo = c[1]; hi = c[2]; f = function (X, x, y, z, s) { return max(s - th, range(y, c[1], c[2]), .06 - hyp(x - .215, y - 1.44)); }; }
      else {
        if (a === "X") { var tz = (n[7] || 0) * Math.PI / 180, tx = (n[8] || 0) * Math.PI / 180, cz = Math.cos(tz), sz = Math.sin(tz), cx = Math.cos(tx), sx = Math.sin(tx); f = function (X, x, y, z) { var u = (one ? X : x) - c[0], v = y - c[1], q = z - c[2], r = u * cz + v * sz; v = v * cz - u * sz; u = v * cx + q * sx; q = q * cx - v * sx; return box(r, u, q, 0, 0, 0, c[3], c[4], c[5], c[6] || .004); }; }
        else if (a === "E") f = function (X, x, y, z) { return cham(ell(x, y, z, c[0], c[1], c[2], c[3], c[4], c[5]), c[6] - y - (x - c[0]) * (n[7] || 0), .006); };
        else if (a === "T") f = function (X, x, y, z) { var h = one ? X : x, d = 9; for (var i = 1; i < pts.length; i++) d = min(d, limb(h, y, z, pts[i - 1], pts[i], c[0], c[0])); return n[1] && d < .02 ? d + .0013 * Math.sin((y + h * .8 + z * .8) * 420) : d; };
        else if (a === "H") f = function (X, x, y, z) { return limb(one ? X : x, y, z, pts[0], pts[1], c[0], c[1]); };
        else if (a === "C") f = function (X, x, y, z) { return cham(abs(hyp(x / 1.12, z + .018) - c[0] + (y - c[2]) * .32) - th2, max(range(y + z * (n[4] || 0), c[2], c[3]), n[5] && z > 0 ? c[5] - x : -1), .005); };
        else if (a === "K") { m = outline(pts); f = function (X, x, y, z) { var e = max(0, c[2] - y) * n[1], rx = .163 + e, rz = .128 + e, q = (hyp(x / rx, z / rz) - 1) * rz; return max(abs(q + .005 * Math.sin((side === "S" ? z : x) * 75)) - th, m(side === "S" ? z : one ? X : x, y), g(x, z)); }; }
        var th2 = n[1] / 1000; // how high up it can be: a point further away than what is there already need not look
        if (a === "X") { m = c[3] + c[4] + c[5]; lo = c[1] - m; hi = c[1] + m; } else if (a === "E") { lo = c[1] - c[4]; hi = c[1] + c[4]; } else if (a === "C") { lo = c[2] - .12; hi = c[3] + .12; } else if (a !== "K") { m = max(c[0], a === "H" ? c[1] : 0) + .003; lo -= m; hi += m; }
        return { solid: 1, lo: lo, hi: hi, f: f };
      }
      return { lo: lo, hi: hi, f: f };
    });
    return function (X, x, y, z, s, d) { // d = what is there already
      var px = x, pz = z, i, q, it, near = s < thick + .045;
      if (ax) { var a = ax[0], b = ax[1]; if (y < b[0]) { a = b; b = ax[2]; } i = (y - a[0]) / (b[0] - a[0]); i = i < 0 ? 0 : i > 1 ? 1 : i; px = x - a[1] - (b[1] - a[1]) * i; pz = z - a[2] - (b[2] - a[2]) * i; }
      if (!near) d = min(d, s - thick);
      for (i = 0; i < items.length; i++) {
        it = items[i]; q = max(it.lo - y, y - it.hi); if (it.solid) { if (q < d) d = min(d, it.f(X, x, y, z)); continue; } if (!near) continue;
        if (it.cut) { if (q < .01 && d < .012) d = cut(d, it.f(X, px, y, pz)); } else if (it.dent) { if (q < .01) d = max(d, -it.f(X, px, y, pz, s)); } else if (q < d) d = min(d, q > .045 ? q : it.f(X, px, y, pz, s, d));
      }
      return d;
    };
  }
  function drawn(part, text) { // body, arms or legs of a drawn set
    var g = drawing(text, part);
    return function (X, y, z) {
      var x = abs(X), s = part === "torso" ? trunk(x, y, z) : part === "arms" ? arm(x, y, z) : leg(x, y, z), d; if (s < -.03) return -.012 - s; d = g(X, x, y, z, s, 9);
      if (part === "arms") d = min(d, max(s - .0025, y - .93), cham(s - .011, range(y, .91, .94), .002)); if (part === "legs") d = min(d, boot(x, y, z, s, .009));
      return max(d, -.012 - s);
    };
  }
  // pieces that many sets share
  var BK = "B 13 -5,147 11,147 14,136 11,120 -5,115|LB -5,132 13,135|LB 5,146 5,133|QB 24 0 133 4.5 7|", BH = "B 24 -5,148 12,148 15,137 12,121 -5,116|LB -5,132 14,135|QB 40 0 135 7 9|QB 48 0 137 4 5|R 14 106 115|", BELT = "R 15 100.5 104.2|QF 24 0 102.3 2.8 1.9|", HIPS = "QF 34 10 100.5 2.8 4|QS 34 -1 100.5 4 4.4|", ST = "PF 20 2.1 8,140 9.5,150|PB 20 2.1 8,138 9.5,150|";
  var BODY = {
    mk4: BH + "C 12.6 15 146 153 .35 0|F 34 -5,146 4,145.5 12.5,141 15,133 14,126 9.5,122.5 -5,122.5|F 47 -5,150 4,150 10,151 11,145 4,140.5 -5,139|LF -5,145 4,145 9,149|QF 40 0 134 3 .7|F 27 -5,121 10,121 12.5,116.5 8,113 -5,113|F 30 -5,112 8,112 12.5,108.5 11.5,103.5 -5,100|LF 6,107 -5,104.5|S 32 -7,133 4,135 6,128 3,121 -6,121|DS 37 -1 128 2.6|S 26 -8,118 6,119 7,105 -7,104|PF 18 .8 11.8,120 10.5,112|",
    bokto: BH + "C 13 20 145 152 .3 0|F 34 -5,145 8,147 14,142 15.4,133 10,127 -5,126|LF -5,137 14,139|H 1.9 1.5 6,146,13 7.4,139,17|H 1.5 .3 7.4,139,17 5,132,19|QF 46 11.4 130 2 4|QF 46 6 133 2.6 3|R 20 106 125|LF -5,118 15,118|LF -5,112 15,112|H .9 .1 3,110,12 4.4,104,15|" + BELT + HIPS + "KF 7 .16 102 -5,103 6,103 6,56 2,50 -5,52|LF 0,100 0,56|",
    adp: BH + "C 12 13 146 152 .3 0|F 42 -5,147 6,147.5 11,144 14.8,139 15.5,131 12.5,127 6.5,125 4,128 -5,128|QF 47 0 139.5 3.2 1|LF -5,136.5 7,136.5 14,140|LF 6,147 7.5,136.5 6.5,126|DF 46 10 141 1.7|F 29 7,124 15.5,128.5 15.5,117 8.5,115.5|LF 8,120.5 15,123.5|LF 11,126 11,116|PF 44 2.8 9,142 10.5,151|PB 34 2.8 9,140 10.5,151|F 17 -5,127 5,127 7.5,121 6.5,117.5 -5,117.5|R 13 111.8 116.5|R 13 106 111|QF 19 4.4 109 2.4 1.3|" + BELT + "QF 28 10.5 102.3 2.6 2.4|",
    pab: BK + ST + "C 9.5 8 148 153 .2 3|F 17 -5,145 8,147 13,141 14.6,134 12,130 4,127 -5,127|PF 23 .9 10,147 8.5,138 3.5,130.5 -5,129.5|QF 22 0 142 4 1.2|LF -5,136 7,136|t .75 0 -9.5,141,11 -5,136.5,14 1,133.5,15 7.5,131,14|t .75 0 -8.5,143,10 -4,138.5,13.8 2,135.5,15 8.5,133,13.6|F 11 -5,126 8.5,127 12,118.5 9.5,105 -5,102|LF -5,117.5 12,120|LF 5,117.5 4,103|LF 8,127 5,117.5|QS 20 2 112.5 5 2.6|QS 26 4 112.5 1.6 2|F 14 11.5,128 14.5,130 14.5,108 10.5,106|",
    recon: BK + ST + "C 9.5 7 147.5 152 .2 3|F 20 -5,143.5 5,144 8,148 11.5,146 13.6,141 14.2,133 9,126.5 4,122.5 -5,122.5|F 26 -5,144 5,144 3.6,138 -5,138|LF 8,147 9.5,136 5,126|QF 25 0 124.3 3.6 .6|F 11 -5,121.5 5,121.5 14,130 14,110 8,107 -5,106|QF 20 0 113.5 1.9 3|S 18 -8,116 8,116 8,107 -8,107|QS 26 3 111.5 2 3|",
    fbl: BK + "C 9.5 8 147.5 152 .2 3|F 20 -5,143.5 5,144 8,148.5 12,146.5 14,141 15,133 13,126 7,121 5,116 -5,116|NF -13 -5,146 5,146 3.8,138.5 -5,138.5|LF 5,121 9,130 8.5,147|QF 25 0 129 1.6 .5|F 17 6,117 14.5,123 14.5,110 8,109|NF -11 9,117 11,117.5 11,112.5 9,112|F 24 -5,120 3,120 5,112 -5,112|PF 27 2.6 8,141 10,151|PB 27 2.6 8,139 10,151|QF 32 9 145 1 1.7|S 17 -8,122 8,122 8,110 -8,110|QS 24 3 115 1.7 2.6|",
    mkx: BK + "C 10.5 9 147 152.5 .2 0|F 19 -5,144.5 4,144.5 10,147 13.4,141 14.7,133 11.5,127.5 4.5,126 -5,127.5|LF -5,140 4,140 10,143|QF 28 0 131.5 2.2 2.2|PF 25 .9 2,133.5 9.5,137.5|PF 25 .9 2,130 9,125.5|LF 5,144 4,133|F 15 -5,125 4.6,124.6 4.6,119.8 -5,119.8|F 14 -5,119 4.6,119 4.2,114 -5,114|F 13 -5,113.2 4.2,113.2 3.4,107.6 -5,107.6|LF .1,126 .1,107|F 16 6,124.5 13,128.5 14.2,113 11,103 7,106|LF 6,117.5 14,121.5|LF 7,111 14,115|S 16 -7,127 5,129 6,106 -6,104|LS -7,117 6,119|PF 24 2.4 7,145 10,151|PB 24 2.4 7,143 10,151|QF 29 9.5 147 1.2 1.6|S 24 -4,132 2,133 3,128 -3,127|",
    mkv: BK + ST + "C 9.5 9 147.5 152 .2 0|F 16 1.2,144 8,146 13,140 14.4,133 10,128 1.2,129.5|F 20 -5,146 2,146 1.4,128 -5,128|F 12 1,126.5 8,126 13.5,130 13,120 6,121 1,122|F 12 1,121 6,120 12.6,118.5 12,112 5,114 1,115|F 11 1,114 5,113 11.5,110.5 10.5,104 1,104|S 13 -7,130 5,131 6,106 -6,104|LS -7,122 6,123|LS -7,114 6,115|QF 20 0 135 1 2.4|",
    army: BK + "C 11 10 147.5 154 .2 2|F 18 -5,144 9,146 13.5,140 14.5,132 9,127 -5,126|LF -5,137 13,138|QF 28 0 132 3 1.4|PF 22 2.4 8,141 10,151|PB 22 2.4 8,139 10,151|R 11 108 126|QF 34 3.6 116.5 3 4.6|QF 34 10.4 116.5 2.8 4.6|LF 0,119.5 14,119.5|QS 28 0 117 4 5|" + BELT + HIPS,
    aves: BK + "F 22 .8,143 5,145.5 12.5,143 15,137 13.5,131.5 6,129 1.6,131|LF 2,139 9,141 14,137|PF 28 1.1 1,146.5 3,142 -5,135|X 0 133.5 14.2 1.2 5.6 1.5 .4|PF 30 1.4 5,147 14,149.5|H 2 .4 11,149.5,3 17.5,152.5,2|H 1.6 .3 12,148.5,-4 17,153,-7|PF 15 .8 2.6,127 14.5,132|PF 15 .8 2.8,124 14.5,128.5|PF 15 .8 3.2,121 14,125|PF 15 .8 3.8,118 13.6,121.5|PF 15 .8 4.6,115 13.2,118|PF 14 .7 2.4,128 5,114|F 17 -5,121 5,121 9.5,113 7,104 3,98 -5,98|LF .1,121 .1,98|LF -5,113 9,113|LF 3.4,121 5,113 3,99|PF 17 .8 9,112 12.5,104 8,99|PB 18 .9 -5,126 13,132|PB 18 .9 -5,121 12,126|PB 18 .9 -5,116 11,120|",
    stitch: "V 9 98 149|C 11 20 146.5 152.5 .25 0|T 2.5 1 0,142.5,14.5 7,144,12.5 13,146,4|DF 34 7 143.4 2.2|QF 26 0 130 3.8 7|PF 31 .9 -5,130.5 2.6,130.5|QF 32 0 130.5 .9 3|QF 36 9 131 3.6 4.4|LF 5,133.5 13,133.5|F 14 4.6,138 13.6,140 14.5,110 9,103 4.6,107|PF 18 .8 5,121.5 14.5,123|QF 25 9 115 1 2.6|QF 25 11.4 115.4 1 2.6|DF 20 1.8 118 1.5|DF 20 1.8 112 1.5|GF 13 0 113 4 8 4|KF 5 .3 104 -5,106 7,106 10,96 -5,93|KS 5 .3 104 -12,106 12,106 12,95 -12,95|B 15 -5,146 12,146 13,112 -5,110|QB 30 0 128 8 9|LB -5,131 8,131|",
    clash: BK + "C 11 17 146 152 .3 0|C 12.6 8 143.5 147 .4 0|F 21 -5,142 7,144 13.5,140 14.5,133 9,128 4,131 -5,127|f 30 -4,140 2,142.5 7,137 4,130.5 -2,132|df 36 1.5 136.5 2|LF -5,137 6,134 13,138|pf 25 1.1 -10,140 -6,130 -7,124|F 13 -5,127 9,127 13,131 13.5,112 -5,109|f 19 -12,127 -4,121 4,111 -13,113|QF 26 0 120 3.4 4|LF -5,122.5 3.4,122.5|H 1.5 .1 13,147,-4 20,155,-6|H 1.3 .1 14.5,146,0 22,151,-1|H 1.2 .1 11,148,-7 15,157,-10|x -14.5 149 -4 5 3.4 5 1.2 -18|" + BELT + "QF 28 7 102 2.6 2.4|KF 4 .25 101 5,102 13,102 12,90 7,92|",
    aril: BK + "C 11 11 147 152.5 .2 2.4|F 26 -5,141 4.4,141.5 6,147.5 12,147.5 15,141 15.4,134.5 6,131 -5,131|NF -20 -5,147 4,147 4,141.6 -5,141.6|LF 5,141 5,131|QF 33 0 143 3 1.8|F 19 3.8,130.5 14.5,133.5 14,127 -5,125.6 -5,130.5|QF 28 0 129.4 2 2.5|F 21 -5,124.6 11.5,125.6 13,121 -5,118.8|F 19 -5,118 11,119.6 11.6,115 -5,112.6|F 17 -5,111.8 9.4,113.6 9,109 -5,106.4|PF 30 2.5 9.5,141 10.5,151|PB 30 2.5 9.5,139 10.5,151|S 18 -8,132 6,133 7,107 -8,107|LS -8,124 7,124|LS -8,116 7,116|X 15.6 106.5 2.5 2.6 5 4.4 1.6|LS -2,111 7,111|" + BELT + "T 2 1 12.5,150,-3 11,146,-14|",
    strata: BK + "C 11 10 147 152 .2 3|F 46 -5,145.5 6,146.5 12.5,142 15.5,134.5 12.5,127 4.4,124 -5,124|LF -5,139 5,139 8,146|LF 5,139 4.4,124|LF 5,132 15,135|F 51 -5,137 3.6,137 3,131 -5,131|QF 49 9.6 140.6 1.7 .8|X 0 116.5 12.4 5.4 5.2 3.2 .8|QF 58 0 118.6 3.4 1.6|QF 58 2.6 114 1 1|LF 5.8,121 5.8,112|F 18 6.6,122 13.6,125.5 13.6,111 7,110|LF 7,116 14,118|PF 40 2.5 9.4,143 10.6,151|PB 36 2.5 9.4,141 10.6,151|S 24 -8,132 6,133 7,122 -7,122|S 18 -8,121 7,121 7,106 -8,106|" + BELT + "QF 30 7 102 2.4 2.6|QF 30 12 102 2 2.6|",
    monde: BH + "C 11.4 13 147 153 .2 3|F 46 2.8,147 7.5,150 14,144.5 15.8,135 12.4,125 6,119.5 3.4,128|LF 3,138 9,132 15,137|GF 22 0 137 2.3 9.5 1.3|F 12 -5,126.5 3,126.5 6,118 12.6,123 13,109 8,102.5 -5,101|LF -5,117 6,117.5 12.5,121|LF 5,117 4,102|LF 8,111 13,113|S 36 -8,140 4,141 5,128 -2,121 -8,124|S 13 -8,120 7,121 7,103 -8,103|F 22 9,105.5 13.5,109 14.5,101 11,97.5|",
    geist: BK + ST + "C 9.2 8 147.5 152 .2 0|F 23 -5,144 7,145 12,141.5 13.8,134.5 9,133 -5,133|LF 7,145 6,133|QF 30 0 142.6 3 .7|F 16 -5,131.8 9,131.8 13.5,132.6 12.6,127 -5,125.4|QF 23 3.6 129.4 1.4 .9|R 9 117.6 124.5|R 9 110 117|LF 5,125 5,110|R 11 104 109|R 14 101 103.4|QF 20 0 102.2 2 1.4|S 15 -7,132 5,133 6,126 -7,126|",
    micro: BK + "C 11.5 18 145.5 151.5 .3 0|F 15 -5,143 9,144.5 13.6,139 13,130 4,126 -5,127|LF -5,135 13,136|PF 21 .9 1.5,141 9,133|QF 24 9 138 2.6 3|QF 24 0 131 2.4 2.4|PF 20 1.7 8,140 9.5,150|pf 24 1.6 -14,124 -4,119 6,113 14,109|R 12 106 125|GF 24 9 116 4.4 2.5 9|" + BELT + "kf 8 .17 104 -12,106 15,106 14,66 6,52 -2,72 -11,80|kb 8 .17 104 -14,106 15,106 14,58 -2,50 -13,66|ks 8 .17 104 -14,106 14,106 13,62 -13,56|",
    citadel: BH + "C 13 20 145 151 .25 0|X 9.5 149.5 -2 6 2 8.4 1 -12|F 54 -5,146 9,147 15,140 16,130 12,124 -5,123|LF -5,142 13,144|PF 62 1 -5,137 3.6,137 4.8,128.4|LF 9,147 8,124|LF -5,126.6 12,127.6|R 42 117.6 122.8|R 38 112 117|R 34 106.4 111.4|QF 50 -.1 110.6 2.4 4|QF 45 6 112 2.4 5|QF 45 11.4 112 2 5|LF 5,118 5,106|R 28 100.4 105.6|GF 34 0 97 4 5 1.3|KF 9 .35 100 -5,101 7.4,101 8.4,82 6,79 -5,79|LF -5,90 9,90|",
    lynx: "V 6 104 149|C 11 20 146 151 .35 0|C 9 14 149 153.5 .2 0|F 12 2,144 9,145.6 12.6,140 12,133 3,134|LF 7,145 7,133|pf 17 1.5 11,147 4,137 -5,125 -13,112|f 24 -13,140 -7,142 -7,134 -13,133|qf 22 9 137.6 2.6 2.4|QF 22 4 140 1.2 1.7|R 12 100.6 103.8|QF 20 0 102.2 2.2 1.7|PB 14 1.5 -13,112 13,147|B 9 -5,146 11,146 12,122 -5,118|kf 4 .12 101 -3,102 5,102 4,76 1,60 -2,78|kb 4 .14 101 -8,102 8,102 6,66 -3,60|",
    inq: BK + "C 10 10 147 152 .2 0|F 24 -5,146.5 3,146.5 2,139.6 -5,139|F 18 3,145.6 10,147 13.8,140 9,137.4 2.6,140|F 22 -5,138.4 3,139 9,136.5 14.6,138.4 14,131.8 5,132 -5,133|F 20 -5,132 5,131 14.2,131 13.4,125 4.6,126 -5,127|F 18 -5,126 4.6,125 13.2,124 12.6,118.6 4,120.4 -5,121|F 17 -5,120 4,119.4 12.4,117.6 11.4,112.6 3.4,115 -5,115.4|F 16 -5,114.4 3.4,114 11,111.4 9.8,106 3,109 -5,109|F 18 -5,108 3.4,108 4.4,101 2,96 -5,95|LF -5,101.6 4,101.6|PF 28 .8 2,146 1.6,134 2.6,128 1.2,116|GF 27 0 128 .9 10 2|PF 23 2.2 8,142 10,151|S 17 -7,131 5,132 6,120 -6,119|S 15 -7,118 5,118 6,107 -6,107|",
    testudo: BK + "C 10 9 146.5 151 .2 0|F 24 -5,144.5 5,144.5 9,147.5 13,145.5 15.2,138 15,133 -5,130.8|LF -5,142.6 4,142.6|QF 28 0 143.5 2.2 .6|F 20 -5,130 15,132 14.4,124.6 11,120.6 -5,120|F 23 -5,119.4 11,120 13.4,115 9,106.5 -5,105|LF 4,119 5.6,112 5,106|PF 32 2.7 9.4,141 10.6,151|PB 30 2.7 9.4,139 10.6,151|QF 38 9.6 143.4 2 1.4|DF 27 8 133.4 .6|DF 24 8 126 .6|S 19 -8,131 6,132 7,120 -8,120|S 16 -8,119 7,119 7,104 -8,104|R 12 100 103.6|",
    antium: BH + "C 13.4 12 146 152 .2 0|F 42 -5,149 10,149 15,143 16,133 11,129.6 -5,131|QF 48 0 146 2.6 1.1|LF -5,141.6 15,143|LF 10,149 9,131|qf 50 -8.6 139.8 1.8 1.5|qf 50 -8.6 135.6 1.8 1.5|qf 50 -12.6 140 1.6 1.5|qf 50 -12.6 135.8 1.6 1.5|F 37 -5,130 6.4,129 9.6,121 6.6,112.4 -5,112.4|LF 6,121 -5,121|F 30 8,128.6 15.6,131.6 15,111 8,111 11,121|QF 45 12.6 122.4 1.3 3.2|R 24 104 111.4|LF 5,111 5,104|QF 34 0 107.8 4 3|S 32 -8,142 5,143 7,126 -8,124|S 26 -8,123 8,124 8,111 -8,111|",
    artimex: BK + "C 10.8 14 147 153 .25 0|F 21 -5,143 4,143 12,146 14.5,138 10,131.6 4,130 -5,131.4|LF -5,138.4 8,138 14,141|F 25 -5,136.6 5,136 4,131 -5,131.6|T 1.1 1 2,152,9 6,146,12.5 5,139,15 10,133,12.5 12.5,126,7|T .8 0 9,147,9 13,139,10 13.5,130,6|F 12 -5,129 9,129.6 13.6,131 12.6,115 -5,112|LF -5,121 13,123|LF 5,129 6,113|PF 18 1.2 13,128 4,117 -5,115|S 16 -7,130 5,131 6,108 -7,108|" + BELT + "QF 26 9 101.6 2 2.6|QS 26 0 101 3 3.4|KF 5 .22 100 7,102 14,102 14,84 9,82|KB 5 .22 100 -5,102 14,102 13,80 -5,76|",
    palat: BH + "C 12 15 146 151.5 .3 0|F 32 -5,142.6 6,145 13,148 16,140 15.4,131 9,125 -5,122.6|LF -5,136 7,137 12,147|LF 7,137 9,125.6|LF -5,129 8,130 15,135|QF 37 11.4 139 1.6 2.6|U 15 94 122.4 4.6|f 38 9,121 14.5,123 14,107 8.4,107|lf 8,117 15,117.6|qf 44 11.4 111.6 2.2 2.8|QS 34 0 112.4 4 5|KF 9 .24 101 -5,103 11,103 10.6,83 -5,82|LF -5,96 12,96|LF -5,91 12,91|LF -5,86.6 12,86.6|KB 9 .24 101 -5,103 13,103 12,84 -5,84|",
    moroz: BK + "U 17 105 146 9|C 12.4 19 145.6 152.4 .25 0|C 10 10 149 155 .2 0|F 24 -5,145 9,147 14.6,141 15,126 -5,124|LF .2,146 .2,124|LF 6,146 6,124|pf 32 4.2 11,146 2,138 -11,128|lf 13,142 3,134 -9,125|lf 12,146 1,140 -12,131|lf 8,148 8,138|lf 2,143 2,133|lf -4,139 -4,128|PF 28 2 9,146 10,151|QF 24 0 115 3 6|LF 0,115 3,115|R 20 100 104.6|QF 26 0 102.3 2.6 2|QF 44 9.6 101 3.4 5.4|QS 40 0 101 4.6 5.4|LF 5,103.6 14,103.6|QF 30 9.6 114.6 3 4|LF 6,116.8 13,116.8|",
    arden: "V 7 104 148|C 11.4 21 145 151.6 .3 0|C 9.4 13 149 154.4 .2 0|F 19 .5,142.6 8,143.6 13.6,138.6 13.4,131 7,127.4 .5,128.6|LF 1,136 13,137.6|LF 7,143 6,128|F 14 -5,127.6 7,126 11.6,121.6 6,112 -5,110|LF 0,119 9,120|LF 3.6,127 3,111|QF 20 1.2 122.4 .4 3|F 15 10,130.6 14.5,133 14,108 9.6,110|LF 9,119 14,120|PF 20 2.1 9,138 10,150|QF 26 10.6 144.6 1.6 1.4|" + BELT + "QF 34 8.4 101 2.4 3.6|QF 34 13 101.4 2 4|QS 36 -1 101 4.4 5|B 13 -5,146 12,146 14,130 11,112 -5,110|LB -5,130 14,132|QB 22 0 136 5 5|",
    macflex: "V 7 104 149|C 11.6 13 147 155 .25 0|C 12.6 8 146 149 .3 0|F 14 3.4,143 11,146.6 13.6,139 12.4,130 6,127|T 1.6 1 6.6,153,8.6 8,146.6,12.4 4.4,140.6,14.6 0,139,15.4|DF 34 0 139.6 2.5|PF 22 1.5 0,137.6 12.6,127|PF 22 1.5 1,136 11,146|DF 27 9 128.4 2.4|DF 33 9 128.4 1.2|QF 43 0 130 3.1 3.7|LF 0,132.4 3.4,132.4|PF 20 2.1 9.4,143 10.4,151|QF 30 9.6 147.4 2 1.8|F 9 -5,125 7,125 12.6,122 12,108 -5,107|LF 4.6,125 4,107|LF -5,116 12.6,116|" + BELT + "QF 48 9 99.6 3.6 4.6|LF 5,102 13,102|QF 34 6 107 1 3.4|QS 46 0 99.4 4.6 5|LS -5,102 5,102|B 14 -5,147 11,147 13,132 -5,126|QB 44 0 136 8 10|DB 52 4 140 2|LB -5,132 8,132|",
    venture: "V 6 104 149|C 11.4 15 146.6 154 .3 0|F 23 -5,141.6 4,142 9,146 13.6,142.6 13.8,134.6 9,130.6 6,126.6 -5,126.6|LF 4,142 6.6,134 13,137|LF -5,130.4 7,130.4|DF 29 2.8 128.6 1.1|QF 28 0 137.6 3.4 1.2|QF 29 10 141 1.3 1.3|PF 31 2.3 9,144 10.4,151|PB 28 2.3 9,140 10.4,151|T 1.4 1 12,150,-2 13.6,144,8 12.6,137,11|F 10 -5,125.4 6,125 12.6,129 12,112 6,107 -5,106|LF -5,116 6,115 12.6,120|LF 6,125 6,107|R 17 99.6 104|QF 25 0 101.8 2.6 2|QF 38 8 101.8 1.9 2.2|QF 40 12.4 102.4 2 3|QS 36 0 102 4 3.4|B 14 -5,146 11,146 13,134 9,122 -5,120|QB 36 0 136 7 9|QB 43 0 138 4 4|",
    defi: BH + "C 13.4 20 144.6 151.4 .3 0|X 10.5 149.6 -3 4.6 2.8 7 1.2 -14|F 38 -5,146 6,147 12.6,143 14.6,136 8,133.6 -5,134.4|F 44 -5,144.6 5,145.6 3.4,139.4 -5,138.6|LF 6,141 14,139|F 30 8,133 15.4,135.4 15,123.6 10,121 9.6,129|GF 34 12.4 129 1.8 3.6 1.2|F 37 -5,132.6 6.4,132.4 9,127 7,119.4 -5,118.6|DF 40 4.6 130.6 .5|DF 40 5.6 121.6 .5|F 21 7.4,118 14,120.6 13.8,110 8,112|F 33 -5,117.4 7,118 11.4,113 9.4,106.6 3,102.8 -5,102|PF 33 .8 -5,105 5,106 10.6,112|LF -5,112 11,113|R 17 100 105.6|QF 30 11.4 116 1.6 2.4|S 22 -8,133 6,134 7,122 -8,122|S 18 -8,121 7,121 7,103 -8,103|",
    calico: BK + "V 9 99.6 148|C 10 9 147 153.4 .2 0|C 10.6 7 147 149 .2 0|F 17 1.3,143 7,145 12.4,142 14,134.6 10,131.4 1.3,130.8|F 17 1.3,129.4 9.6,130 13.4,127 12.6,118.6 1.3,117.8|F 17 1.3,116.4 9.6,117 12.6,112.6 9.4,102.4 1.3,99.6|GF 11 0 121 .7 22 .9|QF 25 6.2 126.6 3.6 1.2|QF 25 6.2 122.8 3.6 1.2|QF 25 5.8 112 3.4 1.2|LF 5,127.8 5,112|LF 7.4,127.8 7.4,112|QF 32 12 106.6 2.4 3.4|QS 32 1 107 4 3.6|LF 9,108 14.6,108|PF 15 1.8 8.6,141 10,150|DF 20 3 141.6 .5|DF 20 11.4 140 .5|S 13 -7,130 5,131 6,108 -6,108|",
    dust: BK + "V 9 99 148|C 10.6 12 147 153 .2 0|QF 24 0 146.4 3.4 1.2|F 15 -5,143.6 9,145.4 13.6,139 14,130.6 -5,128|QF 25 0 138.4 9 1.5|LF 3,140 3,137|LF 6,140 6,137|LF 0,140 0,137|pf 27 2.4 -11,147 -3,137 6,122 12,108|qf 36 .6 131.6 2.7 3.6|lf -8,147 0,137|lf -4,141 1,144|f 18 -12.6,127 -4,127 -4,117.6 -12.6,117|x -9 119 11.4 3.4 3.4 2 .8|lf -13,120.6 -5,120.6|PF 20 .7 -.5,124.4 -.5,119|F 18 -5,116.6 9,118 13,112 9.4,103 3,98 -5,97.6|LF -5,109 5,109 8,117|DF 22 6 106 .6|DF 22 9 114 .6|QF 20 10 122 2 2|S 14 -7,130 5,131 6,106 -6,106|",
    over: BH + "C 13 18 145 151.4 .3 0|F 38 -5,146 3.4,147 6,142 4,135 5,129.6 -5,128.6|PF 46 .8 -5,143.6 3,143.6 3.6,134 1.6,131|F 34 5.6,146 12,147 15.4,140 15.6,132 10,130 5.4,137|LF 6,140 15,141|LF 10,147 9,130|DF 43 9 142 .6|QF 34 0 126.4 3.6 1.9|F 20 4.8,128 15,130.6 14.6,120 6,121|GF 22 10 125 4.6 3.6 1|R 20 116 120.4|R 23 110.6 115.4|R 20 105 110|LF 4.6,120 4.6,105|PF 28 .8 -5,109 8,110 13,115|" + BELT + "QF 34 9 104 3 3.4|KF 6 .3 102 5,104 14.6,104 14,88 8,86|GF 24 8 98 5 5 1|KS 6 .3 102 -12,104 12,104 12,90 -12,90|",
    wreck: BH + "C 12.4 14 146 151.6 .3 0|F 41 -5,145.4 7,146.6 13.6,142 15.4,134 13,126 7,122.6 -5,122.6|LF -5,140 6,140 8,146|LF 6,140 5,123|F 47 6.4,139.4 13,138.4 12,129 6.6,127|F 46 -5,138.4 3,138.4 3.4,127 -5,126|R 13 108 122|LF 5,122 5,108|LF -5,115 13,115|R 22 102 107.6|QF 31 1.4 104.8 .9 2.5|QF 31 4 104.8 .9 2.5|QF 31 6.6 104.8 .9 2.5|QF 31 9.2 104.8 .9 2.5|QF 31 11.8 104.8 .9 2.5|qf 40 -5.6 97.6 3.6 4.4|lf -10,99.6 -2,99.6|KF 7 .34 101 6,102 14.6,102 14,86 8,84|KS 7 .34 101 -12,102 12,102 12,88 -12,88|",
    piece: BK + ST + "C 10.4 9 146.6 151 .2 0|F 21 -5,143 8,144.6 13.4,140 14.6,133 9,127.6 -5,126.6|LF -5,138 7,136 14,139|LF 6,144 7,136 5,127|F 16 -5,126 8,126.6 13.4,130 12.6,117 -5,115|QF 24 0 121 3.4 4|LF 3.4,125 6,116|R 20 103 112|LF -5,110 15,110|LF -5,105 15,105|PF 28 .7 1.6,110.6 4.6,110.6 4.6,104.6 1.6,104.6 1.6,110.6|PF 27 .6 -5,107.6 1.6,107.6|QF 34 9.6 107.4 2.8 3.8|QS 32 0 107.4 4 4|KF 6 .2 104 5,106 15,106 16,72 6,74|KS 6 .2 104 -14,106 14,106 14,72 -14,72|KB 6 .2 104 -5,106 15,106 16,72 -5,72|",
    carr: BK + "V 5 104 148|C 11 16 145.6 151.4 .3 0|F 20 5,146 11,148 14.4,141 14.6,113 6,111 4.4,130|PF 26 .7 5,146 4.6,130 6.2,111.6|QF 28 10 127 3 3.6|QF 28 10 118.4 3 3.2|LF 7,129 13,129|LF 7,120 13,120|F 11 -5,141 3.6,141 3.6,128 -5,127|f 24 -13,146 -5,144 -6,134 -12,133|PF 11 .6 -5,125 4,123.6|PF 11 .6 -5,121.4 4,120|PF 11 .6 -5,117.8 4,116.4|R 17 101 105.4|QF 24 0 104 2.6 2.4|QF 28 0 101.4 1.6 1.4|NF -16 .5,104.8 2,104.8 2,103.2 .5,103.2|QF 28 8 102 2.4 2.6|KF 5 .2 101 6,102 14,102 13,90 8,92|",
    outb: "V 9 104 148|C 12.6 24 144.6 151 .35 0|C 10 17 149 154 .2 0|F 17 1,143 9,146 14.4,140 14.6,112 1.6,110|LF 8,146 7,111|pf 25 1.5 -11,146 -2,134 9,120 13.6,112|pf 25 1.3 11,146 3,136 -8,124|qf 33 -8.6 134 2.6 3|qf 33 4.6 131.6 2 3.4|R 17 101 105|QF 26 0 103 2.4 2.1|qf 38 7.6 99 2.7 3.8|H 1.2 .1 14,148,-3 19.6,153,-4|kf 7 .2 104 1,106 16,106 20,54 13,48 6,70|kf 6 .16 104 -16,106 1,106 -1,74 -5,62 -9,76|KS 6 .2 104 -16,106 16,106 20,48 -20,46|KB 6 .2 104 -5,106 16,106 22,46 -5,50|B 15 -5,146 12,146 13,106 -5,106|LB .1,146 .1,106|",
    xyk: BK + "C 11 11 146.6 152.6 .25 0|F 26 -5,137.6 8,146.6 12.6,147.6 15,140 9,133 3,129.4 -5,128.4|LF -5,133.6 13,143.6|PF 32 .9 -5,136.6 10,147|F 21 5,129 15,137.6 15,128 9,123.4|PF 26 .6 6,127.6 15,133.6|PF 26 .6 8,125.6 15,130.4|F 12 -5,127.4 4,128 9,122.6 12.4,113 9,105 -5,104|LF 4,128 5,116 3.6,104|LF -5,116 12,117|QF 18 0 106 5 .7|R 14 101 104|QF 22 0 102.4 3 1.4|S 17 -7,134 5,135 6,124 -7,122|KF 6 .2 100 9,102 14.6,102 14,90 10,91|",
    aztal: BK + "V 6 104 148|C 11 12 146.4 152 .25 2|F 18 .6,142 4,144.6 11,148 14.6,142 15.4,133 9,126 3,122 .6,130|F 24 6,147 12,148.4 15.6,142 14.8,136.6 9,140|LF 3,144 3,123|F 21 8,132 15.4,136 15,127.6 9.6,124.6|pf 27 2 9,146 1,138 -11,127|qf 34 4.4 142 2.4 2|F 9 -5,121 4,121.4 10,125 12.6,112 -5,108|LF 4,121 3.4,108|R 18 100.4 105.4|qf 27 1.4 103 2.6 2.4|qf 32 9 103 .9 3|qf 32 11.4 103 .9 3|qf 32 13.4 103 .8 3|qf 24 -7.4 103 4 1.4|QS 30 0 102.6 4 3.4|",
    truedef: BK + "V 6 104 148|C 10.4 10 146.6 152.6 .2 3|F 24 -5,140.6 4,141 9.6,144 12.4,140 11.4,130 7.4,127 -5,127|NF -17 -5,142 3,142 2,137.6 -5,137.6|PF 29 .7 4,140.6 4.4,128|PF 29 .7 7,142 7.4,128.4|LF -5,132 11.6,133|PF 21 2.3 8.4,142 10.2,151|PB 21 2.3 8.4,138 10.2,151|t 2.2 1 -14.4,143.6,4 -14,136,10 -12.4,128.4,10.6|x -12 128 10 2.6 2.4 2 .6 20|F 10 -5,126 7,126 12.8,129 12,112 -5,107|LF -5,117 12.6,119|LF 5,126 5,108|" + BELT + "QF 42 9 100 3.4 4.6|LF 5,102.4 13,102.4|QF 38 4.4 100.6 1.3 3.8|QS 44 0 100 4.6 5|LS -5,102.4 5,102.4|",
    chiron: "V 7 104 148|C 11.6 16 146 155 .22 0|F 21 -5,146 8,148.6 14.6,144 16,136 13.4,128.6 6,126 -5,125|LF -5,130.6 13,133|LF 13,148 11,133|qf 26 5.4 139 .9 2.8|qf 26 5.4 139 2.8 .9|QF 25 0 143.6 2.6 .6|DF 25 11 130.4 .8|F 15 6,124.6 13.8,127.4 12,118 7,119.4|R 9 112 124|R 9 105 111.4|LF 5,124 5,105|LF 9,118 10,105|R 14 100.6 104|QF 20 0 102.4 2.4 1.5|B 19 -5,148 12,148 15.4,138 11,126 -5,124|QB 32 0 136 7 8|QB 38 0 138 3 3|",
    novi: BH + "U 26 82 149 9 4|C 14.6 26 145 153.6 .3 0|F 44 -5,143.4 7,146 14,143 15.8,135 9,130 -5,129.6|LF -5,138 14,139|LF 7,146 6,130|DF 51 9.6 138 1.7|QF 53 0 134 3.2 2.2|QF 50 0 122 4.6 4.6|LF -5,124 4.6,124|T 1.6 1 5,122,16 11,126,14.6 15.6,133,6|PF 48 2.2 9,142 11,151|R 34 101 107|QF 46 9 104 3.4 4|QS 42 0 104 4.6 4.4|",
    pemb: BH + "U 25 82 149 7 3|C 14 24 145 152.6 .3 0|C 15.4 10 143.6 146.6 .35 0|QF 44 0 132 5.4 3.4|DF 52 -.1 132.6 1.9|QF 50 3.6 131.6 1 1.8|F 38 5,143 13,146 15.6,138 10,134|T 1.5 1 5,130.6,16 10.6,126,15 15.6,120,8|T 1.5 1 5,134,16 12,138,14 15.6,145,4|PF 38 1.5 .6,128 4,112|PF 38 1.7 8.6,142 10.6,151|R 31 101.6 105.6|QF 41 0 103.6 3.4 2.4|X 14.6 150 -2 4 2.4 5 1.6 -20|",
    zeus: BH + "U 24 82 149 8 3|C 13.6 22 145 152.6 .3 0|F 36 -5,142.6 8,145.4 13.6,141 13,133.6 -5,132|LF -5,137.4 13,138|QF 47 0 126 5 4.6|LF 0,128 5,128|DF 45 8.4 137 1.4|QF 52 2.4 124.6 1 1|DF 53 -1.6 128.6 1|T 1.3 1 5,126,16 11,130,14.6 14.8,139,8|PF 36 1.9 9,142 10.6,151|R 30 101 105.4|QF 40 0 103.2 3 2.2|QF 42 9.4 102.6 3 3.6|",
    stirl: BH + "U 32 82 149 12 5|C 17 28 144 156 .2 0|F 50 -5,144.4 8,146.6 15.6,141 16.4,130.6 10,124.6 -5,123.6|PF 57 .9 -5,141.6 7,143 12.6,138 11.4,129.4 -5,127.4|LF -5,135 12,136|QF 56 0 125.4 3 1.4|QF 50 0 119.6 2.8 2.8|F 40 -5,116.4 7.6,116.4 8.6,104 5,97.4 -5,97.4|PF 44 .7 -5,115 6.8,115 7.4,104 4.4,98.8 -5,98.8|PF 41 1.4 7.6,114 15,122|DF 46 10.6 118.6 2|R 34 104 108|",
    bul: BH + "C 17 24 144 158 .45 0|C 15 14 142 150 .4 0|F 58 -5,148 8,150 15.6,143 17.6,133 11,127 -5,124.6|LF -5,140 8,142 16,138|LF 8,150 7,126|F 64 -5,138 5,139 4,130 -5,128|QF 70 0 134.6 1 1.6|F 46 -5,123.4 10.6,126 15.4,120 10,113 -5,112|LF -5,118 15,120|F 44 -5,111 9,112 13.6,107 8,98 -5,95|LF 4,112 4,96|S 50 -9,142 7,143 8,126 -9,125|S 40 -9,124 8,124 8,106 -9,106|R 32 99 106|X 11 149 -12 5 6 6 1.6 -14|"
  };
  var GL = "R 14 92 95.4|";
  var ARMS = { // shoulder, upper arm, elbow, forearm
    ball: "E 20.4 143.6 -1.2 7.2 7.8 7.4 139.4 .5|S 7 -4,133 4,135 4,122 -4,121|LS -4,128 4,129|X 27.4 116.6 -4.4 1.4 3 2.4 .8 -10|S 9 -4,112 4,113 3.4,97 -3,96|LS -4,105 4,106|" + GL,
    plain: "E 20.4 143.6 -1.2 6.9 7.4 7.1 140 .6|R 6 126 131|LS -4,136 4,134|S 8 -3.6,111 3.6,112 3,97 -3,97|" + GL,
    mk4: "E 20.8 144 -1.2 8.4 8.8 8.6 141.6 .5|E 21.6 141 -1.2 8.2 9 8.4 136.6 .45|LS -9,145 9,145|S 16 -4.6,134 4.4,135.6 4.4,123 -4,122|LS -5,129 5,130|X 28 116.6 -4.6 1.8 3.4 2.8 .8 -10|S 15 -4.4,112 4.4,113 3.6,97 -3.4,96|X 32.6 107 -1.6 .9 8 5 .5 -7|X 33.6 111.4 -3.4 .8 5 3.6 .5 -11|R 9 97 112|R 8 122.6 133|" + GL,
    adp: "E 21 144.6 -1.2 8.8 9 9 143.4 .5|E 21.6 141.4 -1.2 8.8 9 9 139.4 .45|E 22 137.4 -1.2 8.4 9 8.6 135 .45|S 14 -4.6,132 4.4,133 4.4,122 -4,121|X 28 116.6 -4.6 1.8 3.2 2.8 .8 -10|S 17 -4.6,113 4.4,114 3.8,97 -3.6,96|QS 23 0 105 2.4 5|LS -4,109 4,109.6|R 9 97 112|R 8 122.6 133|" + GL,
    mkx: "E 20.6 144 -1.2 7.6 8.2 7.8 141 .6|E 21.2 140.6 -1.2 7.2 8 7.4 136.4 .5|LS 0,150 0,136|S 11 -4,133 4,134.6 4,122 -4,121|QS 17 0 128 1.6 3|X 27.6 116.6 -4.4 1.4 3 2.4 .8 -10|S 13 -4.2,112 4.2,113.4 3.4,97 -3.2,96|LS -4,107 4,102|QS 19 .6 102 1.4 3|R 9 97 112|R 8 122.6 133|" + GL,
    block: "E 20.6 143.6 -1.2 7.4 8 7.6 138 .4|X 24.6 143 -1.2 3 6.4 6.6 1.4 14|LS -7,143 7,143|S 13 -4.4,133 4.2,134 4.2,122 -4,121|X 28 116.6 -4.6 1.7 3.2 2.7 .8 -10|S 19 -4.6,113.4 4.6,114.4 3.8,97 -3.6,96|X 32.4 105 1 1.2 7.4 4 .8 -9|LS -5,109 5,109|R 9 97 112|R 8 122.6 133|" + GL,
    petal: "E 20.8 144.4 -1.2 8.2 8.6 8.4 135 .3|LS -8,141 0,137.6 8,141|S 9 -4,131 4,132 4,122 -4,121|S 17 -4.6,113.4 4.4,115 3.8,97 -3.6,96|X 32 113 -4 .8 8 4 .6 -16|X 32.6 107 -1 .9 8 4.6 .6 -9|R 9 97 112|R 8 122.6 133|" + GL,
    slab: "E 20.8 144 -1.2 8.2 8.6 8.4 139.6 .5|X 26.4 143.6 -1.6 1 6.6 7 .7 24|X 27.6 144 -1.6 .8 4 4.6 .6 24|S 14 -4.6,134 4.4,135 4.4,122 -4,121|LS -5,128 5,129|X 28 116.6 -4.6 1.8 3.2 2.8 .8 -10|R 14 107 113.6|R 19 97.6 106|LS -9,102 9,102|QS 26 0 102 2 3|R 9 97 112|R 8 122.6 133|" + GL,
    scrap: "E 20.8 144 -1.2 8.2 8.4 8.4 140.4 .5|X 26.6 144.6 -1.6 1.2 6 7.4 .4 38|X 27.4 138.6 -1.2 1 4.4 6.4 .4 20|LS -8,141 8,142|S 13 -4.4,133 4,135 4.4,123 -4,121|R 13 118 122|R 21 98 112.6|LS -9,108.4 9,108.4|LS -9,103 9,103|S 27 -3,111 3,111 2.6,99 -2.6,99|H 1 .1 31,112,-3 35,115,-5|" + GL,
    slats: "E 20.8 145.4 -1.2 8.4 8 8.6 144.6 .5|X 26.6 146.6 -1.4 2.4 1.2 7.4 .4 30|X 27.4 143 -1.4 2.4 1.2 7 .4 24|X 28 139.4 -1.4 2.2 1.2 6.6 .4 18|X 28.2 136 -1.4 1.8 1.1 6 .4 12|S 12 -4.4,133 4,134 4.4,122 -4,121|X 27.8 116.6 -4.6 1.6 3 2.6 .8 -10|R 15 97.6 113|LS -8,109.4 8,109.4|LS -8,101 8,101|QS 21 0 105 2 3.4|" + GL,
    scale: "E 20.6 144 -1.2 8 8.4 8.2 137 .4|LS -8,142 8,142|S 15 -5,135 4.6,136 4.6,129.6 -4.6,128.6|S 14 -5,128 4.6,129 4.4,122.6 -4.4,121.6|X 27.8 116.6 -4.6 1.7 3.2 2.7 1 -10|S 17 -4.6,113.6 4.4,114.6 4,107.6 -4,106.8|S 15 -4.2,106 4,107 3.4,97 -3.4,96|R 9 97 112|R 8 122.6 133|" + GL,
    smart: "E 20.4 143.6 -1.2 7.2 7.8 7.4 139.4 .5|S 11 -3.6,134 3.6,135 3.6,124 -3.6,123|LS -4,129.4 4,130|X 27.4 116.6 -4.4 1.4 3 2.4 .8 -10|S 12 -4.2,113 4.2,114 3.4,97 -3.2,96|QS 24 .4 106 2.6 5.4|R 9 97 112|R 8 122.6 133|NS -20 -1.4,110.4 2.2,110.4 2.2,101.6 -1.4,101.6|" + GL,
    wing: "E 20.6 144 -1.2 7.8 8.2 8 141 .5|X 26 149 -1.6 .9 7 6.6 .5 -52|X 27 144.6 -1.6 .8 6 5.6 .5 -40|E 21.6 141 -1.2 7.6 8 7.8 136.4 .4|R 9 124 133|R 12 127 128.4|R 12 130.4 131.8|S 15 -4.4,112.6 4.2,114 3.6,97 -3.4,96|H 2 .3 30.4,108,-3 33.4,118,-7|LS -4,106 4,107|" + GL,
    spike: "E 20.6 144 -1.2 7.8 8.2 8 140 .5|x 25 146 -1.4 1.4 6 7 .5 34|h 1.4 .1 25,150,0 31,157,0|h 1.3 .1 27,146,2 34,150,3|h 1.3 .1 26.6,146,-5 33,151,-8|LS -8,143.6 8,143.6|R 8 124 134|PS 12 .6 -4,132 4,127|S 15 -4.4,112.6 4.2,114 3.6,97 -3.4,96|R 18 103 106|R 18 98 101|H 1 .1 31.4,104.6,0 36,106,0|" + GL,
    bokto: "E 20.8 144.4 -1.2 9 9 9 138 .5|LS -9,144 9,144|LS 0,154 0,137|H 1.4 .2 28,140,2 34,134,4|h 1.4 .2 26,150,0 31,157,1|S 13 -4.6,133 4.4,134 4.4,122 -4,121|LS -5,128 5,128|R 18 107 112.6|R 16 101 106|R 14 96 100|H 1.1 .1 31,110,-1 36.6,113.6,-2|H 1 .1 32,104,0 37,106.6,-1|" + GL,
    cloth: "U 10 114 150 7 5|LS -5,136 5,137|QS 16 0 129 3 3.6|LS -4,131 4,131|R 13 113 117|R 15 97 111.6|LS -7,107 7,107|LS -7,102 7,102|" + GL,
    heavy: "U 14 114 142 8 4|E 20.6 144 -1.2 8.4 8.6 8.6 138 .5|LS -8,143.6 8,143.6|X 27.8 116.6 -5 2 4 3 1.2 -10|R 16 97 112|QS 23 0 105 3 5|LS -4,105 4,105|" + GL,
    puff: "U 25 98 150 10 5|R 28 128.6 131|R 27 114.6 117|R 23 95.6 100|QS 34 0 107 2.8 4|R 18 92 95.4|", puff2: "U 24 98 150 7 3|QS 34 0 137 3 3|R 27 115.6 118|R 24 95.6 100|QS 33 0 106.6 2.8 4|R 18 92 95.4|",
    bul: "E 22 145 -1.2 11 11 11 140 .5|X 28 145.6 -1.2 2 8 8.6 1.4 24|LS -10,145 10,145|S 30 -6,136 6,137 6,122 -5,121|LS -6,129 6,130|X 29 116.6 -5.4 2.6 4.4 3.6 1.2 -10|R 28 96.6 113.4|X 34 106 0 1.4 8 5.4 .8 -8|LS -9,104 9,105|R 20 91.6 96|"
  };
  var BT = "R 15 13.4 16|", BL = "B 15 -4.8,82 5.4,84 5,59 -4,60|LB -5,71 6,72|B 14 -4.6,43 4.8,43 4,19 -3.8,19|LB 0,43 0,19|";
  var LEGS = { // thigh, knee, shin
    adp: "R 8 20 40|" + BL + BT, // only for its name: see adpLegs
    plain: "F 8 -4,82 5,86 5,60 -3,58|LF -4,72 5,74|DF 15 .4 50.4 4.4|F 11 -3.4,43 4,44 3.4,17 -3,17|LF .3,44 .3,17|" + BT,
    mk4: "F 21 -4.4,82 4,88 7,84 6,62 -3.6,59|S 21 -7,86 7,88 6,62 -6,62|LF -5,71 6,73|DF 26 3 79 .6|DF 26 3 66 .6|LS -7,74 7,75|R 9 54 60|F 26 -4.4,55 0,57 4.6,55 4.4,47 0,44.6 -4,47|LF -4,51 4,51|F 23 -4.4,43 0,41 4.6,43 4,18 -3.6,18|S 16 -7,42 5,43 4,18 -5,18|LF -4,30 4,30|QF 29 .2 36.6 1.6 3.6|" + BL + BT,
    mkx: "F 14 -1,80 4,87 7,84 6.4,62 1,60|S 15 -6,86 7,88 6,62 -5,60|LS -6,74 7,76|LF 0,70 6,73|DF 21 .4 50.6 4.6|LF -4,50.6 5,50.6|F 14 -4,57.6 4.4,57.6 3.6,55.4 -3,55.4|F 18 -4,43.4 0,41 4.4,43.4 3.8,18 -3.4,18|PF 23 .6 1.8,40 1.4,22|PF 23 .6 -1.4,40 -1,22|S 12 -6,42 4,43 4,18 -5,18|" + BT,
    stripe: "S 14 -5,87 5,88 4,70 0,58 -4,60|F 10 1,86 6,88 5.4,66 2,60|LS -5,76 5,77|DF 19 .4 50.6 4.2|F 15 -3.4,57 4,58 3,55 -2.4,55|F 16 -3.4,43 0,41 4,43 3.2,18 -2.8,18|LF -4,33 4,33|PF 20 .6 .2,40 .2,20|" + BT,
    full: "F 17 -4.6,81 3.4,88 7,85 6.4,60 -4,58|S 17 -7.6,86 7,88 6.6,60 -6.6,60|LF -4.6,69 2,66 7,70|LS -7,71 7,71|E 12.4 50.4 5 6 7 5 43 0|LF -4,53 5,53|F 18 -4.8,44 5,45 4.2,17 -3.8,17|S 17 -7.6,43 5,44 4.6,17 -5.6,17|LF -4,38 .4,34 4.6,38|LS -7,30 5,30|" + BL + BT,
    angular: "F 27 -4.4,80 4,88 7,85 6.6,68 3.4,60 -3.6,60|LF .6,86 .2,60|LF -4,71 7,75|S 24 -7,86 7,88 6.4,62 -6,64|LS -7,75 7,75|F 30 -3.8,55.6 .3,57.4 4.4,55.6 4.4,47.4 .3,45 -3.8,47.4|DF 35 .3 51.4 1.9|F 26 -4.4,43.4 .3,45 5,43.4 4.6,30 3.8,16.6 -3.4,16.6|LF .3,45 .3,17|S 20 -7,42 5,43 4,17 -5,17|LF -4,30 5,30|" + BL + BT,
    petal: "F 19 -4.6,81 3.4,88 7,85 6,63 1,58.6 -4,62|S 19 -7.4,87 7,88 6,66 0,60 -6,64|LF -4.6,74 1,68 7,75|X 12.4 51 7.4 4.4 6 1.3 .8 0 -10|H 2.4 .3 12.6,53,9 12.8,61,11|F 21 -4.6,42 .4,46 5,42 4,20 .3,16 -3.6,20|LF -4,33 .3,29 4.6,33|S 18 -7.6,42 4,44 4,20 -4,17|" + BL + BT,
    cargo: "U 11 56 84 8 6|QS 24 0 70 4.4 5.6|LS -5,73 5,73|R 15 61 63|R 15 77 79|QF 20 0 68 2.8 4|DF 21 .4 50.6 4.6|LF -4,50.6 5,50.6|R 9 44 46.4|U 11 24 43 7 6|F 18 -3.4,41 4,42 3.4,21 -2.8,21|LF -4,31 4,31|R 14 19 22|" + BT,
    tact: "U 13 56 84 9 5|QS 27 0 70 4.6 6|LS -5,73 5,73|R 17 63.6 66|F 20 -4,82 4,86 5,66 -3,65|LF -4,74 5,76|E 12.4 50.4 4.6 6.4 7.4 5.4 43 0|LF -5,50.6 5,50.6|R 13 57 59|F 22 -4,42 4.6,43 4,20 -3.4,20|LF -4,35 4.6,35|LF -4,28 4.6,28|S 17 -6,42 4,43 4,20 -5,20|" + BT,
    tall: "S 11 -5,84 5,85 4.6,64 -4.6,64|QS 25 0 71 3.8 5|LS -4,74 4,74|R 14 78 80.4|R 14 64 66.4|QF 22 .4 72 2.8 4|GF 26 .4 72 2.6 3.4 2.2|DF 15 .4 51.4 4.4|R 14 14 43|R 18 41 44|R 17 27 29|LF .3,43 .3,16|",
    rsi: "F 17 -2,82 4,88 6.6,84 6,64 1,60|S 17 -6.4,86 6.6,88 6,64 -5.6,62|LF -2,72 6,75|LS -6,74 6,75|DF 25 .4 50.8 4.8|DF 30 .4 50.8 2.6|F 18 -4,44 .3,42 4.6,44 4,20 .3,17 -3.4,20|LF -4,34 4.4,34|S 14 -6.4,42 4,43 4,20 -5,20|QS 21 -1 36 2.4 3.6|" + BL + BT,
    barrel: "F 27 -4.4,79 4,87 7,85 6.6,60 -4,59|S 27 -7.6,86 7,87 6.6,60 -6.6,60|QF 34 1 74 3.4 6|LF -4.4,65 7,66|LS -7,72 7,72|R 17 55 58.6|QF 34 .4 51 4.6 4.6|LF -4,51 5,51|R 24 21.6 44|QF 32 .4 34 3.6 9|LF -4,34 5,34|LS -7,34 7,34|" + BL + BT,
    scrap: "F 21 -3,81 4,87 7,84 5.4,70 6.4,61 -2,63|S 22 -6.6,86 7,88 6,70 6.4,60 -5,64|LF -3,75 7,79|LF -2,68 6,66|LS -6,77 7,73|DF 27 4 83 .6|X 12.4 51.4 7.6 4.8 5.4 1.3 .5 0 -8|LF -4,49.6 5,53|F 24 -4.4,42 4.8,44.6 4.4,30 4.8,18 -3.4,17|LF -4,34 4.6,31|LF -4,26 4.6,28|S 18 -7,42 4,44 4,18 -5,18|R 21 21 23.4|" + BL + BT,
    spats: "QS 17 0 74 4 4|QF 17 .4 74 3.4 4|R 13 66 68|R 13 80 82|F 24 -4.6,62 .4,58.6 5.4,62 5,54.4 .3,46 -4.4,54.4|LF -4.6,57 .4,53 5,57|S 17 -6,61 5,62 4,52 -5,54|F 10 -3.4,43 4,44 3.4,24 -3,24|R 23 17.6 24.6 .35|R 27 21.6 24 .35|S 19 -5,34 4,36 3,25 -4,25|" + BT,
    smooth: "U 9 17 86 23 4|DF 15 .4 50.4 4.6|LS 0,86 0,20|R 13 14 17|", wellies: "U 10 30 86 15 6|LS 0,86 0,34|QS 15 0 68 3.6 4|R 14 13 31|R 18 29 31.4|",
    wrap: "U 9 50 84 9 7|R 10 41.6 45|R 11 36.8 41|R 11 32 36.2|R 11 27.2 31.4|R 11 22.4 26.6|R 12 17 21.6|DF 12 .4 50.6 4|",
    puff: "U 28 20 94 12 5|R 31 55.6 58|R 31 44 46.4|QF 35 .4 51 4 4|R 26 16.6 21|", puff2: "U 25 20 94 7.5 3|R 30 55 58.4|QF 34 .4 50.8 4 4|R 30 42.4 45|R 26 28.6 30.6|R 25 16.6 21|",
    bul: "F 38 -4.4,80 4,87 7.6,85 7,62 .3,58 -4,61|S 38 -8.6,87 8,88 7,62 -7,62|LF -4.6,70 7,74|LS -8,74 8,74|X 12.8 51.4 9 5.4 7.4 2.2 1.4 0 -8|LF -5,51 6,51|R 27 18 44|F 38 -4.6,44 .3,42 5.4,44 4.8,18 -4,18|S 34 -8,43 5,44 5,18 -6,18|LF .3,43 .3,18|LF -4,32 5,32|LS -8,32 5,32|R 22 13 17|"
  };
  // Helmets: "! w h d y z  jaw w h d y z" is the shell (a ball melted together with a jaw), "#" a square one, W x,y .. / WS z,y .. what you look out through,
  // "~ clear" glass you can see a face through, "~ dark" a closed visor, then the depth of the glass in mm
  var MIL = "W -5,177.6 7.6,177 10,173 9.8,165 7,160.8 -5,160.4|~ clear 5|", NK = "C 8.6 9 151.5 157.4 0 0|";
  var HELM = {
    mk4: MIL + NK + "F 17 -5,186 7,184.6 11.4,180 11.2,175.4 8,177.6 -5,178.6|PF 22 1.1 0,186 0,179|LF 4,185 4,178|S 16 -9,178 2,179 3,171 1,163 -8,163|S 22 -7,174 -.6,174 0,166 -6,166|LS -7,170 0,170|F 12 -5,160.8 7,161.2 9.6,164.6 9,159 5,156 -5,156|QF 18 0 159 2 1|S 9 -14,176 -9,176 -9,162 -14,162|",
    mkx: MIL + NK + "F 20 -5,185.6 7,184.4 11.6,180 11,174.6 8.6,175.4 5,178 -5,178|PF 26 1.4 0,186 0,178.6|PF 24 .5 3.4,185 3.4,178.6|S 15 -10,175 1.6,176 2.4,166 -2,161 -9,163|LS -9,169 2,170|QS 21 -3.4 172 2 1.8|F 13 -5,160.8 6,161 9.6,165 9.4,159 5,156 -5,156|LF 4,161 4,156|",
    recon: MIL + NK + "S 9 -14,184 9,184 10,177.6 2,174.6 -14,173|F 13 -5,185 7,184 11,179.6 10.4,175.8 -5,177.6|LF 5,185 5,178|DS 19 -1.6 170.6 3.4|DS 23 -1.6 170.6 1.8|F 12 -5,160.6 6,161 9.4,165 9.2,159 5,156 -5,156|QF 17 7.4 161 1.2 1.2|QF 18 8.6 178 1.4 .7|",
    army: MIL + NK + "F 19 -5,186 7,184.6 11.6,179.6 11,175.4 -5,177.4|PF 25 .8 0,187 0,178|LF 3.4,186 4.6,177|LF 7,185 8.6,177|S 14 -12,182 0,183 2,172 -1,163 -10,164|DS 23 -3 172.4 2|S 19 -7,169 0,169 0,163 -6,163|LS -12,177 1,177|F 11 -5,160.8 7,161 9.6,164 9,158 5,156 -5,156|",
    balor: "! 12.4 12.8 14.2 171.4 -1.4 9 6.4 9 163.6 3.6|" + MIL + NK + "PF 15 1.5 -5,178.8 8.4,178 11.2,173 10.8,164.6 7.4,159.4 -5,159|LF 5,186 6,179|S 13 -9,180 4,181 5,172 2,161 -8,161|QS 22 0 173 1.2 3.4|QS 17 -6 169 2.4 5|LS -9,176 4,177|QF 20 0 158.6 3 1.2|PF 14 1.4 4,186 5,179|",
    cbh: MIL + NK + "PF 14 1.5 -5,179 8,178.4 11,173 10.4,164.6 7.4,159.4 -5,158.8|QF 19 0 179.6 2 .7|LF 4,186 5,179|S 10 -10,179 3,180 4,170 1,161 -9,162|LS -10,171 4,172|QF 18 8.6 162.4 1 1.2|QS 16 -3 168 2 3.4|",
    g2: MIL + NK + "F 15 -5,187 6,186 10.8,181 11.4,175.6 7,179 -5,179.4|LF 3,186 2.4,179.6|S 15 -11,181 0,183 3,176 1,166 -1,160.6 -9,162|LS -10,173 2,174|DS 21 -3 169 2.2|PF 13 1.2 10.4,175 10,164.6 7,159.6 -5,159|QF 20 0 160 2.4 1.4|",
    testudo: "W -5,176 5,177.4 9,175 10,170 9.4,164 6,160.6 -5,160|~ clear 5|" + NK + "F 16 -5,186 6,185 11.4,180 11.6,175.4 9.4,175.6 5,179.6 -5,178.4|LF 0,186 0,179|LF 4,185.6 7,179|LF -5,181.6 3,181.6|S 14 -14,183 2,184 7,177 0,175 -14,175|S 20 -7,175.6 -.6,175.6 .4,169 -2,162 -7.4,163.4|S 13 -2,166 4,163 10,160.6 9,156.6 0,157|LS -7,169 0,169|F 13 -5,160.4 6,161 8,163 8,157.6 4,155.6 -5,155.6|",
    fort: "! 11.6 12.4 13.6 171.6 -1.4 10.4 6.8 9.6 163 2|W 2.4,172.4 7.4,173.4 7,170.4 2.6,170|~ dark 7|" + NK + "F 12 -5,186 6,185 10.6,180 9.6,174.8 1.6,173.6 -5,173.6|PF 19 1.6 0,186 0,175|F 11 1.4,169 8.4,170 9.4,163 4,160.6 1.4,164|LF 2,168 8,164|X 0 164.4 12.4 4.8 2 2.2 1.8|X 5.4 164.4 12 1 2.6 2.6 1|S 12 -9,181 3,182 5,172 1,161 -10,157|LS -9,172 4,172|S 17 -8,170 0,171 -1,160 -8,158|T .7 1 7,164,11 11,160,4|T .7 1 7,162.6,11 10.4,157.4,3|X 3.2 184.6 2 .6 1.6 3 .4|",
    oracle: "W 1.8,172 8.8,173.4 9.2,169 3,168.4|~ clear 6|" + NK + "F 14 -5,187 3.6,186.6 2.4,175.6 -5,174|LF 5,186 3.4,176|LF 8,184 9,175|F 11 1,175 9.6,176.6 10.6,174 1.4,172.6|PF 15 1.1 0,173 0,164|F 11 .8,167 8,167.6 8.6,162 4,157 .8,157.6|PF 15 .6 2,167 3,159|PF 15 .6 4.4,167 5,160|PF 15 .6 6.8,167 6.6,161|QF 18 0 160 2 2|DS 21 -1 170 4.4|DS 26 -1 170 2.6|S 14 -4,180 0,181 0,176 -4,176|",
    morn: "W 2.2,172 7.6,174.6 8,172 3,170|~ dark 7|" + NK + "F 16 -5,187 2,187 3.6,179 8.6,177.6 9,174.8 2,172.6 -5,172.6|F 18 4,186 8,184.6 10.6,179 5,179.6|LF 4,186 4.4,179|F 14 .9,171 2.6,169.4 3.6,161 .9,160|F 13 3.6,169.4 9,171.6 9.4,166.4 4.4,164|F 13 4.4,163 9,165 8,159 4,157.6|PF 18 .8 -5,166.4 2.6,166.4|PF 18 .8 -5,163.8 3,163.8|PF 18 .8 -5,161.2 3,161.2|S 16 -8,182 0,184 2,174 0,162 -7,163|LS -8,174 2,175|H 1.6 .3 8.6,181,4 12.4,187.6,0|",
    aves: "! 10.8 12.6 13.4 171.6 -1.4 5.6 7 8 163.4 4|W 1.2,170 4,173.6 9.4,176 9,171 5,167.6 2,167.6|~ dark 6|" + NK + "F 12 -5,187 4,186.6 2.6,176 .8,172 -5,172|LF 1.4,186 1.4,174|F 11 4.6,186 9,182 10,177.6 4,175 3.4,178|X 0 167.6 12.4 1.5 5.6 2.4 .7 0 -16|H 2 .4 0,163.6,13 0,157,14.6|F 12 1.8,166.6 5,166.6 8.4,169.6 7,162 2.6,157.6|LF 4.4,166 3.4,159|S 10 -9,180 3,181 2,164 -7,163|PS 15 .8 -9,178 3,172|PS 15 .8 -9,172 2,166|",
    fbl: "! 11 13 13.8 171.6 -1.4 5.6 7 8.4 163.6 4|W .9,173.4 9.4,177 10,172 7,168.6 3,168 .9,170|~ dark 5|" + NK + "F 14 -5,187 5,186.4 10,181 10.4,177.6 3,175 -5,174.6|LF 0,187 0,175|LF 4,186.6 6,177|F 16 -5,174 .8,173.6 1,169.6 3,167.6 4,163 1.6,156.6 -5,156|F 11 4.6,167.6 7.4,168.4 9.6,171.4 9,163 5,158|LF 0,168 0,157|S 14 -14,184 2,185 5,178 1,168 -3,160 -13,160|LS -13,174 4,176|",
    aril: "! 11.8 12.6 13.8 171.4 -1.4 8.6 6.6 8.8 163.4 3|W -5,179.6 7,179 10.4,175 10,168.6 5,166 -5,166|~ dark 3|" + NK + "PF 9 .9 -5,180.8 8,180 11.2,175 10.8,167 5.4,164.8 -5,164.8|LF 3.4,186 3.4,181|QF 11 0 172.4 1.7 3|DF 12 6 177 1.4|F 13 -5,164 5,164 9,166.4 8.6,160 4,156.6 -5,156.6|LF 4,164 3,157|QF 18 0 160.6 1.4 1.4|S 12 -10,179 0,180 2,170 -1,161 -9,162|DS 19 -4 170 2.4|",
    artimex: "! 11.2 12.4 13.8 171.6 -1.6 6.2 6.6 8 163.4 4|W 1,171.6 8.6,175.4 9.4,173 5,170.4 3.6,168.6 1.4,169.4|~ dark 4|" + NK + "F 11 -5,187 5,186 10.6,180 9.6,176.8 1,173.6 -5,173.6|LF 2.6,187 2,174.4|LF 6,185.6 6,176|F 12 -5,170 .9,169 3.4,167.4 3.6,161.6 -5,160.6|PF 13 .5 -5,167 3,166|PF 13 .5 -5,164.6 3,164|PF 13 .5 -5,162.4 3,162|F 11 4,168 9.4,171.6 9,163 5,158.6 4,161|H 1.7 1.1 2.6,162,11.4 3.6,158.6,14|PS 15 1 -10,180 4,170 6,163|S 9 -9,176 1,172 2,162 -8,162|",
    hoodart: "E 0 170.4 -3.6 14 17 13.6 154 0|",
    antium: "! 13 13.6 14.4 173 -1.4 8.4 6.4 9 162.6 3|W -5,185.4 8,184 12.4,177 11.6,170.4 4,168 -5,170|~ dark 1|" + NK + "PF 6 .8 -5,169.4 4,167 11.8,169.6|DF 5 2 175 .5|DF 5 4.6 171.6 .5|DF 5 0 178.4 .5|X 0 163.8 11.8 3.2 4 3 1.4|H 1.7 2.3 5,162.4,10 7.4,160,13|DF 14 0 165 1.4|F 12 4,167 10,168.6 9.6,161 5,157.6|LF 5,166.6 9,162|S 13 -8,174 3,172 3,161 -7,161|DS 21 -2 167 2.6|T .7 1 7.4,160,11 11,158,2|",
    palat: "# 9.4 12.4 9.8 171 1.4 .1|W -5,179 7.6,179 7.6,166 5.6,163.6 -5,163.6|~ dark -14|" + NK + "PF 13 .8 -5,180 8.4,180 8.4,166 6,162.8 -5,162.8|F 12 -5,162.6 7,162.6 6,157 -5,157|QF 18 0 160 1.6 1.4|S 13 -9,181 2,181 2,162 -8,163|DS 20 -3 171 3|LS -8,176 2,176|",
    geist: "! 11 12 13.4 171.4 -1.6 6.8 6 8 163 4|W -5,183 8,182.4 11,177 10.6,170.6 -5,170|~ dark -26|" + NK + "PF 24 1 -5,184 8.4,183.4 12,177.4 11.6,169.8 -5,169.2|F 14 -5,184 8,183 11,177 11,170 -5,169|S 14 -9,182 6,182 6,171 0,168 -8,169|DS 22 -2 174.6 2.2|QF 12 0 166.6 5 .8|F 12 1,165.4 7,166.4 7,160.6 3,157 1,158|F 16 -5,164.6 1.6,164.6 1.6,158 -5,157.6|QF 16 5 163.6 .7 1.4|LS -9,177 5,177|",
    monde: "! 12 13.4 14.8 171.4 -1.4 8 7 9.4 163.4 3.4|W -5,179.6 6,178.6 9,174 9.6,167 6.6,161 -5,158.6|~ clear 1|" + NK + "PF 9 1.4 -5,181 7,180 10.4,175 11,166.6 7.6,159.6 -5,157|F 12 -5,186.6 5,186 8,181.6 -5,182.4|LF -5,184.4 6,184|S 11 -15,182 -1,184 3,178 4,168 -2,158 -12,163|LS -14,176 -3,176 0,166 5,162|GS 15 -9 178.6 3.6 1.6 1|NS -8 -8,170 -2,171 -3,164 -7,165|",
    strata: "W -5,177 5.6,177 8.6,172.4 8.6,167 5.6,162 -5,160.6|~ clear 4|" + NK + "PF 17 1.6 -5,178.8 6.6,178.6 10.6,173 10.4,166 7,160.6 -5,158.8|F 14 -5,187 6,186 10.6,180.6 7,180 -5,180.4|QF 20 3 181.6 1.2 1|X 5 184.6 0 .9 1.4 7 .4|X 5 186 -6 1 1.6 1.4 .4|LF 5,186 5,180|S 13 -12,182 2,183 3,174 -2,168 -10,170|DS 20 -4 176 2.8|S 18 -7,168.6 0,167 1,159.6 -6,160|T .9 1 9.6,160,6 10.6,157,-1|X 0 157.4 11.6 3 1.6 1.4 .5|PF 15 .5 6,176 7.6,171.6 7.4,167|",
    micro: "! 10.6 11.8 13 171.4 -1.6 5.4 6.6 7.6 163.6 4|W 1.2,173.6 7.2,174.4 7.8,170 3,168.4 1.2,170|~ dark 1|C 11 22 150 159 .3 0|PF 11 .9 .8,175 8,175.6 9,169.4 3,167.2 .8,169.4 .8,175|F 14 -5,170 .8,169.4 3,166.6 3.6,162 1.6,158.6 -5,158.4|H 1.4 1.7 2.6,162,11 4.6,160,13|R 9 176.6 180.6 .2|LS -13,181 8,178|LS -13,172 0,176|S 12 -13,176 1,176 0,158 -12,156|LS -12,166 0,170|LS -12,161 0,164|",
    horizon: "! 13 14.4 14.8 171 0 7 5 7 160 3|WS 16,187 -3,187 -5,164 -2,160 4,162.6 16,162.6|~ clear 0|C 12 18 151 158 .1 0|PF 5 .7 9,184 11,176 10.4,166 6,160|PF 5 .7 -5,184.6 9,184|X 0 162 12 3 3 2.6 1.2|DF 20 0 162.4 1.6|H 1.5 1.7 3,161,12 5.6,159.6,13|X 11.4 181 -1 1.2 1.6 2.6 .5|S 10 -14,184 -5,186 -6,163 -12,159|LS -13,174 -5,174|",
    venture: "! 11.6 14.4 14.4 171 0 6 5 7 160 3|WS 15,185.6 0,186.4 -4,178 -3,166 3,159.6 15,160|~ clear 0|C 11.6 16 150.6 157.4 .2 0|S 10 -14,186 2,187 -2,179 -1,167 5,159.4 12,156 -10,156|PS 14 .8 3,186.6 -1.4,178.6 -.4,167 5,160|LS -13,178 -3,179|LS -12,167 -2,167|QS 15 -7 173 2 3|PF 8 1.4 0,186 0,178.6|QF 14 0 158.6 3 1.2|",
    defi: "! 11 12.4 13.6 171.6 -1.6 6 6.6 8 163 4|W 2,171.4 7,173 7.4,169.6 2.4,168.8|~ dark 7|" + NK + "F 13 .8,186 5,185.4 6.6,175.6 .8,174|F 14 5.8,185 9.6,180 9.6,175 7.4,175.6|QF 18 5.6 179 1.7 2|PF 16 .8 0,187 0,174|F 12 1.6,168 8.4,169 8,163.4 3,163|LF 5,168 5,163|F 15 -5,162 5,162 6.6,158.6 3,155.6 -5,155.6|LF -5,159.4 5,159.4|PF 18 .5 1.4,162 1.4,156|PF 18 .5 3.4,162 3.4,156.4|QF 11 0 165.4 2 1.8|S 14 -9,181 0,182 1,171 -8,170|S 12 -9,169 0,170 2,161 -7,161|X 13.4 173 1 1.4 2.6 2.4 .5|DF 34 13 173 1|",
    argus: "W -5,167.6 5,168.6 9,168.6 9,162 6,160 -5,160|~ clear 5|" + NK + "F 14 -5,186.6 6,185.6 10.8,180.6 10.6,177.4 -5,178.6|PF 20 1.2 0,187 0,179|LF 4,186 5,178.6|X 0 174 12 9.6 3 2.6 1|H 1.9 2.2 3,173.6,12 3.2,173.4,17|H 1.7 1.9 7.8,174,10.6 9,173.8,14.6|H .9 1 0,175.4,14 0,175.4,16|S 15 -10,180 0,181 1,170 -2,162 -9,163|DS 21 -4 170 2.8|S 12 -1,164 6,161 9,157.6 0,157|F 12 -5,160 6,160.6 7,157 3,155.6 -5,155.6|",
    novi: "! 14 14.6 15 170.4 -1 9 6 9 161 2|W -5,179.6 5,178.4 8,173 7.6,166 5,162.6 -5,162|~ clear 3|C 13.6 24 150 158.6 .3 0|PF 11 1.5 -5,181 6,180 9.6,174 9,164.6 6,161 -5,160.4|S 15 -12,183 2,184 5,176 3,163 -10,163|LS -12,177 4,178|LS -11,169 4,169|X 14 176 3 1.8 2.6 3 .6|H 1.5 1.5 14,176.6,5 14,176.6,8|X 0 159.4 14 2.6 3.4 2 .7|X 6 184.6 -2 1.6 1.4 4 .5|GF 16 7 161 2.6 2 1.2|",
    pemb: "! 13.4 14.6 15 171 0 8.4 6 9 162 3|W -5,183.6 7,182.6 11.8,176 11.4,168 7,163.4 -5,162|~ dark -4|C 12.6 20 150 157.6 .2 0|PF 13 1.3 -5,185 8,184 13,176.4 12.6,167 7.6,162 -5,160.6|S 14 -12,184 1,185 3,176 1,162 -10,162|LS -11,178 2,178|LS -11,168 2,168|S 21 -8,176 -2,176 -2,169 -8,169|X 11 180.6 2 1.3 2.4 4 .6 14|QF 20 0 160 3.4 1.4|",
    zeus: "! 14 15 15.4 171 -.4 9 6 9 162 3|W -5,182 7,181 11.6,175 11,167.6 7,163 -5,162|~ dark -2|C 13 20 150 157.6 .2 0|PF 13 1.2 -5,183.4 8,182.4 12.8,175.6 12.2,167 7.6,161.8 -5,160.6|S 10 -14,184 0,186 2,176 0,162 -12,162|DS 20 -3 172 3|DS 24 -3 172 1.6|LS -13,177 1,178|QF 19 0 159.6 3 1.2|",
    stirl: "! 14.6 14.4 15.4 170 -1 11 7 10 161 2|W -5,176.6 7,175.6 10,172 9.6,167.6 6,164.6 -5,164|~ clear 3|C 14.6 24 149 157.6 .3 0|PF 15 1.5 -5,178.2 8,177.4 11.6,172.4 11,166.4 7,162.8 -5,162.2|F 11 -5,184 7,183 11.6,178 9,179 -5,180|S 14 -13,182 2,182 4,172 1,162 -12,161|LS -12,172 3,172|X 10.6 181 -2 2 1.8 5 1|",
    over: "! 11.6 12.4 13.8 171.6 -1.4 7.4 6.6 8.4 163 3|W 2.8,174 5,175 7,173 6.6,170.4 4,169.6 2.6,171.4|~ dark -1|" + NK + "F 14 -5,187 3,186.6 2,175 -5,174.6|F 13 3.8,186 9,183.6 9.6,178 3,176.6|LF 6,185 6,177|DF 11 4.8 172.4 3.4|PF 17 1.4 0,175 0,166|F 14 7.6,177 10.6,177 10,166 6,167.6|T 2 1 -5,163,13 5,163,12.6|T 1.7 1 5,163,12.6 9.4,162,7 10.6,160,0|X 0 163 13.6 1.4 2.4 2.4 .6|S 17 -9,181 -1,183 0,174 -8,173|S 14 -9,172 0,173 1,163 -8,162|X 12.6 169 -5 1.6 5 3.4 .5 -10|QS 24 -4 178 2.4 2|",
    paladin: "! 10.8 12.8 13.8 171.6 -1.6 5.4 7.4 8 163.6 4.4|W -5,174 9.8,177.6 9.8,175.8 -5,171.6|~ dark 9|" + NK + "F 30 -5,177.4 9,181 11.6,180.6 11,178 -5,174.4|F 18 -5,183 6,184 10,181.6 -5,177.6|F 13 -5,170.6 10,175 9.6,166 4,157 -5,155|PF 20 .7 0,171 0,156|LF 0,166 9,171|PF 15 .4 5,168.4 7.6,166|PF 15 .4 4.4,166.4 7,164|F 10 -5,187 6,186 10,180 -5,177.6|PF 16 .8 0,188 0,178|S 13 -11,182 2,180 0,170 -3,161 -10,160|LS -10,172 0,173|",
    butcher: "! 10.4 11.6 12.8 171.6 -1.8 5 6.6 8 163.4 4|W 3,173.6 6,174.6 7.6,172 5.6,169.6 3,170.6|~ dark 4|" + NK + "F 14 -5,185 6,183.6 9,178 8.6,175 2.4,175.6 1.6,169 -5,168|X 0 167 13 3.4 6 3.4 1.4 0 -26|X 0 160.6 16.4 3.8 2 2.6 1|H 1.6 1.2 3.6,161,16 4.6,158,18|LF 1.4,168 2,161|DF 17 5 172 2.8|F 14 6,169.6 9,171.6 8.6,164 5,161|H 2.6 2.2 8,181,0 15,183,1|H 2.2 1.6 15,183,1 18.4,188,2|H 1.6 .3 18.4,188,2 17,194.6,5|QF 16 0 179 2 2.4|",
    death: "! 10.6 12.2 13.4 171.4 -1.6 5.4 7 7.6 163.4 4|W 2,170.4 5,174 8.4,174.6 8.4,171.4 4.6,168.6|~ dark 5|" + NK + "F 13 -5,186 5,185.6 9.6,180 9,176 4,175.4 1.4,171.6 -5,171|LF 0,186 0,172|F 12 5,168 9,170.6 9,163 6,158.6 4,162|NF -9 -5,168 1.6,168 3.2,164 2,157.6 -5,157|H .6 .1 1,168,13.4 1,165,14.4|H .6 .1 2.6,166.6,13 2.6,163.6,14|H .6 .1 1,158,12.4 1,161,14|H .6 .1 2.4,158.6,12 2.4,161.4,13.6|PF 17 .8 1.8,169 3.8,164 2.8,157|QF 21 1 181 1.2 3.4|H .9 .1 4,184,3 5.6,190,3|H .9 .1 0,186,-1 0,192.6,-3|H .9 .1 8.6,180,2 13,185,2|H .9 .1 10.6,174,0 15.6,177,-1|H .8 .1 7,182,-6 10,188,-9|S 12 -9,178 1,179 1,164 -7,163|",
    aztal: "! 11.2 12.8 13.6 171.6 -1.6 6.6 7.4 8.2 163.6 4|W -5,173.6 8.6,175.6 9.4,172 4,169.6 1.2,168 1.2,160 -5,160|~ dark 7|" + NK + "PF 13 .7 -5,175 9,177 10.4,171.6 4.6,168.4 2.2,167 2.2,159|F 10 -5,187 6,186 10,181 -5,178.4|LF 3,187 3,176|F 12 3.2,166.6 8.6,169 9,162 5,157.4 3.2,158|LF 4,162 9,165|S 13 -7,180 0,181 1,172 0,161 -6,161|DS 19 -3 171 2.6|LS -12,174 -7,174|",
    arden: "! 10.8 12.4 13.4 171.4 -1.6 6 6.6 7.6 163.4 4|W 2.6,174.6 7,175.6 8,173 7,170 3.4,169.6|~ dark 4|C 11.4 24 150 159 .3 0|PF 10 .9 2,175.6 7.4,176.6 9,173 7.6,169 2.8,168.6 2,175.6|F 8 -5,186 5,185.4 1.6,176.6 -5,176.6|DF 13 6 180.6 1.4|LF 0,176 0,158|LF 0,167 8,166|DS 14 0 167 2|QS 20 -4 173 2.4 3|h .5 .3 -13,175,-5 -13.4,190,-6|F 8 -5,165.6 6,164.6 6,158 -5,157.6|",
    moroz: "! 10.8 12.2 13.4 171.4 -1.6 6.4 6.8 7.6 163.4 4|W 2.4,172.8 5,173.8 7,172 5,170 2.6,170.6|~ dark 2|C 10 18 150 158.4 .2 0|DF 9 4.6 172 3|F 8 -5,185 6,184.6 10,179 9,175.6 1.4,174.4 -5,174.4|DF 14 0 181.6 1.6|DF 14 6.6 180 1|LF 0,174 0,158|F 9 -5,168 8.6,169 8,161 4,157.4 -5,157.4|LF 1.6,166 4,165|LF 1.6,164 4,163|LF 1.6,162 4,161|QS 20 -4 173 2.2 3|h .5 .3 -13,175,-5 -13.4,190,-6|",
    sangar: "! 11 12.4 13.6 171.4 -1.6 6 6.8 8 163.4 4|W 2,172 7.6,174 8.6,171.6 3,169.4|~ dark 7|" + NK + "F 14 -5,185 3,183 9,180 9.6,175.4 2,173.4 1.6,169 3,166 1.6,158 -5,157|PF 18 .7 0,185 0,158|F 13 3.6,168 9,170.4 7,164 4,161.6|X 0 184.4 4 1.6 2.6 2.4 .6|H 2 2.4 5.6,160,8.6 7.6,158.4,12|H 1.4 1.4 7.6,158.4,12 8,158,13.6|S 13 -9,182 2,181 0,170 -8,169|S 15 -8,168 1,168 2,160 -6,160|LS -9,175 1,176|",
    calico: "! 10.4 12.4 13.2 171.4 -1.6 5.2 7 7.6 163.4 4.4|W 1.8,171.4 3.4,173.6 7.2,173.6 7.4,171 5,169.6 2.4,169.8|~ dark 5|" + NK + "PF 7 .7 1.2,171 3,174.6 7.8,174.6 8.2,170.6 5,168.6 1.8,169|LF 0,186 0,158|LF 1.6,168 5.6,166 6,158|LF 9,180 8.6,168 6,160|LF 1,176 8,178|DF 8 3 162 .5|DF 8 1.4 160.6 .5|R 7 154.6 158|",
    dust: "! 10.4 12.4 13.2 171.4 -1.6 5.2 7 7.6 163.4 4.4|W 1.4,170 3,172.6 8.4,174.4 8.4,172 4,169.4|~ dark 5|" + NK + "F 9 -5,186 5,185.4 9.6,180 9.4,175.8 2.4,173.6 -5,171.6|LF 0,186 0,172|NF -7 3.6,184 6,182.6 6,179.4 4.4,179|F 9 1,169 4,168 8.8,171 8.6,164 5,158 1,157|LF 2,167.6 6.6,162|LF 1,165 4,159|S 10 -8,179 0,179 0,164 -7,164|LS -7,172 0,172|",
    manti: "! 11 12.6 13.6 171.6 -1.6 6.2 6.8 8.4 163.4 4|W 1.8,173.6 7.8,175 8.6,171.6 4,170 2,171|~ clear 5|" + NK + "PF 14 1 1,175 8.6,176.6 9.8,171 4,168.4 1,170|PF 17 1 0,187 0,170|F 12 1.8,186 8,184 9.6,178.4 1.8,176.8|LF 5,185.6 5,177|F 15 -5,169 3.6,167.4 5,162 3,157 -5,156.6|LF 0,169 0,157|H 2.6 3 6,162,9 8.6,160.6,12.6|H 2 2 8.6,160.6,12.6 9.4,160,14|T .9 1 9,163,8 12,168,1 11.6,174,-3|H 3.4 .3 11,180,-2 21,184.6,-3|H 1 .1 0,186,2 0,193.6,3|H 1 .1 4,185,2 5.6,190.6,3|S 13 -9,178 0,179 0,164 -8,164|",
    dead: "! 10.2 11.8 13 171.4 -1.8 4.8 6.6 7.4 163 4|W 2.6,172.8 4.8,173.8 6.6,172 4.6,170 2.6,170.6|~ dark 0|" + NK + "PF 11 1.1 1.4,174.6 5,175.6 8.4,173.4 7.6,169 4,168.4 1.6,169.6|NF 4 -5,169.6 .6,170 1.4,167.4 -5,167.4|NF 4 -5,164.8 5,165.4 5,160.6 -5,160|PF 5 .5 .1,165 .1,160.4|PF 5 .5 1.5,165 1.5,160.4|PF 5 .5 2.9,165 2.9,160.6|PF 5 .5 4.3,165 4.2,161|F 9 4.6,168 8.4,169.4 7,164.6 5.4,164.4|H 1.3 .4 0,181,7 0,189.6,11|H 1.4 .4 0,182,4.4 0,192.4,6.6|H 1.5 .4 0,183,1.4 0,194,2|H 1.5 .4 0,183,-2 0,194,-3|H 1.5 .4 0,182.4,-5 0,192.6,-8|H 1.5 .4 0,181,-8 0,189.6,-13|H 1.4 .4 0,178.6,-11 0,185,-17|S 19 -8,182 0,183 1,175 -7,174|S 16 -7,173 1,173 3,161 -5,160|DS 24 -3 178.6 2|DS 21 -2 167 2.4|",
    carr: "! 10.8 12 13.2 171.2 -1.6 5.8 7 8 163.4 4|W 1.6,170.4 3,172 8.4,173.4 8.6,171 4,169.4|~ dark 6|" + NK + "F 15 -5,180.6 9.4,182.4 10.4,177 9.6,174.8 2,172.6 -5,173.6|LF 4,181.6 3,173|LF 7.4,182 7,174.6|PF 13 .9 0,173 0,165|F 10 1.4,168.4 5,168 5.6,162 1.4,161|LF 3,168 3,161|F 16 5.8,170.6 9.6,172.6 8.6,163 4,155.6 3,158 6.4,163|H .4 .3 0,182,-2 0,195,-4|H .4 .3 5,181,-2 7.6,193,-4|H .4 .3 9,179,-2 14,188.6,-4|H .4 .3 11,176,-2 18,182.6,-4|T .35 0 0,190.4,-3.4 6.8,189.4,-3.4 12.4,186,-3.4 15.6,181,-3.4|S 10 -9,179 1,179 1,166 -7,165|LS -9,172 1,172|",
    wreck: "# 9.4 13 10.4 170.8 .2 .14|W .9,175.4 7.6,176.6 7.6,173.8 .9,172.6|~ dark 8|" + NK + "PF 14 1.5 0,184 0,157|PF 12 .9 -5,177 8.8,178.4|F 10 1.8,171.6 4.4,172 4.4,158 1.8,157.4|F 13 5,172.2 8.8,173 8.4,160 5,158|LF 5,166 8.8,167.4|PF 11 .9 5,183.6 5,178|S 12 -9,184 1,184 1,172 -8,172|S 9 -8,171 1,171 1,158 -8,160|S 17 -9,170 -3,170 -3,162 -8,162|LS -8,178 7,178|X 10 184 -4 1 2 5 .4 -12|",
    chiron: "! 12.4 14 14.4 171 -.4 7.6 5 7.4 160.6 3|WS 16,187 -2,187 -4,178 -2,167 4,162 16,160.6|~ clear 0|" + NK + "S 8 -14,185 -2,186.6 -4,178 -2.6,166.6 4,161.4 13,160 11,155.6 -10,157|DS 20 -4 172 4.6|DS 25 -4 172 3|PS 13 1.2 -3,167.6 4,161.6 12,159.4|DF 11 1.6 158.6 .4|DF 11 3.4 158.8 .4|DF 11 0 157.4 .4|",
    outb: "! 10.2 11.6 12.8 171.2 -1.8 5 6.6 7.4 163.4 4|W 3.4,174 5.6,174 7,172.6 7,170.8 5.6,169.4 3.4,169.4 2,170.8 2,172.6|~ dark -14|C 10.6 22 150 158.6 .3 0|DF 24 4.5 171.7 3.6|NF -13 3.4,174.2 5.6,174.2 7.1,172.7 7.1,170.7 5.6,169.2 3.4,169.2 1.9,170.7 1.9,172.7|H 2.4 3.4 0,164.6,9 0,163.6,14|DF 40 0 163.6 2|H 1.7 1.9 3.4,161.6,10 5.6,160,12.6|R 8 170.6 173.4|LS -13,180 6,178|LS -13,175 4,175|LF 0,186 0,176|S 10 -5,176 -1,176 -1,166 -5,166|",
    xyk: "! 11.6 13.4 14 171.4 -1.4 6.4 6.6 8 163 3.4|W -5,180 5,179.4 8.6,175 8.8,168.6 6,163 -5,160.6|~ dark -2|" + NK + "PF 12 1.1 -5,181.8 6,181 10,175.6 10.4,168 7.2,161.6 -5,158.8|PS 17 1.3 6,186 -4,183 -9,175 -8,165 0,158|PS 13 1.1 3,184 -1,178 -3,169 3,159.6|LS -12,180 -9,170|F 13 -5,187 3,187 2,182.6 -5,182.6|H 1.6 .4 0,185.6,3 0,188.4,-6|",
    bul: "! 11.8 12.8 14.6 171.4 -1 7 6.4 9 163.4 4|W -5,178 7,178.6 10.4,175.6 9.6,171.4 4,169 -5,168|~ dark 4|" + NK + "F 11 -5,187 6,186 11,180.6 10.6,177.4 7,180 -5,179.4|LF 3,187 3,180|F 12 -5,167 4,168 9.8,170.4 9.4,163 5,157 -5,156.4|PF 15 .4 4,165 7.6,167.4|PF 15 .4 3.8,163 7.2,165.4|PF 15 .4 3.6,161 6.6,163.2|S 12 -11,182 2,183 3,176 0,162 -10,161|LS -10,172 2,173|DF 13 9 173 .5|",
    odys: "! 12 13.6 14 171.4 -.6 7.6 6 8 162.6 3|W -5,182 5,181.4 9,176 9.4,168 6,162.6 -5,161.6|~ clear 1|" + NK + "PF 11 1.2 -5,183.4 6,182.8 10.6,176.6 10.8,167.6 7,161.2 -5,160.2|S 14 -8,183 1,182 2,174 0,163 -8,163|LS -8,176 1,177|LS -8,169 1,169|QS 21 -4 172 2.4 3|H 1.5 1.7 3,160.6,10.6 5,159.6,12.6|X 0 160 12.4 1.8 1.6 1.4 .5|",
    azrael: "! 12.6 14.2 14.4 171 0 6.6 5 7 160 3|WS 16,187 -1,187 -4,166 0,162.6 16,162.6|~ clear 0|" + NK + "PS 13 .9 -1,186 -3.4,176 -3,166 2,161.4|PF 6 .6 9,184 11.4,175 9.4,165 4,161|H 1.9 2.2 4.6,161.6,10 6.6,160,12.4|H 1.5 1.7 0,161.6,11 0,160.4,14|T 1 1 7,160,11 11,162,5 12,166,-2|S 10 -14,184 -3,186 -5,166 -10,158|",
    caud: "! 10.8 12.6 13.6 171.4 -1.4 5.8 7 8 163.4 4.2|W -5,177 6,177.4 9,175.4 8.6,171.6 3,171.6 1.6,167 -5,166.4|~ dark 2|" + NK + "PF 12 .8 -5,178.6 6.4,178.8 10,176.4|PF 12 .7 9.6,171 3.6,170.4 2,165.8|F 13 2.4,169.6 9,170.6 8.6,163 4,157 -5,156 -5,164.4 1.4,164.4|LF 0,164 0,156|LF 4,169 5,158|S 13 -9,182 0,183 2,176 0,172 -9,172|DS 20 -3 172 2|DS 21 -2 163 2.6|X 0 189 -3 .7 4.6 6 .4 0 -24|T .8 0 0,184,4 0,190.4,2 0,193,-5|",
    vand: "! 11.6 12.8 13.6 171.4 -1.4 9.6 6.6 9 163 3|W 3.4,173.6 6.4,174.8 7.4,172.6 5,171.4|~ dark 3|" + NK + "PF 18 1.4 1.4,173.6 5,176.4 9,177.6|F 14 -5,185 3,184 2,174 1.4,169 -5,168.6|NF -9 -5,167 4,166 7,161.6 -5,162|" + [.2,1.6,3,4.4,5.8].map(function (t) { return "H .55 .1 " + t + "," + (167 - t * .3) + "," + (13.4 - t * .4) + " " + t + "," + (164 - t * .3) + "," + (13.6 - t * .4) + "|H .5 .1 " + (t + .6) + ",160.6," + (12.8 - t * .4) + " " + (t + .6) + ",163.4," + (13.2 - t * .4) + "|"; }).join("") + "PF 13 .7 5,170 9,166 7,159|H 1.4 .2 9,181,-1 13,187,-4|H 1.2 .2 10.6,176,-2 15,180,-5|H 1.2 .2 10.4,168,-2 14.6,170.6,-4|H 1.3 .2 5,185,-3 6.6,190.6,-6|",
    bear: "! 13 12.8 13.6 171.4 -1.4 10 6.6 9 163.4 3|~ dark 2|W 3,175.6 5.4,176.4 7,174.6 6.6,172 4.4,171.2 2.8,172.8|" + NK + "PF 13 .9 2.6,176 5.4,177.4 8,175 7.4,171.4 4.2,170 2.2,172.4 2.6,176|E 0 169.6 10.6 2 1.7 3 150 0|NF 6 -5,166.6 4,167 9.4,170.6 7,162.6 3,160 -5,159.6|PF 1 .45 0,167 0,160|PF 1 .45 2.4,167 2.4,160|PF 1 .45 4.8,168 4.4,161|PF 1 .45 7,169.4 6.2,162|PF 1 .45 -5,163.4 8,165.4|E 10.6 182.6 -2 4.6 4.8 2.2 150 0|",
    horror: "! 10.2 12 13 171 -1.6 5 7 7.4 163.4 4|W 1.8,174 6,175.4 7.4,173 5,170.4 2.4,171|~ dark 4|C 11 22 149 158 .3 0|" + "PF 26 1.6 -5,183 6,181.6 10,176 10.4,168 8,160|S 20 -14,185 1,186 2,178 -2,168 -1,158 -14,157|PF 7 .4 1.6,175 6.6,171|PF 7 .4 2,170.6 6.4,175.6|F 10 -5,170 1.6,169.6 5,167 4,160 -5,158|" + [.8,2.2,3.6].map(function (t) { return "LF " + t + ",168 " + t + ",159|"; }).join("") + "LS -14,176 0,178|",
    teng: "! 11 12.6 13.6 171.6 -1.6 6.8 6.6 8 163.4 3.6|W 2.8,174 4.8,175 6.4,173.6 5.6,171.8 3.4,171.6|~ dark 1|" + NK + "F 13 1,186 7,184.6 9.6,179 2,177.6|LF 5,186 5,178|PF 17 1 1,174 4,176.6 8.6,177.6|F 12 5,170.6 9.6,172 8.6,165 5,166.6|F 16 -5,172 1.2,172 2.4,169 -5,168|NF -7 -5,167 4.4,167.4 4.8,164.6 -5,164.4|H .6 .1 3.6,164.6,12 3.8,168,13.4|H .6 .1 1.4,164.4,12.6 1.5,167.2,13.8|H 2.2 1.5 6.4,182,4 8.4,188,4.6|H 1.5 .2 8.4,188,4.6 8,194.4,5|DF 18 4.6 182 1.6|X 0 160.6 13 5.2 2.2 2.6 1.2|LF 0,180 0,176|S 18 -9,172 -1,173 -3,164 -10,162|S 14 -9,182 0,183 0,175 -9,174|",
    mandi: "! 11.4 13 14.4 172 -1.6 5 7.4 8.4 163.6 5|W 1.4,175 6,180 10,179.4 10,175 5,173.4|~ dark 1|" + NK + "PF 10 .7 1,175.4 5.6,181.4 10.6,180.6|F 11 -5,187 5,186 7,182 1,176 -5,176|F 15 -5,174.6 1.4,174 3,170 3.4,160 1.6,155.6 -5,155|LF 0,174 0,155|NF -8 4.4,172 9,174 9.6,169 6,167|X 10 164 5.6 1 7.4 3.4 .8 14 -14|GS 14 6 168 1.6 3.4 1.1|S 12 -14,184 0,186 1,176 -6,168 -13,168|",
    j5: "! 11 12.4 13.2 171.6 -1.8 5.6 6.6 7.8 163.6 4|~ dark 0|W 1.4,166.6 2.6,166.6 2.6,165.4 1.4,165.4|" + NK + "H 3.6 3.6 5.2,172,7.6 5.6,171.8,14|DF 74 5.4 171.8 2|F 12 -5,184 5,183.4 7,177.6 -5,177|DF 22 0 181 2|DF 22 6 183 1.4|DF 20 9 179.6 1.2|F 15 -5,170 1.6,169.6 6,167 5,159 -5,158|LF 3,168 3,159|H 1.8 2 0,161,10.6 0,160,13.6|X 5 161.6 10 1.4 3.6 1.6 .6 24|S 12 -9,180 -1,180 -1,166 -8,166|LS -9,173 -1,173|",
    bers: "! 11.4 12.4 13.6 171.6 -1.4 9 7 9 163 3|W 2.4,171.6 4,173.2 7.8,173.4 8,170.6 4.4,169.8|~ dark 5|" + NK + "PF 14 1 -5,174.6 9.6,176|F 18 -5,180.6 2.2,181 3,177 1,174 -5,173.4|H 1.7 1.4 3,178,11.6 7,179.6,10.6|H 1.4 .2 7,179.6,10.6 9.4,186,9.6|PF 12 .5 -5,184 4,185|PF 12 .5 -5,182 4,183|" + [.9,2.9,4.9,6.9].map(function (t) { return "QF 21 " + t + " 167 .8 2|QF 21 " + t + " " + (162.6 + t * .1) + " .8 2|" + (t < 6 ? "QF 21 " + t + " " + (158.4 + t * .2) + " .8 1.8|" : ""); }).join("") + "X 0 154.6 10 3.4 2.4 1.2 .8|h .5 .3 9.6,180,-3 10.4,193,-4|h .5 .3 -9.6,180,-3 -10.4,193,-4|S 14 -9,180 1,181 1,163 -8,163|",
    bada: "! 10.6 12 13.2 171.4 -1.6 5.4 6.6 7.8 163.4 4|W 1.8,174 6.6,175 8,172.6 6.4,170.4 2.8,170.6|~ dark -2|" + NK + "PF 9 .8 1.4,174.6 6.8,176 9,172.8 6.6,169.4 2.4,169.6 1.4,174.6|PF 9 1.2 0,186 0,176|LF 5,185.6 5,177|F 11 -5,170 1.8,169 5,167.6 5.6,161 3,157.6 -5,157.4|LF 0,169 0,157|H 1.9 2.4 5,161.6,9 7.4,160.4,11.6|DS 24 -2 169.6 4|DS 30 -2 169.6 2.6|LS -13,177 0,178|",
    ace: "! 11.4 12.6 13.8 171.4 -1.4 7 6.4 8.4 163.4 3.4|" + MIL + NK + "F 13 -5,186.6 6,185.4 10,181 6,179.4 -5,180.4|F 18 1,181.6 7,181 11.4,177.4 10,175.4 5,178.4 1,178.8|LF 0,187 0,179|LF 5,186 6,179|S 13 -10,181 1,182 5,175.6 2,168 -1,161.6 -9,162|LS -10,173 3,174|QS 19 -3 170 2 2.6|PF 13 1.2 10.4,172 9.6,164 6.6,159.6 -5,159|QF 19 0 159.6 2.2 1.2|",
    bokto: "! 12.4 13 14 172.4 -1.4 7.4 6.6 8.4 162.8 3.4|W -5,180 8,179 11,174 9,167.6 4,165.6 -5,166|~ dark 0|" + NK + "PF 8 1 -5,181.6 8.6,180.4 12,174 10,166.4 4.4,164 -5,164.2|LF 0,187 0,181|LF 5,186.4 5,181|LF -5,184 9,184|H 1.7 1.6 11,173.6,6 11.6,168,9.6|H 1.6 1.2 11.6,168,9.6 10.6,161.6,12.6|H 1.2 .2 10.6,161.6,12.6 8,156,14|H 1.4 .2 -8.6,182,3 -14.6,189,4|h 1.4 .2 8.6,182,3 14.6,189,4|X 0 161 12 3 3 2 1|",
    racing: "! 11.8 12.8 14.2 171.4 -1.2 7.6 6.8 9.2 163 4|W -5,179 7,178.4 10.4,174.6 10,168.6 6,164.6 -5,164|~ clear 1|" + NK + "PF 10 .8 -5,180.2 7.6,179.6 11.4,175 11,168 6.4,163.4 -5,162.8|LF 3,187 2.4,180|LF 7,185.6 6.4,180|DF 13 3.6 183 1.1|DS 17 1 174 2.6|DS 22 1 174 1.5|DS 15 -1 166 1.8|F 9 1.6,162 6,162.6 8,160 5,157.4 1.6,157.4|QF 15 0 160 1.2 1.8|LS -14,178 0,179|LS -12,170 -3,170 3,160|",
    kitten: "! 11 12.4 13.4 171.4 -1.6 6 7 8 163 4.4|W 2,171.6 4,174 8.4,174.4 8.2,171 5,170|~ dark 5|" + NK + "F 12 -5,187 5,186 9.6,180 9.6,176.4 4,175.4 1.6,172 -5,172|LF 2,187 2,174|F 12 1.6,170 5,168.6 9,170 8.4,164 6,165|NF -9 -5,167.4 2,167.4 5.4,165 4,158.6 -5,158.4|" + [.8,2.4,4].map(function (t) { return "H .6 .1 " + t + ",167," + (13.6 - t * .3) + " " + t + ",163.4,14|H .6 .1 " + t + ",158.6," + (12.6 - t * .3) + " " + t + ",161.6,13.8|"; }).join("") + "PF 17 1 6,166 5,158 0,155.6|H 3.4 .3 7.6,181,0 11.6,193,0|S 13 -8,180 1,181 1,166 -7,164|",
    reneg: "! 11.2 12.4 13.8 171.6 -1.4 6.4 6.2 8.4 163 3.6|W -5,171 9.6,171 9.4,164 6,160.6 -5,160.2|~ clear 6|" + NK + "F 22 -5,185 7,184 11.8,179 11.6,172.6 -5,172|PF 28 .8 -.1,185.4 -.1,172|S 20 -4,180 12,182 12,172 -2,172|LF 5,185 5,172.4|DS 25 -2.4 174 2.2|S 11 -8,172 0,171 6,162 3,157 -7,160|F 11 -5,160 6,160.4 9,163.6 8.6,158.4 4,155.8 -5,155.8|",
    stone: MIL + NK + "F 18 -5,185.6 6,184.8 10.6,181 -5,181.6|F 24 -5,181.4 9,180.6 12,176 9.6,174.6 6,177.6 -5,178|LF 4,186 4,181|S 15 -12,183 0,184 3,176 1,168 0,161 -9,162|QS 22 -3 171 2.4 3.6|LS -12,176 2,177|S 19 -4,166 3,164 2,159 -4,160|F 12 -5,160.4 6,161 9,164 8.6,158.6 4,156 -5,156|",
    voss: "! 10.2 11.8 13 171.4 -1.8 5 6.6 7.6 163.4 4|W 3,174.2 5.6,174.4 7.2,172.6 6,170.2 3.4,169.8 1.8,171.6|~ dark -11|C 9.6 14 150 158 .2 0|DF 22 4.6 172 3.4|NF -11 3,174.4 5.8,174.6 7.4,172.6 6.2,170 3.4,169.6 1.6,171.6|R 8 170.6 173.4|F 12 -5,170 1,169 3,167.6 4.6,163 2,158 -5,157|LF 0,169 0,157|LF 0,186 0,176|LF 5,185 5,177|DS 25 -4 170 3.4|DS 30 -4 170 2|T .8 1 11,165,-3 9,160,2 8,157,-3|",
    sure: "! 10.4 12.2 13.2 171.4 -1.6 5 7.4 7.6 163 4.2|W 2.4,172.4 4,173.8 7,173 6.6,170.6 3.6,170.2|~ dark 6|" + NK + "F 13 -5,182 5,181.4 9,176 9,169 5.6,161 2,156.4 -5,156|NF 8 2.4,172.4 4,173.8 7,173 6.6,170.6 3.6,170.2|LF 0,182 0,156|PF 17 .7 0,171 3,166 6.6,168.6|LF 0,164 5.4,161|DS 25 -4 170 3.4|DS 30 -4 170 2|T .8 1 11,165,-3 9,160,2 8,157,-3|LS -13,178 -2,179|",
    paras: "! 11 12.2 13.6 171.6 -1.4 6 6.4 8 163 3.6|W -5,176.4 8,176 9.6,172 8.6,167.6 -5,166.6|~ clear 6|C 11 24 150 160 .2 0|F 16 -5,186 7,184.6 11.4,180 11,175.6 -5,177.4|PF 21 1.4 0,186 0,178|LF 5,186 5,178|S 14 -10,180 1,181 3,173 0,166 -8,166|F 15 -5,166.6 6,167.6 9.4,170 9,162 5,157 -5,156|LF -5,164 8.6,166|LF -5,161 8,162.6|h 2.4 2.2 10,174,8 13,170,9.6|h 2.2 2 13,170,9.6 12.6,163,10|h 1.8 1 10,176,8 15,180,9|h 1.6 1.7 12.6,175,9 13.4,175,12|",
    ripper: "! 11 12.4 13.6 171.6 -1.6 6.6 7 8.2 163.2 4|W 2.6,173.2 4.4,174.2 6.4,173 5.4,171 3.2,171|~ dark 3|" + NK + "PF 14 1.2 -5,187 -5,186 1.6,186 2,177|F 13 3.4,186 8,184 10,179 3.4,177.4|PF 19 .9 1.4,174.6 5,176.8 9.6,177.8|F 11 1.6,170 5,169.4 9,172 8.6,166 4,163.4 2,166|F 14 -5,170.6 1,170 2.4,166.6 -5,166|F 16 1.6,165 3,162.6 4.6,163 5,159 2.6,156 1.4,158|F 14 5.6,164.6 8.6,165.6 8,160.6 6,159|PF 15 .5 -5,163.6 1.6,163.6|PF 15 .5 -5,160.6 1.6,160.6|LF 0,176 0,171|DS 21 -2 176 2.6|x -14 170 1.6 2.2 3.4 2.6 .6|t .6 0 -13,166,1 -11,161,2 -8,159,5|S 13 -9,181 0,182 1,172 0,164 -8,164|",
    siebe: "! 11.4 12.6 13.6 171.4 -1.2 7.4 6.4 8.4 162.6 3|W -5,177.6 5,177.2 8.4,173.6 8,168.6 4,166 -5,166|~ clear 1|C 12.6 22 150 158 .2 0|PF 16 1.3 -5,179.2 5.6,178.6 10,174 9.4,167.6 4.6,164.4 -5,164.4|F 12 -5,186 6,185 10,180.6 -5,181|X 0 186 -1 1.4 1.6 7 .6|H 1.6 1.8 11,177,2 13.6,180,5|H 1.6 1.8 11.4,164,3 14,161.6,6|H 2.4 2.8 0,163,11 0,161.4,15|T 1.6 1 3,161.6,14 7,160,12 10,156,8|DS 24 -2 171 2.6|",
    skull: "! 10.6 12 13.4 171.4 -1.6 4.8 6.6 7.4 163 4|W 1.4,173 6.8,173.6 7.4,170.6 5,169.4 2,169.8|~ dark 6|C 10 16 150 158 .2 0|F 20 -5,186 7,184.6 11.8,179.6 12,174.4 -5,174.6|S 21 -15,184 12,184 13,174.8 2,173.6 -6,168.6 -15,168.6|PF 27 .5 -5,175 12,174.8|NF 5 -5,169.4 .7,169.6 1.4,167.2 -5,167.2|NF 4 -5,165 4.6,165.4 4.4,161 -5,160.6|PF 5 .4 .1,165 .1,161|PF 5 .4 1.4,165 1.4,161|PF 5 .4 2.7,165 2.7,161|PF 5 .4 4,165 4,161|PF 13 1.2 8.6,170 6.6,161 3,156.6 -5,156.6|",
    inmate: "! 10.8 12 13.2 171.4 -1.6 6 6.6 7.8 163.4 3.8|W -5,176 6.6,175.6 8.4,172 7.4,168 -5,167|~ dark 0|C 10.4 14 150 157.6 .2 0|PF 8 .9 -5,177.4 7.4,176.8 9.8,172 8.4,166.6 -5,165.6|H 1.6 2 0,163.4,11 0,162,14.4|H 1.3 1.5 -8,181,3 -8.4,181.6,9|PF 9 .8 -5,183 7,182 10,178|DS 15 -2 170 2.6|LS -13,177 0,177|",
    tail: "! 11.8 12.8 14 171.8 -1.6 6 6.4 8 163.4 3.6|WS 3.2,172 4.8,168.4 9.4,167.2 12,170.2 16,170.6 16,179.6 8,179.8 4.2,176.8|~ dark -5|" + NK + "PS 8 .7 9,181.2 7.4,181 3,177.4 1.9,172 3.6,167.4|PF 8 .7 -5,181.2 6.4,181|LF 2.6,186 2.6,181.4|LF 5,185.4 5,181|LB 2.6,186 2.6,168|LB 5,186 5,168|" +
      "NF 6 -5,170.4 2.4,169.4 5,166.8 3,165 -5,168.4|F 15 -5,168.6 1,168.2 3.2,165 9.6,167 11,163.4 6.6,159.4 2.6,155.6 -5,155.6|F 21 -5,168 1.4,167.4 4.2,162.4 2.6,155.8 -5,155.8|H .9 1.7 0,169,11.6 0,162.6,13.4|H 1.7 1.3 0,162.6,13.4 0,157,12|LF 4,164 5.4,160.4|LF 6,164.6 7.2,161.4|LF 1.4,160.6 5,158|" +
      "S 14 -15,169 -8,167 -3,165.4 7,166.4 7,160.4 1,158.6 -9,160.6 -15,163.6|LS -9,164 -2,162.6|B 14 -5,169.4 12,168 12,161 -5,162.4|DS 26 -1 168.6 3|DS 31 -1 168.6 2|",
    kiba: "! 11 12.4 13.8 171.6 -1.6 6 6.8 7.8 163.4 4|W 1.6,170.6 3,172 8,173.4 8.2,171 4,169|~ dark 6|" + NK + "F 10 -5,186 6,185 10.6,180 10,176 -5,176|LF 3,186 3,176|LF 6.4,185 7,176|F 15 -5,175.6 1.4,174 5,176.6 9.6,176.6 9,174.2 2.6,172.4 -5,171.6|X 0 168 12.4 1.7 2.4 2.4 1|F 16 1.8,168.4 5,168 9,170.4 8.4,165 4,165.6|NF -6 -5,164.8 5,164.4 4,161 -5,161|PF 13 .5 -5,162.8 4.4,162.8|H .8 .1 3.6,162,12.4 4.2,166.4,14|H .8 .1 1.6,161.6,13 1.8,164.4,14|F 16 -5,160.6 4.4,160.6 7.4,164 6,158 2,155.4 -5,155.4|T .35 0 5,164.6,12 9.6,163.6,14|S 13 -7,174 0,175 1,162 -6,162|LS -7,168 1,169|"
  };
  function helmetOf(text) {
    var s0 = [11.7, 12.4, 13.8, 171.4, -1.4, 8, 6.2, 8.8, 163.5, 3.5], square = 0, wins = [], side = [], glass = "dark", deep = .007, rest = [];
    text.split("|").forEach(function (t) {
      var w = t.trim().split(/\s+/), k = w.shift(), n, P; if (!k) return;
      if (k === "!" || k === "#") { n = w.map(Number); if (k === "#") square = 1; s0 = n.concat(s0.slice(n.length)); } else if (k === "~") { glass = w[0]; deep = +w[1] / 1000; }
      else if (k === "W" || k === "WS") { P = outline(w.map(function (v) { return v.split(",").map(function (n) { return n / 100; }); })); (k === "W" ? wins : side).push(P); } else rest.push(t);
    });
    var c = s0.map(function (v) { return v / 100; }), g = drawing(rest.join("|"), "helmet");
    function shell(x, y, z) {
      if (square) return box(x, y, z - (y - c[3]) * s0[5], 0, c[3], c[4], c[0] + (y - c[3]) * .06, c[1], c[2], .034);
      return mix(mix(ell(x, y, z, 0, c[3], c[4], c[0], c[1], c[2]), box(x + (1.7 - y) * .15, y, z + (1.7 - y) * .12, 0, c[8], c[9], c[5], c[6], c[7], .034), .045), box(x, y, z, 0, 1.63, -.05, .07, .07, .062, .03), .04);
    }
    function win(x, y, z) { var q = 9, i; for (i = 0; i < wins.length; i++) q = min(q, max(wins[i](x, y), .02 - z)); for (i = 0; i < side.length; i++) q = min(q, side[i](z, y)); return q; }
    return { glass: glass,
      helmet: function (X, y, z) { var x = abs(X), s = shell(x, y, z), d = max(s, 1.56 - y); if (s < .03) d = max(d, -max(win(x, y, z), -(s + .024))); return max(g(X, x, y, z, s, d), -.03 - s); },
      visor: function (X, y, z) { var x = abs(X), s = shell(x, y, z); return max(s + deep, win(x, y, z) + .002, -(s + deep + .014)); } };
  }
  // name of the set, then its drawings: helmet, torso, arms, legs. The first match that has the part wins
  var SETS = [
    [/tailwind|vgl_flightsuit/i, "tail"], [/bul-h4|superheavy/i, "bul", "bul", "bul", "bul"], [/novikov|clda_env/i, "novi", "novi", "puff", "puff"], [/siebe/i, "siebe"], [/skullcap/i, "skull"], [/bokto/i, "bokto", "bokto", "bokto", "wrap"], [/pembroke/i, "pemb", "pemb", "puff2", "puff2"], [/zeus.explor|rsi_utility_heavy/i, "zeus", "zeus", "puff2", "puff2"], [/stirling/i, "stirl", "stirl", "puff", "puff"],
    [/adp-mk4|dcp/i, "mk4", "mk4", "mk4", "mk4"], [/orc-mkx/i, "mkx", "mkx", "mkx", "mkx"], [/gcd-army/i, "army", "army", "mkx", "mkx"], [/fbl-8a/i, "fbl", "fbl", "ball", "stripe"], [/field recon/i, "recon", "recon", "plain", "stripe"],
    [/balor|\badp\b/i, "balor", "adp", "adp", "adp"], [/orc-mkv|\bg-2\b/i, "g2", "mkv", "mkx", "full"], [/pab-1|cbh-3/i, "cbh", "pab", "plain", "stripe"], [/te[st]+udo/i, "testudo", "testudo", "scale", "full"], [/citadel|fortifier/i, "fort", "citadel", "cit", "barrel"], [/lynx|oracle/i, "oracle", "lynx", "plain", "plain"], [/inquisitor|morningstar/i, "morn", "inq", "mkx", "scrap"],
    [/\baves\b/i, "aves", "aves", "mkx", "petal"], [/butcher|stitcher/i, "butcher", "stitch", "cloth", "cargo"], [/clash|death.s head/i, "death", "clash", "spike", "cargo"], [/\baril\b/i, "aril", "aril", "block", "angular"], [/strata/i, "strata", "strata", "block", "angular"], [/monde|monolith/i, "monde", "monde", "petal", "petal"], [/geist/i, "geist", "geist", "ball", "smooth"], [/microid/i, "micro", "micro", "cloth", "wrap"],
    [/antium/i, "antium", "antium", "slab", "full"], [/artimex/i, "artimexh", "artimex", "ball", "scrap"], [/palatino/i, "palat", "palat", "slab", "full"], [/morozov/i, "moroz", "moroz", "heavy", "tact"], [/arden/i, "arden", "arden", "plain", "cargo"], [/macflex|horizon|deckcrew/i, "horizon", "macflex", "smart", "tall"], [/\bventure\b/i, "venture", "venture", "smart", "rsi"],
    [/defiance/i, "defi", "defi", "slab", "full"], [/calico/i, "calico", "calico", "ball", "stripe"], [/dustup/i, "dust", "dust", "ball", "stripe"], [/overlord|dust devil/i, "over", "over", "scrap", "scrap"], [/wrecker/i, "wreck", "wreck", "slats", "scrap"], [/piecemeal/i, 0, "piece", "plain", "scrap"], [/carrion/i, "carr", "carr", "spike", "cargo"], [/outback/i, "outb", "outb", "cloth", "wrap"], [/xy.?kara/i, "xyk", "xyk", "wing", "spats"], [/aztalan|ixonia/i, "aztal", "aztal", "plain", "tact"], [/true?def|argus/i, "argus", "truedef", "mkx", "tact"], [/chiron/i, "chiron", "chiron", "ball", "wellies"],
    [/odyssey|rsi_pilot/i, "odys"], [/azrael/i, "azrael"], [/caudillo/i, "caud"], [/vanduul/i, "vand"], [/dark bear/i, "bear"], [/hill horror/i, "horror"], [/neoni/i, "teng"], [/mandible/i, "mandi"], [/\bj-5\b/i, "j5"], [/berserker/i, "bers"], [/badami/i, "bada"], [/interceptor/i, "ace"], [/350r/i, "racing"], [/star kitten/i, "kitten"], [/renegade/i, "reneg"], [/stoneskin/i, "stone"], [/\bvoss\b/i, "voss"], [/sureshot/i, "sure"], [/parasite/i, "paras"], [/voidripper/i, "ripper"], [/inmate/i, "inmate"], [/paladin/i, "paladin"], [/sangar/i, "sangar"], [/manticore/i, "manti"], [/deadhead/i, "dead"], [/kiba/i, "kiba"]];
  ARMS.cit = ARMS.adp; HELM.artimexh = HELM.artimex; delete HELM.hoodart;
  var BULK = { cit: { arms: .01 }, balor: { torso: .004, arms: .01 }, mk4: { torso: .004, arms: .008, legs: .008 } }; // thick plates: grown outwards by this much (m)
  var DRAWN = { helmet: [1, HELM], torso: [2, BODY], arms: [3, ARMS], legs: [4, LEGS] };

  // ---------- the stance. Everything is modelled standing straight, both sides alike; this then moves every point the same way for the
  // cloth and the plates: elbows bent, arms a little out, one foot forward and the toes turned out
  function ramp(v, a, b) { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }
  function pose(X, y, z, part) { // part: "arms" bends all of it, "torso" and "legs" never bend like an arm, else it goes by the place
    var sd = X < 0 ? -1 : 1, x = X * sd, L = sd > 0, w, a, c, q, u;
    function turn(cy, cz, g) { var c = Math.cos(g), q = Math.sin(g), u = y - cy, v = z - cz; y = cy + u * c - v * q; z = cz + u * q + v * c; } // + swings what hangs below backwards
    w = part === "torso" || part === "legs" ? 0 : (part === "arms" ? 1 : ramp(x - .172 - max(0, min(.5, 1.42 - y)) * .1, 0, .014)) * ramp(y, 1.52, 1.44);
    if (w > 0 && y > .7) {
      turn(1.165, -.03, -(L ? .4 : .27) * w * ramp(y, 1.215, 1.115));                                                                      // elbow
      turn(1.445, -.012, (L ? .13 : .05) * w); a = (L ? -.085 : -.1) * w; c = Math.cos(a); q = Math.sin(a); u = x - .185; w = y - 1.445; x = .185 + u * c - w * q; y = 1.445 + u * q + w * c; // shoulder
    } else if (y < .97) {
      w = ramp(y, .97, .8) * ramp(x, 0, .03 + (part === "torso" ? .13 * ramp(y, .9, .75) : part === "xan" && y > .66 ? .12 * ramp(abs(z + .012), .088, .102) : 0)); // cloth hangs across both legs
      a = ramp(y, .55, .45); c = ramp(y, .15, .06);
      var hip = L ? -.13 : .1, kn = L ? .06 : .1, yaw = (L ? .16 : .34) * w, cx = .092 + (.142 - .092) * ramp(y, .93, .1);
      if (c > 0) turn(.095, -.022, -(hip + kn) * c); if (a > 0) turn(.5, .02, kn * a); turn(.93, 0, hip * w);
      var fz = L ? .1 * ramp(y, .93, .1) : -.09 * ramp(y, .93, .1); u = x - cx; q = z - fz; x = cx + u * Math.cos(yaw) + q * Math.sin(yaw) + .035 * w * ramp(y, .93, .1); z = fz - u * Math.sin(yaw) + q * Math.cos(yaw);
    }
    return [x * sd, y, z];
  }
  function posed(m, part) {
    var e = .002, P = m.pos, N = m.nor;
    for (var i = 0; i < P.length; i += 3) { // the direction turns along with the surface: push two points on it, and cross them
      var n = [N[i], N[i + 1], N[i + 2]], k = abs(n[0]) < .6 ? [1, 0, 0] : [0, 1, 0], a = [n[1] * k[2] - n[2] * k[1], n[2] * k[0] - n[0] * k[2], n[0] * k[1] - n[1] * k[0]], l = hyp(a[0], a[1], a[2]) || 1; a = [a[0] / l, a[1] / l, a[2] / l];
      var b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], x = P[i], y = P[i + 1], z = P[i + 2], o = pose(x, y, z, part), A = pose(x + a[0] * e, y + a[1] * e, z + a[2] * e, part), B = pose(x + b[0] * e, y + b[1] * e, z + b[2] * e, part);
      A = [A[0] - o[0], A[1] - o[1], A[2] - o[2]]; B = [B[0] - o[0], B[1] - o[1], B[2] - o[2]]; n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; l = hyp(n[0], n[1], n[2]) || 1;
      P[i] = o[0]; P[i + 1] = o[1]; P[i + 2] = o[2]; N[i] = n[0] / l; N[i + 1] = n[1] / l; N[i + 2] = n[2] / l;
    }
    return m;
  }

  // ---------- helmets built part by part, each with its own outline, after pictures from several sides. Meters, x is never below 0
  function facets(L) { return function (x, y, z) { var d = -9, i, p; for (i = 0; i < L.length; i++) { p = L[i]; d = max(d, x * p[0] + y * p[1] + z * p[2] - p[3]); } return d; }; }
  function wall(x0, z0, x1, z1, tilt) { var a = z0 - z1, b = x1 - x0, l = hyp(a, b), k; a /= l; b /= l; tilt = tilt || 0; k = hyp(1, tilt); return [a / k, tilt / k, b / k, (a * x0 + b * z0 + tilt * 1.7) / k]; } // an upright side through two points seen from above; tilt narrows it downwards when below 0
  function plate(x, y, z, cx, cy, cz, yaw, hx, hy, hz, corner, bevel, lean) { // a slab with cut corners, facing yaw degrees outwards
    var s = Math.sin(yaw * .01745), c = Math.cos(yaw * .01745), v = y - cy, u = (x - cx) * c - (z - cz) * s + v * (lean || 0), w = (x - cx) * s + (z - cz) * c; u = abs(u); v = abs(v);
    return cham(max(u - hx, v - hy, (u + v - hx - hy + corner) * .7071), abs(w) - hz, bevel);
  }
  function P2(t) { return outline(t.split(" ").map(function (v) { return v.split(",").map(function (n) { return n / 100; }); })); }
  function balor() {
    var ring = [wall(0, .134, .046, .134), wall(.046, .134, .1, .096), wall(.1, .096, .114, .044), wall(.114, .044, .114, -.03), wall(.114, -.03, .092, -.1), wall(.092, -.1, .046, -.142), wall(.046, -.142, 0, -.147)], band = facets(ring);
    var jaw = facets([wall(0, .14, .03, .14), wall(.03, .14, .096, .064, -.2), wall(.096, .064, .108, .01, -.26), wall(.108, .01, .108, -.04, -.28), wall(.108, -.04, .08, -.11, -.25), [0, 0, -1, .075]]);
    var face = P2("-3,171.8 8.7,171.8 9.1,169 8.8,166.6 5.6,161.8 4,160.2 -3,160"), low = P2("20,153.4 9.6,153.4 6,155 1.6,159.4 -3.4,159.8 -5,162 -20,162 -20,175 20,175"); // the open face, from the front; what is left of the jaw guard, from the side
    var cheek = P2("3.4,168.6 5.4,168 8.6,164 8.4,162.4 7,162.4 3,165.4"), chin = P2("2,164.2 6.6,161.4 8.4,160.8 12,158.4 12,154.8 8.6,154.8 5.6,156.6 1.4,160.4"), truss = P2("1,170.8 6.4,170.8 3.4,167.6 1.4,169"), strut = trail([[.046, 1.684], [.03, 1.665], [.006, 1.622]]);
    var top = P2("-2,8.6 3.6,9.4 5.2,7.4 6.4,3 6,-4.6 4.6,-6.4 -2,-6.4"), side = P2("6,8.4 6.8,3 6.5,-4.8 12,-4.8 12,8.4"), O = [0, 1.716, -.012], R = [.108, .124, .136];
    var cutP = [[0, .77, .64], [0, 1, .12], [.5, .72, .48], [.62, .78, 0], [.86, .5, .1], [.5, .72, -.48], [0, .8, -.6], [.8, .35, .48], [0, .35, -.94], [.6, .3, -.74]].map(function (n) { var l = hyp(n[0], n[1], n[2]); n = n.map(function (v) { return v / l; }); return n.concat(n[0] * O[0] + n[1] * O[1] + n[2] * O[2] + .95 * hyp(n[0] * R[0], n[1] * R[1], n[2] * R[2])); }), cuts = facets(cutP);
    function dome(x, y, z) { if (y < 1.7) { z -= (1.7 - y) * .22; y = 1.7; } return max(ell(x, y, z, O[0], O[1], O[2], R[0], R[1], R[2]), cuts(x, y, z)); }
    function helmet(X, y, z) {
      var x = abs(X), D = dome(x, y, z), d, b, q, j; if (D > .07 && y > 1.8) return D;
      // the dome: a grey shell with raised plates on top, a slot along the middle, and the back down to the neck
      d = max(D, 1.612 - y, y < 1.72 ? min(z - .012, 1.708 - y) : -9); q = min(top(x, z), side(x, z)); d = min(d, max(cham(D - .0065, q, .003), 1.76 - y)); d = max(d, -max(x - .0075, .0012 - D, z - .092, -.075 - z));
      // the brow band all round, its four front plates, the pads on the corners, and the plates on the side
      b = band(x, y, z); q = abs(y - 1.74); d = min(d, cham(b + .007, q - .026, .005)); d = min(d, cham(b + .013, abs(y - 1.711) - .009, .003)); // the lip under it
      d = min(d, plate(x, y, z, .036, 1.7415, .13, 0, .0215, .0265, .0105, .011, .002, .1), plate(x, y, z, .073, 1.7415, .1135, 35, .034, .0275, .0095, .01, .002), plate(x, y, z, .0765, 1.7415, .1185, 35, .0235, .0215, .012, .009, .0035));
      d = min(d, plate(x, y, z, .1055, 1.738, .07, 75, .021, .024, .008, .008, .003), plate(x, y, z, .111, 1.737, .02, 90, .018, .021, .0065, .007, .003)); d = max(d, -plate(x, y, z, .119, 1.737, .02, 90, .0115, .0145, .006, .004, .002));
      d = min(d, plate(x, y, z, .11, 1.744, -.016, 90, .0135, .016, .0085, .004, .003), plate(x, y, z, .104, 1.738, -.062, 107, .024, .023, .0075, .008, .003), plate(x, y, z, .0445, 1.738, -.139, 155, .034, .023, .0065, .009, .003));
      d = max(d, -ell(x, max(y, 1.7), z - max(1.7 - y, 0) * .22, 0, 1.7, -.014, .095, .118, .122)); // hollow: room for the head and the neck
      // the jaw guard: open in front, with a raised rim, cheek plates, a strut and a grid under the temple
      j = jaw(x, y, z); if (j < .05 && y < 1.74) {
        q = max(face(x, y), -.02 - z); b = max(j, low(z, y), y - 1.73); b = min(b, max(j - .0045, q - .0095, low(z, y), y - 1.715)); b = min(b, max(cham(j - .0045, min(cheek(z, y), chin(z, y)), .003), low(z, y))); b = min(b, cham(j - .0085, strut(z, y) - .0105, .003));
        b = max(b, -max(truss(z, y), -.0055 - j, .0028 - abs((z * .7 + y) % .017 - .0085))); d = min(d, max(b, -(j + .012), -q)); }
      // the chin box
      q = x + (1.57 - y) * .16; b = cham(max(q - .036, abs(y - 1.568) - .031), abs(z - .123 + (1.566 - y) * .12) - .025, .007); b = min(b, plate(x, y, z, 0, 1.566, .1465, 0, .023, .022, .0045, .004, .002, .16)); b = max(b, -max(abs(y - 1.541) - .003, x - .016, .142 - z)); d = min(d, max(b, .012 - (z - .098)));
      d = min(d, plate(x, y, z, .034, 1.677, -.137, 164, .03, .024, .006, .01, .0025), plate(x, y, z, .034, 1.632, -.126, 164, .026, .013, .005, .006, .0025)); // the neck guard
      // the pods over the ears, each with two lamps that look forward
      q = (y - 1.662) * .16; b = cham(max(abs(z + .03 + q) - .024, abs(y - 1.662) - .042, (abs(z + .03 + q) + abs(y - 1.662) - .053) * .7071), abs(x - .107) - .0145, .006); b = max(b, -max(abs(abs(y - 1.662) - .021) - .0125, abs(x - .109) - .0065, -.0105 - z - q)); b = min(b, max(abs(abs(y - 1.662) - .021) - .009, abs(x - .109) - .004, abs(z + .013 + q) - .0045));
      d = min(d, b, plate(x, y, z, .122, 1.678, -.038, 90, .011, .005, .003, .001, .0015), plate(x, y, z, .122, 1.65, -.034, 90, .011, .005, .003, .001, .0015)); d = min(d, limb(x, y, z, [.1, 1.665, -.03], [.094, 1.7, -.02], .012, .014));
      return d;
    }
    function visor(X, y, z) { var x = abs(X), j = hyp(x, z - .03 + (1.7 - y) * .1) - .1; return max(j, -(j + .008), face(x, y) - .012, min(face(x, y) + .001, jaw(x, y, z) + .002), .01 - z); }
    return { helmet: helmet, visor: visor, glass: "clear", h: .003 };
  }
  // ---------- armor built from solid plates with flat faces, at their real size and thickness, after pictures from several sides
  // gem: a solid between flat faces, "yaw pitch x y z" each: the way the face looks (0 = front, 90 = outwards, 180 = back; pitch up) and a point on it, in cm
  function gem(t) { return facets(t.split("|").map(function (v) { var n = v.trim().split(/\s+/).map(Number), a = n[0] * .01745, b = n[1] * .01745, X = Math.sin(a) * Math.cos(b), Y = Math.sin(b), Z = Math.cos(a) * Math.cos(b); return [X, Y, Z, (X * n[2] + Y * n[3] + Z * n[4]) / 100]; })); }
  // slab: a plate with cut corners, "x y z yaw pitch roll halfwidth halfheight halfthickness corner", in cm
  function slab(t) {
    var n = t.trim().split(/\s+/).map(Number), c = n.map(function (v) { return v / 100; }), a = n[3] * .01745, b = n[4] * .01745, r = n[5] * .01745, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cr = Math.cos(r), sr = Math.sin(r), k = c[9] || .004;
    return function (x, y, z) { x -= c[0]; y -= c[1]; z -= c[2]; var u = x * ca - z * sa, q = x * sa + z * ca, w = q * cb + y * sb, v = y * cb - q * sb, e = abs(u * cr + v * sr), f = abs(v * cr - u * sr); return cham(max(e - c[6], f - c[7], (e + f - c[6] - c[7] + k) * .7071), abs(w) - c[8], .003); };
  }
  function slabs(t) { var L = t.split("|").map(slab); return function (x, y, z, d) { for (var i = 0; i < L.length; i++) d = min(d, L[i](x, y, z)); return d; }; }
  function score(d, s, m, w) { return max(d, -max(abs(m) - (w || .0014), -.0035 - s)); }  // a narrow groove along m = 0 in the surface s
  function along(part) { var A = AXIS[part]; return function (y) { var a = A[0], b = A[1], i; if (y < b[0]) { a = b; b = A[2]; } i = (y - a[0]) / (b[0] - a[0]); i = i < 0 ? 0 : i > 1 ? 1 : i; return [a[1] + (b[1] - a[1]) * i, a[2] + (b[2] - a[2]) * i]; }; }
  function adpTorso() {
    var soft = drawing("U 13 103 126 3.4 0|F 25 -5,125.5 10.5,125.5 11.5,114.2 -5,114.2|F 27 -5,113.2 11.5,113.2 12.5,103.4 -5,103.4|PF 30 1.3 -5,119 11,119|PF 32 1.3 -5,108.6 12,108.6|QF 34 5 119 1.5 1.5|QF 36 5 108.6 1.5 1.5|LF -5,122.4 11,122.4|LF -5,105.4 12,105.4|B 22 -5,136 12,136 13,103 -5,103|LB -5,125 13,125|LB -5,114 13,114|R 20 99.4 103.6|", "torso");
    var chest = gem("0 13 0 138 20.4|0 -13 0 135 20.6|40 9 8 138 20|40 -13 8 134 20|76 4 18.6 138 8|76 -14 18.6 133 8|0 58 0 149 12|45 48 13 149.4 9|180 0 0 0 1"), front = P2("-5,147.6 5.6,147.6 7.4,150.6 13.6,149.6 17.4,144 19,137 18.4,130 16,124 12.4,117.2 8.6,116.8 6.6,121.6 4,126.4 -5,126.4");
    var trim = drawing("DF 5 12.6 144 1.9|LF 6.4,151 7.6,144.6 4.6,142 -5,142|LF 4.6,142 4.4,130|LF 7.6,144.6 8.4,131.4|LF 4.4,130.6 20,130.6|F 6 9.2,129.8 17.6,129.8 15.6,125.2 7.6,125.2|F 6 7.4,124.4 15.2,124.4 12.4,118.2 9,118|QF 10 8.4 127.5 1.3 1|QF 10 8 121.4 1.3 1|QF 5 0 139.4 2.6 .8|F 5 -3,137.6 3.4,137.6 3.4,131.6 -3,131.6|QF 9 0 128 3.8 1.5|QF 5 11 149 2.2 1|", "torso"), tri = P2("10.4,140 14.2,137.4 13.8,133.4 9.4,134.2"), eye = trail([[.112, 1.43], [.14, 1.45]]);
    var yoke = gem("0 57 14 154.4 0|60 50 18 152.6 0|90 8 21.4 150 0|-90 20 9.4 156 0|0 8 14 149 10.6|45 0 19 150 8.6|0 -88 14 146 0|90 -50 20.6 147.4 0|180 6 14 150 -16.6|180 50 14 157.2 -11.6|135 10 19.6 150 -13.6"), lamp = slab("17.4 153.8 -16.4 160 18 0 1.7 2.2 .5 .6");
    var strap = slabs("20.4 145.4 8.6 58 26 0 2.7 3 1 .8|22 146.4 3.4 80 34 0 2.6 3 1 .8|22.4 146.8 -2.6 94 36 0 2.7 3 1 .8|21.6 146.2 -8.6 112 32 0 2.8 3 1 .8"), back = gem("180 6 0 146 -18.6|150 6 10 146 -17.2|110 4 16.4 146 -10|180 48 0 156 -13|180 -38 0 134.6 -16.6|0 0 0 0 -4|0 -80 0 132 0");
    var ribs = slabs("19 134.6 3 84 -4 -14 2.6 2.7 1.4 .7|18.6 128.4 1.6 86 -8 -14 2.6 2.7 1.4 .7|17.2 121.6 -.6 88 -14 -30 3 2.6 1.1 .7"), belt = slabs("12 102.6 12.6 34 0 0 3.6 3.2 1.4 .7|17.2 102.6 5.4 72 0 0 3.4 3.2 1.5 .7|17.6 102.6 -3.6 102 0 0 3.4 3.2 1.4 .7|5.4 102.4 15.8 8 0 0 1.5 2.4 .6 .4"), chin = slabs("0 150.4 10.6 0 34 0 2.6 1.5 1.3 .6|5.6 150.6 9.4 26 40 0 2.4 1.1 1 .5");
    return function (X, y, z) {
      var x = abs(X), s = trunk(x, y, z), d, c, q, f; if (s < -.03) return -.012 - s; if (s > .16) return s - .1;
      d = soft(X, x, y, z, s, 9); q = y - 1.3; d = min(d, max(s - .009, range(y, 1.2, 1.46)));
      c = chest(x, y, z); if (c < .05) { f = front(x, y); c = cham(c, f, .008); q = min(trim(X, x, y, z, c, 9), c); q = max(q, -max(tri(x, y), -.007 - c, .02 - z)); q = max(q, -max(eye(x, y) - .0022, -c - .003)); d = min(d, q); } else d = min(d, c);
      q = yoke(x, y, z); if (q < .03) { f = q; q = score(q, f, z - .032); q = score(q, f, z + .066); q = score(q, f, x - .128 + z * .1, .0012); q = max(q, -max(abs(abs(z + .02) - .011) - .002, abs(x - .165) - .012, -.003 - f)); } d = min(d, q, lamp(x, y, z)); d = strap(x, y, z, d);
      q = back(x, y, z); if (q < .03) { f = q; q = score(q, f, y - 1.46); q = score(q, f, x - .075); } d = min(d, q);
      if (y < 1.4) { d = ribs(x, y, z, d); if (y < 1.1) d = belt(x, y, z, d); }
      if (y > 1.42) { f = hyp(x / 1.08, z + .022); d = min(d, cham(abs(f - .101 + (y - 1.5) * .12) - .0075, max(1.45 - y, y - 1.556 + z * .3), .004), cham(abs(f - .113 + (y - 1.5) * .2) - .008, max(1.45 - y, y - 1.534 + z * .28), .004)); d = chin(x, y, z, d); }
      return max(d, -.012 - s);
    };
  }
  function adpArms() {
    var ax = along("arms"), soft = drawing("U 9 112 134 2.6 0|R 6 95 113|R 13 118.6 121|R 11 91.6 96.6|LS -9,95.2 9,95.2|", "arms");
    var up = gem("90 6 10.4 139 0|90 46 8.8 146 0|90 78 3 149.4 0|0 4 0 139 7.7|45 5 8.4 139 5.8|180 4 0 139 -9.2|135 5 8.4 139 -7|90 -84 9 131.6 0|-90 0 -.6 0 0|40 45 6 146 5.4|140 45 6 146 -6.6"), lo = gem("90 -4 9.8 127 0|90 60 8.8 130.4 0|0 0 0 127 7|45 0 8 127 5.2|180 0 0 127 -8.4|135 0 8 127 -6.4|90 -72 8.6 122.6 0|-90 0 .4 0 0");
    var fore = gem("90 -5 8.7 106 0|90 48 7.6 113.4 0|0 -5 0 106 6.7|45 -5 7 106 4.8|180 -5 0 106 -8|135 -5 7 106 -6|90 -62 6.8 96.6 0|-90 0 .2 0 0"), top = gem("90 -5 9.5 106 0|90 40 8.6 111.6 0|0 0 0 0 3.4|180 0 0 0 -4.6|90 -40 8.6 99.6 0|-90 0 5 0 0"), trim = drawing("PS 5 .5 -8,134 7,134|QS 5 -.8 141 4.6 3.6|LS -4.4,143.4 2.6,143.4|QS 5 -4 126.6 1.6 1.8|QS 5 1.6 126.6 2.6 1.8|", "arms"), hand = slabs("31.8 87.6 5.4 90 0 0 3 2.7 .55 .8|31.5 83.4 5.4 90 -8 0 3 .9 .5 .4");
    return function (X, y, z) {
      var x = abs(X), s = arm(x, y, z), a = ax(y), px = x - a[0], pz = z - a[1], d, q, p, f; if (s < -.03) return -.012 - s; if (s > .14) return s - .09;
      d = soft(X, x, y, z, s, 9); d = min(d, max(s - .0025, y - .93));
      if (y > 1.2) { p = min(up(px, y, pz), lo(px, y, pz)); if (p < .03) p = min(p, trim(X, x, y, z, p, 9)); d = min(d, p); }
      else if (y > .9) { p = fore(px, y, pz); f = p; if (p < .03) { p = score(p, f, y - 1.0); p = score(p, f, pz - .045); p = min(p, max(abs(y - 1.1 + pz * .3) - .0045, p - .0045)); q = top(px, y, pz); f = q; q = score(q, f, y - 1.075); q = score(q, f, pz + .012, .0012); p = min(p, q); } d = min(d, p); }
      if (y < .92) d = hand(x, y, z, d);
      return max(d, -.012 - s);
    };
  }
  function adpLegs() {
    var ax = along("legs"), soft = drawing("R 9 11 26|R 6 12 88|U 9 50 62 2.2 0|R 10 47.6 50.4|R 13 61 64|U 8 14 24 2.2 0|PF 9 1.6 -7,86 7,86|", "legs");
    var thigh = gem("0 -7 0 78 12.2|38 -8 7.4 78 9.6|-40 -9 -4.6 78 9.4|-78 -10 -7.4 78 4|80 -8 11 78 3|180 0 0 0 -1|0 72 0 89 11|80 66 10 91 0|0 -62 0 63.4 11|50 -50 7 66 6|-50 -50 -5 67 7"), side = gem("90 -7 12.2 74 0|90 60 11.8 85 0|90 -56 10.6 62.6 0|0 0 0 0 3.6|180 0 0 0 -6.6|45 0 11 0 2.6|135 0 11 0 -5.4|-90 0 7 0 0"), hams = gem("180 -7 0 74 -10|138 -7 6.6 74 -8|222 -9 -3.6 74 -9|180 60 0 83 -9.6|180 -60 0 66 -9.6|0 0 0 0 -5");
    var knee = gem("0 0 0 56 8.8|45 0 6 56 6.6|-45 0 -5 56 7|90 0 7.2 56 0|-90 0 -6.8 56 0|0 66 0 61 7.8|0 -66 0 51.4 7.8|180 0 0 0 1.6"), shin = gem("0 -7 0 42 8|42 -7 5.4 42 6.6|-42 -7 -4.8 42 6.6|90 -7 8 42 0|-90 -4 -6.6 42 0|0 58 0 47.4 7|90 50 7.2 47.4 0|0 -80 0 35.4 0|180 0 0 0 2.6"), low = gem("0 -4 0 28 5.8|40 -4 4 28 4.6|-40 -4 -3.6 28 4.6|90 -4 6.4 28 0|-90 0 -5.4 28 0|0 80 0 35 0|0 -84 0 17.4 0|180 0 0 0 1"), calf = gem("180 -4 0 36 -11|138 -4 5.4 36 -9.4|222 -4 -4.6 36 -9.4|100 -4 7.8 36 -3|-100 0 -6.4 36 -3|180 55 0 45.4 -9.8|180 -62 0 24.4 -9|0 0 0 0 -3.4"), out = gem("90 -4 9 38 0|90 55 8.2 47 0|90 -60 7.4 20 0|0 0 0 0 2.6|180 0 0 0 -5.4|-90 0 4 0 0");
    var trim = drawing("LF 2.4,92 2.4,62|LF 7,92 6.4,62|DF 5 5 71 1.4|QF 4 4.4 82 .7 3|QF 4 0 56 3.6 2.6|LF -8,39.6 8,39.6|QF 5 0 43 2.4 1.8|LF -7,26 7,26|", "legs");
    return function (X, y, z) {
      var x = abs(X), s = leg(x, y, z), a = ax(y), px = x - a[0], pz = z - a[1], d, q, p, f; if (s < -.03) return -.012 - s; if (s > .12) return s - .07;
      d = soft(X, x, y, z, s, 9);
      if (y > .5) { p = min(thigh(px, y, pz), knee(px, y, pz)); if (p < .03) p = min(p, trim(X, x, y, z, p, 9)); q = side(px, y, pz); f = q; q = score(q, f, y - .74); p = min(p, q); q = hams(px, y, pz); f = q; q = score(q, f, y - .745); p = min(p, q); p = max(p, .006 - x); d = min(d, p); }
      if (y < .54) { p = min(shin(px, y, pz), low(px, y, pz)); if (p < .03) p = min(p, trim(X, x, y, z, p, 9)); q = calf(px, y, pz); f = q; q = score(q, f, y - .35); p = min(p, q); q = out(px, y, pz); f = q; q = score(q, f, y - .335); d = min(d, p, q); }
      if (y < .2) { d = min(d, boot(x, y, z, s, .011)); f = boot(x, y, z, s, .0175); q = max(f, .012 - y, y - .115, .035 - z); q = score(q, f, z - .068, .0022); q = score(q, f, z - .1, .0022); q = min(q, cham(f, max(z + .035, y - .1, .006 - y), .004), max(f - .001, range(y, .002, .022))); d = min(d, q); }
      return max(d, -.012 - s, -y);
    };
  }
  function mk4() {
    var O = [0, 1.716, -.014], cut = gem("0 70 0 184 0|0 38 0 181.6 8|60 44 7.4 181 2|90 40 8.8 180.6 -2|90 6 11.2 174 -2|180 44 0 181 -9|180 6 0 173 -15.4|130 34 7 180 -9|135 2 8.4 172 -10.6|180 -30 0 163 -13|90 -12 10.6 164 -4"), brow = gem("0 42 0 180 14.4|0 -14 0 175 16.2|42 36 6.6 180 12.4|42 -12 7.6 175 13.2|78 24 11.6 178 5|78 -8 12.1 174.6 5|0 -84 0 172.8 0|0 66 0 184.4 5|180 40 0 184.4 3.4|110 34 10 181 3"), edge = P2("3.4,172 20,172 20,190 3.4,190 .6,183.4 .8,177.4");
    var open = P2("-3,174.6 9,174.6 9.2,166 6.6,161 -3,160.4"), jaw = facets([wall(0, .138, .034, .136), wall(.034, .136, .094, .07, -.16), wall(.094, .07, .108, .01, -.2), wall(.108, .01, .106, -.05, -.22), wall(.106, -.05, .07, -.12, -.2), [0, 0, -1, .1]]), guard = P2("-8,166.4 -1.6,165.2 4.6,162.8 9.6,161.4 15,161 15,155.6 9.4,155.4 2.6,157.2 -4.8,160 -9.6,162.6"), rail = P2("-3,163.8 5,161.2 9.4,160 9.4,158.4 4.4,159.2 -4,162"), chin = gem("0 14 0 160 14.8|0 -12 0 157 15.2|42 4 3 158 14.4|82 -14 5 158 11|0 70 0 161 13|0 -76 0 155.2 13|180 0 0 0 9.4");
    var plates = slabs("11.5 169.4 -4.6 93 2 -6 5.6 3.9 1 1.5|10.6 169.6 -10.8 116 2 0 2.8 4.8 1.1 1|11.5 166.6 3 80 0 -4 3.3 2.7 1.3 .7|11.2 163.6 -5 96 -14 -10 4.4 2 .9 1|10.9 176.8 -.6 86 12 8 3.4 3 .9 1|10.4 176.6 -8.4 108 14 4 3.8 2.6 .8 1|5 166.4 -14.2 160 -4 0 3.4 4.4 .9 1.2|3.9 175 -15.2 164 14 0 3 3 .7 1"), hole = slab("12.4 169.6 -4.4 93 2 -6 2.2 2 .7 .5"), knob = slab("11.8 177 .6 86 12 0 1 1 .5 .5"), clip = slab("12.5 166.6 3 80 0 -4 2.3 1.6 .5 .4");
    function helmet(X, y, z) {
      var x = abs(X), D = max(ell(x, max(y, 1.7), z, O[0], O[1], O[2], .116, .13, .147), cut(x, y, z)), d, q, b, f, j; if (D > .08 && y > 1.8) return D;
      d = max(D, 1.606 - y); f = d; d = min(d, max(D - .006, min(abs(x - .034) - .0125, abs(x - .078) - .01), 1.77 - y, z - .06)); d = score(d, f, x, .0016); // the shell, with raised ribs over the top
      d = max(d, -max(open(x, y), .012 - z)); d = plates(x, y, z, d); d = max(d, -hole(x, y, z)); d = min(d, knob(x, y, z), clip(x, y, z));
      b = brow(x, y, z); if (b < .04) { f = b; b = max(b, edge(z, y)); b = max(b, -max(ell(x, y, z, O[0], O[1], O[2], .114, .128, .145) - .001, y - 1.9)); // the raised visor over the forehead
        q = max(f - .0042, abs(x) - .0175 + (y - 1.78) * .06, edge(z, y), 1.73 - y); q = max(q, -max(abs(x - .0085) - .0012, -f)); q = min(q, max(f - .0065, .09 - z, x - .0022, abs((y - 1.752) - .024 * Math.round((y - 1.752) / .024)) - .006, range(y, 1.742, 1.812))); b = min(b, q);
        b = max(b, -max(abs(x - .078) - .015, abs(y - 1.742) - .0035, -.003 - f), -max(abs(x - .044 - (y - 1.75) * .5) - .003, abs(y - 1.75) - .011, -.003 - f)); d = min(d, b); }
      j = jaw(x, y, z); if (j < .05 && y < 1.7) { q = cham(j, guard(z, y), .004); q = min(q, cham(j - .0055, rail(z, y), .003)); q = score(q, j, (z * .5 + y - 1.606) , .0012); d = min(d, q); }
      q = chin(x, y, z); if (q < .03) { f = q; q = max(q, -max(x - .015, abs(y - 1.584) - .02, -.005 - f)); q = min(q, max(f + .001, x - .013, abs((y / .0068) % 1 - .5) * .0068 - .0019, abs(y - 1.584) - .018)); q = min(q, max(f - .003, hyp(x - .036, y - 1.59) - .0065)); d = min(d, q); }
      q = max(1.69 - y, 0); return max(d, -(ell(x, max(y, 1.69), z - q * .1, 0, 1.69, -.012, .094, .12, .126) + q * .3));
    }
    function visor(X, y, z) { var x = abs(X), j = hyp(x, z - .03 + (1.7 - y) * .06) - .104; return max(j, -(j + .008), open(x, y) - .006, .03 - z); }
    return { helmet: helmet, visor: visor, glass: "clear", h: .003 };
  }
  var BUILT = { balor: balor, mk4: mk4 }, SOLID = { torso: { adp: adpTorso }, arms: { adp: adpArms }, legs: { adp: adpLegs } };
  // ---------- the meshes: [formula, low corner, high corner, cell size]
  var BOX = { helmet: [helmet, [-.2, 1.49, -.2], [.2, 1.94, .21], .0045], visor: [visor, [-.15, 1.56, -.03], [.15, 1.87, .21], .0045], torso: [torso, [-.27, .38, -.27], [.27, 1.62, .24], .0062], arms: [arms, [-.4, .72, -.15], [.4, 1.6, .16], .006], legs: [legs, [-.25, -.02, -.16], [.25, .98, .21], .006], pack: [pack, [-.24, -.33, -.19], [.24, .3, .11], .006], body: [body, [-.36, -.01, -.215], [.36, 1.83, .22], .005] };
  function find(part, text) { var L = LOOK[part === "visor" ? "helmet" : part]; for (var i = 0; i < L.length; i++) if (L[i][0].test(text || "?")) return i; return L.length - 1; }
  function setOf(part, text) { part = DRAWN[part === "visor" ? "helmet" : part]; for (var i = 0; part && i < SETS.length; i++) if (SETS[i][0].test(text || "?")) return SETS[i][part[0]] || ""; return ""; } // "" = no drawing: a general shape
  return {
    pose: pose,
    key: function (part, text, under) { return part + ":" + (setOf(part, text) || find(part, text)) + (under ? ":" + under : ""); },
    glass: function (key) { var h = HELM[key.split(":")[1]]; if (BUILT[key.split(":")[1]]) return BUILT[key.split(":")[1]]().glass; if (h) return helmetOf(h).glass; return LOOK.helmet[+key.split(":")[1]][1].type === "dome" || LOOK.helmet[+key.split(":")[1]][1].tail ? "clear" : "dark"; },
    whole: function (text) { return /_suit|exploration suit|hazard suit/i.test(text || "") && !/undersuit|flightsuit/i.test(text || ""); }, // one piece for the whole body
    make: function (key) {
      var a = key.split(":"), b = BOX[a[0]], w = DRAWN[a[0] === "visor" ? "helmet" : a[0]], t = w && w[1][a[1]], low = b[1]; // a drawn set
      if (t) {
        if (w[1] === HELM && BUILT[a[1]]) { var made = BUILT[a[1]](); return net(made[a[0]], [-.17, 1.5, -.18], [.17, 1.87, .18], made.h); }
        if (w[1] === HELM) return net(helmetOf(t)[a[0]], a[0] === "visor" ? [-.17, 1.56, -.09] : [-.23, 1.49, -.21], a[0] === "visor" ? [.17, 1.88, .21] : [.23, 1.96, .21], .0037);
        if ((SOLID[a[0]] || {})[a[1]]) { var B3 = { torso: [[-.27, .96, -.24], [.27, 1.62, .25]], arms: [[-.43, .72, -.17], [.43, 1.55, .17]], legs: [[-.27, -.01, -.18], [.27, .96, .22]] }[a[0]]; return posed(net(SOLID[a[0]][a[1]](), B3[0], B3[1], .0044), a[0]); }
        if (a[0] === "torso") low = [-.28, /\|\s*k[fbs] /i.test(t) ? .44 : / 82 149 /.test(t) ? .8 : .88, -.27]; else if (a[0] === "arms") low = [-.41, .72, -.17];
        var plate = drawn(a[0], t), more = (BULK[a[1]] || {})[a[0]] || 0, hand = a[0] === "arms"; // the gloves stay as they are
        return posed(net(more ? function (x, y, z) { return plate(x, y, z) - more * (hand ? ramp(y, .9, 1) : 1); } : plate, low, a[0] === "arms" ? [.41, 1.66, .17] : a[0] === "torso" ? [.28, 1.62, .25] : b[2], low[1] < .5 ? .0058 : .0049), a[0]); // a long coat gets bigger cells
      }
      var p = LOOK[a[0] === "visor" ? "helmet" : a[0]][+a[1]][1], lo = b[1]; if (a[0] === "torso" && !p.cape) lo = [lo[0], p.skirt ? .68 : .88, lo[2]]; var m = net(b[0](p, a[2] || ""), lo, b[2], b[3]); return /body|torso|arms|legs/.test(a[0]) ? posed(m, p.xan ? "xan" : a[0]) : m; }
  };
};
