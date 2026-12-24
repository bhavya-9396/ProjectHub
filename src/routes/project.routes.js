const express = require("express");
const projectController = require("../controllers/project.controller");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.param("id", require("../middleware/demo").protect("projects"));

router
  .route("/")
  .get(asyncHandler(projectController.listProjects))
  .post(asyncHandler(projectController.createProject));

router
  .route("/:id")
  .get(asyncHandler(projectController.getProject))
  .put(asyncHandler(projectController.replaceProject))
  .patch(asyncHandler(projectController.patchProject))
  .delete(asyncHandler(projectController.deleteProject));

module.exports = router;
