const express = require('express');
const path = require('path');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const cors = require('cors');
const app = express();
const API_KEY = '70379478';
// Initialize database connection
const db = new sqlite3.Database('./movies.db', (err) => {
    if (err) console.error('Database connection error:', err);
    else console.log('Connected to SQLite database');
});

// Create database tables
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS Users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        firstname TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )`);


    db.run(`CREATE TABLE IF NOT EXISTS Favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        imdbID TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES Users(id),
        UNIQUE(user_id, imdbID)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS Links (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        movieId TEXT NOT NULL,
        userId INTEGER NOT NULL,
        name TEXT NOT NULL,
        url TEXT NOT NULL,
        description TEXT,
        isPrivate INTEGER DEFAULT 0,
        clicks INTEGER DEFAULT 0,
        sumRates INTEGER DEFAULT 0,
        numRates INTEGER DEFAULT 0,
        avgRates REAL NOT NULL DEFAULT 0,
        FOREIGN KEY(userId) REFERENCES Users(id)
    )`);

});

// Middleware setup
app.use(bodyParser.json());
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'Client')));

// Session configuration
app.use(session({
    secret: 'mysecretkey',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false },
}));

// Authentication middleware
function isAuthenticated(req, res, next) {
    if (req.session.user) next();
    else res.status(401).json({ success: false, message: 'Unauthorized' });
}

// Validation functions
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const isPasswordValid = (password) => 
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z\d]{6,15}$/.test(password);

// Add promise-based methods to database instance
['get', 'all', 'run'].forEach(method => {
    db[`${method}Async`] = function(sql, ...params) {
        return new Promise((resolve, reject) => {
            this[method](sql, params, function(err, result) {
                if (err) return reject(err);
                resolve(method === 'run' ? this : result);
            });
        });
    };
});

// User Registration
app.post('/register', async (req, res) => {
    try {
        const { firstname, email, password, confirmPassword } = req.body;

        if (![firstname, email, password, confirmPassword].every(Boolean)) {
            return res.status(400).json({ success: false, message: 'All fields required' });
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({ success: false, message: 'Invalid email' });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({ success: false, message: 'Passwords mismatch' });
        }

        if (!isPasswordValid(password)) {
            return res.status(400).json({ 
                success: false, 
                message: 'Password must contain 6-15 chars with uppercase, lowercase, and number'
            });
        }

        const existingUser = await db.getAsync('SELECT * FROM Users WHERE email = ?', email);
        if (existingUser) {
            return res.status(409).json({ success: false, message: 'User exists' });
        }
        await db.runAsync(
            'INSERT INTO Users (firstname, email, password) VALUES (?, ?, ?)',
            firstname, email, password
        );

        res.status(201).json({ success: true, message: 'Registration successful' });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// User Login
app.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Credentials required' });
        }

        const user = await db.getAsync('SELECT * FROM Users WHERE email = ?',email);
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const validPassword = await db.getAsync('SELECT * FROM Users WHERE password = ?', password);
        if (!validPassword) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        req.session.user = {
            id: user.id,
            firstname: user.firstname,
            email: user.email
        };
        res.json({ success: true, message: 'Login successful' });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// User Logout
app.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) res.status(500).json({ success: false, message: 'Logout failed' });
        else res.json({ success: true, message: 'Logged out' });
    });
});


// Favorites Management
app.post('/favorites', isAuthenticated, async (req, res) => {
    try {
        const { imdbID } = req.body;
        const userId = req.session.user.id;

        await db.runAsync(
            'INSERT INTO Favorites (user_id, imdbID) VALUES (?, ?)',
            userId, imdbID
        );

        res.json({ success: true, message: 'Added to favorites' });

    } catch (error) {
        if (error.message.includes('UNIQUE constraint')) {
            res.status(409).json({ success: false, message: 'Already in favorites' });
        } else {
            console.error('Add favorite error:', error);
            res.status(500).json({ success: false, message: 'Server error' });
        }
    }
});

app.delete('/favorites', isAuthenticated, async (req, res) => {
    try {
        const { imdbID } = req.body;
        const userId = req.session.user.id;

        const { changes } = await db.runAsync(
            'DELETE FROM Favorites WHERE user_id = ? AND imdbID = ?',
            userId, imdbID
        );

        if (changes > 0) res.json({ success: true, message: 'Removed from favorites' });
        else res.status(404).json({ success: false, message: 'Favorite not found' });

    } catch (error) {
        console.error('Remove favorite error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

app.get('/favorites', isAuthenticated, async (req, res) => {
    try {
        const userId = req.session.user.id;
        const favorites = await db.allAsync(
            'SELECT imdbID FROM Favorites WHERE user_id = ?',
            userId
        );

        res.json({ 
            success: true, 
            favorites: favorites.map(f => f.imdbID) 
        });

    } catch (error) {
        console.error('Get favorites error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Protected Routes
app.get('/api/user', (req, res) => {
    if (req.session.user) res.json({ success: true, user: req.session.user });
    else res.status(401).json({ success: false, message: 'Unauthorized' });
});


// Links Management
app.post('/:movieId/links', isAuthenticated, async (req, res) => {
    try {
        const { movieId } = req.params;
        const { name, url, description, isPrivate } = req.body;
        const userId = req.session.user.id;

        const { lastID } = await db.runAsync(
            `INSERT INTO Links (movieId, userId, name, url, description, isPrivate) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            movieId, userId, name, url, description, isPrivate ? 1 : 0
        );

        res.status(201).json({ success: true, linkId: lastID });

    } catch (error) {
        console.error('Add link error:', error);
        res.status(500).json({ success: false, message: 'Failed to add link' });
    }
});

app.get('/:movieId/links', async (req, res) => {
    try {
        const { movieId } = req.params;
        const { sortBy = 'rating', page = 1, limit = 10, public = 'true' } = req.query;
        const offset = (page - 1) * limit;
        const orderBy = sortBy === 'clicks' ? 'clicks DESC' : 'avgRates DESC';

        const links = await db.allAsync(
            `SELECT * FROM Links 
             WHERE movieId = ? AND isPrivate = ? 
             ORDER BY ${orderBy} 
             LIMIT ? OFFSET ?`,
            movieId, public === 'true' ? 0 : 1, limit, offset
        );
        
        res.json({ success: true, links });

    } catch (error) {
        console.error('Get links error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch links' });
    }
});

app.put('/:movieId/links/:linkId', isAuthenticated, async (req, res) => {
    try {
        const { linkId } = req.params;
        const { name, url, description, isPrivate } = req.body;

        const { changes } = await db.runAsync(
            `UPDATE Links 
             SET name = ?, url = ?, description = ?, isPrivate = ? 
             WHERE id = ?`,
            name, url, description, isPrivate ? 1 : 0, linkId
        );

        if (changes > 0) res.json({ success: true });
        else res.status(404).json({ success: false, message: 'Link not found' });

    } catch (error) {
        console.error('Update link error:', error);
        res.status(500).json({ success: false, message: 'Failed to update link' });
    }
});

app.delete('/:movieId/links/:linkId', isAuthenticated, async (req, res) => {
    try {
        const { linkId } = req.params;

        const { changes } = await db.runAsync(
            'DELETE FROM Links WHERE id = ?',
            linkId
        );

        if (changes > 0) res.json({ success: true });
        else res.status(404).json({ success: false, message: 'Link not found' });

    } catch (error) {
        console.error('Delete link error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete link' });
    }
});

// Add rate endpoint
app.put('/:movieId/links/:linkId/rate', isAuthenticated, async (req, res) => {
    try {
        const { linkId } = req.params;
        const { rating } = req.body;
        const userId = req.session.user.id;

        if (rating < 0 || rating > 10) {
            return res.status(400).json({ success: false, message: 'Rating must be between 0-10' });
        }

        // Update rating summary
        await db.runAsync(
            `UPDATE Links SET 
                sumRates = sumRates + ?, 
                numRates = numRates + 1,
                avgRates = (sumRates + ?) / (numRates + 1)
             WHERE id = ?`,
            rating, rating, linkId
        );

        res.json({ success: true });

    } catch (error) {
        console.error('Rate link error:', error);
        res.status(500).json({ success: false, message: 'Failed to rate link' });
    }
});

// Add click tracking endpoint
app.put('/:movieId/links/:linkId/clicks', async (req, res) => {
    try {
        const { linkId } = req.params;

        await db.runAsync(
            'UPDATE Links SET clicks = clicks + 1 WHERE id = ?',
            linkId
        );

        res.json({ success: true });

    } catch (error) {
        console.error('Track click error:', error);
        res.status(500).json({ success: false, message: 'Failed to track click' });
    }
});

app.get('/public', async (req, res) => {
    try {
        const links = await db.allAsync(
            'SELECT * FROM Links WHERE isPrivate = 0'
        );
        res.json({ success: true, links });
    } catch (error) {
        console.error('Error fetching public links:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch public links' });
    }
});

// Update existing POST endpoint to include new columns
app.post('/:movieId/links', isAuthenticated, async (req, res) => {
    try {
        const { movieId } = req.params;
        const { name, url, description, isPrivate } = req.body;
        const userId = req.session.user.id;

        const { lastID } = await db.runAsync(
            `INSERT INTO Links (movieId, userId, name, url, description, isPrivate, sumRates, numRates, avgRates, clicks) 
             VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
            movieId, userId, name, url, description, isPrivate ? 1 : 0
        );

        res.status(201).json({ success: true, linkId: lastID });

    } catch (error) {
        console.error('Add link error:', error);
        res.status(500).json({ success: false, message: 'Failed to add link' });
    }
});


app.get('/admin', isAuthenticated, async (req, res) => {
    try {   
        const links = await db.allAsync(`
            SELECT 
                Links.id, Links.movieId, Links.clicks, Links.isPrivate,
                Users.firstname AS username
            FROM Links
            LEFT JOIN Users ON Links.userId = Users.id
            ORDER BY Links.clicks DESC
        `);

        const enhancedLinks = await Promise.all(links.map(async (link) => {
            try {
                const response = await fetch(
                    `https://www.omdbapi.com/?apikey=${API_KEY}&i=${link.movieId}`
                );
                const movieData = await response.json();
                return {
                    ...link,
                    movieTitle: movieData.Title || 'Unknown Title',
                };
            } catch (error) {
                console.error('Error fetching movie title:', error);
                return { ...link, movieTitle: 'Unknown Title' };
            }
        }));

        res.json({ success: true, links: enhancedLinks });

    } catch (error) {
        console.error('Admin links error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch admin data',
            error: error.message 
        });
    }
});

// Serve static files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'Client', 'main.html'));
});

app.get('/index.html', isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'Client', 'index.html'));
});

app.get('/favorites.html', isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'Client', 'favorites.html'));
});

app.get('/details.html', isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'Client', 'details.html'));
});

// Start server
const PORT = 5000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});