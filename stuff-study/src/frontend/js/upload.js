// upload.js
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('uploadForm');
  const uploadResult = document.getElementById('uploadResult');
  const jobsList = document.getElementById('jobsList');
  const jobsList2 = document.getElementById('jobsList2');

  async function loadJobs() {
    try {
      const r = await fetch('/api/upload/jobs');
      if (!r.ok) return;
      const items = await r.json();
      if (jobsList) {
        jobsList.innerHTML = '';
        items.forEach(j => {
          const d = document.createElement('div');
          d.className = 'card';
          d.style.marginBottom = '8px';
          d.innerHTML = `<div style="font-weight:600">${j.title || j.originalName}</div><div style="font-size:12px;color:#666">${new Date(j.createdAt).toLocaleString()}</div><div>Status: ${j.status}</div>`;
          jobsList.appendChild(d);
        });
      }
      if (jobsList2) {
        jobsList2.innerHTML = '';
        items.forEach(j => {
          const d = document.createElement('div');
          d.className = 'card';
          d.style.marginBottom = '8px';
          d.innerHTML = `<div style="font-weight:600">${j.title || j.originalName}</div><div style="font-size:12px;color:#666">${new Date(j.createdAt).toLocaleString()}</div><div>Status: ${j.status}</div>`;
          jobsList2.appendChild(d);
        });
      }
    } catch (e) {
      console.error('loadJobs error', e);
    }
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      uploadResult.textContent = 'Uploading...';
      const fd = new FormData(form);
      try {
        const r = await fetch('/api/upload', { method: 'POST', body: fd });
        const j = await r.json();
        if (r.ok) {
          uploadResult.innerHTML = `<div>Uploaded. Job ID: ${j.jobId}</div><div>Processing in background — check Jobs section shortly.</div>`;
          form.reset();
          loadJobs();
        } else {
          uploadResult.textContent = 'Upload failed: ' + (j.error || 'unknown');
        }
      } catch (err) {
        console.error(err);
        uploadResult.textContent = 'Network error';
      }
    });
  }

  // initial load
  loadJobs();
  // expose for global use
  window.loadJobs = loadJobs;
});
