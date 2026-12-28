import { api, auth, enablePushNotifications, getSession } from './api.js';
import { esc } from './controllers/appUtils.js';

const PUBLIC_PAGE_IDS = new Set(['beranda', 'tugas', 'kalender', 'matkul']);
const NAV_ITEMS = [
  { href: '/', id: 'beranda', icon: '🏠', label: 'Beranda' },
  { href: '/tugas', id: 'tugas', icon: '✅', label: 'Semua Tugas' },
  { href: '/kalender', id: 'kalender', icon: '📅', label: 'Kalender' },
  { href: '/mata-kuliah', id: 'matkul', icon: '📚', label: 'Mata Kuliah' },
  { href: '/proyek', id: 'proyek', icon: '👥', label: 'Proyek Kelompok' },
  { href: '/catatan', id: 'catatan', icon: '📝', label: 'Catatan & Berkas' },
  { href: '/keuangan', id: 'keuangan', icon: '💸', label: 'Keuangan' },
  { href: '/tabungan', id: 'tabungan', icon: '🎯', label: 'Tabungan' },
  { href: '/nilai', id: 'nilai', icon: '📊', label: 'Nilai' },
  { href: '/pengaturan', id: 'pengaturan', icon: '⚙️', label: 'Pengaturan' },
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

async function registerPwa() {
  if (!('serviceWorker' in navigator)) return null;
  try { return await navigator.serviceWorker.register('/sw.js'); } catch (_) { return null; }
}

async function enableNotifications() {
  if (!('Notification' in window)) {
    showToast('Browser ini belum mendukung notifikasi.', 'error');
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    showToast('Izin notifikasi belum diberikan.', 'warn');
    return;
  }
  const registration = await registerPwa();
  if (!registration) {
    showToast('Service Worker tidak dapat dijalankan. Buka website melalui HTTPS.', 'warn');
    return;
  }
  try {
    await enablePushNotifications(registration);
    await registration.showNotification('DeadlineOii aktif', {
      body: 'Notifikasi pengingat tugas sudah diaktifkan.',
      icon: '/icons/deadlineoii-icon.webp',
      badge: '/icons/deadlineoii-icon.webp',
      tag: 'deadlineoii-enabled',
      data: { url: '/kalender' },
    });
    showToast('Notifikasi berhasil diaktifkan.');
  } catch (error) {
    showToast(error.message || 'Notifikasi gagal diaktifkan.', 'warn');
    return;
  }
  localStorage.setItem('deadlineoii_notifications', 'enabled');
  document.getElementById('notificationEnableBtn')?.remove();
}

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
          ...res.tasks.map((t) => `<a class="card" style="padding:10px;" href="/detail-tugas?id=${t.id}">✅ <strong>${esc(t.title)}</strong> <span class="subtitle">(Tugas)</span></a>`),
          ...res.courses.map((c) => `<a class="card" style="padding:10px;" href="/detail-matkul?id=${c.id}">📚 <strong>${esc(c.name)}</strong> <span class="subtitle">(Mata Kuliah)</span></a>`),
          ...res.notes.map((n) => `<a class="card" style="padding:10px;" href="/catatan">📝 <strong>${esc(n.title)}</strong> <span class="subtitle">(Catatan)</span></a>`),
          ...res.projects.map((p) => `<a class="card" style="padding:10px;" href="/proyek">👥 <strong>${esc(p.title)}</strong> <span class="subtitle">(Proyek)</span></a>`),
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
              <a class="btn btn-sm btn-primary" href="/detail-tugas?id=${n.task_id}">Buka Tugas</a>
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

function bindNavigationFeedback() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || link.target === '_blank' || link.hasAttribute('download')) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname.startsWith('/api/') || url.href === window.location.href) return;
    document.body.classList.add('is-navigating');
  }, { passive: true });

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => {
      NAV_ITEMS.forEach(({ href }) => {
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = href;
        document.head.appendChild(link);
      });
    }, { timeout: 1800 });
  }
}


function lockPublicAcademicPage() {
  document.body.classList.add('public-readonly');
  const banner = document.createElement('div');
  banner.className = 'card';
  banner.style.cssText = 'margin:0 0 16px;padding:10px 14px;border-left:4px solid var(--primary);';
  banner.innerHTML = '👀 <strong>Mode lihat publik</strong><span class="subtitle"> Data akademik dapat dilihat tanpa login. Login diperlukan untuk mengubah data dan membuka Keuangan/Tabungan.</span>';
  document.querySelector('main.content')?.prepend(banner);
  document.querySelectorAll('.btn-primary, .btn-danger, [data-status-select], [data-edit], [data-delete]').forEach((element) => {
    if (element.tagName === 'A' && element.classList.contains('btn-primary')) element.remove();
    else element.remove();
  });
  document.querySelectorAll('button').forEach((button) => {
    const label = button.textContent.trim().toLowerCase();
    if (/tambah|buat|ubah|hapus|simpan|selesai|mulai|status/.test(label)) button.remove();
  });
}

export function initLayout(activeId) {
  applyTheme(localStorage.getItem('tenggatku_theme') || 'light');
  registerPwa();
  window.addEventListener('deadlineoii:session-expired', () => {
    showToast('Sesi login berakhir. Silakan masuk kembali.', 'warn');
    setTimeout(() => window.location.reload(), 900);
  }, { once: true });
  const root = document.getElementById('app');
  const authenticated = Boolean(getSession()?.access_token);
  const publicPage = PUBLIC_PAGE_IDS.has(activeId);
  if (!authenticated && !publicPage) {
    renderAuthGate(root);
    document.body.classList.add('app-ready');
    return false;
  }
  const pageContent = root.innerHTML;

  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <a class="brand" href="/" aria-label="DeadlineOii - Beranda"><span class="brand-mark">⏱</span><span class="brand-name">DeadlineOii</span></a>
        ${NAV_ITEMS.filter((i) => authenticated || PUBLIC_PAGE_IDS.has(i.id)).map((i) => `<a class="nav-link ${i.id === activeId ? 'active' : ''}" href="${i.href}">${i.icon} <span>${i.label}</span></a>`).join('')}
      </aside>
      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <button class="btn btn-sm mobile-toggle" id="menuBtn">☰</button>
            <button class="btn btn-sm" id="searchBtn">🔍 Cari... <span class="subtitle">(Ctrl+K)</span></button>
          </div>
          <div class="topbar-right">
            ${('Notification' in window && Notification.permission !== 'granted') ? '<button class="btn btn-sm" id="notificationEnableBtn" title="Aktifkan notifikasi">🔔 Aktifkan</button>' : ''}
            <button class="btn btn-sm icon-btn" id="notifBtn" title="Notifikasi Pengingat">🔔<span class="badge-dot" id="notifCount" style="display:none;">0</span></button>
            <button class="btn btn-sm" id="themeBtn" title="Ubah Tema">🌓</button>
          </div>
        </header>
        <main class="content">${pageContent}</main>
      </div>
    </div>`;

  if (!authenticated && publicPage) lockPublicAcademicPage();
  document.getElementById('menuBtn').onclick = () => document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('searchBtn').onclick = openSearchModal;
  document.getElementById('notifBtn').onclick = openNotifModal;
  document.getElementById('notificationEnableBtn')?.addEventListener('click', enableNotifications);
  document.getElementById('themeBtn').onclick = () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  };
  bindNavigationFeedback();
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchModal();
    }
  });

  if (authenticated) {
    pollReminders();
    setInterval(pollReminders, 30000);
  }
  document.body.classList.add('app-ready');
  return true;
}

function renderAuthGate(root) {
  root.innerHTML = `
    <div class="modal-backdrop" style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:var(--bg);">
      <form id="authForm" class="modal" style="max-width:420px;width:calc(100% - 32px);">
        <img class="auth-logo" src="/assets/deadlineoii-logo.webp" alt="DeadlineOii">
        <div class="modal-head"><h2 id="authTitle">Masuk ke DeadlineOii</h2></div>
        <p class="subtitle" id="authHint">Data tugasmu hanya bisa dibuka setelah login.</p>
        <label class="field full">Email<input name="email" type="email" required autocomplete="email" placeholder="nama@email.com"></label>
        <label class="field full">Password<input name="password" type="password" required minlength="6" autocomplete="current-password" placeholder="Minimal 6 karakter"></label>
        <div class="modal-foot full" style="justify-content:space-between;">
          <button type="button" class="btn" id="authToggle">Buat akun</button>
          <button type="submit" class="btn btn-primary" id="authSubmit">Masuk</button>
        </div>
        <div id="authMessage" class="subtitle" style="margin-top:12px;"></div>
      </form>
    </div>`;
  let register = false;
  const form = root.querySelector('#authForm');
  const title = root.querySelector('#authTitle');
  const hint = root.querySelector('#authHint');
  const toggle = root.querySelector('#authToggle');
  const submit = root.querySelector('#authSubmit');
  const message = root.querySelector('#authMessage');
  toggle.onclick = () => {
    register = !register;
    title.textContent = register ? 'Buat akun DeadlineOii' : 'Masuk ke DeadlineOii';
    hint.textContent = register ? 'Gunakan email dan password untuk menyimpan tugas secara aman.' : 'Data tugasmu hanya bisa dibuka setelah login.';
    toggle.textContent = register ? 'Sudah punya akun' : 'Buat akun';
    submit.textContent = register ? 'Daftar' : 'Masuk';
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    submit.disabled = true;
    message.textContent = 'Memproses...';
    try {
      const result = register
        ? await auth.signUp(data.get('email'), data.get('password'))
        : await auth.signIn(data.get('email'), data.get('password'));
      if (!result.access_token) {
        message.textContent = 'Akun dibuat. Cek email untuk verifikasi, lalu masuk kembali.';
        return;
      }
      window.location.reload();
    } catch (error) {
      message.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
}
