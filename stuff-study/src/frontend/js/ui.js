// frontend/js/ui.js
// UI helpers: sidebar collapse/expand, theme toggle, query/settings panels,
// and a small routing shim that ensures the correct page (hero or a section)
// is visible when each HTML file loads. This file intentionally does NOT
// modify existing fetch endpoints or replace script.js.

(function () {
  function $(id) { return document.getElementById(id); }

  function setCollapsed(collapsed) {
    const sidebar = document.querySelector('.sidebar');
    if (!sidebar) return;
    if (collapsed) sidebar.classList.add('collapsed');
    else sidebar.classList.remove('collapsed');
    try { localStorage.setItem('sidebarCollapsed', collapsed ? 'true' : 'false'); } catch (e) {}
    const toggle = $('sidebar-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }

  function setTheme(isDark) {
    if (isDark) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch (e) {}
    // sync both possible toggle buttons (we keep both ids for compatibility)
    const t1 = $('theme-toggle'); if (t1) t1.textContent = isDark ? '☀️' : '🌙';
    const t2 = $('theme-toggle-side'); if (t2) t2.textContent = isDark ? '☀️' : '🌙';
  }

  function hideAllPages() {
    ['upload','pvqs','analysis','chat','jobs'].forEach(p => {
      const el = document.getElementById('page-' + p);
      if (el) el.style.display = 'none';
    });
  }

  function showHomeHero() {
    // show the hero section (id = home-section) and hide all page-* sections
    const home = document.getElementById('home-section');
    if (home) {
      hideAllPages();
      home.style.display = 'block';
    }
  }

  function showSectionByName(name) {
    // name is one of 'upload','pvqs','analysis','chat','jobs'
    hideAllPages();
    const el = document.getElementById('page-' + name);
    if (el) {
      el.style.display = 'block';
    }
    // hide home
    const home = document.getElementById('home-section'); if (home) home.style.display = 'none';
  }

  // When DOM ready
  document.addEventListener('DOMContentLoaded', () => {
    // restore sidebar collapsed state
    const collapsedPref = localStorage.getItem('sidebarCollapsed') === 'true';
    setCollapsed(collapsedPref);

    // restore theme
    const themePref = localStorage.getItem('theme') || 'light';
    setTheme(themePref === 'dark');

    // wire sidebar toggle
    const sidebarToggle = $('sidebar-toggle');
    if (sidebarToggle) {
      sidebarToggle.addEventListener('click', (e) => {
        const isCollapsed = document.querySelector('.sidebar').classList.toggle('collapsed');
        try { localStorage.setItem('sidebarCollapsed', isCollapsed ? 'true' : 'false'); } catch(e){}
      });
    }

    // wire theme toggle(s)
    const themeButtons = [];
    if ($('theme-toggle')) themeButtons.push($('theme-toggle'));
    if ($('theme-toggle-side')) themeButtons.push($('theme-toggle-side'));
    themeButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const isDark = document.documentElement.classList.toggle('dark');
        themeButtons.forEach(b => b.textContent = isDark ? '☀️' : '🌙');
        try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch(e){}
      });
    });

    // Query and Settings panels toggles
    const qBtn = $('query-toggle'), sBtn = $('settings-toggle');
    const qPanel = $('sidebar-query'), sPanel = $('sidebar-settings');
    if (qBtn && qPanel) {
      qBtn.addEventListener('click', () => {
        const showing = !qPanel.classList.contains('hidden');
        qPanel.classList.toggle('hidden', showing);
        qPanel.setAttribute('aria-hidden', showing ? 'true' : 'false');
        if (!showing && sPanel) { sPanel.classList.add('hidden'); sPanel.setAttribute('aria-hidden','true'); }
      });
    }
    if (sBtn && sPanel) {
      sBtn.addEventListener('click', () => {
        const showing = !sPanel.classList.contains('hidden');
        sPanel.classList.toggle('hidden', showing);
        sPanel.setAttribute('aria-hidden', showing ? 'true' : 'false');
        if (!showing && qPanel) { qPanel.classList.add('hidden'); qPanel.setAttribute('aria-hidden','true'); }
      });
    }

    // make nav active according to current path
    const navBtns = document.querySelectorAll('.nav-btn');
    navBtns.forEach(a => {
      // add click handler to set active class (for anchor behavior it will still navigate)
      a.addEventListener('click', (ev) => {
        navBtns.forEach(b => b.classList.remove('active'));
        a.classList.add('active');
      });
      // if the href matches current pathname, mark active
      try {
        const href = a.getAttribute('href') || '';
        const current = location.pathname.split('/').pop();
        if (href === current || (href === '' && (current === '' || current === 'index.html'))) {
          a.classList.add('active');
        }
      } catch (e) {}
    });

    // Routing shim: if the current HTML is the homepage, show hero.
    // If it's a dedicated page (pvqs.html etc), display the corresponding page-* container.
    const file = location.pathname.split('/').pop().toLowerCase();
    if (file === '' || file === 'index.html' || file === 'home.html') {
      // ensure the home hero shows
      setTimeout(showHomeHero, 10);
    } else if (file === 'upload.html') {
      setTimeout(() => showSectionByName('upload'), 10);
    } else if (file === 'pvqs.html') {
      setTimeout(() => showSectionByName('pvqs'), 10);
    } else if (file === 'score.html') {
      setTimeout(() => showSectionByName('analysis'), 10);
    } else if (file === 'chat.html') {
      setTimeout(() => showSectionByName('chat'), 10);
    } else if (file === 'jobs.html') {
      setTimeout(() => showSectionByName('jobs'), 10);
    } else {
      // default: show hero if available
      setTimeout(showHomeHero, 10);
    }

  }); // DOMContentLoaded
})();
