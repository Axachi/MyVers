// MyVers telemetry bridge.
// Reads Star Citizen's Game Telemetry stream (gRPC on 127.0.0.1:2942, Alpha 5.0 and later) and serves a
// small live summary to MyVers on http://localhost:47801. It triggers a game action only when you tap a button
// (Game Telemetry Actions must be on in the game), one action per tap and never by itself, as the SDK licence asks.
//
//   node bridge.mjs            start (settings are kept in settings.json next to this file)
//   node bridge.mjs --port N   serve on another port
//   node bridge.mjs --log F    read your gear from this Game.log (found by itself otherwise)
//
// Endpoints (on this PC only the MyVers page may read them):
//   GET  /telemetry.json        the latest summary
//   GET  /telemetry/stream      the same summary as Server-Sent Events, at most four times a second
//        /telemetry/pair        a phone asks to connect; you allow it on this PC by typing the number it shows
//   POST /telemetry/model       a phone you allowed asks for one of your own ship models (myvers/models), sealed like a button
//   GET  /telemetry/config      settings status, this PC only
//   POST /telemetry/press       a tapped button: { do: "lights", on: true }. Only the buttons in PRESS below
//   POST /telemetry/config      this PC only: { passphrase, lan, answer, forget }
// With phone access on, the server also listens on the home network. Another device gets nothing readable there: the stream is encrypted
// with a key only that phone has, and a button only counts when it is sealed with it (secure.mjs).

import http from "node:http";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { makePairing, seal, sealBytes, unseal, sessionKeys } from "./secure.mjs";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import { findLog, followGear } from "./gear.mjs";
import { blueprintBook } from "./blueprints.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : dflt; };
const PORT = Number(arg("--port", process.env.MYVERS_TELEMETRY_PORT || 47801));
const GAME = arg("--game", process.env.MYVERS_TELEMETRY_GAME || "127.0.0.1:2942");
const SHARDS = arg("--shards", "http://127.0.0.1:47800/shards.json");
const SETTINGS = arg("--settings", path.join(DIR, "settings.json"));

// ---------- settings
function loadSettings() {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(SETTINGS, "utf8")); } catch {}
  return { passphrase: typeof s.passphrase === "string" ? s.passphrase : "", lan: !!s.lan,
    devices: (Array.isArray(s.devices) ? s.devices : []).filter((d) => d && /^[0-9a-f]{16}$/.test(d.id) && Buffer.from(String(d.key), "base64").length === 32) }; // phones you allowed, each with its own key
}
let settings = loadSettings();
function saveSettings() { fs.writeFileSync(SETTINGS, JSON.stringify(settings, null, 2)); }
saveSettings();

// ---------- the summary MyVers reads
let snap = { ok: true, status: settings.passphrase ? "connecting" : "no-passphrase", updated: null };
let gear = null; // worn and carried, from Game.log (gear.mjs)
let lastFrameAt = 0, lastSeq = -1, shardFromLog = null, version = 0;
const listeners = new Set();
function publish(next) {
  // The frame counter and the clock change every frame; only a change in what MyVers shows counts as new.
  const shown = (o) => JSON.stringify({ ...o, updated: 0, seq: 0 });
  const was = shown(snap);
  snap = { ...next, ok: true, updated: new Date().toISOString() };
  if (shown(snap) !== was) version++;
}
// Without a live stream the old game data is dropped, so MyVers never shows a stale position or ship.
function setStatus(status, detail) { publish({ status, detail: detail || undefined, shard: shardFromLog, shardFrom: shardFromLog ? "log" : null }); }

const pct = (v) => (typeof v === "number" && isFinite(v) ? Math.round(Math.max(0, Math.min(1, v)) * 100) : null);
const name = (l) => (l && (l.display_name || l.id)) || null;
const enumName = (v, prefix) => (typeof v === "string" ? v.replace(prefix, "").toLowerCase() : null);

// The game leaves out every false and every 0 (proto3), so a missing number in a section it did send means 0.
const n0 = (v) => (typeof v === "number" && isFinite(v) ? v : 0);
// Ship systems. A ship without, say, gravity generators also reports them as missing, so a system only
// counts as switched off once it has been seen on in this ship.
const SYSTEMS = ["powerplants", "engines", "weapons", "coolers", "life_support", "gravity_generators", "sensors", "shield_generators", "shield_emitters"];
let seenShip = null, seenOn = new Set();
function switchedOff(v, nav) {
  if (!v.power) return null;
  if (seenShip !== v.class_name) { seenShip = v.class_name; seenOn = new Set(); }
  for (const k of SYSTEMS) if (v.power[k]) seenOn.add(k);
  // shields always drop in NAV mode: that is not the pilot switching them off
  return SYSTEMS.filter((k) => !v.power[k] && seenOn.has(k) && !(nav && k.startsWith("shield_")));
}
// Every system as on, off, or null when this ship does not seem to have it (never seen on)
function systems(v) {
  if (!v.power) return null;
  const out = {}; for (const k of SYSTEMS) out[k] = v.power[k] ? "on" : seenOn.has(k) ? "off" : null; return out;
}
// Flight assists the ship offers right now: true is active, false is off, left out when not available
const ASSISTS = { coupled: "ifcs_coupled", gsafe: "ifcs_g_safe", esp: "ifcs_esp", gravcomp: "ifcs_gravity_compensation", cruise: "ifcs_cruise_mode", limiter: "ifcs_speed_limiter", proximity: "ifcs_proximity_assist" };
function assists(s) {
  if (!s) return null;
  const out = {}; for (const k in ASSISTS) { const a = s[ASSISTS[k]]; if (a) out[k] = !!a.active; } return out;
}
// Warning panel lights: ok, off, minor or major
const LIGHTS = ["pwr", "wpn", "thr", "shld", "cool", "qdrv", "radr", "prox", "hit", "misl"];
function lights(a) {
  if (!a) return null;
  const out = {};
  for (const k of LIGHTS) { const s = String(a[k] || ""); out[k] = /MAJOR/.test(s) ? "major" : /MINOR/.test(s) ? "minor" : /_OFF$/.test(s) ? "off" : /NOMINAL/.test(s) ? "ok" : null; }
  return out;
}

// ---------- the buttons: what each one triggers. [on, off] say what you want, so a tap can never do the opposite of what
// the tile showed; one name is a plain press. Ejecting and self destruct are left out on purpose.
const PRESS = {
  power: ["v_power_set_on", "v_power_set_off"], engines: ["v_power_set_thrusters_on", "v_power_set_thrusters_off"],
  shields: ["v_power_set_shields_on", "v_power_set_shields_off"], weapons: ["v_power_set_weapons_on", "v_power_set_weapons_off"],
  gear: ["v_deploy_landing_system", "v_retract_landing_system"], lights: ["v_lights_on", "v_lights_off"], locks: ["v_lock_all_doors", "v_unlock_all_doors"],
  vtol: ["v_vtol_on", "v_vtol_off"], coupled: ["v_ifcs_vector_decoupling_off", "v_ifcs_vector_decoupling_on"], gsafe: ["v_ifcs_gsafe_on", "v_ifcs_gsafe_off"],
  gravcomp: ["v_ifcs_gravity_compensation_on", "v_ifcs_gravity_compensation_off"], proximity: ["v_ifcs_proximity_assist_on", "v_ifcs_proximity_assist_off"],
  nav: ["v_master_mode_set_nav", "v_master_mode_set_scm"], esp: "v_ifcs_toggle_esp",
  ready: "v_flightready", doors: "v_toggle_all_doors", landing: "v_atc_request", cargo: "v_atc_loading_area_request", night: "v_light_amplification_toggle", dock: "v_toggle_docking_request",
  helmet: "toggleEquipHelmet", torch: "toggle_flashlight", visor: "visor_wipe", mobi: "mobiglas", map: "v_starmap", track: "headtrack_enabled", recenter: "headtrack_recenter_device",
  selfie: "foip_viewownplayer", voice: "foip_cyclechannel",
};
for (const e of "wave greet bow salute attention atease come point wait agree disagree threaten cheer dance clap laugh flex flirt gloat whistle chicken sit sleep angry cry bored blah gasp failure taunt rude burp smell".split(" ")) PRESS["emote_" + e] = "emote_" + e;
let buttons = null; // the ones this game offers, or null while Game Telemetry Actions is off
function meta() { const m = new grpc.Metadata(); m.set("authorization", "Bearer " + settings.passphrase); return m; }
function readActions() {
  if (!client || snap.status !== "live") return;
  client.ListTriggerableActions({}, meta(), { deadline: Date.now() + 5000 }, (e, r) => {
    const have = new Set(((!e && r && r.actions) || []).map((a) => a.action_name));
    const out = Object.keys(PRESS).filter((k) => [].concat(PRESS[k]).every((a) => have.has(a)));
    buttons = out.length ? out : null;
  });
}
setInterval(readActions, 10000);
const OFFCODES = new Set([grpc.status.PERMISSION_DENIED, grpc.status.FAILED_PRECONDITION, grpc.status.UNIMPLEMENTED]);
function press(b) {
  const a = Object.hasOwn(PRESS, b.do) ? PRESS[b.do] : null;
  if (!a || (Array.isArray(a) && typeof b.on !== "boolean")) return Promise.resolve({ ok: false, error: "unknown" });
  if (!client || snap.status !== "live") return Promise.resolve({ ok: false, error: "nogame" });
  return new Promise((done) => client.TriggerGameAction({ action_name: Array.isArray(a) ? a[b.on ? 0 : 1] : a }, meta(), { deadline: Date.now() + 5000 }, (e, r) => {
    if (e) return done({ ok: false, error: OFFCODES.has(e.code) ? "off" : "failed", detail: String(e.details || "").slice(0, 120) });
    const s = String(r?.status || "").replace("TRIGGER_GAME_ACTION_STATUS_", "").toLowerCase();
    done(s === "ok" ? { ok: true } : { ok: false, error: s || "failed", detail: String(r?.message || "").slice(0, 120) });
  }));
}
// Open ship ports has no Telemetry action: the main helper (shard-watch.ps1) presses the game's own key. A phone you allowed may ask for
// the keys in this list and no others. { key: "" } only asks which of them have a key
const PHONEKEYS = ["ports"], HOME = `http://localhost:${new URL(SHARDS).port || 80}`;
async function pressKey(k) {
  if (k !== "" && !PHONEKEYS.includes(k)) return { ok: false, error: "unknown" };
  if (k && snap.status !== "live") return { ok: false, error: "nogame" };
  try {
    const r = await fetch(`${HOME}/power${k ? "?do=" + k : ""}`, { method: k ? "POST" : "GET", headers: { "X-MyVers": "1", Origin: HOME }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw 0; const o = await r.json(); return { ok: !o.error, error: o.error || "", can: (o.can || []).filter((x) => PHONEKEYS.includes(x)) };
  } catch { return { ok: false, error: "helper" }; }
}
// A website you have open could reach this PC's helper too. Browsers say which site a request comes from, so a press is only
// taken from MyVers on this PC (or from a phone you allowed)
function fromMyVers(req) {
  const home = (h) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h || "");
  return home(req.headers.host) && (!req.headers.origin || home(req.headers.origin.replace(/^http:\/\//, "")));
}

let lastContract = null;
function summarize(f) {
  const out = { status: "live", seq: Number(f.header?.sequence || 0) };
  const g = f.game || {};
  out.game = enumName(g.state, "GAME_STATE_");
  if (out.game && out.game !== "in_game") out.status = out.game === "loading" ? "loading" : "menu";
  const dbg = g.debug;
  out.shard = (dbg && (dbg.shard_name || dbg.shard_id)) || shardFromLog || null;
  out.shardFrom = dbg && (dbg.shard_name || dbg.shard_id) ? "telemetry" : shardFromLog ? "log" : null;
  // performance numbers, only while Game Telemetry Debug Info is on in the game
  const r1 = (v) => (typeof v === "number" && isFinite(v) ? Math.round(v * 10) / 10 : null);
  out.perf = dbg ? { fps: r1(dbg.fps), ms: r1(dbg.frame_time_ms), cpu: r1(dbg.main_thread_ms), render: r1(dbg.render_thread_ms), gpu: r1(dbg.gpu_ms),
    vram: dbg.vram ? [Number(dbg.vram.used_mb || 0), Number(dbg.vram.budget_mb || 0)] : null,
    ping: dbg.network ? Math.round(dbg.network.ping_ms || 0) : null, loss: dbg.network ? r1(dbg.network.packet_loss_percent || 0) : null,
    kin: dbg.network ? Math.round(Number(dbg.network.bits_per_second_in || 0) / 1000) : null, kout: dbg.network ? Math.round(Number(dbg.network.bits_per_second_out || 0) / 1000) : null,
    sfps: dbg.server ? r1(dbg.server.fps) : null, hitch: dbg.server ? Number(dbg.server.hitch_count || 0) : null } : null;

  out.acts = buttons;
  const st = f.actor?.state;
  if (st) {
    const h = (st.location?.hierarchy || []).map(name).filter(Boolean);
    out.loc = h.length ? { path: h, system: h[0] || null, place: h[h.length - 1], body: h.length > 2 ? h[h.length - 2] : null,
      jurisdiction: name(st.location?.jurisdiction), armistice: !!st.location?.armistice_zone } : null;
    out.uec = st.uec_balance != null ? Number(st.uec_balance) : null;
    out.who = st.player_name || null; // your character's name, shown on your own screens only
    out.crime = st.crime_stat != null ? Number(st.crime_stat) : 0;
    out.onFoot = enumName(st.locomotion, "ACTOR_LOCOMOTION_STATE_");
    // the game sends the details once per revision and leaves them out after that: keep the last ones
    const tc = st.tracked_contract;
    if (!tc) lastContract = null;
    else if (tc.details) lastContract = tc.details;
    const c = lastContract;
    out.contract = c && c.title ?{ title: c.title, giver: c.giver_name || null, objective: (c.current_objective?.text || "").replace(/:?\s*%l?[sdif]\b/g, "").trim() || null,
      done: c.objectives_total ? n0(c.objectives_completed) : null, total: c.objectives_total ?? null, endsAt: c.ends_at_unix_ms ? Number(c.ends_at_unix_ms) : null } : null;
  }
  // your character: vitals and the air around you (helmet needed or not)
  const vt = f.actor?.vitals, en = f.actor?.environment;
  const gauge = (x) => (x && x.max ? pct(n0(x.current) / x.max) : null);
  out.me = vt || en ? { health: gauge(vt?.health), o2: gauge(vt?.oxygen), food: gauge(vt?.hunger), water: gauge(vt?.thirst),
    temp: vt?.body_temperature?.current != null ? r1(vt.body_temperature.current) : null, bpm: vt?.heart_rate ? Math.round(vt.heart_rate) : null,
    drunk: vt?.intoxication_level || 0, air: en ? !!en.breathable_atmosphere : null,
    outside: en ? Math.round(n0(en.external_temperature)) : null, rad: en?.ambient_radiation_rate ? r1(en.ambient_radiation_rate) : 0,
    g: vt ? Math.round(n0(vt.gravity) * 100) / 100 : null, atm: vt ? Math.round(n0(vt.pressure) * 100) / 100 : null } : null;
  out.gear = gear;
  const v = f.vehicle?.state;
  if (v && (v.name || v.class_name)) {
    const ins = v.flight?.instruments || null, qt = v.quantum_travel || {};
    const mode = enumName(v.master_mode?.mode, "VEHICLE_MASTER_MODE_");
    const guns = f.weapons?.weapons || [], cms = f.weapons?.countermeasures || [];
    const cm = (t) => { const x = cms.filter((c) => c.type === "COUNTERMEASURE_TYPE_" + t); return x.length ? x.reduce((n, c) => n + n0(c.amount), 0) : null; };
    // no ground below: the radar altitude is the largest float
    const radar = ins && n0(ins.radar_altitude) < 1e7 ? Math.round(n0(ins.radar_altitude)) : null;
    out.ship = { name: v.name || v.class_name, maker: v.manufacturer || null, hull: pct(v.health), shields: v.shields ? pct(n0(v.shields.level)) : null,
      // ship systems switched off: powerplants, engines, weapons, coolers, life_support, gravity_generators, sensors, shield_generators, shield_emitters
      off: switchedOff(v, mode === "navigation"),
      faces: v.shields && Array.isArray(v.shields.faces) && v.shields.faces.length ? v.shields.faces.map(pct) : null, // front, back, left, right
      fuel: ins ? pct(n0(ins.hydrogen_fuel)) : null, qfuel: ins ? pct(ins.quantum_fuel) : null, speed: ins ? Math.round(n0(ins.speed)) : null,
      alt: ins && ins.altitude != null ? Math.round(ins.altitude) : null, radar, vs: ins ? Math.round(n0(ins.vertical_speed_indicator)) : null,
      hdg: ins ? Math.round(n0(ins.heading)) % 360 : null, gl: ins?.g_meter ? r1(n0(ins.g_meter.current)) : null, boost: ins?.boost ? pct(n0(ins.boost.reserves)) : null,
      boosting: !!ins?.boost?.engaged, systems: systems(v), assists: assists(v.flight?.settings), lamp: !!v.lights_enabled,
      locked: v.doors ? v.doors.lock_state === "DOOR_LOCK_STATE_LOCKED" : null, vtol: enumName(v.flight?.state?.vtol, "VEHICLE_COMPONENT_DEPLOYMENT_STATE_"), ground: v.type === "VEHICLE_TYPE_GROUND" || v.type === "VEHICLE_TYPE_GRAVLEV",
      lights: lights(v.annunciators), decoy: cm("DECOY"), noise: cm("NOISE"), guns: guns.length ? [guns.filter((w) => w.ready_to_fire).length, guns.length] : null,
      landed: !!v.flight?.state?.is_landed, gear: enumName(v.flight?.state?.gear, "VEHICLE_COMPONENT_DEPLOYMENT_STATE_"), mode };
    const qs = enumName(qt.state, "QUANTUM_TRAVEL_STATE_");
    out.qt = qs && qs !== "off" && qs !== "idle" ? { state: qs, to: name(qt.destination), eta: qt.eta_seconds != null ? Math.round(qt.eta_seconds) : null,
      km: qt.remaining_distance_m != null ? Math.round(Number(qt.remaining_distance_m) / 1000) : null, spool: pct(qt.spool_ratio), cal: pct(qt.calibration_ratio) } : null;
  } else { out.ship = null; out.qt = null; }
  return out;
}

// ---------- the game connection
const def = protoLoader.loadSync("sc/game/telemetry/v1/api.proto", {
  includeDirs: [path.join(DIR, "proto")], keepCase: true, longs: String, enums: String, defaults: false, oneofs: true,
});
const Service = grpc.loadPackageDefinition(def).sc.game.telemetry.v1.GameTelemetryService;
let client = null, call = null, retry = 2000, timer = null;

function connect() {
  clearTimeout(timer); timer = null;
  if (call) { try { call.cancel(); } catch {} call = null; }
  if (!settings.passphrase) { setStatus("no-passphrase"); return; }
  lastContract = null;
  if (!client) client = new Service(GAME, grpc.credentials.createInsecure());
  const md = new grpc.Metadata(); md.set("authorization", "Bearer " + settings.passphrase);
  if (snap.status !== "live") setStatus("connecting");
  const c = client.TelemetryStream({}, md); call = c;
  c.on("data", (f) => {
    if (c !== call) return;
    retry = 2000; lastFrameAt = Date.now();
    const seq = Number(f.header?.sequence || 0);
    if (seq === lastSeq) return; lastSeq = seq;
    const was = snap.status; publish(summarize(f)); if (was !== "live" && snap.status === "live") readActions();
  });
  c.on("error", (e) => {
    if (c !== call) return; call = null;
    if (e.code === grpc.status.CANCELLED) return;
    if (e.code === grpc.status.UNAUTHENTICATED) { setStatus("bad-passphrase", "The game refused the passphrase. Copy it again from Options, Comms, FOIP, VR & Head Tracking."); return; }
    if (e.code === grpc.status.RESOURCE_EXHAUSTED) { setStatus("connecting"); later(1500); return; }
    setStatus(e.code === grpc.status.UNAVAILABLE ? "no-game" : "error", e.code === grpc.status.UNAVAILABLE ? undefined : e.details || e.message);
    later(retry); retry = Math.min(retry * 2, 15000);
  });
  c.on("end", () => { if (c !== call) return; call = null; setStatus("no-game"); later(2000); });
}
function later(ms) { clearTimeout(timer); timer = setTimeout(connect, ms); }

// A stream that stops sending is frozen (the game hung or closed without a clean end).
setInterval(() => {
  if (snap.status === "live" && Date.now() - lastFrameAt > 5000) { setStatus("stale"); connect(); }
}, 2000);

// The shard from Game.log, via the Shard watch helper, for when Debug Info is off.
async function readShard() {
  try {
    const r = await fetch(SHARDS, { signal: AbortSignal.timeout(3000) }); const d = await r.json();
    const j = (d.joins || []).filter((x) => !x.left).pop() || (d.joins || []).pop();
    shardFromLog = j ? j.shard || null : null;
  } catch { shardFromLog = null; }
}
readShard(); setInterval(readShard, 10000);

const LOG = arg("--log", null) || findLog();
const book = blueprintBook(path.join(path.dirname(path.resolve(SETTINGS)), "blueprints.json"), LOG); // the blueprints you earned
if (LOG) { followGear(LOG, (g) => { gear = g; }, 1000, (l) => book.line(l)); book.old(); }
const withBps = () => JSON.stringify({ ...snap, bps: book.got() }); // the whole list goes out once per connection, and again when it grows

// ---------- the HTTP side
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || [])
    if (a.family === "IPv4" && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) out.push(a.address);
  return out;
}
const isLocal = (req) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Private-Network": "true", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}
function phonesOn() { const on = new Set([...phones.values()].map((x) => x.d)); return settings.devices.filter((d) => on.has(d.id)).map((d) => ({ id: d.id, name: d.name })); }
function configView() { // only for MyVers on this PC, and never the keys
  return { ok: true, hasPassphrase: !!settings.passphrase, lan: settings.lan, port: PORT, urls: lanAddresses().map((a) => `http://${a}:${PORT}`), status: snap.status,
    asks: pairing.list().length, pages: listeners.size - phones.size, // phones waiting for their number, and MyVers pages open on this PC to type it in
    phones: phonesOn(), // the phones that are connected right now
    devices: settings.devices.map((d) => ({ id: d.id, name: d.name, ip: d.ip, added: d.added })) };
}
function readBody(req) {
  return new Promise((ok, bad) => { let b = ""; req.on("data", (d) => { b += d; if (b.length > 4096) { bad(new Error("too big")); req.destroy(); } }); req.on("end", () => ok(b)); });
}

// ---------- the ship models you keep on this PC, for your own phones: they are not in the app
const MODELS = arg("--models", path.join(DIR, "..", "..", "myvers", "models"));
async function modelFile(name) { // the packed file, or null. Only the list and the numbered ship files, nothing else in any folder
  if (!/^(index\.json|\d{1,6}\.bin)$/.test(name)) return null;
  try {
    let b = await fs.promises.readFile(path.join(MODELS, name));
    if (name === "index.json") { const list = JSON.parse(b.toString("utf8")), v = {}; for (const f of new Set(Object.values(list).map((x) => String(x[0])))) { try { const s = await fs.promises.stat(path.join(MODELS, path.basename(f))); v[f] = s.size.toString(36) + Math.round(s.mtimeMs).toString(36); } catch {} } b = Buffer.from(JSON.stringify({ list, v })); }
    return await new Promise((ok, bad) => zlib.gzip(b, { level: 4 }, (e, z) => e ? bad(e) : ok(z)));
  } catch { return null; }
}

// ---------- phones: pairing and the encrypted connection (secure.mjs explains it)
const pairing = makePairing({ devices: () => settings.devices, save: saveSettings });
const phones = new Map(); // open connections
const ipOf = (req) => String(req.socket.remoteAddress || "").replace(/^::ffff:/, "");
async function jsonBody(req) { try { return JSON.parse((await readBody(req)) || "{}") || {}; } catch { return null; } }
// Everything another device can ask for. All of it is useless without a key you gave out: the stream is encrypted, a button must be sealed.
async function fromPhone(req, res, url) {
  if (!settings.lan) return send(res, 403, { ok: false, error: "off" });
  const p = url.pathname;
  if (p === "/telemetry/pair" && req.method === "GET") return send(res, 200, { ok: true, known: settings.devices.some((d) => d.id === url.searchParams.get("d")), ip: ipOf(req) });
  if (p === "/telemetry/pair" && req.method === "POST") { const b = await jsonBody(req); return b ? send(res, ...pairing.request(ipOf(req), b)) : send(res, 400, { ok: false }); }
  if (p === "/telemetry/stream") {
    const d = settings.devices.find((x) => x.id === url.searchParams.get("d")), s = url.searchParams.get("s") || "";
    if (!d || !/^[0-9a-f]{32}$/.test(s)) return send(res, 403, { ok: false, error: "pair" });
    const mine = [...phones.values()].filter((x) => x.d === d.id); if (mine.length >= 4) mine[0].res.end();
    const r = crypto.randomBytes(16).toString("hex"), k = sessionKeys(Buffer.from(d.key, "base64"), s, r), me = { d: d.id, res, k, last: 0 }; phones.set(r, me);
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Private-Network": "true", Connection: "keep-alive" });
    res.write("event: hello\ndata: " + r + "\n\n"); let seen = -1, n = 0, at = 0, bv = 0;
    const t = setInterval(() => { const more = bv !== book.version(); if (!more && seen === version && Date.now() - at < 5000) return; seen = version; at = Date.now(); bv = book.version(); res.write("data: " + seal(k.down, ++n, more ? withBps() : JSON.stringify(snap)) + "\n\n"); }, 250);
    listeners.add(res); res.on("close", () => { clearInterval(t); listeners.delete(res); phones.delete(r); });
    return;
  }
  if (p === "/telemetry/press" && req.method === "POST") {
    const b = await jsonBody(req), c = b && phones.get(String(b.r)), m = c && unseal(c.k.up, c.last, b.m); if (!m) return send(res, 403, { ok: false, error: "pair" });
    c.last = m.n; let x; try { x = JSON.parse(m.text); } catch { x = {}; }
    return send(res, 200, { m: seal(c.k.re, m.n, JSON.stringify(await (x && typeof x.key === "string" ? pressKey(x.key) : press(x || {})))) });
  }
  if (p === "/telemetry/model" && req.method === "POST") {
    const b = await jsonBody(req), c = b && phones.get(String(b.r)), m = c && unseal(c.k.up, c.last, b.m); if (!m) return send(res, 403, { ok: false, error: "pair" });
    c.last = m.n; let x; try { x = JSON.parse(m.text); } catch { x = {}; }
    const z = await modelFile(String((x && x.file) || "")); if (!z) return send(res, 404, { ok: false });
    res.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Private-Network": "true" });
    return res.end(sealBytes(c.k.re, m.n, z));
  }
  send(res, 403, { ok: false, error: "pair" });
}

// Who asked from another device and what it got, in phone.log next to this file: for when a phone does not connect. No keys, no contents.
const PHONELOG = path.join(path.dirname(path.resolve(SETTINGS)), "phone.log"); let lastNote = "";
function phoneNote(req, what) {
  const t = `${ipOf(req)} ${req.method} ${req.url.split("?")[0].slice(0, 60).replace(/[^\x21-\x7e]/g, "")} ${what}`; if (t === lastNote) return; lastNote = t;
  try { const big = fs.existsSync(PHONELOG) && fs.statSync(PHONELOG).size > 100000; fs.writeFileSync(PHONELOG, `${new Date().toISOString()} ${t}\n`, { flag: big ? "w" : "a" }); } catch {}
}
async function handle(req, res) {
  if (!isLocal(req)) { const wh = res.writeHead; res.writeHead = function (c, ...a) { phoneNote(req, c); return wh.call(this, c, ...a); }; }
  if (req.method === "OPTIONS") return send(res, 204, "");
  const url = new URL(req.url, "http://x"); const local = isLocal(req);
  if (!local) return fromPhone(req, res, url);
  if (!fromMyVers(req)) return send(res, 403, { ok: false, error: "refused" }); // another web page open on this PC
  if (url.pathname === "/telemetry.json") return send(res, 200, snap);
  if (url.pathname === "/telemetry/stream") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Private-Network": "true", Connection: "keep-alive" });
    let seen = -1, asked = -1, on = "[]", bv = 0;
    const tick = () => { { const l = pairing.list(), av = pairing.version(); if (asked !== av) { asked = av; res.write("event: ask\ndata: " + JSON.stringify(l) + "\n\n"); } } { const l = JSON.stringify(phonesOn()); if (on !== l) { on = l; res.write("event: phones\ndata: " + l + "\n\n"); } } const more = bv !== book.version(); if (more || seen !== version) { seen = version; bv = book.version(); res.write("data: " + (more ? withBps() : JSON.stringify(snap)) + "\n\n"); } };
    tick(); const t = setInterval(tick, 250), ping = setInterval(() => res.write(": ping\n\n"), 15000);
    listeners.add(res); req.on("close", () => { clearInterval(t); clearInterval(ping); listeners.delete(res); });
    return;
  }
  if (url.pathname === "/telemetry/press") {
    if (req.method !== "POST") return send(res, 403, { ok: false, error: "refused" });
    let b; try { b = JSON.parse((await readBody(req)) || "{}"); } catch { return send(res, 400, { ok: false, error: "bad json" }); }
    return send(res, 200, await press(b || {}));
  }
  if (url.pathname === "/telemetry/config" && req.method === "GET") return send(res, 200, configView());
  if (url.pathname === "/telemetry/config" && req.method === "POST") {
    let b; try { b = JSON.parse((await readBody(req)) || "{}"); } catch { return send(res, 400, { ok: false, error: "bad json" }); }
    let reconnect = false, rebind = false;
    if (typeof b.passphrase === "string") { const p = b.passphrase.trim(); if (p.length > 128 || /[^\x20-\x7e]/.test(p)) return send(res, 400, { ok: false, error: "The passphrase is up to 128 plain characters." }); settings.passphrase = p; reconnect = true; }
    if (typeof b.lan === "boolean" && b.lan !== settings.lan) { settings.lan = b.lan; rebind = true; }
    const allowed = b.answer && typeof b.answer === "object" ? pairing.answer(b.answer) : undefined;
    if (typeof b.forget === "string") { settings.devices = settings.devices.filter((d) => d.id !== b.forget); for (const c of phones.values()) if (c.d === b.forget) c.res.end(); }
    saveSettings();
    if (reconnect) { retry = 2000; connect(); }
    send(res, 200, { ...configView(), allowed });
    if (rebind) setTimeout(listen, 100);
    return;
  }
  send(res, 404, { ok: false });
}

let server = null;
function listen() {
  const host = settings.lan ? "0.0.0.0" : "127.0.0.1";
  const start = () => {
    server = http.createServer((q, s) => handle(q, s).catch((e) => send(s, 500, { ok: false, error: String(e.message || e) })));
    server.on("error", (e) => {
      if (e.code === "EADDRINUSE") { console.log(`MyVers telemetry is already running on port ${PORT}.`); process.exit(0); }
      console.error(e.message);
    });
    server.listen(PORT, host, () => console.log(`MyVers telemetry on http://${host === "0.0.0.0" ? "localhost" : host}:${PORT}` + (settings.lan ? `, phone access on (${lanAddresses().join(", ") || "no home network found"})` : "")));
  };
  if (server) { for (const r of listeners) r.end(); server.close(start); server.closeAllConnections?.(); } else start();
}
listen();
connect();
