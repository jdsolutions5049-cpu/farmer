const express = require("express");
const router = express.Router();
const pageController = require("../controllers/pageController");

router.get("/", pageController.renderHome);
router.get("/farmer-stories", pageController.renderFarmerStories);
router.get("/logout", pageController.logout);
router.get("/profile", pageController.renderProfile);

module.exports = router;
