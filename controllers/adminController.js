const bcrypt = require("bcryptjs");

const Admin = require("../models/Admin");
const User = require("../models/User");
const SellRequest = require("../models/SellRequest");
const MandiPrice = require("../models/MandiPrice");
const Log = require("../models/Log");
const WeatherAlert = require("../models/WeatherAlert");
const Crop = require("../models/Crop");
const crops = require("../config/crops");

async function logAction(action, performedBy, role, details, metadata = {}) {
  try {
    await Log.create({ action, performedBy, role, details, metadata });
  } catch (err) {
    console.error("Logging failed:", err);
  }
}

exports.renderLogin = (req, res) => {
  if (req.session.admin) {
    return res.redirect("/admin/dashboard");
  }

  res.render("admin/login");
};

exports.login = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const { password } = req.body;

    const admin = await Admin.findOne({ email });
    if (!admin || !admin.isActive) {
      return res.render("admin/login", {
        error: "Invalid credentials or inactive account"
      });
    }

    const match = await bcrypt.compare(password, admin.password);
    if (!match) {
      return res.render("admin/login", { error: "Invalid credentials" });
    }

    req.session.admin = {
      id: admin._id,
      name: admin.name,
      role: admin.role
    };

    await logAction("LOGIN", admin.name, "admin", "Admin logged in");
    res.redirect("/admin/dashboard");
  } catch (err) {
    console.error(err);
    res.render("admin/login", { error: "Server error" });
  }
};

exports.renderDashboard = async (req, res, next) => {
  try {
    const totalFarmers = await User.countDocuments({ role: "farmer" });
    const pendingSellRequests = await SellRequest.countDocuments({
      status: "REQUESTED"
    });

    const recentSellRequests = await SellRequest.find()
      .sort({ createdAt: -1 })
      .limit(10);

    const farmerSupply = await SellRequest.aggregate([
      { $match: { status: { $in: ["PICKED", "PAID"] } } },
      { $group: { _id: "$crop", total: { $sum: "$quantity" } } }
    ]);

    const inventory = {};
    farmerSupply.forEach(item => {
      inventory[item._id] = (inventory[item._id] || 0) + item.total;
    });

    crops.forEach(c => {
      if (inventory[c.crop] === undefined) {
        inventory[c.crop] = 0;
      }
    });

    const inventoryEntries = Object.entries(inventory).sort(
      (a, b) => b[1] - a[1]
    );

    const rawPrices = await MandiPrice.find()
      .sort({ createdAt: -1 })
      .limit(20);
    const prices = rawPrices.map(p => ({
      _id: p._id,
      crop: p.crop,
      district: p.district,
      price: p.modalPrice,
      date: p.date
    }));

    const activeAlerts = await WeatherAlert.find()
      .sort({ createdAt: -1 })
      .limit(5);
    const recentLogs = await Log.find().sort({ createdAt: -1 }).limit(20);
    const recentUsers = await User.find().sort({ createdAt: -1 }).limit(20);
    const cropOverrides = await Crop.find().lean();
    const overrideMap = new Map(cropOverrides.map(crop => [crop.key || crop.name, crop]));
    const cropCatalog = crops
      .map(crop => overrideMap.get(crop.crop) || {
        key: crop.crop, name: crop.crop, displayName: crop.displayName || crop.crop,
        category: "Built-in", image: crop.image, isActive: true, isBuiltIn: true
      })
      .filter(crop => crop.isActive !== false);
    const builtInNames = new Set(crops.map(crop => crop.crop));
    cropOverrides.forEach(crop => {
      if (crop.isActive !== false && !builtInNames.has(crop.key || crop.name)) cropCatalog.push(crop);
    });
    const latestCropPrices = await MandiPrice.aggregate([
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$crop", record: { $first: "$$ROOT" } } }
    ]);
    const priceMap = new Map(latestCropPrices.map(item => [item._id, item.record]));
    const managedCrops = cropCatalog.map(crop => ({ ...crop, key: crop.key || crop.name, price: priceMap.get(crop.name) || null }));

    res.render("admin/dashboard", {
      admin: req.session.admin,
      stats: {
        totalFarmers,
        pendingSellRequests
      },
      recentSellRequests,
      inventory,
      inventoryEntries,
      prices,
      activeAlerts,
      recentLogs,
      recentUsers,
      managedCrops
    });
  } catch (err) {
    console.error("Dashboard Error:", err);
    next(err);
  }
};

exports.updateSellRequestStatus = async (req, res) => {
  try {
    const { status } = req.body;
    await SellRequest.findByIdAndUpdate(req.params.id, { status });
    await logAction(
      "UPDATE_STATUS",
      req.session.admin.name,
      "admin",
      `Updated SellRequest ${req.params.id} to ${status}`
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};

exports.toggleUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (user) {
      user.isVerified = !user.isVerified;
      await user.save();
      await logAction(
        "TOGGLE_USER",
        req.session.admin.name,
        "admin",
        `Toggled user ${user.mobile} verification to ${user.isVerified}`
      );
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
};

exports.updatePrice = async (req, res) => {
  try {
    const { price } = req.body;
    const modalPrice = Number(price);
    if (!Number.isFinite(modalPrice) || modalPrice <= 0) {
      return res.status(400).json({ success: false, message: "Enter a valid price greater than zero" });
    }
    const updated = await MandiPrice.findByIdAndUpdate(req.params.id, {
      modalPrice,
      jdPrice: modalPrice + 15
    });
    if (!updated) return res.status(404).json({ success: false, message: "Price record not found" });
    await logAction(
      "UPDATE_PRICE",
      req.session.admin.name,
      "admin",
      `Overrode price for ${req.params.id} to ${modalPrice}`
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to update price" });
  }
};

exports.createCrop = async (req, res) => {
  try {
    const { name, displayName, category, district, mandi, minPrice, maxPrice, modalPrice, imageData } = req.body;
    const cropName = String(name || "").trim();
    const price = Number(modalPrice);
    const minimum = Number(minPrice);
    const maximum = Number(maxPrice);

    if (!cropName || !category || !district || !mandi || !imageData) {
      return res.status(400).json({ success: false, message: "Please complete all required crop fields" });
    }
    if (!/^data:image\/(jpeg|png|webp);base64,/i.test(imageData)) {
      return res.status(400).json({ success: false, message: "Please upload a JPG, PNG, or WebP image" });
    }
    if (![price, minimum, maximum].every(value => Number.isFinite(value) && value >= 0) || price <= 0) {
      return res.status(400).json({ success: false, message: "Please enter valid crop prices" });
    }
    if (minimum > maximum || price < minimum || price > maximum) {
      return res.status(400).json({ success: false, message: "Modal price must be between minimum and maximum price" });
    }

    const exists = await Crop.findOne({ name: { $regex: `^${cropName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } });
    const builtInExists = crops.some(crop => crop.crop.toLowerCase() === cropName.toLowerCase());
    if (exists || builtInExists) return res.status(409).json({ success: false, message: "This crop already exists; use Edit instead" });

    const crop = await Crop.create({
      key: cropName,
      name: cropName,
      displayName: String(displayName || cropName).trim(),
      category: String(category).trim(),
      image: imageData,
      createdBy: req.session.admin.id
    });
    const today = new Date().toISOString().slice(0, 10);
    await MandiPrice.create({
      crop: cropName,
      mandi: String(mandi).trim(),
      district: String(district).trim(),
      minPrice: minimum,
      maxPrice: maximum,
      modalPrice: price,
      jdPrice: price + 15,
      date: today,
      source: "Admin"
    });
    await logAction("CREATE_CROP", req.session.admin.name, "admin", `Added ${cropName} to ${district} / ${mandi}`, { cropId: crop._id });
    res.json({ success: true });
  } catch (err) {
    console.error("Create crop error:", err);
    const duplicate = err && err.code === 11000;
    res.status(duplicate ? 409 : 500).json({ success: false, message: duplicate ? "This crop already exists" : "Failed to add crop" });
  }
};

exports.updateCrop = async (req, res) => {
  try {
    const { key, name, displayName, category, district, mandi, minPrice, maxPrice, modalPrice, imageData } = req.body;
    const originalKey = String(key || "").trim();
    const cropName = String(name || "").trim();
    const minimum = Number(minPrice), maximum = Number(maxPrice), price = Number(modalPrice);
    if (!originalKey || !cropName || !category || !district || !mandi) return res.status(400).json({ success: false, message: "Please complete all required fields" });
    if (![minimum, maximum, price].every(value => Number.isFinite(value) && value >= 0) || price <= 0 || minimum > maximum || price < minimum || price > maximum) {
      return res.status(400).json({ success: false, message: "Enter valid prices; mandi price must be between min and max" });
    }
    if (imageData && !/^data:image\/(jpeg|png|webp);base64,/i.test(imageData)) return res.status(400).json({ success: false, message: "Invalid crop image" });
    const conflictingBuiltIn = crops.some(crop => crop.crop.toLowerCase() === cropName.toLowerCase() && crop.crop !== originalKey);
    const conflictingSaved = await Crop.findOne({ name: { $regex: `^${cropName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" }, key: { $ne: originalKey } });
    if (conflictingBuiltIn || conflictingSaved) return res.status(409).json({ success: false, message: "Another crop already uses this name" });
    const builtIn = crops.find(crop => crop.crop === originalKey);
    const existing = await Crop.findOne({ $or: [{ key: originalKey }, { name: originalKey }] });
    const image = imageData || existing?.image || builtIn?.image;
    if (!image) return res.status(400).json({ success: false, message: "Crop image is required" });
    await Crop.findOneAndUpdate(
      { $or: [{ key: originalKey }, { name: originalKey }] },
      { key: originalKey, name: cropName, displayName: String(displayName || cropName).trim(), category, image, isActive: true, createdBy: req.session.admin.id },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    if (originalKey !== cropName) await MandiPrice.updateMany({ crop: originalKey }, { crop: cropName });
    const today = new Date().toISOString().slice(0, 10);
    await MandiPrice.findOneAndUpdate(
      { crop: cropName, district: String(district).trim(), mandi: String(mandi).trim(), date: today },
      { minPrice: minimum, maxPrice: maximum, modalPrice: price, jdPrice: price + 15, source: "Admin" },
      { upsert: true, new: true }
    );
    await logAction("UPDATE_CROP", req.session.admin.name, "admin", `Updated crop ${originalKey} as ${cropName}`);
    res.json({ success: true });
  } catch (err) {
    console.error("Update crop error:", err);
    res.status(500).json({ success: false, message: "Failed to update crop" });
  }
};

exports.deleteCrop = async (req, res) => {
  try {
    const key = String(req.body.key || "").trim();
    if (!key) return res.status(400).json({ success: false, message: "Crop is required" });
    const builtIn = crops.find(crop => crop.crop === key);
    const existing = await Crop.findOne({ $or: [{ key }, { name: key }] });
    const currentName = existing?.name || key;
    if (builtIn) {
      await Crop.findOneAndUpdate(
        { $or: [{ key }, { name: key }] },
        { key, name: currentName, displayName: existing?.displayName || builtIn.displayName || key, category: existing?.category || "Built-in", image: existing?.image || builtIn.image, isActive: false, createdBy: req.session.admin.id },
        { upsert: true, setDefaultsOnInsert: true }
      );
    } else if (existing) {
      existing.isActive = false;
      await existing.save();
    } else return res.status(404).json({ success: false, message: "Crop not found" });
    await MandiPrice.deleteMany({ crop: currentName });
    await logAction("DELETE_CROP", req.session.admin.name, "admin", `Deleted crop ${currentName}`);
    res.json({ success: true });
  } catch (err) {
    console.error("Delete crop error:", err);
    res.status(500).json({ success: false, message: "Failed to delete crop" });
  }
};

exports.deleteWeatherAlert = async (req, res) => {
  try {
    await WeatherAlert.findByIdAndDelete(req.params.id);
    await logAction(
      "DELETE_ALERT",
      req.session.admin.name,
      "admin",
      `Deleted alert ${req.params.id}`
    );
    res.redirect("/admin/dashboard?success=Alert deleted");
  } catch (err) {
    res.redirect("/admin/dashboard?error=Failed to delete alert");
  }
};

exports.logout = (req, res) => {
  req.session.destroy();
  res.redirect("/admin/login");
};
