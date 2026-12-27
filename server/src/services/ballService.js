import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import Prediction from '../models/Prediction.js';
import { broadcastBall } from '../ws/hub.js';
import { generateBallCommentary } from './ai.js';

const BUCKETS = ['0-5', '6-10', '11+'];

function getBucket(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

async function scoreOverPredictions(matchId, innings, over) {
  const overBalls = await Ball.find({ matchId, innings, over }).lean();
  const totalRuns = overBalls.reduce((sum, b) => sum + b.runs + b.extras, 0);
  const actualBucket = getBucket(totalRuns);
  const actualIdx = BUCKETS.indexOf(actualBucket);

  const pending = await Prediction.find({ matchId, innings, over, scored: false });
  for (const pred of pending) {
    const predIdx = BUCKETS.indexOf(pred.bucket);
    const diff = Math.abs(actualIdx - predIdx);
    pred.points = diff === 0 ? 10 : diff === 1 ? 3 : 0;
    pred.scored = true;
    await pred.save();
  }
}

export async function recordBall(matchId, delivery) {
  const {
    runs = 0,
    extras = 0,
    extraType = 'none',
    isLegal = true,
    isWicket = false,
    batter,
    bowler,
  } = delivery;

  const totalRuns = runs + extras;

  const match = await Match.findOneAndUpdate(
    { matchId },
    {
      $inc: {
        lastSeq: 1,
        runs: totalRuns,
        wickets: isWicket ? 1 : 0,
        legalBalls: isLegal ? 1 : 0,
      },
    },
   { returnDocument: 'after' }
  );

  if (!match) throw new Error(`Match ${matchId} not found`);

  const legalBefore = match.legalBalls - (isLegal ? 1 : 0);
  const over = Math.floor(legalBefore / 6) + 1;
  const ballInOver = (legalBefore % 6) + (isLegal ? 1 : 0);

  const ball = await Ball.create({
    matchId,
    seq: match.lastSeq,
    innings: match.innings,
    over,
    ballInOver: Math.max(1, ballInOver),
    runs,
    extras,
    extraType,
    isLegal,
    isWicket,
    batter,
    bowler,
    commentary: '',
  });

  // 1. Broadcast immediately (never block live feed on AI)
  broadcastBall(matchId, ball);

  // 2. If this was the 6th legal ball of the over, score predictions
  if (isLegal && match.legalBalls % 6 === 0) {
    scoreOverPredictions(matchId, match.innings, over).catch(console.error);
  }

  // 3. Generate one-line AI commentary asynchronously
  generateBallCommentary(ball.toObject())
    .then(async (commentary) => {
      await Ball.updateOne({ _id: ball._id }, { $set: { commentary } });
    })
    .catch(console.error);

  return ball;
}