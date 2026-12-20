/**
 * Central Express error handler.
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 400, message: 'Invalid JSON payload' });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ code: 400, message: messages.join('; ') });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ code: 400, message: `Invalid ${err.path}: ${err.value}` });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({ code: 409, message: `Duplicate value for ${field}` });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    code: statusCode,
    message: statusCode === 500 ? 'Internal server error' : err.message,
  });
}

module.exports = errorHandler;
