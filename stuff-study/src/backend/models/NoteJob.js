const mongoose = require('mongoose');

const NoteJobSchema = new mongoose.Schema({
  title: String,
  filename: String,
  originalName: String,
  status: { type: String, default: 'uploaded' },
  texts: { type: [String], default: [] },
  summary: String,
  flashcards: { type: Array, default: [] },
  quiz: { type: Array, default: [] },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('NoteJob', NoteJobSchema);
