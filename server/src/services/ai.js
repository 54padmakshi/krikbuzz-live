import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey && apiKey !== 'your_gemini_api_key_here' ? new GoogleGenAI({ apiKey }) : null;

const BANNED_WORDS = ['abuse', 'idiot', 'stupid', 'hate', 'scam', 'spam', 'fuck', 'shit'];

export async function generateBallCommentary(ball) {
  const fallback = ball.isWicket
    ? `WICKET! ${ball.bowler} strikes to dismiss ${ball.batter}!`
    : ball.runs === 6
      ? `MASSIVE SIX! ${ball.batter} launches ${ball.bowler} into the stands.`
      : ball.runs === 4
        ? `FOUR! Crisp shot from ${ball.batter} off ${ball.bowler}.`
        : `${ball.bowler} to ${ball.batter}: ${ball.runs + ball.extras} run(s) (${ball.extraType === 'none' ? 'legal' : ball.extraType}).`;

  if (!ai) return fallback;

  try {
    const prompt = `Write exactly ONE short, exciting cricket commentary line (under 18 words) using ONLY this ball data. Do not invent any player stats or match context:\n${JSON.stringify(ball)}`;
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return res.text?.trim() || fallback;
  } catch {
    return fallback;
  }
}

export async function moderateChatMessage(text) {
  const lower = text.toLowerCase();
  if (BANNED_WORDS.some((word) => lower.includes(word))) {
    return { allowed: false, reason: 'Message contains abusive or disallowed language.' };
  }

  if (!ai) return { allowed: true };

  try {
    const prompt = `You are a chat moderator for a live cricket app. Reply strictly with YES if this message is safe, or NO if it contains abuse, hate speech, harassment, or spam.\nMessage: "${text}"`;
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    const verdict = (res.text || '').trim().toUpperCase();
    if (verdict.startsWith('NO')) {
      return { allowed: false, reason: 'Flagged by AI moderation.' };
    }
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

export async function answerMatchQuestion(question, stats) {
  if (!ai) {
    return `Based on stored data (${stats.totalBalls} balls): ${stats.summary}`;
  }

  try {
    const prompt = `You are Krikbuzz Live's match analyst. Answer the user's question using ONLY the verified JSON match stats below. Never invent any number, player, or event. If the data cannot answer the question, explicitly say you do not have that data.\n\nStats:\n${JSON.stringify(stats)}\n\nQuestion: ${question}`;
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return res.text?.trim() || stats.summary;
  } catch {
    return `Based on stored data (${stats.totalBalls} balls): ${stats.summary}`;
  }
}