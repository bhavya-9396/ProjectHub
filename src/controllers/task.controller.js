const projectRepository = require("../repositories/project.repository");
const taskRepository = require("../repositories/task.repository");
const HttpError = require("../utils/httpError");
const { sendSuccess } = require("../utils/responses");
const { parseId } = require("../validators/common");
const { validateTaskInput } = require("../validators/task.validator");

async function listTasks(req, res) {
  const projectId =
    req.query.project_id === undefined
      ? undefined
      : parseId(req.query.project_id, "project_id");
  const tasks = await taskRepository.all(req.user.id, projectId);

  return sendSuccess(res, 200, tasks);
}

async function createTask(req, res) {
  const task = validateTaskInput(req.body, "create");
  const project = await projectRepository.findById(
    req.user.id,
    task.project_id,
  );

  if (!project) {
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }

  const createdTask = await taskRepository.create(req.user.id, task);

  if (!createdTask)
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  return sendSuccess(res, 201, createdTask, "Task created.");
}

async function getTask(req, res) {
  const id = parseId(req.params.id);
  const task = await taskRepository.findById(req.user.id, id);

  if (!task) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found.");
  }

  return sendSuccess(res, 200, task);
}

async function replaceTask(req, res) {
  const id = parseId(req.params.id);
  const task = validateTaskInput(req.body, "replace");
  const project = await projectRepository.findById(
    req.user.id,
    task.project_id,
  );

  if (!project) {
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }

  const updated = await taskRepository.update(req.user.id, id, task);

  if (!updated) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found.");
  }

  return sendSuccess(res, 200, updated, "Task updated.");
}

async function patchTask(req, res) {
  const id = parseId(req.params.id);
  const task = validateTaskInput(req.body, "patch");

  if (task.project_id !== undefined) {
    const project = await projectRepository.findById(
      req.user.id,
      task.project_id,
    );

    if (!project) {
      throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
    }
  }

  const updated = await taskRepository.update(req.user.id, id, task);

  if (!updated) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found.");
  }

  return sendSuccess(res, 200, updated, "Task updated.");
}

async function deleteTask(req, res) {
  const id = parseId(req.params.id);
  const changes = await taskRepository.remove(req.user.id, id);

  if (changes === 0) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found.");
  }

  return sendSuccess(res, 200, { id }, "Task deleted.");
}

module.exports = {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  patchTask,
  replaceTask,
};
