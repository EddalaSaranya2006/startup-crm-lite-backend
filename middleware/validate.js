import { validationResult } from 'express-validator';

/**
 * Validation middleware to evaluate express-validator rules.
 * 
 * @param {Array} validations - Array of express-validator rules
 * @returns {Function} Express middleware function
 */
export const validate = (validations) => {
  return async (req, res, next) => {
    // Run all validations
    await Promise.all(validations.map((validation) => validation.run(req)));

    // Collect errors
    const errors = validationResult(req);
    
    if (errors.isEmpty()) {
      return next();
    }

    // Format errors: [{ field, message }]
    const formattedErrors = errors.array().map(err => ({
      field: err.path,
      message: err.msg
    }));

    // Return 400 Bad Request with the structured errors
    return res.status(400).json({
      success: false,
      errors: formattedErrors
    });
  };
};
