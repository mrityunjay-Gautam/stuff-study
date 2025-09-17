// backend/utils/groqClient.js
// Groq wrapper with batching support for large counts, robust parsing, and now summaries.

const axios = require('axios');

/**
 * Configuration
 */
const GROQ_API_URL = process.env.GROQ_API_URL || 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_API_KEY = process.env.GROQ_API_KEY || null;
const MODEL = process.env.GROQ_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct';
const MAX_BATCH = 15; // max questions per Groq call (tunable)

/**
 * Helpers: find first non-empty string deep inside an object
 */
function findFirstString(obj) {
  if (!obj) return null;
  if (typeof obj === 'string' && obj.trim()) return obj.trim();
  if (Array.isArray(obj)) {
    for (const it of obj) {
      const s = findFirstString(it);
      if (s) return s;
    }
    return null;
  }
  if (typeof obj === 'object') {
    for (const k of Object.keys(obj)) {
      const s = findFirstString(obj[k]);
      if (s) return s;
    }
  }
  return null;
}

/**
 * Attempt to parse the first JSON array/object found inside a text string.
 */
function extractJsonFromText(text) {
  if (!text || typeof text !== 'string') return null;
  const firstObj = text.indexOf('{');
  const firstArr = text.indexOf('[');
  let start = -1;
  if (firstObj === -1 && firstArr === -1) return null;
  if (firstObj === -1) start = firstArr;
  else if (firstArr === -1) start = firstObj;
  else start = Math.min(firstObj, firstArr);

  const openChar = text[start];
  const closeChar = openChar === '{' ? '}' : ']';
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        const candidate = text.slice(start, i + 1);
        try {
          return JSON.parse(candidate);
        } catch (e) {
          // fallthrough
        }
      }
    }
  }
  return null;
}

/**
 * Normalize returned question objects into:
 * { id, type, question, options[4], correctIndex, explanation, difficulty }
 */
function normalizeQuestions(parsed, count) {
  if (!parsed) return null;
  let arr = null;
  if (Array.isArray(parsed.questions)) arr = parsed.questions;
  else if (Array.isArray(parsed)) arr = parsed;
  else if (Array.isArray(parsed.data)) arr = parsed.data;
  else {
    for (const k of Object.keys(parsed)) {
      if (Array.isArray(parsed[k])) { arr = parsed[k]; break; }
    }
  }
  if (!Array.isArray(arr)) return null;

  const out = arr.slice(0, count).map((item, idx) => {
    const id = item.id || item.qId || item.qid || `q${idx + 1}`;
    const question = item.question || item.q || item.text || item.prompt || '';
    const options = (item.options || item.choices || []).slice(0, 4).map(String);
    while (options.length < 4) options.push('Option ' + (options.length + 1));
    const correctIndex = (typeof item.correctIndex === 'number') ? item.correctIndex
      : (typeof item.answerIndex === 'number' ? item.answerIndex : 0);
    const explanation = item.explanation || item.explain || item.explanations || '';
    const difficulty = item.difficulty || item.level || 'medium';
    const type = item.type || 'theoretical';

    return {
      id: String(id),
      type: (['theoretical', 'numerical', 'conceptual'].includes(type) ? type : 'theoretical'),
      question: String(question),
      options,
      correctIndex: Number(correctIndex || 0),
      explanation: String(explanation || ''),
      difficulty: (['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium')
    };
  });

  return { questions: out };
}

/**
 * Single Groq call that asks for `n` questions.
 */
async function callGroqSingleBatch(topic, examType, n, batchIndex = 0, totalBatches = 1) {
  if (!GROQ_API_KEY) throw new Error('no_groq_key');
  const prompt = `
Generate exactly ${n} multiple-choice questions for ${examType} on the topic "${topic}".
Return ONLY valid JSON with a top-level "questions" array.
Each object: {id,type,question,options[4],correctIndex,explanation,difficulty}.
Batch ${batchIndex + 1}/${totalBatches}.
  `.trim();

  const body = {
    model: MODEL,
    messages: [
      { role: 'system', content: 'You are a strict JSON-output generator. Only produce valid JSON for the user request.' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.0,
    max_tokens: 2000
  };

  const headers = { Authorization: `Bearer ${GROQ_API_KEY}` };
  const resp = await axios.post(GROQ_API_URL, body, { headers, timeout: 60000 });
  const data = resp.data;
  const rawText = data?.output_text || data?.choices?.[0]?.message?.content || data?.output?.[0]?.content?.[0]?.text || findFirstString(data) || (typeof data === 'string' ? data : '');
  const parsed = extractJsonFromText(String(rawText || '')) || (data && data.questions ? { questions: data.questions } : null);
  if (!parsed) throw new Error('groq_parse_failed');

  const normalized = normalizeQuestions(parsed, n);
  if (!normalized || !Array.isArray(normalized.questions)) throw new Error('groq_normalize_failed');
  return normalized;
}

/**
 * Public: generateQuestions(topic, examType, count)
 */
async function generateQuestions(topic, examType, count) {
  if (!GROQ_API_KEY) throw new Error('no_groq_key');
  const total = Number(count) || 15;
  if (total <= 0) throw new Error('invalid_count');

  const batches = Math.ceil(total / MAX_BATCH);
  const all = [];
  try {
    if (batches === 1) {
      const res = await callGroqSingleBatch(topic, examType, total, 0, 1);
      all.push(...res.questions);
    } else {
      for (let b = 0; b < batches; b++) {
        const remaining = total - all.length;
        const thisCount = Math.min(MAX_BATCH, remaining);
        const res = await callGroqSingleBatch(topic, examType, thisCount, b, batches);
        if (!res || !Array.isArray(res.questions)) throw new Error('batch_invalid');
        const existing = new Set(all.map(q => q.id));
        for (const q of res.questions) {
          let id = q.id || `q-${all.length + 1}`;
          if (existing.has(id)) {
            let suffix = 1;
            while (existing.has(`${id}-${suffix}`)) suffix++;
            id = `${id}-${suffix}`;
          }
          existing.add(id);
          all.push(Object.assign({}, q, { id }));
        }
      }
    }
    return { questions: all.slice(0, total) };
  } catch (err) {
    throw err;
  }
}

/**
 * QnA
 */
async function ask(question) {
  if (!GROQ_API_KEY) throw new Error('no_groq_key');
  const body = {
    model: MODEL,
    messages: [
      { role: 'system', content: 'You are a helpful assistant. Answer concisely.' },
      { role: 'user', content: String(question) }
    ],
    max_tokens: 1000,
    temperature: 0.0
  };
  const headers = { Authorization: `Bearer ${GROQ_API_KEY}` };
  const resp = await axios.post(GROQ_API_URL, body, { headers, timeout: 60000 });
  const data = resp.data;
  const candidate = data?.output_text || data?.choices?.[0]?.message?.content || data?.output?.[0]?.content?.[0]?.text || findFirstString(data) || (typeof data === 'string' ? data : '');
  return String(candidate || '').trim();
}

/**
 * NEW: Summarization
 */
async function summarize(text) {
  if (!GROQ_API_KEY) throw new Error('no_groq_key');
  const body = {
    model: MODEL,
    messages: [
      { role: 'system', content: 'You are a helpful assistant. Summarize clearly and concisely in under 200 words.' },
      { role: 'user', content: String(text).slice(0, 4000) } // cap size
    ],
    max_tokens: 500,
    temperature: 0.3
  };
  const headers = { Authorization: `Bearer ${GROQ_API_KEY}` };
  const resp = await axios.post(GROQ_API_URL, body, { headers, timeout: 60000 });
  const data = resp.data;
  const summary = data?.output_text || data?.choices?.[0]?.message?.content || findFirstString(data) || '';
  return String(summary || '').trim();
}

module.exports = { ask, generateQuestions, summarize };
