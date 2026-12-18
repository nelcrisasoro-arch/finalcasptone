import fs from 'node:fs';
import path from 'node:path';
import type { AuditLogEntry, ClearPassAppState, UserRole } from '../types/clearpass.ts';
import { createInitialAppState } from '../data/initialData.ts';
import { hashPassword } from './security.ts';

const DATA_FILE = path.resolve(process.cwd(), '.clearpass-data.json');
const CREDENTIALS_FILE = path.resolve(process.cwd(), '.clearpass-credentials.json');

let memoryState: ClearPassAppState | null = null;
let credentialStore: Record<string, string> = {};
let stateRevision = 1;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

const DEFAULT_PASSWORDS: Record<string, string> = {
  usr_admin: process.env.ADMIN_PASSWORD || 'admin123',
};

const flushToDiskNow = () => {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  try {
    if (memoryState) {
      const tmpData = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmpData, JSON.stringify(memoryState), 'utf8');
      fs.renameSync(tmpData, DATA_FILE);
    }
    const tmpCreds = `${CREDENTIALS_FILE}.tmp`;
    fs.writeFileSync(tmpCreds, JSON.stringify(credentialStore), 'utf8');
    fs.renameSync(tmpCreds, CREDENTIALS_FILE);
  } catch {
    // Non-fatal in read-only containers; in-memory state remains active
  }
};

const scheduleDiskFlush = () => {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    flushToDiskNow();
  }, 60);
};

export const initFastDatabase = async (): Promise<void> => {
  const adminUsername = process.env.ADMIN_USERNAME?.trim() || 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const adminEmail = process.env.ADMIN_EMAIL?.trim() || 'admin@sia.edu.ph';

  if (fs.existsSync(CREDENTIALS_FILE)) {
    try {
      const raw = fs.readFileSync(CREDENTIALS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        credentialStore = parsed as Record<string, string>;
      }
    } catch {
      credentialStore = {};
    }
  }

  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ClearPassAppState>;
      const base = createInitialAppState();
      memoryState = {
        users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : base.users,
        students: Array.isArray(parsed.students) ? parsed.students : base.students,
        personnel: Array.isArray(parsed.personnel) ? parsed.personnel : base.personnel,
        clearanceForms: Array.isArray(parsed.clearanceForms) ? parsed.clearanceForms : base.clearanceForms,
        clearancePeriods: Array.isArray(parsed.clearancePeriods) ? parsed.clearancePeriods : base.clearancePeriods,
        signatories: Array.isArray(parsed.signatories) ? parsed.signatories : base.signatories,
        requirements: Array.isArray(parsed.requirements) ? parsed.requirements : base.requirements,
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments : base.assignments,
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : base.submissions,
        records: Array.isArray(parsed.records) ? parsed.records : base.records,
        signatures: Array.isArray(parsed.signatures) ? parsed.signatures : base.signatures,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : base.notifications,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : base.auditLogs,
        rolePermissions: Array.isArray(parsed.rolePermissions) && parsed.rolePermissions.length ? parsed.rolePermissions : base.rolePermissions,
      };
    } catch {
      memoryState = createInitialAppState();
    }
  } else {
    memoryState = createInitialAppState();
  }

  // Always enforce the configured admin account (username: admin, pass: admin123)
  const adminIdx = memoryState.users.findIndex((u) => u.user_id === 'usr_admin' || u.role === 'Administrator');
  const now = new Date().toISOString();
  if (adminIdx >= 0) {
    memoryState.users[adminIdx] = {
      ...memoryState.users[adminIdx],
      user_id: memoryState.users[adminIdx].user_id || 'usr_admin',
      username: adminUsername,
      email: adminEmail,
      name: memoryState.users[adminIdx].name || 'SIA School Administrator',
      role: 'Administrator',
      status: 1,
      updated_at: now,
    };
  } else {
    memoryState.users.unshift({
      user_id: 'usr_admin',
      auth_user_id: 'auth_admin_001',
      username: adminUsername,
      name: 'SIA School Administrator',
      email: adminEmail,
      role: 'Administrator',
      status: 1,
      created_at: now,
      updated_at: now,
    });
  }

  credentialStore['usr_admin'] = await hashPassword(adminPassword);

  for (const [userId, defaultPass] of Object.entries(DEFAULT_PASSWORDS)) {
    if (userId !== 'usr_admin' && !credentialStore[userId]) {
      credentialStore[userId] = await hashPassword(defaultPass);
    }
  }

  flushToDiskNow();
};

export const getState = (): ClearPassAppState => {
  if (!memoryState) {
    memoryState = createInitialAppState();
  }
  return memoryState;
};

export const getRevision = (): number => stateRevision;

export const setState = (nextState: ClearPassAppState): number => {
  const current = getState();
  memoryState = {
    ...nextState,
    users: (nextState.users || current.users).map((u) => {
      const { password: _stripped, ...rest } = u;
      return rest;
    }),
    auditLogs: Array.isArray(nextState.auditLogs) ? nextState.auditLogs.slice(0, 500) : current.auditLogs,
    rolePermissions:
      Array.isArray(nextState.rolePermissions) && nextState.rolePermissions.length
        ? nextState.rolePermissions
        : current.rolePermissions,
  };
  stateRevision += 1;
  scheduleDiskFlush();
  return stateRevision;
};

export const bumpRevision = (): number => {
  stateRevision += 1;
  scheduleDiskFlush();
  return stateRevision;
};

export const getPasswordHash = (userId: string): string | undefined => credentialStore[userId];

export const setUserPasswordHash = async (userId: string, plainPassword: string): Promise<void> => {
  credentialStore[userId] = await hashPassword(plainPassword);
  scheduleDiskFlush();
};

export const deleteUserPasswordHash = (userId: string): void => {
  delete credentialStore[userId];
  scheduleDiskFlush();
};

export const appendAuditLog = (entry: {
  actor_user_id: string;
  actor_username: string;
  actor_role: UserRole | 'System';
  action: string;
  entity_type: string;
  entity_id?: string;
  details: string;
}): AuditLogEntry => {
  const state = getState();
  const item: AuditLogEntry = {
    audit_id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  state.auditLogs = [item, ...state.auditLogs].slice(0, 500);
  bumpRevision();
  return item;
};

export const resetDatabaseToSeed = async (): Promise<ClearPassAppState> => {
  memoryState = createInitialAppState();
  credentialStore = {};
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const adminUsername = process.env.ADMIN_USERNAME?.trim() || 'admin';
  const adminUser = memoryState.users.find((u) => u.role === 'Administrator');
  if (adminUser) adminUser.username = adminUsername;
  for (const [userId, defaultPass] of Object.entries(DEFAULT_PASSWORDS)) {
    credentialStore[userId] = await hashPassword(userId === 'usr_admin' ? adminPassword : defaultPass);
  }
  stateRevision += 1;
  flushToDiskNow();
  return memoryState;
};
