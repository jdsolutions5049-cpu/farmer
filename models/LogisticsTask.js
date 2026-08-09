const mongoose = require("mongoose");

const logisticsTaskSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ["PICKUP", "DELIVERY"],
    required: true
  },
  partnerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  // If PICKUP, link to SellRequest
  sellRequestId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "SellRequest"
  },
  // If DELIVERY, link to BuyerOrder
  buyerOrderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "BuyerOrder"
  },
  
  // Specific Logistics Status
  // Pickup: ASSIGNED -> REACHED_LOCATION -> PICKED_UP
  // Delivery: ASSIGNED -> OUT_FOR_DELIVERY -> DELIVERED
  status: {
    type: String,
    enum: [
      "ASSIGNED", 
      "REACHED_LOCATION", 
      "PICKED_UP", 
      "OUT_FOR_DELIVERY", 
      "DELIVERED",
      "CANCELLED"
    ],
    default: "ASSIGNED"
  },
  
  location: {
    type: String,
    required: true
  },
  
  scheduledTime: {
    type: Date,
    default: Date.now
  },
  
  completedAt: Date,
  
  notes: String

}, { timestamps: true });

module.exports = mongoose.model("LogisticsTask", logisticsTaskSchema);
