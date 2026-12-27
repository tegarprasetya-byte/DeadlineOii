const { query } = require('../../database/connection');

function formatOffsetLabel(minutes) {
  const m = Number(minutes);
  if (m % 1440 === 0) return `${m / 1440} hari sebelumnya`;
  if (m % 60 === 0) return `${m / 60} jam sebelumnya`;
  return `${m} menit sebelumnya`;
}

function formatShortRelative(deadlineDate) {
  const now = new Date();
  const dl = new Date(deadlineDate);
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDl = new Date(dl.getFullYear(), dl.getMonth(), dl.getDate());
  const diffDays = Math.round((startDl - startNow) / 86400000);
  const timeStr = dl.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).replace(':', '.');

  if (diffDays === 0) return `hari ini pukul ${timeStr}`;
  if (diffDays === 1) return `besok pukul ${timeStr}`;
  if (diffDays < 0) return `sudah lewat (${Math.abs(diffDays)} hari lalu, pukul ${timeStr})`;
  return `${diffDays} hari lagi pukul ${timeStr}`;
}

/**
 * Menjadwalkan ulang seluruh pengingat sebuah tugas berdasarkan deadline & status terbaru.
 * Mengembalikan daftar pengingat yang dilewati karena waktunya sudah lewat.
 */
async function syncTaskReminders(client, taskId, deadline, status, offsets = []) {
  const uniqueOffsets = [...new Set((Array.isArray(offsets) ? offsets : []).map(Number).filter((n) => Number.isFinite(n) && n > 0))];
  uniqueOffsets.sort((a, b) => b - a);
  const dlMs = new Date(deadline).getTime();

  // Pengingat yang sudah terkirim dipertahankan hanya jika offset dan waktunya masih sama
  const sent = await client.query(`SELECT id, offset_minutes, remind_at FROM task_reminders WHERE task_id = $1 AND status = 'sent'`, [taskId]);
  const kept = sent.rows.filter((r) => uniqueOffsets.includes(r.offset_minutes)
    && new Date(r.remind_at).getTime() === dlMs - r.offset_minutes * 60000);
  await client.query(`DELETE FROM task_reminders WHERE task_id = $1 AND NOT (id = ANY($2::int[]))`, [taskId, kept.map((r) => r.id)]);

  const skipped = [];
  const nowMs = Date.now();

  for (const offset of uniqueOffsets) {
    if (kept.some((r) => r.offset_minutes === offset)) continue;
    const label = formatOffsetLabel(offset);
    const remindAt = new Date(dlMs - offset * 60000);

    if (status === 'selesai') {
      await client.query(
        `INSERT INTO task_reminders (task_id, offset_minutes, label, remind_at, status)
         VALUES ($1, $2, $3, $4, 'cancelled')`,
        [taskId, offset, label, remindAt]
      );
      continue;
    }

    if (remindAt.getTime() <= nowMs) {
      await client.query(
        `INSERT INTO task_reminders (task_id, offset_minutes, label, remind_at, status)
         VALUES ($1, $2, $3, $4, 'skipped')`,
        [taskId, offset, label, remindAt]
      );
      skipped.push(`Pengingat "${label}" tidak dapat dijadwalkan karena waktunya sudah lewat.`);
    } else {
      await client.query(
        `INSERT INTO task_reminders (task_id, offset_minutes, label, remind_at, status)
         VALUES ($1, $2, $3, $4, 'scheduled')`,
        [taskId, offset, label, remindAt]
      );
    }
  }
  return skipped;
}

/**
 * Mengambil notifikasi pengingat yang sudah jatuh tempo atau belum ditutup.
 * Hook pengiriman email/push dapat ditambahkan di bagian dispatchExternalNotification().
 */
async function collectDueNotifications() {
  const dueRes = await query(`
    SELECT r.id, r.task_id, r.offset_minutes, r.label, r.remind_at, r.status, r.dismissed,
           t.title AS task_title, t.deadline, t.status AS task_status, t.notes,
           c.name AS course_name,
           (SELECT s.title FROM subtasks s WHERE s.task_id = t.id AND s.status <> 'selesai' ORDER BY s.id ASC LIMIT 1) AS next_subtask
    FROM task_reminders r
    JOIN tasks t ON t.id = r.task_id
    LEFT JOIN courses c ON c.id = t.course_id
    WHERE t.status <> 'selesai'
      AND (
        (r.status = 'scheduled' AND r.remind_at <= NOW())
        OR (r.status = 'sent' AND r.dismissed = FALSE)
      )
    ORDER BY r.remind_at ASC
  `);

  const newlySentIds = dueRes.rows.filter((row) => row.status === 'scheduled').map((row) => row.id);
  if (newlySentIds.length > 0) {
    await query(`UPDATE task_reminders SET status = 'sent', sent_at = NOW() WHERE id = ANY($1::int[])`, [newlySentIds]);
  }

  return dueRes.rows.map((row) => {
    const suffix = row.next_subtask
      ? ` Tahapan "${row.next_subtask}" belum selesai.`
      : row.notes
        ? ` Catatan: ${row.notes}`
        : '';
    return {
      id: row.id,
      task_id: row.task_id,
      title: row.task_title,
      course_name: row.course_name || 'Umum',
      label: row.label,
      remind_at: row.remind_at,
      deadline: row.deadline,
      is_new: newlySentIds.includes(row.id),
      message: `${row.task_title} tenggat ${formatShortRelative(row.deadline)}.${suffix}`,
    };
  });
}

// Placeholder siap pakai untuk integrasi email (Nodemailer/Resend) atau Web Push di masa mendatang.
async function dispatchExternalNotification(_settings, _notification) {
  return false;
}

module.exports = { formatOffsetLabel, syncTaskReminders, collectDueNotifications, dispatchExternalNotification };
