const {
  addDateField,
  addEnumField,
  addPositiveIntegerField,
  addStringField,
  finishValidation,
  requireFields,
  validateBodyObject
} = require("./common");

const fields = [
  "project_id",
  "title",
  "description",
  "status",
  "priority",
  "due_date"
];
const statuses = ["todo", "in_progress", "done"];
const priorities = ["low", "medium", "high"];

function validateTaskInput(body, mode) {
  validateBodyObject(body, fields);

  const errors = [];
  const data = {};

  if (mode === "create") {
    requireFields(body, ["project_id", "title"], errors);
  } else if (mode === "replace") {
    requireFields(body, fields, errors);
  } else if (mode === "patch" && Object.keys(body).length === 0) {
    errors.push({ field: "body", message: "Provide at least one field to update." });
  }

  addPositiveIntegerField(data, errors, body, "project_id");
  addStringField(data, errors, body, "title", {
    required: true,
    nullable: false,
    maxLength: 160
  });
  addStringField(data, errors, body, "description", {
    required: false,
    nullable: true,
    maxLength: 2000
  });
  addEnumField(data, errors, body, "status", statuses);
  addEnumField(data, errors, body, "priority", priorities);
  addDateField(data, errors, body, "due_date");

  finishValidation(errors);
  return data;
}

module.exports = { validateTaskInput };
