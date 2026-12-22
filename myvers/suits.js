/* The armor for the on-foot hologram: every set gets the weight, plates and helmet type it has in the game.
   Made from our own formulas (holo.js hands over its tools), after how the armor looks in pictures; no game models.
     var A = MVSuits(tools);  A.key("helmet", "cds_legacy_armor_heavy_helmet_01|Balor HCH Helmet") -> "helmet:3"   A.make("helmet:3") -> mesh */
window.MVSuits = function (T) {
  "use strict";
  var ell = T.ell, limb = T.limb, box = T.box, mix = T.mix, groove = T.groove, range = T.range, net = T.net, trunk = T.trunk, arm = T.arm, leg = T.leg, abs = Math.abs, max = Math.max, min = Math.min;
  function cham(a, b, c) { return max(a, b, (a + b + c) * .7071); }                 // cut one shape by another, with a slanted edge
  function cut(d, e, no) { return no > 0 ? d : d + .0065 * max(0, 1 - e / .0085); }                       // a V-shaped seam: e = distance to its line, not where no > 0
  function disc(x, y, z, cy, cz, r, out) { return cham(Math.hypot(y - cy, z - cz) - r, max(x - out, .085 - x), .006); } // a round cap on the side of a helmet

  // ---------- which look belongs to which set. The first match wins; the text is "class name|shop name"
  var LOOK = {
    helmet: [
      [/novikov|pembroke|stirling|zeus.explor|clda_env|utility_heavy_helmet.*(?!corbel|palatino)hazard/i, { type: "dome", big: 1 }],
      [/odyssey|caudillo/i, { type: "dome", face: 1, ear: .8 }], [/venture|rsi_explorer/i, { type: "dome", band: 1 }], [/horizon|deckcrew/i, { type: "dome", bars: 1, lamp: 1 }], [/chiron|outback/i, { type: "dome", ear: 1.5, low: 1 }], [/strata|racing|calva|giocoso|neutrino|350r/i, { type: "visor", tall: 1, brow: .6 }],
      [/corbel/i, { type: "box", tall: 1, ear: 1.4 }], [/palatino/i, { type: "box" }], [/geist/i, { type: "box", slab: 1 }], [/wrecker/i, { type: "box", rough: 1 }],
      [/argus|truedef/i, { type: "goggles" }], [/butcher/i, { type: "mask", horns: 1, snout: 1 }], [/manticore/i, { type: "filter", horns: .6 }], [/deadhead/i, { type: "mask", mohawk: 1, ear: 1.3 }], [/death.s head|skullcap/i, { type: "mask", spikes: 1 }], [/carrion/i, { type: "mask", crest: 1, brow: .5 }], [/bokto/i, { type: "visor", tall: 1, tusks: 1, round: 1 }],
      [/paladin/i, { type: "slit", beak: 1 }], [/overlord|dust devil/i, { type: "slit", rough: 1 }], [/vanduul|berserker/i, { type: "slit", horns: .5 }],
      [/fortifier|citadel/i, { type: "filter", ear: 1.6, can: 1 }], [/oracle|lynx/i, { type: "filter", brow: .5 }], [/artimex/i, { type: "filter", hood: 1 }], [/microid/i, { type: "filter", hood: 1, soft: 1 }], [/antium/i, { type: "filter", round: 1, tall: 1 }], [/sangar|plague|viral/i, { type: "filter", can: 1 }], [/tailwind|xanthule|flight helmet|flightsuit/i, { type: "filter", round: 1, ear: 1 }],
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
    body: [[/flight|pilot|racing/i, { flight: 1 }], [/./, {}]]
  };

  // ---------- helmets
  function shell(p, x, y, z) {
    if (p.type === "box") return box(x, y, z - (y - 1.7) * .12, 0, 1.705, -.002, .104 + (y - 1.7) * .08, p.tall ? .148 : .134, .122, .036);
    if (p.type === "dome") return p.big ? ell(x, y, z, 0, 1.7, .002, .143, .16, .155) : ell(x, y, z, 0, 1.7, .006, .123, .152, .146);
    var k = p.round ? 1.05 : p.type === "mask" || p.type === "slit" ? .95 : 1;
    var d = mix(ell(x, y, z, 0, 1.714, -.014, .117 * k, .124 * k, .138 * k), box(x + (1.7 - y) * .2, y, z + (1.7 - y) * .15, 0, 1.635, .035, p.type === "mask" ? .068 : .08, .062, .088, .03), .045);
    return max(mix(d, box(x, y, z, 0, 1.63, -.06, .07, .07, .06, .03), .04), x - .11 * k, z + x * .55 - .148 * k);
  }
  function hole(p, x, y, z) { // where you look out
    if (p.type === "box") return p.slab ? max(range(y, 1.68, 1.8), .03 - z, x - .09) : max(range(y, 1.6 + x * .25, 1.8), .06 - z, x - .074);
    if (p.type === "mask") return max(range(y, 1.683 + x * .22, 1.708 + x * .38), .016 - x, x - .073, .04 - z);
    if (p.type === "slit") return max(range(y, 1.7 + x * .12, 1.717 + x * .16), x - .1, .03 - z);
    if (p.type === "filter") return p.tall ? max(range(y, 1.69 - x * .1, 1.83), .03 - z, x - .112) : max(range(y, 1.684 - x * .08, 1.748 - x * .1), .035 - z, x - .104);
    return p.tall ? max(range(y, 1.615 + x * .25, 1.782 - x * .2), .035 - z, x - .1) : max(range(y, 1.65 - x * .1, 1.752 - x * .22), .035 - z, x - .112);
  }
  function domeFrame(p, x, y, z) { // the solid part round a glass dome: back, chin and what crosses the top
    if (p.face) { var o = max((Math.hypot(x / .1, (y - 1.708) / .088) - 1) * .085, .012 - z + (y - 1.7) * .12); return max(shell(p, x, y, z) - .006, -o, 1.548 - y); } // one big window
    var s = shell(p, x, y, z), f = min(z + .012 + (y - 1.7) * (p.low ? .5 : .22), y - (p.low ? 1.6 : 1.612) + (z > .05 ? 0 : -.02));
    if (p.band) f = min(f, max(abs(x) - .02, 1.76 - y), max(abs(x - .098) - .016, .06 - z)); if (p.bars) f = min(f, max(abs(x - .088) - .008, -z)); if (p.big) f = min(f, 1.79 - y);
    return max(s - .008, f, 1.545 - y);
  }
  function helmet(p) {
    return function (x, y, z) {
      x = abs(x); var d, s = shell(p, x, y, z);
      if (p.type === "dome") { d = max(domeFrame(p, x, y, z), -(s + .02)); d = min(d, Math.hypot(Math.hypot(x, z) - (p.big ? .125 : .1), y - 1.556) - (p.big ? .03 : .02)); if (p.lamp) d = min(d, limb(x, y, z, [.112, 1.79, -.01], [.118, 1.79, .045], .018, .015)); }
      else if (p.type === "goggles") { d = max(s, 1.565 - y, -max(y - 1.722, 1.6 - y, .03 - z, x - .075)); d = mix(d, box(x, y, z, 0, 1.735, .118, .088, .016, .026, .01), .012); d = min(d, limb(x, y, z, [.028, 1.705, .11], [.028, 1.703, .162], .02, .023), limb(x, y, z, [.075, 1.71, .085], [.086, 1.708, .134], .018, .021)); }
      else { d = max(s, 1.565 - y); d = max(d, -max(hole(p, x, y, z), -(d + .02))); }
      if (p.type === "box" && !p.slab) d = groove(d, range(y, 1.585, 1.592), .008);
      if (p.type === "mask" || p.type === "slit") { d = groove(d, max(x - .004, 1.72 - y), .008); d = groove(d, max(abs(x - .034 - (1.68 - y) * .3) - .004, y - 1.665, .02 - z), .008); d = mix(d, box(x, y, z, .078, 1.64, .06, .016, .036, .036, .01), .012); }
      if (p.type === "visor" || p.type === "filter") { d = groove(d, max(range(x, .03, .034), 1.765 - y), .008); d = cut(d, abs(z + .045 + (y - 1.7) * .25), 1.6 - y); d = cut(d, abs(y - 1.632 - x * .12), .02 - z); }
      if (p.type === "visor") d = mix(d, box(x, y, z - (1.62 - y) * .3, 0, 1.604, .116, .034, .016, .018, .008), .01);
      if (p.face) { d = cut(d, abs((Math.hypot(x / .1, (y - 1.708) / .088) - 1.16) * .085), -.03 - z); d = cut(d, abs(z + .05), 1.6 - y); d = min(d, box(x, y, z, .1, 1.625, .035, .012, .014, .03, .005)); }
      if (p.type === "filter") { d = mix(d, limb(x, y, z, [0, 1.64, .1], [0, 1.622, .146], .046, .034), .02); d = min(d, limb(x, y, z, [.05, 1.622, .118], [.078, 1.606, .142], .021, .025)); if (!p.soft) d = min(d, limb(x, y, z, [.07, 1.61, .11], [.125, 1.585, .01], .013, .013)); if (p.can) d = min(d, limb(x, y, z, [0, 1.602, .16], [.052, 1.602, .152], .026, .026)); d = cut(d, abs(z - .14)); }
      if (p.brow) d = mix(d, box(x, y, z - (y - 1.77) * .3, 0, 1.775, .094, .088, .02 * p.brow + .006, .026, .012), .014);
      if (p.ear) { d = min(d, disc(x, y, z, 1.69, -.02, .026 * p.ear + .012, .117 + .009 * p.ear)); d = cut(d, abs(Math.hypot(y - 1.69, z + .02) - .019 * p.ear - .006), .1 - x); }
      if (p.beak) { d = mix(d, limb(x, y, z, [0, 1.745, .125], [0, 1.6, .152], .012, .02), .03); d = cut(d, abs(y - 1.8 + z * .2)); }
      if (p.snout) { d = mix(d, box(x + (1.63 - y) * .3, y, z + (y - 1.63) * .3, 0, 1.628, .118, .04, .034, .018 + .024 * p.snout, .012), .015); d = cut(d, abs(abs(y - 1.628) - .011), .1 - z); }
      if (p.horns) d = min(d, limb(x, y, z, [.085, 1.79, 0], [.085 + .075 * p.horns, 1.84, .01], .024, .019), limb(x, y, z, [.085 + .075 * p.horns, 1.84, .01], [.085 + .06 * p.horns, 1.84 + .085 * p.horns, .04], .019, .004));
      if (p.tusks) d = min(d, limb(x, y, z, [.092, 1.69, .1], [.09, 1.6, .148], .015, .014), limb(x, y, z, [.09, 1.6, .148], [.07, 1.55, .175], .014, .004), limb(x, y, z, [.09, 1.79, .02], [.13, 1.86, .04], .014, .004));
      if (p.mohawk) d = min(d, max(box(x, y, z, 0, 1.845, -.03, .009, .075, .115, .006), Math.hypot(y - 1.7, z + .02) - .212));
      if (p.crest) [0, .045, .09].forEach(function (a) { d = min(d, limb(x, y, z, [a * .7, 1.82, 0], [a * 1.5, 1.915 - a * .4, -.015], .006, .004)); }), d = min(d, max(abs(Math.hypot(x, y - 1.76) - .125) - .004, abs(z + .012) - .005, 1.83 - y));
      if (p.spikes) [[.05, 1.82, .05], [.09, 1.775, .02], [.03, 1.835, -.03]].forEach(function (a) { d = min(d, limb(x, y, z, a, [a[0] * 1.35, a[1] + .045 * p.spikes, a[2] * 1.3], .012, .002)); });
      if (p.rough) { d = mix(d, box(x, y, z, .07, 1.79, .03, .03, .03, .06, .006), .008); d = cut(d, abs(y - 1.65 - x * .3)); d = min(d, box(x, y, z, .117, 1.72, 0, .01, .05, .05, .004)); }
      if (p.hood) d = min(d, max(ell(x, y, z, 0, 1.7, -.03, .14, .165, .14), z - .052 - (y > 1.8 ? .02 : 0), 1.5 - y, -(ell(x, y, z, 0, 1.7, -.025, .125, .15, .13))));
      return d;
    };
  }
  function visor(p) {
    return function (x, y, z) {
      x = abs(x); var s = shell(p, x, y, z);
      if (p.type === "dome") return max(s, -(domeFrame(p, x, y, z) - .003), -(s + .012), 1.58 - y);
      if (p.type === "goggles") return min(Math.hypot(x - .028, y - 1.703, z - .176) - .02, Math.hypot(x - .088, y - 1.708, z - .147) - .018);
      return max(s + .008, hole(p, x, y, z) + .004, -(s + .022));
    };
  }

  // ---------- the body plates
  function puffTorso(p) {
    return function (x, y, z) {
      x = abs(x); var lo = p.lo || 1.03, t = trunk(x, y, z), c = p.chest || 0, i, d = max(t - p.t, range(y, lo, 1.5), .045 - Math.hypot(x - .222, y - 1.44, z) + (p.w ? .02 : .03));
      if (p.round) d = max(mix(d, ell(x, y, z, 0, 1.31, .008, .158 + .03 * p.round, .2, .112 + .045 * p.round), .05), range(y, lo, 1.51));
      if (c) { d = mix(d, box(x, y, z, .068 * min(c, 1.15), 1.365, .088 + .012 * c, .064 * min(c, 1.2), .08 * min(c, 1.1), .026 + .01 * c, .022), .018); d = mix(d, box(x, y, z, .062, 1.36, -.1 - .008 * c, .058, .095, .024 + .008 * c, .018), .02); }
      d = mix(d, Math.hypot(Math.hypot(x / 1.05, z + .014) - .084 - p.collar * .3, (y - 1.505 - p.collar * .3) * (p.guard ? .5 : .8)) - p.collar, .012);
      if (p.guard) d = min(d, max(abs(Math.hypot(x / 1.25, z + .02) - .125 - .02 * p.guard) - .012, range(y, 1.45, 1.53 + .05 * p.guard + z * .25)));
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
      d = min(d, q, cham(tr - t * .85, max(range(x, .05, .135), 1.4 - y), .006), max(tr - .007, range(y, 1.02, 1.49), .06 - Math.hypot(x - .215, y - 1.44)));
      // belly: plates that slide over each other, and the flanks
      for (i = 0; i < n; i++) { l = 1.178 - i * gap; d = min(d, cham(tr - t * (.95 - .22 * i / n), max(range(y - x * .3, l, l + gap * .84), x - (p.ribs ? .125 : .084), -z), .005)); }
      if (!p.ribs) d = min(d, cham(tr - t * .7, max(range(y - x * .3, 1.066, 1.14), .092 - x, abs(z) - .07), .006), cham(tr - t * .8, max(range(y - x * .3, 1.147, 1.215), .092 - x, abs(z) - .08), .006));
      // collar
      d = min(d, cham(abs(Math.hypot(x * .95, z + .016) - .082 - p.collar * .5) - .009 - p.collar * .2, range(y - z * .12, 1.47, 1.505 + p.collar * .9), .004));
      if (p.guard) d = min(d, cham(abs(Math.hypot(x / 1.3, z + .02) - .128 - .02 * p.guard) - .009, range(y + z * .2, 1.45, 1.54 + .05 * p.guard), .006));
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
      return min(d, max(a - .0125, y - .93), cham(a - .018, range(y, .908, .94), .003), box(x, y, z, .32, .845, .06, .007, .018, .034, .004));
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
  // under = the armor worn over it ("t" torso, "a" arms, "l" legs): no padding there, or it would stick out through thin plates
  function body(p, under) {
    var T0 = !/t/.test(under), A0 = !/a/.test(under), L0 = !/l/.test(under);
    return function (X, y, z) {
      var x = abs(X), t = y > .74 ? trunk(x, y, z) : 9, a = x > .09 && y > .68 ? arm(x, y, z) : 9, l = y < 1.1 ? leg(x, y, z) : 9, hd = y > 1.34 ? T.neckHead(x, y, z) : 9, s = x - .11, f = p.flight, d, q;
      if (f) { // a flight suit: looser cloth with folds, a harness and a life vest
        q = .0011 * (Math.sin(y * 71 + x * 30) + Math.sin(y * 43 - z * 50 + x * 21)); d = min(mix(mix(t - .009, hd, .04), a - (y > .93 ? .009 + q * .6 : 0), .035), mix(t - .009, l - (y > .2 && y < .9 ? .013 + q : .002), .04));
        d = min(d, cham(t - .032, max(abs(x - .078) - .034, range(y, 1.2, 1.46), -.03 - z), .008)); d = cut(d, abs(y - 1.33), -z); d = min(d, cham(t - .018, max(abs(x - .05 - (1.05 - y) * .2) - .012, range(y, .95, 1.22)), .003), box(x, y, z, .19, .7, .012, .014, .05, .035, .008));
      } else {
        d = min(mix(mix(t - .005, hd, .04), a - (y > .93 ? .005 : 0), .035), mix(t - .005, l - (y > .2 ? .005 : 0), .04));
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
        if (T0) d = min(d, box(x, y, z, 0, 1.225, .1, .036, .024, .014, .006), cham(t - .024, max(range(y, 1.18, 1.4 - x * .3), x - .066, z), .008), limb(x, y, z, [.036, 1.225, .1], [.105, 1.17, .05], .006, .006));
      }
      d = min(d, cham(Math.hypot(Math.hypot(x, z + .016) - .074, y - 1.508) - .017, range(y, 1.496, 1.522), .003));                     // neck ring
      d = min(d, cham(t - .014, range(y, 1.0, 1.03), .003), box(x, y, z, 0, 1.015, .104, .022, .019, .012, .005), box(x, y, z, .142, 1.005, .02, .018, .028, .028, .006)); // belt
      d = min(d, max(a - .008, y - .93), cham(a - .012, range(y, .915, .945), .003), box(X, y, z, .314, 1.0, .03, .012, .034, .024, .006));   // gloves, and the mobiGlas on the left arm
      return min(d, boot(x, y, z, l, .008), max(l - .009, range(y, .1, .25)));
    };
  }

  // ---------- the stance. Everything is modelled standing straight, both sides alike; this then moves every point the same way for the
  // cloth and the plates: elbows bent, arms a little out, one foot forward and the toes turned out
  function ramp(v, a, b) { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }
  function pose(X, y, z, part) { // part: "arms" bends all of it, "torso" and "legs" never bend like an arm, else it goes by the place
    var sd = X < 0 ? -1 : 1, x = X * sd, L = sd > 0, w, a, c, q, u;
    function turn(cy, cz, g) { var c = Math.cos(g), q = Math.sin(g), u = y - cy, v = z - cz; y = cy + u * c - v * q; z = cz + u * q + v * c; } // + swings what hangs below backwards
    w = part === "torso" || part === "legs" ? 0 : (part === "arms" ? 1 : ramp(x - .172 - max(0, min(.5, 1.42 - y)) * .1, 0, .014)) * ramp(y, 1.52, 1.44);
    if (w > 0 && y > .7) {
      turn(1.165, -.03, -(L ? .5 : .34) * w * ramp(y, 1.215, 1.115));                                                                      // elbow
      turn(1.445, -.012, (L ? .16 : .06) * w); a = (L ? .13 : .16) * w; c = Math.cos(a); q = Math.sin(a); u = x - .185; w = y - 1.445; x = .185 + u * c - w * q; y = 1.445 + u * q + w * c; // shoulder
    } else if (y < .97) {
      w = ramp(y, .97, .8) * ramp(x, 0, .03); a = ramp(y, .55, .45); c = ramp(y, .15, .06);
      var hip = L ? -.13 : .1, kn = L ? .06 : .1, yaw = (L ? .16 : .34) * w, cx = .092 + (.142 - .092) * ramp(y, .93, .1);
      if (c > 0) turn(.095, -.022, -(hip + kn) * c); if (a > 0) turn(.5, .02, kn * a); turn(.93, 0, hip * w);
      var fz = L ? .1 * ramp(y, .93, .1) : -.09 * ramp(y, .93, .1); u = x - cx; q = z - fz; x = cx + u * Math.cos(yaw) + q * Math.sin(yaw) + .035 * w * ramp(y, .93, .1); z = fz - u * Math.sin(yaw) + q * Math.cos(yaw);
    }
    return [x * sd, y, z];
  }
  function posed(m, part) {
    var e = .002, P = m.pos, N = m.nor;
    for (var i = 0; i < P.length; i += 3) { // the direction turns along with the surface: push two points on it, and cross them
      var n = [N[i], N[i + 1], N[i + 2]], k = abs(n[0]) < .6 ? [1, 0, 0] : [0, 1, 0], a = [n[1] * k[2] - n[2] * k[1], n[2] * k[0] - n[0] * k[2], n[0] * k[1] - n[1] * k[0]], l = Math.hypot(a[0], a[1], a[2]) || 1; a = [a[0] / l, a[1] / l, a[2] / l];
      var b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], x = P[i], y = P[i + 1], z = P[i + 2], o = pose(x, y, z, part), A = pose(x + a[0] * e, y + a[1] * e, z + a[2] * e, part), B = pose(x + b[0] * e, y + b[1] * e, z + b[2] * e, part);
      A = [A[0] - o[0], A[1] - o[1], A[2] - o[2]]; B = [B[0] - o[0], B[1] - o[1], B[2] - o[2]]; n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; l = Math.hypot(n[0], n[1], n[2]) || 1;
      P[i] = o[0]; P[i + 1] = o[1]; P[i + 2] = o[2]; N[i] = n[0] / l; N[i + 1] = n[1] / l; N[i + 2] = n[2] / l;
    }
    return m;
  }

  // ---------- the meshes: [formula, low corner, high corner, cell size]
  var BOX = { helmet: [helmet, [-.2, 1.49, -.2], [.2, 1.94, .21], .0045], visor: [visor, [-.15, 1.56, -.03], [.15, 1.87, .21], .0045], torso: [torso, [-.27, .38, -.27], [.27, 1.62, .24], .0062], arms: [arms, [-.4, .72, -.15], [.4, 1.6, .16], .006], legs: [legs, [-.25, -.02, -.16], [.25, .98, .21], .006], pack: [pack, [-.24, -.33, -.19], [.24, .3, .11], .006], body: [body, [-.36, -.01, -.17], [.36, 1.83, .22], .0075] };
  function find(part, text) { var L = LOOK[part === "visor" ? "helmet" : part]; for (var i = 0; i < L.length; i++) if (L[i][0].test(text || "?")) return i; return L.length - 1; }
  return {
    pose: pose,
    key: function (part, text, under) { return part + ":" + find(part, text) + (under ? ":" + under : ""); },
    glass: function (key) { return LOOK.helmet[+key.split(":")[1]][1].type === "dome" ? "clear" : "dark"; },
    whole: function (text) { return /_suit|exploration suit|hazard suit/i.test(text || "") && !/undersuit|flightsuit/i.test(text || ""); }, // one piece for the whole body
    make: function (key) { var a = key.split(":"), b = BOX[a[0]], p = LOOK[a[0] === "visor" ? "helmet" : a[0]][+a[1]][1], lo = b[1]; if (a[0] === "torso" && !p.cape) lo = [lo[0], p.skirt ? .68 : .88, lo[2]]; var m = net(b[0](p, a[2] || ""), lo, b[2], b[3]); return /body|torso|arms|legs/.test(a[0]) ? posed(m, a[0]) : m; }
  };
};
