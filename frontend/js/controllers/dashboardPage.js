import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { DAY_NAMES, esc, renderTaskCard, openTaskModal } from './appUtils.js';

initLayout('beranda');

async function load() {
  try {
    const data = await api.get('/api/dashboard');
    const s = data.stats;
    document.getElementById('statsGrid').innerHTML = `
      <div class="card stat-card"><div class="stat-label">Belum Selesai</div><div class="stat-num">${s.belum_selesai}</div><div class="subtitle">${s.terlambat} terlambat</div></div>
      <div class="card stat-card"><div class="stat-label">Sedang Dikerjakan</div><div class="stat-num" style="color:var(--primary)">${s.sedang_dikerjakan}</div><div class="subtitle">${s.menunggu_anggota} menunggu anggota</div></div>
      <div class="card stat-card"><div class="stat-label">Perlu Revisi</div><div class="stat-num" style="color:var(--warn)">${s.perlu_revisi}</div><div class="subtitle">Prioritaskan perbaikan</div></div>
      <div class="card stat-card"><div class="stat-label">Selesai</div><div class="stat-num" style="color:var(--ok)">${s.selesai}</div><div class="subtitle">Bagus sekali!</div></div>
    `;

    document.getElementById('todayTitle').textContent = `Jadwal Kuliah Hari Ini (${DAY_NAMES[data.todayDayOfWeek]})`;
    document.getElementById('todaySchedules').innerHTML = data.todaySchedules.length
      ? data.todaySchedules.map((sc) => `
          <div style="border-left:4px solid ${esc(sc.course_color)};padding:8px 12px;background:var(--surface-2);border-radius:8px;">
            <div style="font-weight:700;">${esc(sc.course_name)}</div>
            <div class="subtitle">${esc(sc.start_time.slice(0, 5))} - ${esc(sc.end_time.slice(0, 5))} • ${esc(sc.room || '-')} • Kelas ${esc(sc.class_code || '-')}</div>
          </div>`).join('')
      : '<div class="empty-state">Tidak ada jadwal kuliah hari ini. Gunakan waktumu untuk mencicil tugas!</div>';

    document.getElementById('overdueList').innerHTML = data.overdueTasks.length
      ? data.overdueTasks.map((t) => renderTaskCard(t)).join('')
      : '<div class="empty-state">Tidak ada tugas terlambat 🎉</div>';

    document.getElementById('upcomingList').innerHTML = data.upcomingTasks.length
      ? data.upcomingTasks.map((t) => renderTaskCard(t)).join('')
      : '<div class="empty-state">Belum ada tugas aktif. Klik "+ Tugas" untuk mulai mencatat.</div>';

    document.getElementById('notStartedList').innerHTML = data.notStartedTasks.length
      ? data.notStartedTasks.map((t) => `<a class="card" style="padding:10px;" href="/detail-tugas.html?id=${t.id}"><strong>${esc(t.title)}</strong><div class="subtitle">${esc(t.course_name || 'Umum')}</div></a>`).join('')
      : '<div class="empty-state">Semua tugas sudah mulai dikerjakan.</div>';

    document.querySelectorAll('[data-status-select]').forEach((sel) => {
      sel.onchange = async () => {
        await api.patch(`/api/tasks/${sel.dataset.statusSelect}/status`, { status: sel.value });
        window.showToast('Status tugas diperbarui.');
        load();
      };
    });
  } catch (err) {
    window.showToast(err.message, 'error');
  }
}

document.getElementById('quickAddTask').onclick = () => openTaskModal({}, load);
load();
