const store = require("../data/store");
const { findUserById, publicUser, publicPost, newestFirst } = require("./helpers");

// GET /api/search?q=...
function search(req, res) {
  const q = (req.query.q || "").trim().toLowerCase();
  if (!q) return res.json({ users: [], posts: [] });

  const word = q.replace("#", "").replace("@", "");
  const users = store.users.filter(function (u) {
    return u.onboarded && (u.handle.includes(word) || u.name.toLowerCase().includes(word));
  });
  const posts = store.posts.filter(function (p) {
    if (q.startsWith("#")) return p.hashtags.includes(word); // #tag = exact hashtag match
    return p.text.toLowerCase().includes(q);
  });
  res.json({
    users: users.map(function (u) { return publicUser(u, req.user); }),
    posts: posts.sort(newestFirst).map(function (p) { return publicPost(p, req.user); }),
  });
}

// GET /api/trends  (most used hashtags)
function trends(req, res) {
  const counts = {};
  store.posts.forEach(function (p) {
    p.hashtags.forEach(function (tag) { counts[tag] = (counts[tag] || 0) + 1; });
  });
  const list = Object.keys(counts)
    .map(function (tag) { return { tag: tag, count: counts[tag] }; })
    .sort(function (a, b) { return b.count - a.count; })
    .slice(0, 5);
  res.json({ trends: list });
}

// GET /api/notifications
function notifications(req, res) {
  const mine = store.notifications
    .filter(function (n) { return n.recipientId === req.user.id; })
    .sort(newestFirst)
    .map(function (n) {
      const actor = findUserById(n.actorId);
      const post = n.postId ? store.posts.find(function (p) { return p.id === n.postId; }) : null;
      return {
        id: n.id,
        type: n.type,
        createdAt: n.createdAt,
        actor: { name: actor.name, handle: actor.handle },
        post: post ? { id: post.id, text: post.text } : null,
      };
    });
  res.json({ notifications: mine });
}

module.exports = { search, trends, notifications };
