const mongoose = require("mongoose");

const buyerOrderSchema = new mongoose.Schema({
  buyerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  buyerName: String,
  mobile: String,

  crop: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true
  },
  pricePerUnit: {
    type: Number,
    required: true
  },
  totalAmount: {
    type: Number,
    required: true
  },

  deliveryAddress: {
    district: String,
    city: String,
    addressLine: String
  },

  status: {
    type: String,
    enum: ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"],
    default: "PENDING"
  },

  expectedDelivery: Date

}, { timestamps: true });

module.exports = mongoose.model("BuyerOrder", buyerOrderSchema);
