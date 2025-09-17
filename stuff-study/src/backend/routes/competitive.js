const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const PVQSession = require('../models/PVQSession');
const ScoreCard = require('../models/ScoreCard');
const groq = require('../utils/groqClient');
const devMocks = require('../utils/devMocks');

const PRACTICE_DEV = (process.env.PRACTICE_DEV === 'true');
const GROQ_KEY_PRESENT = Boolean(process.env.GROQ_API_KEY);

function validateInputs(topic, examType, count) {
  if (!topic || String(topic).trim().length === 0) return { valid: false, error: 'missing_topic' };
  if (String(topic).length > 120) return { valid: false, error: 'topic_too_long' };
  const et = String(examType || '').toUpperCase();
  if (!['NEET','JEE'].includes(et)) return { valid: false, error: 'invalid_examType' };
  const allowed = [15,35,45];
  const cnt = Number(count) || 0;
  if (!allowed.includes(cnt)) return { valid: false, error: 'invalid_count' };
  return { valid: true, examType: et, topic: String(topic).trim(), count: cnt };
}

// POST /generate
router.post('/generate', async (req, res) => {
  try {
    const { topic, examType, count } = req.body || {};
    const v = validateInputs(topic, examType, count);
    if (!v.valid) return res.status(400).json({ error: v.error });

    const useDev = PRACTICE_DEV || !GROQ_KEY_PRESENT;
    let questions = null;
    let warning = null;

    if (useDev) {
      questions = devMocks.generateQuestions(v.topic, v.examType, v.count).questions;
    } else {
      try {
        const groqRes = await groq.generateQuestions(v.topic, v.examType, v.count);
        if (!groqRes || !Array.isArray(groqRes.questions) || groqRes.questions.length !== v.count) {
          questions = devMocks.generateQuestions(v.topic, v.examType, v.count).questions;
          warning = 'groq_invalid_response_fallback';
        } else {
          questions = groqRes.questions;
        }
      } catch (e) {
        console.warn('groq error', e && e.message);
        questions = devMocks.generateQuestions(v.topic, v.examType, v.count).questions;
        warning = 'groq_error_fallback';
      }
    }

    const sessionId = uuidv4();
    const sessionDoc = new PVQSession({ sessionId, examType: v.examType, topic: v.topic, questions });
    await sessionDoc.save();

    // Send questions without correctIndex to client
    const publicQuestions = questions.map(q => ({
      id: q.id,
      type: q.type,
      question: q.question,
      options: q.options,
      difficulty: q.difficulty
    }));

    const resp = { sessionId, questions: publicQuestions };
    if (warning) resp.warning = warning;
    res.json(resp);
  } catch (err) {
    console.error('generate error', err);
    res.status(500).json({ error: 'server_error' });
  }
});

// POST /submit
router.post('/submit', async (req, res) => {
  try {
    const { sessionId, answers } = req.body || {};
    if (!sessionId) return res.status(400).json({ error: 'missing_sessionId' });
    const session = await PVQSession.findOne({ sessionId }).lean();
    if (!session) return res.status(400).json({ error: 'session_not_found' });

    const ansArr = Array.isArray(answers) ? answers : [];

    let score = 0;
    const details = [];

    for (const q of session.questions) {
      const given = ansArr.find(a => String(a.id) === String(q.id));
      const selectedIndex = (given && (typeof given.selectedIndex === 'number')) ? Number(given.selectedIndex) : null;
      const correctIndex = Number(q.correctIndex || 0);
      let delta = 0;
      if (selectedIndex === null || selectedIndex === undefined) delta = 0;
      else if (selectedIndex === correctIndex) delta = 4;
      else delta = -1;
      score += delta;
      details.push({
        qId: q.id,
        question: q.question,
        options: q.options,
        selectedIndex: (selectedIndex === null || selectedIndex === undefined) ? null : selectedIndex,
        correctIndex
      });
    }

    const maxScore = session.questions.length * 4;
    const scoreCard = new ScoreCard({
      sessionId,
      examType: session.examType,
      topic: session.topic,
      count: session.questions.length,
      score,
      maxScore,
      details
    });
    await scoreCard.save();

    res.json({ scoreCard });
  } catch (err) {
    console.error('submit error', err);
    res.status(500).json({ error: 'server_error' });
  }
});

module.exports = router;
