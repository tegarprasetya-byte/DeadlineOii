import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { DAY_NAMES, esc, renderTaskCard, openTaskModal } from './appUtils.js';

initLayout('matkul');
const id = new URLSearchParams(location.search).get('id');

async function load() {
  if (!id) return;
  try {
    const { course, tasks, schedules, notes, grades } = await api.get(`/api/courses/${id}`);
    document.getElementById('courseDetailRoot').innerHTML = `
      <div class="page-header">
        <div>
          <a href="/mata-kuliah.html" class="subtitle">← Kembali ke Mata Kuliah</a>
          <h1 style="display:flex;align-items:center;gap:10px;"><span style="width:14px;height:14px;border-radius:99px;background:${esc(course.color)};display:inline-block;"></span>${esc(course.name)}</h1>
          <div class="subtitle">${esc(course.lecturer || '-')} • Kelas ${esc(course.class_code || '-')} • ${esc(course.schedule_label || '-')} • ${esc(course.room || '-')}</div>
        </div>
        <button class="btn btn-primary" id="addTaskForCourse">+ Tambah Tugas Matkul Ini</button>
      </div>
      <div class="grid grid-2">
        <div class="card">
          <div class="card-title">Tugas Terkait (${tasks.length})</div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${tasks.length ? tasks.map((t) => renderTaskCard({ ...t, course_name: course.name, course_color: course.color })).join('') : '<div class="empty-state">Belum ada tugas untuk mata kuliah ini.</div>'}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:16px;">
          <div class="card">
            <div class="card-title">Jadwal Berulang & Catatan Pertemuan</div>
            ${schedules.length ? schedules.map((s) => `
              <div style="padding:8px;background:var(--surface-2);border-radius:8px;margin-bottom:8px;">
                <strong>${DAY_NAMES[s.day_of_week]}</strong> ${esc(s.start_time.slice(0,5))}-${esc(s.end_time.slice(0,5))} • ${esc(s.room || '-')}
                ${s.note ? `<div class="subtitle">${esc(s.note)}</div>` : ''}
                ${(s.meeting_notes || []).map((mn) => `<div class="subtitle">📌 ${esc(mn.meeting_date)}: ${esc(mn.note)}</div>`).join('')}
              </div>`).join('') : '<div class="subtitle">Belum ada jadwal berulang. Tambahkan lewat halaman Kalender.</div>'}
          </div>
          <div class="card">
            <div class="card-title">Catatan & Berkas (${notes.length})</div>
            ${notes.length ? notes.map((n) => `<div style="padding:6px 0;border-bottom:1px solid var(--border);"><strong>${esc(n.title)}</strong><div class="subtitle">${esc(n.content || n.description)}</div></div>`).join('') : '<div class="subtitle">Belum ada catatan.</div>'}
          </div>
          <div class="card">
            <div class="card-title">Nilai (${grades.length})</div>
            ${grades.length ? grades.map((g) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);"><span>${esc(g.title)} (${esc(g.category)})</span><strong>${g.score}/${g.max_score}</strong></div>`).join('') : '<div class="subtitle">Belum ada nilai dimasukkan.</div>'}
          </div>
        </div>
      </div>`;
    document.getElementById('addTaskForCourse').onclick = () => openTaskModal({ course_id: course.id }, load);
    document.querySelectorAll('[data-status-select]').forEach((sel) => {
      sel.onchange = async () => {
        await api.patch(`/api/tasks/${sel.dataset.statusSelect}/status`, { status: sel.value });
        load();
      };
    });
  } catch (err) {
    window.showToast(err.message, 'error');
  }
}
load();
