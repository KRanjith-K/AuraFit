-- MySQL Schema for Smart Fitness and Health Application
-- This schema matches the SQLite design but is optimized for MySQL/MariaDB engines.

CREATE DATABASE IF NOT EXISTS fitness_health;
USE fitness_health;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    gender VARCHAR(10) DEFAULT 'Male',
    age INT DEFAULT 25,
    weight FLOAT DEFAULT 70.0,
    height FLOAT DEFAULT 170.0,
    fitness_goal VARCHAR(30) DEFAULT 'Maintain Fitness',
    emergency_contact_name VARCHAR(100) DEFAULT '',
    emergency_contact_phone VARCHAR(20) DEFAULT '',
    emergency_contact_relation VARCHAR(50) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Daily Metrics Table
CREATE TABLE IF NOT EXISTS daily_metrics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    date DATE NOT NULL,
    steps INT DEFAULT 0,
    calories_burned INT DEFAULT 0,
    water_intake INT DEFAULT 0, -- in ml
    heart_rate INT DEFAULT 72,
    sleep_hours FLOAT DEFAULT 0.0,
    weight FLOAT DEFAULT NULL,
    bmi FLOAT DEFAULT NULL,
    UNIQUE KEY unique_user_date (user_id, date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Habits Table
CREATE TABLE IF NOT EXISTS habits (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    date DATE NOT NULL,
    habit_name VARCHAR(100) NOT NULL,
    completed TINYINT(1) DEFAULT 0,
    UNIQUE KEY unique_user_habit_date (user_id, date, habit_name),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Meals Table
CREATE TABLE IF NOT EXISTS meals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    date DATE NOT NULL,
    meal_type VARCHAR(20) NOT NULL, -- 'Breakfast', 'Lunch', 'Dinner', 'Snack'
    food_name VARCHAR(150) NOT NULL,
    calories INT DEFAULT 0,
    protein FLOAT DEFAULT 0.0,
    carbs FLOAT DEFAULT 0.0,
    fat FLOAT DEFAULT 0.0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Workouts Table
CREATE TABLE IF NOT EXISTS workouts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    date DATE NOT NULL,
    exercise_name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL, -- 'Cardio', 'Strength', 'Flexibility'
    duration INT DEFAULT 0, -- in minutes
    calories_burned INT DEFAULT 0,
    completed TINYINT(1) DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
