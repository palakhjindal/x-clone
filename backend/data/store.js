// In-memory "database" for Stage 2.
// Everything lives in these arrays while the server runs, and resets when it restarts.
const bcrypt = require("bcryptjs");

const users = [];
const posts = [];
const notifications = [];
const repostEvents = []; // { userId, postId, createdAt }: used to show reposts in feeds

let nextUserId = 1;
let nextPostId = 1;
let nextNotificationId = 1;

function newUserId() { return String(nextUserId++); }
function newPostId() { return String(nextPostId++); }
function newNotificationId() { return String(nextNotificationId++); }

// Pulls #hashtags and @mentions out of post text
function findHashtags(text) {
  const matches = text.match(/#(\w+)/g) || [];
  return matches.map(function (tag) { return tag.slice(1).toLowerCase(); });
}
function findMentions(text) {
  const matches = text.match(/@(\w+)/g) || [];
  return matches.map(function (m) { return m.slice(1).toLowerCase(); });
}

function createPost(authorId, text, parentPostId, hoursAgo) {
  const post = {
    id: newPostId(),
    authorId: authorId,
    text: text,
    parentPostId: parentPostId || null, // set = this post is a reply
    likes: [],      // user ids who liked
    reposts: [],    // user ids who reposted
    bookmarks: [],  // user ids who bookmarked
    views: 0,
    hashtags: findHashtags(text),
    mentions: findMentions(text),
    createdAt: new Date(Date.now() - (hoursAgo || 0) * 60 * 60 * 1000).toISOString(),
  };
  posts.push(post);
  return post;
}

// ---------- Seed data so the feed is not empty on first load ----------
function seed() {
  const people = [
    ["alex", "Alex", "Building side projects on weekends."],
    ["harrryyy", "Harry", "CS student. Coffee first."],
    ["s0fie", "Sofi", "Travel + photography."],
    ["riya", "Riya", "Learning something new every day."],
    ["arjun", "Arjun", "Backend dev in training."],
  ];
  const password = bcrypt.hashSync("password123", 10);
  people.forEach(function (p) {
    users.push({
      id: newUserId(),
      username: p[0],
      password: password,
      handle: p[0],
      name: p[1],
      bio: p[2],
      followers: [],
      following: [],
      onboarded: true,
      joinedAt: "2026-12-01T00:00:00.000Z",
    });
  });

  const byHandle = {};
  users.forEach(function (u) { byHandle[u.handle] = u; });

  const p1 = createPost(byHandle.alex.id, "Just started working on my project! #buildinpublic", null, 2);
  createPost(byHandle.harrryyy.id, "Just completed working on my project! #webdev", null, 3);
  createPost(byHandle.s0fie.id, "vacation mood #travel", null, 3);
  createPost(byHandle.riya.id, "Learning something new every day! 💻 #webdev", null, 2);
  createPost(byHandle.arjun.id, "What are you all working on this week? @alex #webdev", null, 4);
  const reply = createPost(byHandle.riya.id, "Good luck @alex! What stack?", p1.id, 1);

  // Some likes and follows so counts are not all zero
  p1.likes.push(byHandle.riya.id, byHandle.arjun.id);

  // Riya reposted Alex's post an hour ago (shows with a "Riya reposted" banner)
  p1.reposts.push(byHandle.riya.id);
  repostEvents.push({ userId: byHandle.riya.id, postId: p1.id, createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString() });
  byHandle.riya.following.push(byHandle.alex.id);
  byHandle.alex.followers.push(byHandle.riya.id);
  byHandle.arjun.following.push(byHandle.alex.id);
  byHandle.alex.followers.push(byHandle.arjun.id);
}
seed();

module.exports = {
  users, posts, notifications, repostEvents,
  newUserId, newPostId, newNotificationId,
  createPost, findHashtags, findMentions,
};
