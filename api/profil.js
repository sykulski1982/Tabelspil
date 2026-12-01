// Tabelmester – profil og synkronisering
// Vercel-funktion: gemmer hver spillers data i Upstash Redis (via Vercel Marketplace).
// Ingen npm-pakker nødvendige – bruger Upstash' REST-API direkte.
//
// Kræver én af disse par miljøvariabler (sættes automatisk, når databasen kobles til projektet):
//   KV_REST_API_URL + KV_REST_API_TOKEN   eller   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN

const crypto = require("crypto");

const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const MAX_FAILS = 8;            // forkerte PIN-forsøg før profilen spærres midlertidigt
const LOCK_SECONDS = 15 * 60;   // spærretid
const MAX_BYTES = 300 * 1024;   // maks størrelse på en profils data

async function redis(...cmd) {
  const r = await fetch(DB_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${DB_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const rand = (n) => crypto.randomBytes(n).toString("hex");
const hashPin = (salt, pin) => crypto.createHash("sha256").update(salt + ":" + pin).digest("hex");
function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function cleanData(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  if (JSON.stringify(d).length > MAX_BYTES) return null;
  return d;
}

// Fletter to datasæt. Idempotent: samme data flettet flere gange giver samme resultat.
// a = gemt på serveren, b = indkommende fra enheden (b's indstillinger vinder).
function mergeData(a, b) {
  a = a || {}; b = b || {};
  const o = Object.assign({}, a, b);
  o.times = {};
  for (const k of new Set([...Object.keys(a.times || {}), ...Object.keys(b.times || {})])) {
    const t = Object.assign({}, (a.times || {})[k]);
    for (const [d, v] of Object.entries((b.times || {})[k] || {})) {
      if (typeof v === "number" && (t[d] == null || v < t[d])) t[d] = v;
    }
    o.times[k] = t;
  }
  o.last = Object.assign({}, a.last, b.last);
  o.badges = {};
  for (const id of new Set([...Object.keys(a.badges || {}), ...Object.keys(b.badges || {})])) {
    const x = (a.badges || {})[id], y = (b.badges || {})[id];
    o.badges[id] = x && y ? (x < y ? x : y) : (x || y);
  }
  o.days = [...new Set([...(a.days || []), ...(b.days || [])])].sort();
  o.facts = {};
  for (const k of new Set([...Object.keys(a.facts || {}), ...Object.keys(b.facts || {})])) {
    const x = (a.facts || {})[k] || {}, y = (b.facts || {})[k] || {};
    o.facts[k] = { ok: Math.max(x.ok || 0, y.ok || 0), bad: Math.max(x.bad || 0, y.bad || 0) };
  }
  o.totals = {};
  for (const k of new Set([...Object.keys(a.totals || {}), ...Object.keys(b.totals || {})])) {
    o.totals[k] = Math.max((a.totals || {})[k] || 0, (b.totals || {})[k] || 0);
  }
  return o;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const send = (status, obj) => res.status(status).json(obj);

  if (req.method !== "POST") return send(405, { error: "metode" });
  if (!DB_URL || !DB_TOKEN) return send(503, { error: "nodb" });

  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};

  const name = String(b.name || "").trim().replace(/\s+/g, " ");
  if (!/^[\p{L}\p{N} \-]{1,20}$/u.test(name)) return send(400, { error: "navn" });
  const id = name.toLowerCase();
  const key = "profil:" + id, failKey = "fejl:" + id;
  const pin = String(b.pin || "");

  try {
    if (b.action === "create") {
      if (!/^\d{4}$/.test(pin)) return send(400, { error: "pinformat" });
      const salt = rand(8);
      const rec = {
        name, salt, pinHash: hashPin(salt, pin), token: rand(24),
        data: cleanData(b.data), created: Date.now(), updated: Date.now(),
      };
      const ok = await redis("SET", key, JSON.stringify(rec), "NX");
      if (ok !== "OK") return send(409, { error: "findes" });
      return send(200, { name, token: rec.token, data: rec.data });
    }

    const raw = await redis("GET", key);
    if (!raw) return send(404, { error: "ukendt" });
    const rec = JSON.parse(raw);

    if (b.action === "login") {
      const fails = Number((await redis("GET", failKey)) || 0);
      if (fails >= MAX_FAILS) return send(429, { error: "spaerret" });
      if (!same(hashPin(rec.salt, pin), rec.pinHash)) {
        await redis("INCR", failKey);
        await redis("EXPIRE", failKey, LOCK_SECONDS);
        return send(401, { error: "pin", left: Math.max(0, MAX_FAILS - fails - 1) });
      }
      await redis("DEL", failKey);
      return send(200, { name: rec.name, token: rec.token, data: rec.data });
    }

    // Resten kræver den nøgle (token), enheden fik ved login
    if (!b.token || !same(b.token, rec.token)) return send(401, { error: "token" });

    if (b.action === "save") {
      const inc = cleanData(b.data);
      if (!inc) return send(400, { error: "data" });
      rec.data = mergeData(rec.data, inc);
      rec.updated = Date.now();
      await redis("SET", key, JSON.stringify(rec));
      return send(200, { data: rec.data, updated: rec.updated });
    }

    if (b.action === "reset") {
      rec.data = null;
      rec.updated = Date.now();
      await redis("SET", key, JSON.stringify(rec));
      return send(200, { ok: true });
    }

    return send(400, { error: "handling" });
  } catch (e) {
    console.error(e);
    return send(500, { error: "server" });
  }
};
