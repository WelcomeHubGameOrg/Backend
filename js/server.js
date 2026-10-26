const express = require('express');
const mariadb = require('mariadb');
const cors = require('cors');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const PORT = process.env.PORT || 3000;
const app = express();
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger-ui');
const rateLimit = require('express-rate-limit');

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument.definition));

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 min
    max: 100, // maximum of 100 requests per IP within 15 min
    message: { error: "To many requests from this IP, please wait for a moment!" },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use('/api/', apiLimiter);


const pool = mariadb.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 5,
    insertIdAsNumber: true,
    allowPublicKeyRetrieval: true
});

//API key authentication
const requireApiKey = (req, res, next) => {
    const clientApiKey = req.headers['x-api-key'];

    if (!clientApiKey || clientApiKey !== process.env.CLIENT_API_KEY) {
        return res.status(401).json({ error: "Unauthorized: Invalid API Key" });
    }
    
    next();
};

//HTTP-GET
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

app.get('/api/users', async (req, res) => {
    let conn;
    try {
        conn = await pool.getConnection();
        const {filter, limit } = req.query;

        const parsedLimit = parseInt(limit, 10) || 100;
        const currentFilter = filter || 'none';

        let query = "SELECT * FROM User WHERE 1=1";
        let params = [];

        if (currentFilter !== 'none') {
            query += " AND username LIKE ?"; 
            params.push(`%${currentFilter}%`); 
        }

        query += " ORDER BY username DESC LIMIT ?";
        params.push(parsedLimit);
        const rows = await conn.query(query, params);

        res.json({ status: "success", count: rows.length, data: rows });
    } catch (err) {
        console.error("Database Fetch Error:", err);
        res.status(500).json({ error: "Failed to fetch scores", details: err.message });
    } finally {
        if (conn) conn.release(); 
    }
});

app.get('/api/minigames', async (req, res) => {
    let conn;
    try {
        conn = await pool.getConnection();
        const {filter } = req.query;

        const currentFilter = filter || 'none';

        let query = "SELECT * FROM Minigame WHERE 1=1";
        let params = [];

        if (currentFilter !== 'none') {
            query += " AND name LIKE ?"; 
            params.push(`%${currentFilter}%`); 
        }

        query += "ORDER BY name DESC ";
        const rows = await conn.query(query, params);

        res.json({ status: "success", count: rows.length, data: rows });
    } catch (err) {
        console.error("Database Fetch Error:", err);
        res.status(500).json({ error: "Failed to fetch minigames", details: err.message });
    } finally {
        if (conn) conn.release(); 
    }
});

app.get('/api/scores', async (req, res) => {
    let conn;
    try {
        conn = await pool.getConnection();
        const { minigame_id, filter, limit } = req.query;

        const parsedLimit = parseInt(limit, 10) || 100;
        const currentFilter = filter || 'all';

        let query = "SELECT * FROM Score WHERE 1=1";
        let params = [];

        if (minigame_id) {
            query += " AND minigame_id = ?";
            params.push(minigame_id);
        }

        if (currentFilter === 'daily') {
            query += " AND DATE(created_at) = CURDATE()"; 
        }
        if (currentFilter === 'monthly') {
            query += " AND YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE())"; 
        }
        
        if (currentFilter === 'year') {
            query += " AND YEAR(created_at) = YEAR(CURDATE())"; 
        }

        query += " ORDER BY score DESC LIMIT ?";
        params.push(parsedLimit);
        const rows = await conn.query(query, params);

        res.json({ status: "success", count: rows.length, data: rows });
    } catch (err) {
        console.error("Database Fetch Error:", err);
        res.status(500).json({ error: "Failed to fetch scores", details: err.message });
    } finally {
        if (conn) conn.release(); 
    }
});

//HTTP-POST
app.post('/api/users/guest', requireApiKey, async (req, res) => {
    const { username } = req.body;

    if (!username || typeof username !== 'string') {
        return res.status(400).json({ error: "Username is required and must be text." });
    }

    const cleanName = username.trim();
    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
    
    if (!usernameRegex.test(cleanName)) {
        return res.status(400).json({ error: "Username must be 3-20 characters long and contain only letters, numbers, and underscores." });
    }

    let conn;
    try {
        conn = await pool.getConnection();
        const guid = uuidv4();

        await conn.query("INSERT INTO User (guid, username) VALUES (?, ?)", [guid, cleanName]);

        res.status(201).json({ status: "success", guid, username: cleanName });

    } catch (err) {
        console.error("Create User Error:", err);
        if (err.errno === 1062) {
             return res.status(409).json({ error: "Username is already taken!" });
        }
        res.status(500).json({ error: "Failed to create user" });
    } finally {
        if (conn) conn.release();
    }
});

app.post('/api/scores', requireApiKey, async (req, res) => {
    const { user_id, minigame_id, score, hash, started_at, ended_at } = req.body;

    if (!user_id || !minigame_id || score === undefined || !hash) {
        return res.status(400).json({ error: "Missing required fields (user_id, minigame_id, score, hash)." });
    }

    const dataString = `${user_id}${score}${process.env.GAME_SECRET}`;
    const expectedHash = crypto.createHash('sha256').update(dataString).digest('hex');

    if (hash !== expectedHash) {
        return res.status(403).json({ error: "Forbidden: Anti-Cheat Signature failed" });
    }

    const formatForSql = (isoString) => {
        if (!isoString) return null;
        const date = new Date(isoString);
        return date.toISOString().slice(0, 19).replace('T', ' ');
    };

    const safeStartedAt = formatForSql(started_at);
    const safeEndedAt = formatForSql(ended_at);


    let conn;
    try {
        conn = await pool.getConnection();
        const query = `INSERT INTO Score (user_id, minigame_id, score, started_at, ended_at) VALUES (?, ?, ?, ?, ?)`;
        await conn.query(query, [user_id, minigame_id, score, safeStartedAt || null, safeEndedAt || null]);

        res.status(201).json({ status: "success", message: "Score saved securely!" });
    } catch (err) {
        console.error("Save Score Error:", err);
        res.status(500).json({ error: "Database error" });
    } finally {
        if (conn) conn.release();
    }
});

app.listen(PORT, () => {
    console.log(`Server runs on port ${PORT}`);
});