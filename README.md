# CampusHub AI 🎓

An AI-powered Smart Campus Ecosystem connecting Students, Teachers, and Administrators.

## 🚀 Overview

CampusHub is a full-stack platform designed to streamline campus management, academic collaboration, AI-assisted learning, doubt solving, and institutional analytics.

## 📁 Repository Structure

```
campus-hub-ai/
├── backend/       # Node.js / Express demo API and in-memory student services
├── frontend/      # React / Vite frontend application
└── package.json   # Monorepo task scripts
```

## 🛠️ Getting Started

### Prerequisites
- Node.js (v20 or newer recommended)
- npm or pnpm

### Installation

```bash
# Clone the repository
git clone https://github.com/sudipc2004/CampusHub.git
cd CampusHub

# Install frontend dependencies
cd frontend
npm install

# Install backend dependencies
cd ../backend
npm install
```

### Running Locally

From the root directory:

```bash
# Start Frontend (React + Vite)
npm run dev:frontend

# Start Backend (Express API)
npm run dev:backend
```

### Demo role access

No Google OAuth, database, session, or JWT setup is needed. Copy the backend environment template:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

Click **Login** and choose Student, Teacher, or Admin. The **Login** and **Register** buttons open the selected dashboard directly; they create no account and ask for no credentials. You can also use `/dashboard`, `/teacher`, and `/admin`.

Student dashboards, groups, bookings, quiz attempts, notifications, and uploaded notes use in-memory demo data; changes reset when the backend restarts. All API routes, including admin routes, are unauthenticated. Do not expose this setup to production or real user data.

### Optional AI setup

The Student section works without an AI provider: quizzes are server-graded, the doubt solver searches included/uploaded notes and returns matching excerpts, and quiz generation can reuse included question sets. To enable generated explanations and custom quiz questions:

1. Create an API key with your AI provider account.
2. Add it to `backend/.env` as `OPENAI_API_KEY=...`. Keep this key on the backend; never put it in `frontend/.env` or commit it.
3. Optionally set `OPENAI_MODEL=gpt-4o-mini` (the default).
4. Restart the backend. Requests to the AI provider are made by the backend only.

Run the frontend and backend in separate terminals. The backend listens on port `5000`; development CORS accepts local Vite origins such as `localhost:5173` or `localhost:5174` if Vite selects another port. In production, set `CLIENT_URL` to the exact frontend origin. `VITE_API_BASE_URL` in `frontend/.env` can point the frontend to a different API URL.

The current knowledge-base uploader accepts `.txt` and `.md` files up to 250 KB. Uploaded note contents are searchable while the backend is running, but are not stored on disk.

## 🌟 Key Features

- **Student learning tools**: Revision plans, server-graded quizzes, study groups, teacher session requests, analytics, achievements, notifications, and searchable course notes.
- **Optional AI**: OpenAI can generate note-grounded explanations and custom topic quizzes; local search and included quizzes work without an API key.
- **Role-Based Portals**: Dedicated interfaces for Students, Teachers, and Admins.

## 📄 License

MIT
