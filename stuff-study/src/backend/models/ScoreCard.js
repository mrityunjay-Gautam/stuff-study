const mongoose = require('mongoose');

const DetailSchema = new mongoose.Schema({
  qId: String,
  question: String,
  options: { type: [String], default: [] },
  selectedIndex: { type: Number, default: null },
  correctIndex: { type: Number }
}, { _id: false });

const ScoreCardSchema = new mongoose.Schema({
  sessionId: String,
  examType: String,
  topic: String,
  count: Number,
  score: Number,
  maxScore: Number,
  details: { type: [DetailSchema], default: [] },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ScoreCard', ScoreCardSchema);
