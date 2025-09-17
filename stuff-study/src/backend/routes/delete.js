// Purpose: /api/delete/:jobId - delete DB record and remove uploaded file
const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const NoteJob = require('../models/NoteJob');

const router = express.Router();
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

router.delete('/:jobId', async (req, res) => {
  try {
    const job = await NoteJob.findById(req.params.jobId);
    if (!job) return res.status(404).json({ error: 'Job not found' });

    // delete file if exists
    if (job.filename) {
      try {
        await fs.unlink(path.join(UPLOADS_DIR, job.filename));
      } catch (e) { /* ignore */ }
    }

    await NoteJob.deleteOne({ _id: job._id });
    res.json({ success: true });
  } catch (err) {
    console.error('Delete error', err);
    res.status(500).json({ error: 'Failed to delete job' });
  }
});

module.exports = router;

