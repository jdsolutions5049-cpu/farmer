const express = require("express");
const router = express.Router();
const pageController = require("../controllers/pageController");

// Show the public home page at the default route.
router.get("/", (req, res) => res.render("home"));
router.get("/farmer-stories", pageController.renderFarmerStories);
router.get("/logout", pageController.logout);
router.get("/profile", pageController.renderProfile);

module.exports = router;
