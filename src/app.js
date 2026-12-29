const express = require("express");
const indexRoutes = require("./routes/index.routes");
const healthRoutes = require("./routes/health.routes");
const projectRoutes = require("./routes/project.routes");
const taskRoutes = require("./routes/task.routes");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");

const app = express();

app.set("query parser", "simple");
const session = require("./middleware/session");
if (session.production) app.set("trust proxy", 1);
app.use(require("helmet")({ referrerPolicy: { policy: "no-referrer" } }));
app.use(require("cookie-parser")());
app.use(express.json({ strict: false, limit: "16kb" }));
app.get("/assets/index.html", session.load, session.protect, (_req, res) =>
  res.redirect("/dashboard"),
);
app.use(
  "/assets",
  express.static(require("node:path").join(__dirname, "../public"), {
    index: false,
    setHeaders(res, file) {
      if (file.endsWith(".zip")) res.attachment("ProjectHub-Task-3.zip");
    },
  }),
);
app.use(session.load);
app.use("/api/auth", require("./routes/auth.routes"));
app.post("/api/sample", session.protect, require("./database/demo"));
app.get(
  "/api/dashboard",
  session.protect,
  require("./utils/asyncHandler")(async (req, res) => {
    res.json({
      success: true,
      data: await require("./repositories/workspace").dashboard(req.user.id),
    });
  }),
);
app.use(indexRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/projects", session.protect, projectRoutes);
app.use("/api/tasks", session.protect, taskRoutes);
app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) =>
  res
    .status(404)
    .sendFile(require("path").join(__dirname, "../public/404.html")),
);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
