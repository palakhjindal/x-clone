const bcrypt = require("bcryptjs");
const store = require("../data/store");
const { publicUser } = require("./helpers");

// POST /api/auth/signup  { username, password }
function signup(req, res) {
  const username = (req.body.username || "").trim().toLowerCase();
  const password = req.body.password || "";
  if (!/^\w{3,20}$/.test(username)) {
    return res.status(400).json({ error: "Username must be 3-20 letters, numbers or _" });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }
  if (store.users.some(function (u) { return u.username === username; })) {
    return res.status(409).json({ error: "Username already taken" });
  }
  const user = {
    id: store.newUserId(),
    username: username,
    password: bcrypt.hashSync(password, 10), // store a hash, never the real password
    handle: null,  // chosen during onboarding
    name: "",
    bio: "",
    followers: [],
    following: [],
    onboarded: false,
    joinedAt: new Date().toISOString(),
  };
  store.users.push(user);
  res.status(201).json({ user: publicUser(user) });
}

// POST /api/auth/login  { username, password }
function login(req, res) {
  const username = (req.body.username || "").trim().toLowerCase();
  const user = store.users.find(function (u) { return u.username === username; });
  if (!user || !bcrypt.compareSync(req.body.password || "", user.password)) {
    return res.status(401).json({ error: "Wrong username or password" });
  }
  res.json({ user: publicUser(user) });
}

// GET /api/auth/me
function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

module.exports = { signup, login, me };
