const express = require("express");
const router = express.Router();

const { upload } = require("../config/cloudinary");
const {
  getAllUsers,
  getSingleUser,
  updateProfile,
  deleteUser,
  restoreUser,
} = require("../controllers/userController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");

// @route   GET /api/users
// @desc    Get all users (admin, with pagination + search)
router.get("/", protect, authorize("admin"), getAllUsers);

// @route   GET /api/users/:id
// @desc    Get single user (own profile || admin)
router.get("/:id", protect, getSingleUser);

// @route   PUT /api/users/profile
// @desc    Update own profile (with optional image)
router.put("/profile", protect, upload.single("profileImage"), updateProfile);

// @route   DELETE /api/users/:id
// @desc    Soft delete a user (admin only)
router.delete("/:id", protect, authorize("admin"), deleteUser);

// @route   PUT /api/users/:id/restore
// @desc    Restore soft-deleted user (admin only)
router.put("/:id/restore", protect, authorize("admin"), restoreUser);

module.exports = router;
