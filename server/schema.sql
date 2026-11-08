-- 1. Users Table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Categories Table
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    -- A user cannot create duplicated categories
    CONSTRAINT unique_user_category UNIQUE (user_id, name)
);

-- 3. Books Table
CREATE TABLE books (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- If a category is deleted, book won't be deleted and category value will be NULL
    category_id INT REFERENCES categories(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    author VARCHAR(150) NOT NULL,
    -- 'Reading', 'Completed', 'Plan to Read'
    status VARCHAR(20) DEFAULT 'Plan to Read',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);