const mongoose = require('mongoose');

const QSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { type: String },
  question: { type: String },
  options: { type: [String], default: [] },
  correctIndex: { type: Number, default: 0 },
  explanation: { type: String, default: '' },
  difficulty: { type: String, default: 'medium' }
}, { _id: false });

const PVQSessionSchema = new mongoose.Schema({
  sessionId: { type: String, unique: true, required: true },
  examType: { type: String },
  topic: { type: String },
  questions: { type: [QSchema], default: [] },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('PVQSession', PVQSessionSchema);
