const express = require('express');
const router = express.Router();
const groq = require('../utils/groqClient');

const PRACTICE_DEV = (process.env.PRACTICE_DEV === 'true');

router.post('/', async (req, res) => {
  try {
    const { question } = req.body || {};
    if (!question || String(question).trim().length === 0) return res.status(400).json({ error: 'missing_question' });

    if (PRACTICE_DEV || !process.env.GROQ_API_KEY) {
      return res.json({ answer: `DEV MODE: Short answer for: "${String(question).slice(0,200)}"` });
    }

    try {
      const answer = await groq.ask(question);
      return res.json({ answer: answer || '' });
    } catch (e) {
      console.warn('groq ask failed', e && e.message);
      return res.json({ answer: 'ERROR: AI service failed' });
    }
  } catch (err) {
    console.error('qna route error', err);
    res.status(500).json({ error: 'server_error' });
  }
});

module.exports = router;

