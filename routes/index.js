const express = require("express");
const router = express.Router();
const pageController = require("../controllers/pageController");

// Show the market dashboard first; selling still requires farmer authentication.
router.get("/", (req, res) => res.redirect("/farmer/dashboard"));
router.get("/farmer-stories", pageController.renderFarmerStories);
router.get("/logout", pageController.logout);
router.get("/profile", pageController.renderProfile);

module.exports = router;
