const SellRequest = require("../models/SellRequest");
const MandiPrice = require("../models/MandiPrice");

const trimText = (value, maxLength = 200) =>
  String(value || "").trim().slice(0, maxLength);

const escapeRegex = value =>
  String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getUserLocation = user => {
  const fallback = {
    district: "Pune",
    state: "Maharashtra",
    mandi: "Pune APMC"
  };

  if (user?.location && typeof user.location === "object") {
    return {
      district: user.location.district || fallback.district,
      state: user.location.state || fallback.state,
      mandi: user.location.mandi || fallback.mandi
    };
  }

  if (typeof user?.location === "string" && user.location.trim()) {
    return {
      ...fallback,
      district: user.location.trim()
    };
  }

  return fallback;
};

const buildPickupAddress = (rawAddress, location) => {
  const address = rawAddress && typeof rawAddress === "object" ? rawAddress : {};
  const latitude = Number(address.latitude);
  const longitude = Number(address.longitude);

  return {
    addressLine: trimText(address.addressLine, 500),
    village: trimText(address.village, 120),
    taluka: trimText(address.taluka, 120),
    district: trimText(address.district, 120) || location.district,
    state: trimText(address.state, 120) || location.state,
    pincode: trimText(address.pincode, 20),
    landmark: trimText(address.landmark, 200),
    latitude: Number.isFinite(latitude) ? latitude : undefined,
    longitude: Number.isFinite(longitude) ? longitude : undefined,
    source: address.source === "current_location" ? "current_location" : "manual"
  };
};

exports.sellCrop = async (req, res) => {
  try {
    const { crop, quantity, pickupAddress } = req.body;

    if (!crop || !quantity || quantity <= 0) {
      return res.status(400).json({
        message: "Invalid crop or quantity"
      });
    }

    const user = req.session.user;
    const location = getUserLocation(user);
    const address = buildPickupAddress(pickupAddress, location);

    if (!address.addressLine) {
      return res.status(400).json({
        message: req.__ ? req.__("pickup_address_required") : "Pickup address is required"
      });
    }

    // Pickup addresses must be authorized through the browser's current
    // location. Do not accept manually typed or fabricated addresses.
    if (
      address.source !== "current_location" ||
      !Number.isFinite(address.latitude) ||
      !Number.isFinite(address.longitude) ||
      address.latitude < -90 || address.latitude > 90 ||
      address.longitude < -180 || address.longitude > 180
    ) {
      return res.status(400).json({
        message: "Please authorize your current location before submitting"
      });
    }

    const cropRegex = new RegExp(`^${escapeRegex(crop)}$`, "i");
    const priceRecord = await MandiPrice.findOne({
      crop: { $regex: cropRegex },
      district: location.district
    })
      .sort({ createdAt: -1 })
      .lean();

    const jdPricePerQuintal = priceRecord
      ? priceRecord.jdPrice ?? (priceRecord.modalPrice || 0) + 15
      : 0;
    const jdPrice = jdPricePerQuintal / 100;
    const qty = Number(quantity) || 0;
    const totalAmount = jdPrice * qty;

    await SellRequest.create({
      farmerId: user.id,
      farmerName: user.name || "Farmer",
      mobile: user.mobile || "",
      crop,
      quantity: qty,
      unit: "kg",
      district: location.district,
      mandi: location.mandi,
      pickupAddress: address,
      jdPrice,
      totalAmount,
      status: "REQUESTED"
    });

    res.json({
      message: "Sell request sent to JD Mart"
    });
  } catch (err) {
    console.error("Sell crop error:", err);
    res.status(500).json({
      message: "Failed to submit sell request"
    });
  }
};
