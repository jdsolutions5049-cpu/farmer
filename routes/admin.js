const express = require("express");
const router = express.Router();

const adminAuth = require("../middlewares/adminAuth");
const adminController = require("../controllers/adminController");

router.get("/login", adminController.renderLogin);
router.post("/login", adminController.login);
router.get("/dashboard", adminAuth, adminController.renderDashboard);
router.post(
  "/sell-request/:id/status",
  adminAuth,
  adminController.updateSellRequestStatus
);
router.post("/user/:id/toggle", adminAuth, adminController.toggleUser);
router.post("/price/:id/update", adminAuth, adminController.updatePrice);
router.post("/crop/create", adminAuth, adminController.createCrop);
router.post("/crop/update", adminAuth, adminController.updateCrop);
router.post("/crop/delete", adminAuth, adminController.deleteCrop);
router.post(
  "/weather-alert/:id/delete",
  adminAuth,
  adminController.deleteWeatherAlert
);
router.get("/logout", adminController.logout);

module.exports = router;
