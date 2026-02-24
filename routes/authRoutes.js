const express = require("express");
const router = express.Router();

const { upload } = require("../config/cloudinary");
const {
  registerUser,
  loginUser,
  logoutUser,
  refreshToken,
  getMe,
} = require("../controllers/authController");
const { protect } = require("../middlewares/authMiddleware");

// @route   POST /api/auth/register
// @desc    Register a new user (with optional profile image)
router.post("/register", upload.single("profileImage"), registerUser);

// @route   POST /api/auth/login
// @desc    Login user
router.post("/login", loginUser);

// @route   POST /api/auth/logout
// @desc    Logout user
router.post("/logout", protect, logoutUser);

// @route   POST /api/auth/refresh-token
// @desc    Get new access token via refresh token
router.post("/refresh-token", refreshToken);

// @route   GET /api/auth/me
// @desc    Get current logged in user
router.get("/me", protect, getMe);

module.exports = router;
