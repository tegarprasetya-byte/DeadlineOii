import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { esc, renderTaskCard, openTaskModal, formatDeadline, STATUS_LABELS } from './appUtils.js';

initLayout('tugas');

let currentView = 'aktif';
let currentTasks = [];

async function initFilters() {
  const courses = await api.get('/api/courses');
  document.getElementById('filterCourse').innerHTML =
    '<option value="">Semua Mata Kuliah</option>' +
    courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
}

async function load() {
  const params = new URLSearchParams();
  if (currentView !== 'semua') params.set('view', currentView);
  const s = document.getElementById('searchTask').value.trim();
  const c = document.getElementById('filterCourse').value;
  const p = document.getElementById('filterPriority').value;
  const sort = document.getElementById('sortTask').value;
  if (s) params.set('search', s);
  if (c) params.set('course_id', c);
  if (p) params.set('priority', p);
  if (sort) params.set('sort', sort);

  try {
    currentTasks = await api.get(`/api/tasks?${params.toString()}`);
    document.getElementById('taskList').innerHTML = currentTasks.length
      ? currentTasks.map((t) => renderTaskCard(t)).join('')
      : '<div class="empty-state" style="grid-column:1/-1;">Belum ada tugas pada filter ini. Klik "+ Tambah Tugas" untuk membuat baru.</div>';

    document.querySelectorAll('[data-status-select]').forEach((sel) => {
      sel.onchange = async () => {
        await api.patch(`/api/tasks/${sel.dataset.statusSelect}/status`, { status: sel.value });
        window.showToast('Status tugas diubah.');
        load();
      };
    });
  } catch (err) {
    window.showToast(err.message, 'error');
  }
}

document.querySelectorAll('[data-view]').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentView = btn.dataset.view;
    load();
  };
});

['searchTask', 'filterCourse', 'filterPriority', 'sortTask'].forEach((id) => {
  document.getElementById(id).addEventListener(id === 'searchTask' ? 'input' : 'change', load);
});
document.getElementById('addTaskBtn').onclick = () => openTaskModal({}, load);
document.getElementById('exportWaBtn').onclick = () => {
  const lines = currentTasks.map((t, i) => `${i + 1}. ${t.title} (${t.course_name || 'Umum'}) - ${formatDeadline(t.deadline)} [${STATUS_LABELS[t.status]}]`);
  navigator.clipboard.writeText(`Daftar Tugas Kuliah:\n${lines.join('\n')}`).then(() => window.showToast('Ringkasan tugas disalin untuk WhatsApp!'));
};

initFilters().then(load);
