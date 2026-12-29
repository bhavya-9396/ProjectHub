const $ = (id) => document.getElementById(id);
const statuses = {
  projects: ["planned", "active", "on_hold", "completed", "cancelled"],
  tasks: ["todo", "in_progress", "done"],
};
let projects = [],
  tasks = [],
  index;
const label = (value) =>
  ({ todo: "Pending", done: "Completed" })[value] ||
  value[0].toUpperCase() + value.slice(1).replaceAll("_", " ");
const notify = (text) => {
  $("notice").textContent = text;
};

async function api(path, method = "GET", body) {
  const result = await fetch(path, {
    method,
    cache: "no-store",
    headers: { "X-ProjectHub": "1", "Content-Type": "application/json" },
    body,
  });
  if (result.status === 401) location.replace("/login");
  const json = await result.json();
  return { status: result.status, json };
}

async function request(path, method, data) {
  const { json } = await api(path, method, JSON.stringify(data));
  if (!json.success) {
    const details = json.error.details
      ?.map((d) => d.field + " " + d.message)
      .join(" ");
    throw new Error(details || json.error.message);
  }
  return json.data;
}

function element(tag, text, cls) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}

function action(text, run, cls = "light") {
  const btn = element("button", text, cls);
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      await run();
    } catch (error) {
      notify(error.message);
    } finally {
      btn.disabled = false;
    }
  };
  return btn;
}

const route = location.pathname.toLowerCase().replace(/\/$/, "");
const detail = route.startsWith("/projects/") ? route.split("/")[2] : null;
const kind = route === "/tasks" || detail ? "tasks" : "projects";
const onDashboard = route === "/dashboard";
const browsing = ["/projects", "/tasks"].includes(route) || detail;
let summary,
  revision = 0;
const link = (name, url) => {
  const el = element("a", name);
  el.href = url;
  return el;
};
function progress(project) {
  const box = element("div", null, "progress");
  const pct = project.total
    ? Math.round((100 * project.completed) / project.total)
    : 0;
  const meter = element("progress");
  meter.max = 100;
  meter.value = pct;
  meter.setAttribute("aria-label", "Task completion");
  box.append(
    element(
      "small",
      project.completed + " of " + project.total + " tasks · " + pct + "%",
    ),
    meter,
  );
  return box;
}
function confirmRemove(type, row) {
  const dlg = $("confirm");
  $("removeName").textContent =
    type === "projects"
      ? "Delete “" + row.name + "” and all its tasks?"
      : "Delete “" + row.title + "”?";
  $("removeError").textContent = "";
  $("remove").onclick = async () => {
    $("remove").disabled = true;
    try {
      await request("/api/" + type + "/" + row.id, "DELETE");
      dlg.close();
      if (type === "projects" && detail) {
        location.assign("/projects?deleted");
        return;
      }
      await refresh("Deleted successfully.");
    } catch (e) {
      $("removeError").textContent = e.message;
    } finally {
      $("remove").disabled = false;
    }
  };
  dlg.showModal();
}
function card(type, row) {
  const task = type === "tasks",
    box = element("article", null, task ? "task" : "project"),
    info = element("div");
  const project = projects.find(
    (p) => p.id === (task ? row.project_id : row.id),
  );
  const title = element("h3");
  if (task) title.textContent = row.title;
  else title.append(link(row.name, "/projects/" + row.id));
  const badges = element("div", null, "badges");
  badges.append(element("span", label(row.status), "badge " + row.status));
  if (task)
    badges.append(
      element(
        "span",
        label(row.priority) + " priority",
        "badge " + row.priority,
      ),
    );
  if (row.due_date)
    badges.append(
      element(
        "span",
        "Due " + row.due_date,
        task && row.status !== "done" && row.due_date < summary.today
          ? "late"
          : "date",
      ),
    );
  if (task && project)
    info.append(link(project.name, "/projects/" + project.id));
  info.append(title, badges);
  if (row.description) info.append(element("p", row.description));
  if (!task && project) info.append(progress(project));
  const meta = element("details");
  meta.append(
    element("summary", "Record details"),
    element(
      "p",
      "#" +
        row.id +
        " · Created " +
        row.created_at +
        " UTC · Updated " +
        row.updated_at +
        " UTC",
    ),
  );
  info.append(meta);
  box.append(info);
  const actions = element("div", null, "actions");
  if (!task && !detail)
    actions.append(link("View tasks", "/projects/" + row.id));
  const url = "/api/" + type + "/" + row.id;
  actions.append(action("Edit", async () => edit(type, await request(url))));
  if (task)
    actions.append(
      action(row.status === "done" ? "Reopen" : "Mark done", async () => {
        await request(url, "PATCH", {
          status: row.status === "done" ? "todo" : "done",
        });
        await refresh("Task updated.");
      }),
    );
  actions.append(
    action("Delete", () => confirmRemove(type, row), "light remove"),
  );
  box.append(actions);
  return box;
}
function stats() {
  $("stats").replaceChildren();
  for (const [title, value, path] of [
    ["Projects", summary.totalProjects, "projects"],
    ["All tasks", summary.tasks, "tasks"],
    ["Pending", summary.pending, "tasks?status=todo"],
    ["In progress", summary.active, "tasks?status=in_progress"],
    ["Completed", summary.completed, "tasks?status=done"],
    ["Overdue", summary.overdue, "tasks?due=overdue"],
  ]) {
    const a = link("", "/" + path);
    a.append(element("small", title), element("strong", value));
    $("stats").append(a);
  }
  $("completion").replaceChildren(
    progress({ total: summary.tasks, completed: summary.completed }),
  );
  $("seed").hidden = !!projects.length;
}
const params = new URLSearchParams(location.search);
const filterKeys = [
  "search",
  "status",
  "priority",
  "due",
  "project_id",
  "limit",
];
function setupFilters() {
  $("status").append(...statuses[kind].map((s) => new Option(label(s), s)));
  $("taskOptions").hidden = kind !== "tasks";
  $("filter").hidden = !!detail;
  for (const key of filterKeys) {
    const input = $(key === "project_id" ? "filter" : key);
    if (params.has(key) && key !== "project_id") input.value = params.get(key);
  }
  $("filters").onsubmit = (e) => {
    e.preventDefault();
    navigate(1);
  };
  $("filters").onchange = (e) => {
    if (e.target.tagName === "SELECT") navigate(1);
  };
  $("clear").onclick = () => {
    $("filters").reset();
    navigate(1);
  };
  $("next").onclick = () => navigate(Number(params.get("page") || 1) + 1);
  $("previous").onclick = () => navigate(Number(params.get("page")) - 1);
}
function navigate(page) {
  for (const key of [...params.keys()]) params.delete(key);
  for (const [key, value] of new FormData($("filters"))) {
    if (value && !(key === "project_id" && detail))
      params.set(key, value.trim());
  }
  params.set("page", page);
  history.replaceState(null, "", route + "?" + params);
  refresh();
}
async function results(type, query) {
  const { json } = await api("/api/" + type + "?" + query);
  if (!json.success) throw new Error(json.error.message);
  return json;
}
function show(type, data) {
  const target = $(type === "tasks" ? "taskList" : "projectList");
  target.replaceChildren(...data.map((r) => card(type, r)));
  if (!data.length)
    target.append(
      element(
        "p",
        browsing &&
          [...params.keys()].some((k) => !["limit", "page"].includes(k))
          ? "No results. Try clearing your filters."
          : type === "projects"
            ? "Create your first project to get started."
            : projects.length
              ? "No tasks yet. Add a task to get started."
              : "Create a project before adding tasks.",
        "empty",
      ),
    );
}
async function refresh(message = "") {
  const seq = ++revision;
  $("busy").hidden = false;
  notify("");
  try {
    const data = await request("/api/dashboard");
    if (seq !== revision) return;
    $("retry").hidden = true;
    summary = data;
    projects = summary.projects;
    $("newTask").disabled = !projects.length;
    $("filter").replaceChildren(
      new Option("All projects", ""),
      ...projects.map((p) => new Option(p.name, p.id)),
    );
    $("filter").value = detail || params.get("project_id") || "";
    if (onDashboard) {
      stats();
      const [p, t] = await Promise.all([
        results("projects", "limit=3"),
        results("tasks", "limit=5"),
      ]);
      if (seq !== revision) return;
      show("projects", p.data);
      show("tasks", t.data);
    } else if (browsing) {
      const query = new URLSearchParams(params);
      query.delete("deleted");
      if (detail) {
        if (!/^[1-9]\d*$/.test(detail)) throw new Error("Invalid project ID.");
        const project = await request("/api/projects/" + detail);
        if (seq !== revision) return;
        $("greeting").textContent = project.name;
        $("projectInfo").replaceChildren(card("projects", project));
        query.set("project_id", detail);
      }
      const { data, pagination: p } = await results(kind, query);
      if (seq !== revision) return;
      if (p.page > Math.max(1, p.totalPages)) {
        navigate(Math.max(1, p.totalPages));
        return;
      }
      show(kind, data);
      $("page").textContent =
        "Page " +
        p.page +
        " of " +
        Math.max(1, p.totalPages) +
        " · " +
        p.total +
        " results";
      $("previous").disabled = p.page <= 1;
      $("next").disabled = p.page >= p.totalPages;
    } else if (route === "/api-docs") {
      tasks = (await results("tasks", "limit=1")).data;
    }
    notify(message);
  } catch (err) {
    if (seq !== revision) return;
    notify(err.message);
    $("retry").hidden = false;
    if (browsing)
      $(kind === "tasks" ? "taskList" : "projectList").replaceChildren();
  } finally {
    if (seq === revision) $("busy").hidden = true;
  }
}
function edit(kind, row = {}) {
  const task = kind === "tasks";
  $("formTitle").textContent =
    (row.id ? "Edit " : "Create ") + (task ? "task" : "project");
  $("fields").replaceChildren();
  $("formError").textContent = "";
  function field(name, options, fallback = "") {
    const wrap = element("label", label(name));
    const control = element(
      options ? "select" : name === "description" ? "textarea" : "input",
    );
    if (options)
      for (const item of options)
        control.add(
          typeof item === "string"
            ? new Option(label(item), item)
            : new Option(item.name + " (#" + item.id + ")", item.id),
        );
    if (["name", "title"].includes(name)) control.pattern = ".*\\S.*";
    if (name === "due_date") control.type = "date";
    control.name = name;
    if (["title", "name", "description"].includes(name))
      control.maxLength = { name: 120, title: 160, description: 2000 }[name];
    control.required = !["description", "due_date"].includes(name);
    control.value = row[name] ?? fallback;
    wrap.append(control);
    $("fields").append(wrap);
  }
  if (task)
    field("project_id", projects, $("filter").value || projects.at(-1)?.id);
  field(task ? "title" : "name");
  field("description");
  field("status", statuses[kind], statuses[kind][0]);
  if (task) field("priority", ["low", "medium", "high"], "medium");
  field("due_date");
  $("editForm").onsubmit = async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    if (task) data.project_id = Number(data.project_id);
    data.due_date ||= null;
    data.description ||= null;
    $("save").disabled = true;
    try {
      const result = await request(
        "/api/" + kind + (row.id ? "/" + row.id : ""),
        row.id ? "PUT" : "POST",
        data,
      );
      $("editor").close();
      if (!row.id && browsing) {
        params.set("page", "1");
        history.replaceState(null, "", route + "?" + params);
      }
      await refresh(
        "Saved " + (task ? result.title : result.name) + " · #" + result.id,
      );
    } catch (error) {
      if ($("editor").open) $("formError").textContent = error.message;
      else notify(error.message);
    } finally {
      $("save").disabled = false;
    }
  };
  $("editor").showModal();
}

function configure() {
  const [method, path] = $("operation").value.split(" ");
  const task = path.includes("/tasks");
  const filter = path.includes("?");
  $("paramLabel").hidden = !path.includes(":id");
  $("paramLabel").firstChild.textContent = filter ? "Project ID" : "Record ID";
  $("param").value =
    method === "GET" ? ((task && !filter ? tasks : projects)[0]?.id ?? "") : "";
  $("payloadLabel").hidden = !["POST", "PATCH", "PUT"].includes(method);
  const fields = task
    ? {
        project_id: projects[0]?.id,
        title: "Review homepage",
        priority: "high",
        status: "todo",
      }
    : { name: "Website refresh", status: "active" };
  $("payload").value = JSON.stringify(
    method === "PATCH"
      ? { status: task ? "done" : "completed" }
      : { ...fields, description: null, due_date: null },
    null,
    2,
  );
}

async function send() {
  const [method, path] = $("operation").value.split(" ");
  if (path.includes(":id") && !/^\d+$/.test($("param").value)) {
    $("response").textContent = "Enter a numeric ID for your record.";
    return;
  }
  if (
    method === "DELETE" &&
    !confirm("Delete this record and any related tasks?")
  )
    return;
  const url = path.replace(":id", $("param").value);
  $("send").disabled = true;
  $("response").textContent = "Sending…";
  try {
    const { status, json } = await api(
      url,
      method,
      $("payloadLabel").hidden ? undefined : $("payload").value,
    );
    $("response").textContent =
      method +
      " " +
      url +
      "\nHTTP " +
      status +
      "\n" +
      JSON.stringify(json, null, 2);
    if (method !== "GET" && json.success) await refresh("Workspace refreshed.");
  } catch (error) {
    $("response").textContent = error.message;
  } finally {
    $("send").disabled = false;
  }
}

async function start() {
  const me = await request("/api/auth/me");
  const heading = onDashboard
    ? "Hello, " + me.name
    : detail
      ? "Project details"
      : {
          "/tasks": "Tasks",
          "/projects": "Projects",
          "/profile": "Profile",
          "/api-docs": "API explorer",
        }[route];
  $("greeting").textContent = heading;
  document.title = heading + " | ProjectHub";
  const active = document.querySelector(
    'header a[href="' + (detail ? "/projects" : route) + '"]',
  );
  if (active) active.setAttribute("aria-current", "page");
  $("logout").onclick = async () => {
    try {
      await request("/api/auth/logout", "POST", {});
      location.replace("/login?logout");
    } catch (e) {
      notify(e.message);
    }
  };
  $("retry").onclick = () => location.reload();
  $("keep").onclick = () => $("confirm").close();
  $("seed").onclick = async () => {
    try {
      $("seed").disabled = true;
      await request("/api/sample", "POST", {});
      await refresh("Sample workspace ready.");
    } catch (e) {
      notify(e.message);
    } finally {
      $("seed").disabled = false;
    }
  };
  $("newProject").onclick = () => edit("projects");
  $("newTask").onclick = () => edit("tasks");
  $("cancel").onclick = () => $("editor").close();
  $("newProject").hidden = !(
    onDashboard ||
    route === "/projects" ||
    route === "/tasks"
  );
  $("newTask").hidden = !(onDashboard || kind === "tasks");
  $("projects").hidden = !(onDashboard || route === "/projects");
  $("tasks").hidden = !(onDashboard || kind === "tasks");
  $("overview").hidden = !onDashboard;
  $("explorer").hidden = $("resources").hidden = route !== "/api-docs";
  if (route === "/profile") {
    $("profile").hidden = false;
    $("closeAccount").onsubmit = async (e) => {
      e.preventDefault();
      if (!confirm("Permanently close this empty account?")) return;
      try {
        await request("/api/auth/me", "DELETE", {
          password: $("current").value,
        });
        location.replace("/");
      } catch (error) {
        notify(error.message);
      } finally {
        $("current").value = "";
      }
    };
    $("busy").hidden = true;
    $("email").textContent = me.email;
    $("since").textContent = "Member since " + me.created_at.slice(0, 10);
    $("displayName").value = me.name;
    $("update").onsubmit = async (e) => {
      e.preventDefault();
      const b = e.target.querySelector("button");
      b.disabled = true;
      try {
        const user = await request("/api/auth/me", "PATCH", {
          name: $("displayName").value,
        });
        $("displayName").value = user.name;
        notify("Profile saved.");
      } catch (error) {
        notify(error.message);
      } finally {
        b.disabled = false;
      }
    };
    return;
  }
  if (browsing) {
    $("filters").hidden = $("pager").hidden = false;
    document.querySelectorAll("section .bar").forEach((x) => (x.hidden = true));
    setupFilters();
  }
  await refresh(
    params.has("created")
      ? "Account created. Welcome to ProjectHub."
      : params.has("deleted")
        ? "Project deleted."
        : "",
  );
  if (route !== "/api-docs") return;
  $("origin").textContent = location.origin;
  index = await request("/api");
  const routes = {
    ...index.routes,
    [index.taskFilter]: ["GET"],
    "/api": ["GET"],
  };
  for (const [route, methods] of Object.entries(routes)) {
    for (const method of methods)
      $("operation").add(new Option(method + " " + route));
  }
  $("operation").onchange = configure;
  configure();
  $("send").onclick = send;
  $("invalid").onclick = () => {
    $("operation").value = "GET /api/tasks/:id";
    configure();
    $("param").value = "0";
    send();
  };
  if (location.pathname === "/api-docs") {
    $("explorer").scrollIntoView();
    $("operation").focus({ preventScroll: true });
  }
  const docs = await fetch("/documentation");
  $("reference").textContent = await docs.text();
  const health = await request("/api/health");
  $("health").textContent = "● Service " + health.status;
}
start().catch((error) => {
  $("busy").hidden = true;
  $("retry").hidden = false;
  notify("Unable to load the workspace. " + error.message);
});

window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
