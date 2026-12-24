// The blueprints you earned, read from Star Citizen's own logs: the game writes
//   <2026-11-13T00:37:43.276Z> ... "Received Blueprint: R97 Shotgun: " [27]
// each time you get one. The older logs (logbackups) are read once, and what they held is kept in blueprints.json.
import fs from "node:fs";
import path from "node:path";

const MARK = Buffer.from("Received Blueprint: ");
const LINE = /^<([^>]+)>.*"Received Blueprint: (.+?)\s*: " \[\d+\]/;

export function bpLine(l) { // [name, seconds since 1970] or null
  const m = l.includes("Received Blueprint: ") ? LINE.exec(l) : null, at = m && Math.floor(Date.parse(m[1]) / 1000);
  return at && m[2].length <= 120 ? [m[2].trim(), at] : null;
}

async function readOld(file, add) { // looks for the words in the raw bytes, so a big log costs little
  let rest = Buffer.alloc(0);
  for await (const part of fs.createReadStream(file, { highWaterMark: 1 << 20 })) {
    const b = rest.length ? Buffer.concat([rest, part]) : part, end = b.lastIndexOf(10) + 1;
    for (let i = b.indexOf(MARK); i > -1 && i < end;) {
      const from = b.lastIndexOf(10, i) + 1, to = b.indexOf(10, i), x = bpLine(b.toString("utf8", from, to)); if (x) add(...x);
      i = b.indexOf(MARK, to);
    }
    rest = end ? Buffer.from(b.subarray(end)) : b.length > 1 << 22 ? Buffer.alloc(0) : b;
  }
  const x = bpLine(rest.toString("utf8")); if (x) add(...x);
}

export function blueprintBook(file, log) {
  let got = {}, read = [], version = 0;
  try { const o = JSON.parse(fs.readFileSync(file, "utf8")); for (const [k, v] of Object.entries(o.got || {})) if (Number.isFinite(v)) got[k] = v; if (Array.isArray(o.read)) read = o.read; } catch {}
  if (Object.keys(got).length) version = 1;
  const save = () => { try { fs.writeFileSync(file, JSON.stringify({ got, read })); } catch {} };
  const add = (name, at) => { if (got[name] >= at) return false; got[name] = at; version++; return true; };
  async function old() {
    if (!log) return;
    const dir = path.join(path.dirname(log), "logbackups"); let all; try { all = (await fs.promises.readdir(dir)).filter((f) => /\.log$/i.test(f)); } catch { return; }
    const done = new Set(read), todo = all.filter((f) => !done.has(f)); if (!todo.length) return;
    read = all.filter((f) => done.has(f));
    for (const f of todo) try { await readOld(path.join(dir, f), add); read.push(f); } catch {}
    save();
  }
  return { old, line(l) { const x = bpLine(l); if (x && add(...x)) save(); }, version: () => version, got: () => got };
}
