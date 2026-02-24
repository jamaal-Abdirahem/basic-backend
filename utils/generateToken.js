const jwt = require("jsonwebtoken");
const crypto = require("crypto");

// ─── Generate Access Token ────────────────────────────────────────────────────
const generateAccessToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || "7d",
  });
};

// ─── Generate Refresh Token ───────────────────────────────────────────────────
const generateRefreshToken = () => {
  return crypto.randomBytes(40).toString("hex");
};

// ─── Send Token Response (Cookie + JSON) ─────────────────────────────────────
const sendTokenResponse = (user, statusCode, res, message = "Success") => {
  const accessToken = generateAccessToken(user._id);
  const refreshToken = generateRefreshToken();

  // Cookie options
  const cookieOptions = {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  };

  // Remove sensitive fields
  const userResponse = {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    profileImage: user.profileImage,
    createdAt: user.createdAt,
  };

  res
    .status(statusCode)
    .cookie("accessToken", accessToken, cookieOptions)
    .cookie("refreshToken", refreshToken, {
      ...cookieOptions,
      expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    })
    .json({
      success: true,
      message,
      data: {
        user: userResponse,
        accessToken,
      },
    });

  // Return refresh token to be saved to DB
  return refreshToken;
};

module.exports = { generateAccessToken, generateRefreshToken, sendTokenResponse };
