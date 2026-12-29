const { promisify } = require("node:util");
const { db } = require("../config/database");
const get = promisify(db.get.bind(db)),
  all = promisify(db.all.bind(db));
const due = {
  overdue: "r.due_date < date('now') AND r.status <> 'done'",
  today: "r.due_date = date('now')",
  upcoming: "r.due_date > date('now')",
  none: "r.due_date IS NULL",
};
async function list(user, kind, filters) {
  const tasks = kind === "tasks";
  const clauses = [tasks ? "p.user_id=?" : "r.user_id=?"],
    params = [user];
  for (const key of ["project_id", "priority", "status"])
    if (filters[key] !== undefined) {
      clauses.push("r." + key + "=?");
      params.push(filters[key]);
    }
  if (filters.search) {
    clauses.push(
      "(instr(lower(r." +
        (tasks ? "title" : "name") +
        "),lower(?))>0 OR instr(lower(r.description),lower(?))>0)",
    );
    params.push(filters.search, filters.search);
  }
  if (filters.due) clauses.push(due[filters.due]);
  const source =
    (tasks ? "tasks r JOIN projects p ON r.project_id=p.id" : "projects r") +
    " WHERE " +
    clauses.join(" AND ");
  const { page, limit } = filters;
  const { total } = await get("SELECT count(*) total FROM " + source, params);
  const data = await all(
    "SELECT r.* FROM " + source + " ORDER BY r.id DESC LIMIT ? OFFSET ?",
    [...params, limit, (page - 1) * limit],
  );
  return {
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
async function dashboard(user) {
  const totals = await get(
    `SELECT count(*) tasks, count(*) FILTER(WHERE r.status='todo') pending,
 count(*) FILTER(WHERE r.status='in_progress') active,count(*) FILTER(WHERE r.status='done') completed,
 count(*) FILTER(WHERE ${due.overdue}) overdue,date('now') today
 FROM tasks r JOIN projects p ON r.project_id=p.id WHERE p.user_id=?`,
    user,
  );
  const projects = await all(
    `SELECT p.id,p.name,count(t.id) total,count(t.id) FILTER(WHERE t.status='done') completed
 FROM projects p LEFT JOIN tasks t ON t.project_id=p.id WHERE p.user_id=? GROUP BY p.id ORDER BY p.id DESC`,
    user,
  );
  return {
    ...totals,
    totalProjects: projects.length,
    projects,
    percent: totals.tasks
      ? Math.round((100 * totals.completed) / totals.tasks)
      : 0,
  };
}
module.exports = { list, dashboard };
