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
  const tasks = await taskRepository.all(projectId);

  return sendSuccess(res, 200, tasks);
}

async function createTask(req, res) {
  const task = validateTaskInput(req.body, "create");
  const project = await projectRepository.findById(task.project_id);

  if (!project) {
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }

  const id = await taskRepository.create(task);
  const createdTask = await taskRepository.findById(id);

  return sendSuccess(res, 201, createdTask, "Task created.");
}

async function getTask(req, res) {
  const id = parseId(req.params.id);
  const task = await taskRepository.findById(id);

  if (!task) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found.");
  }

  return sendSuccess(res, 200, task);
}

async function replaceTask(req, res) {
  const id = parseId(req.params.id);
  const task = validateTaskInput(req.body, "replace");
  const project = await projectRepository.findById(task.project_id);

  if (!project) {
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }

  const changes = await taskRepository.update(id, task);

  if (changes === 0) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found.");
  }

  return sendSuccess(
    res,
    200,
    await taskRepository.findById(id),
    "Task updated."
  );
}

async function patchTask(req, res) {
  const id = parseId(req.params.id);
  const task = validateTaskInput(req.body, "patch");

  if (task.project_id !== undefined) {
    const project = await projectRepository.findById(task.project_id);

    if (!project) {
      throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
    }
  }

  const changes = await taskRepository.update(id, task);

  if (changes === 0) {
    throw new HttpError(404, "TASK_NOT_FOUND", "Task not found.");
  }

  return sendSuccess(
    res,
    200,
    await taskRepository.findById(id),
    "Task updated."
  );
}

async function deleteTask(req, res) {
  const id = parseId(req.params.id);
  const changes = await taskRepository.remove(id);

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
  replaceTask
};
