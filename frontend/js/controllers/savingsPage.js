import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { esc } from './appUtils.js';

if (initLayout('tabungan')) {

function money(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0);
}
function dateValue(value) { return value || ''; }

function openModal(initial = {}, done) {
  const edit = Boolean(initial.id);
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" style="max-width:520px;">
      <div class="modal-head"><h3>${edit ? 'Ubah Target' : 'Buat Target Tabungan'}</h3><button class="btn btn-sm" data-close>✕</button></div>
      <form id="savingForm" class="form-grid">
        <label class="field full">Nama Target *<input name="name" required value="${esc(initial.name || '')}" placeholder="Contoh: Laptop baru"></label>
        <label class="field">Target Nominal *<input name="target_amount" type="number" min="1" required value="${initial.target_amount || ''}" placeholder="12000000"></label>
        <label class="field">Sudah Terkumpul<input name="saved_amount" type="number" min="0" required value="${initial.saved_amount || 0}" placeholder="0"></label>
        <label class="field">Target Tanggal<input name="target_date" type="date" value="${dateValue(initial.target_date)}"></label>
        <label class="field full">Catatan<input name="note" value="${esc(initial.note || '')}" placeholder="Keterangan tambahan"></label>
        <div class="modal-foot full"><button type="button" class="btn" data-close>Batal</button><button class="btn btn-primary" type="submit">Simpan</button></div>
      </form>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => wrap.remove());
  wrap.querySelector('#savingForm').onsubmit = async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    data.target_amount = Number(data.target_amount);
    data.saved_amount = Number(data.saved_amount);
    try {
      if (edit) await api.put(`/api/savings/${initial.id}`, data);
      else await api.post('/api/savings', data);
      wrap.remove();
      window.showToast('Target tabungan disimpan.');
      done();
    } catch (error) { window.showToast(error.message, 'error'); }
  };
}

async function load() {
  try {
    const rows = await api.get('/api/savings');
    const target = rows.reduce((sum, row) => sum + Number(row.target_amount), 0);
    const saved = rows.reduce((sum, row) => sum + Number(row.saved_amount), 0);
    const pct = target ? Math.round((saved / target) * 100) : 0;
    document.getElementById('savingsStats').innerHTML = `
      <div class="card stat-card"><div class="stat-label">Total Target</div><div class="stat-num" style="color:var(--primary);font-size:22px;">${money(target)}</div><div class="subtitle">${rows.length} target</div></div>
      <div class="card stat-card"><div class="stat-label">Total Terkumpul</div><div class="stat-num" style="color:var(--ok);font-size:22px;">${money(saved)}</div><div class="subtitle">Semangat menabung!</div></div>
      <div class="card stat-card"><div class="stat-label">Progres Keseluruhan</div><div class="stat-num" style="color:var(--primary);font-size:22px;">${Math.min(pct, 100)}%</div><div class="subtitle">Dari seluruh target</div></div>`;
    document.getElementById('savingsGrid').innerHTML = rows.length ? rows.map((row) => {
      const progress = Math.min(Math.round((Number(row.saved_amount) / Number(row.target_amount)) * 100), 100);
      return `
        <div class="card">
          <div style="display:flex;justify-content:space-between;gap:8px;"><strong>${esc(row.name)}</strong><span class="badge ${progress >= 100 ? 'badge-ok' : ''}">${progress}%</span></div>
          <div class="subtitle" style="margin:6px 0 12px;">${money(row.saved_amount)} dari ${money(row.target_amount)}${row.target_date ? ` · target ${new Date(row.target_date + 'T00:00:00').toLocaleDateString('id-ID')}` : ''}</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div>
          ${row.note ? `<p class="subtitle">${esc(row.note)}</p>` : ''}
          <div style="display:flex;gap:6px;margin-top:12px;"><button class="btn btn-sm" data-edit="${row.id}">Ubah</button><button class="btn btn-sm btn-danger" data-delete="${row.id}">Hapus</button></div>
        </div>`;
    }).join('') : '<div class="empty-state" style="grid-column:1/-1;">Belum ada target tabungan. Yuk buat target pertamamu!</div>';
    document.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => openModal(rows.find((r) => String(r.id) === b.dataset.edit), load));
    document.querySelectorAll('[data-delete]').forEach((b) => b.onclick = async () => {
      if (!await window.appConfirm('Hapus target tabungan ini?')) return;
      await api.del(`/api/savings/${b.dataset.delete}`);
      window.showToast('Target dihapus.');
      load();
    });
  } catch (error) { window.showToast(error.message, 'error'); }
}
document.getElementById('addSavingsBtn').onclick = () => openModal({}, load);
load();

}
