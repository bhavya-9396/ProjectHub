const {
  addDateField,
  addEnumField,
  addStringField,
  finishValidation,
  requireFields,
  validateBodyObject
} = require("./common");

const fields = ["name", "description", "status", "due_date"];
const statuses = ["planned", "active", "on_hold", "completed", "cancelled"];

function validateProjectInput(body, mode) {
  validateBodyObject(body, fields);

  const errors = [];
  const data = {};

  if (mode === "create") {
    requireFields(body, ["name"], errors);
  } else if (mode === "replace") {
    requireFields(body, fields, errors);
  } else if (mode === "patch" && Object.keys(body).length === 0) {
    errors.push({ field: "body", message: "Provide at least one field to update." });
  }

  addStringField(data, errors, body, "name", {
    required: true,
    nullable: false,
    maxLength: 120
  });
  addStringField(data, errors, body, "description", {
    required: false,
    nullable: true,
    maxLength: 2000
  });
  addEnumField(data, errors, body, "status", statuses);
  addDateField(data, errors, body, "due_date");

  finishValidation(errors);
  return data;
}

module.exports = { validateProjectInput };
