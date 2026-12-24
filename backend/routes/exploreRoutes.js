const express = require("express");
const { requireUser } = require("../middleware/auth");
const explore = require("../controllers/exploreController");
const router = express.Router();

router.get("/search", requireUser, explore.search);
router.get("/trends", explore.trends);
router.get("/notifications", requireUser, explore.notifications);

module.exports = router;
