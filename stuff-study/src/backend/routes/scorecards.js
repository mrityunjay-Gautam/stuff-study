const express = require('express');
const router = express.Router();
const ScoreCard = require('../models/ScoreCard');

// GET all scorecards (ascending by createdAt)
router.get('/', async (req, res) => {
  try {
    const items = await ScoreCard.find({}).sort({ createdAt: 1 }).lean();
    res.json(items);
  } catch (err) {
    console.error('get scorecards error', err);
    res.status(500).json({ error: 'server_error' });
  }
});

// DELETE all
router.delete('/', async (req, res) => {
  try {
    await ScoreCard.deleteMany({});
    res.json({ success: true });
  } catch (err) {
    console.error('delete scorecards error', err);
    res.status(500).json({ error: 'delete_failed' });
  }
});

module.exports = router;
