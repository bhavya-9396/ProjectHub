const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  crypto = require("node:crypto"),
  { spawn } = require("node:child_process");
const live = process.argv.includes("--live"),
  base = live
    ? "https://projecthub-production-d6c80874.up.railway.app"
    : "http://localhost:36815";
const output = live
  ? "docs/ProjectHub – Novatech Internship Task 5/03_Application_Screenshots/"
  : ".qa/check5/";
fs.mkdirSync(output, { recursive: true });
const db = ".qa/" + crypto.randomUUID() + ".sqlite";
let browser,
  child,
  ctx,
  page,
  registered = false;
const email = "review-" + crypto.randomUUID() + "@example.org",
  password = "Example3" + crypto.randomBytes(16).toString("hex");
async function start() {
  child = spawn(process.execPath, ["src/server.js"], {
    env: { ...process.env, PORT: "36815", APP_ORIGIN: base, AUTH_DB_PATH: db },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((resolve, reject) => {
    child.stdout.once("data", resolve);
    child.once("exit", () => reject(Error("server exit")));
  });
}
async function api(path, method = "GET", data) {
  const r = await ctx.request.fetch(base + "/api/" + path, {
    method,
    data,
    headers: { "X-ProjectHub": "1", Origin: base },
  });
  const body = await r.json();
  if (!r.ok())
    throw Error(
      method + " " + path + " " + r.status() + " " + body.error?.code,
    );
  return body.data;
}
async function clean() {
  if (!registered) return;
  await api("auth/login", "POST", { email, password });
  for (const item of await api("projects?limit=50"))
    await api("projects/" + item.id, "DELETE");
  await api("auth/me", "DELETE", { password });
  console.log("Cleaned isolated account");
}
(async () => {
  if (!live) await start();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  ctx = await browser.newContext({ viewport: { width: 1380, height: 940 } });
  page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error" && !e.text().includes("Failed to load resource"))
      errors.push(e.text());
  });
  const click = (sel) => page.locator(sel).first().click(),
    fill = (sel, value) => page.locator(sel).fill(value);
  const wait = (txt) =>
    page
      .getByText(txt, { exact: false })
      .filter({ visible: true })
      .first()
      .waitFor();
  const ready = () => page.locator("#busy").waitFor({ state: "hidden" });
  const shot = async (name, fullPage = false) => {
    console.log(name);
    await page.screenshot({ path: output + name + ".png", fullPage });
  };
  const choose = async (sel, v) => {
    await page.selectOption(sel, v);
    await ready();
  };
  const go = async (route) => {
    await page.goto(base + route);
    await ready();
  };
  await go("/");
  await wait("Make a plan");
  await shot("01-Landing");
  await click('header a[href="/signup"]');
  await page.waitForSelector("#name");
  await shot("03-Signup");
  const creds = async () => {
    await fill("#email", email);
    await fill("#password", password);
    await click("#submit");
  };
  await fill("#name", "Campus Studio");
  await fill("#confirm", password);
  await creds();
  await wait("Account created");
  registered = true;
  await click("#logout");
  await page.waitForSelector("#email");
  await go("/login");
  await shot("02-Login");
  await creds();
  await wait("Create your first project");
  await click("#newProject");
  await click("#save");
  assert.equal(
    await page
      .locator("#fields input[name=name]")
      .evaluate((x) => x.validity.valueMissing),
    true,
  );
  await fill("#fields [name=name]", "   ");
  await click("#save");
  assert.ok(
    await page
      .locator("#fields [name=name]")
      .evaluate((el) => el.validity.patternMismatch),
  );
  await fill("#fields [name=name]", "Invalid date check");
  await fill("#fields [name=due_date]", "12345-01-01");
  await click("#save");
  await page.waitForSelector("#formError:not(:empty)");
  await fill("#fields [name=due_date]", "");
  await fill("#fields [name=name]", "Design week");
  await fill(
    "#fields textarea",
    "Plan the student exhibition and opening night.",
  );
  await page.selectOption("#fields [name=status]", "active");
  await shot("06-Create-project");
  await click("#save");
  await wait("Saved Design week");
  const project = (await api("projects"))[0];
  await click('header a[href="/projects"]');
  await page.locator("#projectList h3").first().waitFor();
  await click('#projectList button:text("Edit")');
  await fill("#fields [name=name]", "Design week exhibition");
  await shot("08-Edit-project");
  await click("#save");
  await wait("Saved Design week exhibition");
  await click('#projectList a:text("View tasks")');
  await wait("No tasks yet");
  await click("#newTask");
  await fill("#fields [name=title]", "Review venue layout");
  await page.selectOption("#fields [name=priority]", "high");
  await fill("#fields [name=due_date]", "2027-01-14");
  await shot("10-Create-task");
  await click("#save");
  await wait("Saved Review venue");
  await click('#taskList button:text("Edit")');
  await page.selectOption("#fields [name=priority]", "medium");
  await fill("#fields [name=due_date]", "2027-01-15");
  await click("#save");
  await wait("Due 2027-01-15");
  await click('#taskList button:text("Mark done")');
  await wait("Reopen");
  if (!live) {
    const exited = require("events").once(child, "exit");
    child.kill();
    await exited;
    await start();
  }
  await page.reload();
  await wait("Reopen");
  await shot("07-Project-details");
  const names = [
    "Invite speakers",
    "Confirm access",
    "Print maps",
    "Review artwork",
    "Review signage",
    "Review captions",
    "Review poster",
    "Review labels",
    "Review lighting",
    "Review sound",
    "Review schedule",
    "Review floor plan",
  ];
  for (const [i, title] of names.entries())
    await api("tasks", "POST", {
      project_id: project.id,
      title,
      status: i === 0 ? "done" : i < 3 ? "in_progress" : "todo",
      priority: i < 3 ? "low" : "high",
      due_date: i === 4 ? "2025-02-14" : "2027-02-15",
      description: "Exhibition preparation",
    });
  for (const name of ["Portfolio refresh", "Student newsletter"])
    await api("projects", "POST", { name, status: "active" });
  await go("/dashboard");
  assert.equal(await page.locator("#stats strong").nth(1).innerText(), "13");
  await shot("04-Dashboard", true);
  await go("/projects");
  await shot("05-Projects");
  await fill("#search", "exhibition");
  await click("#filters button");
  await wait("1 results");
  await click("#clear");
  await wait("3 results");
  await page.route(
    "**/api/tasks?*",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto(base + "/tasks");
  await page.locator("#busy").waitFor({ state: "visible" });
  await ready();
  await shot("09-Tasks");
  await fill("#search", "review");
  await click("#filters button");
  await wait("10 results");
  await shot("11-Search");
  await choose("#status", "todo");
  await wait("9 results");
  await shot("12-Status");
  await choose("#priority", "high");
  await choose("#filter", String(project.id));
  await shot("13-Priority");
  await choose("#limit", "5");
  await click("#next");
  await wait("Page 2 of 2");
  await shot("14-Pagination", true);
  await page.reload();
  await wait("Page 2 of 2");
  await click("#previous");
  await wait("Page 1 of 2");
  await choose("#due", "overdue");
  await wait("1 results");
  await fill("#search", "no-matching-record");
  await click("#filters button");
  await wait("No results");
  await click("#clear");
  await wait("13 results");
  await click('#taskList button:text("Delete")');
  await shot("15-Confirm");
  await click("#keep");
  await click('#taskList button:text("Delete")');
  await click("#remove");
  await wait("12 results");
  await page.setViewportSize({ width: 390, height: 844 });
  await go("/dashboard");
  await shot("17-Mobile", true);
  for (const route of [
    "/dashboard",
    "/projects",
    "/tasks",
    "/profile",
    "/",
    "/api-docs",
  ]) {
    await go(route);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      route + " overflow",
    );
  }
  await page.setViewportSize({ width: 1380, height: 940 });
  await go("/profile");
  await fill("#displayName", "Campus Studio Team");
  await click("#update button");
  await wait("Profile saved");
  await page.screenshot({
    path: output + "16-Profile.png",
    mask: [page.locator("#email")],
  });
  await go("/api-docs");
  await page.selectOption("#operation", { label: "GET /api/dashboard" });
  await click("#send");
  await wait("HTTP 200");
  await shot("19-API");
  await go("/projects");
  await click('#projectList button:text("Delete")');
  await click("#remove");
  await wait("2 results");
  await click("#logout");
  await page.waitForSelector("#email");
  await go("/dashboard");
  assert.ok(page.url().endsWith("/login"));
  await api("auth/login", "POST", { email, password });
  const other = await browser.newContext();
  const h = { "X-ProjectHub": "1" };
  const r = await other.request.post(base + "/api/auth/signup", {
    headers: h,
    data: {
      name: "Other",
      email: crypto.randomUUID() + "@example.org",
      password,
    },
  });
  assert.equal(r.status(), 201);
  try {
    const main = await api("projects");
    const ownerTask = await api("tasks", "POST", {
      project_id: main[0].id,
      title: "Private check",
    });
    for (const target of ["projects/" + main[0].id, "tasks/" + ownerTask.id]) {
      for (const method of ["GET", "PATCH", "DELETE"]) {
        const denied = await other.request.fetch(base + "/api/" + target, {
          method,
          headers: h,
          data: method === "PATCH" ? { description: "Hidden" } : undefined,
        });
        assert.equal(denied.status(), 404);
      }
    }
    assert.equal(
      (
        await (
          await other.request.get(base + "/api/tasks?search=Private")
        ).json()
      ).pagination.total,
      0,
    );
  } finally {
    assert.equal(
      (
        await other.request.delete(base + "/api/auth/me", {
          headers: h,
          data: { password },
        })
      ).status(),
      200,
    );
    await other.close();
  }
  await go("/api/health");
  await wait("ProjectHub API");
  await shot("18-Health");
  assert.deepEqual(errors, []);
  console.log("PASS browser");
})()
  .catch(async (e) => {
    console.log(page?.url(), await page?.locator("#notice").allTextContents());
    console.error(e.message.split("Call log")[0], e.stack.split("\n").at(-1));
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await clean();
    } catch (e) {
      console.log("cleanup", e.message);
      process.exitCode = 1;
    }
    await browser?.close();
    child?.kill();
  });
