const express = require("express");
const router = express.Router();
const authPageController = require("../controllers/authPageController");

router.get("/login", authPageController.renderLogin);
router.get("/verify-otp", authPageController.renderVerifyOtp);
router.get("/signup", authPageController.renderSignup);

module.exports = router;
