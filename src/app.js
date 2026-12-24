const express = require("express");
const indexRoutes = require("./routes/index.routes");
const healthRoutes = require("./routes/health.routes");
const projectRoutes = require("./routes/project.routes");
const taskRoutes = require("./routes/task.routes");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");

const app = express();

app.use(express.json({ strict: false, limit: "16kb" }));
app.use("/assets", express.static(require("node:path").join(__dirname, "../public"), {
  setHeaders(res, file) {
    if (file.endsWith(".zip")) res.attachment("ProjectHub-Task-3.zip");
  }
}));
app.use("/api", require("./middleware/demo"));
app.use(indexRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
