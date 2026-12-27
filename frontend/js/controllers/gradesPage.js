import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { esc } from './appUtils.js';

initLayout('nilai');

async function openGradeModal() {
  const courses = await api.get('/api/courses');
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:480px;">
      <div class="modal-head"><h3>Tambah Nilai</h3><button class="btn btn-sm" data-close>✕</button></div>
      <form id="gradeForm" class="form-grid">
        <label class="field full">Mata Kuliah *<select name="course_id" required>${courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field full">Nama Penilaian *<input name="title" required placeholder="Misal: UTS / Kuis 1"></label>
        <label class="field">Kategori<select name="category"><option value="tugas">Tugas</option><option value="kuis">Kuis</option><option value="uts">UTS</option><option value="uas">UAS</option><option value="praktikum">Praktikum</option><option value="presentasi">Presentasi</option></select></label>
        <label class="field">Bobot % (Opsional)<input type="number" step="0.01" min="0" max="100" name="weight" placeholder="Misal: 20"></label>
        <label class="field">Nilai *<input type="number" step="0.01" min="0" name="score" required></label>
        <label class="field">Skala Maks<input type="number" step="0.01" min="1" name="max_score" value="100"></label>
        <label class="field full">Catatan<input name="note"></label>
        <div class="modal-foot full"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
      </form>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => wrap.remove());
  wrap.querySelector('#gradeForm').onsubmit = async (e) => {
    e.preventDefault();
    try { await api.post('/api/grades', Object.fromEntries(new FormData(e.target).entries())); wrap.remove(); load(); }
    catch (err) { window.showToast(err.message, 'error'); }
  };
}

async function load() {
  const { grouped } = await api.get('/api/grades');
  document.getElementById('gradeList').innerHTML = grouped.map((g) => `
    <div class="card" style="border-left:5px solid ${esc(g.course.color)};">
      <div class="card-title">
        <span>${esc(g.course.name)}</span>
        <span class="badge">${g.items.length} komponen • Total bobot: ${g.totalWeight}%</span>
      </div>
      ${g.finalScore !== null
        ? `<div class="badge badge-ok" style="margin-bottom:10px;font-size:13px;">Nilai Akhir: ${g.finalScore}</div>`
        : `<div class="warning-box" style="margin-bottom:10px;">${esc(g.finalReason)} ${g.rawAvg !== null ? `(Rata-rata nilai sementara: ${g.rawAvg})` : ''}</div>`}
      ${g.items.length ? `
        <div class="table-wrap"><table>
          <thead><tr><th>Penilaian</th><th>Kategori</th><th>Nilai</th><th>Bobot</th><th>Catatan</th><th></th></tr></thead>
          <tbody>
            ${g.items.map((i) => `
              <tr>
                <td><strong>${esc(i.title)}</strong></td>
                <td>${esc(i.category.toUpperCase())}</td>
                <td>${i.score} / ${i.max_score}</td>
                <td>${i.weight !== null ? `${i.weight}%` : '-'}</td>
                <td class="subtitle">${esc(i.note || '-')}</td>
                <td><button class="btn btn-sm btn-danger" data-del="${i.id}">✕</button></td>
              </tr>`).join('')}
          </tbody>
        </table></div>` : '<div class="subtitle">Belum ada nilai untuk mata kuliah ini.</div>'}
    </div>`).join('');

  document.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    if (await window.appConfirm('Hapus catatan nilai ini?')) { await api.del(`/api/grades/${b.dataset.del}`); load(); }
  });
}

document.getElementById('addGradeBtn').onclick = openGradeModal;
load();
