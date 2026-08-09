const mongoose = require("mongoose");

const mandiPriceSchema = new mongoose.Schema(
  {
    crop: String,
    mandi: String,
    district: String,

    minPrice: Number,
    maxPrice: Number,
    modalPrice: Number,

    jdPrice: Number, // 🔥 JD Mart price (modal + 15)

    date: {
      type: String, // YYYY-MM-DD
      index: true
    },

    source: {
      type: String,
      default: "Agmarknet"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("MandiPrice", mandiPriceSchema);
