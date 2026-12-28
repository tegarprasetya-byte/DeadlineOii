import { api } from '../api.js';
import { initLayout } from '../layout.js';
import { esc } from './appUtils.js';

if (initLayout('keuangan')) {

const CATEGORIES = ['Makan & Minum', 'Transportasi', 'Kuliah', 'Pulsa & Internet', 'Tagihan', 'Hiburan', 'Belanja', 'Kesehatan', 'Pemasukan', 'Lainnya'];
const TYPE_LABELS = { income: 'Pemasukan', expense: 'Pengeluaran' };

function formatMoney(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function todayValue() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function monthValue() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(value) {
  return new Date(`${value}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function calculate(rows) {
  const income = rows.filter((r) => r.transaction_type === 'income').reduce((sum, r) => sum + Number(r.amount), 0);
  const expense = rows.filter((r) => r.transaction_type === 'expense').reduce((sum, r) => sum + Number(r.amount), 0);
  return { income, expense, balance: income - expense };
}

function renderStats(rows) {
  const { income, expense, balance } = calculate(rows);
  document.getElementById('financeStats').innerHTML = `
    <div class="card stat-card"><div class="stat-label">Pemasukan Bulan Ini</div><div class="stat-num" style="color:var(--ok);font-size:22px;">${formatMoney(income)}</div><div class="subtitle">Total uang masuk</div></div>
    <div class="card stat-card"><div class="stat-label">Pengeluaran Bulan Ini</div><div class="stat-num" style="color:var(--danger);font-size:22px;">${formatMoney(expense)}</div><div class="subtitle">Total uang keluar</div></div>
    <div class="card stat-card"><div class="stat-label">Sisa Bersih</div><div class="stat-num" style="color:${balance >= 0 ? 'var(--primary)' : 'var(--danger)'};font-size:22px;">${formatMoney(balance)}</div><div class="subtitle">${rows.length} transaksi tercatat</div></div>
  `;
}

function renderRows(rows) {
  document.getElementById('financeCount').textContent = `${rows.length} transaksi · ${monthLabel(document.getElementById('financeMonth').value)}`;
  document.getElementById('financeList').innerHTML = rows.length ? rows.map((row) => `
    <div class="card" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
      <div style="min-width:0;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong>${esc(row.description || row.category)}</strong>
          <span class="badge">${esc(row.category)}</span>
        </div>
        <div class="subtitle">${new Date(`${row.transaction_date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
        <strong style="color:${row.transaction_type === 'income' ? 'var(--ok)' : 'var(--danger)'};white-space:nowrap;">${row.transaction_type === 'income' ? '+' : '-'} ${formatMoney(row.amount)}</strong>
        <button class="btn btn-sm" data-edit="${row.id}">Ubah</button>
        <button class="btn btn-sm btn-danger" data-delete="${row.id}">Hapus</button>
      </div>
    </div>`).join('') : '<div class="empty-state">Belum ada transaksi pada bulan ini. Tambahkan pemasukan atau pengeluaran pertamamu.</div>';

  document.querySelectorAll('[data-edit]').forEach((button) => {
    button.onclick = () => {
      const row = rows.find((item) => String(item.id) === button.dataset.edit);
      if (row) openFinanceModal(row, load);
    };
  });
  document.querySelectorAll('[data-delete]').forEach((button) => {
    button.onclick = async () => {
      if (!await window.appConfirm('Hapus transaksi ini?')) return;
      try {
        await api.del(`/api/finance/${button.dataset.delete}`);
        window.showToast('Transaksi dihapus.');
        load();
      } catch (error) { window.showToast(error.message, 'error'); }
    };
  });
}

function openFinanceModal(initial = {}, onDone) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  const isEdit = Boolean(initial.id);
  wrap.innerHTML = `
    <div class="modal" style="max-width:520px;">
      <div class="modal-head"><h3>${isEdit ? 'Ubah Transaksi' : 'Catat Transaksi'}</h3><button class="btn btn-sm" data-close>✕</button></div>
      <form id="financeForm" class="form-grid">
        <label class="field">Jenis
          <select name="transaction_type">
            <option value="expense" ${(initial.transaction_type || 'expense') === 'expense' ? 'selected' : ''}>Pengeluaran</option>
            <option value="income" ${initial.transaction_type === 'income' ? 'selected' : ''}>Pemasukan</option>
          </select>
        </label>
        <label class="field">Jumlah (Rp) *<input name="amount" type="number" min="1" step="1" required value="${initial.amount || ''}" placeholder="50000"></label>
        <label class="field">Kategori
          <select name="category">${CATEGORIES.map((category) => `<option value="${esc(category)}" ${(initial.category || 'Lainnya') === category ? 'selected' : ''}>${esc(category)}</option>`).join('')}</select>
        </label>
        <label class="field">Tanggal *<input name="transaction_date" type="date" required value="${initial.transaction_date || todayValue()}"></label>
        <label class="field full">Keterangan *<input name="description" required value="${esc(initial.description || '')}" placeholder="Contoh: Makan siang di kantin"></label>
        <div class="modal-foot full"><button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div>
      </form>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('[data-close]').forEach((button) => button.onclick = () => wrap.remove());
  wrap.querySelector('#financeForm').onsubmit = async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    data.amount = Number(data.amount);
    try {
      if (isEdit) await api.put(`/api/finance/${initial.id}`, data);
      else await api.post('/api/finance', data);
      wrap.remove();
      window.showToast('Transaksi berhasil disimpan.');
      onDone();
    } catch (error) { window.showToast(error.message, 'error'); }
  };
}

async function load() {
  try {
    const month = document.getElementById('financeMonth').value;
    const rows = await api.get(`/api/finance?month=${encodeURIComponent(month)}`);
    renderStats(rows);
    renderRows(rows);
  } catch (error) { window.showToast(error.message, 'error'); }
}

document.getElementById('financeMonth').value = monthValue();
document.getElementById('financeMonth').onchange = load;
document.getElementById('addFinanceBtn').onclick = () => openFinanceModal({}, load);
load();

}
