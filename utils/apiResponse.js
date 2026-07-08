/**
 * Sends a consistent success response.
 * 
 * @param {Object} res - Express response object
 * @param {any} data - The data payload to send
 * @param {string} message - A descriptive success message
 * @param {number} statusCode - HTTP status code (default: 200)
 */
export const successResponse = (res, data, message, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

/**
 * Sends a consistent error response.
 * 
 * @param {Object} res - Express response object
 * @param {string} message - A descriptive error message
 * @param {number} statusCode - HTTP status code (default: 500)
 * @param {any} errors - Additional error details (default: null)
 */
export const errorResponse = (res, message, statusCode = 500, errors = null) => {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
};

/**
 * Sends a consistent paginated success response.
 * 
 * @param {Object} res - Express response object
 * @param {Array} data - The paginated data array
 * @param {number} total - Total number of items
 * @param {number} page - Current page number
 * @param {number} limit - Items per page limit
 */
export const paginatedResponse = (res, data, total, page, limit) => {
  return res.status(200).json({
    success: true,
    data,
    pagination: {
      total,
      page: Number(page),
      limit: Number(limit),
      pages: Math.ceil(total / limit),
    },
  });
};
