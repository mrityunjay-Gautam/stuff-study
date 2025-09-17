const crypto = require('crypto');

function seedHash(...parts) {
  const s = parts.join('||');
  return parseInt(crypto.createHash('sha256').update(s).digest('hex').slice(0,8), 16);
}

function makeId(prefix='q', idx=0) {
  return `${prefix}${idx+1}-${Math.random().toString(36).slice(2,8)}`;
}

function generateQuestions(topic='General', examType='NEET', count=15) {
  topic = String(topic).slice(0,120);
  examType = String(examType).toUpperCase();
  const types = ['theoretical','numerical','conceptual'];
  const difficulties = ['easy','medium','hard'];
  const seed = seedHash(examType, topic, String(count));
  const arr = [];
  for (let i = 0; i < count; i++) {
    const qId = makeId('q', i);
    const q = `${examType} — ${topic}: Mock question ${i+1}.`;
    const options = [
      `${topic} option A (${i+1})`,
      `${topic} option B (${i+1})`,
      `${topic} option C (${i+1})`,
      `${topic} option D (${i+1})`
    ];
    const answerIndex = (seed + i) % 4;
    const explanation = `Mock explanation: focus on ${topic}.`;
    const difficulty = difficulties[(seed + i) % difficulties.length];
    const type = types[(seed + i) % types.length];
    arr.push({ id: qId, type, question: q, options, correctIndex: answerIndex, explanation, difficulty });
  }
  return { questions: arr };
}

module.exports = { generateQuestions };
