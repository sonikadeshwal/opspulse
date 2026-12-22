import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
});

export const Counter = mongoose.model('Counter', counterSchema);

/**
 * Atomically generates the next sequential number for a given key (e.g. "incident").
 */
export async function nextSequence(name, startAt = 1000) {
  await Counter.findByIdAndUpdate(
    name,
    { $setOnInsert: { seq: startAt } },
    { upsert: true }
  );
  const doc = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true }
  );
  return doc.seq;
}
