const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema({
  mobile: {
    type: String,
    required: true
  },

  otp: {
    type: String,
    required: true
  },

  attempts: {
    type: Number,
    default: 0
  },

  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 } // TTL index
  }
});

module.exports = mongoose.model("Otp", otpSchema);
