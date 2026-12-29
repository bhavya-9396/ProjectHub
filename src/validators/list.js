const { parseId } = require("./common");
const HttpError = require("../utils/httpError");
const statuses = {
  projects: ["planned", "active", "on_hold", "completed", "cancelled"],
  tasks: ["todo", "in_progress", "done"],
};
function validateList(query, kind) {
  const keys = [
    "page",
    "limit",
    "search",
    "status",
    ...(kind === "tasks" ? ["priority", "project_id", "due"] : []),
  ];
  const invalid = (field) => {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      "Invalid query parameter: " + field,
    );
  };
  for (const [key, value] of Object.entries(query)) {
    if (
      !keys.includes(key) ||
      typeof value !== "string" ||
      value.includes("\0")
    )
      invalid(key);
  }
  const page = parseId(query.page ?? "1", "page"),
    limit = parseId(query.limit ?? "10", "limit");
  if (page > 1000000) invalid("page");
  if (limit > 50) invalid("limit");
  if (query.search?.length > 150) invalid("search");
  for (const [key, values] of Object.entries({
    status: statuses[kind],
    priority: ["high", "medium", "low"],
    due: ["overdue", "today", "upcoming", "none"],
  })) {
    if (query[key] !== undefined && !values.includes(query[key])) invalid(key);
  }
  return {
    ...query,
    page,
    limit,
    search: query.search?.trim(),
    project_id:
      query.project_id === undefined
        ? undefined
        : parseId(query.project_id, "project_id"),
  };
}
module.exports = validateList;
