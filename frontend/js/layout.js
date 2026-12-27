import { api } from './api.js';
import { esc } from './controllers/appUtils.js';

const NAV_ITEMS = [
  { href: '/index.html', id: 'beranda', icon: '🏠', label: 'Beranda' },
  { href: '/tugas.html', id: 'tugas', icon: '✅', label: 'Semua Tugas' },
  { href: '/kalender.html', id: 'kalender', icon: '📅', label: 'Kalender' },
  { href: '/mata-kuliah.html', id: 'matkul', icon: '📚', label: 'Mata Kuliah' },
  { href: '/proyek.html', id: 'proyek', icon: '👥', label: 'Proyek Kelompok' },
  { href: '/catatan.html', id: 'catatan', icon: '📝', label: 'Catatan & Berkas' },
  { href: '/nilai.html', id: 'nilai', icon: '📊', label: 'Nilai' },
  { href: '/pengaturan.html', id: 'pengaturan', icon: '⚙️', label: 'Pengaturan' },
];

export function showToast(msg, type = 'info') {
  let c = document.querySelector('.toast-container');
  if (!c) {
    c = document.createElement('div');
    c.className = 'toast-container';
    document.body.appendChild(c);
  }
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), type === 'warn' ? 5500 : 3200);
}
window.showToast = showToast;

export function appConfirm(message) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="modal" style="max-width:420px;">
        <div class="modal-head"><h3>Konfirmasi</h3></div>
        <p style="margin:0 0 18px;">${esc(message)}</p>
        <div class="modal-foot">
          <button class="btn" data-no>Batal</button>
          <button class="btn btn-danger" data-yes>Ya, Hapus</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.querySelector('[data-no]').onclick = () => { wrap.remove(); resolve(false); };
    wrap.querySelector('[data-yes]').onclick = () => { wrap.remove(); resolve(true); };
  });
}
window.appConfirm = appConfirm;

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('tenggatku_theme', theme);
}

function openSearchModal() {
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal">
      <div class="modal-head"><h3>Pencarian Global</h3><button class="btn btn-sm" data-close>✕</button></div>
      <input id="globalSearchInput" placeholder="Cari tugas, mata kuliah, catatan, atau proyek..." autofocus>
      <div id="globalSearchResults" style="margin-top:14px;display:flex;flex-direction:column;gap:8px;"></div>
    </div>`;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.querySelector('[data-close]').onclick = close;
  wrap.onclick = (e) => { if (e.target === wrap) close(); };

  let timer;
  wrap.querySelector('#globalSearchInput').oninput = (e) => {
    clearTimeout(timer);
    const q = e.target.value.trim();
    const box = wrap.querySelector('#globalSearchResults');
    if (!q) { box.innerHTML = '<div class="subtitle">Ketik kata kunci pencarian...</div>'; return; }
    timer = setTimeout(async () => {
      try {
        const res = await api.get(`/api/search?q=${encodeURIComponent(q)}`);
        const items = [
          ...res.tasks.map((t) => `<a class="card" style="padding:10px;" href="/detail-tugas.html?id=${t.id}">✅ <strong>${esc(t.title)}</strong> <span class="subtitle">(Tugas)</span></a>`),
          ...res.courses.map((c) => `<a class="card" style="padding:10px;" href="/detail-matkul.html?id=${c.id}">📚 <strong>${esc(c.name)}</strong> <span class="subtitle">(Mata Kuliah)</span></a>`),
          ...res.notes.map((n) => `<a class="card" style="padding:10px;" href="/catatan.html">📝 <strong>${esc(n.title)}</strong> <span class="subtitle">(Catatan)</span></a>`),
          ...res.projects.map((p) => `<a class="card" style="padding:10px;" href="/proyek.html">👥 <strong>${esc(p.title)}</strong> <span class="subtitle">(Proyek)</span></a>`),
        ];
        box.innerHTML = items.length ? items.join('') : '<div class="empty-state">Tidak ada hasil cocok.</div>';
      } catch (err) {
        box.innerHTML = `<div class="warning-box">${esc(err.message)}</div>`;
      }
    }, 200);
  };
}

let cachedNotifs = [];
async function pollReminders() {
  try {
    const list = await api.get('/api/reminders/due');
    cachedNotifs = list;
    const dot = document.getElementById('notifCount');
    if (dot) {
      dot.textContent = list.length;
      dot.style.display = list.length ? 'flex' : 'none';
    }
    list.filter((n) => n.is_new).forEach((n) => {
      showToast(`🔔 ${n.message}`, 'warn');
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Pengingat DeadlineOii', { body: n.message });
      }
    });
  } catch (_err) { /* Diamkan jika server sedang restart */ }
}

function openNotifModal() {
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:500px;">
      <div class="modal-head"><h3>Notifikasi Pengingat</h3><button class="btn btn-sm" data-close>✕</button></div>
      <div id="notifList" style="display:flex;flex-direction:column;gap:10px;">
        ${cachedNotifs.length ? cachedNotifs.map((n) => `
          <div class="card" style="padding:12px;">
            <div style="font-weight:700;margin-bottom:4px;">🔔 ${esc(n.title)} <span class="badge">${esc(n.label)}</span></div>
            <div style="font-size:13px;color:var(--muted);margin-bottom:8px;">${esc(n.message)}</div>
            <div style="display:flex;gap:8px;">
              <a class="btn btn-sm btn-primary" href="/detail-tugas.html?id=${n.task_id}">Buka Tugas</a>
              <button class="btn btn-sm" data-dismiss="${n.id}">Tandai Dibaca</button>
            </div>
          </div>`).join('') : '<div class="empty-state">Tidak ada pengingat yang jatuh tempo saat ini.</div>'}
      </div>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelector('[data-close]').onclick = () => wrap.remove();
  wrap.querySelectorAll('[data-dismiss]').forEach((btn) => {
    btn.onclick = async () => {
      await api.patch(`/api/reminders/${btn.dataset.dismiss}/dismiss`, {});
      btn.closest('.card').remove();
      await pollReminders();
    };
  });
}

export function initLayout(activeId) {
  applyTheme(localStorage.getItem('tenggatku_theme') || 'light');
  const root = document.getElementById('app');
  const pageContent = root.innerHTML;

  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="brand">⏱️ DeadlineOii</div>
        ${NAV_ITEMS.map((i) => `<a class="nav-link ${i.id === activeId ? 'active' : ''}" href="${i.href}">${i.icon} <span>${i.label}</span></a>`).join('')}
      </aside>
      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <button class="btn btn-sm mobile-toggle" id="menuBtn">☰</button>
            <button class="btn btn-sm" id="searchBtn">🔍 Cari... <span class="subtitle">(Ctrl+K)</span></button>
          </div>
          <div class="topbar-right">
            <button class="btn btn-sm icon-btn" id="notifBtn" title="Notifikasi Pengingat">🔔<span class="badge-dot" id="notifCount" style="display:none;">0</span></button>
            <button class="btn btn-sm" id="themeBtn" title="Ubah Tema">🌓</button>
          </div>
        </header>
        <main class="content">${pageContent}</main>
      </div>
    </div>`;

  document.getElementById('menuBtn').onclick = () => document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('searchBtn').onclick = openSearchModal;
  document.getElementById('notifBtn').onclick = openNotifModal;
  document.getElementById('themeBtn').onclick = () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchModal();
    }
  });

  pollReminders();
  setInterval(pollReminders, 30000);
}
