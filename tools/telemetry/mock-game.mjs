// A fake Star Citizen telemetry server, for testing the MyVers bridge without the game.
//   node mock-game.mjs [--port 2942] [--passphrase test123]
// It plays a short loop: on foot at Port Tressler, then in an M80 aligning and in quantum to New Babbage.

import path from "node:path";
import { fileURLToPath } from "node:url";
import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const PORT = arg("--port", "2942"), PASS = arg("--passphrase", "test123");
const def = protoLoader.loadSync("sc/game/telemetry/v1/api.proto", { includeDirs: [path.join(DIR, "proto")], keepCase: true, longs: String, enums: String, defaults: false, oneofs: true });
const pkg = grpc.loadPackageDefinition(def).sc.game.telemetry.v1;

const L = (id, display_name) => ({ id, display_name });
let seq = 0;
function frame(t, first) {
  const phase = Math.floor(t / 10) % 3; // 10 s on foot, 10 s aligning, 10 s traveling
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
    const qt = phase === 1
      ? { state: "QUANTUM_TRAVEL_STATE_ALIGNING", spool_ratio: (t % 10) / 10, calibration_ratio: 0.5, destination: L("NewBabbage", "New Babbage") }
      : { state: "QUANTUM_TRAVEL_STATE_TRAVELING", spool_ratio: 1, destination: L("NewBabbage", "New Babbage"), eta_seconds: 10 - (t % 10), remaining_distance_m: (10 - (t % 10)) * 25000000 };
    f.vehicle = { state: { name: "Origin M80", class_name: "ORIG_m80", manufacturer: "Origin Jumpworks", health: 0.92, shields: { level: 0.75, faces: [0.9, 0.2 + 0.2 * Math.sin(t), 0.6, 0.45] },
      power: { powerplants: true, engines: true, weapons: true, coolers: true, life_support: phase !== 2, gravity_generators: phase !== 2, sensors: true, shield_generators: true, shield_emitters: true },
      flight: { state: { is_landed: false, gear: ["VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED", "VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTING", "VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED", "VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYING"][Math.floor(t / 2.5) % 4] }, instruments: { speed: 210, hydrogen_fuel: 0.64, quantum_fuel: 0.88 } },
      master_mode: { mode: "VEHICLE_MASTER_MODE_NAVIGATION", spooled: true }, quantum_travel: qt } };
  }
  return f;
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
  TriggerGameAction(call, cb) { cb(null, { status: "TRIGGER_GAME_ACTION_STATUS_FILTERED", message: "mock" }); },
  ListTriggerableActions(call, cb) { cb(null, { actions: [] }); },
});
server.bindAsync("127.0.0.1:" + PORT, grpc.ServerCredentials.createInsecure(), (e) => {
  if (e) { console.error(e.message); process.exit(1); }
  console.log(`Mock game telemetry on 127.0.0.1:${PORT}, passphrase ${PASS}`);
});
