import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Helper function to generate a JWT.
 * 
 * @param {string} userId - The user's ID
 * @returns {string} The signed JWT
 */
export const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { 
    expiresIn: process.env.JWT_EXPIRES_IN || '7d' 
  });
};

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    // Check if email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      // 409 Conflict is appropriate here, but returning the standard error format
      return res.status(409).json({ success: false, message: 'Email already exists' });
    }

    // Create new User document (password hashing is handled by pre-save middleware)
    const user = await User.create({
      name,
      email,
      password
    });

    // Generate JWT
    const token = generateToken(user._id);

    // Return 201 Created (password is automatically omitted by toJSON in User model)
    return res.status(201).json({
      success: true,
      token,
      user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Login user
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user by email, selecting password explicitly since we need it for comparison
    const user = await User.findOne({ email }).select('+password');

    // If not found or password wrong
    // Never expose whether the email was wrong or the password was wrong for security
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check if account is active
    if (user.isActive === false) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    // Generate JWT
    const token = generateToken(user._id);

    // Return 200 with token and user object
    return res.status(200).json({
      success: true,
      token,
      user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get current user profile
 * @route   GET /api/auth/profile
 * @access  Private
 */
export const getProfile = async (req, res, next) => {
  try {
    // User is already attached by protect middleware, so we can just return it
    return res.status(200).json({
      success: true,
      data: req.user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update current user profile
 * @route   PUT /api/auth/profile
 * @access  Private
 */
export const updateProfile = async (req, res, next) => {
  try {
    const { name, oldPassword, newPassword } = req.body;

    // Find the user (need to select password in case they are trying to update it)
    const user = await User.findById(req.user._id).select('+password');

    // Update name if provided (email changes are excluded here as per requirements)
    if (name) {
      user.name = name;
    }

    // If the user wants to update their password
    if (newPassword) {
      // Must provide old password
      if (!oldPassword) {
        return res.status(400).json({ success: false, message: 'Please provide your current password to set a new one' });
      }

      // Validate old password
      if (!(await user.comparePassword(oldPassword))) {
        return res.status(401).json({ success: false, message: 'Invalid current password' });
      }

      // Set new password (will be hashed automatically by pre-save middleware)
      user.password = newPassword;
    }

    // Save the updated user document
    await user.save();

    // Return the updated profile
    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user
    });
  } catch (error) {
    next(error);
  }
};
