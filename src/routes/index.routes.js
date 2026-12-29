const express = require("express");
const path = require("node:path");

const router = express.Router();
const root = path.resolve(__dirname, "../..");
const collection = process.env.RAILWAY_ENVIRONMENT
  ? "Railway.postman_collection.json"
  : "ProjectHub.postman_collection.json";

router.get(
  ["/", "/login", "/signup", "/forgot-password", "/reset-password"],
  (req, res) => {
    if (req.user && ["/login", "/signup"].includes(req.path))
      return res.redirect("/dashboard");
    res.sendFile(path.join(root, "public", "welcome.html"));
  },
);
router.get("/api-docs", (req, res, next) => {
  if (req.user) return next();
  res.sendFile(path.join(root, "public", "welcome.html"));
});
router.get(
  [
    "/dashboard",
    "/profile",
    "/projects/:id",
    "/projects",
    "/tasks",
    "/api-docs",
  ],
  require("../middleware/session").protect,
  (_req, res) => {
    res.sendFile(path.join(root, "public", "index.html"));
  },
);

router.get("/documentation", (_req, res) =>
  res.download(path.join(root, "API_DOCUMENTATION.md")),
);
router.get("/report", (_req, res) =>
  res.download(path.join(root, "TEST_REPORT.md")),
);

router.get("/postman", (_req, res) => {
  res.download(path.join(root, "postman", collection));
});

router.get("/api", (_req, res) => {
  res.json({
    success: true,
    data: {
      service: "ProjectHub API",
      revision: process.env.RAILWAY_GIT_COMMIT_SHA || process.env.APP_REVISION,
      documentation: "/api-docs",
      download: "/documentation",
      report: "/report",
      authentication: [
        "signup",
        "login",
        "logout",
        "me",
        "forgot-password",
        "reset-password",
      ].map((name) => "/api/auth/" + name),
      postman: "/postman",
      routes: {
        "/api/dashboard": ["GET"],
        "/api/health": ["GET"],
        "/api/projects": ["GET", "POST"],
        "/api/projects/:id": ["GET", "PUT", "PATCH", "DELETE"],
        "/api/tasks": ["GET", "POST"],
        "/api/tasks/:id": ["GET", "PUT", "PATCH", "DELETE"],
      },
      taskFilter: "/api/tasks?project_id=:id",
    },
  });
});

module.exports = router;
