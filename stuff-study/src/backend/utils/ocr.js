// backend/utils/ocr.js
// Handles file reading + summary generation with Groq or dev fallback.

const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse'); // make sure to install: npm install pdf-parse
const NoteJob = require('../models/NoteJob');
const { ask } = require('./groqClient');

// Ensure uploads directory exists
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

async function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

// Extract text from file (supports PDF, txt, fallback to filename if unknown)
async function extractTextFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.pdf') {
    try {
      const dataBuffer = fs.readFileSync(filePath);
      const pdfData = await pdfParse(dataBuffer);
      return pdfData.text || '';
    } catch (err) {
      console.error('PDF parse failed:', err);
      return '';
    }
  }

  if (ext === '.txt' || ext === '.md') {
    try {
      return fs.readFileSync(filePath, 'utf8');
    } catch (err) {
      console.error('Text file read failed:', err);
      return '';
    }
  }

  // Unsupported format fallback
  return '';
}

// Background job to process uploaded file and generate summary
async function processFileJob(jobId) {
  try {
    const job = await NoteJob.findById(jobId);
    if (!job) {
      console.warn(`processFileJob: Job not found ${jobId}`);
      return;
    }

    const filePath = path.join(UPLOADS_DIR, job.filename);
    const text = await extractTextFromFile(filePath);

    let summary = '';
    const practiceDev = String(process.env.PRACTICE_DEV || '').toLowerCase() === 'true';
    const hasGroqKey = !!process.env.GROQ_API_KEY;

    if (practiceDev || !hasGroqKey) {
      // Dev fallback
      summary = `Summary of "${job.originalName}": Contains ${text.length} characters of text. (dev fallback)`;
    } else {
      // Ask Groq for a summary
      const prompt = `
Summarize the following study material into a concise summary with key points and concepts:

${text.slice(0, 6000)} 
      `.trim();

      try {
        summary = await ask(prompt);
      } catch (err) {
        console.error('Groq summarization failed:', err);
        summary = `Summary of "${job.originalName}": AI summarization failed.`;
      }
    }

    await NoteJob.findByIdAndUpdate(jobId, {
      summary,
      status: 'done',
      texts: text ? [text.slice(0, 2000)] : [] // save a preview of extracted text
    });

    console.log(`processFileJob: Summary saved for job ${jobId}`);
  } catch (err) {
    console.error('processFileJob error:', err);
  }
}

module.exports = {
  ensureUploadsDir,
  processFileJob
};
