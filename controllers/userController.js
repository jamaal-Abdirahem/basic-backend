const User = require("../models/User");
const { cloudinary } = require("../config/cloudinary");

// ─── Get All Users (Admin) ────────────────────────────────────────────────────
/**
 * @desc    Get all users with pagination and filtering
 * @route   GET /api/users
 * @access  Admin
 */
const getAllUsers = async (req, res, next) => {
  try {
    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Search/filter
    const filter = {};
    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: "i" } },
        { email: { $regex: req.query.search, $options: "i" } },
      ];
    }
    if (req.query.role) {
      filter.role = req.query.role;
    }

    // Sort
    const sortBy = req.query.sortBy || "createdAt";
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;
    const sort = { [sortBy]: sortOrder };

    const [users, total] = await Promise.all([
      User.find(filter).sort(sort).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      success: true,
      message: "Users fetched successfully.",
      data: {
        users,
        pagination: {
          total,
          page,
          limit,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Single User ──────────────────────────────────────────────────────────
/**
 * @desc    Get a single user by ID
 * @route   GET /api/users/:id
 * @access  Private (own profile) or Admin
 */
const getSingleUser = async (req, res, next) => {
  try {
    // Users can only view their own profile, admins can view any
    if (req.user.role !== "admin" && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this profile.",
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "User fetched successfully.",
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Update Profile ───────────────────────────────────────────────────────────
/**
 * @desc    Update own user profile (name, email, password, profile image)
 * @route   PUT /api/users/profile
 * @access  Private
 */
const updateProfile = async (req, res, next) => {
  try {
    const { name, email, currentPassword, newPassword } = req.body;
    const userId = req.user._id;

    // Build update object
    const updateFields = {};
    if (name) updateFields.name = name;
    if (email) updateFields.email = email;

    // Handle password update
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: "Please provide your current password to update it.",
        });
      }

      const userWithPassword = await User.findById(userId).select("+password");
      const isMatch = await userWithPassword.comparePassword(currentPassword);

      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: "Current password is incorrect.",
        });
      }

      userWithPassword.password = newPassword;
      await userWithPassword.save(); // triggers pre-save hash
    }

    // Handle profile image update
    if (req.file) {
      // Delete old image from Cloudinary if it exists
      const currentUser = await User.findById(userId);
      if (currentUser.profileImage?.public_id) {
        await cloudinary.uploader.destroy(currentUser.profileImage.public_id);
      }

      updateFields.profileImage = {
        public_id: req.file.filename,
        url: req.file.path,
      };
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updateFields },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Delete User (Admin — Soft Delete) ───────────────────────────────────────
/**
 * @desc    Soft delete a user (admin only)
 * @route   DELETE /api/users/:id
 * @access  Admin
 */
const deleteUser = async (req, res, next) => {
  try {
    // Prevent admin from deleting themselves
    if (req.user._id.toString() === req.params.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account.",
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Soft delete: mark as deleted instead of removing
    user.isDeleted = true;
    user.deletedAt = new Date();
    await user.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      message: "User deleted successfully.",
      data: {},
    });
  } catch (error) {
    next(error);
  }
};

// ─── Restore User (Admin) ─────────────────────────────────────────────────────
/**
 * @desc    Restore a soft-deleted user (admin only)
 * @route   PUT /api/users/:id/restore
 * @access  Admin
 */
const restoreUser = async (req, res, next) => {
  try {
    // Must bypass soft-delete query filter to find deleted users
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, isDeleted: true },
      { isDeleted: false, deletedAt: null },
      { new: true }
    ).setOptions({ skipFilter: true });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Deleted user not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "User restored successfully.",
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllUsers,
  getSingleUser,
  updateProfile,
  deleteUser,
  restoreUser,
};
