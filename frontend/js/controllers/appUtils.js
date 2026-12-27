import { api, uploadTaskAttachment } from '../api.js';

export const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export const STATUS_LABELS = {
  belum_mulai: 'Belum Mulai',
  sedang_dikerjakan: 'Sedang Dikerjakan',
  menunggu_anggota: 'Menunggu Anggota',
  perlu_revisi: 'Perlu Revisi',
  selesai: 'Selesai',
};
export const PRIORITY_LABELS = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi' };
export const TYPE_LABELS = {
  individu: 'Individu', kelompok: 'Kelompok', praktikum: 'Praktikum',
  laporan: 'Laporan', kuis: 'Kuis', ujian: 'Ujian', proyek: 'Proyek', presentasi: 'Presentasi',
};
export const REMINDER_OPTIONS = [
  { minutes: 10080, label: '7 hari' },
  { minutes: 4320, label: '3 hari' },
  { minutes: 1440, label: '1 hari' },
  { minutes: 720, label: '12 jam' },
  { minutes: 60, label: '1 jam' },
];

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function formatDeadline(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  const datePart = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
  const timePart = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).replace(':', '.');
  return `${datePart} pukul ${timePart}`;
}

export function toDatetimeLocalValue(iso) {
  const d = iso ? new Date(iso) : new Date(Date.now() + 2 * 86400000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatReminderSummary(reminders = []) {
  const active = reminders.filter((r) => r.status !== 'cancelled');
  if (!active.length) return 'Tanpa pengingat';
  return 'Diingatkan ' + active.map((r) => r.label.replace(' sebelumnya', '')).join(' dan ') + ' sebelumnya';
}

export function priorityBadge(p) {
  const cls = p === 'tinggi' ? 'badge-high' : p === 'sedang' ? 'badge-mid' : 'badge-low';
  return `<span class="badge ${cls}">${esc(PRIORITY_LABELS[p] || p)}</span>`;
}

export function statusBadge(s) {
  const cls = s === 'selesai' ? 'badge-ok' : s === 'perlu_revisi' ? 'badge-high' : s === 'menunggu_anggota' ? 'badge-warn' : '';
  return `<span class="badge ${cls}">${esc(STATUS_LABELS[s] || s)}</span>`;
}

export function renderTaskCard(task, { showActions = true } = {}) {
  const isDone = task.status === 'selesai';
  const diffMs = new Date(task.deadline) - Date.now();
  const isOverdue = !isDone && diffMs < 0;
  const isSoon = !isDone && !isOverdue && diffMs < 48 * 3600000;
  const cls = `task-card ${isOverdue ? 'overdue' : isSoon ? 'due-soon' : ''}`;
  const borderColor = isOverdue ? '#e11d48' : (task.course_color || '#4f46e5');
  const remSummary = formatReminderSummary(task.reminders || []);
  const subPct = task.subtask_total ? Math.round((task.subtask_done / task.subtask_total) * 100) : null;

  return `
    <div class="${cls}" style="border-left-color:${esc(borderColor)}" data-task-id="${task.id}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <a href="/detail-tugas?id=${task.id}" style="font-weight:700;font-size:15px;">${esc(task.title)}</a>
        ${priorityBadge(task.priority)}
      </div>
      <div class="task-meta">
        <span>${esc(task.course_name || 'Umum')}</span> •
        <span>${esc(TYPE_LABELS[task.task_type] || task.task_type)}</span> •
        <strong style="color:${isOverdue ? 'var(--danger)' : isSoon ? 'var(--warn)' : 'inherit'}">
          ${isOverdue ? 'Terlambat: ' : ''}${esc(formatDeadline(task.deadline))}
        </strong>
      </div>
      <div class="task-meta">
        ${statusBadge(task.status)}
        <span class="badge">🔔 ${esc(remSummary)}</span>
      </div>
      ${subPct !== null ? `
        <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted);">
          <div class="progress-bar"><div class="progress-fill" style="width:${subPct}%"></div></div>
          <span>${task.subtask_done}/${task.subtask_total}</span>
        </div>` : ''}
      ${showActions ? `
        <div class="task-actions">
          <select class="btn-sm" style="width:auto;" data-status-select="${task.id}">
            ${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}" ${task.status === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
          <a class="btn btn-sm" href="/detail-tugas?id=${task.id}">Detail</a>
        </div>` : ''}
    </div>
  `;
}

export async function openTaskModal(initial = {}, onSaved) {
  const [courses, projects, settings] = await Promise.all([
    api.get('/api/courses'),
    api.get('/api/projects'),
    api.get('/api/settings'),
  ]);
  const isEdit = Boolean(initial.id);
  const defaultOffsets = isEdit
    ? (initial.reminders || []).map((r) => Number(r.offset_minutes))
    : (settings.default_reminders || [4320, 1440]);
  const standardOffsets = REMINDER_OPTIONS.map((o) => o.minutes);
  const customOffset = defaultOffsets.find((m) => !standardOffsets.includes(m)) || '';

  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal">
      <div class="modal-head">
        <h3>${isEdit ? 'Ubah Tugas' : 'Tambah Tugas Baru'}</h3>
        <button class="btn btn-sm" data-close>✕</button>
      </div>
      <form id="taskForm" class="form-grid">
        ${!isEdit ? `
        <label class="field full">Gunakan Template (Opsional)
          <select name="template">
            <option value="">-- Kosong --</option>
            <option value="laporan">Template Laporan</option>
            <option value="presentasi">Template Presentasi</option>
            <option value="praktikum">Template Praktikum</option>
            <option value="proyek_kelompok">Template Proyek Kelompok</option>
          </select>
        </label>` : ''}
        <label class="field full">Nama Tugas *
          <input name="title" required value="${esc(initial.title || '')}" placeholder="Misal: Laporan Basis Data">
        </label>
        <label class="field">Mata Kuliah
          <select name="course_id">
            <option value="">Umum / Lainnya</option>
            ${courses.map((c) => `<option value="${c.id}" ${Number(initial.course_id) === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </label>
        <label class="field">Jenis Tugas
          <select name="task_type">
            ${Object.entries(TYPE_LABELS).map(([k, v]) => `<option value="${k}" ${(initial.task_type || 'individu') === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
        <label class="field">Tanggal & Jam Deadline *
          <input type="datetime-local" name="deadline" required value="${toDatetimeLocalValue(initial.deadline)}">
        </label>
        <label class="field">Perkiraan Waktu (menit)
          <input type="number" name="estimated_minutes" min="5" value="${initial.estimated_minutes || 60}">
        </label>
        <label class="field">Prioritas
          <select name="priority">
            ${Object.entries(PRIORITY_LABELS).map(([k, v]) => `<option value="${k}" ${(initial.priority || 'sedang') === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
        <label class="field">Status
          <select name="status">
            ${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}" ${(initial.status || 'belum_mulai') === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
        <label class="field full">Kaitkan Proyek Kelompok (Opsional)
          <select name="project_id">
            <option value="">Bukan bagian proyek tertentu</option>
            ${(projects.projects || []).map((p) => `<option value="${p.id}" ${Number(initial.project_id) === p.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}
          </select>
        </label>
        <label class="field full">Deskripsi / Instruksi Dosen
          <textarea name="description" rows="2">${esc(initial.description || '')}</textarea>
        </label>
        <div class="field full">
          <span>Pengingat Sebelum Deadline (bisa pilih lebih dari satu)</span>
          <div class="checkbox-row">
            ${REMINDER_OPTIONS.map((o) => `
              <label class="checkbox-pill">
                <input type="checkbox" name="rem" value="${o.minutes}" ${defaultOffsets.includes(o.minutes) ? 'checked' : ''}> ${o.label}
              </label>`).join('')}
          </div>
          <div style="display:flex;gap:8px;margin-top:6px;align-items:center;">
            <input type="number" name="custom_val" min="1" placeholder="Kustom" value="${customOffset ? (customOffset % 1440 === 0 ? customOffset / 1440 : customOffset % 60 === 0 ? customOffset / 60 : customOffset) : ''}" style="max-width:110px;">
            <select name="custom_unit" style="max-width:120px;">
              <option value="1440" ${customOffset && customOffset % 1440 === 0 ? 'selected' : ''}>hari</option>
              <option value="60" ${customOffset && customOffset % 1440 !== 0 && customOffset % 60 === 0 ? 'selected' : ''}>jam</option>
              <option value="1" ${customOffset && customOffset % 60 !== 0 ? 'selected' : ''}>menit</option>
            </select>
            <span style="font-size:12px;color:var(--muted);">Kosongkan semua jika tanpa pengingat</span>
          </div>
        </div>
        <label class="field">Tautan Berkas (Opsional)
          <input name="attachment_url" type="url" value="${esc(initial.attachment_url || '')}" placeholder="https://...">
        </label>
        <label class="field">Label Tautan
          <input name="attachment_label" value="${esc(initial.attachment_label || '')}" placeholder="Misal: Repo GitHub">
        </label>
        <label class="field full attachment-upload-field">Upload Materi Dosen (Opsional)
          <input name="attachment_file" type="file" accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation">
          <small class="field-help">PDF, PPT, atau PPTX · maksimal 20 MB. Jika diisi, file ini menggantikan tautan berkas di atas.</small>
          ${initial.attachment_url ? `<small class="field-help">Lampiran saat ini: <a href="${esc(initial.attachment_url)}" target="_blank" rel="noopener">${esc(initial.attachment_label || 'Buka lampiran')}</a></small>` : ''}
        </label>
        <label class="field full">Catatan Singkat
          <textarea name="notes" rows="2">${esc(initial.notes || '')}</textarea>
        </label>
        <div class="modal-foot full">
          <button type="button" class="btn" data-close>Batal</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Buat Tugas'}</button>
        </div>
      </form>
    </div>`;

  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.querySelectorAll('[data-close]').forEach((b) => b.onclick = close);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });

  wrap.querySelector('#taskForm').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const attachmentFile = wrap.querySelector('input[name="attachment_file"]').files[0];
    const reminders = [...wrap.querySelectorAll('input[name="rem"]:checked')].map((el) => Number(el.value));
    const customVal = Number(fd.get('custom_val'));
    if (customVal > 0) reminders.push(customVal * Number(fd.get('custom_unit')));

    const payload = {
      title: fd.get('title').trim(),
      course_id: fd.get('course_id') || null,
      project_id: fd.get('project_id') || null,
      task_type: fd.get('task_type'),
      deadline: new Date(fd.get('deadline')).toISOString(),
      estimated_minutes: Number(fd.get('estimated_minutes')) || 60,
      priority: fd.get('priority'),
      status: fd.get('status'),
      description: fd.get('description'),
      attachment_url: fd.get('attachment_url'),
      attachment_label: fd.get('attachment_label'),
      notes: fd.get('notes'),
      reminder_offsets: reminders,
      template: fd.get('template') || '',
    };

    try {
      const submitButton = e.target.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      if (attachmentFile) {
        submitButton.textContent = 'Mengunggah materi...';
        const uploaded = await uploadTaskAttachment(attachmentFile);
        payload.attachment_url = uploaded.url;
        payload.attachment_label = uploaded.name;
      }
      const res = isEdit
        ? await api.put(`/api/tasks/${initial.id}`, payload)
        : await api.post('/api/tasks', payload);
      close();
      window.showToast(isEdit ? 'Tugas diperbarui.' : 'Tugas ditambahkan.');
      if (res.skippedReminders?.length) {
        res.skippedReminders.forEach((msg) => window.showToast(msg, 'warn'));
      }
      if (onSaved) onSaved(res.task);
    } catch (err) {
      window.showToast(err.message, 'error');
      const submitButton = e.target.querySelector('button[type="submit"]');
      submitButton.disabled = false;
      submitButton.textContent = isEdit ? 'Simpan Perubahan' : 'Buat Tugas';
    }
  };
}
