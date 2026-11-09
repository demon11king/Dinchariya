const { createClient } = require("@supabase/supabase-js");
const crypto = require("node:crypto");

let client;
function db() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Database is not configured");
  }
  if (!client) client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return client;
}
function json(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").send(JSON.stringify(body));
}
function method(req, res, expected) {
  if (req.method !== expected) {
    res.setHeader("Allow", expected);
    json(res, 405, { error: "Method not allowed" });
    return false;
  }
  return true;
}
function cleanName(value) {
  const name = String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 24);
  return name || "Player-" + crypto.randomInt(1000, 9999);
}
function sha(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function secureEqual(a, b) {
  const aa = Buffer.from(String(a || ""));
  const bb = Buffer.from(String(b || ""));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}
function admin(req) {
  const expected = process.env.ADMIN_PASSWORD;
  const supplied = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return Boolean(expected && supplied && secureEqual(expected, supplied));
}
module.exports = { db, json, method, cleanName, sha, secureEqual, admin, crypto };
