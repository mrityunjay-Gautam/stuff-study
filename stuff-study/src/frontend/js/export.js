// frontend/js/export.js
function downloadFile(filename, content, type='text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function fetchScorecards() {
  try {
    const r = await fetch('/api/scorecards');
    if (!r.ok) throw new Error('fetch failed');
    return await r.json();
  } catch (err) {
    console.error('fetchScorecards error', err);
    return [];
  }
}

async function exportCSV() {
  const items = await fetchScorecards();
  if (!Array.isArray(items) || items.length === 0) { alert('No scorecards'); return; }
  const headers = Object.keys(items[0]);
  const rows = items.map(it => headers.map(h => JSON.stringify(it[h] ?? '')).join(','));
  const csv = [headers.join(','), ...rows].join('\n');
  downloadFile('scorecards.csv', csv, 'text/csv');
}

async function exportJSON() {
  const items = await fetchScorecards();
  downloadFile('scorecards.json', JSON.stringify(items, null, 2), 'application/json');
}

document.addEventListener('DOMContentLoaded', () => {
  const csvBtn = document.getElementById('export-csv');
  const jsonBtn = document.getElementById('export-json');
  if (csvBtn) csvBtn.addEventListener('click', exportCSV);
  if (jsonBtn) jsonBtn.addEventListener('click', exportJSON);
});
