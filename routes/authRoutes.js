import express from 'express';
import { body } from 'express-validator';
import { validate } from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { register, login, getProfile, updateProfile } from '../controllers/authController.js';

const router = express.Router();

/**
 * ==========================================
 * RATE LIMITING COMMENT (Security Requirement)
 * ==========================================
 * In a production environment, express-rate-limit should be applied to 
 * the /login and /register routes below to protect against brute-force 
 * attacks, credential stuffing, and bot signups.
 * Example: router.post('/login', loginLimiter, validate(...), login);
 */

// Validation rules for registration
const registerValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Must be a valid email address')
    .normalizeEmail(), // Sanitizes the email
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
];

// Validation rules for login
const loginValidation = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Must be a valid email address'),
  body('password')
    .notEmpty().withMessage('Password is required')
];

// ==========================================
// Authentication Routes
// ==========================================

// Public routes
router.post('/register', validate(registerValidation), register);
router.post('/login', validate(loginValidation), login);

// Protected routes (require valid JWT Authorization header)
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);

export default router;
