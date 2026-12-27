import { recordBall } from './ballService.js';

const BATTERS = ['V. Kohli', 'R. Sharma', 'S. Gill', 'S. Yadav', 'H. Pandya'];
const BOWLERS = ['P. Cummins', 'M. Starc', 'J. Hazlewood', 'A. Zampa'];

let intervalId = null;

export function generateRandomDelivery() {
  const roll = Math.random();
  const batter = BATTERS[Math.floor(Math.random() * BATTERS.length)];
  const bowler = BOWLERS[Math.floor(Math.random() * BOWLERS.length)];

  if (roll < 0.08) return { runs: 0, extras: 0, extraType: 'none', isLegal: true, isWicket: true, batter, bowler };
  if (roll < 0.14) return { runs: 0, extras: 1, extraType: 'wide', isLegal: false, isWicket: false, batter, bowler };
  if (roll < 0.24) return { runs: 6, extras: 0, extraType: 'none', isLegal: true, isWicket: false, batter, bowler };
  if (roll < 0.42) return { runs: 4, extras: 0, extraType: 'none', isLegal: true, isWicket: false, batter, bowler };
  if (roll < 0.72) return { runs: 1, extras: 0, extraType: 'none', isLegal: true, isWicket: false, batter, bowler };
  if (roll < 0.85) return { runs: 2, extras: 0, extraType: 'none', isLegal: true, isWicket: false, batter, bowler };
  return { runs: 0, extras: 0, extraType: 'none', isLegal: true, isWicket: false, batter, bowler };
}

export function startDemoSimulator(matchId = 'demo', intervalMs = 2500) {
  if (intervalId) return;
  intervalId = setInterval(() => {
    recordBall(matchId, generateRandomDelivery()).catch((err) =>
      console.error('Simulator error:', err.message)
    );
  }, intervalMs);
  console.log(`Demo simulator started for "${matchId}" (${intervalMs}ms interval)`);
}