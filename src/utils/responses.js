function sendSuccess(res, statusCode, data, message) {
  const response = { success: true, data };

  if (message) {
    response.message = message;
  }

  return res.status(statusCode).json(response);
}

module.exports = { sendSuccess };
