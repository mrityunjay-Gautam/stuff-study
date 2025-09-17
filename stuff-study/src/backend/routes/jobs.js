// Purpose: /api/jobs - list jobs, get by id, regenerate job AI outputs
const express = require('express');
const NoteJob = require('../models/NoteJob');
const { callGroqForJob } = require('../utils/openai'); // will call Groq or fallback to devMocks

const router = express.Router();

// GET /api/jobs - list recent jobs
router.get('/', async (req, res) => {
  try {
    const jobs = await NoteJob.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json(jobs);
  } catch (err) {
    console.error('GET /api/jobs error', err);
    res.status(500).json({ error: 'Failed to list jobs' });
  }
});

// GET /api/jobs/:id - job details
router.get('/:id', async (req, res) => {
  try {
    const job = await NoteJob.findById(req.params.id).lean();
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json(job);
  } catch (err) {
    console.error('GET /api/jobs/:id error', err);
    res.status(500).json({ error: 'Failed to get job' });
  }
});

// POST /api/jobs/:id/regenerate - regen AI outputs (summary/flashcards/quiz)
router.post('/:id/regenerate', async (req, res) => {
  try {
    const job = await NoteJob.findById(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });

    // Use the already extracted texts if present, otherwise error
    const chunks = (job.texts && job.texts.length) ? job.texts : [];
    if (!chunks.length) return res.status(400).json({ error: 'No text extracted to regenerate from' });

    // Ask AI wrapper for fresh outputs
    const results = await callGroqForJob(job, chunks);
    job.summary = results.summary || job.summary || '';
    job.flashcards = results.flashcards || job.flashcards || [];
    job.quiz = results.quiz || job.quiz || [];
    await job.save();

    res.json(job);
  } catch (err) {
    console.error('Regenerate error', err);
    res.status(500).json({ error: 'Failed to regenerate', details: String(err.message || err) });
  }
});

module.exports = router;
