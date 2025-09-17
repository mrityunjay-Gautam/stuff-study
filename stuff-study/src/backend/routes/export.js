const express = require('express');
const router = express.Router();
const ScoreCard = require('../models/ScoreCard');

router.get('/scorecards', async (req, res) => {
  try {
    const items = await ScoreCard.find({}).sort({ createdAt: -1 }).lean();
    res.json(items);
  } catch (err) {
    console.error('export scorecards error', err);
    res.status(500).json({ error: 'failed' });
  }
});

module.exports = router;
