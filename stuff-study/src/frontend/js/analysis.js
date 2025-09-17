// analysis.js
let trendChart = null;
let pieChart = null;

async function loadAnalysis() {
  try {
    const r = await fetch('/api/scorecards');
    if (!r.ok) return;
    const items = await r.json();
    const tbody = document.querySelector('#scoreTable tbody');
    tbody.innerHTML = '';

    if (!items || items.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td colspan="6">No scorecards yet.</td>`;
      tbody.appendChild(tr);
    } else {
      items.forEach(card => {
        const tr = document.createElement('tr');
        const dt = new Date(card.createdAt).toLocaleString();
        tr.innerHTML = `<td>${dt}</td><td>${card.examType}</td><td>${card.topic}</td><td>${card.score}</td><td>${card.count}</td><td><button class="view-btn">View</button></td>`;
        const btn = tr.querySelector('.view-btn');
        btn.addEventListener('click', () => {
          // show detail row
          const next = tr.nextElementSibling;
          if (next && next.classList.contains('detail-row') && next.dataset.for === (card._id || card.sessionId)) {
            next.remove(); return;
          }
          // remove existing details rows if any
          const existing = document.querySelectorAll('.detail-row');
          existing.forEach(e => e.remove());
          const dr = document.createElement('tr');
          dr.className = 'detail-row';
          dr.dataset.for = (card._id || card.sessionId);
          const td = document.createElement('td');
          td.colSpan = 6;
          const container = document.createElement('div');
          card.details.forEach((d, i) => {
            const block = document.createElement('div');
            block.style.marginBottom = '8px';
            const qh = document.createElement('div'); qh.style.fontWeight='700'; qh.textContent = `${i+1}. ${d.question}`;
            block.appendChild(qh);
            d.options.forEach((opt, oi) => {
              const p = document.createElement('div'); p.textContent = `${oi+1}. ${opt}`;
              if (oi === d.correctIndex) p.style.fontWeight='700';
              if (d.selectedIndex !== null && d.selectedIndex === oi) {
                p.style.textDecoration = (oi === d.correctIndex) ? 'underline' : 'line-through';
              }
              block.appendChild(p);
            });
            container.appendChild(block);
          });
          td.appendChild(container);
          dr.appendChild(td);
          tr.parentNode.insertBefore(dr, tr.nextSibling);
        });
        tbody.appendChild(tr);
      });
    }

    // charts
    const chronological = items.slice().sort((a,b)=> new Date(a.createdAt) - new Date(b.createdAt));
    const labels = chronological.map(it => new Date(it.createdAt).toLocaleDateString());
    const percents = chronological.map(it => {
      const max = it.maxScore || (it.count ? (it.count * 4) : 1);
      return Math.round((it.score / max) * 100);
    });

    const ctx = document.getElementById('scoreChart').getContext('2d');
    if (trendChart) trendChart.destroy();
    trendChart = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets: [{ label: 'Score %', data: percents, fill:false, tension:0.2 }] },
      options: { scales: { y: { beginAtZero:true, max:100 } } }
    });

    // pie totals
    let correct=0, wrong=0, unanswered=0;
    items.forEach(card => {
      if (Array.isArray(card.details)) {
        card.details.forEach(d => {
          if (d.selectedIndex === null || d.selectedIndex === undefined) unanswered++;
          else if (d.selectedIndex === d.correctIndex) correct++;
          else wrong++;
        });
      }
    });

    const pieCtx = document.getElementById('scorePie').getContext('2d');
    if (pieChart) pieChart.destroy();
    pieChart = new Chart(pieCtx, {
      type: 'pie',
      data: { labels: ['Correct','Wrong','Unanswered'], datasets: [{ data: [correct, wrong, unanswered] }] }
    });

  } catch (err) {
    console.error('loadAnalysis error', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const clearBtn = document.getElementById('clearScores');
  const exportCsvBtn = document.getElementById('exportCsv');
  const exportJsonBtn = document.getElementById('exportJson');

  if (clearBtn) {
    clearBtn.addEventListener('click', async () => {
      if (!confirm('Delete all scorecards?')) return;
      try {
        const r = await fetch('/api/scorecards', { method: 'DELETE' });
        if (r.ok) {
          await loadAnalysis();
          alert('Deleted all scorecards');
        } else alert('Delete failed');
      } catch (e) { console.error(e); alert('Network error'); }
    });
  }

  if (exportCsvBtn) exportCsvBtn.addEventListener('click', async () => {
    try {
      const r = await fetch('/api/scorecards');
      const items = await r.json();
      if (!items || !items.length) return alert('No scorecards');
      const rows = items.map(it => {
        const dt = new Date(it.createdAt).toLocaleString();
        return [dt, it.examType, it.topic, it.score, it.count].map(s => `"${String(s).replace(/"/g,'""')}"`).join(',');
      });
      const csv = ['Date,Exam,Topic,Score,Count', ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'scorecards.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (e) { console.error(e); alert('Export failed'); }
  });

  if (exportJsonBtn) exportJsonBtn.addEventListener('click', async () => {
    try {
      const r = await fetch('/api/scorecards');
      const items = await r.json();
      const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'scorecards.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (e) { console.error(e); alert('Export failed'); }
  });

  // expose loader globally for nav
  window.loadAnalysis = loadAnalysis;
});
