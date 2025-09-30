-- Create database
CREATE DATABASE IF NOT EXISTS edubuddy;
USE edubuddy;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    fullName VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    userType ENUM('student', 'teacher') NOT NULL,
    branch VARCHAR(50),
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL
);

-- Courses table
CREATE TABLE IF NOT EXISTS courses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    teacherId INT NOT NULL,
    description TEXT,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (teacherId) REFERENCES users(id)
);

-- Student-Course enrollment table
CREATE TABLE IF NOT EXISTS student_courses (
    studentId INT NOT NULL,
    courseId INT NOT NULL,
    enrolledAt DATETIME NOT NULL,
    PRIMARY KEY (studentId, courseId),
    FOREIGN KEY (studentId) REFERENCES users(id),
    FOREIGN KEY (courseId) REFERENCES courses(id)
);

-- Assignments table
CREATE TABLE IF NOT EXISTS assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    courseId INT NOT NULL,
    dueDate DATETIME NOT NULL,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    FOREIGN KEY (courseId) REFERENCES courses(id)
);

-- Submissions table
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
);

-- Sample data
INSERT INTO users (fullName, email, password, userType, branch, createdAt, updatedAt) VALUES 
('Teacher One', 'teacher@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMy.Mqrq8Ls5fz5z6HGJ2sji6pDtx8Y6X3W', 'teacher', NULL, NOW(), NOW()),
('Student One', 'student1@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMy.Mqrq8Ls5fz5z6HGJ2sji6pDtx8Y6X3W', 'student', 'Computer Science Engineering', NOW(), NOW()),
('Student Two', 'student2@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMy.Mqrq8Ls5fz5z6HGJ2sji6pDtx8Y6X3W', 'student', 'Information Technology', NOW(), NOW());

INSERT INTO courses (name, code, teacherId, description, createdAt, updatedAt) VALUES
('Artificial Intelligence', 'CS401', 1, 'Introduction to AI concepts and algorithms', NOW(), NOW()),
('Database Systems', 'CS302', 1, 'Fundamentals of database design and implementation', NOW(), NOW()),
('Advanced Algorithms', 'CS405', 1, 'Advanced algorithmic techniques and analysis', NOW(), NOW());

INSERT INTO student_courses (studentId, courseId, enrolledAt) VALUES
(2, 1, NOW()),
(2, 2, NOW()),
(3, 1, NOW()),
(3, 3, NOW());

INSERT INTO assignments (title, description, courseId, dueDate, createdAt, updatedAt) VALUES
('AI Project Proposal', 'Submit a 2-page proposal for your AI project', 1, DATE_ADD(NOW(), INTERVAL 7 DAY), NOW(), NOW()),
('Database Schema Design', 'Design a database schema for a library system', 2, DATE_ADD(NOW(), INTERVAL 3 DAY), NOW(), NOW()),
('Algorithm Problem Set', 'Solve the given algorithm problems', 3, DATE_ADD(NOW(), INTERVAL 14 DAY), NOW(), NOW());
