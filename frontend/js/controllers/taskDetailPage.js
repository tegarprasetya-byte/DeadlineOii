import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { esc, formatDeadline, formatReminderSummary, priorityBadge, statusBadge, STATUS_LABELS, TYPE_LABELS, openTaskModal } from './appUtils.js';

initLayout('tugas');
const taskId = new URLSearchParams(location.search).get('id');
let currentData = null;

function openFocusMode() {
  const { task, subtasks } = currentData;
  let seconds = 25 * 60;
  let interval = null;

  const ov = document.createElement('div');
  ov.className = 'focus-overlay';
  ov.innerHTML = `
    <div class="card focus-card">
      <div class="subtitle">MODE FOKUS POMODORO</div>
      <h2 style="margin:6px 0;">${esc(task.title)}</h2>
      <div class="subtitle">${esc(task.course_name || 'Umum')} • ${esc(formatDeadline(task.deadline))}</div>
      <div class="timer-display" id="timerDisplay">25:00</div>
      <div style="display:flex;justify-content:center;gap:8px;margin-bottom:20px;">
        <button class="btn btn-primary" id="startTimer">Mulai</button>
        <button class="btn" id="resetTimer">Reset</button>
        <button class="btn" id="closeFocus">Keluar</button>
      </div>
      <div style="text-align:left;border-top:1px solid var(--border);padding-top:14px;">
        <strong>Langkah Pengerjaan:</strong>
        ${subtasks.length ? subtasks.map((st) => `
          <label class="checkbox-pill" style="display:flex;margin-top:6px;">
            <input type="checkbox" data-focus-sub="${st.id}" ${st.status === 'selesai' ? 'checked' : ''}> ${esc(st.title)}
          </label>`).join('') : '<div class="subtitle">Belum ada subtugas.</div>'}
      </div>
    </div>`;
  document.body.appendChild(ov);

  const draw = () => {
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    ov.querySelector('#timerDisplay').textContent = `${m}:${s}`;
  };
  ov.querySelector('#startTimer').onclick = (e) => {
    if (interval) { clearInterval(interval); interval = null; e.target.textContent = 'Mulai'; return; }
    e.target.textContent = 'Jeda';
    interval = setInterval(() => {
      if (seconds > 0) { seconds--; draw(); }
      else { clearInterval(interval); window.showToast('Sesi fokus selesai! Istirahat 5 menit.'); }
    }, 1000);
  };
  ov.querySelector('#resetTimer').onclick = () => { clearInterval(interval); interval = null; seconds = 25 * 60; ov.querySelector('#startTimer').textContent = 'Mulai'; draw(); };
  ov.querySelector('#closeFocus').onclick = () => { clearInterval(interval); ov.remove(); load(); };
  ov.querySelectorAll('[data-focus-sub]').forEach((cb) => {
    cb.onchange = async () => {
      await api.put(`/api/subtasks/${cb.dataset.focusSub}`, { status: cb.checked ? 'selesai' : 'belum_mulai' });
    };
  });
}

async function load() {
  if (!taskId) {
    document.getElementById('detailRoot').innerHTML = '<div class="empty-state">ID tugas tidak ditemukan.</div>';
    return;
  }
  try {
    currentData = await api.get(`/api/tasks/${taskId}`);
    const { task, subtasks, equipments, history, notes } = currentData;
    const doneCount = subtasks.filter((s) => s.status === 'selesai').length;
    const pct = subtasks.length ? Math.round((doneCount / subtasks.length) * 100) : 0;

    document.getElementById('detailRoot').innerHTML = `
      <div class="page-header">
        <div>
          <a href="/tugas.html" class="subtitle">← Kembali ke Daftar Tugas</a>
          <h1>${esc(task.title)}</h1>
          <div class="task-meta" style="margin-top:6px;">
            <span>${esc(task.course_name || 'Umum')}</span> •
            <span>${esc(TYPE_LABELS[task.task_type])}</span> •
            <strong>${esc(formatDeadline(task.deadline))}</strong>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button class="btn btn-primary" id="focusBtn">⏱ Mode Fokus</button>
          <button class="btn" id="editBtn">✏️ Ubah</button>
          <button class="btn btn-danger" id="delBtn">🗑 Hapus</button>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <div class="card-title">Informasi Tugas ${priorityBadge(task.priority)}</div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;">
            <span class="subtitle">Status:</span>
            <select id="statusSelect" style="width:auto;">
              ${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}" ${task.status === k ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
            ${statusBadge(task.status)}
          </div>
          <p><strong>Deskripsi / Instruksi:</strong><br>${esc(task.description || 'Belum ada deskripsi.')}</p>
          <p><strong>Catatan:</strong><br>${esc(task.notes || '-')}</p>
          <p><strong>Estimasi Waktu:</strong> ${task.estimated_minutes || 60} menit</p>
          ${task.attachment_url ? `<p><strong>Lampiran:</strong> <a href="${esc(task.attachment_url)}" target="_blank" style="color:var(--primary);text-decoration:underline;">${esc(task.attachment_label || task.attachment_url)}</a></p>` : ''}
          <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border);">
            <strong>🔔 Pengingat:</strong> ${esc(formatReminderSummary(task.reminders))}
            <div style="display:flex;flex-direction:column;gap:4px;margin-top:6px;">
              ${(task.reminders || []).map((r) => `
                <div class="subtitle">• ${esc(r.label)} → ${esc(formatDeadline(r.remind_at))}
                  <span class="badge">${esc(r.status === 'skipped' ? 'Terlewat' : r.status === 'cancelled' ? 'Dibatalkan (Selesai)' : r.status === 'sent' ? 'Terkirim' : 'Terjadwal')}</span>
                </div>`).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-title">Subtugas & Tahapan <span>${pct}% (${doneCount}/${subtasks.length})</span></div>
          <div class="progress-bar" style="margin-bottom:12px;"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
            ${subtasks.length ? subtasks.map((st) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;background:var(--surface-2);border-radius:8px;">
                <label style="display:flex;align-items:center;gap:8px;flex:1;">
                  <input type="checkbox" style="width:auto;" data-sub-toggle="${st.id}" ${st.status === 'selesai' ? 'checked' : ''}>
                  <span style="${st.status === 'selesai' ? 'text-decoration:line-through;color:var(--muted);' : ''}">
                    <strong>${esc(st.title)}</strong> <span class="subtitle">(${esc(st.assignee)})</span>
                  </span>
                </label>
                <button class="btn btn-sm" data-sub-del="${st.id}">✕</button>
              </div>`).join('') : '<div class="subtitle">Belum ada tahapan. Pecah tugas besar menjadi beberapa langkah.</div>'}
          </div>
          <form id="subForm" style="display:flex;gap:6px;flex-wrap:wrap;">
            <input name="title" placeholder="Tambah tahapan baru..." required style="flex:2;min-width:140px;">
            <input name="assignee" placeholder="Penanggung jawab" value="Saya" style="flex:1;min-width:110px;">
            <button class="btn btn-primary btn-sm" type="submit">+ Tambah</button>
          </form>
        </div>

        <div class="card">
          <div class="card-title">Daftar Perlengkapan</div>
          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">
            ${equipments.length ? equipments.map((eq) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;background:var(--surface-2);border-radius:8px;">
                <label style="display:flex;align-items:center;gap:8px;">
                  <input type="checkbox" style="width:auto;" data-eq-toggle="${eq.id}" ${eq.is_checked ? 'checked' : ''}>
                  <span style="${eq.is_checked ? 'text-decoration:line-through;color:var(--muted);' : ''}">${esc(eq.item_name)}</span>
                </label>
                <button class="btn btn-sm" data-eq-del="${eq.id}">✕</button>
              </div>`).join('') : '<div class="subtitle">Belum ada perlengkapan dicatat.</div>'}
          </div>
          <form id="eqForm" style="display:flex;gap:6px;">
            <input name="item_name" placeholder="Misal: Laptop, adaptor HDMI..." required>
            <button class="btn btn-primary btn-sm" type="submit">+</button>
          </form>
        </div>

        <div class="card">
          <div class="card-title">Riwayat Perubahan</div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">
            ${history.length ? history.map((h) => `<div style="font-size:12.5px;border-bottom:1px solid var(--border);padding-bottom:6px;"><strong>${esc(formatDeadline(h.created_at))}</strong> — ${esc(h.summary)}</div>`).join('') : '<div class="subtitle">Belum ada riwayat perubahan.</div>'}
          </div>
          ${notes.length ? `<div style="margin-top:14px;"><strong>Catatan Terkait:</strong>${notes.map((n) => `<div class="subtitle">• ${esc(n.title)}</div>`).join('')}</div>` : ''}
        </div>
      </div>`;

    document.getElementById('focusBtn').onclick = openFocusMode;
    document.getElementById('editBtn').onclick = () => openTaskModal(task, load);
    document.getElementById('delBtn').onclick = async () => {
      if (await window.appConfirm(`Hapus tugas "${task.title}"?`)) {
        await api.del(`/api/tasks/${task.id}`);
        location.href = '/tugas.html';
      }
    };
    document.getElementById('statusSelect').onchange = async (e) => {
      await api.patch(`/api/tasks/${task.id}/status`, { status: e.target.value });
      window.showToast('Status diperbarui.');
      load();
    };
    document.getElementById('subForm').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await api.post(`/api/tasks/${task.id}/subtasks`, { title: fd.get('title'), assignee: fd.get('assignee') });
      load();
    };
    document.querySelectorAll('[data-sub-toggle]').forEach((cb) => {
      cb.onchange = async () => {
        await api.put(`/api/subtasks/${cb.dataset.subToggle}`, { status: cb.checked ? 'selesai' : 'belum_mulai' });
        load();
      };
    });
    document.querySelectorAll('[data-sub-del]').forEach((b) => {
      b.onclick = async () => { await api.del(`/api/subtasks/${b.dataset.subDel}`); load(); };
    });
    document.getElementById('eqForm').onsubmit = async (e) => {
      e.preventDefault();
      await api.post(`/api/tasks/${task.id}/equipments`, { item_name: new FormData(e.target).get('item_name') });
      load();
    };
    document.querySelectorAll('[data-eq-toggle]').forEach((cb) => {
      cb.onchange = async () => { await api.patch(`/api/equipments/${cb.dataset.eqToggle}`, {}); load(); };
    });
    document.querySelectorAll('[data-eq-del]').forEach((b) => {
      b.onclick = async () => { await api.del(`/api/equipments/${b.dataset.eqDel}`); load(); };
    });
  } catch (err) {
    document.getElementById('detailRoot').innerHTML = `<div class="warning-box">${esc(err.message)}</div>`;
  }
}

load();
