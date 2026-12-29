const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { once } = require("node:events");
const { promisify } = require("node:util");

const dir = fs.mkdtempSync(path.join(tmpdir(), "projecthub-"));
process.env.NODE_ENV = "test";
process.env.AUTH_DB_PATH = process.env.DB_PATH = path.join(dir, "test.sqlite");
const { db, initializeDatabase } = require("../src/config/database");
const app = require("../src/app");
const exec = promisify(db.exec.bind(db));
let server, cookie;

before(async () => {
  await initializeDatabase();
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  await request("POST", "auth/signup", 201, {
    name: "Test",
    email: "owner@example.org",
    password: "PassWord2345",
  });
});

after(async () => {
  if (server) await promisify(server.close.bind(server))();
  await promisify(db.close.bind(db))();
  fs.unlinkSync(process.env.DB_PATH);
  fs.rmdirSync(dir);
});

async function request(method, url, status, body, code) {
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/api/${url}`,
    {
      method,
      headers: {
        "X-ProjectHub": "1",
        Cookie: cookie || "",
        "Content-Type": "application/json",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
  );
  if (response.headers.has("set-cookie"))
    cookie = response.headers.getSetCookie().at(-1).split(";")[0];
  const json = await response.json();
  assert.equal(
    response.status,
    status,
    method + " " + url + " " + JSON.stringify(json),
  );
  assert.equal(json.success, status < 400);
  if (status >= 400) {
    assert.equal(json.error.code, code);
    assert.ok(json.error.message);
    return json.error;
  }
  assert.ok(json.data);
  return json.data;
}

test("homepage, discovery links and downloadable Postman collection", async () => {
  const base = "http://127.0.0.1:" + server.address().port;
  const index = await request("GET", "", 200);
  const page = await fetch(base + "/");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type"), /text\/html/);
  const html = await page.text();
  assert.match(html, /ProjectHub/);
  for (const route of ["/api/health", "/api/projects", "/api/tasks"]) {
    assert.ok(
      html.includes(
        route === "/api/health" ? route : "/" + route.split("/").pop(),
      ),
    );
    assert.ok(index.routes[route].includes("GET"));
  }
  for (const resource of ["projects", "tasks"]) {
    assert.deepEqual(index.routes["/api/" + resource], ["GET", "POST"]);
    assert.deepEqual(index.routes["/api/" + resource + "/:id"], [
      "GET",
      "PUT",
      "PATCH",
      "DELETE",
    ]);
  }
  assert.ok(html.includes('href="' + index.postman + '"'));
  const download = await fetch(base + index.postman);
  assert.equal(download.status, 200);
  assert.match(download.headers.get("content-disposition"), /attachment/);
  assert.deepEqual(
    await download.json(),
    require("../postman/ProjectHub.postman_collection.json"),
  );
});

test("health", async () => {
  assert.deepEqual(await request("GET", "health", 200), {
    status: "ok",
    service: "ProjectHub API",
  });
});

test("downloadable documentation, test report and interactive explorer", async () => {
  const base = "http://127.0.0.1:" + server.address().port;
  for (const path of ["/documentation", "/report"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-disposition"), /attachment/);
    assert.match(response.headers.get("content-type"), /markdown/);
    assert.match(await response.text(), /ProjectHub/);
  }
  const page = await fetch(base + "/api-docs", { headers: { cookie } });
  assert.match(await page.text(), /Send request/);
  const zip = await fetch(base + "/assets/ProjectHub-Task-3.zip");
  assert.equal(zip.status, 200);
  assert.match(zip.headers.get("content-disposition"), /attachment/);
  assert.match(zip.headers.get("content-type"), /application\/zip/);
  assert.deepEqual(
    Buffer.from(await zip.arrayBuffer()),
    fs.readFileSync(path.join(__dirname, "../public/ProjectHub-Task-3.zip")),
  );
});

test("project CRUD and persistence across connections", async () => {
  const p = await request("POST", "projects", 201, { name: " Demo " });
  assert.equal(p.name, "Demo");
  assert.equal(p.status, "planned");
  const reader = new (require("sqlite3").Database)(process.env.DB_PATH);
  try {
    assert.deepEqual(
      await promisify(reader.get.bind(reader))(
        "SELECT * FROM projects WHERE id=?",
        p.id,
      ),
      p,
    );
  } finally {
    await promisify(reader.close.bind(reader))();
  }
  const url = "projects/" + p.id;
  assert.deepEqual(await request("GET", "projects", 200), [p]);
  assert.deepEqual(await request("GET", url, 200), p);
  const fields = {
    name: "New",
    description: null,
    status: "active",
    due_date: "2028-02-29",
  };
  const updated = await request("PUT", url, 200, fields);
  assert.deepEqual(updated, {
    ...p,
    ...fields,
    updated_at: updated.updated_at,
  });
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
  const fields = {
    project_id: b.id,
    title: "Ship",
    description: null,
    due_date: null,
    priority: "high",
    status: "done",
  };
  const updated = await request("PUT", url, 200, fields);
  assert.deepEqual(updated, {
    ...task,
    ...fields,
    updated_at: updated.updated_at,
  });
  assert.equal(
    (await request("PATCH", url, 200, { priority: "low" })).priority,
    "low",
  );
  await request("DELETE", url, 200);
  await request("DELETE", url, 404, undefined, "TASK_NOT_FOUND");
  const child = await request("POST", "tasks", 201, input);
  await request("DELETE", "projects/" + a.id, 200);
  await request("GET", "tasks/" + child.id, 404, undefined, "TASK_NOT_FOUND");
  await request("POST", "tasks", 404, input, "PROJECT_NOT_FOUND");
  await request("DELETE", "projects/" + b.id, 200);
});

test("SQLite rejects orphan rows directly", async () => {
  await assert.rejects(
    exec("INSERT INTO tasks(project_id,title) VALUES(-1,'x')"),
    /FOREIGN KEY/,
  );
});

test("invalid bodies, IDs, dates and query types", async () => {
  for (const body of [
    {},
    [],
    { name: " " },
    { name: 1 },
    { name: "a\0b" },
    { name: "x", status: "unknown" },
    { name: "x", due_date: "2027-02-29" },
    { id: 1 },
  ]) {
    await request("POST", "projects", 400, body, "VALIDATION_ERROR");
  }
  for (const body of [
    {},
    { project_id: "1", title: "x" },
    { project_id: 1, title: " " },
    { project_id: 1, title: "x", priority: "urgent" },
  ]) {
    await request("POST", "tasks", 400, body, "VALIDATION_ERROR");
  }
  for (const url of [
    "tasks/0",
    "projects/x",
    "tasks/9007199254740992",
    "tasks?project_id[]=1",
  ]) {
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
    const error = await request(
      "POST",
      "projects",
      500,
      { name: "x" },
      "INTERNAL_SERVER_ERROR",
    );
    assert.equal(error.message, "An unexpected error occurred.");
    assert.equal(log.mock.callCount(), 1);
  } finally {
    await exec("PRAGMA query_only=OFF");
  }
});

test("initialization is repeatable and preserves both tables and foreign keys", async () => {
  const p = await request("POST", "projects", 201, { name: "Persistence" });
  const task = await request("POST", "tasks", 201, {
    project_id: p.id,
    title: "Keep",
  });
  await initializeDatabase();
  const get = promisify(db.get.bind(db));
  assert.equal((await get("PRAGMA foreign_keys")).foreign_keys, 1);
  assert.deepEqual(await request("GET", "projects/" + p.id, 200), p);
  assert.deepEqual(await request("GET", "tasks/" + task.id, 200), task);
  await request("DELETE", "projects/" + p.id, 200);
});

test("valid JSON scalars are validation errors", async () => {
  for (const raw of ["null", "false", "123", '"text"']) {
    await request("POST", "projects", 400, raw, "VALIDATION_ERROR");
  }
});

test("missing records reject reads, replacements, patches and deletes", async () => {
  const p = await request("POST", "projects", 201, { name: "Parent" });
  const project = {
    name: "Missing",
    description: null,
    status: "planned",
    due_date: null,
  };
  const task = {
    project_id: p.id,
    title: "Missing",
    description: null,
    status: "todo",
    priority: "low",
    due_date: null,
  };
  for (const [url, fields, code] of [
    ["projects/99999", project, "PROJECT_NOT_FOUND"],
    ["tasks/99999", task, "TASK_NOT_FOUND"],
  ]) {
    for (const method of ["GET", "DELETE", "PATCH", "PUT"]) {
      await request(
        method,
        url,
        404,
        ["PATCH", "PUT"].includes(method) ? fields : undefined,
        code,
      );
    }
  }
  await request("DELETE", "projects/" + p.id, 200);
});

test("failed reassignment preserves task and cascade only deletes matching children", async () => {
  const a = await request("POST", "projects", 201, { name: "A" });
  const b = await request("POST", "projects", 201, { name: "B" });
  const create = (project_id) =>
    request("POST", "tasks", 201, { project_id, title: "Check" });
  await create(a.id);
  await create(a.id);
  const keep = await create(b.id);
  await request("DELETE", "projects/" + a.id, 200);
  await request(
    "PATCH",
    "tasks/" + keep.id,
    404,
    { project_id: a.id, title: "Changed" },
    "PROJECT_NOT_FOUND",
  );
  assert.deepEqual(await request("GET", "tasks", 200), [keep]);
  await request("DELETE", "projects/" + b.id, 200);
});

test("concurrent project updates return each request's own saved values", async () => {
  const p = await request("POST", "projects", 201, { name: "Start" });
  const url = "projects/" + p.id;
  const names = Array.from({ length: 12 }, (_, i) => "Version " + i);
  const results = await Promise.all(
    names.map((name) => request("PATCH", url, 200, { name })),
  );
  await request("DELETE", url, 200);
  assert.deepEqual(
    results.map((row) => row.name),
    names,
  );
});

test("concurrent task updates return each saved title", async () => {
  const p = await request("POST", "projects", 201, { name: "Parent" });
  const task = await request("POST", "tasks", 201, {
    project_id: p.id,
    title: "Start",
  });
  const titles = Array.from({ length: 12 }, (_, i) => "Title " + i);
  const results = await Promise.all(
    titles.map((title) => request("PATCH", "tasks/" + task.id, 200, { title })),
  );
  await request("DELETE", "projects/" + p.id, 200);
  assert.deepEqual(
    results.map((row) => row.title),
    titles,
  );
});

test("foreign key conflict during a write returns 409", async () => {
  const p = await request("POST", "projects", 201, { name: "Parent" });
  // Simulate the parent disappearing after the controller's existence check.
  await exec(`CREATE TEMP TRIGGER remove_parent BEFORE INSERT ON tasks
    BEGIN DELETE FROM projects WHERE id = NEW.project_id; END;`);
  try {
    await request(
      "POST",
      "tasks",
      409,
      { project_id: p.id, title: "Conflict" },
      "FOREIGN_KEY_CONSTRAINT",
    );
  } finally {
    await exec("DROP TRIGGER remove_parent");
    await request("DELETE", "projects/" + p.id, 200);
  }
});

async function listing(path) {
  const response = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/" + path,
    { headers: { cookie } },
  );
  assert.equal(response.status, 200);
  return response.json();
}
test("profile change and name validation", async () => {
  await request("PATCH", "auth/me", 400, { name: " " }, "VALIDATION_ERROR");
  await request(
    "PATCH",
    "auth/me",
    400,
    { name: "Safe", id: 4 },
    "VALIDATION_ERROR",
  );
  await request("PATCH", "auth/me", 200, { name: "New name" });
  assert.equal((await request("GET", "auth/me", 200)).name, "New name");
});
test("invalid paging, filters and unexpected keys", async () => {
  for (const query of [
    "page=0",
    "limit=51",
    "page=-1",
    "page=2.2",
    "limit=0",
    "page=1&page=2",
    "search[]=x",
    "due=late",
    "status=bad",
    "priority=other",
    "user_id=2",
  ]) {
    await request("GET", "tasks?" + query, 400, undefined, "VALIDATION_ERROR");
  }
  await request(
    "GET",
    "projects?priority=low",
    400,
    undefined,
    "VALIDATION_ERROR",
  );
});
test("project names, descriptions, literal wildcards, paging and status", async () => {
  const ids = [];
  for (let i = 0; i < 13; i++)
    ids.push(
      (
        await request("POST", "projects", 201, {
          name: "Alpha " + i,
          description: i === 0 ? "100% Review" : null,
          status: i === 0 ? "active" : "planned",
        })
      ).id,
    );
  const first = await listing("projects?search=ALPHA");
  assert.equal(first.data.length, 10);
  assert.deepEqual(first.pagination, {
    total: 13,
    page: 1,
    limit: 10,
    totalPages: 2,
  });
  const second = await listing("projects?search=alpha&page=2");
  assert.deepEqual(
    [...first.data, ...second.data].map((p) => p.id),
    ids.slice().reverse(),
  );
  assert.equal(
    (await listing("projects?search=%25&status=active")).data[0].id,
    ids[0],
  );
  assert.equal((await listing("projects?search=review")).pagination.total, 1);
  for (const id of ids) await request("DELETE", "projects/" + id, 200);
});
test("task filters and dashboard totals after edits and cascade", async () => {
  const p = await request("POST", "projects", 201, { name: "Main" });
  for (let i = 0; i < 12; i++)
    await request("POST", "tasks", 201, {
      project_id: p.id,
      title: "Plan " + i,
      description: "Research",
      priority: i < 10 ? "high" : "low",
      status: i === 11 ? "in_progress" : "todo",
      due_date: "2020-01-01",
    });
  const url =
    "tasks?project_id=" +
    p.id +
    "&priority=high&status=todo&due=overdue&search=PLAN&limit=5";
  const a = await listing(url),
    b = await listing(url + "&page=2");
  assert.equal(a.pagination.total, 10);
  assert.equal(new Set([...a.data, ...b.data].map((x) => x.id)).size, 10);
  assert.equal((await listing("tasks?search=research")).pagination.total, 12);
  assert.equal((await listing("tasks?search=unmatched")).pagination.total, 0);
  await request("PATCH", "tasks/" + a.data[0].id, 200, {
    priority: "medium",
    status: "done",
    due_date: null,
  });
  const stats = await request("GET", "dashboard", 200);
  assert.deepEqual(
    [
      stats.totalProjects,
      stats.tasks,
      stats.active,
      stats.pending,
      stats.completed,
      stats.overdue,
      stats.percent,
    ],
    [1, 12, 1, 10, 1, 11, 8],
  );
  assert.equal(
    (await listing("tasks?priority=medium&due=none")).pagination.total,
    1,
  );
  assert.equal((await listing("tasks?due=overdue")).pagination.total, 11);
  const old = cookie;
  cookie = ""; // A second independent browser must not rotate the first session.
  await request("POST", "auth/signup", 201, {
    name: "Second",
    email: "test-second@example.org",
    password: "AnotherTest43",
  });
  assert.equal((await listing(url)).pagination.total, 0);
  assert.equal((await listing("projects?search=Main")).pagination.total, 0);
  assert.equal((await request("GET", "dashboard", 200)).totalProjects, 0);
  await request(
    "DELETE",
    "auth/me",
    403,
    { password: "wrong" },
    "INVALID_CREDENTIALS",
  );
  await request("DELETE", "auth/me", 200, { password: "AnotherTest43" });
  cookie = old;
  await request("DELETE", "projects/" + p.id, 200);
  assert.equal((await request("GET", "dashboard", 200)).tasks, 0);
});
test("protected pages and browser 404", async () => {
  const base = "http://127.0.0.1:" + server.address().port;
  for (const path of ["/projects/4", "/profile", "/tasks", "/dashboard"]) {
    assert.equal(
      (await fetch(base + path, { redirect: "manual" })).status,
      302,
    );
    assert.equal(
      (await fetch(base + path, { headers: { cookie } })).status,
      200,
    );
  }
  assert.equal((await fetch(base + "/missing-page")).status, 404);
});
