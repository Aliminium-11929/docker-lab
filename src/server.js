const express = require("express");
const mysql = require("mysql2/promise");
const os = require("os");

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static("public"));

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "secret",
  database: process.env.DB_NAME || "movie_watchlist",
  waitForConnections: true,
  connectionLimit: 10,
});

// Health check
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({
      status: "ok",
      version: "v2",
      container: os.hostname(),
      timestamp: new Date().toISOString(),
    });
  } catch (e) {
    res.status(500).json({ status: "error", message: e.message });
  }
});

// Get all movies (with optional status filter)
app.get("/api/movies", async (req, res) => {
  try {
    const { status } = req.query;
    let query = "SELECT * FROM movies ORDER BY created_at DESC";
    let params = [];
    if (status) {
      query = "SELECT * FROM movies WHERE status = ? ORDER BY created_at DESC";
      params = [status];
    }
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get single movie
app.get("/api/movies/:id", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM movies WHERE id = ?", [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: "Movie not found" });
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Add a movie
app.post("/api/movies", async (req, res) => {
  try {
    const { title, genre, year, rating, status = "want_to_watch" } = req.body;
    if (!title) return res.status(400).json({ error: "Title is required" });
    const [result] = await pool.query(
      "INSERT INTO movies (title, genre, year, rating, status) VALUES (?, ?, ?, ?, ?)",
      [title, genre || null, year || null, rating || null, status]
    );
    const [rows] = await pool.query("SELECT * FROM movies WHERE id = ?", [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Update a movie (e.g. mark as watched, update rating)
app.put("/api/movies/:id", async (req, res) => {
  try {
    const { title, genre, year, rating, status } = req.body;
    const [existing] = await pool.query("SELECT * FROM movies WHERE id = ?", [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ error: "Movie not found" });

    await pool.query(
      "UPDATE movies SET title = ?, genre = ?, year = ?, rating = ?, status = ? WHERE id = ?",
      [
        title ?? existing[0].title,
        genre ?? existing[0].genre,
        year ?? existing[0].year,
        rating ?? existing[0].rating,
        status ?? existing[0].status,
        req.params.id,
      ]
    );
    const [rows] = await pool.query("SELECT * FROM movies WHERE id = ?", [req.params.id]);
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Delete a movie
app.delete("/api/movies/:id", async (req, res) => {
  try {
    const [existing] = await pool.query("SELECT * FROM movies WHERE id = ?", [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ error: "Movie not found" });
    await pool.query("DELETE FROM movies WHERE id = ?", [req.params.id]);
    res.json({ message: "Movie deleted", id: parseInt(req.params.id) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Stats endpoint
app.get("/api/stats", async (req, res) => {
  try {
    const [total] = await pool.query("SELECT COUNT(*) as count FROM movies");
    const [watched] = await pool.query("SELECT COUNT(*) as count FROM movies WHERE status = 'watched'");
    const [want] = await pool.query("SELECT COUNT(*) as count FROM movies WHERE status = 'want_to_watch'");
    const [watching] = await pool.query("SELECT COUNT(*) as count FROM movies WHERE status = 'watching'");
    const [avgRating] = await pool.query("SELECT AVG(rating) as avg FROM movies WHERE rating IS NOT NULL");
    res.json({
      total: total[0].count,
      watched: watched[0].count,
      want_to_watch: want[0].count,
      watching: watching[0].count,
      avg_rating: avgRating[0].avg ? parseFloat(avgRating[0].avg).toFixed(1) : null,
      container: os.hostname(),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => console.log(`Movie Watchlist API running on port ${PORT}`));
