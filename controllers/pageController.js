const User = require("../models/User");
const SellRequest = require("../models/SellRequest");
const { cropLabels, formatCropName } = require("../utils/cropDisplayName");
const farmerStories = require("../config/farmerStories");

exports.renderHome = (req, res) => {
  res.render("home", { user: req.session.user || null });
};

exports.renderFarmerStories = (req, res) => {
  const dayOfYear = Math.floor(
    (new Date() - new Date(new Date().getFullYear(), 0, 0)) /
      (1000 * 60 * 60 * 24)
  );
  const storyIndex = dayOfYear % farmerStories.length;
  const story = farmerStories[storyIndex];
  const lang = req.getLocale() || "en";

  res.render("farmer/stories", {
    user: req.session.user || null,
    story,
    lang,
    currentPage: "stories"
  });
};

exports.logout = (req, res) => {
  req.session.destroy(err => {
    if (err) console.error("Failed to destroy session during logout", err);
    res.clearCookie("connect.sid");
    res.redirect("/");
  });
};

exports.renderProfile = async (req, res) => {
  if (!req.session.user) return res.redirect("/auth/login");

  let user = req.session.user;
  try {
    const dbUser = await User.findById(req.session.user.id).lean();
    if (dbUser) {
      user = {
        id: dbUser._id,
        name: dbUser.name || "",
        mobile: dbUser.mobile,
        role: dbUser.role,
        location: dbUser.location || ""
      };
      req.session.user = user;
    }
  } catch (err) {
    console.error("Failed to load profile user:", err.message);
  }

  let sellRequests = [];
  if (user.role === "farmer") {
    sellRequests = await SellRequest.find({ farmerId: user.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
  }

  res.render("profile", {
    user,
    currentPage: "profile",
    sellRequests,
    cropLabels,
    formatCropName,
    lang: req.cookies.lang || "en"
  });
};
