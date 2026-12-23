// Phone access, safe on a shared home network. Nothing readable crosses the Wi-Fi, and only phones you allowed on this PC get anything.
//
// Pairing: the phone and this PC each make a one-time key pair (ECDH P-256). The phone first sends a hash of its public key, then gets
// ours, then shows its own: so nobody in between can pick keys that give the same number. Both work out a 6-digit number from the two
// keys. The phone shows it and you type it here on the PC: one try, then the phone has to ask again. Each phone gets its own key, which never crosses the network.
// Live: every connection makes fresh AES-256-GCM keys from that key and a random part from each side. Messages are counted, so an old
// one cannot be sent again.
import crypto from "node:crypto";
const b64 = (b) => Buffer.from(b).toString("base64"), un = (s) => Buffer.from(String(s || ""), "base64");
const sha = (b) => crypto.createHash("sha256").update(b).digest();
const kdf = (key, salt, info, n = 32) => Buffer.from(crypto.hkdfSync("sha256", key, salt, "myvers1 " + info, n));
const iv = (n) => { const b = Buffer.alloc(12); b.writeUInt32BE(n, 8); return b; };
export function seal(key, n, text) { const c = crypto.createCipheriv("aes-256-gcm", key, iv(n)); return n + "." + b64(Buffer.concat([c.update(text, "utf8"), c.final(), c.getAuthTag()])); }
export function sealBytes(key, n, buf) { const c = crypto.createCipheriv("aes-256-gcm", key, iv(n)); return Buffer.concat([c.update(buf), c.final(), c.getAuthTag()]); } // a file: the number is the one of the request it answers
export function unseal(key, last, line) { // the text and its number, or null when it is false, changed or old
  const m = /^(\d{1,9})\.([A-Za-z0-9+/=]+)$/.exec(String(line)); if (!m || Number(m[1]) <= last) return null;
  const b = un(m[2]); if (b.length < 16) return null;
  try { const d = crypto.createDecipheriv("aes-256-gcm", key, iv(Number(m[1])), { authTagLength: 16 }); d.setAuthTag(b.subarray(-16)); return { n: Number(m[1]), text: Buffer.concat([d.update(b.subarray(0, -16)), d.final()]).toString("utf8") }; } catch { return null; }
}
export function sessionKeys(devKey, s, r) { const salt = Buffer.from(s + r, "hex"); return { down: kdf(devKey, salt, "down"), up: kdf(devKey, salt, "up"), re: kdf(devKey, salt, "re") }; }

export function makePairing({ devices, save }) {
  const asks = new Map(), refused = new Map(); let v = 0;
  const tidy = () => { const now = Date.now(); for (const [k, a] of asks) if (now - a.at > 120000) { asks.delete(k); v++; } for (const [k, t] of refused) if (now - t > 60000) refused.delete(k); };
  return {
    version: () => { tidy(); return v; },
    list: () => { tidy(); return [...asks.values()].filter((a) => a.num && !a.done).map((a) => ({ id: a.id, ip: a.ip, name: a.name })); }, // the number is never sent: you read it on the phone
    request(ip, b) {
      tidy();
      if (typeof b.commit === "string") {
        if (refused.has(ip)) return [200, { ok: true, state: "no", ip }];
        if (un(b.commit).length !== 32) return [400, { ok: false, error: "bad request" }];
        for (const [k, o] of asks) if (o.ip === ip) { asks.delete(k); v++; }
        if (asks.size >= 4) return [429, { ok: false, error: "busy" }];
        const ec = crypto.createECDH("prime256v1"), pub = ec.generateKeys(), id = crypto.randomBytes(16).toString("hex");
        asks.set(id, { id, ip, ec, pub, commit: un(b.commit), name: String(b.name || "").replace(/[^\w .()-]/g, "").trim().slice(0, 40) || "A phone", at: Date.now() });
        return [200, { ok: true, state: "key", id, pub: b64(pub), ip }];
      }
      const a = asks.get(String(b.id)); if (!a || a.ip !== ip) return [200, { ok: true, state: refused.has(ip) ? "no" : "gone", ip }];
      if (b.pub && !a.num) {
        const p = un(b.pub); let sh;
        try { if (!crypto.timingSafeEqual(sha(p), a.commit)) throw 0; sh = a.ec.computeSecret(p); } catch { asks.delete(a.id); return [400, { ok: false, error: "bad key" }]; }
        const salt = sha(Buffer.concat([p, a.pub])); a.num = String(kdf(sh, salt, "number", 6).readUIntBE(0, 6) % 1000000).padStart(6, "0"); a.key = kdf(sh, salt, "device"); a.ec = null; v++;
      }
      if (a.done) return [200, { ok: true, state: "yes", d: a.done, ip }];
      return [200, { ok: true, state: "waiting", ip }];
    },
    answer(x) { // from MyVers on this PC only
      const a = asks.get(String(x.id)); if (!a || !a.num || a.done) return false; v++;
      if (typeof x.num === "string" && x.num.replace(/\D/g, "") === a.num) { a.done = crypto.randomBytes(8).toString("hex"); a.at = Date.now(); devices().push({ id: a.done, name: a.name, ip: a.ip, key: b64(a.key), added: new Date().toISOString().slice(0, 10) }); save(); return true; }
      asks.delete(a.id); refused.set(a.ip, Date.now()); return false;
    }
  };
}
