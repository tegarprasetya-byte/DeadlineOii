import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { REMINDER_OPTIONS } from './appUtils.js';

initLayout('pengaturan');

async function load() {
  const s = await api.get('/api/settings');
  const f = document.getElementById('settingsForm');
  f.display_name.value = s.display_name || '';
  f.nim.value = s.nim || '';
  f.semester.value = s.semester || 4;
  f.university.value = s.university || '';
  f.email_address.value = s.email_address || '';
  f.browser_notif.checked = Boolean(s.browser_notif);
  f.email_notif.checked = Boolean(s.email_notif);
  f.theme.value = s.theme || 'light';

  const defs = s.default_reminders || [4320, 1440];
  document.getElementById('defaultRemBoxes').innerHTML = REMINDER_OPTIONS.map((o) => `
    <label class="checkbox-pill"><input type="checkbox" name="def_rem" value="${o.minutes}" ${defs.includes(o.minutes) ? 'checked' : ''}> ${o.label}</label>
  `).join('');
}

document.getElementById('settingsForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  const payload = {
    display_name: f.display_name.value,
    nim: f.nim.value,
    semester: Number(f.semester.value) || 4,
    university: f.university.value,
    email_address: f.email_address.value,
    browser_notif: f.browser_notif.checked,
    email_notif: f.email_notif.checked,
    theme: f.theme.value,
    default_reminders: [...f.querySelectorAll('input[name="def_rem"]:checked')].map((el) => Number(el.value)),
  };
  await api.put('/api/settings', payload);
  document.documentElement.setAttribute('data-theme', payload.theme);
  localStorage.setItem('tenggatku_theme', payload.theme);
  window.showToast('Pengaturan berhasil disimpan.');
};

document.getElementById('testBrowserNotif').onclick = async () => {
  if (!('Notification' in window)) return window.showToast('Browser tidak mendukung notifikasi desktop.', 'warn');
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    new Notification('DeadlineOii', { body: 'Notifikasi browser berhasil diaktifkan!' });
    window.showToast('Izin notifikasi diberikan.');
  } else {
    window.showToast('Izin notifikasi ditolak browser.', 'warn');
  }
};

document.getElementById('clearSamplesBtn').onclick = async () => {
  if (await window.appConfirm('Hapus semua tugas, proyek, catatan, dan nilai contoh?')) {
    const res = await api.del('/api/data/samples');
    window.showToast(res.message);
  }
};

load();
