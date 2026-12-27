import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true }, // 1-indexed over number
    ballInOver: { type: Number, required: true }, // 1-6 for legal balls
    runs: { type: Number, required: true, default: 0 }, // batter runs
    extras: { type: Number, required: true, default: 0 },
    extraType: { type: String, enum: ['none', 'wide', 'noball', 'bye', 'legbye'], default: 'none' },
    isLegal: { type: Boolean, required: true, default: true },
    isWicket: { type: Boolean, required: true, default: false },
    batter: { type: String, required: true },
    bowler: { type: String, required: true },
    commentary: { type: String, default: '' },
  },
  { timestamps: true }
);

// Guarantees unique, monotonic sequence numbers per match
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

export default mongoose.model('Ball', ballSchema);