/**
 * backend/routes/quiz.js
 * GET /api/quiz?jobId=...  -> returns job.quiz; if missing triggers callGroqForJob and saves.
 */

const express = require('express');
const NoteJob = require('../models/NoteJob');
const { callGroqForJob } = require('../utils/openai');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const jobId = req.query.jobId;
    if (!jobId) return res.status(400).json({ error: 'Missing jobId' });

    const job = await NoteJob.findById(jobId);
    if (!job) return res.status(404).json({ error: 'Job not found' });

    // If quiz exists, return it
    if (Array.isArray(job.quiz) && job.quiz.length > 0) {
      return res.json({ quiz: job.quiz });
    }

    // Otherwise generate via Groq (or devMocks fallback inside callGroqForJob)
    job.status = 'processing';
    await job.save();

    const chunks = Array.isArray(job.texts) ? job.texts : [];
    const results = await callGroqForJob(job, chunks);

    job.summary = results.summary || job.summary;
    job.flashcards = results.flashcards || job.flashcards;
    job.quiz = results.quiz || job.quiz;
    job.status = 'done';
    await job.save();

    res.json({ quiz: job.quiz });
  } catch (err) {
    console.error('GET /api/quiz error', err);
    res.status(500).json({ error: 'Failed to fetch/generate quiz' });
  }
});

module.exports = router;
