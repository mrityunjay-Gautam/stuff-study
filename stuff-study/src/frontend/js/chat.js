// chat.js
document.addEventListener('DOMContentLoaded', () => {
  const chatForm = document.getElementById('chatForm');
  const chatInput = document.getElementById('chatInput');
  const chatBox = document.getElementById('chatBox');

  function append(sender, text) {
    const d = document.createElement('div');
    d.className = sender;
    d.textContent = text;
    d.style.marginBottom = '8px';
    chatBox.appendChild(d);
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  if (chatForm) {
    chatForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = chatInput.value.trim();
      if (!q) return;
      append('user', 'You: ' + q);
      chatInput.value = '';
      try {
        const r = await fetch('/api/qna', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) });
        const j = await r.json();
        append('bot', 'Bot: ' + (j.answer || '(no answer)'));
      } catch (err) {
        console.error(err);
        append('bot', 'Bot: Error contacting server');
      }
    });
  }
});
