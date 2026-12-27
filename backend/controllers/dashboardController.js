const { query } = require('../../database/connection');

async function getDashboard(req, res, next) {
  try {
    const jsDay = new Date().getDay();
    const dayOfWeek = jsDay === 0 ? 7 : jsDay;

    const [statsRes, todaySchedRes, upcomingRes, overdueRes, notStartedRes] = await Promise.all([
      query(`
        SELECT
          COUNT(*) FILTER (WHERE status <> 'selesai')::int AS belum_selesai,
          COUNT(*) FILTER (WHERE status = 'sedang_dikerjakan')::int AS sedang_dikerjakan,
          COUNT(*) FILTER (WHERE status = 'perlu_revisi')::int AS perlu_revisi,
          COUNT(*) FILTER (WHERE status = 'selesai')::int AS selesai,
          COUNT(*) FILTER (WHERE status = 'menunggu_anggota')::int AS menunggu_anggota,
          COUNT(*) FILTER (WHERE status <> 'selesai' AND deadline < NOW())::int AS terlambat
        FROM tasks
      `),
      query(`
        SELECT s.*, c.name AS course_name, c.color AS course_color
        FROM schedules s
        JOIN courses c ON c.id = s.course_id
        WHERE s.day_of_week = $1
        ORDER BY s.start_time ASC
      `, [dayOfWeek]),
      query(`
        SELECT t.*, c.name AS course_name, c.color AS course_color,
               COALESCE((SELECT json_agg(json_build_object('offset_minutes', r.offset_minutes, 'label', r.label, 'status', r.status, 'remind_at', r.remind_at) ORDER BY r.offset_minutes DESC)
                         FROM task_reminders r WHERE r.task_id = t.id), '[]'::json) AS reminders,
               (SELECT COUNT(*)::int FROM subtasks st WHERE st.task_id = t.id) AS subtask_total,
               (SELECT COUNT(*)::int FROM subtasks st WHERE st.task_id = t.id AND st.status = 'selesai') AS subtask_done
        FROM tasks t
        LEFT JOIN courses c ON c.id = t.course_id
        WHERE t.status <> 'selesai' AND t.deadline >= NOW()
        ORDER BY t.deadline ASC
        LIMIT 6
      `),
      query(`
        SELECT t.*, c.name AS course_name, c.color AS course_color,
             COALESCE((SELECT json_agg(json_build_object('offset_minutes', r.offset_minutes, 'label', r.label, 'status', r.status) ORDER BY r.offset_minutes DESC)
                       FROM task_reminders r WHERE r.task_id = t.id), '[]'::json) AS reminders,
             (SELECT COUNT(*)::int FROM subtasks st WHERE st.task_id = t.id) AS subtask_total,
             (SELECT COUNT(*)::int FROM subtasks st WHERE st.task_id = t.id AND st.status = 'selesai') AS subtask_done
        FROM tasks t
        LEFT JOIN courses c ON c.id = t.course_id
        WHERE t.status <> 'selesai' AND t.deadline < NOW()
        ORDER BY t.deadline ASC
      `),
      query(`
        SELECT t.*, c.name AS course_name, c.color AS course_color
        FROM tasks t
        LEFT JOIN courses c ON c.id = t.course_id
        WHERE t.status = 'belum_mulai'
        ORDER BY t.deadline ASC
        LIMIT 5
      `),
    ]);

    res.json({
      stats: statsRes.rows[0],
      todayDayOfWeek: dayOfWeek,
      todaySchedules: todaySchedRes.rows,
      upcomingTasks: upcomingRes.rows,
      overdueTasks: overdueRes.rows,
      notStartedTasks: notStartedRes.rows,
    });
  } catch (err) {
    next(err);
  }
}

async function globalSearch(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ tasks: [], courses: [], notes: [], projects: [] });
    const pattern = `%${q}%`;

    const [tasks, courses, notes, projects] = await Promise.all([
      query(`SELECT id, title, deadline, status, priority FROM tasks WHERE title ILIKE $1 OR description ILIKE $1 OR notes ILIKE $1 ORDER BY deadline ASC LIMIT 8`, [pattern]),
      query(`SELECT id, name, lecturer, class_code, color FROM courses WHERE name ILIKE $1 OR lecturer ILIKE $1 LIMIT 6`, [pattern]),
      query(`SELECT id, title, category, course_id FROM notes WHERE title ILIKE $1 OR content ILIKE $1 OR description ILIKE $1 LIMIT 6`, [pattern]),
      query(`SELECT id, title, description FROM projects WHERE title ILIKE $1 OR description ILIKE $1 LIMIT 6`, [pattern]),
    ]);

    res.json({
      tasks: tasks.rows,
      courses: courses.rows,
      notes: notes.rows,
      projects: projects.rows,
    });
  } catch (err) {
    next(err);
  }
}

async function getCalendar(req, res, next) {
  try {
    const [schedules, tasks, reminders] = await Promise.all([
      query(`
        SELECT s.*, c.name AS course_name, c.color AS course_color,
               COALESCE((SELECT json_agg(sn ORDER BY sn.meeting_date DESC) FROM schedule_notes sn WHERE sn.schedule_id = s.id), '[]'::json) AS meeting_notes
        FROM schedules s
        JOIN courses c ON c.id = s.course_id
        ORDER BY s.day_of_week ASC, s.start_time ASC
      `),
      query(`
        SELECT t.id, t.title, t.task_type, t.deadline, t.status, t.priority, t.course_id,
               c.name AS course_name, COALESCE(c.color, '#4F46E5') AS course_color
        FROM tasks t
        LEFT JOIN courses c ON c.id = t.course_id
        ORDER BY t.deadline ASC
      `),
      query(`
        SELECT r.id, r.task_id, r.label, r.remind_at, r.status,
               t.title AS task_title, t.status AS task_status, COALESCE(c.color, '#64748B') AS course_color
        FROM task_reminders r
        JOIN tasks t ON t.id = r.task_id
        LEFT JOIN courses c ON c.id = t.course_id
        WHERE r.status IN ('scheduled', 'sent') AND t.status <> 'selesai'
        ORDER BY r.remind_at ASC
      `),
    ]);

    res.json({ schedules: schedules.rows, tasks: tasks.rows, reminders: reminders.rows });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboard, globalSearch, getCalendar };
