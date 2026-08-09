const express = require("express");
const router = express.Router();
const langController = require("../controllers/langController");

router.get("/change-language/:lang", langController.changeLanguage);

module.exports = router;
