const logger = require('../utils/logger');

/**
 * Global error handler middleware.
 * Catches all errors passed via next(err).
 */
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal Server Error';

  logger.error(`${req.method} ${req.path} - ${statusCode}: ${message}`);

  if (process.env.NODE_ENV === 'development') {
    return res.status(statusCode).json({
      success: false,
      error: message,
      stack: err.stack,
    });
  }

  res.status(statusCode).json({ success: false, error: message });
}

/**
 * 404 handler for unmatched routes.
 */
function notFoundHandler(req, res) {
  res.status(404).json({ success: false, error: `Route not found: ${req.method} ${req.path}` });
}

module.exports = { errorHandler, notFoundHandler };
