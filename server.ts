import express from 'express';
import type { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import {
  appendAuditLog,
  bumpRevision,
  deleteUserPasswordHash,
  getPasswordHash,
  getRevision,
  getState,
  initFastDatabase,
  resetDatabaseToSeed,
  setState,
  setUserPasswordHash,
} from './src/server/db.ts';
import {
  createSession,
  getSession,
  revokeSession,
  safePlainEqual,
  verifyPassword,
} from './src/server/security.ts';
import type {
  ClearPassAppState,
  ClearanceSignatory,
  PersonnelProfile,
  StudentProfile,
  User,
} from './src/types/clearpass.ts';

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const PORT = Number(process.env.PORT) || 3000;

app.use(
  cors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

type AuthRequest = Request & { identity?: { userId: string; role: string; username: string } };

app.use('/api', (req: AuthRequest, res: Response, next) => {
  if (req.path === '/health' || req.path === '/auth/login') return next();
  const bearer = req.header('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  const token = bearer || (req.path === '/realtime/stream' ? String(req.query.ticket || '') : '');
  const identity = getSession(token);
  if (!identity) {
    return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
  }
  const adminOnlyPrefixes = ['/students', '/personnel', '/users', '/roles', '/reset'];
  if (
    req.method !== 'GET' &&
    adminOnlyPrefixes.some((route) => req.path === route || req.path.startsWith(`${route}/`)) &&
    identity.role !== 'Administrator'
  ) {
    return res.status(403).json({ success: false, message: 'Administrator access is required.' });
  }
  if ((req.path === '/clearance/sign' || req.path === '/clearance/undo') && identity.role !== 'Personnel') {
    return res.status(403).json({ success: false, message: 'Personnel access is required for clearance signatures.' });
  }
  req.identity = identity;
  return next();
});

// =========================================================================
// REAL-TIME EVENT STREAM (Server-Sent Events)
// =========================================================================
const sseClients = new Map<Response, { userId: string; role: string }>();

const broadcastRealtimeEvent = (event: { type: string; data: unknown }) => {
  const payload = `data: ${JSON.stringify({ ...event, timestamp: new Date().toISOString() })}\n\n`;
  sseClients.forEach((_identity, client) => {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  });
};

app.get('/api/realtime/stream', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 2000\n\n');
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', message: 'Connected to SIA ClearPass real-time stream' })}\n\n`);
  const identity = (req as AuthRequest).identity;
  if (!identity) return res.end();
  sseClients.set(res, identity);
  req.on('close', () => {
    sseClients.delete(res);
  });
});

setInterval(() => {
  if (sseClients.size > 0) {
    broadcastRealtimeEvent({ type: 'HEARTBEAT', data: { activeConnections: sseClients.size } });
  }
}, 25000);

// =========================================================================
// HEALTH & SHARED STATE
// =========================================================================
app.get('/api/health', (_req: Request, res: Response) => {
  const state = getState();
  res.json({
    status: 'online',
    system: 'SIA ClearPass Server (Instant Store)',
    school: 'St. Isidore Academy of Trinidad Bohol, Inc.',
    usersCount: state.users.length,
    revision: getRevision(),
    activeRealtimeClients: sseClients.size,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/state', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const state = getState();
  return res.json({
    success: true,
    state,
    revision: getRevision(),
    updated_at: new Date().toISOString(),
  });
});

app.get('/api/state/version', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, revision: getRevision() });
});

app.put('/api/state', (req: AuthRequest, res: Response) => {
  const incoming = req.body?.state as ClearPassAppState | undefined;
  const source = String(req.body?.source || '');
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return res.status(400).json({ success: false, message: 'A valid application state object is required.' });
  }
  const revision = setState(incoming);
  broadcastRealtimeEvent({ type: 'STATE_UPDATED', data: { source, revision } });
  return res.json({ success: true, revision, updated_at: new Date().toISOString() });
});

app.post('/api/reset', async (req: AuthRequest, res: Response) => {
  const state = await resetDatabaseToSeed();
  appendAuditLog({
    actor_user_id: req.identity?.userId || 'usr_admin',
    actor_username: req.identity?.username || 'admin',
    actor_role: 'Administrator',
    action: 'RESET_SYSTEM_DATA',
    entity_type: 'System',
    details: 'Administrator reset workspace records to clean initial state',
  });
  broadcastRealtimeEvent({ type: 'STATE_UPDATED', data: { source: 'server_reset', revision: getRevision() } });
  return res.json({ success: true, state, revision: getRevision() });
});

// =========================================================================
// AUTHENTICATION
// =========================================================================
app.post('/api/auth/login', async (req: Request, res: Response) => {
  const term = String(req.body?.username || '').trim().toLowerCase();
  const pass = typeof req.body?.password === 'string' ? req.body.password : '';
  const expectedRole = req.body?.expectedRole;
  const requestedRoles = expectedRole ? (Array.isArray(expectedRole) ? expectedRole : [expectedRole]) : null;

  if (!term || !pass) {
    return res.status(400).json({ success: false, message: 'Enter both username and password.' });
  }

  const state = getState();
  const matchedStudent = state.students.find((s) => s.student_number.toLowerCase() === term);
  const matchedPersonnel = state.personnel.find(
    (p) => p.employee_number.toLowerCase() === term || p.full_name.toLowerCase() === term
  );

  const user = state.users.find((u) => {
    const uname = (u.username || u.email.split('@')[0] || '').toLowerCase();
    const uemail = u.email.toLowerCase();
    if (uname === term || uemail === term) return true;
    if (matchedStudent && u.user_id === matchedStudent.user_id) return true;
    if (matchedPersonnel && u.user_id === matchedPersonnel.user_id) return true;
    return false;
  });

  if (!user) {
    return res.status(401).json({ success: false, message: 'Invalid username or password.' });
  }

  if (requestedRoles && !requestedRoles.includes(user.role)) {
    return res.status(401).json({ success: false, message: `This account belongs to ${user.role}, not the selected portal.` });
  }

  if (user.status === 0) {
    return res.status(403).json({ success: false, message: 'Your account is currently deactivated. Contact the administrator.' });
  }

  const storedHash = getPasswordHash(user.user_id);
  let validPassword = false;
  if (storedHash) {
    validPassword = storedHash.startsWith('scrypt$')
      ? await verifyPassword(pass, storedHash)
      : safePlainEqual(storedHash, pass);
  } else if (user.role === 'Student') {
    const st = state.students.find((s) => s.user_id === user.user_id);
    if (st && (pass === st.student_number.slice(-4) || pass === st.student_number)) {
      validPassword = true;
      await setUserPasswordHash(user.user_id, pass);
    }
  } else if (user.role === 'Administrator' && (user.username === 'admin' || user.user_id === 'usr_admin')) {
    const expectedAdminPass = process.env.ADMIN_PASSWORD || 'admin123';
    if (safePlainEqual(expectedAdminPass, pass)) {
      validPassword = true;
      await setUserPasswordHash(user.user_id, pass);
    }
  }

  if (!validPassword) {
    return res.status(401).json({ success: false, message: 'Invalid username or password.' });
  }

  const student = state.students.find((s) => s.user_id === user.user_id);
  const personnel = state.personnel.find((p) => p.user_id === user.user_id);
  const sessionToken = createSession(user.user_id, user.role, user.username || user.email.split('@')[0]);

  appendAuditLog({
    actor_user_id: user.user_id,
    actor_username: user.username || user.email.split('@')[0],
    actor_role: user.role,
    action: 'LOGIN',
    entity_type: 'Session',
    details: `${user.name} (${user.role}) signed in`,
  });

  return res.json({
    success: true,
    sessionToken,
    role: user.role,
    user: {
      user_id: user.user_id,
      auth_user_id: user.auth_user_id,
      username: user.username || user.email.split('@')[0],
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      created_at: user.created_at,
      updated_at: user.updated_at,
    },
    student,
    personnel,
  });
});

app.get('/api/auth/me', (req: AuthRequest, res: Response) => {
  const identity = req.identity;
  if (!identity) return res.status(401).json({ success: false, message: 'Not authenticated.' });
  const state = getState();
  const user = state.users.find((u) => u.user_id === identity.userId);
  if (!user) return res.status(404).json({ success: false, message: 'Account no longer exists.' });
  return res.json({
    success: true,
    user,
    student: state.students.find((s) => s.user_id === user.user_id),
    personnel: state.personnel.find((p) => p.user_id === user.user_id),
  });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = req.header('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  revokeSession(token);
  return res.json({ success: true });
});

// =========================================================================
// STUDENTS CRUD
// =========================================================================
const toUsernameSlug = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

app.get('/api/students', (_req: Request, res: Response) => {
  const state = getState();
  return res.json({ success: true, count: state.students.length, data: state.students });
});

app.post('/api/students', async (req: AuthRequest, res: Response) => {
  const lrn = String(req.body.student_number || req.body.studentNumber || req.body.lrn || '').trim();
  const fName = String(req.body.first_name || req.body.firstName || '').trim();
  const mName = String(req.body.middle_name || req.body.middleName || '').trim();
  const lName = String(req.body.last_name || req.body.lastName || '').trim();
  const suf = String(req.body.suffix || '').trim();
  const rawLevel = String(req.body.school_level || req.body.schoolLevel || '');
  const rawGrade = String(req.body.grade_level || req.body.gradeLevel || 'Grade 9');
  const sect = String(req.body.section || 'Rose').trim();
  const sYear = String(req.body.school_year || req.body.schoolYear || '2026-2027').trim();
  const requestedUsername = typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const uName = requestedUsername || `${toUsernameSlug(fName)}.${toUsernameSlug(lName)}`;
  const pass = String(req.body.password || '').trim() || lrn.slice(-4);
  const uEmail = `${lrn}@students.sia.edu.ph`;

  if (!/^\d{12}$/.test(lrn)) {
    return res.status(400).json({ success: false, error: 'Enter a valid 12-digit LRN.' });
  }
  if (!fName || !lName) {
    return res.status(400).json({ success: false, error: 'First name and last name are required.' });
  }
  if (!/^[A-Za-z0-9._-]{3,100}$/.test(uName)) {
    return res.status(400).json({ success: false, error: 'Username must be 3-100 characters (letters, numbers, ., _, -).' });
  }
  if (pass.length < 4) {
    return res.status(400).json({ success: false, error: 'Student password must be at least 4 characters.' });
  }

  const state = getState();
  if (state.students.some((s) => s.student_number === lrn)) {
    return res.status(409).json({ success: false, error: 'That 12-digit LRN is already registered.' });
  }
  if (state.users.some((u) => (u.username || '').toLowerCase() === uName.toLowerCase())) {
    return res.status(409).json({ success: false, error: 'That username is already in use.' });
  }

  const now = new Date().toISOString();
  const userId = String(req.body.user_id || `usr_${Date.now()}`);
  const studentId = String(req.body.student_id || `std_${Date.now()}`);
  const sLevel =
    rawLevel.includes('Senior') || rawGrade.includes('11') || rawGrade.includes('12')
      ? 'Senior High School'
      : 'Junior High School';
  const fullName = `${lName}, ${fName}${mName ? ` ${mName}` : ''}${suf ? ` ${suf}` : ''}`.trim();

  const createdUser: User = {
    user_id: userId,
    auth_user_id: `auth_${userId}`,
    username: uName,
    name: fullName,
    email: uEmail,
    role: 'Student',
    status: 1,
    created_at: now,
    updated_at: now,
  };

  const createdStudent: StudentProfile & { username: string; email: string } = {
    student_id: studentId,
    user_id: userId,
    student_number: lrn,
    first_name: fName,
    middle_name: mName,
    last_name: lName,
    suffix: suf,
    school_level: sLevel,
    grade_level: rawGrade,
    section: sect,
    school_year: sYear,
    status: 1,
    created_at: now,
    updated_at: now,
    username: uName,
    email: uEmail,
  };

  state.users.push(createdUser);
  state.students.push(createdStudent);
  await setUserPasswordHash(userId, pass);

  const period = state.clearancePeriods.find((p) => p.status === 'Ongoing') || state.clearancePeriods[0];
  const form = state.clearanceForms.find((f) => f.status === 1) || state.clearanceForms[0];
  if (period) {
    const matchingReqs = state.requirements.filter(
      (r) =>
        (!r.grade_level || r.grade_level === 'All Grades' || r.grade_level === rawGrade) &&
        (!r.section || r.section === 'All Sections' || r.section === sect)
    );
    for (const r of matchingReqs) {
      state.assignments.push({
        assignment_id: `asg_${studentId}_${r.requirement_id}`,
        student_id: studentId,
        requirement_id: r.requirement_id,
        period_id: period.period_id,
        status: 'Pending',
        assigned_by: req.identity?.userId || 'usr_admin',
        assigned_at: now,
        updated_at: now,
      });
    }
    if (form) {
      state.records.push({
        clearance_record_id: `rec_${studentId}_${period.period_id}`,
        student_id: studentId,
        clearance_form_id: form.clearance_form_id,
        period_id: period.period_id,
        school_year: period.school_year,
        term: period.term,
        overall_status: 'Pending',
        progress_percentage: 0,
        created_at: now,
        updated_at: now,
      });
    }
  }

  appendAuditLog({
    actor_user_id: req.identity?.userId || 'usr_admin',
    actor_username: req.identity?.username || 'admin',
    actor_role: 'Administrator',
    action: 'CREATE_STUDENT',
    entity_type: 'Student',
    entity_id: studentId,
    details: `Enrolled student ${fullName} (LRN ${lrn})`,
  });

  broadcastRealtimeEvent({ type: 'STUDENT_CREATED', data: { user: createdUser, student: createdStudent } });

  return res.json({
    success: true,
    message: `Student "${fullName}" enrolled successfully.`,
    user: createdUser,
    student: createdStudent,
  });
});

app.put('/api/students/:student_id', async (req: AuthRequest, res: Response) => {
  const studentId = String(req.params.student_id || '').trim();
  const state = getState();
  const idx = state.students.findIndex((s) => s.student_id === studentId);
  if (idx < 0) return res.status(404).json({ success: false, message: 'Student account was not found.' });

  const existing = state.students[idx];
  const studentNumber = String(req.body.student_number ?? existing.student_number).trim();
  const firstName = String(req.body.first_name ?? existing.first_name).trim();
  const middleName = String(req.body.middle_name ?? existing.middle_name).trim();
  const lastName = String(req.body.last_name ?? existing.last_name).trim();
  const suffix = String(req.body.suffix ?? existing.suffix ?? '').trim();
  const schoolLevel = String(req.body.school_level ?? existing.school_level).trim();
  const gradeLevel = String(req.body.grade_level ?? existing.grade_level).trim();
  const section = String(req.body.section ?? existing.section).trim();
  const schoolYear = String(req.body.school_year ?? existing.school_year).trim();
  const requestedUsername = typeof req.body.username === 'string' && req.body.username.trim() ? req.body.username.trim() : undefined;
  const requestedPassword = typeof req.body.password === 'string' && req.body.password ? req.body.password : undefined;

  if (!/^\d{12}$/.test(studentNumber) || !firstName || !lastName) {
    return res.status(400).json({ success: false, message: 'Valid 12-digit LRN, first name, and last name are required.' });
  }
  if (requestedPassword && requestedPassword.length < 4) {
    return res.status(400).json({ success: false, message: 'Student password must be at least 4 characters.' });
  }
  if (state.students.some((s) => s.student_number === studentNumber && s.student_id !== studentId)) {
    return res.status(409).json({ success: false, message: 'That LRN is already assigned to another student.' });
  }

  const userIdx = state.users.findIndex((u) => u.user_id === existing.user_id);
  const existingUser = state.users[userIdx];
  const username = requestedUsername || existingUser?.username || existing.student_number;
  if (
    state.users.some(
      (u) => u.user_id !== existing.user_id && (u.username || '').toLowerCase() === username.toLowerCase()
    )
  ) {
    return res.status(409).json({ success: false, message: 'That username is already used by another account.' });
  }

  const now = new Date().toISOString();
  const fullName = `${lastName}, ${firstName}${middleName ? ` ${middleName}` : ''}${suffix ? ` ${suffix}` : ''}`.trim();
  const email = `${studentNumber}@students.sia.edu.ph`;

  state.students[idx] = {
    ...existing,
    student_number: studentNumber,
    first_name: firstName,
    middle_name: middleName,
    last_name: lastName,
    suffix,
    school_level: schoolLevel,
    grade_level: gradeLevel,
    section,
    school_year: schoolYear,
    updated_at: now,
  };
  if (userIdx >= 0) {
    state.users[userIdx] = {
      ...state.users[userIdx],
      username,
      email,
      name: fullName,
      updated_at: now,
    };
  }
  if (requestedPassword) {
    await setUserPasswordHash(existing.user_id, requestedPassword);
  }

  appendAuditLog({
    actor_user_id: req.identity?.userId || 'usr_admin',
    actor_username: req.identity?.username || 'admin',
    actor_role: 'Administrator',
    action: 'UPDATE_STUDENT',
    entity_type: 'Student',
    entity_id: studentId,
    details: `Updated student profile for ${fullName}`,
  });

  broadcastRealtimeEvent({ type: 'PROFILE_UPDATED', data: { student_id: studentId } });
  return res.json({
    success: true,
    student: { ...state.students[idx], username, email },
    user: userIdx >= 0 ? state.users[userIdx] : { user_id: existing.user_id, username, email, name: fullName },
  });
});

// =========================================================================
// PERSONNEL CRUD
// =========================================================================
app.get('/api/personnel', (_req: Request, res: Response) => {
  const state = getState();
  return res.json({ success: true, count: state.personnel.length, data: state.personnel });
});

app.post('/api/personnel', async (req: AuthRequest, res: Response) => {
  const empNo = String(req.body.employee_number || req.body.employeeNumber || '').trim();
  const fName = String(req.body.full_name || req.body.fullName || req.body.name || '').trim();
  const off = String(req.body.office || 'Academic Faculty').trim();
  const pos = String(req.body.position || 'Department Head & Signatory').trim();
  const subj = String(req.body.assigned_subject || req.body.assignedSubject || 'General Academics').trim();
  const gLevel = String(req.body.assigned_grade_level || req.body.assignedGradeLevel || 'All Grades').trim();
  const sect = String(req.body.assigned_section || req.body.assignedSection || 'All Sections').trim();
  const uName = String(req.body.username || '').trim() || fName.toLowerCase().replace(/[^a-z0-9]+/g, '.');
  const uEmail = String(req.body.email || '').trim() || `${uName}@sia.edu.ph`;
  const pass = String(req.body.password || '');

  if (!fName || !empNo) {
    return res.status(400).json({ success: false, error: 'Full name and employee number are required.' });
  }
  if (pass.length < 6) {
    return res.status(400).json({ success: false, error: 'Set a personnel password with at least 6 characters.' });
  }

  const state = getState();
  if (state.users.some((u) => (u.username || '').toLowerCase() === uName.toLowerCase() || u.email.toLowerCase() === uEmail.toLowerCase())) {
    return res.status(409).json({ success: false, error: 'That username or email is already assigned to another account.' });
  }
  if (state.personnel.some((p) => p.employee_number === empNo)) {
    return res.status(409).json({ success: false, error: 'That employee number is already in use.' });
  }

  const now = new Date().toISOString();
  const userId = String(req.body.user_id || `usr_${Date.now()}`);
  const personnelId = String(req.body.personnel_id || `per_${Date.now()}`);

  const createdUser: User = {
    user_id: userId,
    auth_user_id: `auth_${userId}`,
    username: uName,
    name: fName,
    email: uEmail,
    role: 'Personnel',
    status: 1,
    created_at: now,
    updated_at: now,
  };

  const createdPersonnel: PersonnelProfile = {
    personnel_id: personnelId,
    user_id: userId,
    employee_number: empNo,
    full_name: fName,
    office: off,
    position: pos,
    assigned_subject: subj,
    assigned_grade_level: gLevel,
    assigned_section: sect,
    is_department_head: true,
    department_head_title: pos,
    status: 1,
    created_at: now,
    updated_at: now,
  };

  state.users.push(createdUser);
  state.personnel.push(createdPersonnel);
  await setUserPasswordHash(userId, pass);

  const form = state.clearanceForms.find((f) => f.status === 1) || state.clearanceForms[0];
  const deptCode = off.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 16) || 'GENERAL';
  const signatory: ClearanceSignatory = {
    signatory_id: `sig_${personnelId}`,
    clearance_form_id: form?.clearance_form_id || '',
    personnel_id: personnelId,
    personnel_name: fName,
    office_role: pos,
    is_department_head: true,
    department_code: deptCode,
    signatory_order: state.signatories.length + 1,
    status: 1,
    assigned_by: req.identity?.userId || 'usr_admin',
  };
  state.signatories.push(signatory);

  appendAuditLog({
    actor_user_id: req.identity?.userId || 'usr_admin',
    actor_username: req.identity?.username || 'admin',
    actor_role: 'Administrator',
    action: 'CREATE_PERSONNEL',
    entity_type: 'Personnel',
    entity_id: personnelId,
    details: `Provisioned personnel ${fName} (${off})`,
  });

  broadcastRealtimeEvent({ type: 'PERSONNEL_CREATED', data: { user: createdUser, personnel: createdPersonnel } });
  return res.json({
    success: true,
    message: `Personnel "${fName}" provisioned successfully.`,
    user: createdUser,
    personnel: createdPersonnel,
  });
});

app.put('/api/personnel/:personnel_id', async (req: AuthRequest, res: Response) => {
  const personnelId = String(req.params.personnel_id || '').trim();
  const state = getState();
  const idx = state.personnel.findIndex((p) => p.personnel_id === personnelId);
  if (idx < 0) return res.status(404).json({ success: false, message: 'Personnel account was not found.' });

  const existing = state.personnel[idx];
  const employeeNumber = String(req.body.employee_number ?? existing.employee_number).trim();
  const fullName = String(req.body.full_name ?? existing.full_name).trim();
  const office = String(req.body.office ?? existing.office).trim();
  const position = String(req.body.position ?? existing.position).trim();
  const assignedSubject = String(req.body.assigned_subject ?? existing.assigned_subject).trim();
  const gradeLevel = String(req.body.assigned_grade_level ?? existing.assigned_grade_level).trim();
  const section = String(req.body.assigned_section ?? existing.assigned_section).trim();
  const requestedUsername = typeof req.body.username === 'string' && req.body.username.trim() ? req.body.username.trim() : undefined;
  const requestedPassword = typeof req.body.password === 'string' && req.body.password ? req.body.password : undefined;

  if (!employeeNumber || !fullName || !office || !assignedSubject) {
    return res.status(400).json({ success: false, message: 'All required personnel profile fields must be provided.' });
  }
  if (requestedPassword && requestedPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'Personnel password must be at least 6 characters.' });
  }

  const userIdx = state.users.findIndex((u) => u.user_id === existing.user_id);
  const now = new Date().toISOString();

  if (requestedUsername && state.users.some((u) => u.user_id !== existing.user_id && (u.username || '').toLowerCase() === requestedUsername.toLowerCase())) {
    return res.status(409).json({ success: false, message: 'That username is already used by another account.' });
  }

  state.personnel[idx] = {
    ...existing,
    employee_number: employeeNumber,
    full_name: fullName,
    office,
    position,
    assigned_subject: assignedSubject,
    assigned_grade_level: gradeLevel,
    assigned_section: section,
    updated_at: now,
  };

  if (userIdx >= 0) {
    state.users[userIdx] = {
      ...state.users[userIdx],
      name: fullName,
      ...(requestedUsername ? { username: requestedUsername } : {}),
      updated_at: now,
    };
  }
  if (requestedPassword) {
    await setUserPasswordHash(existing.user_id, requestedPassword);
  }

  appendAuditLog({
    actor_user_id: req.identity?.userId || 'usr_admin',
    actor_username: req.identity?.username || 'admin',
    actor_role: 'Administrator',
    action: 'UPDATE_PERSONNEL',
    entity_type: 'Personnel',
    entity_id: personnelId,
    details: `Updated personnel account for ${fullName}`,
  });

  broadcastRealtimeEvent({ type: 'PROFILE_UPDATED', data: { personnel_id: personnelId } });
  return res.json({
    success: true,
    personnel: state.personnel[idx],
    user: userIdx >= 0 ? state.users[userIdx] : undefined,
  });
});

// Toggle user Active / Inactive status
app.put('/api/users/:user_id/status', (req: AuthRequest, res: Response) => {
  const userId = String(req.params.user_id || '').trim();
  const status = req.body?.status === 0 ? 0 : 1;
  const state = getState();
  const user = state.users.find((u) => u.user_id === userId);
  if (!user) return res.status(404).json({ success: false, message: 'User account not found.' });
  if (user.role === 'Administrator' && status === 0) {
    return res.status(403).json({ success: false, message: 'Administrator account cannot be deactivated.' });
  }
  const now = new Date().toISOString();
  user.status = status;
  user.updated_at = now;
  const student = state.students.find((s) => s.user_id === userId);
  if (student) {
    student.status = status;
    student.updated_at = now;
  }
  const person = state.personnel.find((p) => p.user_id === userId);
  if (person) {
    person.status = status;
    person.updated_at = now;
  }
  appendAuditLog({
    actor_user_id: req.identity?.userId || 'usr_admin',
    actor_username: req.identity?.username || 'admin',
    actor_role: 'Administrator',
    action: status === 1 ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
    entity_type: 'User',
    entity_id: userId,
    details: `${status === 1 ? 'Activated' : 'Deactivated'} ${user.name}`,
  });
  broadcastRealtimeEvent({ type: 'STATE_UPDATED', data: { source: 'status_toggle' } });
  return res.json({ success: true, user });
});

app.delete('/api/users/:user_id', (req: AuthRequest, res: Response) => {
  const userId = String(req.params.user_id || '').trim();
  const state = getState();
  const target = state.users.find((u) => u.user_id === userId);
  if (!target) return res.status(404).json({ success: false, message: 'User not found.' });
  if (target.role === 'Administrator' || userId === 'usr_admin') {
    return res.status(403).json({ success: false, message: 'Administrator accounts cannot be deleted.' });
  }

  const deletedPersonnelIds = state.personnel.filter((p) => p.user_id === userId).map((p) => p.personnel_id);
  const deletedStudentIds = state.students.filter((s) => s.user_id === userId).map((s) => s.student_id);

  state.users = state.users.filter((u) => u.user_id !== userId);
  state.students = state.students.filter((s) => s.user_id !== userId);
  state.personnel = state.personnel.filter((p) => p.user_id !== userId);
  state.signatories = state.signatories.filter((sig) => !deletedPersonnelIds.includes(sig.personnel_id));
  state.signatures = state.signatures.filter((sig) => !deletedPersonnelIds.includes(sig.personnel_id));
  state.assignments = state.assignments.filter((a) => !deletedStudentIds.includes(a.student_id));
  state.records = state.records.filter((r) => !deletedStudentIds.includes(r.student_id));
  deleteUserPasswordHash(userId);

  appendAuditLog({
    actor_user_id: req.identity?.userId || 'usr_admin',
    actor_username: req.identity?.username || 'admin',
    actor_role: 'Administrator',
    action: 'DELETE_USER',
    entity_type: 'User',
    entity_id: userId,
    details: `Removed ${target.role} account ${target.name}`,
  });

  broadcastRealtimeEvent({ type: 'USER_DELETED', data: { user_id: userId } });
  return res.json({ success: true, message: `User ${userId} deleted.` });
});

// =========================================================================
// CLEARANCE SIGN / UNDO / AUDIT LOGS
// =========================================================================
app.post('/api/clearance/sign', (req: AuthRequest, res: Response) => {
  const { personnel_id, student_id } = req.body || {};
  if (!personnel_id || !student_id) {
    return res.status(400).json({ success: false, message: 'personnel_id and student_id are required.' });
  }
  const state = getState();
  const signer = state.personnel.find((p) => p.personnel_id === personnel_id);
  if (!signer || signer.user_id !== req.identity?.userId) {
    return res.status(403).json({ success: false, message: 'You may only sign clearance as your own personnel account.' });
  }
  const now = new Date().toISOString();
  const teacherReqs = state.requirements
    .filter((r) => r.personnel_id === personnel_id || r.category === signer.assigned_subject)
    .map((r) => r.requirement_id);
  let matched = 0;
  state.assignments.forEach((a) => {
    if (a.student_id === student_id && teacherReqs.includes(a.requirement_id)) {
      a.status = 'Approved';
      a.signed_by_personnel_id = personnel_id;
      a.signed_at = now;
      a.updated_at = now;
      matched += 1;
    }
  });
  appendAuditLog({
    actor_user_id: signer.user_id,
    actor_username: req.identity?.username || signer.full_name,
    actor_role: 'Personnel',
    action: 'SIGN_CLEARANCE',
    entity_type: 'ClearanceRecord',
    entity_id: student_id,
    details: `${signer.full_name} digitally signed ${matched} clearance item(s)`,
  });
  broadcastRealtimeEvent({ type: 'SIGNATURE_UPDATED', data: { personnel_id, student_id } });
  return res.json({ success: true, student_id, status: 'Approved', updated: matched });
});

app.post('/api/clearance/undo', (req: AuthRequest, res: Response) => {
  const { personnel_id, student_id, reason } = req.body || {};
  if (!personnel_id || !student_id) {
    return res.status(400).json({ success: false, message: 'personnel_id and student_id are required.' });
  }
  const state = getState();
  const signer = state.personnel.find((p) => p.personnel_id === personnel_id);
  if (!signer || signer.user_id !== req.identity?.userId) {
    return res.status(403).json({ success: false, message: 'You may only revoke signatures as your own personnel account.' });
  }
  const now = new Date().toISOString();
  const teacherReqs = state.requirements
    .filter((r) => r.personnel_id === personnel_id || r.category === signer.assigned_subject)
    .map((r) => r.requirement_id);
  const revertReason = reason || 'Signature reverted by personnel for verification';
  state.assignments.forEach((a) => {
    if (a.student_id === student_id && teacherReqs.includes(a.requirement_id)) {
      a.status = 'With Remarks';
      a.remarks = revertReason;
      a.signed_by_personnel_id = undefined;
      a.signed_at = undefined;
      a.updated_at = now;
    }
  });
  appendAuditLog({
    actor_user_id: signer.user_id,
    actor_username: req.identity?.username || signer.full_name,
    actor_role: 'Personnel',
    action: 'REVOKE_SIGNATURE',
    entity_type: 'ClearanceRecord',
    entity_id: student_id,
    details: `${signer.full_name} revoked signature: ${revertReason}`,
  });
  broadcastRealtimeEvent({ type: 'SIGNATURE_REVOKED', data: { personnel_id, student_id, reason: revertReason } });
  return res.json({ success: true, student_id, status: 'With Remarks' });
});

app.get('/api/audit-logs', (_req: Request, res: Response) => {
  return res.json({ success: true, logs: getState().auditLogs });
});

app.post('/api/audit-logs', (req: AuthRequest, res: Response) => {
  const { action, entity_type, entity_id, details } = req.body || {};
  if (!action || !details) {
    return res.status(400).json({ success: false, message: 'action and details are required.' });
  }
  const entry = appendAuditLog({
    actor_user_id: req.identity?.userId || 'usr_admin',
    actor_username: req.identity?.username || 'system',
    actor_role: (req.identity?.role as 'Student' | 'Personnel' | 'Administrator') || 'System',
    action: String(action),
    entity_type: String(entity_type || 'System'),
    entity_id: entity_id ? String(entity_id) : undefined,
    details: String(details),
  });
  broadcastRealtimeEvent({ type: 'STATE_UPDATED', data: { source: 'audit_log', revision: getRevision() } });
  return res.json({ success: true, entry });
});

// No-op push endpoints so mobile export flows stay compatible without failing
app.post('/api/push/register', (_req: Request, res: Response) => res.json({ success: true }));
app.delete('/api/push/register', (_req: Request, res: Response) => res.json({ success: true }));

// =========================================================================
// 404 FOR API & VITE / STATIC SERVING
// =========================================================================
app.use('/api', (req: Request, res: Response) => {
  res.status(404).json({ success: false, message: `API route ${req.method} ${req.path} was not found.` });
});

const startServer = async () => {
  await initFastDatabase();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (_req, res) => {
      res.sendFile('index.html', { root: 'dist' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIA ClearPass running on http://localhost:${PORT}`);
  });
};

startServer().catch((err) => {
  console.error('Fatal Server Startup Error:', err);
  process.exit(1);
});
