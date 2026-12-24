const path = require("path");
const express = require("express");

const app = express();
app.use(express.json()); // read JSON request bodies into req.body

// API routes (each file in routes/ handles one group of URLs)
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/posts", require("./routes/postRoutes"));
app.use("/api", require("./routes/exploreRoutes")); // /api/search, /api/trends, /api/notifications

// Unknown /api URL
app.use("/api", function (req, res) {
  res.status(404).json({ error: "Route not found" });
});

// Serve the frontend (index.html, style.css, script.js) from ../frontend
app.use(express.static(path.join(__dirname, "..", "frontend")));

const PORT = process.env.PORT || 5001;
app.listen(PORT, "0.0.0.0", function () {
  console.log("Server running: open http://localhost:" + PORT);
});
