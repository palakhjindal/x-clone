// Shared helpers: turning stored objects into the JSON the frontend needs
const store = require("../data/store");

function findUserById(id) {
  return store.users.find(function (u) { return u.id === id; });
}

// Never send the password to the browser
function publicUser(user, viewer) {
  return {
    id: user.id,
    username: user.username,
    handle: user.handle,
    name: user.name,
    bio: user.bio,
    onboarded: user.onboarded,
    joinedAt: user.joinedAt,
    followersCount: user.followers.length,
    followingCount: user.following.length,
    isFollowing: viewer ? user.followers.includes(viewer.id) : false,
  };
}

// Post + author + counts + "did I like / repost / bookmark it?"
function publicPost(post, viewer) {
  const author = findUserById(post.authorId);
  const replyCount = store.posts.filter(function (p) { return p.parentPostId === post.id; }).length;
  const me = viewer ? viewer.id : null;
  return {
    id: post.id,
    text: post.text,
    parentPostId: post.parentPostId,
    createdAt: post.createdAt,
    views: post.views,
    author: { id: author.id, name: author.name, handle: author.handle },
    likeCount: post.likes.length,
    repostCount: post.reposts.length,
    replyCount: replyCount,
    liked: post.likes.includes(me),
    reposted: post.reposts.includes(me),
    bookmarked: post.bookmarks.includes(me),
  };
}

// Adds a notification (skips notifying yourself)
function notify(recipientId, actorId, type, postId) {
  if (recipientId === actorId) return;
  store.notifications.push({
    id: store.newNotificationId(),
    recipientId: recipientId,
    actorId: actorId,
    type: type, // like | repost | follow | reply | mention
    postId: postId || null,
    createdAt: new Date().toISOString(),
  });
}

function newestFirst(a, b) {
  return new Date(b.createdAt) - new Date(a.createdAt);
}

module.exports = { findUserById, publicUser, publicPost, notify, newestFirst };
