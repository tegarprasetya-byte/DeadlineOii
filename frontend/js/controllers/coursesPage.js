import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { esc } from './appUtils.js';

initLayout('matkul');

function openCourseModal(initial = {}, onDone) {
  const isEdit = Boolean(initial.id);
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:500px;">
      <div class="modal-head"><h3>${isEdit ? 'Ubah Mata Kuliah' : 'Tambah Mata Kuliah'}</h3><button class="btn btn-sm" data-close>✕</button></div>
      <form id="courseForm" class="form-grid">
        <label class="field full">Nama Mata Kuliah *<input name="name" required value="${esc(initial.name || '')}"></label>
        <label class="field">Dosen Pengampu<input name="lecturer" value="${esc(initial.lecturer || '')}"></label>
        <label class="field">Kelas<input name="class_code" value="${esc(initial.class_code || '')}" placeholder="A / B"></label>
        <label class="field">Jadwal Ringkas<input name="schedule_label" value="${esc(initial.schedule_label || '')}" placeholder="Senin 08.00 - 09.40"></label>
        <label class="field">Ruang<input name="room" value="${esc(initial.room || '')}"></label>
        <label class="field full">Warna Penanda<input type="color" name="color" value="${esc(initial.color || '#4F46E5')}" style="height:42px;"></label>
        <div class="modal-foot full">
          <button type="button" class="btn" data-close>Batal</button>
          <button type="submit" class="btn btn-primary">Simpan</button>
        </div>
      </form>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => wrap.remove());
  wrap.querySelector('#courseForm').onsubmit = async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target).entries());
    try {
      if (isEdit) await api.put(`/api/courses/${initial.id}`, payload);
      else await api.post('/api/courses', payload);
      wrap.remove();
      window.showToast('Mata kuliah disimpan.');
      onDone();
    } catch (err) { window.showToast(err.message, 'error'); }
  };
}

async function load() {
  const courses = await api.get('/api/courses');
  document.getElementById('courseGrid').innerHTML = courses.length
    ? courses.map((c) => `
      <div class="card" style="border-top:5px solid ${esc(c.color)};">
        <a href="/detail-matkul.html?id=${c.id}" style="font-size:16px;font-weight:700;">${esc(c.name)}</a>
        <div class="subtitle" style="margin:6px 0;">${esc(c.lecturer || 'Dosen belum diisi')} • Kelas ${esc(c.class_code || '-')}</div>
        <div class="subtitle">🕒 ${esc(c.schedule_label || '-')} • 📍 ${esc(c.room || '-')}</div>
        <div class="task-meta" style="margin-top:10px;">
          <span class="badge">${c.active_tasks} tugas aktif</span>
          <span class="badge">${c.note_count} catatan</span>
          <span class="badge">${c.grade_count} nilai</span>
        </div>
        <div style="display:flex;gap:6px;margin-top:12px;">
          <a class="btn btn-sm btn-primary" href="/detail-matkul.html?id=${c.id}">Buka</a>
          <button class="btn btn-sm" data-edit='${esc(JSON.stringify(c))}'>Ubah</button>
          <button class="btn btn-sm btn-danger" data-del="${c.id}" data-name="${esc(c.name)}">Hapus</button>
        </div>
      </div>`).join('')
    : '<div class="empty-state" style="grid-column:1/-1;">Belum ada mata kuliah. Klik "+ Tambah Mata Kuliah".</div>';

  document.querySelectorAll('[data-edit]').forEach((b) => {
    b.onclick = () => openCourseModal(JSON.parse(b.dataset.edit), load);
  });
  document.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = async () => {
      if (await window.appConfirm(`Hapus mata kuliah "${b.dataset.name}"?`)) {
        await api.del(`/api/courses/${b.dataset.del}`);
        load();
      }
    };
  });
}

document.getElementById('addCourseBtn').onclick = () => openCourseModal({}, load);
load();
