const express = require('express');
const mariadb = require('mariadb');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Verbindungspool zur MariaDB (dynamisch über die .env)
const pool = mariadb.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 5
});

// GET: API Status Route
app.get('/api/status', async (req, res) => {
    let conn;
    try {
        conn = await pool.getConnection();
        res.json({ status: "success", message: "Express API and MariaDB are connected!" });
    } catch (err) {
        console.error("Database Error:", err);
        res.status(500).json({ error: "Database connection failed", details: err.message });
    } finally {
        if (conn) conn.release(); 
    }
});

// Port ebenfalls dynamisch
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server läuft auf Port ${PORT}`);
});