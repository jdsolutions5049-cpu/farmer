const express = require("express");
const router = express.Router();
const { isLoggedIn } = require("../middlewares/authMiddleware");
const dashboardController = require("../controllers/dashboardController");

router.get("/farmer/dashboard", isLoggedIn, dashboardController.renderFarmerDashboard);
router.post("/detect-location", isLoggedIn, dashboardController.detectLocation);
router.post("/update-location", isLoggedIn, dashboardController.updateLocation);
router.post("/fetch-prices", isLoggedIn, dashboardController.fetchPrices);
router.get("/weather-forecast", dashboardController.renderWeatherForecast);
router.get("/debug/mandi-prices", isLoggedIn, dashboardController.debugMandiPrices);

module.exports = router;
