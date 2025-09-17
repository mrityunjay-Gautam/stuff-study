/**
 * backend/utils/openai.js
 * High-level functions used for NoteJob processing: callGroqForJob(job, chunks)
 * Falls back to devMocks when GROQ unavailable or parsing fails.
 */

const groq = require('./groqClient');
const devMocks = require('./devMocks');

const PRACTICE_DEV = String(process.env.PRACTICE_DEV || 'false').toLowerCase() === 'true';

function tryExtractJSONFromText(s) {
  if (!s || typeof s !== 'string') return null;
  const first = s.indexOf('{');
  const last = s.lastIndexOf('}');
  if (first !== -1 && last !== -1 && last > first) {
    try {
      return JSON.parse(s.slice(first, last + 1));
    } catch (e) {}
  }
  const fArr = s.indexOf('[');
  const lArr = s.lastIndexOf(']');
  if (fArr !== -1 && lArr !== -1 && lArr > fArr) {
    try { return JSON.parse(s.slice(fArr, lArr + 1)); } catch (e) {}
  }
  return null;
}

async function callGroqForJob(job, chunks) {
  // job: NoteJob mongoose doc (may be modified by this function)
  // chunks: array of text strings
  try {
    if (PRACTICE_DEV || !process.env.GROQ_API_KEY) {
      // deterministic fallback (dev)
      return devMocks.mockFullJobOutput(job, chunks);
    }

    const prompt = `
You are given source text chunks (from OCR) for a study note. Return a JSON object:
{
  "summary": "brief summary string",
  "flashcards": [ { "q":"question", "a":"answer" }, ... ],
  "quiz": [ { "q":"question", "options":["A","B","C","D"], "answerIndex": 0 }, ... ]
}
Use the chunks to build the content. Return only valid JSON.
Chunks: ${JSON.stringify(chunks.slice(0,8))}
`;
    const text = await groq.ask(prompt);
    // try to parse JSON from the groq text
    const parsed = tryExtractJSONFromText(text);
    if (!parsed) {
      // fallback to devMocks
      return devMocks.mockFullJobOutput(job, chunks);
    }

    const summary = parsed.summary || '';
    const flashcards = Array.isArray(parsed.flashcards) ? parsed.flashcards : [];
    const quiz = Array.isArray(parsed.quiz) ? parsed.quiz : [];

    return { summary, flashcards, quiz };
  } catch (err) {
    console.warn('callGroqForJob failed, falling back to mocks', err && err.message);
    return devMocks.mockFullJobOutput(job, chunks);
  }
}

async function askQuestionOnJob(job, question) {
  try {
    if (PRACTICE_DEV || !process.env.GROQ_API_KEY) {
      return `DEV MODE: Mock answer for "${question}"`;
    }
    const text = await groq.ask(`Based on the job content, answer briefly: ${question}\n\nJob text snippets: ${JSON.stringify((job.texts||[]).slice(0,4))}`);
    return String(text || '').trim();
  } catch (err) {
    return `ERROR: failed to answer question`;
  }
}

module.exports = { callGroqForJob, askQuestionOnJob };
