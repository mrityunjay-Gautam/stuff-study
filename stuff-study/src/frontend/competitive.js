// frontend/js/competitive.js — debug version
document.addEventListener('DOMContentLoaded', () => {
  console.log("competitive.js loaded");

  const form = document.getElementById('pvqForm');
  const topicInput = document.getElementById('pvqTopic');
  const examSelect = document.getElementById('pvqExam');
  const countSelect = document.getElementById('pvqCount');
  const container = document.getElementById('pvqContainer');

  if (!form || !topicInput || !examSelect || !countSelect || !container) {
    console.error('Some PVQ form elements not found. Check HTML IDs.');
    return;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const topic = topicInput.value.trim();
    const examType = examSelect.value;
    const count = Number(countSelect.value);

    console.log('Generate clicked', { topic, examType, count });

    container.innerHTML = '<p>Generating questions…</p>';

    try {
      const resp = await fetch('/api/competitive/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, examType, count })
      });

      const data = await resp.json();
      console.log('Response from server:', data);

      if (data.error) {
        container.innerHTML = `<p style="color:red;">Error: ${data.error}</p>`;
        return;
      }

      if (!data.questions || !Array.isArray(data.questions)) {
        container.innerHTML = `<p>No questions returned.</p>`;
        return;
      }

      container.innerHTML = '';
      data.questions.forEach((q, i) => {
        const div = document.createElement('div');
        div.innerHTML = `<p>${i + 1}. ${q.question}</p>`;
        container.appendChild(div);
      });

    } catch (err) {
      console.error('Fetch error:', err);
      container.innerHTML = `<p style="color:red;">Network error. Check console.</p>`;
    }
  });
});
