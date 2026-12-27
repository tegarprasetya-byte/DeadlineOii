const { query } = require('../../database/connection');

async function listGrades(req, res, next) {
  try {
    const [coursesRes, gradesRes] = await Promise.all([
      query(`SELECT * FROM courses ORDER BY name ASC`),
      query(`
        SELECT g.*, c.name AS course_name, c.color AS course_color
        FROM grades g
        JOIN courses c ON c.id = g.course_id
        ORDER BY g.graded_date DESC, g.id DESC
      `),
    ]);

    const grouped = coursesRes.rows.map((course) => {
      const items = gradesRes.rows.filter((g) => g.course_id === course.id);
      const rawAvg = items.length
        ? Number((items.reduce((acc, i) => acc + (Number(i.score) / Number(i.max_score)) * 100, 0) / items.length).toFixed(2))
        : null;
      const allWeighted = items.length > 0 && items.every((i) => i.weight !== null && Number(i.weight) > 0);
      const totalWeight = Number(items.reduce((acc, i) => acc + Number(i.weight || 0), 0).toFixed(2));

      let finalScore = null;
      let finalReason = 'Belum ada nilai yang dimasukkan.';
      if (items.length > 0 && !allWeighted) {
        finalReason = 'Nilai akhir belum dihitung karena ada komponen yang bobotnya belum diatur.';
      } else if (items.length > 0 && Math.abs(totalWeight - 100) >= 0.01) {
        finalReason = `Nilai akhir belum dihitung karena total bobot baru ${totalWeight}% (wajib tepat 100%).`;
      } else if (items.length > 0) {
        finalScore = Number(
          items.reduce((acc, i) => acc + (Number(i.score) / Number(i.max_score)) * Number(i.weight), 0).toFixed(2)
        );
        finalReason = 'Bobot lengkap 100%.';
      }

      return { course, items, rawAvg, totalWeight, finalScore, finalReason };
    });

    res.json({ grouped, allGrades: gradesRes.rows });
  } catch (err) {
    next(err);
  }
}

async function createGrade(req, res, next) {
  try {
    const { course_id, task_id = null, title, category = 'tugas', score, max_score = 100, weight = null, graded_date = null, note = '' } = req.body;
    const ins = await query(
      `INSERT INTO grades (course_id, task_id, title, category, score, max_score, weight, graded_date, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9) RETURNING *`,
      [course_id, task_id || null, title.trim(), category, Number(score), Number(max_score) || 100, weight === '' || weight === null ? null : Number(weight), graded_date || null, note]
    );
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateGrade(req, res, next) {
  try {
    const { course_id, task_id = null, title, category = 'tugas', score, max_score = 100, weight = null, graded_date = null, note = '' } = req.body;
    const upd = await query(
      `UPDATE grades SET course_id=$1, task_id=$2, title=$3, category=$4, score=$5, max_score=$6, weight=$7, graded_date=COALESCE($8::date, graded_date), note=$9
       WHERE id=$10 RETURNING *`,
      [course_id, task_id || null, title.trim(), category, Number(score), Number(max_score) || 100, weight === '' || weight === null ? null : Number(weight), graded_date || null, note, req.params.id]
    );
    if (upd.rows.length === 0) return res.status(404).json({ error: 'Nilai tidak ditemukan.' });
    res.json(upd.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteGrade(req, res, next) {
  try {
    await query(`DELETE FROM grades WHERE id = $1`, [req.params.id]);
    res.json({ message: 'Nilai dihapus.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listGrades, createGrade, updateGrade, deleteGrade };
