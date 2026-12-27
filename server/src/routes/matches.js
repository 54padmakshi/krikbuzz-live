import { Router } from 'express';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import Prediction from '../models/Prediction.js';
import ChatMessage from '../models/ChatMessage.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { chatRateLimit } from '../middleware/rateLimit.js';
import { recordBall } from '../services/ballService.js';
import { generateRandomDelivery } from '../services/simulator.js';
import { moderateChatMessage, answerMatchQuestion } from '../services/ai.js';

const router = Router();

// GET /api/matches
router.get('/', async (_req, res) => {
  const matches = await Match.find().lean();
  res.json({ matches });
});

// GET /api/matches/:id/balls?since=<seq>
router.get('/:id/balls', async (req, res) => {
  const since = Number(req.query.since || 0);
  const balls = await Ball.find({ matchId: req.params.id, seq: { $gt: since } })
    .sort({ seq: 1 })
    .lean();
  res.json({ balls });
});

// POST /api/matches/:id/predictions
router.post('/:id/predictions', requireAuth, async (req, res) => {
  try {
    const { innings, over, bucket } = req.body;
    if (!['0-5', '6-10', '11+'].includes(bucket)) {
      return res.status(400).json({ error: 'bucket must be 0-5, 6-10, or 11+' });
    }

    // Lock once the over has started
    const started = await Ball.exists({ matchId: req.params.id, innings, over });
    if (started) {
      return res.status(409).json({ error: 'Prediction locked: this over has already started.' });
    }

    const prediction = await Prediction.create({
      matchId: req.params.id,
      userId: req.user.id,
      userName: req.user.name,
      innings,
      over,
      bucket,
    });

    res.status(201).json({ prediction });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'You already submitted a prediction for this over.' });
    }
    res.status(500).json({ error: err.message });
  }
});

// GET /api/matches/:id/leaderboard
router.get('/:id/leaderboard', async (req, res) => {
  const leaderboard = await Prediction.aggregate([
    { $match: { matchId: req.params.id } },
    {
      $group: {
        _id: '$userId',
        name: { $first: '$userName' },
        points: { $sum: '$points' },
        predictions: { $sum: 1 },
      },
    },
    { $sort: { points: -1 } },
    { $limit: 50 },
  ]);
  res.json({ leaderboard });
});

// POST /api/matches/:id/chat
router.post('/:id/chat', requireAuth, chatRateLimit, async (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'text is required' });
  }

  const mod = await moderateChatMessage(text);
  if (!mod.allowed) {
    return res.status(422).json({ error: mod.reason || 'Message blocked by moderation.' });
  }

  const message = await ChatMessage.create({
    matchId: req.params.id,
    userId: req.user.id,
    userName: req.user.name,
    text: text.trim(),
  });

  res.status(201).json({ message });
});

// POST /api/matches/:id/ask
router.post('/:id/ask', async (req, res) => {
  const { question } = req.body;
  if (!question) {
    return res.status(400).json({ error: 'question is required' });
  }

  const balls = await Ball.find({ matchId: req.params.id }).lean();
  const batterStats = {};
  const bowlerStats = {};
  let totalRuns = 0;
  let wickets = 0;

  for (const b of balls) {
    totalRuns += b.runs + b.extras;
    if (b.isWicket) wickets += 1;
    batterStats[b.batter] = (batterStats[b.batter] || 0) + b.runs;
    if (b.isWicket) bowlerStats[b.bowler] = (bowlerStats[b.bowler] || 0) + 1;
  }

  const topScorer = Object.entries(batterStats).sort((a, b) => b[1] - a[1])[0] || null;
  const topBowler = Object.entries(bowlerStats).sort((a, b) => b[1] - a[1])[0] || null;

  const stats = {
    totalBalls: balls.length,
    totalRuns,
    wickets,
    batterRuns: batterStats,
    bowlerWickets: bowlerStats,
    topScorer: topScorer ? { name: topScorer[0], runs: topScorer[1] } : null,
    topBowler: topBowler ? { name: topBowler[0], wickets: topBowler[1] } : null,
    summary: `Score is ${totalRuns}/${wickets} after ${balls.length} deliveries. Top scorer: ${topScorer ? `${topScorer[0]} (${topScorer[1]})` : 'N/A'}.`,
  };

  const answer = await answerMatchQuestion(question, stats);
  res.json({ answer });
});

// POST /api/matches/:id/simulate (admin only)
router.post('/:id/simulate', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const delivery = req.body?.batter ? req.body : generateRandomDelivery();
    const ball = await recordBall(req.params.id, delivery);
    res.status(201).json({ ball });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;