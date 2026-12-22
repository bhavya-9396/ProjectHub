const projectRepository = require("../repositories/project.repository");
const HttpError = require("../utils/httpError");
const { sendSuccess } = require("../utils/responses");
const { parseId } = require("../validators/common");
const { validateProjectInput } = require("../validators/project.validator");

async function listProjects(_req, res) {
  const projects = await projectRepository.all();
  return sendSuccess(res, 200, projects);
}

async function createProject(req, res) {
  const project = validateProjectInput(req.body, "create");
  const id = await projectRepository.create(project);
  const createdProject = await projectRepository.findById(id);

  return sendSuccess(res, 201, createdProject, "Project created.");
}

async function getProject(req, res) {
  const id = parseId(req.params.id);
  const project = await projectRepository.findById(id);

  if (!project) {
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }

  return sendSuccess(res, 200, project);
}

async function replaceProject(req, res) {
  const id = parseId(req.params.id);
  const project = validateProjectInput(req.body, "replace");
  const changes = await projectRepository.update(id, project);

  if (changes === 0) {
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }

  return sendSuccess(
    res,
    200,
    await projectRepository.findById(id),
    "Project updated."
  );
}

async function patchProject(req, res) {
  const id = parseId(req.params.id);
  const project = validateProjectInput(req.body, "patch");
  const changes = await projectRepository.update(id, project);

  if (changes === 0) {
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }

  return sendSuccess(
    res,
    200,
    await projectRepository.findById(id),
    "Project updated."
  );
}

async function deleteProject(req, res) {
  const id = parseId(req.params.id);
  const changes = await projectRepository.remove(id);

  if (changes === 0) {
    throw new HttpError(404, "PROJECT_NOT_FOUND", "Project not found.");
  }

  return sendSuccess(res, 200, { id }, "Project and its tasks deleted.");
}

module.exports = {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  patchProject,
  replaceProject
};
