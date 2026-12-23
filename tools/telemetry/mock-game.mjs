// A fake Star Citizen telemetry server, for testing the MyVers bridge without the game.
//   node mock-game.mjs [--port 2942] [--passphrase test123] [--ship "Drake Caterpillar"]
// It plays a short loop: on foot at Port Tressler, then in an M80 aligning and in quantum to New Babbage, then a fight with a missile inbound.

import path from "node:path";
import { fileURLToPath } from "node:url";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const PORT = arg("--port", "2942"), PASS = arg("--passphrase", "test123"), SHIP = arg("--ship", "Origin M80");
const def = protoLoader.loadSync("sc/game/telemetry/v1/api.proto", { includeDirs: [path.join(DIR, "proto")], keepCase: true, longs: String, enums: String, defaults: false, oneofs: true });
const pkg = grpc.loadPackageDefinition(def).sc.game.telemetry.v1;

// what the buttons changed: "v_lights_off" -> SET.lights = false
const SET = {}, NAMES = { v_power_set: "all", v_power_set_thrusters: "engines", v_power_set_shields: "shields", v_power_set_weapons: "weapons", v_lights: "lights", v_ifcs_gsafe: "gsafe", v_ifcs_gravity_compensation: "gravcomp", v_ifcs_proximity_assist: "proximity", v_ifcs_vector_decoupling: "decoupled", v_vtol: "vtol" };
const EMOTES = "wave greet bow salute attention atease come point wait agree disagree threaten cheer dance clap laugh flex flirt gloat whistle chicken sit sleep angry cry bored blah gasp failure taunt rude burp smell".split(" ").map((e) => "emote_" + e);
const ACTIONS = EMOTES.concat("foip_viewownplayer", "foip_cyclechannel", Object.keys(NAMES).flatMap((n) => [n + "_on", n + "_off"])).concat("v_deploy_landing_system", "v_retract_landing_system", "v_lock_all_doors", "v_unlock_all_doors", "v_master_mode_set_nav", "v_master_mode_set_scm", "v_ifcs_toggle_esp", "v_flightready", "v_toggle_all_doors", "v_atc_request", "v_atc_loading_area_request", "v_light_amplification_toggle", "toggleEquipHelmet", "toggle_flashlight", "visor_wipe", "mobiglas", "v_starmap", "headtrack_enabled");
const NOACT = process.argv.includes("--no-actions");
function apply(f) {
  const v = f.vehicle?.state; if (!v) return f; const s = v.flight.settings, is = (k, d) => (k in SET ? SET[k] : d);
  v.power.engines = is("engines", v.power.engines); v.power.weapons = is("weapons", v.power.weapons); v.power.shield_generators = is("shields", v.power.shield_generators); if (SET.all === false) for (const k in v.power) v.power[k] = false;
  v.lights_enabled = is("lights", true); s.ifcs_g_safe.active = is("gsafe", true); s.ifcs_gravity_compensation.active = is("gravcomp", true); s.ifcs_coupled.active = !is("decoupled", false);
  if ("locked" in SET) v.doors.lock_state = SET.locked ? "DOOR_LOCK_STATE_LOCKED" : "DOOR_LOCK_STATE_UNLOCKED";
  if ("gear" in SET) v.flight.state.gear = "VEHICLE_COMPONENT_DEPLOYMENT_STATE_" + (SET.gear ? "DEPLOYED" : "RETRACTED"); return f;
}
const L = (id, display_name) => ({ id, display_name });
let seq = 0;
function frame(t, first) {
  const phase = Math.floor(t / 10) % 4, fight = phase === 3; // 10 s each: on foot, aligning, traveling, fighting
  const f = {
    header: { sequence: String(++seq), game_time_unix_ms: String(Date.now()) },
    game: { state: "GAME_STATE_IN_GAME", menu_open: false, game_mode: "PU", debug: { fps: 58 + 6 * Math.sin(t), frame_time_ms: 16.8, main_thread_ms: 14.2, render_thread_ms: 9.6, gpu_ms: 12.1,
      vram: { used_mb: 9120, budget_mb: 11800 }, network: { ping_ms: 42 + (t % 5), packet_loss_percent: 0.2, bits_per_second_in: 412000, bits_per_second_out: 96000 },
      server: { fps: 28.5, min_frame_time_ms: 20, max_frame_time_ms: 80, hitch_count: 3 }, universe_time_unix_ms: String(Date.now()), shard_id: "pub_euw1b_mock_042", shard_name: "pub_euw1b_mock_042" } },
    actor: { state: {
      locomotion: phase ? "ACTOR_LOCOMOTION_STATE_SEATED" : "ACTOR_LOCOMOTION_STATE_ON_FOOT",
      uec_balance: "1234567", crime_stat: 0,
      location: { hierarchy: [L("Stanton", "Stanton"), L("microTech", "microTech"), L("PortTressler", "Port Tressler")], jurisdiction: L("microTech", "microTech"), armistice_zone: phase === 0 },
      // like the game: the details only come in the first frame of a stream (or of a new revision)
      tracked_contract: { revision: 1, ...(first && { details: { contract_id: "c1", title: "Bounty: Vaughn", giver_name: "Bounty Hunters Guild", current_objective: { text: "Eliminate the target" }, objectives_completed: 1, objectives_total: 3, ends_at_unix_ms: String(Date.now() + 3600000) } }) },
    },
      vitals: { health: { current: 82, max: 100 }, oxygen: { current: phase === 2 ? 40 : 98, max: 100 }, hunger: { current: 22, max: 100 }, thirst: { current: 64, max: 100 },
        body_temperature: { current: 36.9, max: 40 }, heart_rate: 78, gravity: phase === 2 ? 0 : 1, pressure: phase === 2 ? 0.2 : 1, intoxication_level: 0 },
      environment: { external_temperature: phase === 2 ? -140 : 21, ambient_radiation_rate: 0, breathable_atmosphere: phase !== 2 } },
  };
  if (phase) {
    const s = t % 10, missile = fight && s > 2 && s < 7, N = "ANNUNCIATOR_STATE_NOMINAL";
    f.weapons = { weapons: [1, 2, 3, 4].map((i) => ({ name: "gun" + i, is_powered: true, ready_to_fire: i !== 4 })), countermeasures: [{ type: "COUNTERMEASURE_TYPE_DECOY", amount: 48 }, { type: "COUNTERMEASURE_TYPE_NOISE", amount: 5 }] };
    const qt = fight ? { state: "QUANTUM_TRAVEL_STATE_IDLE" } : phase === 1
      ? { state: "QUANTUM_TRAVEL_STATE_ALIGNING", spool_ratio: (t % 10) / 10, calibration_ratio: Math.max(0, (t % 10) / 10 - 0.2) * 1.25, destination: L("NewBabbage", "New Babbage") }
      : { state: "QUANTUM_TRAVEL_STATE_TRAVELING", spool_ratio: 1, destination: L("NewBabbage", "New Babbage"), eta_seconds: 10 - (t % 10), remaining_distance_m: (10 - (t % 10)) * 25000000 };
    f.vehicle = { state: { name: SHIP, class_name: "ORIG_m80", manufacturer: "Origin Jumpworks", health: fight ? 0.2 : 0.92, shields: phase === 2 ? { level: 0, faces: [0, 0, 0, 0] } : { level: 0.54, faces: [0.9, 0.2 + 0.2 * Math.sin(t), 0.6, 0.45] },
      annunciators: { pwr: N, wpn: N, thr: N, shld: phase === 2 ? "ANNUNCIATOR_STATE_OFF" : N, cool: fight ? "ANNUNCIATOR_STATE_MINOR_ON" : N, qdrv: N, radr: N, prox: N, hit: fight ? "ANNUNCIATOR_STATE_MAJOR_ON" : N, misl: missile ? "ANNUNCIATOR_STATE_MAJOR_FLASHING" : N },
      power: { powerplants: true, engines: true, weapons: true, coolers: true, life_support: phase !== 2, gravity_generators: phase !== 2, sensors: true, shield_generators: phase !== 2, shield_emitters: phase !== 2 },
      lights_enabled: true, type: "VEHICLE_TYPE_SPACESHIP", doors: { open_state: "DOOR_OPEN_STATE_CLOSED", lock_state: "DOOR_LOCK_STATE_LOCKED" },
      flight: { settings: { ifcs_coupled: { enabled: true, active: true }, ifcs_g_safe: { enabled: true, active: !fight }, ifcs_esp: { enabled: true, active: true }, ifcs_gravity_compensation: { enabled: true, active: true }, ifcs_cruise_mode: {}, ifcs_speed_limiter: {}, ifcs_proximity_assist: { enabled: true } },
        state: { is_landed: false, gear: ["VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED", "VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTING", "VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED", "VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYING"][Math.floor(t / 2.5) % 4] }, instruments: { speed: phase === 2 ? 60000000 : 210 + 20 * Math.sin(t), hydrogen_fuel: 0.64, quantum_fuel: 0.88, heading: (t * 6) % 360, vertical_speed_indicator: phase === 2 ? 0 : -6.2,
        ...(phase === 2 ? { radar_altitude: 3.4028234663852886e38 } : { altitude: 7452, radar_altitude: 820 }), g_meter: { current: 2.4, max: 12.5 }, boost: { reserves: 0.92 } } },
      master_mode: { mode: fight ? "VEHICLE_MASTER_MODE_SCM" : "VEHICLE_MASTER_MODE_NAVIGATION", spooled: true }, quantum_travel: qt } };
  }
  return bare(apply(f));
}
// Like the game: false and 0 are left out, except in fields marked optional in the proto files.
const OPTIONAL = new Set(["altitude", "quantum_fuel", "eta_seconds", "remaining_distance_m"]);
function bare(o) {
  if (Array.isArray(o)) { o.forEach((x) => x && typeof x === "object" && bare(x)); return o; }
  for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === "object") bare(v); else if ((v === 0 || v === false) && !OPTIONAL.has(k)) delete o[k]; }
  return o;
}

const server = new grpc.Server();
server.addService(pkg.GameTelemetryService.service, {
  TelemetryStream(call) {
    const auth = call.metadata.get("authorization")[0];
    if (auth !== "Bearer " + PASS) { call.emit("error", { code: grpc.status.UNAUTHENTICATED, details: "bad passphrase" }); return; }
    const t0 = Date.now();
    let first = true;
    const iv = setInterval(() => { call.write(frame((Date.now() - t0) / 1000, first)); first = false; }, 50);
    call.on("cancelled", () => clearInterval(iv)); call.on("close", () => clearInterval(iv));
  },
  TriggerGameAction(call, cb) {
    const a = call.request.action_name, m = /^(.*)_(on|off)$/.exec(a); console.log("action", a);
    if (NOACT) { cb({ code: grpc.status.PERMISSION_DENIED, details: "actions are off" }); return; }
    if (!ACTIONS.includes(a)) { cb(null, { status: "TRIGGER_GAME_ACTION_STATUS_UNKNOWN_ACTION" }); return; }
    if (a === "v_starmap") { cb(null, { status: "TRIGGER_GAME_ACTION_STATUS_FILTERED" }); return; } // to try a blocked one
    if (m && NAMES[m[1]]) SET[NAMES[m[1]]] = m[2] === "on"; else if (/landing_system/.test(a)) SET.gear = /deploy/.test(a); else if (/lock_all/.test(a)) SET.locked = !/unlock/.test(a);
    cb(null, { status: "TRIGGER_GAME_ACTION_STATUS_OK" });
  },
  ListTriggerableActions(call, cb) { cb(null, { actions: NOACT ? [] : ACTIONS.map((action_name) => ({ action_name })) }); },
});
server.bindAsync("127.0.0.1:" + PORT, grpc.ServerCredentials.createInsecure(), (e) => {
  if (e) { console.error(e.message); process.exit(1); }
  console.log(`Mock game telemetry on 127.0.0.1:${PORT}, passphrase ${PASS}`);
});
