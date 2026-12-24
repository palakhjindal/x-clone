# X Clone (Coding Club IITG task)

Text-only X (Twitter) clone: a plain HTML, CSS and JavaScript frontend with a Node.js + Express backend.

**Completed:** Stage 1 (frontend) and Stage 2 (Express REST APIs + basic auth with an in-memory store).

## Run it
You need Node.js 18 or newer.

```bash
cd backend
npm install
npm run dev
```
Open **http://localhost:5001**. Express serves the frontend too.

Demo login: `alex` / `password123`, or create your own account.

The data lives in memory (Stage 2), so it **resets when the server restarts**.

## Structure
```
frontend/            index.html, style.css, script.js (the UI)
backend/
  server.js          starts Express, mounts routes, serves the frontend
  data/store.js      in-memory arrays (users, posts, notifications) + seed data
  middleware/auth.js reads the x-user-id header (basic auth, no JWT)
  routes/            URL → controller function
  controllers/       the logic for each endpoint
```
## use of AI
AI tools were used to help debug the backend and help it connect with the frontend 

## API
Logged-in requests send the header `x-user-id: <id>`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/signup | create account |
| POST | /api/auth/login | log in |
| GET | /api/auth/me | who am I |
| PUT | /api/users/onboarding | name, @handle, bio, accounts to follow |
| GET | /api/users/:handle | profile |
| GET | /api/users/:handle/posts?tab=posts\|replies\|likes | profile tabs |
| PUT | /api/users/profile | edit name/bio |
| POST | /api/users/:id/follow | follow / unfollow |
| GET | /api/posts/feed?tab=foryou\|following | home feed |
| POST | /api/posts | new post (max 280) |
| GET | /api/posts/:id | post + replies (+1 view) |
| DELETE | /api/posts/:id | delete own post |
| POST | /api/posts/:id/like · /repost · /bookmark | toggles |
| POST | /api/posts/:id/reply | reply |
| GET | /api/posts/bookmarks | my bookmarks |
| GET | /api/search?q= | search users and posts (`#tag` for hashtags) |
| GET | /api/trends | top hashtags |
| GET | /api/notifications | likes, reposts, follows, replies, mentions |
