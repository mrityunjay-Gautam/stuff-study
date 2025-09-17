// Purpose: /api/refresh (POST) - delete all jobs and uploaded files (development convenience)
const express = require('express');
const NoteJob = require('../models/NoteJob');
const path = require('path');
const fs = require('fs').promises;

const router = express.Router();
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

router.post('/', async (req, res) => {
  try {
    // Remove DB records
    await NoteJob.deleteMany({});

    // Remove uploaded files (safe: only tries to delete files inside uploads)
    try {
      const entries = await fs.readdir(UPLOADS_DIR);
      await Promise.all(entries.map(f => fs.unlink(path.join(UPLOADS_DIR, f)).catch(()=>{})));
    } catch (_) {}

    res.json({ success: true });
  } catch (err) {
    console.error('Refresh error', err);
    res.status(500).json({ success: false, error: String(err.message || err) });
  }
});

module.exports = router;
