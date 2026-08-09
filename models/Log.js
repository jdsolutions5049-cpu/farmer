const mongoose = require("mongoose");

const logSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true
  },
  performedBy: {
    type: String, // Admin name or User ID
    required: true
  },
  role: {
    type: String,
    enum: ["admin", "farmer", "buyer", "system"],
    required: true
  },
  details: {
    type: String,
    default: ""
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed // For storing extra data like IDs, previous values
  }
}, { timestamps: true });

module.exports = mongoose.model("Log", logSchema);
