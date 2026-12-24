const store = require("../data/store");
const { findUserById, publicPost, notify, newestFirst } = require("./helpers");

function findPost(id) {
  return store.posts.find(function (p) { return p.id === id; });
}

// Checks the text and creates the post (also used for replies)
function makePost(req, res, parentPostId) {
  const text = (req.body.text || "").trim();
  if (!text) { res.status(400).json({ error: "Post cannot be empty" }); return null; }
  if (text.length > 280) { res.status(400).json({ error: "Max 280 characters" }); return null; }
  const post = store.createPost(req.user.id, text, parentPostId);

  // Notify everyone @mentioned
  post.mentions.forEach(function (handle) {
    const mentioned = store.users.find(function (u) { return u.handle === handle; });
    if (mentioned) notify(mentioned.id, req.user.id, "mention", post.id);
  });
  return post;
}

// Builds a timeline from original posts + reposts.
// Each item has a time: when it was posted, or when it was reposted.
// "include(userId)" decides whose posts/reposts are shown.
function buildTimeline(viewer, include) {
  const items = [];
  store.posts.forEach(function (p) {
    if (!p.parentPostId && include(p.authorId)) {
      items.push({ post: p, time: p.createdAt, repostedBy: null });
    }
  });
  store.repostEvents.forEach(function (r) {
    const post = findPost(r.postId);
    if (post && include(r.userId)) {
      items.push({ post: post, time: r.createdAt, repostedBy: findUserById(r.userId) });
    }
  });
  items.sort(function (a, b) { return new Date(b.time) - new Date(a.time); });

  // Show each post only once: its newest appearance (the first one after sorting)
  const seen = [];
  const result = [];
  items.forEach(function (item) {
    if (seen.includes(item.post.id)) return;
    seen.push(item.post.id);
    const json = publicPost(item.post, viewer);
    if (item.repostedBy) {
      json.repostedBy = { name: item.repostedBy.name, handle: item.repostedBy.handle, id: item.repostedBy.id };
    }
    result.push(json);
  });
  return result;
}

// GET /api/posts/feed?tab=foryou|following
function feed(req, res) {
  const me = req.user;
  let include;
  if (req.query.tab === "following") {
    // my own posts/reposts + people I follow
    include = function (userId) { return userId === me.id || me.following.includes(userId); };
  } else {
    include = function () { return true; }; // For you: everyone
  }
  res.json({ posts: buildTimeline(me, include) });
}

// POST /api/posts  { text }
function create(req, res) {
  const post = makePost(req, res, null);
  if (post) res.status(201).json({ post: publicPost(post, req.user) });
}

// GET /api/posts/:id  (post + its replies, counts one view)
function getThread(req, res) {
  const post = findPost(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  post.views += 1;
  const replies = store.posts
    .filter(function (p) { return p.parentPostId === post.id; })
    .sort(function (a, b) { return new Date(a.createdAt) - new Date(b.createdAt); }); // oldest first
  res.json({
    post: publicPost(post, req.user),
    replies: replies.map(function (p) { return publicPost(p, req.user); }),
  });
}

// DELETE /api/posts/:id  (only your own posts)
function remove(req, res) {
  const post = findPost(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  if (post.authorId !== req.user.id) return res.status(403).json({ error: "You can only delete your own posts" });
  // Remove the post, its replies and any reposts of it
  for (let i = store.posts.length - 1; i >= 0; i--) {
    if (store.posts[i].id === post.id || store.posts[i].parentPostId === post.id) store.posts.splice(i, 1);
  }
  for (let i = store.repostEvents.length - 1; i >= 0; i--) {
    if (store.repostEvents[i].postId === post.id) store.repostEvents.splice(i, 1);
  }
  res.json({ ok: true });
}

// Like, repost and bookmark all work the same way: add my id or take it out
function toggle(field, notifyType) {
  return function (req, res) {
    const post = findPost(req.params.id);
    if (!post) return res.status(404).json({ error: "Post not found" });
    const me = req.user.id;
    const on = !post[field].includes(me);
    if (on) {
      post[field].push(me);
      if (notifyType) notify(post.authorId, me, notifyType, post.id);
    } else {
      post[field] = post[field].filter(function (id) { return id !== me; });
    }

    // Reposts also go into followers' feeds, so remember when it happened
    if (field === "reposts") {
      if (on) {
        store.repostEvents.push({ userId: me, postId: post.id, createdAt: new Date().toISOString() });
      } else {
        const index = store.repostEvents.findIndex(function (r) { return r.userId === me && r.postId === post.id; });
        if (index !== -1) store.repostEvents.splice(index, 1);
      }
    }
    res.json({ on: on, count: post[field].length });
  };
}

// POST /api/posts/:id/reply  { text }
function reply(req, res) {
  const parent = findPost(req.params.id);
  if (!parent) return res.status(404).json({ error: "Post not found" });
  const post = makePost(req, res, parent.id);
  if (!post) return;
  notify(parent.authorId, req.user.id, "reply", post.id);
  res.status(201).json({ post: publicPost(post, req.user) });
}

// GET /api/posts/bookmarks
function bookmarks(req, res) {
  const list = store.posts.filter(function (p) { return p.bookmarks.includes(req.user.id); });
  res.json({ posts: list.sort(newestFirst).map(function (p) { return publicPost(p, req.user); }) });
}

module.exports = {
  buildTimeline,
  feed, create, getThread, remove, reply, bookmarks,
  like: toggle("likes", "like"),
  repost: toggle("reposts", "repost"),
  bookmark: toggle("bookmarks", null),
};
