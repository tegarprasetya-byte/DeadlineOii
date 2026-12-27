const VALID_TYPES = ['individu', 'kelompok', 'praktikum', 'laporan', 'kuis', 'ujian', 'proyek', 'presentasi'];
const VALID_PRIORITIES = ['rendah', 'sedang', 'tinggi'];
const VALID_STATUSES = ['belum_mulai', 'sedang_dikerjakan', 'menunggu_anggota', 'perlu_revisi', 'selesai'];

function validateCourse(req, res, next) {
  const { name } = req.body;
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Nama mata kuliah wajib diisi.' });
  }
  next();
}

function validateTask(req, res, next) {
  const { title, deadline, task_type, priority, status } = req.body;
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'Nama tugas wajib diisi.' });
  }
  if (!deadline || Number.isNaN(new Date(deadline).getTime())) {
    return res.status(400).json({ error: 'Tanggal dan jam deadline wajib diisi dengan format valid.' });
  }
  if (task_type && !VALID_TYPES.includes(task_type)) {
    return res.status(400).json({ error: 'Jenis tugas tidak valid.' });
  }
  if (priority && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: 'Prioritas tugas tidak valid.' });
  }
  if (status && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Status tugas tidak valid.' });
  }
  next();
}

function validateGrade(req, res, next) {
  const { course_id, title, score, max_score, weight } = req.body;
  if (!course_id) {
    return res.status(400).json({ error: 'Mata kuliah wajib dipilih.' });
  }
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'Nama penilaian wajib diisi.' });
  }
  if (score === undefined || score === null || score === '' || Number.isNaN(Number(score)) || Number(score) < 0) {
    return res.status(400).json({ error: 'Nilai wajib berupa angka >= 0.' });
  }
  if (max_score !== undefined && max_score !== '' && Number(max_score) <= 0) {
    return res.status(400).json({ error: 'Nilai maksimal harus lebih besar dari 0.' });
  }
  if (weight !== undefined && weight !== null && weight !== '') {
    const w = Number(weight);
    if (Number.isNaN(w) || w < 0 || w > 100) {
      return res.status(400).json({ error: 'Bobot nilai harus antara 0 sampai 100.' });
    }
  }
  next();
}

module.exports = { VALID_STATUSES, validateCourse, validateTask, validateGrade };
