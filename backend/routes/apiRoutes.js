const express = require('express');
const router = express.Router();

const dashboardCtrl = require('../controllers/dashboardController');
const courseCtrl = require('../controllers/courseController');
const taskCtrl = require('../controllers/taskController');
const projectCtrl = require('../controllers/projectController');
const scheduleCtrl = require('../controllers/scheduleController');
const noteCtrl = require('../controllers/noteController');
const gradeCtrl = require('../controllers/gradeController');
const settingsCtrl = require('../controllers/settingsController');
const { validateCourse, validateTask, validateGrade } = require('../middleware/validator');

// Dashboard, pencarian global & kalender
router.get('/dashboard', dashboardCtrl.getDashboard);
router.get('/search', dashboardCtrl.globalSearch);
router.get('/calendar', dashboardCtrl.getCalendar);

// Pengaturan & pengingat
router.get('/settings', settingsCtrl.getSettings);
router.put('/settings', settingsCtrl.updateSettings);
router.get('/reminders/due', settingsCtrl.getDueReminders);
router.patch('/reminders/:id/dismiss', settingsCtrl.dismissReminder);
router.delete('/data/samples', settingsCtrl.clearSampleData);

// Mata kuliah
router.get('/courses', courseCtrl.listCourses);
router.get('/courses/:id', courseCtrl.getCourseDetail);
router.post('/courses', validateCourse, courseCtrl.createCourse);
router.put('/courses/:id', validateCourse, courseCtrl.updateCourse);
router.delete('/courses/:id', courseCtrl.deleteCourse);

// Jadwal kuliah & catatan pertemuan
router.get('/schedules', scheduleCtrl.listSchedules);
router.post('/schedules', scheduleCtrl.createSchedule);
router.put('/schedules/:id', scheduleCtrl.updateSchedule);
router.delete('/schedules/:id', scheduleCtrl.deleteSchedule);
router.post('/schedules/:id/notes', scheduleCtrl.addScheduleNote);

// Tugas (export wajib di atas :id)
router.get('/tasks/export', taskCtrl.exportTasks);
router.get('/tasks', taskCtrl.listTasks);
router.get('/tasks/:id', taskCtrl.getTaskDetail);
router.post('/tasks', validateTask, taskCtrl.createTask);
router.put('/tasks/:id', validateTask, taskCtrl.updateTask);
router.patch('/tasks/:id/status', taskCtrl.patchTaskStatus);
router.delete('/tasks/:id', taskCtrl.deleteTask);

// Subtugas & perlengkapan
router.post('/tasks/:id/subtasks', taskCtrl.addSubtask);
router.put('/subtasks/:subId', taskCtrl.updateSubtask);
router.delete('/subtasks/:subId', taskCtrl.deleteSubtask);
router.post('/tasks/:id/equipments', taskCtrl.addEquipment);
router.patch('/equipments/:eqId', taskCtrl.toggleEquipment);
router.delete('/equipments/:eqId', taskCtrl.deleteEquipment);

// Proyek kelompok & anggota
router.get('/projects', projectCtrl.listProjects);
router.post('/projects', projectCtrl.createProject);
router.put('/projects/:id', projectCtrl.updateProject);
router.delete('/projects/:id', projectCtrl.deleteProject);
router.post('/projects/:id/members', projectCtrl.addMember);
router.put('/members/:memberId', projectCtrl.updateMember);
router.delete('/members/:memberId', projectCtrl.deleteMember);

// Catatan & berkas
router.get('/notes', noteCtrl.listNotes);
router.post('/notes', noteCtrl.createNote);
router.put('/notes/:id', noteCtrl.updateNote);
router.delete('/notes/:id', noteCtrl.deleteNote);

// Nilai
router.get('/grades', gradeCtrl.listGrades);
router.post('/grades', validateGrade, gradeCtrl.createGrade);
router.put('/grades/:id', validateGrade, gradeCtrl.updateGrade);
router.delete('/grades/:id', gradeCtrl.deleteGrade);

module.exports = router;
