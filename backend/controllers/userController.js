const store = require("../data/store");
const { findUserById, publicUser, publicPost, notify, newestFirst } = require("./helpers");

function findByHandle(handle) {
  return store.users.find(function (u) { return u.handle === (handle || "").toLowerCase(); });
}

// Shared by onboarding and the follow button
function follow(me, target) {
  if (me.id === target.id || me.following.includes(target.id)) return;
  me.following.push(target.id);
  target.followers.push(me.id);
  notify(target.id, me.id, "follow");
}

// PUT /api/users/onboarding  { name, handle, bio, follow: [userIds] }
function onboarding(req, res) {
  const name = (req.body.name || "").trim();
  const handle = (req.body.handle || "").trim().replace("@", "").toLowerCase();
  if (!name) return res.status(400).json({ error: "Please enter a display name" });
  if (!/^\w{3,15}$/.test(handle)) return res.status(400).json({ error: "Handle must be 3-15 letters, numbers or _" });
  const taken = findByHandle(handle);
  if (taken && taken.id !== req.user.id) return res.status(409).json({ error: "That @handle is taken" });

  req.user.name = name;
  req.user.handle = handle;
  req.user.bio = (req.body.bio || "").slice(0, 160);
  req.user.onboarded = true;

  (req.body.follow || []).forEach(function (id) {
    const target = findUserById(id);
    if (target) follow(req.user, target);
  });
  res.json({ user: publicUser(req.user) });
}

// GET /api/users/suggestions  (accounts to follow in onboarding)
function suggestions(req, res) {
  const list = store.users.filter(function (u) { return u.onboarded && u.id !== req.user.id; });
  res.json({ users: list.map(function (u) { return publicUser(u, req.user); }) });
}

// GET /api/users/:handle
function getProfile(req, res) {
  const user = findByHandle(req.params.handle);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ user: publicUser(user, req.user) });
}

// GET /api/users/:handle/posts?tab=posts|replies|likes
function getUserPosts(req, res) {
  const user = findByHandle(req.params.handle);
  if (!user) return res.status(404).json({ error: "User not found" });
  const tab = req.query.tab || "posts";
  if (tab === "posts") {
    // Posts tab = their own posts + their reposts (with a "reposted" banner)
    const { buildTimeline } = require("./postController");
    const onlyThisUser = function (userId) { return userId === user.id; };
    return res.json({ posts: buildTimeline(req.user, onlyThisUser) });
  }
  let list;
  if (tab === "replies") {
    list = store.posts.filter(function (p) { return p.authorId === user.id && p.parentPostId; });
  } else if (tab === "likes") {
    list = store.posts.filter(function (p) { return p.likes.includes(user.id); });
  } else {
    list = store.posts.filter(function (p) { return p.authorId === user.id && !p.parentPostId; });
  }
  res.json({ posts: list.sort(newestFirst).map(function (p) { return publicPost(p, req.user); }) });
}

// PUT /api/users/profile  { name, bio }
function updateProfile(req, res) {
  const name = (req.body.name || "").trim();
  if (!name) return res.status(400).json({ error: "Name cannot be empty" });
  req.user.name = name;
  req.user.bio = (req.body.bio || "").slice(0, 160);
  res.json({ user: publicUser(req.user) });
}

// POST /api/users/:id/follow  (toggles follow / unfollow)
function toggleFollow(req, res) {
  const target = findUserById(req.params.id);
  if (!target) return res.status(404).json({ error: "User not found" });
  if (target.id === req.user.id) return res.status(400).json({ error: "You can't follow yourself" });

  const alreadyFollowing = req.user.following.includes(target.id);
  if (alreadyFollowing) {
    req.user.following = req.user.following.filter(function (id) { return id !== target.id; });
    target.followers = target.followers.filter(function (id) { return id !== req.user.id; });
  } else {
    follow(req.user, target);
  }
  res.json({ following: !alreadyFollowing, user: publicUser(target, req.user) });
}

module.exports = { onboarding, suggestions, getProfile, getUserPosts, updateProfile, toggleFollow };
