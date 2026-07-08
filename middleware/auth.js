import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Protect middleware to secure API routes.
 * Ensures the user is authenticated via a valid JWT in the Authorization header.
 */
export const protect = async (req, res, next) => {
  try {
    let token;

    // Check if the Authorization header exists and starts with 'Bearer'
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      // Extract the token
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'No token provided, access denied' 
      });
    }

    try {
      // Verify the token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Find the user associated with the token (excluding the password)
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return res.status(401).json({ 
          success: false, 
          message: 'User belonging to this token no longer exists' 
        });
      }

      // Attach the user to the request object so subsequent handlers can access it
      req.user = user;
      next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({ 
          success: false, 
          message: 'Token has expired, please login again' 
        });
      }
      return res.status(401).json({ 
        success: false, 
        message: 'Token is invalid' 
      });
    }
  } catch (error) {
    next(error);
  }
};
