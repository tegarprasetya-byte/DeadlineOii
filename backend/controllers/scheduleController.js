const { query } = require('../../database/connection');

async function listSchedules(req, res, next) {
  try {
    const result = await query(`
      SELECT s.*, c.name AS course_name, c.color AS course_color,
             COALESCE((SELECT json_agg(sn ORDER BY sn.meeting_date DESC) FROM schedule_notes sn WHERE sn.schedule_id = s.id), '[]'::json) AS meeting_notes
      FROM schedules s
      JOIN courses c ON c.id = s.course_id
      ORDER BY s.day_of_week ASC, s.start_time ASC
    `);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
}

async function createSchedule(req, res, next) {
  try {
    const { course_id, day_of_week, start_time, end_time, room = '', class_code = '', lecturer = '', note = '' } = req.body;
    if (!course_id || !day_of_week || !start_time || !end_time) {
      return res.status(400).json({ error: 'Mata kuliah, hari, jam mulai, dan jam selesai wajib diisi.' });
    }
    const ins = await query(
      `INSERT INTO schedules (course_id, day_of_week, start_time, end_time, room, class_code, lecturer, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [course_id, Number(day_of_week), start_time, end_time, room, class_code, lecturer, note]
    );
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateSchedule(req, res, next) {
  try {
    const { course_id, day_of_week, start_time, end_time, room = '', class_code = '', lecturer = '', note = '' } = req.body;
    const upd = await query(
      `UPDATE schedules SET course_id=$1, day_of_week=$2, start_time=$3, end_time=$4, room=$5, class_code=$6, lecturer=$7, note=$8
       WHERE id=$9 RETURNING *`,
      [course_id, Number(day_of_week), start_time, end_time, room, class_code, lecturer, note, req.params.id]
    );
    if (upd.rows.length === 0) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
    res.json(upd.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteSchedule(req, res, next) {
  try {
    await query(`DELETE FROM schedules WHERE id = $1`, [req.params.id]);
    res.json({ message: 'Jadwal dihapus.' });
  } catch (err) {
    next(err);
  }
}

async function addScheduleNote(req, res, next) {
  try {
    const { meeting_date, note } = req.body;
    if (!meeting_date || !note || !note.trim()) {
      return res.status(400).json({ error: 'Tanggal pertemuan dan isi catatan wajib diisi.' });
    }
    const ins = await query(
      `INSERT INTO schedule_notes (schedule_id, meeting_date, note) VALUES ($1,$2,$3) RETURNING *`,
      [req.params.id, meeting_date, note.trim()]
    );
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    next(err);
  }
}

module.exports = { listSchedules, createSchedule, updateSchedule, deleteSchedule, addScheduleNote };
