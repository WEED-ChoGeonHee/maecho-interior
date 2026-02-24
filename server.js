const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure upload directories exist
const uploadDirs = ['uploads/photos', 'uploads/blueprints', 'uploads/drawings'];
uploadDirs.forEach(dir => {
    const fullPath = path.join(__dirname, dir);
    if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
    }
});

// Middleware
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(session({
    secret: 'maecho-interior-design-secret-key-2026',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Auth middleware
function requireAuth(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: '로그인이 필요합니다.' });
    }
    next();
}

// Make auth middleware available to routes
app.use((req, res, next) => {
    req.requireAuth = requireAuth;
    next();
});

// Routes
const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const photoRoutes = require('./routes/photos');
const blueprintRoutes = require('./routes/blueprints');
const noteRoutes = require('./routes/notes');
const matchingRoutes = require('./routes/matchings');

app.use('/api/auth', authRoutes);
app.use('/api/projects', requireAuth, projectRoutes);
app.use('/api/photos', requireAuth, photoRoutes);
app.use('/api/blueprints', requireAuth, blueprintRoutes);
app.use('/api/notes', requireAuth, noteRoutes);
app.use('/api/matchings', requireAuth, matchingRoutes);

// SPA fallback - serve index.html for non-API routes
app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(__dirname, 'public', 'index.html'));
    }
});

// Initialize database then start server
const { getDbPromise } = require('./db/init');

getDbPromise().then(() => {
    console.log('📦 Database initialized');
    app.listen(PORT, () => {
        console.log(`🏠 MAECHO Interior Design App running at http://localhost:${PORT}`);
    });
}).catch(err => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
});
