const HttpError = require("../utils/httpError");

function validateBodyObject(body, allowedFields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      "The request body must be a JSON object."
    );
  }

  const unknownFields = Object.keys(body).filter(
    (field) => !allowedFields.includes(field)
  );

  if (unknownFields.length > 0) {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      "The request contains unsupported fields.",
      unknownFields.map((field) => ({
        field,
        message: "This field is not allowed."
      }))
    );
  }
}

function addStringField(data, errors, body, field, options) {
  if (!Object.prototype.hasOwnProperty.call(body, field)) {
    return;
  }

  const value = body[field];

  if (options.nullable && value === null) {
    data[field] = null;
    return;
  }

  if (typeof value !== "string") {
    errors.push({ field, message: "Must be a string." });
    return;
  }

  const normalizedValue = value.trim();

  if (value.includes("\0")) {
    errors.push({ field, message: "Must not contain null characters." });
    return;
  }

  if (options.required && normalizedValue.length === 0) {
    errors.push({ field, message: "Must not be empty." });
    return;
  }

  if (normalizedValue.length > options.maxLength) {
    errors.push({
      field,
      message: `Must be ${options.maxLength} characters or fewer.`
    });
    return;
  }

  data[field] = normalizedValue;
}

function addEnumField(data, errors, body, field, allowedValues) {
  if (!Object.prototype.hasOwnProperty.call(body, field)) {
    return;
  }

  if (!allowedValues.includes(body[field])) {
    errors.push({
      field,
      message: `Must be one of: ${allowedValues.join(", ")}.`
    });
    return;
  }

  data[field] = body[field];
}

function addDateField(data, errors, body, field) {
  if (!Object.prototype.hasOwnProperty.call(body, field)) {
    return;
  }

  const value = body[field];

  if (value === null) {
    data[field] = null;
    return;
  }

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) ||
    new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) !== value
  ) {
    errors.push({
      field,
      message: "Must be a valid date in YYYY-MM-DD format or null."
    });
    return;
  }

  data[field] = value;
}

function addPositiveIntegerField(data, errors, body, field) {
  if (!Object.prototype.hasOwnProperty.call(body, field)) {
    return;
  }

  const value = body[field];

  if (!Number.isSafeInteger(value) || value <= 0) {
    errors.push({ field, message: "Must be a positive integer." });
    return;
  }

  data[field] = value;
}

function finishValidation(errors) {
  if (errors.length > 0) {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      "One or more fields are invalid.",
      errors
    );
  }
}

function requireFields(body, fields, errors) {
  for (const field of fields) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) {
      errors.push({ field, message: "This field is required." });
    }
  }
}

function parseId(value, field = "id") {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new HttpError(400, "VALIDATION_ERROR", `${field} must be a positive integer.`);
  }

  return Number(value);
}

module.exports = {
  addDateField,
  addEnumField,
  addPositiveIntegerField,
  addStringField,
  finishValidation,
  parseId,
  requireFields,
  validateBodyObject
};
