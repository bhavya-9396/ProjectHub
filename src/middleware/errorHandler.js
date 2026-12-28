function errorHandler(error, _req, res, _next) {
  const isInvalidJson = error.type === "entity.parse.failed";
  let statusCode = error.statusCode || (isInvalidJson ? 400 : 500);
  let code = error.code || "INVALID_REQUEST";
  let message =
    statusCode === 500 ? "An unexpected error occurred." : error.message;

  if (isInvalidJson) {
    code = "INVALID_JSON";
    message = "The request body must contain valid JSON.";
  }

  if (error.code === "SQLITE_CONSTRAINT" && error.message.includes("FOREIGN KEY")) {
    statusCode = 409;
    code = "FOREIGN_KEY_CONSTRAINT";
    message = "The referenced record does not exist.";
  }

  if (statusCode === 500) {
    code = "INTERNAL_SERVER_ERROR";
    console.error("Request failed", error.code || error.name);
  }

  const errorResponse = { code, message };

  if (error.details) {
    errorResponse.details = error.details;
  }

  return res.status(statusCode).json({
    success: false,
    error: errorResponse
  });
}

module.exports = errorHandler;
