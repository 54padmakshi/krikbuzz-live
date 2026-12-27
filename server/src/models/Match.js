import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, unique: true, index: true }, // e.g., "demo"
    title: { type: String, required: true },
    teams: {
      batting: { type: String, required: true },
      bowling: { type: String, required: true },
    },
    status: { type: String, enum: ['live', 'completed', 'paused'], default: 'live' },
    innings: { type: Number, default: 1 },
    lastSeq: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Match', matchSchema);