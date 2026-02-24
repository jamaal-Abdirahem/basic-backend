const User = require("../models/User");
const { cloudinary } = require("../config/cloudinary");
const { sendTokenResponse } = require("../utils/generateToken");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

// ─── Register User ────────────────────────────────────────────────────────────
/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
const registerUser = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    // Handle profile image upload
    let profileImage = {
      public_id: null,
      url: "https://res.cloudinary.com/demo/image/upload/v1/sample",
    };

    if (req.file) {
      profileImage = {
        public_id: req.file.filename,
        url: req.file.path,
      };
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: role || "user",
      profileImage,
    });

    sendTokenResponse(user, 201, res, "Account created successfully.");
  } catch (error) {
    next(error);
  }
};

// ─── Login User ───────────────────────────────────────────────────────────────
/**
 * @desc    Login user and return token
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide both email and password.",
      });
    }

    // Get user with password field
    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Check password
    const isPasswordMatch = await user.comparePassword(password);
    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Save refresh token to DB
    const refreshToken = sendTokenResponse(user, 200, res, "Logged in successfully.");
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });
  } catch (error) {
    next(error);
  }
};

// ─── Logout User ──────────────────────────────────────────────────────────────
/**
 * @desc    Logout user (clear cookies + invalidate refresh token)
 * @route   POST /api/auth/logout
 * @access  Private
 */
const logoutUser = async (req, res, next) => {
  try {
    // Clear refresh token from DB
    if (req.user) {
      await User.findByIdAndUpdate(req.user._id, { refreshToken: null });
    }

    // Clear cookies
    const cookieOptions = {
      httpOnly: true,
      expires: new Date(0),
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    };

    res
      .status(200)
      .cookie("accessToken", "", cookieOptions)
      .cookie("refreshToken", "", cookieOptions)
      .json({
        success: true,
        message: "Logged out successfully.",
        data: {},
      });
  } catch (error) {
    next(error);
  }
};

// ─── Refresh Token ────────────────────────────────────────────────────────────
/**
 * @desc    Generate new access token using refresh token
 * @route   POST /api/auth/refresh-token
 * @access  Public
 */
const refreshToken = async (req, res, next) => {
  try {
    const incomingRefreshToken = req.cookies?.refreshToken || req.body.refreshToken;

    if (!incomingRefreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token not provided.",
      });
    }

    // Find user with this refresh token
    const user = await User.findOne({ refreshToken: incomingRefreshToken }).select(
      "+refreshToken"
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token. Please log in again.",
      });
    }

    // Generate new access token
    sendTokenResponse(user, 200, res, "Token refreshed successfully.");
  } catch (error) {
    next(error);
  }
};

// ─── Get Current User ─────────────────────────────────────────────────────────
/**
 * @desc    Get currently logged in user
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    res.status(200).json({
      success: true,
      message: "User profile fetched successfully.",
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { registerUser, loginUser, logoutUser, refreshToken, getMe };
