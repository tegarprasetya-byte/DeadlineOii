const { query } = require('../../database/connection');

async function listNotes(req, res, next) {
  try {
    const { course_id, task_id, category, search } = req.query;
    const conds = [];
    const params = [];
    if (course_id) { params.push(Number(course_id)); conds.push(`n.course_id = $${params.length}`); }
    if (task_id) { params.push(Number(task_id)); conds.push(`n.task_id = $${params.length}`); }
    if (category) { params.push(category); conds.push(`n.category = $${params.length}`); }
    if (search) {
      params.push(`%${search}%`);
      conds.push(`(n.title ILIKE $${params.length} OR n.content ILIKE $${params.length} OR n.description ILIKE $${params.length})`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const result = await query(`
      SELECT n.*, c.name AS course_name, c.color AS course_color, t.title AS task_title
      FROM notes n
      LEFT JOIN courses c ON c.id = n.course_id
      LEFT JOIN tasks t ON t.id = n.task_id
      ${where}
      ORDER BY n.created_at DESC
    `, params);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
}

async function createNote(req, res, next) {
  try {
    const { course_id = null, task_id = null, title, category = 'catatan_kuliah', content = '', resource_url = '', resource_type = '', description = '' } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Judul catatan atau berkas wajib diisi.' });
    const ins = await query(
      `INSERT INTO notes (course_id, task_id, title, category, content, resource_url, resource_type, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [course_id || null, task_id || null, title.trim(), category, content, resource_url, resource_type, description]
    );
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateNote(req, res, next) {
  try {
    const { course_id = null, task_id = null, title, category = 'catatan_kuliah', content = '', resource_url = '', resource_type = '', description = '' } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Judul catatan wajib diisi.' });
    const upd = await query(
      `UPDATE notes SET course_id=$1, task_id=$2, title=$3, category=$4, content=$5, resource_url=$6, resource_type=$7, description=$8
       WHERE id=$9 RETURNING *`,
      [course_id || null, task_id || null, title.trim(), category, content, resource_url, resource_type, description, req.params.id]
    );
    if (upd.rows.length === 0) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });
    res.json(upd.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteNote(req, res, next) {
  try {
    await query(`DELETE FROM notes WHERE id = $1`, [req.params.id]);
    res.json({ message: 'Catatan dihapus.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listNotes, createNote, updateNote, deleteNote };
