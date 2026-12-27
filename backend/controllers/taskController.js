const { query, pool } = require('../../database/connection');
const { syncTaskReminders } = require('../utils/reminderScheduler');
const { VALID_STATUSES } = require('../middleware/validator');

const TASK_TEMPLATES = {
  laporan: {
    subtasks: ['Riset & kumpulkan referensi', 'Susun kerangka laporan', 'Tulis isi & analisis', 'Buat kesimpulan & cek format', 'Finalisasi PDF & unggah'],
    equipments: [],
  },
  presentasi: {
    subtasks: ['Rangkum poin materi', 'Desain slide presentasi', 'Bagi giliran bicara', 'Latihan presentasi & cek waktu'],
    equipments: ['Laptop & charger', 'Adaptor HDMI / Type-C', 'Pointer presentasi'],
  },
  praktikum: {
    subtasks: ['Baca modul praktikum', 'Siapkan lingkungan & kode', 'Jalankan percobaan & dokumentasi', 'Susun laporan praktikum'],
    equipments: ['Laptop & charger', 'Modul praktikum / catatan', 'Kartu mahasiswa'],
  },
  proyek_kelompok: {
    subtasks: ['Tentukan pembagian peran anggota', 'Buat diagram / desain arsitektur', 'Implementasi fitur utama', 'Integrasi & pengujian bersama', 'Susun laporan & demo'],
    equipments: ['Laptop & charger', 'Link dokumen bersama'],
  },
};

const TASK_SELECT = `
  SELECT t.*, c.name AS course_name, c.color AS course_color, p.title AS project_title,
    COALESCE((SELECT json_agg(json_build_object('id', r.id, 'offset_minutes', r.offset_minutes, 'label', r.label, 'remind_at', r.remind_at, 'status', r.status) ORDER BY r.offset_minutes DESC)
              FROM task_reminders r WHERE r.task_id = t.id), '[]'::json) AS reminders,
    (SELECT COUNT(*)::int FROM subtasks st WHERE st.task_id = t.id) AS subtask_total,
    (SELECT COUNT(*)::int FROM subtasks st WHERE st.task_id = t.id AND st.status = 'selesai') AS subtask_done
  FROM tasks t
  LEFT JOIN courses c ON c.id = t.course_id
  LEFT JOIN projects p ON p.id = t.project_id
`;

async function listTasks(req, res, next) {
  try {
    const { search, course_id, status, priority, task_type, view, sort } = req.query;
    const conds = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      conds.push(`(t.title ILIKE $${params.length} OR t.description ILIKE $${params.length} OR t.notes ILIKE $${params.length})`);
    }
    if (course_id) {
      params.push(Number(course_id));
      conds.push(`t.course_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conds.push(`t.status = $${params.length}`);
    }
    if (priority) {
      params.push(priority);
      conds.push(`t.priority = $${params.length}`);
    }
    if (task_type) {
      params.push(task_type);
      conds.push(`t.task_type = $${params.length}`);
    }

    if (view === 'kelompok') conds.push(`(t.task_type = 'kelompok' OR t.project_id IS NOT NULL OR t.status = 'menunggu_anggota')`);
    if (view === 'terlambat') conds.push(`(t.status <> 'selesai' AND t.deadline < NOW())`);
    if (view === 'selesai') conds.push(`t.status = 'selesai'`);
    if (view === 'aktif') conds.push(`t.status <> 'selesai'`);

    const whereClause = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    let orderBy = 'ORDER BY (t.status = \'selesai\') ASC, t.deadline ASC';
    if (sort === 'priority') {
      orderBy = `ORDER BY CASE t.priority WHEN 'tinggi' THEN 1 WHEN 'sedang' THEN 2 ELSE 3 END ASC, t.deadline ASC`;
    } else if (sort === 'newest') {
      orderBy = 'ORDER BY t.created_at DESC';
    } else if (sort === 'course') {
      orderBy = 'ORDER BY c.name ASC NULLS LAST, t.deadline ASC';
    }

    const result = await query(`${TASK_SELECT} ${whereClause} ${orderBy}`, params);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
}

async function getTaskDetail(req, res, next) {
  try {
    const { id } = req.params;
    const taskRes = await query(`${TASK_SELECT} WHERE t.id = $1`, [id]);
    if (taskRes.rows.length === 0) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });

    const [subtasks, equipments, history, notes] = await Promise.all([
      query(`SELECT * FROM subtasks WHERE task_id = $1 ORDER BY id ASC`, [id]),
      query(`SELECT * FROM task_equipments WHERE task_id = $1 ORDER BY id ASC`, [id]),
      query(`SELECT * FROM task_history WHERE task_id = $1 ORDER BY created_at DESC`, [id]),
      query(`SELECT * FROM notes WHERE task_id = $1 ORDER BY created_at DESC`, [id]),
    ]);

    res.json({
      task: taskRes.rows[0],
      subtasks: subtasks.rows,
      equipments: equipments.rows,
      history: history.rows,
      notes: notes.rows,
    });
  } catch (err) {
    next(err);
  }
}

async function createTask(req, res, next) {
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const {
      course_id = null, project_id = null, title, description = '',
      task_type = 'individu', deadline, priority = 'sedang', status = 'belum_mulai',
      estimated_minutes = 60, notes = '', attachment_url = '', attachment_label = '',
      reminder_offsets = [], template = '',
    } = req.body;

    const ins = await client.query(
      `INSERT INTO tasks (course_id, project_id, title, description, task_type, deadline, priority, status, estimated_minutes, notes, attachment_url, attachment_label)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [course_id || null, project_id || null, title.trim(), description, task_type, deadline, priority, status, Number(estimated_minutes) || 60, notes, attachment_url, attachment_label]
    );
    const task = ins.rows[0];

    const skippedReminders = await syncTaskReminders(client, task.id, task.deadline, task.status, reminder_offsets);

    if (template && TASK_TEMPLATES[template]) {
      for (const st of TASK_TEMPLATES[template].subtasks) {
        await client.query(`INSERT INTO subtasks (task_id, title, assignee) VALUES ($1, $2, 'Saya')`, [task.id, st]);
      }
      for (const eq of TASK_TEMPLATES[template].equipments) {
        await client.query(`INSERT INTO task_equipments (task_id, item_name) VALUES ($1, $2)`, [task.id, eq]);
      }
    }

    await client.query(
      `INSERT INTO task_history (task_id, change_type, summary) VALUES ($1, 'dibuat', $2)`,
      [task.id, template ? `Tugas dibuat menggunakan template ${template.replace('_', ' ')}.` : 'Tugas baru dibuat.']
    );

    await client.query('COMMIT');
    res.status(201).json({ task, skippedReminders });
  } catch (err) {
    await client?.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client?.release();
  }
}

async function updateTask(req, res, next) {
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const { id } = req.params;
    const prevRes = await client.query(`SELECT * FROM tasks WHERE id = $1`, [id]);
    if (prevRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
    }
    const prev = prevRes.rows[0];

    const {
      course_id = null, project_id = null, title, description = '',
      task_type = 'individu', deadline, priority = 'sedang', status = 'belum_mulai',
      estimated_minutes = 60, notes = '', attachment_url = '', attachment_label = '',
      reminder_offsets,
    } = req.body;

    const upd = await client.query(
      `UPDATE tasks
       SET course_id=$1, project_id=$2, title=$3, description=$4, task_type=$5, deadline=$6,
           priority=$7, status=$8, estimated_minutes=$9, notes=$10, attachment_url=$11,
           attachment_label=$12, updated_at=NOW()
       WHERE id=$13 RETURNING *`,
      [course_id || null, project_id || null, title.trim(), description, task_type, deadline, priority, status, Number(estimated_minutes) || 60, notes, attachment_url, attachment_label, id]
    );
    const task = upd.rows[0];

    // Catat riwayat perubahan penting
    const logs = [];
    if (new Date(prev.deadline).getTime() !== new Date(task.deadline).getTime()) {
      logs.push(['deadline', `Deadline diubah ke ${new Date(task.deadline).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}.`]);
    }
    if (prev.description !== task.description) logs.push(['instruksi', 'Deskripsi / instruksi dosen diperbarui.']);
    if (prev.status !== task.status) logs.push(['status', `Status berubah dari ${prev.status.replace('_', ' ')} menjadi ${task.status.replace('_', ' ')}.`]);
    for (const [type, summary] of logs) {
      await client.query(`INSERT INTO task_history (task_id, change_type, summary) VALUES ($1, $2, $3)`, [id, type, summary]);
    }

    // Jika pengingat tidak dikirim ulang, pertahankan offset lama dan sesuaikan ke deadline baru
    let offsetsToUse = reminder_offsets;
    if (!Array.isArray(offsetsToUse)) {
      const oldRem = await client.query(`SELECT DISTINCT offset_minutes FROM task_reminders WHERE task_id = $1`, [id]);
      offsetsToUse = oldRem.rows.map((r) => r.offset_minutes);
    }
    const skippedReminders = await syncTaskReminders(client, id, task.deadline, task.status, offsetsToUse);

    await client.query('COMMIT');
    res.json({ task, skippedReminders });
  } catch (err) {
    await client?.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client?.release();
  }
}

async function patchTaskStatus(req, res, next) {
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const { id } = req.params;
    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Status tidak valid.' });
    }
    const upd = await client.query(`UPDATE tasks SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *`, [status, id]);
    if (upd.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
    }
    const task = upd.rows[0];
    const oldRem = await client.query(`SELECT DISTINCT offset_minutes FROM task_reminders WHERE task_id = $1`, [id]);
    await syncTaskReminders(client, id, task.deadline, status, oldRem.rows.map((r) => r.offset_minutes));
    await client.query(`INSERT INTO task_history (task_id, change_type, summary) VALUES ($1, 'status', $2)`, [id, `Status diubah menjadi ${status.replace('_', ' ')}.`]);

    await client.query('COMMIT');
    res.json(task);
  } catch (err) {
    await client?.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client?.release();
  }
}

async function deleteTask(req, res, next) {
  try {
    const result = await query(`DELETE FROM tasks WHERE id = $1 RETURNING id`, [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
    res.json({ message: 'Tugas berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
}

// Subtugas & tahapan
async function addSubtask(req, res, next) {
  try {
    const { title, assignee = 'Saya', status = 'belum_mulai', internal_deadline = null } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Nama subtugas wajib diisi.' });
    const ins = await query(
      `INSERT INTO subtasks (task_id, title, assignee, status, internal_deadline) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.params.id, title.trim(), assignee || 'Saya', status, internal_deadline || null]
    );
    await query(`INSERT INTO task_history (task_id, change_type, summary) VALUES ($1, 'pembagian', $2)`, [req.params.id, `Subtugas "${title.trim()}" ditambahkan untuk ${assignee || 'Saya'}.`]);
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateSubtask(req, res, next) {
  try {
    const { title, assignee, status, internal_deadline } = req.body;
    const prev = await query(`SELECT * FROM subtasks WHERE id = $1`, [req.params.subId]);
    if (prev.rows.length === 0) return res.status(404).json({ error: 'Subtugas tidak ditemukan.' });
    const cur = prev.rows[0];
    const upd = await query(
      `UPDATE subtasks SET title=$1, assignee=$2, status=$3, internal_deadline=$4 WHERE id=$5 RETURNING *`,
      [title ?? cur.title, assignee ?? cur.assignee, status ?? cur.status, internal_deadline === undefined ? cur.internal_deadline : (internal_deadline || null), req.params.subId]
    );
    if (assignee && assignee !== cur.assignee) {
      await query(`INSERT INTO task_history (task_id, change_type, summary) VALUES ($1, 'pembagian', $2)`, [cur.task_id, `Penanggung jawab "${cur.title}" diubah ke ${assignee}.`]);
    }
    res.json(upd.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteSubtask(req, res, next) {
  try {
    const del = await query(`DELETE FROM subtasks WHERE id = $1 RETURNING id`, [req.params.subId]);
    if (del.rows.length === 0) return res.status(404).json({ error: 'Subtugas tidak ditemukan.' });
    res.json({ message: 'Subtugas dihapus.' });
  } catch (err) {
    next(err);
  }
}

// Daftar perlengkapan
async function addEquipment(req, res, next) {
  try {
    const { item_name } = req.body;
    if (!item_name || !item_name.trim()) return res.status(400).json({ error: 'Nama perlengkapan wajib diisi.' });
    const ins = await query(`INSERT INTO task_equipments (task_id, item_name) VALUES ($1, $2) RETURNING *`, [req.params.id, item_name.trim()]);
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function toggleEquipment(req, res, next) {
  try {
    const upd = await query(
      `UPDATE task_equipments SET is_checked = NOT is_checked WHERE id = $1 RETURNING *`,
      [req.params.eqId]
    );
    if (upd.rows.length === 0) return res.status(404).json({ error: 'Item tidak ditemukan.' });
    res.json(upd.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteEquipment(req, res, next) {
  try {
    await query(`DELETE FROM task_equipments WHERE id = $1`, [req.params.eqId]);
    res.json({ message: 'Item dihapus.' });
  } catch (err) {
    next(err);
  }
}

async function exportTasks(req, res, next) {
  try {
    const format = req.query.format || 'csv';
    const result = await query(`
      SELECT t.title, COALESCE(c.name, 'Umum') AS course_name, t.task_type, t.deadline, t.priority, t.status, t.notes
      FROM tasks t
      LEFT JOIN courses c ON c.id = t.course_id
      ORDER BY t.deadline ASC
    `);

    if (format === 'json') {
      res.setHeader('Content-Disposition', 'attachment; filename="deadlineoii-tugas.json"');
      return res.json(result.rows);
    }

    const escCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = ['Judul Tugas', 'Mata Kuliah', 'Jenis', 'Deadline', 'Prioritas', 'Status', 'Catatan'].join(',');
    const lines = result.rows.map((r) =>
      [r.title, r.course_name, r.task_type, new Date(r.deadline).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }), r.priority, r.status, r.notes]
        .map(escCsv).join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="deadlineoii-tugas.csv"');
    res.send('\uFEFF' + [header, ...lines].join('\n'));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listTasks, getTaskDetail, createTask, updateTask, patchTaskStatus, deleteTask,
  addSubtask, updateSubtask, deleteSubtask,
  addEquipment, toggleEquipment, deleteEquipment, exportTasks,
};
