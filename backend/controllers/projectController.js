const { query } = require('../../database/connection');

async function listProjects(req, res, next) {
  try {
    const [projRes, memRes, taskRes] = await Promise.all([
      query(`
        SELECT p.*, c.name AS course_name, c.color AS course_color
        FROM projects p
        LEFT JOIN courses c ON c.id = p.course_id
        ORDER BY p.deadline ASC NULLS LAST, p.id DESC
      `),
      query(`SELECT * FROM project_members ORDER BY id ASC`),
      query(`
        SELECT t.*, c.name AS course_name
        FROM tasks t
        LEFT JOIN courses c ON c.id = t.course_id
        WHERE t.project_id IS NOT NULL OR t.task_type = 'kelompok' OR t.status = 'menunggu_anggota'
        ORDER BY t.deadline ASC
      `),
    ]);

    const projects = projRes.rows.map((p) => {
      const members = memRes.rows.filter((m) => m.project_id === p.id);
      const tasks = taskRes.rows.filter((t) => t.project_id === p.id);
      const avgProgress = members.length
        ? Math.round(members.reduce((sum, m) => sum + Number(m.progress_pct || 0), 0) / members.length)
        : 0;
      return { ...p, members, tasks, avg_progress: avgProgress };
    });

    const waitingTasks = taskRes.rows.filter(
      (t) => t.status !== 'selesai' && (t.status === 'menunggu_anggota' || new Date(t.deadline) - Date.now() < 7 * 86400000)
    );

    res.json({ projects, waitingTasks });
  } catch (err) {
    next(err);
  }
}

async function createProject(req, res, next) {
  try {
    const { title, course_id = null, description = '', group_link = '', docs_link = '', deadline = null } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Nama proyek wajib diisi.' });
    const ins = await query(
      `INSERT INTO projects (title, course_id, description, group_link, docs_link, deadline)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [title.trim(), course_id || null, description, group_link, docs_link, deadline || null]
    );
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateProject(req, res, next) {
  try {
    const { title, course_id = null, description = '', group_link = '', docs_link = '', deadline = null } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Nama proyek wajib diisi.' });
    const upd = await query(
      `UPDATE projects SET title=$1, course_id=$2, description=$3, group_link=$4, docs_link=$5, deadline=$6
       WHERE id=$7 RETURNING *`,
      [title.trim(), course_id || null, description, group_link, docs_link, deadline || null, req.params.id]
    );
    if (upd.rows.length === 0) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    res.json(upd.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteProject(req, res, next) {
  try {
    const del = await query(`DELETE FROM projects WHERE id = $1 RETURNING id`, [req.params.id]);
    if (del.rows.length === 0) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    res.json({ message: 'Proyek dihapus.' });
  } catch (err) {
    next(err);
  }
}

async function addMember(req, res, next) {
  try {
    const { member_name, role_part = '', status = 'belum_mulai', internal_deadline = null, progress_note = '', progress_pct = 0 } = req.body;
    if (!member_name || !member_name.trim()) return res.status(400).json({ error: 'Nama anggota wajib diisi.' });
    const ins = await query(
      `INSERT INTO project_members (project_id, member_name, role_part, status, internal_deadline, progress_note, progress_pct)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [req.params.id, member_name.trim(), role_part, status, internal_deadline || null, progress_note, Number(progress_pct) || 0]
    );
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateMember(req, res, next) {
  try {
    const prev = await query(`SELECT * FROM project_members WHERE id = $1`, [req.params.memberId]);
    if (prev.rows.length === 0) return res.status(404).json({ error: 'Anggota tidak ditemukan.' });
    const cur = prev.rows[0];
    const { member_name, role_part, status, internal_deadline, progress_note, progress_pct } = req.body;
    const upd = await query(
      `UPDATE project_members
       SET member_name=$1, role_part=$2, status=$3, internal_deadline=$4, progress_note=$5, progress_pct=$6
       WHERE id=$7 RETURNING *`,
      [
        member_name ?? cur.member_name,
        role_part ?? cur.role_part,
        status ?? cur.status,
        internal_deadline === undefined ? cur.internal_deadline : (internal_deadline || null),
        progress_note ?? cur.progress_note,
        progress_pct === undefined ? cur.progress_pct : Math.min(100, Math.max(0, Number(progress_pct))),
        req.params.memberId,
      ]
    );
    res.json(upd.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteMember(req, res, next) {
  try {
    await query(`DELETE FROM project_members WHERE id = $1`, [req.params.memberId]);
    res.json({ message: 'Anggota dihapus.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listProjects, createProject, updateProject, deleteProject, addMember, updateMember, deleteMember };
