const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const fs = require("node:fs"),
  path = require("node:path"),
  { tmpdir } = require("node:os");
const { promisify } = require("node:util");
const dir = fs.mkdtempSync(path.join(tmpdir(), "ph-auth-"));
process.env.AUTH_DB_PATH = path.join(dir, "private.sqlite");
process.env.NODE_ENV = "production";
process.env.APP_ORIGIN = "https://example.org";
delete process.env.RESEND_API_KEY;
const { db, initializeDatabase } = require("../src/config/database");
const { get, run, digest } = require("../src/middleware/session");
const app = require("../src/app");
let server, url;
const nativeFetch = fetch;
before(async () => {
  await initializeDatabase();
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = "http://127.0.0.1:" + server.address().port;
});
after(async () => {
  await promisify(server.close.bind(server))();
  await promisify(db.close.bind(db))();
  fs.unlinkSync(process.env.AUTH_DB_PATH);
  fs.rmdirSync(dir);
});
const email = "test@example.org",
  password = "LongPassword42",
  account = { email, password, name: "Test" };
async function call(
  route,
  status,
  body,
  cookie = "",
  method = body ? "POST" : "GET",
  headers = { "X-ProjectHub": "1" },
) {
  const response = await nativeFetch(url + "/api/" + route, {
    method,
    headers: { cookie, ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  assert.equal(response.status, status, route + " " + response.status);
  assert.equal(json.success, status < 400);
  assert.doesNotMatch(
    JSON.stringify(json),
    /password_hash|digest|LongPassword/,
  );
  const raw = response.headers.getSetCookie().at(-1) || "";
  return { json, cookie: raw.split(";")[0], raw, data: json.data };
}
let first, current, link;
test("private routes require authentication", async () => {
  for (const r of ["tasks", "projects", "auth/me"]) await call(r, 401);
  assert.equal(
    (await fetch(url + "/dashboard", { redirect: "manual" })).status,
    302,
  );
});
test("CSRF missing header and cross-site origin", async () => {
  await call("auth/signup", 403, account, "", "POST", {});
  await call("auth/signup", 403, account, "", "POST", {
    "X-ProjectHub": "1",
    Origin: "https://other.example.org",
  });
});
test("invalid email", () =>
  call("auth/signup", 400, { ...account, email: "bad" }));
test("weak password", () =>
  call("auth/signup", 400, { ...account, password: "short" }));
test("registration and secure production cookie", async () => {
  const r = await call("auth/signup", 201, account);
  first = r.cookie;
  for (const item of ["HttpOnly", "Secure", "SameSite=Lax", "__Host-ph="])
    assert.ok(r.raw.includes(item));
  assert.equal(
    (await call("auth/me", 200, undefined, first)).data.email,
    email,
  );
});
test("bcrypt and hashed session storage", async () => {
  const row = await get("SELECT * FROM users");
  assert.match(row.password_hash, /^\$2[ab]\$12/);
  assert.equal(
    (await get("SELECT digest FROM sessions")).digest,
    digest(first.split("=")[1]),
  );
});
test("duplicate normalized email", () =>
  call("auth/signup", 409, { ...account, email: email.toUpperCase() }));
test("wrong and unknown credentials give identical responses", async () => {
  const a = await call("auth/login", 401, { email, password: "wrong" });
  assert.deepEqual(
    a.json,
    (await call("auth/login", 401, { email: "missing@example.org", password }))
      .json,
  );
});
const login = (pwd = password, cookie = "") =>
  call("auth/login", 200, { email, password: pwd }, cookie);
test("login rotates session and invalidates old cookie", async () => {
  current = (await login(password, first)).cookie;
  assert.notEqual(current, first);
  await call("auth/me", 401, undefined, first);
});
test("private samples and cross-account reads, edits, deletion and reassignment", async () => {
  await call("sample", 200, {}, current);
  await call("sample", 200, {}, current);
  const other = (
    await call("auth/signup", 201, { ...account, email: "other@example.org" })
  ).cookie;
  const p = (await call("projects", 201, { name: "Other" }, other)).data;
  for (const type of ["projects", "tasks"]) {
    const rows = (await call(type, 200, undefined, current)).data;
    assert.equal(rows.length, type === "tasks" ? 2 : 1);
    const route = type + "/" + rows[0].id;
    await call(route, 404, undefined, other);
    await call(route, 404, { description: "private" }, other, "PATCH");
    await call(route, 404, undefined, other, "DELETE");
    if (type === "projects")
      await call("tasks", 404, { project_id: rows[0].id, title: "X" }, other);
    else await call(route, 404, { project_id: p.id }, current, "PATCH");
  }
  assert.equal((await call("tasks", 200, undefined, other)).data.length, 0);
});
test("logout removes cookie and blocks replay", async () => {
  assert.match((await call("auth/logout", 200, {}, current)).raw, /Expires=/);
  await call("projects", 401, undefined, current);
});
test("expired session", async () => {
  current = (await login()).cookie;
  await run("UPDATE sessions SET expires=1");
  await call("auth/me", 401, undefined, current);
});
test("missing provider returns 503", () =>
  call("auth/forgot-password", 503, { email }));
test("reset request, generic reply and hashed token using isolated mail capture", async (t) => {
  process.env.RESEND_API_KEY = "test-only";
  process.env.MAIL_FROM = "sender@example.org";
  const messages = [];
  t.mock.method(globalThis, "fetch", async (endpoint, options) => {
    messages.push(JSON.parse(options.body));
    return { ok: true };
  });
  const r = await call("auth/forgot-password", 202, { email });
  assert.deepEqual(
    r.json,
    (await call("auth/forgot-password", 202, { email: "absent@example.org" }))
      .json,
  );
  assert.equal(messages.length, 1);
  link = messages[0].text.split("#")[1];
  assert.equal((await get("SELECT digest FROM resets")).digest, digest(link));
  assert.ok(!JSON.stringify(r.json).includes(link));
});
const nextPassword = "ChangedPassword49";
const reset = (token, status) =>
  call("auth/reset-password", status, { token, password: nextPassword });
test("expired reset rejection", async () => {
  await run("UPDATE resets SET expires=0");
  await reset(link, 400);
});
test("single-use reset revokes all sessions", async () => {
  current = (await login()).cookie;
  const second = (await login()).cookie;
  await run("UPDATE resets SET expires=?", Date.now() + 60000);
  await reset(link, 200);
  await reset(link, 400);
  for (const c of [current, second]) await call("auth/me", 401, undefined, c);
});
test("old password rejected, updated password accepted", async () => {
  await call("auth/login", 401, { email, password });
  await login(nextPassword);
});
test("login throttling", async () => {
  for (let i = 0; i < 13; i++) {
    const r = await fetch(url + "/api/auth/login", {
      method: "POST",
      headers: { "X-ProjectHub": "1", "content-type": "application/json" },
      body: "{}",
    });
    if (r.status === 429) return;
  }
  assert.fail("Expected 429");
});
