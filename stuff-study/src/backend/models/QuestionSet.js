// backend/models/QuestionSet.js
// Purpose: Persist generated competitive question sets (server-side, includes correct answers).

const mongoose = require('mongoose');

const OptionSchema = new mongoose.Schema({
  text: { type: String, required: true }
}, { _id: false });

const QuestionSchema = new mongoose.Schema({
  qid: { type: String, required: true }, // server-generated id for the question
  q: { type: String, required: true },
  options: [{ type: String, required: true }], // array of 4 option strings
  answerIndex: { type: Number, required: true }, // 0..3
  explanation: { type: String, default: '' },
  meta: { type: Object, default: {} }
}, { _id: false });

const QuestionSetSchema = new mongoose.Schema({
  setId: { type: String, required: true, unique: true },
  topic: { type: String, required: true },
  examType: { type: String, enum: ['neet','jee','other'], default: 'neet' },
  count: { type: Number, required: true },
  questions: [QuestionSchema],
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('QuestionSet', QuestionSetSchema);
