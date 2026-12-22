const HttpError = require("../utils/httpError");

function notFound(_req, _res, next) {
  next(new HttpError(404, "ROUTE_NOT_FOUND", "API route not found."));
}

module.exports = notFound;
