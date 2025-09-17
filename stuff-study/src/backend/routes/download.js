// Purpose: /api/download/:jobId - export flashcards as CSV (Anki-compatible)
const express = require('express');
const NoteJob = require('../models/NoteJob');

const router = express.Router();

function escapeCsvCell(s='') {
  if (s == null) return '';
  const cell = String(s).replace(/\r\n/g, '\n').replace(/\n/g, '\\n');
  if (cell.includes(',') || cell.includes('"') || cell.includes('\n')) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

router.get('/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const format = req.query.format || 'anki'; // currently only anki supported
    const job = await NoteJob.findById(jobId).lean();
    if (!job) return res.status(404).send('Job not found');

    if (format === 'anki') {
      const cards = (job.flashcards || []).map(fc => {
        // Anki CSV: front, back
        return `${escapeCsvCell(fc.q)}\t${escapeCsvCell(fc.a)}`; // use tab to be safe
      }).join('\n');

      const filename = `${(job.title||job._id).replace(/[^\w\-]/g,'_')}_flashcards.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(cards);
    }

    // other formats could be added later
    res.status(400).json({ error: 'Unsupported format' });
  } catch (err) {
    console.error('Download error', err);
    res.status(500).json({ error: 'Failed to prepare download' });
  }
});

module.exports = router;
