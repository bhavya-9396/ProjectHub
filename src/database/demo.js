const { promisify } = require("node:util");
const { db } = require("../config/database");

const examples = [
  ["Campus store", "Launch an online shop for student clubs.", "active", "Design the product grid", "Test checkout totals"],
  ["Student portal", "Bring course schedules and attendance together.", "active", "Map course prerequisites", "Build attendance view"],
  ["Resume analyzer", "Compare skills against job descriptions.", "planned", "Collect fictional resumes", "Define matching rules"],
  ["Portfolio website", "Publish accessible case studies.", "completed", "Write project summaries", "Check keyboard navigation"],
  ["Employee directory", "Build a searchable team directory.", "on_hold", "Sketch search filters", "Review privacy settings"]
];

const run = promisify(db.run.bind(db));
const get = promisify(db.get.bind(db));
const all = promisify(db.all.bind(db));

async function seedDemo() {
  await run("BEGIN IMMEDIATE");
  try {
    await run("CREATE TABLE IF NOT EXISTS demo_samples (resource TEXT, id INTEGER, PRIMARY KEY(resource,id))");
    if (!(await get("SELECT 1 FROM demo_samples LIMIT 1"))) {
      for (const [i, [name, description, status, ...titles]] of examples.entries()) {
        const month = "2027-0" + (i + 1);
        const project = await get(
          "INSERT INTO projects(name,description,status,due_date) VALUES(?,?,?,?) RETURNING id",
          [name, description, status, month + "-28"]
        );
        await run("INSERT INTO demo_samples VALUES('projects',?)", project.id);
        for (const [j, title] of titles.entries()) {
          const task = await get(
            "INSERT INTO tasks(project_id,title,description,status,priority,due_date) VALUES(?,?,?,?,?,?) RETURNING id",
            [project.id, title, name + " · " + (j ? "Review with the team." : "Prepare the first draft."),
              status === "completed" ? "done" : status === "active" && !j ? "in_progress" : "todo",
              j ? "medium" : "high", month + (j ? "-21" : "-10")]
          );
          await run("INSERT INTO demo_samples VALUES('tasks',?)", task.id);
        }
      }
    }
    await run("COMMIT");
  } catch (error) {
    await run("ROLLBACK");
    throw error;
  }
  return all("SELECT resource,id FROM demo_samples ORDER BY id");
}

module.exports = seedDemo;
