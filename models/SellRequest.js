const mongoose = require("mongoose");

const sellRequestSchema = new mongoose.Schema({
  farmerId: mongoose.Schema.Types.ObjectId,
  farmerName: String,
  mobile: String,

  crop: String,
  quantity: Number,
  unit: {
    type: String,
    default: "kg"
  },

  district: String,
  mandi: String,
  pickupAddress: {
    addressLine: String,
    village: String,
    taluka: String,
    district: String,
    state: String,
    pincode: String,
    landmark: String,
    latitude: Number,
    longitude: Number,
    source: {
      type: String,
      enum: ["manual", "current_location", ""],
      default: ""
    }
  },
  jdPrice: Number,
  totalAmount: Number,

  buyer: {
    type: String,
    default: "JD Mart"
  },

  status: {
    type: String,
    enum: ["REQUESTED", "APPROVED", "PICKED", "PAID", "REJECTED"],
    default: "REQUESTED"
  }
}, { timestamps: true });

module.exports = mongoose.model("SellRequest", sellRequestSchema);
