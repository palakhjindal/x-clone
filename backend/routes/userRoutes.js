const express = require("express");
const { requireUser } = require("../middleware/auth");
const users = require("../controllers/userController");
const router = express.Router();

router.use(requireUser); // every user route needs a logged-in user

router.put("/onboarding", users.onboarding);
router.put("/profile", users.updateProfile);
router.get("/suggestions", users.suggestions);
router.post("/:id/follow", users.toggleFollow);
router.get("/:handle", users.getProfile);
router.get("/:handle/posts", users.getUserPosts);

module.exports = router;
