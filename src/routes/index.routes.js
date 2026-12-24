const express = require("express");
const path = require("node:path");

const router = express.Router();
const root = path.resolve(__dirname, "../..");
const collection = "ProjectHub.postman_collection.json";

router.get(["/", "/api-docs"], (_req, res) => {
  res.sendFile(path.join(root, "public", "index.html"));
});

router.get("/documentation", (_req, res) => res.download(path.join(root, "API_DOCUMENTATION.md")));
router.get("/report", (_req, res) => res.download(path.join(root, "TEST_REPORT.md")));

router.get("/postman", (_req, res) => {
  res.download(path.join(root, "postman", collection));
});

router.get("/api", (_req, res) => {
  res.json({
    success: true,
    data: {
      service: "ProjectHub API",
      documentation: "/api-docs",
      download: "/documentation",
      report: "/report",
      samples: _req.app.locals.samples || [],
      postman: "/postman",
      routes: {
        "/api/health": ["GET"],
        "/api/projects": ["GET", "POST"],
        "/api/projects/:id": ["GET", "PUT", "PATCH", "DELETE"],
        "/api/tasks": ["GET", "POST"],
        "/api/tasks/:id": ["GET", "PUT", "PATCH", "DELETE"]
      },
      taskFilter: "/api/tasks?project_id=:id"
    }
  });
});

module.exports = router;
