const express = require("express");
const { requireUser } = require("../middleware/auth");
const auth = require("../controllers/authController");
const router = express.Router();

router.post("/signup", auth.signup);
router.post("/login", auth.login);
router.get("/me", requireUser, auth.me);

module.exports = router;
