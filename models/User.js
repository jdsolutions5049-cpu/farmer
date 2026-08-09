const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: ""
    },

    mobile: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    password: { type: String, default: "", select: false },

    role: {
      type: String,
      enum: ["farmer", "buyer", "logistics", "admin"],
      required: true
    },

    isVerified: {
      type: Boolean,
      default: false
    },

    language: {
      type: String,
      enum: ["en", "mr"],
      default: "en"
    },

    location: {
      type: String,
      trim: true,
      default: ""
    },

    lastLogin: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("User", userSchema);
