const $ = (id) => document.getElementById(id);
const statuses = {
  projects: ["planned", "active", "on_hold", "completed", "cancelled"],
  tasks: ["todo", "in_progress", "done"],
};
let projects = [],
  tasks = [],
  index;
const label = (value) => value.replaceAll("_", " ");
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
      alert(error.message);
    } finally {
      btn.disabled = false;
    }
  };
  return btn;
}

function card(kind, row) {
  const task = kind === "tasks";
  const article = element("article", null, task ? "task" : "");
  const info = element("div");
  const parent = task
    ? projects.find((p) => p.id === row.project_id)?.name
    : "";

  info.append(
    element(
      "small",
      (task ? "TASK" : "PROJECT") +
        " · #" +
        row.id +
        (task ? " · " + parent : ""),
    ),
    element("h3", task ? row.title : row.name),
    element("p", row.description),
    element(
      "span",
      [label(row.status), row.priority, row.due_date]
        .filter(Boolean)
        .join(" · "),
    ),
  );
  article.append(info);
  const actions = element("div", null, "actions");
  const url = "/api/" + kind + "/" + row.id;
  if (!task)
    actions.append(
      action("View tasks", () => {
        $("filter").value = row.id;
        renderTasks();
        $("tasks").scrollIntoView();
      }),
    );
  {
    actions.append(action("Edit", async () => edit(kind, await request(url))));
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
      action(
        "Delete",
        async () => {
          if (
            !confirm(
              task
                ? "Delete this task?"
                : "Delete this project and all its tasks?",
            )
          )
            return;
          await request(url, "DELETE");
          await refresh("Deleted record #" + row.id);
        },
        "light remove",
      ),
    );
  }
  if (actions.childElementCount) article.append(actions);
  return article;
}

function renderTasks() {
  const id = Number($("filter").value);
  const rows = tasks.filter((t) => !id || t.project_id === id);
  $("taskCount").textContent = rows.length;
  $("taskList").replaceChildren(
    ...rows
      .slice()
      .reverse()
      .map((t) => card("tasks", t)),
  );
  if (!rows.length)
    $("taskList").textContent = "No tasks yet. Create one for this project.";
}

async function refresh(message = "") {
  const filter = $("filter").value;
  [projects, tasks] = await Promise.all([
    request("/api/projects"),
    request("/api/tasks"),
  ]);
  $("projectCount").textContent = projects.length;
  $("projectList").replaceChildren(
    ...projects
      .slice()
      .reverse()
      .map((p) => card("projects", p)),
  );
  $("seed").hidden = !!projects.length;
  $("newTask").disabled = !projects.length;
  if (!projects.length)
    $("projectList").textContent = "Create your first project.";
  $("filter").replaceChildren(
    new Option("All projects", ""),
    ...projects.map((p) => new Option(p.name, p.id)),
  );
  if (projects.some((p) => String(p.id) === filter)) $("filter").value = filter;
  renderTasks();
  notify(message);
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
    if (name === "due_date") control.type = "date";
    control.name = name;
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
      $("filter").value = task ? result.project_id : "";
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
  $("origin").textContent = location.origin;
  index = await request("/api");
  const me = await request("/api/auth/me");
  $("greeting").textContent = "Hello, " + me.name;
  $("logout").onclick = async () => {
    try {
      await request("/api/auth/logout", "POST", {});
      location.replace("/login?logout");
    } catch (e) {
      notify(e.message);
    }
  };
  $("seed").onclick = async () => {
    try {
      await request("/api/sample", "POST", {});
      await refresh("Sample workspace ready.");
    } catch (e) {
      notify(e.message);
    }
  };
  await refresh(
    location.search === "?created"
      ? "Account created. Welcome to ProjectHub."
      : "",
  );
  if (["/tasks", "/projects"].includes(location.pathname))
    $(location.pathname.slice(1)).scrollIntoView();
  $("filter").onchange = renderTasks;
  $("newProject").onclick = () => edit("projects");
  $("newTask").onclick = () => edit("tasks");
  $("cancel").onclick = () => $("editor").close();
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
start().catch((error) =>
  notify("Unable to load the workspace. " + error.message),
);

window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
