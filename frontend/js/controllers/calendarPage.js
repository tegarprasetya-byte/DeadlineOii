import { api } from '../api.js?v=20261227-calendar';
import { initLayout } from '../layout.js';
import { DAY_NAMES, esc, formatDeadline } from './appUtils.js';

initLayout('kalender');

let mode = 'month';
let cursor = new Date();
let calData = { schedules: [], tasks: [], reminders: [] };

// Hari libur nasional Indonesia yang dipakai sebagai penanda tanggal merah.
const HOLIDAYS = {
  '2026-01-01': 'Tahun Baru Masehi',
  '2026-01-16': 'Isra Mikraj Nabi Muhammad SAW',
  '2026-02-17': 'Tahun Baru Imlek',
  '2026-03-19': 'Hari Suci Nyepi',
  '2026-03-20': 'Idulfitri',
  '2026-03-21': 'Idulfitri',
  '2026-04-03': 'Wafat Yesus Kristus',
  '2026-05-01': 'Hari Buruh Internasional',
  '2026-05-14': 'Kenaikan Yesus Kristus',
  '2026-05-27': 'Iduladha',
  '2026-05-31': 'Hari Raya Waisak',
  '2026-06-01': 'Hari Lahir Pancasila',
  '2026-06-16': 'Tahun Baru Islam',
  '2026-08-17': 'Hari Kemerdekaan RI',
  '2026-08-25': 'Maulid Nabi Muhammad SAW',
  '2026-12-25': 'Hari Natal',
};

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const toPgDay = (d) => (d.getDay() === 0 ? 7 : d.getDay());

function eventsForDate(date) {
  const dow = toPgDay(date);
  const scheds = calData.schedules.filter((s) => Number(s.day_of_week) === dow);
  const tasks = calData.tasks.filter((t) => sameDay(new Date(t.deadline), date));
  const rems = calData.reminders.filter((r) => sameDay(new Date(r.remind_at), date));
  return { scheds, tasks, rems };
}

function openScheduleDetail(s, dateStr) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:480px;">
      <div class="modal-head"><h3>${esc(s.course_name)}</h3><button class="btn btn-sm" data-close>✕</button></div>
      <p><strong>${DAY_NAMES[s.day_of_week]}</strong> • ${esc(s.start_time.slice(0,5))}-${esc(s.end_time.slice(0,5))} • Ruang ${esc(s.room || '-')}</p>
      <p class="subtitle">Dosen: ${esc(s.lecturer || '-')} | Kelas: ${esc(s.class_code || '-')}</p>
      <form id="snForm" class="form-grid" style="margin-top:12px;">
        <label class="field full">Tambah Catatan Pertemuan (${dateStr})
          <textarea name="note" required rows="2" placeholder="Misal: Kuis mendadak / ganti ruang"></textarea>
        </label>
        <div class="modal-foot full">
          <button type="button" class="btn btn-danger btn-sm" id="delSched">Hapus Jadwal</button>
          <button type="submit" class="btn btn-primary btn-sm">Simpan Catatan</button>
        </div>
      </form>
      <div style="margin-top:12px;">
        ${(s.meeting_notes || []).map((n) => `<div class="subtitle">📌 ${esc(n.meeting_date)}: ${esc(n.note)}</div>`).join('')}
      </div>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelector('[data-close]').onclick = () => wrap.remove();
  wrap.querySelector('#snForm').onsubmit = async (e) => {
    e.preventDefault();
    await api.post(`/api/schedules/${s.id}/notes`, { meeting_date: dateStr, note: new FormData(e.target).get('note') });
    window.showToast('Catatan pertemuan disimpan.');
    wrap.remove(); load();
  };
  wrap.querySelector('#delSched').onclick = async () => {
    if (await window.appConfirm('Hapus jadwal kuliah berulang ini?')) {
      await api.del(`/api/schedules/${s.id}`); wrap.remove(); load();
    }
  };
}

function renderCell(date, dim = false) {
  const { scheds, tasks, rems } = eventsForDate(date);
  const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const isToday = sameDay(date, new Date());
  const holiday = HOLIDAYS[dateStr];
  return `
    <div class="cal-cell ${isToday ? 'today' : ''} ${holiday ? 'holiday' : ''} ${dim ? 'other-month' : ''}">
      <div class="cal-day-number" style="font-size:12px;font-weight:700;">${holiday ? '🔴' : ''}${date.getDate()}</div>
      ${holiday ? `<div class="holiday-label">${esc(holiday)}</div>` : ''}
      ${scheds.map((s) => `<div class="cal-event" style="background:${esc(s.course_color)}" data-sched='${esc(JSON.stringify(s))}' data-date="${dateStr}">🏫 ${esc(s.start_time.slice(0,5))} ${esc(s.course_name)}</div>`).join('')}
      ${tasks.map((t) => `<a class="cal-event" style="background:${esc(t.course_color)};border:1px solid #fff;" href="/detail-tugas.html?id=${t.id}">⏰ ${esc(t.title)}</a>`).join('')}
      ${rems.map((r) => `<a class="cal-event reminder" href="/detail-tugas.html?id=${r.task_id}">🔔 ${esc(r.task_title)}</a>`).join('')}
    </div>`;
}

function render() {
  const label = document.getElementById('calTitle');
  const box = document.getElementById('calBody');
  const heads = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((h) => `<div class="cal-head">${h}</div>`).join('');
  const monthPrefix = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
  const monthHolidays = Object.entries(HOLIDAYS).filter(([date]) => date.startsWith(monthPrefix));
  const upcomingReminders = calData.reminders.filter((r) => new Date(r.remind_at) >= new Date()).slice(0, 4);
  document.getElementById('calendarInfo').innerHTML = `
    <div class="calendar-info">
      <div class="card"><div class="card-title">🔴 Tanggal Merah Bulan Ini</div>
        ${monthHolidays.length ? monthHolidays.map(([date, name]) => `<div style="padding:5px 0;"><strong>${new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })}</strong> — ${esc(name)}</div>`).join('') : '<div class="subtitle">Tidak ada tanggal merah tercatat.</div>'}
      </div>
      <div class="card"><div class="card-title">🔔 Peringatan Terdekat</div>
        ${upcomingReminders.length ? upcomingReminders.map((r) => `<a href="/detail-tugas.html?id=${r.task_id}" style="display:block;padding:5px 0;"><strong>${esc(r.task_title)}</strong><div class="subtitle">${new Date(r.remind_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} • ${esc(r.label || 'Pengingat')}</div></a>`).join('') : '<div class="subtitle">Belum ada peringatan terjadwal.</div>'}
      </div>
    </div>`;

  if (mode === 'month') {
    label.textContent = cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = toPgDay(first) - 1;
    const start = new Date(first); start.setDate(first.getDate() - offset);
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      cells += renderCell(d, d.getMonth() !== cursor.getMonth());
    }
    box.innerHTML = `<div class="cal-grid">${heads}${cells}</div>`;
  } else if (mode === 'week') {
    const start = new Date(cursor); start.setDate(cursor.getDate() - (toPgDay(cursor) - 1));
    const end = new Date(start); end.setDate(start.getDate() + 6);
    label.textContent = `${start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} - ${end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    let cells = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      cells += renderCell(d, false);
    }
    box.innerHTML = `<div class="cal-grid">${heads}${cells}</div>`;
  } else {
    label.textContent = cursor.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const { scheds, tasks, rems } = eventsForDate(cursor);
    box.innerHTML = `
      <div class="grid grid-3">
        <div class="card"><div class="card-title">Jadwal Kuliah</div>${scheds.length ? scheds.map((s) => `<div style="margin-bottom:8px;padding:8px;border-left:4px solid ${esc(s.course_color)};background:var(--surface-2);border-radius:8px;"><strong>${esc(s.course_name)}</strong><div class="subtitle">${esc(s.start_time.slice(0,5))}-${esc(s.end_time.slice(0,5))} • ${esc(s.room || '-')}</div></div>`).join('') : '<div class="subtitle">Kosong.</div>'}</div>
        <div class="card"><div class="card-title">Deadline / Ujian / Presentasi</div>${tasks.length ? tasks.map((t) => `<a class="card" style="padding:10px;display:block;margin-bottom:8px;" href="/detail-tugas.html?id=${t.id}"><strong>${esc(t.title)}</strong><div class="subtitle">${esc(formatDeadline(t.deadline))}</div></a>`).join('') : '<div class="subtitle">Tidak ada deadline.</div>'}</div>
        <div class="card"><div class="card-title">Jadwal Pengingat</div>${rems.length ? rems.map((r) => `<div style="padding:8px;border-bottom:1px solid var(--border);">🔔 <strong>${esc(r.task_title)}</strong><div class="subtitle">${esc(r.label)}</div></div>`).join('') : '<div class="subtitle">Tidak ada pengingat.</div>'}</div>
      </div>`;
  }

  box.querySelectorAll('[data-sched]').forEach((el) => {
    el.onclick = () => openScheduleDetail(JSON.parse(el.dataset.sched), el.dataset.date);
  });
}

async function openScheduleModal() {
  const courses = await api.get('/api/courses');
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:480px;">
      <div class="modal-head"><h3>Tambah Jadwal Kuliah Berulang</h3><button class="btn btn-sm" data-close>✕</button></div>
      <form id="scForm" class="form-grid">
        <label class="field full">Mata Kuliah *<select name="course_id" required>${courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field">Hari *<select name="day_of_week">${[1,2,3,4,5,6,7].map((d) => `<option value="${d}">${DAY_NAMES[d]}</option>`).join('')}</select></label>
        <label class="field">Ruang<input name="room" placeholder="Lab RPL 2"></label>
        <label class="field">Jam Mulai *<input type="time" name="start_time" required value="08:00"></label>
        <label class="field">Jam Selesai *<input type="time" name="end_time" required value="09:40"></label>
        <label class="field">Kelas<input name="class_code" placeholder="A"></label>
        <label class="field">Dosen<input name="lecturer"></label>
        <label class="field full">Catatan Rutin<input name="note" placeholder="Bawa laptop"></label>
        <div class="modal-foot full"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
      </form>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => wrap.remove());
  wrap.querySelector('#scForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/schedules', Object.fromEntries(new FormData(e.target).entries()));
      wrap.remove(); window.showToast('Jadwal ditambahkan.'); load();
    } catch (err) { window.showToast(err.message, 'error'); }
  };
}

async function load() {
  calData = await api.get('/api/calendar');
  render();
}

document.querySelectorAll('[data-mode]').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('[data-mode]').forEach((x) => x.classList.remove('active'));
    b.classList.add('active'); mode = b.dataset.mode; render();
  };
});
document.getElementById('prevBtn').onclick = () => {
  if (mode === 'month') cursor.setMonth(cursor.getMonth() - 1, 1);
  else if (mode === 'week') cursor.setDate(cursor.getDate() - 7);
  else cursor.setDate(cursor.getDate() - 1);
  render();
};
document.getElementById('nextBtn').onclick = () => {
  if (mode === 'month') cursor.setMonth(cursor.getMonth() + 1, 1);
  else if (mode === 'week') cursor.setDate(cursor.getDate() + 7);
  else cursor.setDate(cursor.getDate() + 1);
  render();
};
document.getElementById('todayBtn').onclick = () => { cursor = new Date(); render(); };
document.getElementById('addSchedBtn').onclick = openScheduleModal;
load();
