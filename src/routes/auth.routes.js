const router = require("express").Router();
const bcrypt = require("bcryptjs");
const isEmail = require("validator/lib/isEmail");
const { rateLimit } = require("express-rate-limit");
const wrap = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");
const { sendSuccess } = require("../utils/responses");
const { validateBodyObject } = require("../validators/common");
const {
  protect,
  logout,
  issue,
  random,
  digest,
  get,
  run,
  origin,
} = require("../middleware/session");
const limit = (n) =>
  rateLimit({
    windowMs: 900000,
    limit: n,

    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: "RATE_LIMIT",
        message: "Too many attempts. Try again in 15 minutes.",
      },
    },
  });
function check(ok, message) {
  if (!ok) throw new HttpError(400, "VALIDATION_ERROR", message);
}
function address(value) {
  check(
    typeof value === "string" && value.length <= 254 && isEmail(value.trim()),
    "Enter a valid email address.",
  );
  return value.trim().toLowerCase();
}
function strength(value) {
  check(
    typeof value === "string" &&
      value.length >= 10 &&
      Buffer.byteLength(value) <= 72 &&
      /[A-Z]/.test(value) &&
      /[a-z]/.test(value) &&
      /[0-9]/.test(value) &&
      !value.includes("\0"),
    "Use at least 10 characters with uppercase, lowercase and a number (maximum 72 bytes).",
  );
}
router.patch(
  "/me",
  protect,
  wrap(async (req, res) => {
    validateBodyObject(req.body, ["name"]);
    const { name } = req.body;
    check(
      typeof name === "string" &&
        name.trim() &&
        name.length <= 80 &&
        !/[\x00-\x1f]/.test(name),
      "Enter a name up to 80 characters.",
    );
    const updated = await get(
      "UPDATE users SET name=?,updated_at=CURRENT_TIMESTAMP WHERE id=? RETURNING id,name,email,created_at,updated_at",
      name.trim(),
      req.user.id,
    );
    sendSuccess(res, 200, updated);
  }),
);
router.delete(
  "/me",
  protect,
  limit(5),
  wrap(async (req, res) => {
    validateBodyObject(req.body, ["password"]);
    const { password } = req.body;
    const user = await get(
      "SELECT password_hash FROM users WHERE id=?",
      req.user.id,
    );
    if (
      !user ||
      typeof password !== "string" ||
      Buffer.byteLength(password) > 72 ||
      !(await bcrypt.compare(password, user.password_hash))
    )
      throw new HttpError(
        403,
        "INVALID_CREDENTIALS",
        "Check your current password.",
      );
    const removed = await get(
      "DELETE FROM users WHERE id=? AND password_hash=? AND NOT EXISTS(SELECT 1 FROM projects WHERE user_id=?) RETURNING id",
      req.user.id,
      user.password_hash,
      req.user.id,
    );
    if (!removed)
      throw new HttpError(
        409,
        "ACCOUNT_NOT_EMPTY",
        "Remove all projects first and verify your password.",
      );
    await logout(req, res);
    sendSuccess(res, 200, { deleted: true });
  }),
);
router.get("/me", protect, (req, res) => sendSuccess(res, 200, req.user));
router.post(
  "/logout",
  protect,
  wrap(async (req, res) => {
    await logout(req, res);
    sendSuccess(res, 200, { loggedOut: true });
  }),
);
router.post(
  "/signup",
  limit(12),
  wrap(async (req, res) => {
    validateBodyObject(req.body, ["name", "email", "password"]);
    const { name, password } = req.body,
      email = address(req.body.email);
    check(
      typeof name === "string" &&
        name.trim() &&
        name.length <= 80 &&
        !/[\x00-\x1f]/.test(name),
      "Enter a name up to 80 characters.",
    );
    strength(password);
    const user = await get(
      "INSERT INTO users(name,email,password_hash) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING RETURNING *",
      name.trim(),
      email,
      await bcrypt.hash(password, 12),
    );
    if (!user)
      throw new HttpError(409, "EMAIL_TAKEN", "Email already registered.");
    sendSuccess(res, 201, await issue(req, res, user), "Account created.");
  }),
);
const dummy = bcrypt.hashSync(random(), 12);
router.post(
  "/login",
  limit(12),
  wrap(async (req, res) => {
    validateBodyObject(req.body, ["email", "password"]);
    const email = address(req.body.email),
      { password } = req.body;
    check(
      typeof password === "string" &&
        password.length &&
        Buffer.byteLength(password) <= 72,
      "Enter a valid password.",
    );
    const user = await get("SELECT * FROM users WHERE email=?", email);
    if (
      !(await bcrypt.compare(password, user?.password_hash || dummy)) ||
      !user
    )
      throw new HttpError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
      );
    sendSuccess(res, 200, await issue(req, res, user));
  }),
);
async function deliver(email, raw) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [email],
      subject: "Reset your ProjectHub password",
      text:
        "Open this link within 20 minutes to set a new password. If you did not request it, ignore this email.\n\n" +
        origin +
        "/reset-password#" +
        raw,
    }),
  });
  if (!response.ok) throw new Error("Delivery rejected");
}
router.post(
  "/forgot-password",
  limit(5),
  wrap(async (req, res) => {
    validateBodyObject(req.body, ["email"]);
    const email = address(req.body.email);
    if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM)
      throw new HttpError(
        503,
        "EMAIL_UNAVAILABLE",
        "Password recovery is unavailable until email delivery is configured.",
      );
    const raw = random(),
      hash = digest(raw);
    const row = await get(
      "INSERT OR REPLACE INTO resets(digest,user_id,expires) SELECT ?,id,? FROM users WHERE email=? RETURNING user_id",
      hash,
      Date.now() + 1200000,
      email,
    );
    if (row)
      deliver(email, raw).catch(async () => {
        console.error("Password recovery mail delivery failed");
        await run("DELETE FROM resets WHERE digest=?", hash).catch(() =>
          console.error("Reset cleanup failed"),
        );
      });
    sendSuccess(res, 202, {
      message: "If registered, check your inbox for a reset link.",
    });
  }),
);
router.post(
  "/reset-password",
  limit(10),
  wrap(async (req, res) => {
    validateBodyObject(req.body, ["token", "password"]);
    const { token, password } = req.body;
    strength(password);
    check(
      typeof token === "string" && /^[0-9a-f]{64}$/.test(token),
      "Invalid or expired link.",
    );
    const hash = await bcrypt.hash(password, 12);
    const changed = await get(
      "UPDATE users SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=(SELECT user_id FROM resets WHERE digest=? AND expires>?) RETURNING id",
      hash,
      digest(token),
      Date.now(),
    );
    check(changed, "Invalid or expired link.");
    await logout(req, res);
    sendSuccess(res, 200, { reset: true });
  }),
);
module.exports = router;
