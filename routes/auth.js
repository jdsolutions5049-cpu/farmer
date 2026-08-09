const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");
const authPageController = require("../controllers/authPageController");
const pageController = require("../controllers/pageController");

router.post("/send-otp", authController.sendOtp);
router.post("/check-user", authController.checkUser);
router.post("/verify-otp", authController.verifyOtp);
router.post("/login-password", authController.loginWithPassword);
router.post("/register-password", authController.registerWithPassword);

router.get("/signup", authPageController.renderSignup);
router.get("/login", authPageController.renderLogin);
router.get("/logout", pageController.logout);

module.exports = router;
