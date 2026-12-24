// What your character wears and carries, read from Star Citizen's Game.log (telemetry has nothing about it).
// The game writes an <AttachmentReceived> line each time an item lands in a slot, and lists the whole outfit again
// when you spawn. So:
//   - a <StoreItem> line means it was put away in an inventory: it is no longer worn (it comes back if the game refuses)
//   - an item that shows up in a new slot has left its old one (it keeps its id number)
//   - a new full listing replaces everything: what is not in it is not worn
import fs from "node:fs";
import path from "node:path";

const LINE = /^<(\S+?)>.*<AttachmentReceived> Player\[[^\]]*\] Attachment\[[^,\]]*, ([^,\]]*), (\d+)\] Status\[\w+\] Port\[([^\]]*)\]/;
const STORE = /<StoreItem> Request\[(\d+)\] store '[^']*' \[(\d+)\]/, DONE = /<Player Inventory Request Complete> Request\[(\d+)\].* Result\[(\w+)\]/;
export const wanted = (l) => l.includes("<AttachmentReceived>") || l.includes("<StoreItem>") || l.includes("<Player Inventory Request Complete>");
const SLOTS = { Armor_Undersuit: "suit", Armor_Torso: "torso", Armor_Arms: "arms", Armor_Legs: "legs", backpack: "pack", wep_stocked_2: "gun1", wep_stocked_3: "gun2", wep_sidearm: "sidearm", utility_attach_1: "util1", utility_attach_2: "util2",
  weapon_attach_hand_right: "hand", weapon_attach_hand_left: "left", Armor_Helmet: "head", helmethook_attach: "hook" };
const ARMOR = ["torso", "arms", "legs", "pack"];

export function gearTracker() {
  let slots = {}, seen = false, batch = [], batchAt = 0;
  const away = new Map(); // request number -> what it took off
  const cls = new Map(); // id -> class name: the game writes "Default" while an item is still loading
  function put(slot, id, name) {
    for (const k in slots) if (slots[k] && slots[k].id === id) delete slots[k];
    slots[slot] = { id, name };
  }
  // lines written within the same moment belong together
  function flush() {
    if (!batch.length) return;
    const b = batch; batch = [];
    const suit = b.find((x) => x.slot === "suit"), full = b.some((x) => x.port === "Body_ItemPort") || (suit && b.some((x) => x.slot && x.slot !== "suit"));
    if (full) { slots = {}; seen = true; }
    else if (suit && slots.suit && slots.suit.id !== suit.id) for (const k of ARMOR) delete slots[k]; // another undersuit: armor comes off with the old one
    for (const x of b) if (x.slot) put(x.slot, x.id, x.name);
  }
  return {
    line(l) {
      let q = STORE.exec(l);
      if (q) { flush(); for (const k in slots) if (slots[k] && slots[k].id === q[2]) { away.set(q[1], [k, slots[k]]); delete slots[k]; } return; }
      q = DONE.exec(l);
      if (q) { const a = away.get(q[1]); away.delete(q[1]); if (a && !/^succe/i.test(q[2]) && !slots[a[0]]) slots[a[0]] = a[1]; return; }
      const m = LINE.exec(l); if (!m) return;
      const at = Date.parse(m[1]), slot = SLOTS[m[4]] || null;
      if (at - batchAt > 700) flush();
      batchAt = at;
      if (m[2] !== "Default") cls.set(m[3], m[2]);
      if (slot || m[4] === "Body_ItemPort") batch.push({ port: m[4], slot, id: m[3], name: cls.get(m[3]) || null });
    },
    flush,
    reset() { slots = {}; seen = false; batch = []; batchAt = 0; cls.clear(); away.clear(); },
    // null until the first full listing. helmet: where it is, and "off" when the last listing had none
    state() {
      if (!seen) return null;
      const n = (k) => (slots[k] ? slots[k].name || "" : null), isHelmet = (k) => slots[k] && /helmet|_hat_/i.test(slots[k].name || "");
      const at = slots.head ? "head" : isHelmet("left") ? "left" : isHelmet("hand") ? "hand" : slots.hook ? "hook" : "off";
      const src = { head: "head", left: "left", hand: "hand", hook: "hook" }[at];
      const out = { helmet: { at, name: src ? n(src) : null } };
      for (const k of ["suit", "torso", "arms", "legs", "pack", "gun1", "gun2", "sidearm", "util1", "util2"]) out[k] = n(k);
      out.hand = at === "hand" ? null : n("hand");
      return out;
    },
  };
}

// The same install folders shard-watch.ps1 looks in, on every drive
export function findLog() {
  if (process.env.MYVERS_LIVE) return path.join(process.env.MYVERS_LIVE, "Game.log");
  const dirs = ["Program Files\\Roberts Space Industries\\StarCitizen\\LIVE", "Roberts Space Industries\\StarCitizen\\LIVE", "StarCitizen\\LIVE", "Games\\Roberts Space Industries\\StarCitizen\\LIVE", "Games\\StarCitizen\\LIVE"];
  for (const d of "CDEFGHIJKLMNOPQRSTUVWXYZ") for (const p of dirs) { const f = `${d}:\\${p}\\Game.log`; if (fs.existsSync(f)) return f; }
  return null;
}

// Follow the log: only the new part is read each time, and a shorter file means the game restarted
export function followGear(file, onChange, every = 1000, onLine = () => {}) {
  const g = gearTracker(); let pos = 0, rest = "", last = "null", busy = false, quiet = 0;
  async function poll() {
    if (busy) return; busy = true;
    try {
      const { size } = await fs.promises.stat(file);
      if (size < pos) { pos = 0; rest = ""; g.reset(); }
      if (size > pos) {
        quiet = 0;
        const s = fs.createReadStream(file, { start: pos, end: size - 1 }), dec = new TextDecoder("utf-8");
        for await (const part of s) { pos += part.length; const t = (rest + dec.decode(part, { stream: true })).split("\n"); rest = t.pop(); for (const l of t) { if (wanted(l)) g.line(l); onLine(l); } }
      } else quiet++;
      if (quiet) g.flush();
      const now = g.state(), key = JSON.stringify(now);
      if (key !== last) { last = key; onChange(now); }
    } catch {} finally { busy = false; }
  }
  poll(); return setInterval(poll, every);
}
