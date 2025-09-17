// frontend/js/script.js
// Main client-side wiring for PVQs, Upload, Chat, Score Analysis and Export hooks.
// Updated: adds upload summary polling + robust delete scorecards handling,
// keeps original IDs & behavior but fixes bugs you reported.

const $ = id => document.getElementById(id);

/* ----------------- Page switching ----------------- */
function showPage(page) {
  ['upload','pvqs','analysis','chat','jobs'].forEach(p => {
    const el = $(`page-${p}`);
    if (!el) return;
    el.style.display = (p === page) ? 'block' : 'none';
  });
}

// NAV wiring
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.getAttribute('data-page');
    showPage(page);
    if (page === 'analysis') loadScoreAnalysis();
    if (page === 'jobs') loadJobs();
  });
});

/* ================= Upload ================= */

/**
 * Display or update an upload summary block under the upload form.
 * Creates .upload-summary element if not present.
 */
function displayUploadSummary(job) {
  const form = $('upload-form');
  if (!form) return;
  // Remove any previous summary
  let summaryEl = document.querySelector('.upload-summary');
  if (!summaryEl) {
    summaryEl = document.createElement('div');
    summaryEl.className = 'upload-summary';
    form.parentNode.insertBefore(summaryEl, form.nextSibling);
  }
  // Build contents
  const title = job.title || job.originalName || `Job ${job._id || job.jobId || ''}`;
  const status = job.status || 'uploaded';
  const created = job.createdAt ? new Date(job.createdAt).toLocaleString() : '';
  const summaryText = job.summary && job.summary.trim() ? job.summary.trim() : null;

  let html = `<h4>${escapeHtml(title)}</h4><div class="small muted">Status: ${escapeHtml(status)} ${created ? ' • ' + escapeHtml(created) : ''}</div>`;
  if (summaryText) {
    html += `<p>${escapeHtml(summaryText)}</p>`;
  } else {
    html += `<p><em>Summary not ready yet — it may still be processing in background.</em></p>`;
    html += `<div style="margin-top:8px"><button id="try-process-now" class="btn ghost">Try processing now</button></div>`;
  }
  summaryEl.innerHTML = html;

  // wire try-process-now if present
  const tryBtn = document.getElementById('try-process-now');
  if (tryBtn) {
    tryBtn.addEventListener('click', async () => {
      tryBtn.disabled = true;
      tryBtn.textContent = 'Requesting...';
      // Attempt safe POST to /api/upload/process (server may or may not implement)
      try {
        const r = await fetch('/api/upload/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobId: job._id || job.jobId })
        });
        if (r.ok) {
          tryBtn.textContent = 'Processing requested';
        } else {
          tryBtn.textContent = 'Processing request failed';
          // still continue polling
        }
      } catch (err) {
        console.warn('process now request failed', err);
        tryBtn.textContent = 'Processing request failed';
      } finally {
        setTimeout(() => { tryBtn.disabled = false; tryBtn.textContent = 'Try processing now'; }, 2000);
      }
    });
  }
}
// Delete all uploads
const delUploadsBtn = document.getElementById('delete-uploads');
if (delUploadsBtn) {
  delUploadsBtn.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to delete all uploads?')) return;
    try {
      const res = await fetch('/api/upload', { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete uploads');
      const result = await res.json();
      alert(`Deleted ${result.deletedCount || 0} uploads`);
      loadJobs(); // refresh jobs list
    } catch (err) {
      console.error('Delete uploads error:', err);
      alert('Error deleting uploads');
    }
  });
}


/**
 * Escape text for safe insertion into innerHTML
 */
function escapeHtml(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#39;')
    .replaceAll('\n','<br/>');
}

/**
 * Poll jobs list for the freshly uploaded job's summary/status.
 * stops when found or timeout reached.
 */
async function pollJobSummary(jobId, opts = {}) {
  const intervalMs = opts.intervalMs || 2500;
  const timeoutMs = opts.timeoutMs || 60_000; // 60s default
  const start = Date.now();
  const feedback = $('upload-feedback');
  let lastStatus = null;

  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch('/api/upload/jobs');
      if (!r.ok) {
        console.warn('pollJobSummary: jobs fetch not ok', r.status);
        break;
      }
      const jobs = await r.json().catch(()=>[]);
      const job = Array.isArray(jobs) ? jobs.find(j=>String(j._id)===String(jobId) || String(j.jobId)===String(jobId)) : null;
      if (job) {
        // update feedback
        if (job.status && job.status !== lastStatus) {
          lastStatus = job.status;
          if (feedback) feedback.textContent = `Uploaded. Status: ${job.status}`;
        }
        if (job.summary && String(job.summary).trim()) {
          // show the summary block
          displayUploadSummary(job);
          if (feedback) feedback.textContent = 'Uploaded. Summary ready.';
          return job;
        }
        // if status is error, show that
        if (job.status === 'error') {
          displayUploadSummary(job);
          if (feedback) feedback.textContent = 'Uploaded. Processing failed.';
          return job;
        }
      }
    } catch (err) {
      console.warn('pollJobSummary error', err);
      // continue polling until timeout
    }
    await new Promise(r => setTimeout(r, intervalMs));
  }

  // Timeout reached, show a friendly message and the last-known job info (if any)
  if (feedback) feedback.textContent = 'Uploaded. Summary not ready yet — you can try "Try processing now" or come back later.';
  // try to display whatever we have once
  try {
    const r2 = await fetch('/api/upload/jobs');
    if (r2.ok) {
      const jobs = await r2.json().catch(()=>[]);
      const job = Array.isArray(jobs) ? jobs.find(j=>String(j._id)===String(jobId) || String(j.jobId)===String(jobId)) : null;
      if (job) displayUploadSummary(job);
    }
  } catch (e) { /* ignore */ }
  return null;
}

/* Upload form submit: sends file, shows feedback, polls for summary */
$('upload-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fileInput = $('file-input');
  const feedback = $('upload-feedback');
  feedback.textContent = '';
  // remove any previous summary block
  const prev = document.querySelector('.upload-summary');
  if (prev) prev.remove();

  if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
    feedback.textContent = 'Please choose a file.';
    return;
  }
  const fd = new FormData();
  fd.append('file', fileInput.files[0]);
  fd.append('title', $('title')?.value || '');
  feedback.textContent = 'Uploading...';
  try {
    const r = await fetch('/api/upload', { method: 'POST', body: fd });
    // try to parse JSON but be defensive
    let j = null;
    try { j = await r.json(); } catch (err) { j = {}; }
    if (r.ok) {
      const jobId = j.jobId || (j.job && j.job._id) || null;
      feedback.textContent = 'Uploaded. Job ID: ' + (jobId || '');
      fileInput.value = '';
      // refresh jobs list for UI
      await loadJobs();
      // poll for summary (non-blocking)
      if (jobId) {
        // start polling but do not block UI
        pollJobSummary(jobId).catch(err => console.warn('pollJobSummary failed', err));
      } else {
        // fallback: try to show any job with same filename/title
        setTimeout(loadJobs, 800);
      }
    } else {
      feedback.textContent = 'Upload failed: ' + (j && (j.error || j.message) ? (j.error || j.message) : 'unknown');
    }
  } catch (err) {
    console.error(err);
    feedback.textContent = 'Network error';
  }
});


/* ================= PVQs (generate + submit) ================= */
let currentSessionId = null;
let currentQuestions = [];

$('pvq-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const topic = $('pvq-topic').value.trim();
  const examType = $('exam-type').value;
  const count = Number($('pvq-count').value);
  if (!topic) { alert('Enter topic'); return; }
  const container = $('pvq-container');
  container.innerHTML = '<div class="muted">Generating questions...</div>';
  try {
    const r = await fetch('/api/competitive/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, examType, count })
    });
    let j = {};
    try { j = await r.json(); } catch (err) { j = {}; }
    if (!r.ok) {
      container.textContent = 'Failed: ' + (j.error || 'unknown');
      return;
    }
    currentSessionId = j.sessionId;
    currentQuestions = j.questions || [];
    renderQuestions(currentQuestions);
  } catch (err) {
    console.error(err);
    container.textContent = 'Network error';
  }
});

// PVQs Clear button - fully reset form & container
$('pvq-clear')?.addEventListener('click', () => {
  const container = $('pvq-container');
  if (container) container.innerHTML = '';
  if ($('pvq-topic')) $('pvq-topic').value = '';
  if ($('pvq-count')) $('pvq-count').selectedIndex = 0; // reset to first option
  if ($('exam-type')) $('exam-type').selectedIndex = 0;
  currentSessionId = null;
  currentQuestions = [];
});


function renderQuestions(questions) {
  const container = $('pvq-container');
  container.innerHTML = '';
  const form = document.createElement('form');

  // For large numbers create a scrollable container
  const listWrap = document.createElement('div');
  listWrap.style.maxHeight = '520px';
  listWrap.style.overflow = 'auto';
  listWrap.style.paddingRight = '8px';

  questions.forEach((q, idx) => {
    const card = document.createElement('div');
    card.className = 'card question';
    const qtitle = document.createElement('div');
    qtitle.innerHTML = `<h4>${idx + 1}. ${escapeHtml(q.question)}</h4>`;
    card.appendChild(qtitle);

    const opts = document.createElement('div');
    opts.className = 'options';
    q.options.forEach((opt, i) => {
      const id = `opt-${q.id}-${i}`;
      const label = document.createElement('label');
      label.style.display = 'block';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `opt-${q.id}`;
      input.value = String(i);
      input.id = id;
      label.appendChild(input);
      const span = document.createElement('span');
      span.innerHTML = escapeHtml(' ' + opt);
      label.appendChild(span);
      opts.appendChild(label);
    });

    card.appendChild(opts);
    listWrap.appendChild(card);
  });

  form.appendChild(listWrap);

  const submitBtn = document.createElement('button');
  submitBtn.type = 'button';
  submitBtn.textContent = 'Submit Answers';
  submitBtn.className = 'btn primary';
  submitBtn.style.marginTop = '12px';
  submitBtn.addEventListener('click', submitAnswers);
  form.appendChild(submitBtn);

  container.appendChild(form);
}

async function submitAnswers() {
  if (!currentSessionId) return alert('No session — generate first.');
  const answers = currentQuestions.map(q => {
    const radios = document.getElementsByName(`opt-${q.id}`);
    let selected = null;
    for (const r of radios) if (r.checked) { selected = Number(r.value); break; }
    return { id: q.id, selectedIndex: selected === null ? null : selected };
  });

  try {
    const r = await fetch('/api/competitive/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: currentSessionId, answers })
    });
    let j = {};
    try { j = await r.json(); } catch (_) { j = {}; }
    if (!r.ok) { alert('Submit failed: ' + (j.error || 'unknown')); return; }
    displayResults(j.scoreCard);
    // refresh analysis to include new scorecard
    loadScoreAnalysis();
  } catch (err) {
    console.error(err);
    alert('Network error submitting answers');
  }
}

function displayResults(scoreCard) {
  const container = $('pvq-container');
  container.innerHTML = '';
  const header = document.createElement('div');
  header.textContent = `Score: ${scoreCard.score} / ${scoreCard.maxScore}`;
  header.style.fontWeight = '700';
  header.style.marginBottom = '8px';
  container.appendChild(header);

  // show short summary and a details section
  (scoreCard.details || []).forEach((d, idx) => {
    const card = document.createElement('div');
    card.className = 'card';
    const qh = document.createElement('div');
    qh.textContent = `${idx + 1}. ${d.question}`;
    card.appendChild(qh);
    const list = document.createElement('div');
    (d.options || []).forEach((opt, i) => {
      const p = document.createElement('div');
      p.textContent = `${i + 1}. ${opt}`;
      if (i === d.correctIndex) p.style.fontWeight = '700';
      if (d.selectedIndex === null || d.selectedIndex === undefined) {
        // unanswered
      } else if (d.selectedIndex === i) {
        p.style.textDecoration = (i === d.correctIndex) ? 'underline' : 'line-through';
      }
      list.appendChild(p);
    });
    card.appendChild(list);
    container.appendChild(card);
  });
}

/* ================= Score Analysis (improved UI) ================= */
let lineChart = null;
let pieChart = null;

async function loadScoreAnalysis() {
  try {
    const r = await fetch('/api/scorecards');
    if (!r.ok) { console.error('Failed to load scorecards'); return; }
    let items = await r.json().catch(()=>[]);
    // Ensure items sorted descending for readability
    items = (Array.isArray(items) ? items.slice().sort((a,b)=> new Date(b.createdAt) - new Date(a.createdAt)) : []);

    const listContainer = $('scorecards-list');
    if (!listContainer) return;
    listContainer.innerHTML = '';

    if (!items || items.length === 0) {
      listContainer.textContent = 'No saved scorecards yet.';
    } else {
      // Render each scorecard with date/time and a toggleable details view
      items.forEach(card => {
        const wrapper = document.createElement('div');
        wrapper.className = 'card';
        const header = document.createElement('div');
        header.style.display = 'flex';
        header.style.justifyContent = 'space-between';
        header.style.alignItems = 'center';

        const left = document.createElement('div');
        const dt = new Date(card.createdAt).toLocaleString();
        left.innerHTML = `<strong>${escapeHtml(card.topic || card.examType || '')}</strong><div style="font-size:0.9em;color:#555">${escapeHtml(dt)}</div>`;

        const right = document.createElement('div');
        right.innerHTML = `<div style="text-align:right"><strong>${card.score}</strong> / ${card.maxScore}</div><div style="font-size:0.9em;color:#666">${card.count} Qs</div>`;

        header.appendChild(left);
        header.appendChild(right);
        wrapper.appendChild(header);

        // details toggle
        const detailsBtn = document.createElement('button');
        detailsBtn.textContent = 'Show details';
        detailsBtn.style.marginTop = '8px';
        wrapper.appendChild(detailsBtn);

        const detailsDiv = document.createElement('div');
        detailsDiv.style.display = 'none';
        detailsDiv.style.marginTop = '8px';
        detailsDiv.style.borderTop = '1px dashed #ddd';
        detailsDiv.style.paddingTop = '8px';

        // populate details
        if (Array.isArray(card.details) && card.details.length > 0) {
          card.details.forEach((d, idx) => {
            const qDiv = document.createElement('div');
            qDiv.style.marginBottom = '6px';
            const qh = document.createElement('div');
            qh.textContent = `${idx+1}. ${d.question}`;
            qh.style.fontWeight = '600';
            qDiv.appendChild(qh);
            (d.options || []).forEach((opt, i) => {
              const p = document.createElement('div');
              p.textContent = ` ${i+1}. ${opt}`;
              p.style.marginLeft = '8px';
              if (i === d.correctIndex) p.style.fontWeight = '700';
              if (d.selectedIndex === null || d.selectedIndex === undefined) {
                // unanswered
              } else {
                if (i === d.selectedIndex && i === d.correctIndex) p.style.textDecoration = 'underline';
                if (i === d.selectedIndex && i !== d.correctIndex) p.style.textDecoration = 'line-through';
              }
              qDiv.appendChild(p);
            });
            detailsDiv.appendChild(qDiv);
          });
        } else {
          detailsDiv.textContent = 'No question details available.';
        }

        detailsBtn.addEventListener('click', () => {
          const showing = detailsDiv.style.display === 'block';
          detailsDiv.style.display = showing ? 'none' : 'block';
          detailsBtn.textContent = showing ? 'Show details' : 'Hide details';
        });

        wrapper.appendChild(detailsDiv);
        listContainer.appendChild(wrapper);
      });
    }

    // Analysis: line chart & pie
    const chronological = (Array.isArray(items) ? items.slice().sort((a,b)=> new Date(a.createdAt) - new Date(b.createdAt)) : []);
    const labels = chronological.map(it => new Date(it.createdAt).toLocaleString());
    const percents = chronological.map(it => {
      const max = it.maxScore || (it.count ? (it.count * 4) : 100);
      const p = (it.score / max) * 100;
      return Number(isFinite(p) ? p.toFixed(2) : 0);
    });

    renderLineChart(labels, percents);

    // Pie: total counts across all cards
    let correct = 0, wrong = 0, unanswered = 0;
    items.forEach(card => {
      if (Array.isArray(card.details)) {
        card.details.forEach(d => {
          if (d.selectedIndex === null || d.selectedIndex === undefined) unanswered++;
          else if (d.selectedIndex === d.correctIndex) correct++;
          else wrong++;
        });
      }
    });
    renderPieChart(correct, wrong, unanswered);

  } catch (err) {
    console.error('loadScoreAnalysis error', err);
  }
}

function renderLineChart(labels, data) {
  const canvas = $('score-chart');
  if (!canvas) return;
  if (lineChart) lineChart.destroy();
  lineChart = new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: { labels, datasets: [{ label: 'Score %', data, fill: false, tension: 0.2 }] },
    options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } } }
  });
}

let pieCanvasRef = null;
function renderPieChart(correct, wrong, unanswered) {
  if (!pieCanvasRef) {
    pieCanvasRef = document.getElementById('score-pie');
    if (!pieCanvasRef) {
      pieCanvasRef = document.createElement('canvas');
      pieCanvasRef.id = 'score-pie';
      pieCanvasRef.style.maxWidth = '420px';
      const parent = $('score-chart')?.parentElement || document.body;
      parent.appendChild(pieCanvasRef);
    }
  }
  if (pieChart) pieChart.destroy();
  pieChart = new Chart(pieCanvasRef.getContext('2d'), {
    type: 'pie',
    data: { labels: ['Correct', 'Wrong', 'Unanswered'], datasets: [{ data: [correct, wrong, unanswered] }] },
    options: { responsive: true }
  });
}

/* ---------------- Delete all scorecards (fixed) ---------------- */
$('refresh-scores')?.addEventListener('click', async () => {
  if (!confirm('Delete all saved scorecards? This cannot be undone.')) return;
  try {
    const r = await fetch('/api/scorecards', { method: 'DELETE' });
    if (r.ok) {
      await loadScoreAnalysis();
      alert('All scorecards deleted.');
    } else {
      // try to get error message
      let j = {};
      try { j = await r.json(); } catch(_) { j = {}; }
      alert('Delete failed: ' + (j.error || r.status));
    }
  } catch (err) {
    console.error(err);
    alert('Error deleting scorecards.');
  }
});

/* ---------------- Export (buttons call /api/scorecards) ---------------- */
/* (export handlers typically live in export.js; keep wiring if present) */

/* ---------------- Chat QnA ---------------- */
$('qna-send')?.addEventListener('click', async () => {
  const input = $('qna-input');
  if (!input) return;
  const q = input.value.trim();
  if (!q) return;
  const box = $('chat-box');
  const userDiv = document.createElement('div'); userDiv.textContent = 'You: ' + q; box.appendChild(userDiv);
  input.value = '';
  try {
    const r = await fetch('/api/qna', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) });
    const j = await r.json().catch(()=>({}));
    const ans = j.answer || '(no response)';
    const botDiv = document.createElement('div'); botDiv.textContent = 'Bot: ' + ans; box.appendChild(botDiv);
    box.scrollTop = box.scrollHeight;
  } catch (err) {
    console.error(err);
    const errDiv = document.createElement('div'); errDiv.textContent = 'Error contacting server';
    box.appendChild(errDiv);
  }
});

/* ---------------- Jobs listing ---------------- */
async function loadJobs() {
  try {
    const r = await fetch('/api/upload/jobs');
    if (!r.ok) return;
    const jobs = await r.json().catch(()=>[]);
    const list = $('jobs-list'); if (!list) return;
    list.innerHTML = '';
    jobs.forEach(j => {
      const d = document.createElement('div');
      d.className = 'card';
      const created = j.createdAt ? new Date(j.createdAt).toLocaleString() : '';
      const status = j.status || 'uploaded';
      d.innerHTML = `<div><strong>${escapeHtml(j.title || j.originalName || '')}</strong></div>
                     <div style="font-size:0.9em;color:#666">${escapeHtml(created)}</div>
                     <div>Status: ${escapeHtml(status)}</div>`;
      // attach click to view summary quickly
      d.addEventListener('click', () => displayUploadSummary(j));
      list.appendChild(d);
    });
  } catch (err) {
    console.error('loadJobs error', err);
  }
}

/* ---------------- Initial setup ---------------- */
document.addEventListener('DOMContentLoaded', () => {
  // default page
  showPage('pvqs');
  // pre-load analysis and jobs
  loadScoreAnalysis();
  loadJobs();
});
