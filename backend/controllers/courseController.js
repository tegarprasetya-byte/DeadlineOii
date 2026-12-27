const { query } = require('../../database/connection');

async function listCourses(req, res, next) {
  try {
    const result = await query(`
      SELECT c.*,
             (SELECT COUNT(*)::int FROM tasks t WHERE t.course_id = c.id AND t.status <> 'selesai') AS active_tasks,
             (SELECT COUNT(*)::int FROM notes n WHERE n.course_id = c.id) AS note_count,
             (SELECT COUNT(*)::int FROM grades g WHERE g.course_id = c.id) AS grade_count
      FROM courses c
      ORDER BY c.name ASC
    `);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
}

async function getCourseDetail(req, res, next) {
  try {
    const { id } = req.params;
    const courseRes = await query(`SELECT * FROM courses WHERE id = $1`, [id]);
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    }

    const [tasks, schedules, notes, grades] = await Promise.all([
      query(`
        SELECT t.*,
             COALESCE((SELECT json_agg(json_build_object('offset_minutes', r.offset_minutes, 'label', r.label, 'status', r.status) ORDER BY r.offset_minutes DESC)
                       FROM task_reminders r WHERE r.task_id = t.id), '[]'::json) AS reminders,
             (SELECT COUNT(*)::int FROM subtasks st WHERE st.task_id = t.id) AS subtask_total,
             (SELECT COUNT(*)::int FROM subtasks st WHERE st.task_id = t.id AND st.status = 'selesai') AS subtask_done
        FROM tasks t WHERE t.course_id = $1 ORDER BY t.deadline ASC
      `, [id]),
      query(`
        SELECT s.*, COALESCE((SELECT json_agg(sn ORDER BY sn.meeting_date DESC) FROM schedule_notes sn WHERE sn.schedule_id = s.id), '[]'::json) AS meeting_notes
        FROM schedules s WHERE s.course_id = $1 ORDER BY s.day_of_week ASC, s.start_time ASC
      `, [id]),
      query(`SELECT * FROM notes WHERE course_id = $1 ORDER BY created_at DESC`, [id]),
      query(`SELECT * FROM grades WHERE course_id = $1 ORDER BY graded_date DESC, id DESC`, [id]),
    ]);

    res.json({
      course: courseRes.rows[0],
      tasks: tasks.rows,
      schedules: schedules.rows,
      notes: notes.rows,
      grades: grades.rows,
    });
  } catch (err) {
    next(err);
  }
}

async function createCourse(req, res, next) {
  try {
    const { name, lecturer = '', class_code = '', schedule_label = '', room = '', color = '#4F46E5' } = req.body;
    const result = await query(
      `INSERT INTO courses (name, lecturer, class_code, schedule_label, room, color)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name.trim(), lecturer, class_code, schedule_label, room, color]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateCourse(req, res, next) {
  try {
    const { id } = req.params;
    const { name, lecturer = '', class_code = '', schedule_label = '', room = '', color = '#4F46E5' } = req.body;
    const result = await query(
      `UPDATE courses SET name=$1, lecturer=$2, class_code=$3, schedule_label=$4, room=$5, color=$6
       WHERE id=$7 RETURNING *`,
      [name.trim(), lecturer, class_code, schedule_label, room, color, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteCourse(req, res, next) {
  try {
    const result = await query(`DELETE FROM courses WHERE id = $1 RETURNING id`, [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Mata kuliah tidak ditemukan.' });
    res.json({ message: 'Mata kuliah berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listCourses, getCourseDetail, createCourse, updateCourse, deleteCourse };
