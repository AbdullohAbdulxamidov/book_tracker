# Personal Book Tracker Web Application

A full-stack web application designed to help users track their personal reading journey, manage custom book categories, and update reading statuses.

Built as part of the **Web Development** module coursework

## Tech Stack
- **Frontend:** HTML5, CSS3, JavaScript (Fetch API)
- **Backend:** Node.js, Express.js, RESTful API
- **Database:** PostgreSQL
- **Security:** bcryptjs, JSON Web Tokens (JWT), Helmet, CORS

## Database Architecture
The application features a relational PostgreSQL database with three primary entities:
1. `users` — Authentication and user credentials.
2. `categories` — User-defined book categories (isolated per user).
3. `books` — Books linked to user and category with reading status.

## Getting Started (Local Development)

### 1. Prerequisites
- Node.js installed
- PostgreSQL installed and running

### 2. Backend Setup
```bash
cd server
npm install
cp .env.example .env
# Update .env with your PostgreSQL credentials
npm run dev

### 3. Running the Full-Stack Application
1. Navigate to `server/` and install dependencies: `npm install`
2. Configure `.env` using `.env.example`
3. Start the server: `npm run dev`
4. Open `http://localhost:5000` in your browser.