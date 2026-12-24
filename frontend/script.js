// ================= X clone frontend =================
// All data now comes from the Express backend (/api/...).
// The browser only remembers WHO is logged in (their user id in localStorage).

let currentUser = null;
let homeHTML = document.getElementById("view").innerHTML; // the Home page layout from index.html
let currentTab = "foryou";
let shownPostIds = [];

const view = document.getElementById("view");
const navitems = document.querySelectorAll(".nav-item");
const leftSidebar = document.getElementById("leftsidebar");
const rightSidebar = document.getElementById("rightsidebar");

// ---------------- Helpers ----------------

// Calls the backend. Sends the logged-in user's id in the x-user-id header.
async function api(method, path, body) {
    const headers = { "Content-Type": "application/json" };
    const userId = localStorage.getItem("currentUserId");
    if (userId) {
        headers["x-user-id"] = userId;
    }
    const response = await fetch("/api" + path, {
        method: method,
        headers: headers,
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || "Something went wrong");
    }
    return data;
}

// Makes user text safe before putting it inside innerHTML.
// Without this, someone could post <img src=x onerror=alert(1)> and run code (XSS).
function escapeHTML(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// Escapes the text, then turns #hashtags and @mentions into links
function formatText(text) {
    return escapeHTML(text)
        .replace(/#(\w+)/g, '<a href="#/explore?q=%23$1">#$1</a>')
        .replace(/@(\w+)/g, '<a href="#/profile/$1">@$1</a>');
}

function timeAgo(dateString) {
    const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
    if (seconds < 60) return "now";
    if (seconds < 3600) return Math.floor(seconds / 60) + "m";
    if (seconds < 86400) return Math.floor(seconds / 3600) + "h";
    return Math.floor(seconds / 86400) + "d";
}

function initials(name) {
    return (name || "?").slice(0, 2).toUpperCase();
}

// HTML for one post (same classes as the original design)
function postHTML(post) {
    const mine = post.author.id === currentUser.id;
    return `
    <div class="post" data-post-id="${post.id}">
        ${post.repostedBy ? `<div class="repost-banner">⌲ ${post.repostedBy.id === currentUser.id ? "You" : escapeHTML(post.repostedBy.name)} reposted</div>` : ""}
        <div class="post-header">
            <span>👤</span>
            <span>${escapeHTML(post.author.name)}</span>
            <span><a href="#/profile/${post.author.handle}">@${post.author.handle}</a></span>
            <span>.${timeAgo(post.createdAt)}</span>
            ${mine ? '<span class="delete-action" title="Delete">🗑</span>' : ""}
        </div>
        <p>${formatText(post.text)}</p>
        <div class="post-actions">
            <span class="reply-action">💬 ${post.replyCount}</span>
            <span class="like-action ${post.liked ? "liked" : ""}">${post.liked ? "❤︎" : "♡"} ${post.likeCount}</span>
            <span class="repost-action ${post.reposted ? "reposted" : ""}">${post.reposted ? "➤" : "⌲"} ${post.repostCount}</span>
            <span class="bookmark-action ${post.bookmarked ? "bookmarked" : ""}">🔖</span>
            <span class="views">📊 ${post.views}</span>
        </div>
    </div>`;
}

function showPosts(container, posts, emptyMessage) {
    if (posts.length === 0) {
        container.innerHTML = `<p class="head">${emptyMessage}</p>`;
        return;
    }
    container.innerHTML = posts.map(postHTML).join("");
}

// ---------------- Router ----------------

async function render() {
    // Check who is logged in (asks the backend, so a refresh keeps you logged in)
    if (!currentUser && localStorage.getItem("currentUserId")) {
        try {
            const data = await api("GET", "/auth/me");
            currentUser = data.user;
        } catch (error) {
            localStorage.removeItem("currentUserId");
        }
    }
    if (!currentUser) {
        showSignup();
        return;
    }
    if (!currentUser.onboarded) {
        onBoard();
        return;
    }

    leftSidebar.style.display = "";
    rightSidebar.style.display = "";
    updateUserPill();
    loadSideTrends();

    const hash = location.hash || "#/home";
    const page = hash.split("?")[0];

    if (page === "#/home") {
        showHome();
    } else if (page === "#/explore") {
        showExplore();
    } else if (page === "#/notifications") {
        showNotifications();
    } else if (page === "#/grok") {
        view.innerHTML = `
            <h2>Grok</h2>
            <p class="head">Coming soon</p>
            <div class="search-box">
                <input type="text" id="grok-input" placeholder="Ask anything">
                <button id="grok-button">Ask</button>
            </div>`;
        // Grok AI is Stage 4 (optional), so the box only shows a message for now
        function askGrok() {
            alert("Grok is coming soon!");
        }
        document.getElementById("grok-button").addEventListener("click", askGrok);
        document.getElementById("grok-input").addEventListener("keydown", function (event) {
            if (event.key === "Enter") askGrok();
        });
    } else if (page === "#/bookmarks") {
        showBookmarks();
    } else if (page.startsWith("#/profile/")) {
        let handle = page.replace("#/profile/", "");
        if (handle === "me") handle = currentUser.handle;
        showProfile(handle);
    } else if (page.startsWith("#/post/")) {
        showThread(page.replace("#/post/", ""));
    } else {
        view.innerHTML = "<h2> Page not found </h2>";
    }

    navitems.forEach(function (item) {
        item.classList.toggle("active", item.getAttribute("href") === page);
    });
}
window.addEventListener("hashchange", render);

function updateUserPill() {
    document.getElementById("pill-avatar").textContent = initials(currentUser.name);
    document.getElementById("pill-name").textContent = currentUser.name;
    document.getElementById("pill-handle").textContent = "@" + currentUser.handle;
}

// ---------------- Home ----------------

function showHome() {
    view.innerHTML = homeHTML;
    setupComposer();
    setupFeedTabs();
    setupPostActions(document.getElementById("posts-container"), loadFeed);
    loadFeed();
}

async function loadFeed() {
    const container = document.getElementById("posts-container");
    if (!container) return;
    const data = await api("GET", "/posts/feed?tab=" + currentTab);
    shownPostIds = data.posts.map(function (p) { return p.id; });
    const message = currentTab === "following" ? "Follow some accounts to see their posts here." : "No posts yet.";
    showPosts(container, data.posts, message);
    const newPostsButton = document.getElementById("new-posts");
    if (newPostsButton) newPostsButton.remove();
}

// Every 20 seconds, check for new posts and show a "Show N new posts" button
setInterval(async function () {
    const container = document.getElementById("posts-container");
    const onHome = location.hash === "" || location.hash === "#/home";
    if (!currentUser || !container || !onHome) return;
    const data = await api("GET", "/posts/feed?tab=" + currentTab);
    const newCount = data.posts.filter(function (p) { return !shownPostIds.includes(p.id); }).length;
    let button = document.getElementById("new-posts");
    if (newCount > 0) {
        if (!button) {
            container.insertAdjacentHTML("beforebegin", '<button id="new-posts" class="new-posts"></button>');
            button = document.getElementById("new-posts");
            button.addEventListener("click", loadFeed);
        }
        button.textContent = "Show " + newCount + " new post" + (newCount > 1 ? "s" : "");
    }
}, 20000);

function setupFeedTabs() {
    const forYouTab = document.getElementById("for-you-tab");
    const followingTab = document.getElementById("following-tab");

    forYouTab.classList.toggle("feed-tab-active", currentTab === "foryou");
    followingTab.classList.toggle("feed-tab-active", currentTab === "following");

    forYouTab.addEventListener("click", function () {
        currentTab = "foryou";
        forYouTab.classList.add("feed-tab-active");
        followingTab.classList.remove("feed-tab-active");
        loadFeed();
    });

    followingTab.addEventListener("click", function () {
        currentTab = "following";
        followingTab.classList.add("feed-tab-active");
        forYouTab.classList.remove("feed-tab-active");
        loadFeed();
    });
}

function setupComposer() {
    const posttext = document.getElementById("post-text");
    const charCount = document.getElementById("char-count");
    const postButton = document.getElementById("post-button");

    posttext.addEventListener("input", function () {
        charCount.textContent = posttext.value.length + " / 280";
    });

    postButton.addEventListener("click", async function () {
        const text = posttext.value.trim();
        if (text === "") {
            alert("Write something before posting");
            return;
        }
        try {
            await api("POST", "/posts", { text: text });
            posttext.value = "";
            charCount.textContent = "0 / 280";
            loadFeed();
        } catch (error) {
            alert(error.message);
        }
    });
}

// One click listener for a whole list of posts ("event delegation").
// It works out which button was clicked and calls the right API.
function setupPostActions(container, afterChange) {
    container.addEventListener("click", async function (event) {
        if (event.target.closest("a")) return; // links (@handle, #tag) work by themselves
        const post = event.target.closest(".post");
        if (!post) return;
        const postId = post.getAttribute("data-post-id");

        try {
            if (event.target.closest(".like-action")) {
                const data = await api("POST", "/posts/" + postId + "/like");
                const button = post.querySelector(".like-action");
                button.classList.toggle("liked", data.on);
                button.textContent = (data.on ? "❤︎ " : "♡ ") + data.count;
            } else if (event.target.closest(".repost-action")) {
                const data = await api("POST", "/posts/" + postId + "/repost");
                const button = post.querySelector(".repost-action");
                button.classList.toggle("reposted", data.on);
                button.textContent = (data.on ? "➤ " : "⌲ ") + data.count;
                if (afterChange) afterChange();
            } else if (event.target.closest(".bookmark-action")) {
                const data = await api("POST", "/posts/" + postId + "/bookmark");
                post.querySelector(".bookmark-action").classList.toggle("bookmarked", data.on);
                if (afterChange) afterChange();
            } else if (event.target.closest(".delete-action")) {
                if (!confirm("Delete this post?")) return;
                await api("DELETE", "/posts/" + postId);
                post.remove();
                if (afterChange) afterChange();
            } else {
                // Reply button or anywhere else on the post opens the thread
                location.hash = "#/post/" + postId;
            }
        } catch (error) {
            alert(error.message);
        }
    });
}

// The Post button in the sidebar takes you to the composer
document.querySelector(".post-btn").addEventListener("click", function () {
    if (location.hash !== "#/home") {
        location.hash = "#/home";
    }
    setTimeout(function () {
        const box = document.getElementById("post-text");
        if (box) box.focus();
    }, 100);
});

// ---------------- Thread (post + replies) ----------------

async function showThread(postId) {
    view.innerHTML = "<h2>Thread</h2><p class='head'>Loading…</p>";
    let data;
    try {
        data = await api("GET", "/posts/" + postId);
    } catch (error) {
        view.innerHTML = "<h2>Thread</h2><p class='head'>" + escapeHTML(error.message) + "</p>";
        return;
    }
    const post = data.post;

    view.innerHTML = `
    <div class="thread-page">
        <h2>Thread</h2>
        <button id="back-home"> <- Back </button>
        <div class="thread-post">
            <strong>${escapeHTML(post.author.name)}</strong>
            <span>@${post.author.handle}</span>
            <p>${formatText(post.text)}</p>
            <p class="head">${new Date(post.createdAt).toLocaleString()} · ${post.views} views</p>
        </div>
        <div id="thread-main"></div>
        <div class="reply-box">
            <textarea id="reply-text" maxlength="280" placeholder="Post your reply"></textarea>
            <button id="reply-button">Reply</button>
        </div>
        <div class="replies">
            <h3>Replies</h3>
            <div id="replies-list"></div>
        </div>
    </div>`;

    // The post's action buttons (like, repost...) under the big post
    const main = document.getElementById("thread-main");
    main.innerHTML = postHTML(post);
    main.querySelector(".post-header").remove();
    main.querySelector("p").remove();
    setupPostActions(main);

    const repliesList = document.getElementById("replies-list");
    showPosts(repliesList, data.replies, "No replies yet.");
    setupPostActions(repliesList);

    document.getElementById("back-home").addEventListener("click", function () {
        history.back();
    });

    document.getElementById("reply-button").addEventListener("click", async function () {
        const replyText = document.getElementById("reply-text");
        const text = replyText.value.trim();
        if (text === "") {
            alert("Write a reply first.");
            return;
        }
        try {
            await api("POST", "/posts/" + postId + "/reply", { text: text });
            showThread(postId); // reload so counts and replies are up to date
        } catch (error) {
            alert(error.message);
        }
    });
}

// ---------------- Sign up / Log in / Onboarding ----------------

function showSignup() {
    leftSidebar.style.display = "none";
    rightSidebar.style.display = "none";
    view.innerHTML = `
        <div class="auth-page">
            <h1>Create your account</h1>
            <input type="text" id="signup-username" placeholder="Username">
            <input type="password" id="signup-pass" placeholder="Password (min 6 characters)">
            <button id="on-board">Create account</button>
            <p>Already have an account?</p>
            <button id="login-from-signup">Log in</button>
        </div>
    `;
    document.getElementById("login-from-signup").addEventListener("click", showLogin);

    document.getElementById("on-board").addEventListener("click", async function () {
        const username = document.getElementById("signup-username").value.trim();
        const password = document.getElementById("signup-pass").value.trim();
        if (username === "" || password === "") {
            alert("Please enter both username and password");
            return;
        }
        try {
            const data = await api("POST", "/auth/signup", { username: username, password: password });
            logIn(data.user);
        } catch (error) {
            alert(error.message);
        }
    });
}

function showLogin() {
    leftSidebar.style.display = "none";
    rightSidebar.style.display = "none";
    view.innerHTML = `
        <div class="auth-page">
            <h1>Log in</h1>
            <input type="text" id="login-username" placeholder="Username">
            <input type="password" id="login-pass" placeholder="Password">
            <button id="login-button">Log in</button>
            <p>Don't have an account?</p>
            <button id="signup-from-login">Sign up</button>
            <p>Demo account: alex / password123</p>
        </div>
    `;
    document.getElementById("signup-from-login").addEventListener("click", showSignup);

    document.getElementById("login-button").addEventListener("click", async function () {
        const username = document.getElementById("login-username").value.trim();
        const password = document.getElementById("login-pass").value.trim();
        if (username === "" || password === "") {
            alert("Please enter both username and password");
            return;
        }
        try {
            const data = await api("POST", "/auth/login", { username: username, password: password });
            logIn(data.user);
        } catch (error) {
            alert(error.message);
        }
    });
}

// Save who is logged in (only the id, never the password) and open the app
function logIn(user) {
    currentUser = user;
    localStorage.setItem("currentUserId", user.id);
    location.hash = "#/home";
    render();
}

async function onBoard() {
    leftSidebar.style.display = "none";
    rightSidebar.style.display = "none";

    const data = await api("GET", "/users/suggestions");
    let followButtons = "";
    data.users.forEach(function (user) {
        followButtons += `<button class="follow-opt" data-user-id="${user.id}"> @${user.handle} </button>`;
    });

    view.innerHTML = `
    <div class="onboard-pg">
    <h5> Onboarding Page </h5>
    <label for="display-name"> Display name </label>
    <input type="text" id="display-name" placeholder="Your name">
    <label for="handle"> Username </label>
    <input type="text" id="handle" placeholder="@yourhandle" value="${escapeHTML(currentUser.username)}">
    <label for="bio">Bio </label>
    <textarea id="bio" placeholder="Tell about yourself!" maxlength="160"></textarea>
    <h3> Who to follow? </h3>
    <div class="follow-option">
    ${followButtons}
    <p> What are you interested in </p>
    <button class="interest" id="tech"> Tech </button>
    <button class="interest" id="sports"> Sports </button>
    <button class="interest" id="music"> Music </button>
    <button class="interest" id="game"> Gaming </button>
    <button class="interest" id="art"> Art </button>
    <button class="interest" id="movies"> Movies </button>
    <button id="connect"> Continue </button>
    </div>
    </div>`;

    document.querySelectorAll(".follow-opt, .interest").forEach(function (button) {
        button.addEventListener("click", function () {
            button.classList.toggle("selected");
        });
    });

    document.getElementById("connect").addEventListener("click", async function () {
        const follow = [];
        document.querySelectorAll(".follow-opt.selected").forEach(function (button) {
            follow.push(button.getAttribute("data-user-id"));
        });
        try {
            const result = await api("PUT", "/users/onboarding", {
                name: document.getElementById("display-name").value.trim(),
                handle: document.getElementById("handle").value.trim(),
                bio: document.getElementById("bio").value.trim(),
                follow: follow,
            });
            currentUser = result.user;
            location.hash = "#/home";
            render();
        } catch (error) {
            alert(error.message);
        }
    });
}

// ---------------- Explore / Search ----------------

async function showExplore() {
    const query = new URLSearchParams(location.hash.split("?")[1] || "").get("q") || "";
    view.innerHTML = `<h2>Explore</h2><p class="head">What's happening</p>
    <div class="search-box">
        <input id="search-input" type="text" placeholder="Search users, posts or #hashtags" value="${escapeHTML(query)}">
        <button id="search-button"> Search </button>
    </div>
    <div class="explore-box"><p>Loading…</p></div>
    <div id="search-posts"></div>`;
    setupSearch();

    const box = document.querySelector(".explore-box");
    if (query === "") {
        const data = await api("GET", "/trends");
        let html = "<h3> Trending</h3>";
        data.trends.forEach(function (t) {
            html += `<p><a href="#/explore?q=%23${t.tag}">#${t.tag}</a> · ${t.count} posts</p>`;
        });
        box.innerHTML = html;
        return;
    }

    const data = await api("GET", "/search?q=" + encodeURIComponent(query));
    let html = `<h3>Search results for: ${escapeHTML(query)}</h3>`;
    data.users.forEach(function (user) {
        html += `<p>👤 <a href="#/profile/${user.handle}">${escapeHTML(user.name)} @${user.handle}</a></p>`;
    });
    if (data.users.length === 0 && data.posts.length === 0) {
        html += "<p>No results found.</p>";
    }
    box.innerHTML = html;
    const postsBox = document.getElementById("search-posts");
    showPosts(postsBox, data.posts, "");
    setupPostActions(postsBox);
}

function setupSearch() {
    const searchInput = document.getElementById("search-input");
    const searchButton = document.getElementById("search-button");
    function performSearch() {
        const searchText = searchInput.value.trim();
        if (searchText === "") {
            alert("Type something to search.");
            return;
        }
        location.hash = "#/explore?q=" + encodeURIComponent(searchText);
    }
    searchButton.addEventListener("click", performSearch);
    searchInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") performSearch();
    });
}

// Right sidebar: search box and trends
document.getElementById("side-search").addEventListener("keydown", function (event) {
    if (event.key === "Enter" && event.target.value.trim() !== "") {
        location.hash = "#/explore?q=" + encodeURIComponent(event.target.value.trim());
        event.target.value = "";
    }
});

async function loadSideTrends() {
    const data = await api("GET", "/trends");
    let html = "";
    data.trends.forEach(function (t) {
        html += `<p><a href="#/explore?q=%23${t.tag}">#${t.tag}</a> · ${t.count} posts</p>`;
    });
    document.getElementById("side-trends").innerHTML = html || "<p>No trends yet</p>";
}

// ---------------- Notifications ----------------

async function showNotifications() {
    view.innerHTML = `<h2>Notifications</h2><p class="head">All</p><div id="notification-list"></div>`;
    const data = await api("GET", "/notifications");
    const messages = {
        like: "liked your post",
        repost: "reposted your post",
        follow: "followed you",
        reply: "replied to your post",
        mention: "mentioned you",
    };
    let html = "";
    data.notifications.forEach(function (n) {
        const link = n.post ? "#/post/" + n.post.id : "#/profile/" + n.actor.handle;
        html += `
        <div class="notification">
            <strong><a href="${link}">${escapeHTML(n.actor.name)}</a> ${messages[n.type]}</strong>
            <p>${n.post ? escapeHTML(n.post.text) : "@" + n.actor.handle} · ${timeAgo(n.createdAt)}</p>
        </div>`;
    });
    document.getElementById("notification-list").innerHTML =
        html || '<div class="notification"><strong>Nothing yet</strong><p>Likes, reposts, follows and replies will show up here.</p></div>';
}

// ---------------- Bookmarks ----------------

async function showBookmarks() {
    view.innerHTML = `<div class="bookmarks-page"><h2>Bookmarks</h2><div id="bookmark-list"></div></div>`;
    const list = document.getElementById("bookmark-list");
    const data = await api("GET", "/posts/bookmarks");
    showPosts(list, data.posts, "No bookmarked posts yet.");
    setupPostActions(list, showBookmarks); // un-bookmarking refreshes the list
}

// ---------------- Profile ----------------

async function showProfile(handle) {
    let user;
    try {
        user = (await api("GET", "/users/" + handle)).user;
    } catch (error) {
        view.innerHTML = "<h2>Profile</h2><p class='head'>This account doesn't exist.</p>";
        return;
    }
    const isMe = user.id === currentUser.id;
    const joined = new Date(user.joinedAt).toLocaleDateString("en-US", { month: "long", year: "numeric" });

    view.innerHTML = `
    <h2>Profile</h2>
    <div class="profile-page">
      <div class="profile-header">
        <div class="profile-avatar">${initials(user.name)}</div>
        <div class="profile-info">
          <h2>${escapeHTML(user.name)}</h2>
          <p class="head">@${user.handle}</p>
          <p>${escapeHTML(user.bio)}</p>
          <p>📅 Joined ${joined}</p>
          <div class="profile-stats">
            <span><strong>${user.followersCount}</strong> Followers</span>
            <span><strong>${user.followingCount}</strong> Following</span>
          </div>
        </div>
        ${isMe
            ? '<button id="edit-profile">Edit Profile</button>'
            : `<button id="follow-profile">${user.isFollowing ? "Unfollow" : "Follow"}</button>`}
      </div>
      <div class="profile-tabs">
        <button class="profile-tab active" data-tab="posts">Posts</button>
        <button class="profile-tab" data-tab="replies">Replies</button>
        <button class="profile-tab" data-tab="likes">Likes</button>
      </div>
      <div id="profile-content"></div>
    </div>`;

    const profileContent = document.getElementById("profile-content");
    setupPostActions(profileContent);

    async function loadTab(tab) {
        const data = await api("GET", "/users/" + user.handle + "/posts?tab=" + tab);
        showPosts(profileContent, data.posts, "Nothing here yet.");
    }
    loadTab("posts");

    document.querySelectorAll(".profile-tab").forEach(function (tab) {
        tab.addEventListener("click", function () {
            document.querySelectorAll(".profile-tab").forEach(function (item) {
                item.classList.remove("active");
            });
            tab.classList.add("active");
            loadTab(tab.getAttribute("data-tab"));
        });
    });

    if (isMe) {
        setupEditProfile(user);
    } else {
        document.getElementById("follow-profile").addEventListener("click", async function () {
            await api("POST", "/users/" + user.id + "/follow");
            showProfile(handle); // reload to show the new follower count
        });
    }
}

function setupEditProfile(user) {
    document.getElementById("edit-profile").addEventListener("click", function () {
        const profileInfo = document.querySelector(".profile-info");
        // Fill the form with the CURRENT user's details (not hard-coded text)
        profileInfo.innerHTML = `
            <input id="edit-name" type="text" value="${escapeHTML(user.name)}">
            <input id="edit-bio" type="text" maxlength="160" value="${escapeHTML(user.bio)}">
            <button id="save-profile">Save</button>`;

        document.getElementById("save-profile").addEventListener("click", async function () {
            const newName = document.getElementById("edit-name").value.trim();
            const newBio = document.getElementById("edit-bio").value.trim();
            if (newName === "") {
                alert("Name cannot be empty.");
                return;
            }
            try {
                const data = await api("PUT", "/users/profile", { name: newName, bio: newBio });
                currentUser = data.user;
                updateUserPill();
                showProfile(currentUser.handle);
            } catch (error) {
                alert(error.message);
            }
        });
    });
}

// ---------------- Log out ----------------

document.getElementById("logout").addEventListener("click", function () {
    localStorage.removeItem("currentUserId");
    currentUser = null;
    location.hash = "";
    location.reload();
});

render();
