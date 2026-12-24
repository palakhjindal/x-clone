const express = require("express");
const { requireUser } = require("../middleware/auth");
const posts = require("../controllers/postController");
const router = express.Router();

router.use(requireUser);

router.get("/feed", posts.feed);
router.get("/bookmarks", posts.bookmarks); // must be above "/:id"
router.post("/", posts.create);
router.get("/:id", posts.getThread);
router.delete("/:id", posts.remove);
router.post("/:id/like", posts.like);
router.post("/:id/repost", posts.repost);
router.post("/:id/bookmark", posts.bookmark);
router.post("/:id/reply", posts.reply);

module.exports = router;
