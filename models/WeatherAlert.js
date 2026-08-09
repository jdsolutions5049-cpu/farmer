const mongoose = require("mongoose");

const weatherAlertSchema = new mongoose.Schema({
  district: {
    type: String,
    required: true
  },
  alertType: {
    type: String,
    enum: ["HEATWAVE", "HEAVY_RAIN", "STORM", "FROST", "GENERAL"],
    required: true
  },
  message: {
    type: String,
    required: true
  },
  severity: {
    type: String,
    enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
    default: "MEDIUM"
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Admin"
  }
}, { timestamps: true });

module.exports = mongoose.model("WeatherAlert", weatherAlertSchema);
