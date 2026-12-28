const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { db } = require("../config/database");
const wrap = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const get = promisify(db.get.bind(db)),
  run = promisify(db.run.bind(db));
const random = () => crypto.randomBytes(32).toString("hex");
const digest = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
const production =
  process.env.NODE_ENV === "production" || !!process.env.RAILWAY_ENVIRONMENT;
const origin =
  process.env.APP_ORIGIN ||
  (production
    ? "https://" + process.env.RAILWAY_PUBLIC_DOMAIN
    : "http://localhost:" + (process.env.PORT || 3000));
const cookie = production ? "__Host-ph" : "ph";
const options = {
  httpOnly: true,
  sameSite: "lax",
  secure: production,
  path: "/",
};
const ttl = 7 * 86400000;
const fields =
  "users.id,users.name,users.email,users.created_at,users.updated_at";
const load = wrap(async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    (req.get("X-ProjectHub") !== "1" ||
      (req.get("Origin") && req.get("Origin") !== origin) ||
      req.get("Sec-Fetch-Site") === "cross-site")
  )
    throw new HttpError(
      403,
      "CSRF",
      "Use a same-origin request with X-ProjectHub: 1.",
    );
  const raw = req.cookies[cookie];
  if (typeof raw === "string") {
    req.sid = digest(raw);
    req.user = await get(
      "SELECT " +
        fields +
        " FROM users JOIN sessions ON users.id=sessions.user_id WHERE digest=? AND expires>?",
      req.sid,
      Date.now(),
    );
  }
  next();
});
function protect(req, res, next) {
  if (req.user) return next();
  if (!req.originalUrl.toLowerCase().startsWith("/api/"))
    return res.redirect("/login");
  next(new HttpError(401, "AUTH_REQUIRED", "Please log in."));
}
async function logout(req, res) {
  if (req.sid) await run("DELETE FROM sessions WHERE digest=?", req.sid);
  res.clearCookie(cookie, options);
}
async function issue(req, res, user) {
  await logout(req, res);
  const raw = random();
  await run("DELETE FROM sessions WHERE expires<=?", Date.now());
  const session = await get(
    "INSERT INTO sessions(digest,user_id,expires) SELECT ?,id,? FROM users WHERE id=? AND password_hash=? RETURNING user_id",
    digest(raw),
    Date.now() + ttl,
    user.id,
    user.password_hash,
  );
  if (!session)
    throw new HttpError(401, "AUTH_REQUIRED", "Please log in again.");
  res.cookie(cookie, raw, { ...options, maxAge: ttl });
  return get("SELECT " + fields + " FROM users WHERE id=?", user.id);
}
module.exports = {
  load,
  protect,
  logout,
  issue,
  random,
  digest,
  get,
  run,
  origin,
  production,
};
