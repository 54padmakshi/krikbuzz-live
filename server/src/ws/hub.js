import { WebSocketServer } from 'ws';
import Ball from '../models/Ball.js';

const rooms = new Map(); // matchId -> Set<WebSocket>

export function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const matchId = url.searchParams.get('matchId');
    const since = Number(url.searchParams.get('since') || 0);

    if (!matchId) {
      return ws.close(1008, 'matchId required');
    }

    if (!rooms.has(matchId)) rooms.set(matchId, new Set());
    rooms.get(matchId).add(ws);

    // 1. Replay missed balls in order before live traffic
    try {
      const missed = await Ball.find({ matchId, seq: { $gt: since } })
        .sort({ seq: 1 })
        .lean();

      for (const ball of missed) {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({ type: 'ball', ...ball }));
        }
      }
    } catch (err) {
      console.error('WS replay error:', err.message);
    }

    ws.on('close', () => {
      rooms.get(matchId)?.delete(ws);
    });
  });
}

export function broadcastBall(matchId, ball) {
  const data = typeof ball.toObject === 'function' ? ball.toObject() : ball;
  const payload = JSON.stringify({ type: 'ball', ...data });
  const clients = rooms.get(matchId);
  if (!clients) return;

  for (const ws of clients) {
    if (ws.readyState === ws.OPEN) {
      ws.send(payload);
    }
  }
}