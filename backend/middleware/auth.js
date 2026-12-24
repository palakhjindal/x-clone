// "Basic auth" as the task allows: the frontend sends the logged-in
// user's id in the x-user-id header. No JWT.
const store = require("../data/store");

function requireUser(req, res, next) {
  const id = req.header("x-user-id");
  const user = store.users.find(function (u) { return u.id === id; });
  if (!user) {
    return res.status(401).json({ error: "Please log in" });
  }
  req.user = user;
  next();
}

module.exports = { requireUser };
