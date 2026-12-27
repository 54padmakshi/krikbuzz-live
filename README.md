# Krikbuzz Live

A real-time cricket match centre featuring live ball-by-ball streaming, fan authentication, over-by-over predictions with a leaderboard, moderated live chat, and an "Ask the match" stats Q&A.

## Live Demo
- **Frontend (Vercel):** https://krikbuzz-live-pied-five.vercel.app/
- **Backend API (Render):** https://krikbuzz-live-j1oa.onrender.com

## Features
- **Live Ball-by-Ball Streaming:** Low-latency updates delivered via WebSockets with automatic reconnect and missed-ball replay (`since` sequence tracking).
- **Fan Authentication:** Secure signup and login powered by JWT.
- **Predictions & Leaderboard:** Over-by-over fan predictions with scoring.
- **Live Chat:** Moderated match chat.
- **Ask the Match:** Q&A for live match stats with optional Gemini API integration and fallback handling.

## Tech Stack
- **Frontend:** React, Vite, WebSocket API
- **Backend:** Node.js, Express, WebSockets (`ws`)
- **Database:** MongoDB Atlas (Mongoose)
- **Hosting:** Vercel (Client), Render (Server)

## Project Structure
```text
krikbuz/
├── client/                 # React + Vite frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       └── hooks/
│           └── useMatchSocket.js
└── server/                 # Express + WebSocket backend
    ├── package.json
    ├── server.js
    └── src/
        ├── models/
        ├── middleware/
        ├── services/
        ├── routes/
        └── ws/
