const SUPABASE_URL = 'https://phxcpslspoybulpqftmd.supabase.co';
const SUPABASE_KEY = 'sb_publishable_bwS-rQo7vqBnK5np0QROcw_8N5QT0mu';
const SESSION_KEY = 'deadlineoii_supabase_session';
const PUSH_API_URL = 'https://deadlineoii-push.tegarsnpmb.workers.dev';
const TASK_ATTACHMENT_BUCKET = 'task-attachments';
const TASK_ATTACHMENT_MAX_BYTES = 20 * 1024 * 1024;
const TASK_ATTACHMENT_TYPES = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (_) { return null; }
}

export async function uploadTaskAttachment(file) {
  if (!file) return null;
  const session = getSession();
  if (!session?.user?.id || !session?.access_token) throw new Error('Sesi login sudah berakhir. Silakan login lagi.');
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  if (!TASK_ATTACHMENT_TYPES.has(file.type) && !new Set(['pdf', 'ppt', 'pptx']).has(extension)) {
    throw new Error('Lampiran hanya boleh berupa PDF, PPT, atau PPTX.');
  }
  if (file.size > TASK_ATTACHMENT_MAX_BYTES) throw new Error('Ukuran lampiran maksimal 20 MB.');

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${session.user.id}/${crypto.randomUUID()}-${safeName}`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${TASK_ATTACHMENT_BUCKET}/${path}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': file.type || 'application/octet-stream',
      'x-upsert': 'false',
    },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.error || `Upload lampiran gagal (${res.status}).`);
  return { path, name: file.name, url: `${SUPABASE_URL}/storage/v1/object/public/${TASK_ATTACHMENT_BUCKET}/${path}` };
}

function urlBase64ToUint8Array(value) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

export async function enablePushNotifications(registration) {
  const session = getSession();
  if (!session?.user?.id || !registration?.pushManager) throw new Error('Push notification belum didukung browser ini.');
  const keyRes = await fetch(`${PUSH_API_URL}/vapid-public-key`);
  if (!keyRes.ok) throw new Error(`Server notifikasi tidak dapat dihubungi (${keyRes.status}).`);
  const { publicKey } = await keyRes.json();
  if (!publicKey) throw new Error('Kunci notifikasi belum tersedia.');
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
  const reminders = await supabaseRequest('task_reminders?select=id,remind_at,label,tasks(title)&status=in.(scheduled,sent)');
  const res = await fetch(`${PUSH_API_URL}/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: session.user.id, subscription, reminders: reminders.map((item) => ({ id: item.id, remind_at: item.remind_at, label: item.label, task_title: item.tasks?.title || 'Tugas' })) }),
  });
  if (!res.ok) throw new Error(`Pendaftaran notifikasi gagal (${res.status}).`);
  return subscription;
}

export async function syncPushReminders() {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  const session = getSession();
  if (!subscription || !session?.user?.id) return;
  const reminders = await supabaseRequest('task_reminders?select=id,remind_at,label,tasks(title)&status=in.(scheduled,sent)');
  await fetch(`${PUSH_API_URL}/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: session.user.id, subscription, reminders: reminders.map((item) => ({ id: item.id, remind_at: item.remind_at, label: item.label, task_title: item.tasks?.title || 'Tugas' })) }),
  });
}

function saveSession(session) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

async function authRequest(path, body) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.msg || data.error_description || data.message || 'Autentikasi gagal.');
  return data;
}

async function refreshSession() {
  const current = getSession();
  if (!current?.refresh_token) return null;
  try {
    const next = await authRequest('token?grant_type=refresh_token', { refresh_token: current.refresh_token });
    saveSession(next);
    return next;
  } catch (_) {
    saveSession(null);
    return null;
  }
}

export const auth = {
  signIn: async (email, password) => {
    const session = await authRequest('token?grant_type=password', { email, password });
    saveSession(session);
    return session;
  },
  signUp: async (email, password) => {
    const session = await authRequest('signup', { email, password });
    if (session.access_token) saveSession(session);
    return session;
  },
  signOut: () => saveSession(null),
};

async function supabaseRequest(path, options = {}) {
  const { _retried, ...fetchOptions } = options;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...fetchOptions,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${getSession()?.access_token || SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      ...(fetchOptions.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !_retried && getSession()?.refresh_token) {
    const refreshed = await refreshSession();
    if (refreshed?.access_token) return supabaseRequest(path, { ...fetchOptions, _retried: true });
  }
  if (res.status === 401) {
    saveSession(null);
    window.dispatchEvent(new CustomEvent('deadlineoii:session-expired'));
  }
  if (!res.ok) throw new Error(data.message || data.error || `Supabase gagal (${res.status})`);
  return data;
}

function mapTask(row) {
  return {
    ...row,
    course_name: row.courses?.name || '',
    course_color: row.courses?.color || '#4F46E5',
    project_title: row.projects?.title || '',
    courses: undefined,
    projects: undefined,
    reminders: row.reminders || [],
    subtask_total: row.subtask_total || 0,
    subtask_done: row.subtask_done || 0,
  };
}

function taskFilters(query) {
  const filters = [];
  const view = query.get('view');
  if (view === 'aktif') filters.push('status=neq.selesai');
  if (view === 'kelompok') filters.push('task_type=eq.kelompok');
  if (view === 'terlambat') filters.push(`deadline=lt.${encodeURIComponent(new Date().toISOString())}`);
  if (view === 'selesai') filters.push('status=eq.selesai');
  if (query.get('course_id')) filters.push(`course_id=eq.${encodeURIComponent(query.get('course_id'))}`);
  if (query.get('priority')) filters.push(`priority=eq.${encodeURIComponent(query.get('priority'))}`);
  const search = query.get('search');
  if (search) {
    const safe = search.replace(/[(),]/g, ' ');
    filters.push(`or=(title.ilike.*${encodeURIComponent(safe)}*,description.ilike.*${encodeURIComponent(safe)}*,notes.ilike.*${encodeURIComponent(safe)}*)`);
  }
  return filters;
}

async function taskRequest(method, path, body) {
  const parsed = new URL(path, window.location.origin);
  const route = parsed.pathname.replace(/^\/api/, '');
  const [resource, id, action] = route.split('/').filter(Boolean);
  if (resource !== 'tasks') return null;

  if (method === 'GET' && !id) {
    const query = parsed.searchParams;
    const filters = taskFilters(query);
    const sort = query.get('sort') === 'newest' ? 'created_at.desc' : 'deadline.asc';
    const suffix = [
      'select=*,courses(name,color),projects(title)',
      ...filters,
      `order=${sort}`,
    ].join('&');
    const rows = await supabaseRequest(`tasks?${suffix}`);
    return rows.map(mapTask);
  }

  if (method === 'GET' && id) {
    const rows = await supabaseRequest(`tasks?id=eq.${encodeURIComponent(id)}&select=*,courses(name,color),projects(title)`);
    if (!rows.length) throw new Error('Tugas tidak ditemukan.');
    return mapTask(rows[0]);
  }

  if (method === 'POST') {
    const payload = { ...body, course_id: body.course_id || null, project_id: body.project_id || null, is_sample: false };
    delete payload.reminder_offsets;
    delete payload.template;
    const rows = await supabaseRequest('tasks', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) });
    const task = rows[0];
    if (body.reminder_offsets?.length) {
      const reminders = body.reminder_offsets.map((offset) => ({
        task_id: task.id,
        offset_minutes: Number(offset),
        label: Number(offset) % 1440 === 0 ? `H-${Number(offset) / 1440}` : `-${offset} menit`,
        remind_at: new Date(new Date(task.deadline).getTime() - Number(offset) * 60000).toISOString(),
      }));
      await supabaseRequest('task_reminders', { method: 'POST', body: JSON.stringify(reminders) });
    }
    await supabaseRequest('task_history', { method: 'POST', body: JSON.stringify({ task_id: task.id, change_type: 'dibuat', summary: `Tugas "${task.title}" dibuat.` }) });
    syncPushReminders().catch(() => {});
    return { task: mapTask(task), skippedReminders: [] };
  }

  if (method === 'PATCH' && action === 'status') {
    const rows = await supabaseRequest(`tasks?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: body.status, updated_at: new Date().toISOString() }) });
    if (!rows.length) throw new Error('Tugas tidak ditemukan.');
    return mapTask(rows[0]);
  }

  if (method === 'PUT' && id) {
    const payload = { ...body, course_id: body.course_id || null, project_id: body.project_id || null, updated_at: new Date().toISOString() };
    delete payload.reminder_offsets;
    delete payload.template;
    const rows = await supabaseRequest(`tasks?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) });
    if (!rows.length) throw new Error('Tugas tidak ditemukan.');
    syncPushReminders().catch(() => {});
    return { task: mapTask(rows[0]), skippedReminders: [] };
  }

  if (method === 'DELETE' && id) {
    await supabaseRequest(`tasks?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    return { message: 'Tugas berhasil dihapus.' };
  }
  return null;
}

async function savingsRequest(method, path, body) {
  const parsed = new URL(path, window.location.origin);
  const parts = parsed.pathname.split('/').filter(Boolean);
  const id = parts[2];
  if (method === 'GET' && !id) return supabaseRequest('savings_goals?select=*&order=created_at.desc');
  if (method === 'POST') {
    const payload = {
      name: String(body.name || '').trim(),
      target_amount: Number(body.target_amount),
      saved_amount: Number(body.saved_amount || 0),
      target_date: body.target_date || null,
      note: String(body.note || '').trim(),
    };
    if (!payload.name || !Number.isFinite(payload.target_amount) || payload.target_amount <= 0) throw new Error('Nama target dan nominal target wajib diisi.');
    if (payload.saved_amount < 0 || payload.saved_amount > payload.target_amount) throw new Error('Nominal terkumpul tidak valid.');
    return (await supabaseRequest('savings_goals', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) }))[0];
  }
  if (method === 'PUT' && id) {
    const payload = { ...body, target_amount: Number(body.target_amount), saved_amount: Number(body.saved_amount), updated_at: new Date().toISOString() };
    const rows = await supabaseRequest(`savings_goals?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) });
    if (!rows.length) throw new Error('Target tabungan tidak ditemukan.');
    return rows[0];
  }
  if (method === 'DELETE' && id) {
    await supabaseRequest(`savings_goals?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    return { message: 'Target tabungan dihapus.' };
  }
  return null;
}

async function financeRequest(method, path, body) {
  const parsed = new URL(path, window.location.origin);
  const parts = parsed.pathname.split('/').filter(Boolean);
  const id = parts[2];
  const month = parsed.searchParams.get('month') || new Date().toISOString().slice(0, 7);
  const [year, monthNumber] = month.split('-').map(Number);
  const from = `${month}-01`;
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);

  if (method === 'GET' && !id) {
    return supabaseRequest(`finance_transactions?select=*&transaction_date=gte.${from}&transaction_date=lt.${next}&order=transaction_date.desc,created_at.desc`);
  }
  if (method === 'POST') {
    const payload = {
      transaction_type: body.transaction_type,
      amount: Number(body.amount),
      category: body.category || 'Lainnya',
      description: String(body.description || '').trim(),
      transaction_date: body.transaction_date || new Date().toISOString().slice(0, 10),
    };
    if (!payload.description || !Number.isFinite(payload.amount) || payload.amount <= 0) throw new Error('Jumlah dan keterangan transaksi wajib diisi.');
    return (await supabaseRequest('finance_transactions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) }))[0];
  }
  if (method === 'PUT' && id) {
    const payload = { ...body, amount: Number(body.amount), updated_at: new Date().toISOString() };
    const rows = await supabaseRequest(`finance_transactions?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) });
    if (!rows.length) throw new Error('Transaksi tidak ditemukan.');
    return rows[0];
  }
  if (method === 'DELETE' && id) {
    await supabaseRequest(`finance_transactions?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    return { message: 'Transaksi dihapus.' };
  }
  return null;
}

async function request(method, path, body) {
  if (method !== 'GET' && !getSession()?.access_token) throw new Error('Silakan login untuk mengubah data.');
  if (path.startsWith('/api/savings')) {
    const direct = await savingsRequest(method, path, body);
    if (direct !== null) return direct;
  }
  if (path.startsWith('/api/finance')) {
    const direct = await financeRequest(method, path, body);
    if (direct !== null) return direct;
  }

  if (path.startsWith('/api/tasks')) {
    const direct = await taskRequest(method, path, body);
    if (direct !== null) return direct;
  }

  if (method === 'GET' && path === '/api/courses') {
    return supabaseRequest('courses?select=*&order=name.asc');
  }
  if (method === 'GET' && path === '/api/projects') {
    return { projects: await supabaseRequest('projects?select=*&order=deadline.asc'), waitingTasks: [] };
  }
  if (method === 'GET' && path === '/api/dashboard') {
    const now = new Date().toISOString();
    const dayOfWeek = new Date().getDay() || 7;
    const [tasks, schedules, upcoming, overdue, notStarted] = await Promise.all([
      supabaseRequest('tasks?select=status,deadline'),
      supabaseRequest(`schedules?select=*,courses(name,color)&day_of_week=eq.${dayOfWeek}&order=start_time.asc`),
      supabaseRequest(`tasks?select=*,courses(name,color),projects(title)&status=neq.selesai&deadline=gte.${encodeURIComponent(now)}&order=deadline.asc&limit=6`),
      supabaseRequest(`tasks?select=*,courses(name,color),projects(title)&status=neq.selesai&deadline=lt.${encodeURIComponent(now)}&order=deadline.asc`),
      supabaseRequest('tasks?select=*,courses(name,color),projects(title)&status=eq.belum_mulai&order=deadline.asc&limit=5'),
    ]);
    const stats = tasks.reduce((acc, task) => {
      acc.belum_selesai += task.status !== 'selesai' ? 1 : 0;
      acc.sedang_dikerjakan += task.status === 'sedang_dikerjakan' ? 1 : 0;
      acc.perlu_revisi += task.status === 'perlu_revisi' ? 1 : 0;
      acc.selesai += task.status === 'selesai' ? 1 : 0;
      acc.menunggu_anggota += task.status === 'menunggu_anggota' ? 1 : 0;
      acc.terlambat += task.status !== 'selesai' && new Date(task.deadline) < new Date(now) ? 1 : 0;
      return acc;
    }, { belum_selesai: 0, sedang_dikerjakan: 0, perlu_revisi: 0, selesai: 0, menunggu_anggota: 0, terlambat: 0 });
    const mapSchedule = (schedule) => ({
      ...schedule,
      course_name: schedule.courses?.name || '',
      course_color: schedule.courses?.color || '#4F46E5',
      courses: undefined,
    });
    return {
      stats,
      todayDayOfWeek: dayOfWeek,
      todaySchedules: schedules.map(mapSchedule),
      upcomingTasks: upcoming.map(mapTask),
      overdueTasks: overdue.map(mapTask),
      notStartedTasks: notStarted.map(mapTask),
    };
  }
  if (method === 'GET' && path === '/api/calendar') {
    const [schedules, tasks, reminders] = await Promise.all([
      supabaseRequest('schedules?select=*,courses(name,color)&order=day_of_week.asc,start_time.asc'),
      supabaseRequest('tasks?select=*,courses(name,color),projects(title)&order=deadline.asc'),
      supabaseRequest('task_reminders?select=*,tasks(title,deadline)&status=in.(scheduled,sent)&order=remind_at.asc'),
    ]);
    return {
      schedules: schedules.map((schedule) => ({
        ...schedule,
        course_name: schedule.courses?.name || '',
        course_color: schedule.courses?.color || '#4F46E5',
        courses: undefined,
      })),
      tasks: tasks.map(mapTask),
      reminders: reminders.map((reminder) => ({
        ...reminder,
        task_title: reminder.tasks?.title || 'Pengingat tugas',
        tasks: undefined,
      })),
    };
  }
  if (method === 'GET' && path === '/api/settings') {
    const rows = await supabaseRequest('users_settings?select=*&limit=1');
    return rows[0] || { id: 1, display_name: 'Mahasiswa Semester 4', semester: 4, default_reminders: [4320, 1440], theme: 'light' };
  }
  if (method === 'GET' && path === '/api/reminders/due') return [];

  if (method === 'GET' && path.startsWith('/api/search')) {
    const query = new URL(path, window.location.origin).searchParams.get('q') || '';
    if (!query) return { tasks: [], courses: [], notes: [], projects: [] };
    const encoded = encodeURIComponent(`*${query}*`);
    const [tasks, courses] = await Promise.all([
      supabaseRequest(`tasks?select=id,title,deadline,status,priority&or=(title.ilike.${encoded},description.ilike.${encoded},notes.ilike.${encoded})&order=deadline.asc&limit=8`),
      supabaseRequest(`courses?select=id,name,lecturer,class_code,color&or=(name.ilike.${encoded},lecturer.ilike.${encoded})&limit=6`),
    ]);
    if (!getSession()?.access_token) return { tasks, courses, notes: [], projects: [] };
    const [notes, projects] = await Promise.all([
      supabaseRequest(`notes?select=id,title,category,course_id&or=(title.ilike.${encoded},content.ilike.${encoded},description.ilike.${encoded})&limit=6`),
      supabaseRequest(`projects?select=id,title,description&or=(title.ilike.${encoded},description.ilike.${encoded})&limit=6`),
    ]);
    return { tasks, courses, notes, projects };
  }

  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Permintaan gagal (${res.status})`);
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
};
