import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { esc } from './appUtils.js';

initLayout('catatan');

const CAT_LABELS = {
  catatan_kuliah: 'Catatan Kuliah',
  instruksi_dosen: 'Instruksi Dosen',
  perubahan_deadline: 'Perubahan Deadline',
  pertanyaan: 'Perlu Ditanyakan',
  berkas: 'Tautan & Berkas',
};

async function openNoteModal(initial = {}, onDone) {
  const [courses, tasks] = await Promise.all([api.get('/api/courses'), api.get('/api/tasks')]);
  const isEdit = Boolean(initial.id);
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:540px;">
      <div class="modal-head"><h3>${isEdit ? 'Ubah Catatan/Berkas' : 'Tambah Catatan / Berkas'}</h3><button class="btn btn-sm" data-close>✕</button></div>
      <form id="noteForm" class="form-grid">
        <label class="field full">Judul *<input name="title" required value="${esc(initial.title || '')}"></label>
        <label class="field">Kategori<select name="category">${Object.entries(CAT_LABELS).map(([k, v]) => `<option value="${k}" ${initial.category === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field">Jenis Sumber (GitHub/Drive/LMS)<input name="resource_type" value="${esc(initial.resource_type || '')}"></label>
        <label class="field">Mata Kuliah<select name="course_id"><option value="">Umum</option>${courses.map((c) => `<option value="${c.id}" ${Number(initial.course_id) === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field">Tugas Terkait<select name="task_id"><option value="">Tidak terkait</option>${tasks.map((t) => `<option value="${t.id}" ${Number(initial.task_id) === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></label>
        <label class="field full">Isi Catatan<textarea name="content" rows="3">${esc(initial.content || '')}</textarea></label>
        <label class="field full">Tautan (Opsional)<input type="url" name="resource_url" value="${esc(initial.resource_url || '')}" placeholder="https://..."></label>
        <label class="field full">Deskripsi Singkat<input name="description" value="${esc(initial.description || '')}" placeholder="Penjelasan isi tautan/berkas"></label>
        <div class="modal-foot full"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
      </form>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => wrap.remove());
  wrap.querySelector('#noteForm').onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    try {
      if (isEdit) await api.put(`/api/notes/${initial.id}`, d);
      else await api.post('/api/notes', d);
      wrap.remove(); window.showToast('Catatan disimpan.'); onDone();
    } catch (err) { window.showToast(err.message, 'error'); }
  };
}

async function load() {
  const params = new URLSearchParams();
  const s = document.getElementById('noteSearch').value.trim();
  const cat = document.getElementById('noteCat').value;
  if (s) params.set('search', s);
  if (cat) params.set('category', cat);
  const notes = await api.get(`/api/notes?${params.toString()}`);

  document.getElementById('noteGrid').innerHTML = notes.length
    ? notes.map((n) => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;gap:8px;">
          <strong>${esc(n.title)}</strong>
          <span class="badge">${esc(CAT_LABELS[n.category] || n.category)}</span>
        </div>
        <div class="subtitle" style="margin:6px 0;">${esc(n.course_name || 'Umum')} ${n.task_title ? `• Tugas: ${esc(n.task_title)}` : ''}</div>
        ${n.content ? `<p style="margin:6px 0;white-space:pre-line;">${esc(n.content)}</p>` : ''}
        ${n.description ? `<p class="subtitle">${esc(n.description)}</p>` : ''}
        ${n.resource_url ? `<a class="btn btn-sm" href="${esc(n.resource_url)}" target="_blank">🔗 ${esc(n.resource_type || 'Buka Tautan')}</a>` : ''}
        <div style="display:flex;gap:6px;margin-top:10px;">
          <button class="btn btn-sm" data-edit='${esc(JSON.stringify(n))}'>Ubah</button>
          <button class="btn btn-sm btn-danger" data-del="${n.id}">Hapus</button>
        </div>
      </div>`).join('')
    : '<div class="empty-state" style="grid-column:1/-1;">Belum ada catatan atau berkas tersimpan.</div>';

  document.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openNoteModal(JSON.parse(b.dataset.edit), load));
  document.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    if (await window.appConfirm('Hapus catatan ini?')) { await api.del(`/api/notes/${b.dataset.del}`); load(); }
  });
}

document.getElementById('noteSearch').oninput = load;
document.getElementById('noteCat').onchange = load;
document.getElementById('addNoteBtn').onclick = () => openNoteModal({}, load);
load();
