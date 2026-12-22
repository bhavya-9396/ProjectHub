const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { once } = require("node:events");
const { promisify } = require("node:util");

const dir = fs.mkdtempSync(path.join(tmpdir(), "projecthub-"));
process.env.DB_PATH = path.join(dir, "test.sqlite");
const { db, initializeDatabase } = require("../src/config/database");
const app = require("../src/app");
const exec = promisify(db.exec.bind(db));
let server;

before(async () => {
  await initializeDatabase();
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
});

after(async () => {
  if (server) await promisify(server.close.bind(server))();
  await promisify(db.close.bind(db))();
  fs.unlinkSync(process.env.DB_PATH);
  fs.rmdirSync(dir);
});

async function request(method, url, status, body, code) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${url}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
  const json = await response.json();
  assert.equal(response.status, status, method + " " + url + " " + JSON.stringify(json));
  assert.equal(json.success, status < 400);
  if (status >= 400) {
    assert.equal(json.error.code, code);
    assert.ok(json.error.message);
    return json.error;
  }
  assert.ok(json.data);
  return json.data;
}

test("health", async () => {
  assert.deepEqual(await request("GET", "health", 200), { status: "ok", service: "ProjectHub API" });
});

test("project CRUD and persistence across connections", async () => {
  const p = await request("POST", "projects", 201, { name: " Demo " });
  assert.equal(p.name, "Demo");
  assert.equal(p.status, "planned");
  const reader = new (require("sqlite3").Database)(process.env.DB_PATH);
  try {
    assert.deepEqual(await promisify(reader.get.bind(reader))("SELECT * FROM projects WHERE id=?", p.id), p);
  } finally {
    await promisify(reader.close.bind(reader))();
  }
  const url = "projects/" + p.id;
  assert.deepEqual(await request("GET", "projects", 200), [p]);
  assert.deepEqual(await request("GET", url, 200), p);
  const fields = { name: "New", description: null, status: "active", due_date: "2028-02-29" };
  const updated = await request("PUT", url, 200, fields);
  assert.deepEqual(updated, { ...p, ...fields, updated_at: updated.updated_at });
  const patched = await request("PATCH", url, 200, { due_date: null });
  assert.equal(patched.due_date, null);
  assert.equal(patched.name, "New");
  assert.deepEqual(await request("DELETE", url, 200), { id: p.id });
  await request("GET", url, 404, undefined, "PROJECT_NOT_FOUND");
});

test("task CRUD, filtering, reassignment and cascade", async () => {
  const a = await request("POST", "projects", 201, { name: "Demo" });
  const b = await request("POST", "projects", 201, { name: "Demo" });
  assert.notEqual(a.id, b.id);
  const input = { project_id: a.id, title: "Review" };
  const task = await request("POST", "tasks", 201, input);
  assert.equal(task.priority, "medium");
  assert.equal(task.status, "todo");
  const url = "tasks/" + task.id;
  assert.deepEqual(await request("GET", url, 200), task);
  assert.deepEqual(await request("GET", "tasks", 200), [task]);
  assert.deepEqual(await request("GET", "tasks?project_id=" + b.id, 200), []);
  const fields = { project_id: b.id, title: "Ship", description: null, due_date: null, priority: "high", status: "done" };
  const updated = await request("PUT", url, 200, fields);
  assert.deepEqual(updated, { ...task, ...fields, updated_at: updated.updated_at });
  assert.equal((await request("PATCH", url, 200, { priority: "low" })).priority, "low");
  await request("DELETE", url, 200);
  await request("DELETE", url, 404, undefined, "TASK_NOT_FOUND");
  const child = await request("POST", "tasks", 201, input);
  await request("DELETE", "projects/" + a.id, 200);
  await request("GET", "tasks/" + child.id, 404, undefined, "TASK_NOT_FOUND");
  await request("POST", "tasks", 404, input, "PROJECT_NOT_FOUND");
  await request("DELETE", "projects/" + b.id, 200);
});

test("SQLite rejects orphan rows directly", async () => {
  await assert.rejects(exec("INSERT INTO tasks(project_id,title) VALUES(-1,'x')"), /FOREIGN KEY/);
});

test("invalid bodies, IDs, dates and query types", async () => {
  for (const body of [{}, [], { name: " " }, { name: 1 }, { name: "a\0b" },
    { name: "x", status: "unknown" }, { name: "x", due_date: "2027-02-29" }, { id: 1 }]) {
    await request("POST", "projects", 400, body, "VALIDATION_ERROR");
  }
  for (const body of [{}, { project_id: "1", title: "x" }, { project_id: 1, title: " " },
    { project_id: 1, title: "x", priority: "urgent" }]) {
    await request("POST", "tasks", 400, body, "VALIDATION_ERROR");
  }
  for (const url of ["tasks/0", "projects/x", "tasks/9007199254740992", "tasks?project_id[]=1"]) {
    await request("GET", url, 400, undefined, "VALIDATION_ERROR");
  }
  for (const url of ["projects/1", "tasks/1"]) {
    await request("PATCH", url, 400, {}, "VALIDATION_ERROR");
    await request("PUT", url, 400, { description: null }, "VALIDATION_ERROR");
  }
  await request("POST", "projects", 400, "{", "INVALID_JSON");
  await request("GET", "unknown", 404, undefined, "ROUTE_NOT_FOUND");
});

test("database errors stay private", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  await exec("PRAGMA query_only=ON");
  try {
    const error = await request("POST", "projects", 500, { name: "x" }, "INTERNAL_SERVER_ERROR");
    assert.equal(error.message, "An unexpected error occurred.");
    assert.equal(log.mock.callCount(), 1);
  } finally {
    await exec("PRAGMA query_only=OFF");
  }
});
