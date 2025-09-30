const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const mysql = require('mysql2/promise');
const multer = require('multer');

const app = express();
const port = process.env.PORT || 3000;

// Database connection
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'edubuddy',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(session({
    secret: 'your-secret-key',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false }
}));
app.use(express.static(path.join(__dirname, 'public')));

// File upload setup
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage });

// Routes
// User registration
app.post('/register', async (req, res) => {
    try {
        const { fullName, email, password, userType, branch } = req.body;
        
        // Check if user exists
        const [existing] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(400).json({ error: 'Email already exists' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Insert new user
        await pool.query(
            'INSERT INTO users (fullName, email, password, userType, branch, createdAt) VALUES (?, ?, ?, ?, ?, NOW())',
            [fullName, email, hashedPassword, userType, branch || null]
        );

        res.json({ success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// User login
app.post('/login', async (req, res) => {
    try {
        const { email, password, userType } = req.body;
        
        // Find user
        const [users] = await pool.query('SELECT * FROM users WHERE email = ? AND userType = ?', [email, userType]);
        if (users.length === 0) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        const user = users[0];

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        // Set session
        req.session.user = {
            id: user.id,
            fullName: user.fullName,
            email: user.email,
            userType: user.userType,
            branch: user.branch
        };

        res.json({ success: true, userType: user.userType });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get user profile
app.get('/profile', async (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const [users] = await pool.query('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = users[0];
        // Don't send password back
        delete user.password;

        res.json(user);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Student dashboard data
app.get('/student-dashboard', async (req, res) => {
    if (!req.session.user || req.session.user.userType !== 'student') {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        // Get courses for the student
        const [courses] = await pool.query(`
            SELECT c.*, u.fullName AS teacherName 
            FROM student_courses sc
            JOIN courses c ON sc.courseId = c.id
            JOIN users u ON c.teacherId = u.id
            WHERE sc.studentId = ?
        `, [req.session.user.id]);

        // Get assignments
        const [assignments] = await pool.query(`
            SELECT a.*, c.name AS courseName 
            FROM assignments a
            JOIN courses c ON a.courseId = c.id
            JOIN student_courses sc ON c.id = sc.courseId
            WHERE sc.studentId = ?
            ORDER BY a.dueDate ASC
        `, [req.session.user.id]);

        res.json({ courses, assignments });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Teacher dashboard data
app.get('/teacher-dashboard', async (req, res) => {
    if (!req.session.user || req.session.user.userType !== 'teacher') {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        // Get teacher's courses
        const [courses] = await pool.query('SELECT * FROM courses WHERE teacherId = ?', [req.session.user.id]);

        // Get students count per course
        const [studentsCount] = await pool.query(`
            SELECT c.id AS courseId, COUNT(sc.studentId) AS studentCount
            FROM courses c
            LEFT JOIN student_courses sc ON c.id = sc.courseId
            WHERE c.teacherId = ?
            GROUP BY c.id
        `, [req.session.user.id]);

        // Get recent assignments
        const [assignments] = await pool.query(`
            SELECT a.*, c.name AS courseName 
            FROM assignments a
            JOIN courses c ON a.courseId = c.id
            WHERE c.teacherId = ?
            ORDER BY a.dueDate DESC
            LIMIT 5
        `, [req.session.user.id]);

        res.json({ courses, studentsCount, assignments });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// AI Name Generator
app.post('/generate-ai-names', (req, res) => {
    const { theme = 'education', personality = 'friendly' } = req.body;
    
    const themes = {
        education: ['EDDY', 'LEARNIE', 'KNOWLO', 'WISDOM', 'QUIZZO'],
        science: ['NEURA', 'QUANTI', 'BIO', 'CHEMY', 'COSMO'],
        math: ['ALGEB', 'CALCU', 'FRACTI', 'PRIME', 'GEOME'],
        default: ['LEXI', 'MAX', 'ZOEY', 'JARVI', 'NOVA']
    };
    
    const personalities = {
        friendly: ['BUDDY', 'PAL', 'FRIEND', 'COMPA', 'CHUM'],
        professional: ['PRO', 'EXPERT', 'MASTER', 'GURU', 'SAGE'],
        playful: ['SPARK', 'ZIPPY', 'BOUNCE', 'GIGGLE', 'WHIZZ'],
        default: ['AI', 'BOT', 'ASSIST', 'HELP', 'GUIDE']
    };
    
    const themeArray = themes[theme.toLowerCase()] || themes.default;
    const personalityArray = personalities[personality.toLowerCase()] || personalities.default;
    
    const names = [];
    for (let i = 0; i < 4; i++) {
        const themePart = themeArray[Math.floor(Math.random() * themeArray.length)];
        const personalityPart = personalityArray[Math.floor(Math.random() * personalityArray.length)];
        
        let name;
        if (Math.random() > 0.5) {
            name = themePart + personalityPart.slice(0, 2);
        } else {
            name = themePart.slice(0, 3) + personalityPart;
        }
        
        names.push({
            name,
            theme,
            personality
        });
    }
    
    res.json({ names });
});

// Serve static files for all routes
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Initialize database tables
async function initializeDatabase() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                fullName VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                userType ENUM('student', 'teacher') NOT NULL,
                branch VARCHAR(50),
                createdAt DATETIME NOT NULL,
                updatedAt DATETIME NOT NULL
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS courses (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                code VARCHAR(50) NOT NULL,
                teacherId INT NOT NULL,
                description TEXT,
                createdAt DATETIME NOT NULL,
                updatedAt DATETIME NOT NULL,
                FOREIGN KEY (teacherId) REFERENCES users(id)
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS student_courses (
                studentId INT NOT NULL,
                courseId INT NOT NULL,
                enrolledAt DATETIME NOT NULL,
                PRIMARY KEY (studentId, courseId),
                FOREIGN KEY (studentId) REFERENCES users(id),
                FOREIGN KEY (courseId) REFERENCES courses(id)
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS assignments (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                courseId INT NOT NULL,
                dueDate DATETIME NOT NULL,
                createdAt DATETIME NOT NULL,
                updatedAt DATETIME NOT NULL,
                FOREIGN KEY (courseId) REFERENCES courses(id)
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS submissions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                assignmentId INT NOT NULL,
                studentId INT NOT NULL,
                filePath VARCHAR(255) NOT NULL,
                submittedAt DATETIME NOT NULL,
                grade DECIMAL(5,2),
                feedback TEXT,
                FOREIGN KEY (assignmentId) REFERENCES assignments(id),
                FOREIGN KEY (studentId) REFERENCES users(id)
            )
        `);

        console.log('Database tables initialized');
    } catch (error) {
        console.error('Error initializing database:', error);
    }
}

// Start server
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    initializeDatabase();
});
