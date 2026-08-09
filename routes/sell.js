const express = require("express");
const router = express.Router();
const { isLoggedIn } = require("../middlewares/authMiddleware");
const sellController = require("../controllers/sellController");

router.post("/sell-crop", isLoggedIn, sellController.sellCrop);

module.exports = router;
