const wrap = require("../utils/asyncHandler");
const { get } = require("../middleware/session");
const { sendSuccess } = require("../utils/responses");
const examples = [
  [
    "Campus store",
    "Launch an online shop for student clubs.",
    "active",
    "Design the product grid",
    "Test checkout totals",
  ],
  [
    "Student portal",
    "Bring course schedules and attendance together.",
    "active",
    "Map course prerequisites",
    "Build attendance view",
  ],
  [
    "Resume analyzer",
    "Compare skills against job descriptions.",
    "planned",
    "Collect fictional resumes",
    "Define matching rules",
  ],
  [
    "Portfolio website",
    "Publish accessible case studies.",
    "completed",
    "Write project summaries",
    "Check keyboard navigation",
  ],
  [
    "Employee directory",
    "Build a searchable team directory.",
    "on_hold",
    "Sketch search filters",
    "Review privacy settings",
  ],
];

module.exports = wrap(async (req, res) => {
  const [name, description, status, ...titles] = examples[0];
  const project = await get(
    "INSERT INTO projects(user_id,name,description,status) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM projects WHERE user_id=?) RETURNING id",
    req.user.id,
    name,
    description,
    status,
    req.user.id,
  );
  if (project)
    await get(
      "INSERT INTO tasks(project_id,title) VALUES (?,?),(?,?)",
      project.id,
      titles[0],
      project.id,
      titles[1],
    );
  sendSuccess(res, 200, { created: !!project });
});
