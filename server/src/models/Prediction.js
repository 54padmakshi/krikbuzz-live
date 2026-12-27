import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    scored: { type: Boolean, default: false },
    points: { type: Number, default: 0 }, // 10 = exact, 3 = adjacent, 0 = miss
  },
  { timestamps: true }
);

// Prevents duplicate predictions by the same fan for the same over
predictionSchema.index(
  { matchId: 1, userId: 1, innings: 1, over: 1 },
  { unique: true }
);

export default mongoose.model('Prediction', predictionSchema);