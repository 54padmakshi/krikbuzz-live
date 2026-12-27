import http from 'http';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import Match from './src/models/Match.js';
import { setupWebSocket } from './src/ws/hub.js';
import authRoutes from './src/routes/auth.js';
import matchRoutes from './src/routes/matches.js';
import { startDemoSimulator } from './src/services/simulator.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(express.json());

// Required contract: Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Mount routes right below app.get('/api/health', ...)
app.use('/api/auth', authRoutes);
app.use('/api/matches', matchRoutes);

// app.use('/api/auth', authRoutes);
// app.use('/api/matches', matchRoutes);

// Attach WebSocket hub at /ws?matchId=<id>&since=<seq>
setupWebSocket(server);

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/krikbuzz_live';

async function seedDemoMatch() {
  await Match.updateOne(
    { matchId: 'demo' },
    {
      $setOnInsert: {
        matchId: 'demo',
        title: 'India vs Australia — Live Demo',
        teams: { batting: 'IND', bowling: 'AUS' },
        status: 'live',
        innings: 1,
        lastSeq: 0,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
      },
    },
    { upsert: true }
  );
  console.log('Seeded/verified demo match');
}

async function start() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');
    await seedDemoMatch();

// Inside start(), right after await seedDemoMatch();
    startDemoSimulator('demo', 2500);
    server.listen(PORT, () => {
      console.log(`Krikbuzz Live API + WS running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();