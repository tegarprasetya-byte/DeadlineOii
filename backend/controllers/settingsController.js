const { query, pool } = require('../../database/connection');
const { collectDueNotifications } = require('../utils/reminderScheduler');

async function getSettings(req, res, next) {
  try {
    await query(`INSERT INTO users_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
    const result = await query(`SELECT * FROM users_settings WHERE id = 1`);
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const {
      display_name = 'Mahasiswa Semester 4', nim = '', semester = 4, university = '',
      default_reminders = [4320, 1440], browser_notif = false, email_notif = false,
      email_address = '', theme = 'light',
    } = req.body;
    await query(`INSERT INTO users_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
    const result = await query(
      `UPDATE users_settings
       SET display_name=$1, nim=$2, semester=$3, university=$4, default_reminders=$5::jsonb,
           browser_notif=$6, email_notif=$7, email_address=$8, theme=$9, updated_at=NOW()
       WHERE id = 1 RETURNING *`,
      [display_name, nim, Number(semester) || 4, university, JSON.stringify(default_reminders), Boolean(browser_notif), Boolean(email_notif), email_address, theme === 'dark' ? 'dark' : 'light']
    );
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function getDueReminders(req, res, next) {
  try {
    const notifications = await collectDueNotifications();
    res.json(notifications);
  } catch (err) {
    next(err);
  }
}

async function dismissReminder(req, res, next) {
  try {
    await query(`UPDATE task_reminders SET dismissed = TRUE WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

async function clearSampleData(req, res, next) {
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query(`DELETE FROM tasks WHERE is_sample = TRUE`);
    await client.query(`DELETE FROM projects WHERE is_sample = TRUE`);
    await client.query(`DELETE FROM notes WHERE is_sample = TRUE`);
    await client.query(`DELETE FROM grades WHERE is_sample = TRUE`);
    await client.query('COMMIT');
    res.json({ message: 'Semua data contoh berhasil dihapus.' });
  } catch (err) {
    await client?.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client?.release();
  }
}

module.exports = { getSettings, updateSettings, getDueReminders, dismissReminder, clearSampleData };
