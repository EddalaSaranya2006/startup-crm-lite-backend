/**
 * Global Express error handling middleware.
 * Intercepts all errors thrown in the application and formats them into a consistent JSON response.
 * 
 * @param {Error} err - The error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const errorHandler = (err, req, res, next) => {
  // Start with a default 500 server error, unless the status is already set to something else (e.g. 400)
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || 'Server error';
  let errors = null;

  // 1. Handle Mongoose ValidationError
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation Error';
    // Extract field-by-field error messages into an array
    errors = Object.values(err.errors).map((val) => val.message);
  }

  // 2. Handle Mongoose CastError (e.g. invalid ObjectId)
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 404;
    message = 'Resource not found';
  }

  // 3. Handle MongoDB Duplicate Key Error (code 11000)
  if (err.code === 11000) {
    statusCode = 409; // Conflict
    // We infer this is an email duplicate based on requirements
    message = 'Email already exists'; 
    errors = Object.keys(err.keyValue);
  }

  // 4. Handle JWT Errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token. Please log in again.';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Your token has expired. Please log in again.';
  }

  // Determine if we should include stack trace
  const isDevelopment = process.env.NODE_ENV !== 'production';

  // Send the formatted error response
  res.status(statusCode).json({
    success: false,
    message,
    errors,
    // Only send the stack trace in development mode
    stack: isDevelopment ? err.stack : undefined,
  });
};

export default errorHandler;
