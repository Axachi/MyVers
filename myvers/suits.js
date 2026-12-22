/* The armor for the on-foot hologram: every set gets the weight, plates and helmet type it has in the game.
   Made from our own formulas (holo.js hands over its tools), after how the armor looks in pictures; no game models.
     var A = MVSuits(tools);  A.key("helmet", "cds_legacy_armor_heavy_helmet_01|Balor HCH Helmet") -> "helmet:3"   A.make("helmet:3") -> mesh */
window.MVSuits = function (T) {
  "use strict";
  var ell = T.ell, limb = T.limb, box = T.box, mix = T.mix, groove = T.groove, range = T.range, net = T.net, trunk = T.trunk, arm = T.arm, leg = T.leg, abs = Math.abs, max = Math.max, min = Math.min;

  // ---------- which look belongs to which set. The first match wins; the text is "class name|shop name"
  var LOOK = {
    helmet: [
      [/novikov|pembroke|stirling|zeus.explor|clda_env|utility_heavy_helmet.*(?!corbel|palatino)hazard/i, { type: "dome", big: 1 }],
      [/odyssey|caudillo/i, { type: "dome", ear: 1 }], [/venture|rsi_explorer/i, { type: "dome", band: 1 }], [/horizon|deckcrew/i, { type: "dome", bars: 1, lamp: 1 }], [/chiron|outback/i, { type: "dome", ear: 1.5, low: 1 }], [/strata|racing|calva|giocoso|neutrino|350r/i, { type: "visor", tall: 1, brow: .6 }],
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
    return mix(ell(x, y, z, 0, 1.695, -.004, .118 * k, .142 * k, .134 * k), box(x, y, z, 0, 1.612, .05, p.type === "mask" ? .046 : .064, .042, .066, .03), .05);
  }
  function hole(p, x, y, z) { // where you look out
    if (p.type === "box") return p.slab ? max(range(y, 1.68, 1.8), .03 - z, x - .09) : max(range(y, 1.6 + x * .25, 1.8), .06 - z, x - .074);
    if (p.type === "mask") return max(range(y, 1.683 + x * .22, 1.708 + x * .38), .016 - x, x - .073, .04 - z);
    if (p.type === "slit") return max(range(y, 1.7 + x * .12, 1.717 + x * .16), x - .1, .03 - z);
    if (p.type === "filter") return p.tall ? max(range(y, 1.69 - x * .1, 1.83), .03 - z, x - .112) : max(range(y, 1.684 - x * .08, 1.748 - x * .1), .035 - z, x - .104);
    return p.tall ? max(range(y, 1.615 + x * .25, 1.782 - x * .2), .035 - z, x - .1) : max(range(y, 1.65 - x * .1, 1.752 - x * .22), .035 - z, x - .112);
  }
  function domeFrame(p, x, y, z) { // the solid part round a glass dome: back, chin and what crosses the top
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
      if (p.type === "visor" && !p.round) d = groove(d, max(range(x, .026, .033), 1.76 - y), .01);
      if (p.type === "filter") { d = mix(d, limb(x, y, z, [0, 1.64, .1], [0, 1.622, .146], .046, .034), .02); d = min(d, limb(x, y, z, [.05, 1.622, .118], [.078, 1.606, .142], .021, .025)); if (!p.soft) d = min(d, limb(x, y, z, [.07, 1.61, .11], [.125, 1.585, .01], .013, .013)); if (p.can) d = min(d, limb(x, y, z, [0, 1.602, .16], [.052, 1.602, .152], .026, .026)); d = groove(d, abs(z - .14) - .003, .006); }
      if (p.brow) d = mix(d, box(x, y, z - (y - 1.77) * .3, 0, 1.775, .094, .088, .02 * p.brow + .006, .026, .012), .014);
      if (p.ear) d = mix(d, limb(x, y, z, [.112, 1.685, -.012], [.12 + .009 * p.ear, 1.685, -.012], .027 * p.ear + .006, .024 * p.ear + .004), .008);
      if (p.beak) { d = mix(d, limb(x, y, z, [0, 1.745, .125], [0, 1.6, .152], .012, .02), .03); d = groove(d, abs(y - 1.8 + z * .2) - .003, .006); }
      if (p.snout) d = mix(d, ell(x, y, z, 0, 1.63, .13, .044, .045, .05 * p.snout + .02), .03);
      if (p.horns) d = min(d, limb(x, y, z, [.085, 1.79, 0], [.085 + .075 * p.horns, 1.84, .01], .024, .019), limb(x, y, z, [.085 + .075 * p.horns, 1.84, .01], [.085 + .06 * p.horns, 1.84 + .085 * p.horns, .04], .019, .004));
      if (p.tusks) d = min(d, limb(x, y, z, [.092, 1.69, .1], [.09, 1.6, .148], .015, .014), limb(x, y, z, [.09, 1.6, .148], [.07, 1.55, .175], .014, .004), limb(x, y, z, [.09, 1.79, .02], [.13, 1.86, .04], .014, .004));
      if (p.mohawk) d = min(d, max(box(x, y, z, 0, 1.845, -.03, .009, .075, .115, .006), Math.hypot(y - 1.7, z + .02) - .212));
      if (p.crest) [0, .045, .09].forEach(function (a) { d = min(d, limb(x, y, z, [a * .7, 1.82, 0], [a * 1.5, 1.915 - a * .4, -.015], .006, .004)); }), d = min(d, max(abs(Math.hypot(x, y - 1.76) - .125) - .004, abs(z + .012) - .005, 1.83 - y));
      if (p.spikes) [[.05, 1.82, .05], [.09, 1.775, .02], [.03, 1.835, -.03]].forEach(function (a) { d = min(d, limb(x, y, z, a, [a[0] * 1.35, a[1] + .045 * p.spikes, a[2] * 1.3], .012, .002)); });
      if (p.rough) { d = mix(d, box(x, y, z, .07, 1.79, .03, .03, .03, .06, .006), .008); d = groove(d, abs(y - 1.65 - x * .3) - .003, .008); d = min(d, box(x, y, z, .117, 1.72, 0, .01, .05, .05, .004)); }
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
  function torso(p) {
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
  function arms(p) {
    return function (x, y, z) {
      x = abs(x); var a = arm(x, y, z), k = p.pad, d;
      if (p.loose) { d = max(a - p.t, range(y, .915, 1.47), .175 - x); d = groove(d, range(y, 1.3, 1.31), .012); d = groove(d, range(y, 1.165, 1.177), .014); d = min(d, max(a - p.t - .012, range(y, .925, .97)), box(x, y, z, .318, 1.05, .01, .018, .05, .034, .01)); return min(d, max(a - .014, y - .915)); }
      d = p.square ? max(mix(box(x, y, z, .222, 1.455, -.012, .058 * k, .05 * k, .07 * k, .024), ell(x, y, z, .212, 1.45, -.012, .075 * k, .066 * k, .082 * k), .03), .165 - x) : max(ell(x, y, z, .208, 1.452, -.012, .094 * k, .082 * k, .092 * k), 1.452 - .055 * k - y, .13 - x);
      d = max(d, -(a - .004)); d = groove(d, range(y, 1.452, 1.461), .012);
      if (p.tier) d = min(d, max(ell(x, y, z, .222, 1.37, -.012, .088, .08, .084), range(y, 1.325, 1.385), -(a - .004)));
      if (p.spikes) d = min(d, limb(x, y, z, [.25, 1.5, 0], [.3, 1.57, 0], .015, .002), limb(x, y, z, [.27, 1.47, .03], [.345, 1.51, .05], .014, .002));
      if (!p.bare) d = min(d, groove(max(a - p.t + .003, range(y, 1.235, 1.385)), range(y, 1.3, 1.31), .01));
      var low = max(a - p.t, range(y, .945, 1.115)); low = mix(low, box(x, y, z, .312, 1.03, .004, .012 + .004 * p.cuff, .062 * min(p.cuff, 1.15), .026 * p.cuff, .01), .012);
      return min(d, low, ell(x, y, z, .272, 1.165, -.05, .038 + p.t * .3, .042 + p.t * .3, .03), max(a - .009, y - .915));
    };
  }
  function legs(p) {
    return function (x, y, z) {
      x = abs(x); var l = leg(x, y, z), k = p.knee, d;
      if (p.loose) { d = max(l - p.t, range(y, .1, .96), .012 - x); d = groove(d, range(y, .7, .712), .014); d = groove(d, range(y, .4, .412), .014); d = groove(d, range(y, .22, .23), .012); d = min(d, box(x, y, z, .112, .51, .075, .042, .055, .026, .014), box(x, y, z, .19, .72, .01, .02, .07, .045, .012)); }
      else {
        d = max(l - p.t, range(y, p.bare ? .64 : .575, .86), .035 - x); if (p.bare) d = max(d, .02 - z + (y - .75) * .3);
        if (p.side) d = mix(d, box(x, y, z, .172 + p.t * .5, .74, .012, .012 + .008 * p.side, .075, .042, .012), .014); d = groove(d, range(y, .708, .718), .014);
        d = min(d, mix(ell(x, y, z, .112, .505, .052 + p.t * .3, .056 * k, .06 * k, .036 * k), box(x, y, z, .112, .505, .064 + p.t * .3, .03 * k, .036 * k, .024, .01), .012));
        var sh = max(l - p.t, range(y, .13, .438)); sh = mix(sh, box(x, y, z, .118, .3, .036 + p.t * .3, .028 * k, .118, .026, .014), .016); d = min(d, groove(sh, range(y, .225, .234), .012));
      }
      if (p.pouch) d = min(d, box(x, y, z, .186, .77, .012, .024, .058, .044, .012), max(l - p.t - .008, range(y, .74, .756)));
      return min(d, groove(max(l - .014 - p.t * .15, y - .118, .002 - y), range(y, .026, .034), .008));
    };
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
  function body(p) {
    if (!p.flight) return T.body;
    return function (x, y, z) { // a flight suit: looser cloth, a harness, a life vest and boots
      x = abs(x); var t = trunk(x, y, z), a = arm(x, y, z), l = leg(x, y, z), d = min(mix(mix(t - .008, T.neckHead(x, y, z), .04), a - (y > .93 ? .008 : 0), .035), mix(t - .008, l - (y > .2 && y < .9 ? .012 : .002), .04));
      d = mix(d, max(t - .03, abs(x - .075) - .034, range(y, 1.22, 1.47), -.02 - z), .012); d = mix(d, Math.hypot(Math.hypot(x, z + .016) - .078, y - 1.505) - .02, .012);
      d = min(d, max(t - .02, range(y, 1.045, 1.07)), max(l - .021, range(y, .8, .82)), max(l - .021, range(y, .66, .68))); return min(d, max(l - .014, y - .24, .002 - y));
    };
  }

  // ---------- the meshes: [formula, low corner, high corner, cell size]
  var BOX = { helmet: [helmet, [-.2, 1.49, -.2], [.2, 1.94, .21], .0075], visor: [visor, [-.15, 1.56, -.03], [.15, 1.87, .21], .0062], torso: [torso, [-.27, .38, -.27], [.27, 1.62, .24], .01], arms: [arms, [-.4, .72, -.15], [.4, 1.6, .16], .0105], legs: [legs, [-.25, -.02, -.16], [.25, .98, .21], .0105], pack: [pack, [-.24, -.33, -.19], [.24, .3, .11], .0095], body: [body, [-.36, -.01, -.17], [.36, 1.83, .19], .0125] };
  function find(part, text) { var L = LOOK[part === "visor" ? "helmet" : part]; for (var i = 0; i < L.length; i++) if (L[i][0].test(text || "?")) return i; return L.length - 1; }
  return {
    key: function (part, text) { return part + ":" + find(part, text); },
    glass: function (key) { return LOOK.helmet[+key.split(":")[1]][1].type === "dome" ? "clear" : "dark"; },
    whole: function (text) { return /_suit|exploration suit|hazard suit/i.test(text || "") && !/undersuit|flightsuit/i.test(text || ""); }, // one piece for the whole body
    make: function (key) { var a = key.split(":"), b = BOX[a[0]], p = LOOK[a[0] === "visor" ? "helmet" : a[0]][+a[1]][1], lo = b[1]; if (a[0] === "torso" && !p.cape) lo = [lo[0], p.skirt ? .68 : .88, lo[2]]; return net(b[0](p), lo, b[2], b[3]); }
  };
};
