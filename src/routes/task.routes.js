const express = require("express");
const taskController = require("../controllers/task.controller");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.param("id", require("../middleware/demo").protect("tasks"));

router
  .route("/")
  .get(asyncHandler(taskController.listTasks))
  .post(asyncHandler(taskController.createTask));

router
  .route("/:id")
  .get(asyncHandler(taskController.getTask))
  .put(asyncHandler(taskController.replaceTask))
  .patch(asyncHandler(taskController.patchTask))
  .delete(asyncHandler(taskController.deleteTask));

module.exports = router;
