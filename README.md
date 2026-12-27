# TaskFlow – Project Management Tool

A MERN starter project for CodeAlpha Task 3.

## Features
- JWT registration and login
- Create projects and add team members by email
- Project boards with To Do, In Progress and Completed columns
- Create, edit, delete and assign tasks
- Task comments
- Socket.IO live task/comment refresh for connected project members
- Responsive React UI

## Requirements
- Node.js 18+
- MongoDB Atlas or local MongoDB

## Backend setup
1. Open a terminal in `backend`.
2. Copy `.env.example` to `.env`.
3. Add your MongoDB URI and a private JWT secret to `.env`.
4. Install dependencies and start:
   - `npm install`
   - `npm run dev`

Backend runs at `http://localhost:5000`.

## Frontend setup
1. Open another terminal in `frontend`.
2. Copy `.env.example` to `.env`.
3. Install and start:
   - `npm install`
   - `npm run dev`

Frontend runs at `http://localhost:5173`.

## Notes
- Create an account, then create a project.
- Add collaborators using the email address they registered with.
- Tasks can be assigned to project members.
- This is a learning/starter project, not a production-hardened service.
- Never commit `.env` files. Only commit `.env.example`.
