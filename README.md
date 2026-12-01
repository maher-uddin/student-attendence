# Student Attendance Tracker

A full-stack attendance management app built with React (Vite), plain CSS, JavaScript, Express.js, and MongoDB.

## Features
- Dashboard with total students, present, absent, and attendance percentage
- Add and remove students
- Mark attendance for a selected date
- Update attendance records by changing a student's status
- View attendance records by date
- MongoDB persistence through an Express REST API
- Responsive layout

> This starter project does not include login/roles. Add authentication and authorization before deploying it for real student data.

## Requirements
- Node.js 18+
- MongoDB running locally, or a MongoDB Atlas connection string

## 1. Start the backend
```bash
cd server
npm install
```
Copy `.env.example` to `.env` and set `MONGO_URI`. Then:
```bash
npm run dev
```
The API runs at `http://localhost:5000`.

## 2. Start the frontend
Open another terminal:
```bash
cd client
npm install
npm run dev
```
Open the URL printed by Vite (usually `http://localhost:5173`).

## API endpoints
- `GET /api/students` — list students
- `POST /api/students` — add student `{ name, rollNumber, className }`
- `DELETE /api/students/:id` — delete student and their attendance
- `GET /api/attendance?date=YYYY-MM-DD` — attendance for a date
- `POST /api/attendance/bulk` — save attendance `{ date, records: [{ studentId, status }] }`
- `GET /api/attendance/summary?date=YYYY-MM-DD` — summary for a date

## Notes
- Dates are stored as `YYYY-MM-DD` strings to avoid timezone shifting.
- A student can have only one attendance record per date.
