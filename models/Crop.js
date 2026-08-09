const mongoose = require("mongoose");

const cropSchema = new mongoose.Schema(
  {
    key: { type: String, trim: true, unique: true, sparse: true },
    name: { type: String, required: true, trim: true },
    displayName: { type: String, trim: true },
    category: { type: String, required: true, trim: true },
    image: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Crop", cropSchema);
