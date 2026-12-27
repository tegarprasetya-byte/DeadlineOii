import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { esc, formatDeadline, statusBadge, STATUS_LABELS } from './appUtils.js';

initLayout('proyek');

async function openProjectModal() {
  const courses = await api.get('/api/courses');
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:520px;">
      <div class="modal-head"><h3>Buat Proyek Kelompok</h3><button class="btn btn-sm" data-close>✕</button></div>
      <form id="projForm" class="form-grid">
        <label class="field full">Nama Proyek *<input name="title" required></label>
        <label class="field">Mata Kuliah<select name="course_id"><option value="">Umum</option>${courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field">Tenggat<input type="datetime-local" name="deadline"></label>
        <label class="field full">Deskripsi<textarea name="description" rows="2"></textarea></label>
        <label class="field">Tautan Grup<input name="group_link" type="url" placeholder="https://chat.whatsapp.com/..."></label>
        <label class="field">Tautan Dokumen Bersama<input name="docs_link" type="url" placeholder="https://docs.google.com/..."></label>
        <div class="modal-foot full"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
      </form>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => wrap.remove());
  wrap.querySelector('#projForm').onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    d.deadline = d.deadline ? new Date(d.deadline).toISOString() : null;
    try { await api.post('/api/projects', d); wrap.remove(); window.showToast('Proyek dibuat.'); load(); }
    catch (err) { window.showToast(err.message, 'error'); }
  };
}

function openMemberModal(projectId) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:480px;">
      <div class="modal-head"><h3>Tambah Anggota Proyek</h3><button class="btn btn-sm" data-close>✕</button></div>
      <form id="memForm" class="form-grid">
        <label class="field full">Nama Anggota *<input name="member_name" required></label>
        <label class="field full">Bagian yang Dikerjakan<input name="role_part"></label>
        <label class="field">Status<select name="status">${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="field">Progres (%)<input type="number" name="progress_pct" min="0" max="100" value="0"></label>
        <label class="field full">Tenggat Internal<input type="datetime-local" name="internal_deadline"></label>
        <label class="field full">Catatan Pembaruan<textarea name="progress_note" rows="2"></textarea></label>
        <div class="modal-foot full"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn-primary">Tambah</button></div>
      </form>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => wrap.remove());
  wrap.querySelector('#memForm').onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    d.internal_deadline = d.internal_deadline ? new Date(d.internal_deadline).toISOString() : null;
    try { await api.post(`/api/projects/${projectId}/members`, d); wrap.remove(); load(); }
    catch (err) { window.showToast(err.message, 'error'); }
  };
}

async function load() {
  const { projects, waitingTasks } = await api.get('/api/projects');
  document.getElementById('waitingList').innerHTML = waitingTasks.length
    ? waitingTasks.map((t) => `<a class="card" style="padding:12px;" href="/detail-tugas.html?id=${t.id}"><strong>${esc(t.title)}</strong> <div class="subtitle">${esc(t.course_name || 'Umum')} • ${esc(formatDeadline(t.deadline))}</div> ${statusBadge(t.status)}</a>`).join('')
    : '<div class="empty-state">Tidak ada tugas kelompok yang menunggu kontribusi atau mendekati tenggat.</div>';

  document.getElementById('projectList').innerHTML = projects.length
    ? projects.map((p) => `
      <div class="card">
        <div class="card-title">
          <span>${esc(p.title)} <span class="subtitle">(${esc(p.course_name || 'Umum')})</span></span>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm" data-add-mem="${p.id}">+ Anggota</button>
            <button class="btn btn-sm btn-danger" data-del-proj="${p.id}">Hapus</button>
          </div>
        </div>
        <p class="subtitle">${esc(p.description || '')} ${p.deadline ? `• Tenggat: <strong>${esc(formatDeadline(p.deadline))}</strong>` : ''}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          ${p.group_link ? `<a class="btn btn-sm" href="${esc(p.group_link)}" target="_blank">💬 Grup Diskusi</a>` : ''}
          ${p.docs_link ? `<a class="btn btn-sm" href="${esc(p.docs_link)}" target="_blank">📄 Dokumen Bersama</a>` : ''}
          <span class="badge">Progres rata-rata: ${p.avg_progress}%</span>
        </div>
        <div class="progress-bar" style="margin-bottom:12px;"><div class="progress-fill" style="width:${p.avg_progress}%"></div></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Anggota</th><th>Bagian</th><th>Status</th><th>Tenggat Internal</th><th>Progres & Catatan</th><th></th></tr></thead>
            <tbody>
              ${p.members.length ? p.members.map((m) => `
                <tr>
                  <td><strong>${esc(m.member_name)}</strong></td>
                  <td>${esc(m.role_part || '-')}</td>
                  <td>${statusBadge(m.status)}</td>
                  <td>${m.internal_deadline ? esc(formatDeadline(m.internal_deadline)) : '-'}</td>
                  <td>
                    <input type="range" min="0" max="100" value="${m.progress_pct}" data-mem-pct="${m.id}" style="width:90px;padding:0;"> <span>${m.progress_pct}%</span>
                    <div class="subtitle">${esc(m.progress_note || '')}</div>
                  </td>
                  <td><button class="btn btn-sm" data-del-mem="${m.id}">✕</button></td>
                </tr>`).join('') : '<tr><td colspan="6" class="subtitle">Belum ada anggota.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`).join('')
    : '<div class="empty-state">Belum ada proyek kelompok.</div>';

  document.querySelectorAll('[data-add-mem]').forEach((b) => b.onclick = () => openMemberModal(b.dataset.addMem));
  document.querySelectorAll('[data-del-proj]').forEach((b) => b.onclick = async () => {
    if (await window.appConfirm('Hapus proyek kelompok ini?')) { await api.del(`/api/projects/${b.dataset.delProj}`); load(); }
  });
  document.querySelectorAll('[data-del-mem]').forEach((b) => b.onclick = async () => {
    await api.del(`/api/members/${b.dataset.delMem}`); load();
  });
  document.querySelectorAll('[data-mem-pct]').forEach((r) => {
    r.onchange = async () => { await api.put(`/api/members/${r.dataset.memPct}`, { progress_pct: Number(r.value) }); load(); };
  });
}

document.getElementById('addProjectBtn').onclick = openProjectModal;
load();
