const HttpError = require("../utils/httpError");

let resetAt = 0;
let writes = 0;

module.exports = function demo(req, res, next) {
  const samples = req.app.locals.samples;
  if (!samples || !["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  if (Date.now() >= resetAt) {
    resetAt = Date.now() + 60000;
    writes = 0;
  }
  if (++writes > 120) {
    res.set("Retry-After", String(Math.ceil((resetAt - Date.now()) / 1000)));
    return next(new HttpError(429, "RATE_LIMIT", "Demo write limit reached. Try again in a minute."));
  }
  next();
};

module.exports.protect = resource => (req, _res, next, id) => {
  if (["PUT", "PATCH", "DELETE"].includes(req.method) &&
      req.app.locals.samples?.some(row => row.resource === resource && String(row.id) === id)) {
    return next(new HttpError(409, "SAMPLE_READ_ONLY", "Create a demo record to try edits and deletion."));
  }
  next();
};
