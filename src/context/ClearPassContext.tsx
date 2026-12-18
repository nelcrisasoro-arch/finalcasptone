import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type {
  User,
  UserRole,
  StudentProfile,
  AdminStudentUpdate,
  PersonnelProfile,
  AdminPersonnelUpdate,
  ClearanceForm,
  ClearancePeriod,
  ClearanceRequirement,
  ClearanceSignatory,
  StudentRequirementAssignment,
  RequirementSubmission,
  ClearanceRecord,
  DigitalSignature,
  NotificationItem,
  AssignmentStatus,
  AuditLogEntry,
  RolePermissionConfig,
  ClearPassAppState,
} from '../types/clearpass';
import {
  INITIAL_USERS,
  INITIAL_STUDENTS,
  INITIAL_PERSONNEL,
  INITIAL_CLEARANCE_FORMS,
  INITIAL_CLEARANCE_PERIODS,
  INITIAL_SIGNATORIES,
  INITIAL_REQUIREMENTS,
  INITIAL_STUDENT_ASSIGNMENTS,
  INITIAL_SUBMISSIONS,
  INITIAL_CLEARANCE_RECORDS,
  INITIAL_DIGITAL_SIGNATURES,
  INITIAL_NOTIFICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_ROLE_PERMISSIONS,
  createInitialAppState,
} from '../data/initialData';
import { apiFetch, apiUrl, getSessionToken, realtimeUrl } from '../utils/api';
import { connectRealtime } from '../utils/realtime';
import { appStorage } from '../utils/storage';

export type DeviceMode = 'mobile' | 'responsive';
export type PortalView = 'student' | 'personnel' | 'admin';

interface ClearPassContextType {
  // State
  users: User[];
  students: StudentProfile[];
  personnel: PersonnelProfile[];
  clearanceForms: ClearanceForm[];
  clearancePeriods: ClearancePeriod[];
  signatories: ClearanceSignatory[];
  requirements: ClearanceRequirement[];
  assignments: StudentRequirementAssignment[];
  submissions: RequirementSubmission[];
  records: ClearanceRecord[];
  signatures: DigitalSignature[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
  rolePermissions: RolePermissionConfig[];

  currentUser: User | null;
  currentRole: UserRole;
  currentStudent: StudentProfile | null;
  currentPersonnel: PersonnelProfile | null;
  portalView: PortalView;
  deviceMode: DeviceMode;
  activePeriod: ClearancePeriod | null;
  activeForm: ClearanceForm | null;
  isPhoneLocked: boolean;
  headsUpNotification: NotificationItem | null;
  pushPermissionGranted: boolean;
  syncError: string | null;
  isAuthRestoring: boolean;

  // Actions
  setPortalView: (view: PortalView) => void;
  setDeviceMode: (mode: DeviceMode) => void;
  setIsPhoneLocked: (locked: boolean) => void;
  dismissHeadsUp: () => void;
  requestSystemPushPermission: () => Promise<boolean>;
  authenticateUser: (
    username: string,
    password: string,
    expectedRole?: UserRole | UserRole[]
  ) => Promise<{ success: boolean; role?: UserRole; message?: string }>;
  logout: () => void;

  submitRequirement: (params: {
    assignment_id: string;
    requirement_id: string;
    student_id: string;
    file_name: string;
    file_url?: string;
    file_type?: string;
    file_size_kb?: number;
  }) => void;
  reviewSubmission: (params: {
    submission_id: string;
    status: 'Approved' | 'Rejected' | 'With Remarks';
    remarks?: string;
    reviewer_personnel_id: string;
  }) => void;

  saveSignature: (personnel_id: string, signature_data: string) => DigitalSignature;
  signClearanceForStudent: (personnel_id: string, student_id: string) => void;
  revokeClearanceSignatureForStudent: (params: {
    personnel_id: string;
    student_id: string;
    reason?: string;
  }) => void;

  addRequirement: (req: Omit<ClearanceRequirement, 'requirement_id' | 'created_at' | 'updated_at'>) => void;
  updateRequirement: (requirement_id: string, updates: Partial<ClearanceRequirement>) => void;
  deleteRequirement: (requirement_id: string) => void;

  addClearanceForm: (form: Omit<ClearanceForm, 'clearance_form_id' | 'created_at' | 'updated_at'>) => void;
  updateClearanceForm: (clearance_form_id: string, updates: Partial<ClearanceForm>) => void;
  deleteClearanceForm: (clearance_form_id: string) => void;

  addClearancePeriod: (period: Omit<ClearancePeriod, 'period_id' | 'created_at' | 'updated_at'>) => void;
  updateClearancePeriod: (period_id: string, updates: Partial<ClearancePeriod>) => void;
  deleteClearancePeriod: (period_id: string) => void;

  addUser: (params: {
    name: string;
    email: string;
    role: UserRole;
    username?: string;
    studentNumber?: string;
    employeeNumber?: string;
    schoolLevel?: string;
    gradeLevel?: string;
    section?: string;
    office?: string;
    position?: string;
    assignedSubject?: string;
    userId?: string;
    studentId?: string;
    personnelId?: string;
    firstName?: string;
    middleName?: string;
    lastName?: string;
    suffix?: string;
    schoolYear?: string;
  }) => void;
  deleteUser: (userId: string) => Promise<void>;
  toggleUserStatus: (userId: string, nextStatus: 0 | 1) => Promise<void>;
  updateAdminStudent: (student_id: string, updates: AdminStudentUpdate) => Promise<void>;
  updateAdminPersonnel: (personnel_id: string, updates: AdminPersonnelUpdate) => Promise<void>;
  updateStudentProfile: (student_id: string, updates: Partial<StudentProfile>) => void;
  updatePersonnelProfile: (personnel_id: string, updates: Partial<PersonnelProfile>) => void;
  updateRolePermissions: (role_id: string, permissions: string[]) => void;
  recordAudit: (action: string, entity_type: string, details: string, entity_id?: string) => void;

  markNotificationRead: (notification_id: string) => void;
  markAllNotificationsRead: () => void;
  resetAllData: () => Promise<void>;
  refreshState: () => Promise<void>;
  getStudentProgress: (student_id: string) => {
    percentage: number;
    total: number;
    approved: number;
    pending: number;
    withRemarks: number;
    allSigned: boolean;
  };
}

const STORAGE_KEY = 'sia_clearpass_cache_v4';

const readApiResponse = async (response: Response): Promise<Record<string, unknown>> => {
  const body = await response.text();
  if (!body.trim()) {
    throw new Error(`Server returned an empty response (${response.status}).`);
  }
  try {
    const result: unknown = JSON.parse(body);
    if (result && typeof result === 'object' && !Array.isArray(result)) {
      return result as Record<string, unknown>;
    }
    throw new Error('Server returned an invalid response.');
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Server returned a non-JSON response (${response.status}).`);
    }
    throw error;
  }
};

const makePersonnelSignatory = (
  profile: PersonnelProfile,
  order: number,
  activeFormId: string,
  existing?: ClearanceSignatory
): ClearanceSignatory => {
  const office = profile.office.trim();
  const normalizedOffice = office.toLowerCase();
  const departmentCode = normalizedOffice.includes('science')
    ? 'SCIENCE'
    : normalizedOffice.includes('cashier') || normalizedOffice.includes('finance') || normalizedOffice.includes('accounting')
      ? 'CASHIER'
      : normalizedOffice.includes('library') || normalizedOffice.includes('resource')
        ? 'LIBRARY'
        : normalizedOffice.includes('guidance')
          ? 'GUIDANCE'
          : normalizedOffice.includes('registrar') || normalizedOffice.includes('adviser') || normalizedOffice.includes('academic')
            ? 'ADVISER'
            : normalizedOffice.includes('principal') || normalizedOffice.includes('administration')
              ? 'PRINCIPAL'
              : normalizedOffice.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').toUpperCase() || 'GENERAL';
  const departmentName = office.endsWith('Department') ? office : `${office} Department`;

  return {
    signatory_id: existing?.signatory_id || `sig_${profile.personnel_id}`,
    clearance_form_id: existing?.clearance_form_id || activeFormId || '',
    personnel_id: profile.personnel_id,
    personnel_name: profile.full_name,
    office_role: profile.position.toLowerCase().includes('head') || profile.position.toLowerCase().includes('signatory')
      ? profile.position
      : `${departmentName} Head`,
    is_department_head: true,
    department_code: departmentCode,
    signatory_order: existing?.signatory_order || order,
    status: profile.status,
    assigned_by: existing?.assigned_by || 'usr_admin',
  };
};

const ClearPassContext = createContext<ClearPassContextType | undefined>(undefined);

export const ClearPassProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [students, setStudents] = useState<StudentProfile[]>(INITIAL_STUDENTS);
  const [personnel, setPersonnel] = useState<PersonnelProfile[]>(INITIAL_PERSONNEL);
  const [clearanceForms, setClearanceForms] = useState<ClearanceForm[]>(INITIAL_CLEARANCE_FORMS);
  const [clearancePeriods, setClearancePeriods] = useState<ClearancePeriod[]>(INITIAL_CLEARANCE_PERIODS);
  const [signatories, setSignatories] = useState<ClearanceSignatory[]>(INITIAL_SIGNATORIES);
  const [requirements, setRequirements] = useState<ClearanceRequirement[]>(INITIAL_REQUIREMENTS);
  const [assignments, setAssignments] = useState<StudentRequirementAssignment[]>(INITIAL_STUDENT_ASSIGNMENTS);
  const [submissions, setSubmissions] = useState<RequirementSubmission[]>(INITIAL_SUBMISSIONS);
  const [records, setRecords] = useState<ClearanceRecord[]>(INITIAL_CLEARANCE_RECORDS);
  const [signatures, setSignatures] = useState<DigitalSignature[]>(INITIAL_DIGITAL_SIGNATURES);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [rolePermissions, setRolePermissions] = useState<RolePermissionConfig[]>(INITIAL_ROLE_PERMISSIONS);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentRole, setCurrentRole] = useState<UserRole>('Student');
  const [portalView, setPortalView] = useState<PortalView>('admin');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('responsive');
  const [isPhoneLocked, setIsPhoneLocked] = useState(false);
  const [headsUpNotification, setHeadsUpNotification] = useState<NotificationItem | null>(null);
  const [pushPermissionGranted, setPushPermissionGranted] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isAuthRestoring, setIsAuthRestoring] = useState<boolean>(() => Boolean(getSessionToken()));

  const isDirtyRef = useRef(false);
  const syncClientId = useRef(`client_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const serverRevisionRef = useRef<number>(0);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hydrateFromServerState = useCallback((state: Partial<ClearPassAppState>, revision?: number) => {
    isDirtyRef.current = false;
    if (Array.isArray(state.users)) setUsers(state.users);
    if (Array.isArray(state.students)) setStudents(state.students);
    if (Array.isArray(state.personnel)) setPersonnel(state.personnel);
    if (Array.isArray(state.clearanceForms)) setClearanceForms(state.clearanceForms);
    if (Array.isArray(state.clearancePeriods)) setClearancePeriods(state.clearancePeriods);
    if (Array.isArray(state.signatories)) setSignatories(state.signatories);
    if (Array.isArray(state.requirements)) setRequirements(state.requirements);
    if (Array.isArray(state.assignments)) setAssignments(state.assignments);
    if (Array.isArray(state.submissions)) setSubmissions(state.submissions);
    if (Array.isArray(state.records)) setRecords(state.records);
    if (Array.isArray(state.signatures)) setSignatures(state.signatures);
    if (Array.isArray(state.notifications)) setNotifications(state.notifications);
    if (Array.isArray(state.auditLogs)) setAuditLogs(state.auditLogs);
    if (Array.isArray(state.rolePermissions)) setRolePermissions(state.rolePermissions);
    if (typeof revision === 'number') serverRevisionRef.current = revision;
  }, []);

  const markDirty = () => {
    isDirtyRef.current = true;
  };

  // Restore active session on first load if session token exists
  useEffect(() => {
    const token = getSessionToken();
    if (!token) {
      setIsAuthRestoring(false);
      return;
    }

    let cancelled = false;
    const restoreSession = async () => {
      try {
        const res = await apiFetch('/api/auth/me', { cache: 'no-store' });
        if (!res.ok) {
          appStorage.removeItem('sia_clearpass_session');
          if (!cancelled) setCurrentUser(null);
          return;
        }
        const data = await res.json();
        if (!cancelled && data.success && data.user) {
          const restoredUser = data.user as User;
          setCurrentUser(restoredUser);
          setCurrentRole(restoredUser.role);
          setPortalView(
            restoredUser.role === 'Administrator'
              ? 'admin'
              : restoredUser.role === 'Personnel'
                ? 'personnel'
                : 'student'
          );
        }
      } catch {
        // Keep silent if offline
      } finally {
        if (!cancelled) setIsAuthRestoring(false);
      }
    };

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshState = useCallback(async () => {
    if (!getSessionToken()) return;
    try {
      const response = await apiFetch('/api/state', { cache: 'no-store' });
      if (response.status === 401) {
        appStorage.removeItem('sia_clearpass_session');
        setCurrentUser(null);
        setSyncError('Your session expired. Sign in again to continue.');
        return;
      }
      const result = await response.json();
      if (response.ok && result.success && result.state) {
        hydrateFromServerState(result.state, Number(result.revision ?? 0));
        setSyncError(null);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to fetch server state.';
      setSyncError(msg);
    }
  }, [hydrateFromServerState]);

  // Load state & subscribe to instant SSE push updates when signed in (no polling lag!)
  useEffect(() => {
    if (!currentUser) return;
    let active = true;

    void refreshState();

    const realtime = connectRealtime(realtimeUrl(), {
      onOpen: () => {
        if (active) setSyncError(null);
      },
      onMessage: (message) => {
        try {
          const event = JSON.parse(message.data);
          const isOwnUpdate =
            event.type === 'STATE_UPDATED' && event.data?.source === syncClientId.current;
          if (!isOwnUpdate && event.type !== 'CONNECTED' && event.type !== 'HEARTBEAT') {
            void refreshState();
          }
        } catch {
          // Ignore malformed heartbeat
        }
      },
      onError: () => {
        // Do not nag user with a 2s polling error banner; SSE reconnects automatically via retry: 2000
      },
    });

    return () => {
      active = false;
      realtime?.close();
    };
  }, [currentUser, refreshState]);

  // Debounced server persistence ONLY when local state has been dirtied by a mutation
  useEffect(() => {
    if (!currentUser || !isDirtyRef.current) return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      if (!isDirtyRef.current || !getSessionToken()) return;
      isDirtyRef.current = false;
      const snapshot: ClearPassAppState = {
        users,
        students,
        personnel,
        clearanceForms,
        clearancePeriods,
        signatories,
        requirements,
        assignments,
        submissions,
        records,
        signatures,
        notifications,
        auditLogs,
        rolePermissions,
      };
      try {
        const res = await apiFetch('/api/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state: snapshot, source: syncClientId.current }),
        });
        if (res.status === 401) {
          appStorage.removeItem('sia_clearpass_session');
          setCurrentUser(null);
          return;
        }
        const data = await res.json();
        if (data.success && typeof data.revision === 'number') {
          serverRevisionRef.current = data.revision;
          setSyncError(null);
        }
      } catch (err) {
        console.error('[ClearPass sync save error]:', err);
      }
    }, 120);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    currentUser,
    users,
    students,
    personnel,
    clearanceForms,
    clearancePeriods,
    signatories,
    requirements,
    assignments,
    submissions,
    records,
    signatures,
    notifications,
    auditLogs,
    rolePermissions,
  ]);

  // Keep lightweight offline cache without blocking render
  useEffect(() => {
    try {
      appStorage.setItem(STORAGE_KEY, String(serverRevisionRef.current));
    } catch {
      // Ignore storage quota
    }
  }, [users.length, assignments.length, submissions.length]);

  const activePeriod =
    clearancePeriods.find((p) => p.status === 'Ongoing') || clearancePeriods[0] || null;
  const activeForm =
    clearanceForms.find((f) => f.status === 1) || clearanceForms[0] || null;

  const currentStudent =
    currentUser && currentUser.role === 'Student'
      ? students.find((s) => s.user_id === currentUser.user_id) || null
      : null;

  const currentPersonnel =
    currentUser && currentUser.role === 'Personnel'
      ? personnel.find((p) => p.user_id === currentUser.user_id) || null
      : null;

  const playNotificationChime = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch {
      // Audio unavailable
    }
  };

  const dispatchPush = useCallback((item: NotificationItem) => {
    playNotificationChime();
    setHeadsUpNotification(item);
    setTimeout(() => {
      setHeadsUpNotification((cur) =>
        cur?.notification_id === item.notification_id ? null : cur
      );
    }, 5500);

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(item.title, {
          body: item.message,
          icon: '/src/assets/images/sia_school_logo.jpg',
        });
      } catch {
        // Notification API blocked in iframe
      }
    }
  }, []);

  const requestSystemPushPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const res = await Notification.requestPermission();
        const granted = res === 'granted';
        setPushPermissionGranted(granted);
        return granted;
      } catch {
        return false;
      }
    }
    return false;
  };

  const dismissHeadsUp = () => setHeadsUpNotification(null);

  const recordAudit = useCallback(
    (action: string, entity_type: string, details: string, entity_id?: string) => {
      const entry: AuditLogEntry = {
        audit_id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actor_user_id: currentUser?.user_id || 'usr_system',
        actor_username: currentUser?.username || currentUser?.email?.split('@')[0] || 'system',
        actor_role: currentUser?.role || 'System',
        action,
        entity_type,
        entity_id,
        details,
      };
      markDirty();
      setAuditLogs((prev) => [entry, ...prev].slice(0, 300));
    },
    [currentUser]
  );

  const authenticateUser = async (
    username: string,
    password: string,
    expectedRole?: UserRole | UserRole[]
  ) => {
    try {
      const response = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, expectedRole }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        return { success: false, message: result.message || 'Invalid username or password.' };
      }

      const allowed = expectedRole
        ? Array.isArray(expectedRole)
          ? expectedRole
          : [expectedRole]
        : null;
      if (allowed && !allowed.includes(result.role)) {
        return { success: false, message: 'Invalid login credentials for the selected portal.' };
      }

      if (result.sessionToken) {
        appStorage.setItem('sia_clearpass_session', result.sessionToken);
      }

      const authenticatedUser: User = {
        user_id: result.user.user_id,
        auth_user_id: result.user.auth_user_id || `auth_${result.user.user_id}`,
        username: result.user.username,
        name: result.user.name,
        email: result.user.email || `${result.user.username}@sia.edu.ph`,
        role: result.role,
        status: result.user.status ?? 1,
        created_at: result.user.created_at || new Date().toISOString(),
        updated_at: result.user.updated_at || new Date().toISOString(),
      };

      setCurrentRole(result.role);
      setCurrentUser(authenticatedUser);
      setPortalView(
        result.role === 'Administrator'
          ? 'admin'
          : result.role === 'Personnel'
            ? 'personnel'
            : 'student'
      );
      setSyncError(null);
      return { success: true, role: result.role as UserRole };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Server unreachable.';
      setSyncError(message);
      return { success: false, message: 'Unable to reach authentication server.' };
    }
  };

  const logout = () => {
    void apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    appStorage.removeItem('sia_clearpass_session');
    setCurrentUser(null);
    isDirtyRef.current = false;
  };

  const getStudentProgress = useCallback(
    (student_id: string) => {
      const studentAssignments = assignments.filter((a) => a.student_id === student_id);
      if (studentAssignments.length === 0) {
        return { percentage: 0, total: 0, approved: 0, pending: 0, withRemarks: 0, allSigned: false };
      }
      const total = studentAssignments.length;
      const approved = studentAssignments.filter((a) => a.status === 'Approved').length;
      const pending = studentAssignments.filter(
        (a) => a.status === 'Pending' || a.status === 'Submitted'
      ).length;
      const withRemarks = studentAssignments.filter(
        (a) => a.status === 'With Remarks' || a.status === 'Rejected'
      ).length;
      const percentage = Math.round((approved / total) * 100);
      const allSigned = approved === total;
      return { percentage, total, approved, pending, withRemarks, allSigned };
    },
    [assignments]
  );

  const submitRequirement = ({
    assignment_id,
    requirement_id,
    student_id,
    file_name,
    file_url = '',
    file_type = 'application/pdf',
    file_size_kb = 250,
  }: {
    assignment_id: string;
    requirement_id: string;
    student_id: string;
    file_name: string;
    file_url?: string;
    file_type?: string;
    file_size_kb?: number;
  }) => {
    const now = new Date().toISOString();
    const submissionId = `sub_${Date.now()}`;
    const finalUrl =
      file_url ||
      `data:text/plain;charset=utf-8,${encodeURIComponent(`Submitted Requirement File: ${file_name}\nTimestamp: ${now}`)}`;

    const newSub: RequirementSubmission = {
      submission_id: submissionId,
      assignment_id,
      student_id,
      requirement_id,
      file_name,
      file_url: finalUrl,
      file_type,
      file_size_kb,
      submission_status: 'Pending',
      submitted_at: now,
      updated_at: now,
    };

    markDirty();
    setSubmissions((prev) => [newSub, ...prev.filter((s) => s.assignment_id !== assignment_id)]);
    setAssignments((prev) =>
      prev.map((a) =>
        a.assignment_id === assignment_id
          ? { ...a, status: 'Submitted', remarks: undefined, updated_at: now }
          : a
      )
    );

    const req = requirements.find((r) => r.requirement_id === requirement_id);
    const std = students.find((s) => s.student_id === student_id);
    const targetPers =
      personnel.find((p) => p.personnel_id === req?.personnel_id) ||
      personnel.find(
        (p) =>
          p.assigned_subject.toLowerCase() === req?.category.toLowerCase() ||
          p.office.toLowerCase() === req?.office.toLowerCase()
      ) ||
      personnel[0];

    if (targetPers) {
      const notif: NotificationItem = {
        notification_id: `notif_${Date.now()}`,
        user_id: targetPers.user_id,
        title: 'New Student Submission',
        message: `${std?.first_name || 'Student'} ${std?.last_name || ''} submitted "${file_name}" for ${req?.requirement_name || 'requirement'}.`,
        notification_type: 'Submission',
        related_record_id: submissionId,
        is_read: false,
        created_at: now,
      };
      setNotifications((prev) => [notif, ...prev]);
    }

    recordAudit(
      'SUBMIT_REQUIREMENT',
      'RequirementSubmission',
      `${std ? `${std.last_name}, ${std.first_name}` : student_id} submitted ${file_name} for ${req?.requirement_name || requirement_id}`,
      submissionId
    );
  };

  const reviewSubmission = ({
    submission_id,
    status,
    remarks = '',
    reviewer_personnel_id,
  }: {
    submission_id: string;
    status: 'Approved' | 'Rejected' | 'With Remarks';
    remarks?: string;
    reviewer_personnel_id: string;
  }) => {
    const now = new Date().toISOString();
    const affectedSubmission = submissions.find((item) => item.submission_id === submission_id);
    if (!affectedSubmission) return;

    const affectedStudentId = affectedSubmission.student_id;
    const affectedReqId = affectedSubmission.requirement_id;
    const mappedStatus: AssignmentStatus =
      status === 'Approved' ? 'Approved' : status === 'With Remarks' ? 'With Remarks' : 'Rejected';

    markDirty();
    setSubmissions((prev) =>
      prev.map((s) =>
        s.submission_id === submission_id
          ? {
              ...s,
              submission_status: status,
              remarks: remarks || (status === 'Approved' ? 'Verified and approved' : s.remarks),
              reviewed_by: reviewer_personnel_id,
              reviewed_at: now,
              updated_at: now,
            }
          : s
      )
    );

    const nextAssignments = assignments.map((a) =>
      a.student_id === affectedStudentId && a.requirement_id === affectedReqId
        ? {
            ...a,
            status: mappedStatus,
            remarks: remarks || (status === 'Approved' ? undefined : a.remarks),
            ...(status === 'Approved'
              ? { signed_by_personnel_id: reviewer_personnel_id, signed_at: now }
              : { signed_by_personnel_id: undefined, signed_at: undefined }),
            updated_at: now,
          }
        : a
    );
    setAssignments(nextAssignments);

    const studentAsgs = nextAssignments.filter((a) => a.student_id === affectedStudentId);
    const approvedCount = studentAsgs.filter((a) => a.status === 'Approved').length;
    const newPercent = studentAsgs.length ? Math.round((approvedCount / studentAsgs.length) * 100) : 0;
    const isCleared = newPercent === 100 && studentAsgs.length > 0;

    setRecords((prev) =>
      prev.map((r) =>
        r.student_id === affectedStudentId
          ? {
              ...r,
              progress_percentage: newPercent,
              overall_status: isCleared ? 'Cleared' : newPercent > 0 ? 'In Progress' : 'Pending',
              completed_at: isCleared ? now : undefined,
              updated_at: now,
            }
          : r
      )
    );

    const affectedStudent = students.find((st) => st.student_id === affectedStudentId);
    const studentUser = users.find((u) => u.user_id === affectedStudent?.user_id);
    const req = requirements.find((r) => r.requirement_id === affectedReqId);

    if (studentUser) {
      const notif: NotificationItem = {
        notification_id: `notif_${Date.now()}`,
        user_id: studentUser.user_id,
        title:
          status === 'Approved'
            ? 'Task Approved'
            : status === 'Rejected'
              ? 'Task Rejected'
              : 'Task Remarks',
        message:
          status === 'Approved'
            ? `Your submission for "${req?.requirement_name}" was approved. Progress is now ${newPercent}%.`
            : status === 'Rejected'
              ? `Your submission for "${req?.requirement_name}" was rejected: ${remarks || 'Please re-upload a valid file.'}`
              : `Remarks on "${req?.requirement_name}": ${remarks}`,
        notification_type: status === 'Approved' ? 'Approval' : 'Remark',
        related_record_id: submission_id,
        is_read: false,
        created_at: now,
      };
      const newNotifs: NotificationItem[] = [notif];

      if (isCleared) {
        newNotifs.unshift({
          notification_id: `notif_done_${Date.now() + 1}`,
          user_id: studentUser.user_id,
          title: 'Clearance Completed',
          message:
            'Congratulations! All required school offices have approved your clearance. Your Official Clearance Form is ready to view and download.',
          notification_type: 'Clearance Completed',
          related_record_id: affectedStudentId,
          is_read: false,
          created_at: now,
        });
      }
      setNotifications((prev) => [...newNotifs, ...prev]);
    }

    recordAudit(
      status === 'Approved' ? 'APPROVE_SUBMISSION' : status === 'Rejected' ? 'REJECT_SUBMISSION' : 'SEND_REMARKS',
      'RequirementSubmission',
      `${status} submission "${affectedSubmission.file_name}" for ${affectedStudent ? `${affectedStudent.last_name}, ${affectedStudent.first_name}` : affectedStudentId}`,
      submission_id
    );
  };

  const saveSignature = (personnel_id: string, signature_data: string): DigitalSignature => {
    const now = new Date().toISOString();
    const verCode = `SIA-SIG-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}-VERIFIED`;
    const newSig: DigitalSignature = {
      signature_id: `dsig_${personnel_id}_${Date.now()}`,
      personnel_id,
      signature_data,
      signature_status: 'active',
      verification_code: verCode,
      signed_at: now,
      created_at: now,
    };
    markDirty();
    setSignatures((prev) => [newSig, ...prev.filter((s) => s.personnel_id !== personnel_id)]);
    const signer = personnel.find((p) => p.personnel_id === personnel_id);
    recordAudit(
      'SAVE_DIGITAL_SIGNATURE',
      'DigitalSignature',
      `${signer?.full_name || personnel_id} updated registered digital signature (${verCode})`,
      newSig.signature_id
    );
    return newSig;
  };

  const signClearanceForStudent = (personnel_id: string, student_id: string) => {
    const signer = personnel.find((p) => p.personnel_id === personnel_id);
    const teacherReqs = requirements
      .filter((r) => r.personnel_id === personnel_id || r.category === signer?.assigned_subject)
      .map((r) => r.requirement_id);
    const now = new Date().toISOString();

    const nextAssignments = assignments.map((a) =>
      a.student_id === student_id && teacherReqs.includes(a.requirement_id)
        ? {
            ...a,
            status: 'Approved' as const,
            remarks: undefined,
            signed_by_personnel_id: personnel_id,
            signed_at: now,
            updated_at: now,
          }
        : a
    );
    markDirty();
    setAssignments(nextAssignments);

    setSubmissions((prev) =>
      prev.map((s) =>
        s.student_id === student_id && teacherReqs.includes(s.requirement_id)
          ? {
              ...s,
              submission_status: 'Approved',
              reviewed_by: personnel_id,
              reviewed_at: now,
              updated_at: now,
            }
          : s
      )
    );

    const studentAsgs = nextAssignments.filter((a) => a.student_id === student_id);
    const approvedCount = studentAsgs.filter((a) => a.status === 'Approved').length;
    const newPercent = studentAsgs.length ? Math.round((approvedCount / studentAsgs.length) * 100) : 0;
    const isCleared = newPercent === 100 && studentAsgs.length > 0;

    setRecords((prev) =>
      prev.map((r) =>
        r.student_id === student_id
          ? {
              ...r,
              progress_percentage: newPercent,
              overall_status: isCleared ? 'Cleared' : 'In Progress',
              completed_at: isCleared ? now : undefined,
              updated_at: now,
            }
          : r
      )
    );

    const std = students.find((s) => s.student_id === student_id);
    if (std) {
      const studentUser = users.find((u) => u.user_id === std.user_id);
      if (studentUser) {
        const items: NotificationItem[] = [
          {
            notification_id: `notif_sig_${Date.now()}`,
            user_id: studentUser.user_id,
            title: `${signer?.assigned_subject || 'Department'} Signed`,
            message: `${signer?.full_name || 'Personnel'} approved and digitally signed your ${signer?.assigned_subject || ''} clearance.`,
            notification_type: 'Approval',
            related_record_id: student_id,
            is_read: false,
            created_at: now,
          },
        ];
        if (isCleared) {
          items.unshift({
            notification_id: `notif_done_${Date.now() + 1}`,
            user_id: studentUser.user_id,
            title: 'Clearance Completed',
            message:
              'Congratulations! All required signatories have signed your clearance. Download your official form now.',
            notification_type: 'Clearance Completed',
            related_record_id: student_id,
            is_read: false,
            created_at: now,
          });
        }
        setNotifications((prev) => [...items, ...prev]);
      }
    }

    recordAudit(
      'SIGN_CLEARANCE',
      'ClearanceRecord',
      `${signer?.full_name || personnel_id} digitally signed ${signer?.assigned_subject || ''} clearance for ${std ? `${std.last_name}, ${std.first_name}` : student_id}`,
      student_id
    );
  };

  const revokeClearanceSignatureForStudent = ({
    personnel_id,
    student_id,
    reason = 'Signature reverted by personnel for verification',
  }: {
    personnel_id: string;
    student_id: string;
    reason?: string;
  }) => {
    const signer = personnel.find((p) => p.personnel_id === personnel_id) || currentPersonnel;
    const teacherReqs = requirements
      .filter((r) => r.personnel_id === personnel_id || r.category === signer?.assigned_subject)
      .map((r) => r.requirement_id);
    const now = new Date().toISOString();

    const nextAssignments = assignments.map((a) =>
      a.student_id === student_id && teacherReqs.includes(a.requirement_id)
        ? {
            ...a,
            status: 'With Remarks' as const,
            remarks: reason,
            signed_by_personnel_id: undefined,
            signed_at: undefined,
            updated_at: now,
          }
        : a
    );
    markDirty();
    setAssignments(nextAssignments);

    setSubmissions((prev) =>
      prev.map((s) =>
        s.student_id === student_id && teacherReqs.includes(s.requirement_id)
          ? {
              ...s,
              submission_status: 'With Remarks',
              remarks: reason,
              updated_at: now,
            }
          : s
      )
    );

    const studentAsgs = nextAssignments.filter((a) => a.student_id === student_id);
    const approvedCount = studentAsgs.filter((a) => a.status === 'Approved').length;
    const newPercent = studentAsgs.length ? Math.round((approvedCount / studentAsgs.length) * 100) : 0;

    setRecords((prev) =>
      prev.map((r) =>
        r.student_id === student_id
          ? {
              ...r,
              progress_percentage: newPercent,
              overall_status: newPercent > 0 ? 'In Progress' : 'Pending',
              completed_at: undefined,
              updated_at: now,
            }
          : r
      )
    );

    const std = students.find((s) => s.student_id === student_id);
    if (std) {
      const studentUser = users.find((u) => u.user_id === std.user_id);
      if (studentUser) {
        setNotifications((prev) => [
          {
            notification_id: `notif_rev_${Date.now()}`,
            user_id: studentUser.user_id,
            title: `Signature Revoked · ${signer?.assigned_subject || 'Clearance'}`,
            message: `${signer?.full_name || 'Personnel'} reverted clearance approval: "${reason}".`,
            notification_type: 'Remark',
            related_record_id: student_id,
            is_read: false,
            created_at: now,
          },
          ...prev,
        ]);
      }
    }

    recordAudit(
      'REVOKE_SIGNATURE',
      'ClearanceRecord',
      `${signer?.full_name || personnel_id} revoked signature for ${std ? `${std.last_name}, ${std.first_name}` : student_id}: ${reason}`,
      student_id
    );
  };

  const addRequirement = (
    req: Omit<ClearanceRequirement, 'requirement_id' | 'created_at' | 'updated_at'>
  ) => {
    const now = new Date().toISOString();
    const newReqId = `req_${Date.now()}`;
    const newRequirement: ClearanceRequirement = {
      ...req,
      requirement_id: newReqId,
      created_at: now,
      updated_at: now,
    };

    const targetStudents = students.filter(
      (s) =>
        (!req.school_level ||
          req.school_level === 'All School Level' ||
          s.school_level === req.school_level) &&
        (!req.grade_level || req.grade_level === 'All Grades' || s.grade_level === req.grade_level) &&
        (!req.section || req.section === 'All Sections' || s.section === req.section)
    );

    const newAssignments: StudentRequirementAssignment[] = targetStudents.map((s) => ({
      assignment_id: `asg_${s.student_id}_${newReqId}`,
      student_id: s.student_id,
      requirement_id: newReqId,
      period_id: activePeriod?.period_id || clearancePeriods[0]?.period_id || '',
      status: 'Pending',
      assigned_by: req.created_by,
      assigned_at: now,
      updated_at: now,
    }));

    markDirty();
    setRequirements((prev) => [...prev, newRequirement]);
    setAssignments((prev) => [...prev, ...newAssignments]);
    recordAudit(
      'CREATE_REQUIREMENT',
      'ClearanceRequirement',
      `Posted requirement "${req.requirement_name}" (${req.category}) to ${targetStudents.length} student(s)`,
      newReqId
    );
  };

  const updateRequirement = (requirement_id: string, updates: Partial<ClearanceRequirement>) => {
    const now = new Date().toISOString();
    markDirty();
    setRequirements((prev) =>
      prev.map((r) => (r.requirement_id === requirement_id ? { ...r, ...updates, updated_at: now } : r))
    );
    recordAudit(
      'UPDATE_REQUIREMENT',
      'ClearanceRequirement',
      `Updated clearance requirement "${updates.requirement_name || requirement_id}"`,
      requirement_id
    );
  };

  const deleteRequirement = (requirement_id: string) => {
    const target = requirements.find((r) => r.requirement_id === requirement_id);
    markDirty();
    setRequirements((prev) => prev.filter((r) => r.requirement_id !== requirement_id));
    setAssignments((prev) => prev.filter((a) => a.requirement_id !== requirement_id));
    setSubmissions((prev) => prev.filter((s) => s.requirement_id !== requirement_id));
    recordAudit(
      'DELETE_REQUIREMENT',
      'ClearanceRequirement',
      `Removed clearance requirement "${target?.requirement_name || requirement_id}"`,
      requirement_id
    );
  };

  const addClearanceForm = (
    form: Omit<ClearanceForm, 'clearance_form_id' | 'created_at' | 'updated_at'>
  ) => {
    const now = new Date().toISOString();
    const newForm: ClearanceForm = {
      ...form,
      clearance_form_id: `form_${Date.now()}`,
      created_at: now,
      updated_at: now,
    };
    markDirty();
    setClearanceForms((prev) => [newForm, ...prev]);
    recordAudit(
      'CREATE_CLEARANCE_FORM',
      'ClearanceForm',
      `Created clearance form "${form.form_name}" (${form.school_year} · ${form.term})`,
      newForm.clearance_form_id
    );
  };

  const updateClearanceForm = (clearance_form_id: string, updates: Partial<ClearanceForm>) => {
    const now = new Date().toISOString();
    markDirty();
    setClearanceForms((prev) =>
      prev.map((f) =>
        f.clearance_form_id === clearance_form_id ? { ...f, ...updates, updated_at: now } : f
      )
    );
    recordAudit(
      'UPDATE_CLEARANCE_FORM',
      'ClearanceForm',
      `Updated clearance form "${updates.form_name || clearance_form_id}"`,
      clearance_form_id
    );
  };

  const deleteClearanceForm = (clearance_form_id: string) => {
    const target = clearanceForms.find((f) => f.clearance_form_id === clearance_form_id);
    markDirty();
    setClearanceForms((prev) => prev.filter((f) => f.clearance_form_id !== clearance_form_id));
    recordAudit(
      'DELETE_CLEARANCE_FORM',
      'ClearanceForm',
      `Deleted clearance form "${target?.form_name || clearance_form_id}"`,
      clearance_form_id
    );
  };

  const addClearancePeriod = (
    period: Omit<ClearancePeriod, 'period_id' | 'created_at' | 'updated_at'>
  ) => {
    const now = new Date().toISOString();
    const newPeriod: ClearancePeriod = {
      ...period,
      period_id: `period_${Date.now()}`,
      created_at: now,
      updated_at: now,
    };
    markDirty();
    setClearancePeriods((prev) => [newPeriod, ...prev]);
    recordAudit(
      'CREATE_CLEARANCE_PERIOD',
      'ClearancePeriod',
      `Created clearance period SY ${period.school_year} ${period.school_level} (${period.term})`,
      newPeriod.period_id
    );
  };

  const updateClearancePeriod = (period_id: string, updates: Partial<ClearancePeriod>) => {
    const now = new Date().toISOString();
    markDirty();
    setClearancePeriods((prev) =>
      prev.map((p) => (p.period_id === period_id ? { ...p, ...updates, updated_at: now } : p))
    );
    recordAudit(
      'UPDATE_CLEARANCE_PERIOD',
      'ClearancePeriod',
      `Updated clearance period ${period_id} (${updates.status || 'configuration'})`,
      period_id
    );
  };

  const deleteClearancePeriod = (period_id: string) => {
    const target = clearancePeriods.find((p) => p.period_id === period_id);
    markDirty();
    setClearancePeriods((prev) => prev.filter((p) => p.period_id !== period_id));
    recordAudit(
      'DELETE_CLEARANCE_PERIOD',
      'ClearancePeriod',
      `Deleted clearance period SY ${target?.school_year || period_id}`,
      period_id
    );
  };

  const addUser: ClearPassContextType['addUser'] = (params) => {
    const now = new Date().toISOString();
    const userId = params.userId || `usr_${Date.now()}`;
    const newUser: User = {
      user_id: userId,
      auth_user_id: `auth_${userId}`,
      username: params.username,
      name: params.name,
      email: params.email,
      role: params.role,
      status: 1,
      created_at: now,
      updated_at: now,
    };

    markDirty();
    setUsers((prev) => (prev.some((u) => u.user_id === userId) ? prev : [...prev, newUser]));

    if (params.role === 'Student') {
      const nameParts = params.name.split(' ');
      const newStudent: StudentProfile = {
        student_id: params.studentId || `std_${Date.now()}`,
        user_id: userId,
        student_number:
          params.studentNumber || String(Math.floor(100000000000 + Math.random() * 900000000000)),
        first_name: params.firstName || nameParts[0] || 'Student',
        middle_name: params.middleName ?? '',
        last_name: params.lastName || nameParts[nameParts.length - 1] || '',
        suffix: params.suffix || '',
        grade_level: params.gradeLevel || 'Grade 9',
        section: params.section || 'Rose',
        school_level: params.schoolLevel || 'Junior High School',
        school_year: params.schoolYear || '2026-2027',
        status: 1,
        created_at: now,
        updated_at: now,
      };
      setStudents((prev) =>
        prev.some((s) => s.student_id === newStudent.student_id) ? prev : [...prev, newStudent]
      );

      const matchingReqs = requirements.filter(
        (r) =>
          (!r.grade_level || r.grade_level === 'All Grades' || r.grade_level === newStudent.grade_level) &&
          (!r.section || r.section === 'All Sections' || r.section === newStudent.section)
      );
      if (activePeriod) {
        const studentAsgs: StudentRequirementAssignment[] = matchingReqs.map((r) => ({
          assignment_id: `asg_${newStudent.student_id}_${r.requirement_id}`,
          student_id: newStudent.student_id,
          requirement_id: r.requirement_id,
          period_id: activePeriod.period_id,
          status: 'Pending',
          assigned_by: 'usr_admin',
          assigned_at: now,
          updated_at: now,
        }));
        setAssignments((prev) => [...prev, ...studentAsgs]);
        if (activeForm) {
          setRecords((prev) => [
            ...prev,
            {
              clearance_record_id: `rec_${newStudent.student_id}_${activePeriod.period_id}`,
              student_id: newStudent.student_id,
              clearance_form_id: activeForm.clearance_form_id,
              period_id: activePeriod.period_id,
              school_year: activePeriod.school_year,
              term: activePeriod.term,
              overall_status: 'Pending',
              progress_percentage: 0,
              created_at: now,
              updated_at: now,
            },
          ]);
        }
      }
    } else if (params.role === 'Personnel') {
      const newPersonnel: PersonnelProfile = {
        personnel_id: params.personnelId || `per_${Date.now()}`,
        user_id: userId,
        employee_number: params.employeeNumber || String(Math.floor(1000 + Math.random() * 9000)),
        full_name: params.name,
        office: params.office || 'Academic Faculty',
        position: params.position || 'Subject Teacher & Signatory',
        assigned_subject: params.assignedSubject || 'General Academics',
        assigned_grade_level: params.gradeLevel || 'All Grades',
        assigned_section: params.section || 'All Sections',
        is_department_head: true,
        department_head_title: params.position || 'Authorized Department Head',
        status: 1,
        created_at: now,
        updated_at: now,
      };
      setPersonnel((prev) =>
        prev.some((p) => p.personnel_id === newPersonnel.personnel_id)
          ? prev
          : [...prev, newPersonnel]
      );
      setSignatories((prev) => {
        const existing = prev.find((sig) => sig.personnel_id === newPersonnel.personnel_id);
        const order = existing?.signatory_order || prev.length + 1;
        const nextSig = makePersonnelSignatory(
          newPersonnel,
          order,
          activeForm?.clearance_form_id || '',
          existing
        );
        return existing
          ? prev.map((sig) => (sig.personnel_id === newPersonnel.personnel_id ? nextSig : sig))
          : [...prev, nextSig];
      });
    }
  };

  const deleteUser = async (userId: string) => {
    if (users.some((u) => u.user_id === userId && u.role === 'Administrator')) {
      throw new Error('Administrator accounts cannot be deleted.');
    }

    const response = await apiFetch(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
    const result = await readApiResponse(response);
    if (!response.ok || !result.success) {
      throw new Error(
        typeof result.message === 'string' ? result.message : `Failed to delete user (${response.status}).`
      );
    }

    const deletedPersonnelIds = personnel
      .filter((p) => p.user_id === userId)
      .map((p) => p.personnel_id);
    const deletedStudentIds = students
      .filter((s) => s.user_id === userId)
      .map((s) => s.student_id);

    setUsers((prev) => prev.filter((u) => u.user_id !== userId));
    setStudents((prev) => prev.filter((s) => s.user_id !== userId));
    setPersonnel((prev) => prev.filter((p) => p.user_id !== userId));
    setSignatories((prev) => prev.filter((sig) => !deletedPersonnelIds.includes(sig.personnel_id)));
    setSignatures((prev) => prev.filter((sig) => !deletedPersonnelIds.includes(sig.personnel_id)));
    setAssignments((prev) => prev.filter((a) => !deletedStudentIds.includes(a.student_id)));
    setRecords((prev) => prev.filter((r) => !deletedStudentIds.includes(r.student_id)));
    void refreshState();
  };

  const toggleUserStatus = async (userId: string, nextStatus: 0 | 1) => {
    const response = await apiFetch(`/api/users/${encodeURIComponent(userId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const result = await readApiResponse(response);
    if (!response.ok || !result.success) {
      throw new Error(
        typeof result.message === 'string'
          ? result.message
          : `Failed to update status (${response.status}).`
      );
    }
    const now = new Date().toISOString();
    setUsers((prev) =>
      prev.map((u) => (u.user_id === userId ? { ...u, status: nextStatus, updated_at: now } : u))
    );
    setStudents((prev) =>
      prev.map((s) => (s.user_id === userId ? { ...s, status: nextStatus, updated_at: now } : s))
    );
    setPersonnel((prev) =>
      prev.map((p) => (p.user_id === userId ? { ...p, status: nextStatus, updated_at: now } : p))
    );
    void refreshState();
  };

  const updateAdminStudent = async (student_id: string, updates: AdminStudentUpdate) => {
    const response = await apiFetch(`/api/students/${encodeURIComponent(student_id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    const result = await readApiResponse(response);
    if (!response.ok || !result.success) {
      throw new Error(
        typeof result.message === 'string'
          ? result.message
          : `Failed to update student (${response.status}).`
      );
    }

    const updatedStudent = result.student as StudentProfile;
    const updatedAccount = result.user as { username?: string; email?: string; name?: string } | undefined;
    const fullName = `${updatedStudent.last_name}, ${updatedStudent.first_name}${updatedStudent.middle_name ? ` ${updatedStudent.middle_name}` : ''}${updatedStudent.suffix ? ` ${updatedStudent.suffix}` : ''}`.trim();

    setStudents((prev) =>
      prev.map((student) =>
        student.student_id === student_id
          ? { ...student, ...updatedStudent, updated_at: new Date().toISOString() }
          : student
      )
    );
    setUsers((prev) =>
      prev.map((user) =>
        user.user_id === updatedStudent.user_id
          ? {
              ...user,
              username: updatedAccount?.username ?? updates.username ?? user.username,
              email: updatedAccount?.email ?? user.email,
              name: updatedAccount?.name ?? fullName,
              updated_at: new Date().toISOString(),
            }
          : user
      )
    );
    void refreshState();
  };

  const updateAdminPersonnel = async (personnel_id: string, updates: AdminPersonnelUpdate) => {
    const response = await apiFetch(`/api/personnel/${encodeURIComponent(personnel_id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    const result = await readApiResponse(response);
    if (!response.ok || !result.success) {
      throw new Error(
        typeof result.message === 'string'
          ? result.message
          : `Failed to update personnel (${response.status}).`
      );
    }

    const updatedPersonnel = result.personnel as PersonnelProfile;
    const updatedUser = result.user as { username?: string } | undefined;
    setPersonnel((prev) =>
      prev.map((person) =>
        person.personnel_id === personnel_id
          ? { ...person, ...updatedPersonnel, updated_at: new Date().toISOString() }
          : person
      )
    );
    setSignatories((prev) => {
      const existing = prev.find((sig) => sig.personnel_id === personnel_id);
      const nextSig = makePersonnelSignatory(
        { ...updatedPersonnel, is_department_head: true },
        existing?.signatory_order || prev.length + 1,
        activeForm?.clearance_form_id || '',
        existing
      );
      return existing
        ? prev.map((sig) => (sig.personnel_id === personnel_id ? nextSig : sig))
        : [...prev, nextSig];
    });
    setUsers((prev) =>
      prev.map((user) =>
        user.user_id === updatedPersonnel.user_id
          ? {
              ...user,
              name: updatedPersonnel.full_name,
              ...(updatedUser?.username ? { username: updatedUser.username } : {}),
              updated_at: new Date().toISOString(),
            }
          : user
      )
    );
    void refreshState();
  };

  const updateStudentProfile = (student_id: string, updates: Partial<StudentProfile>) => {
    markDirty();
    setStudents((prev) =>
      prev.map((s) =>
        s.student_id === student_id ? { ...s, ...updates, updated_at: new Date().toISOString() } : s
      )
    );
  };

  const updatePersonnelProfile = (personnel_id: string, updates: Partial<PersonnelProfile>) => {
    markDirty();
    setPersonnel((prev) =>
      prev.map((p) =>
        p.personnel_id === personnel_id ? { ...p, ...updates, updated_at: new Date().toISOString() } : p
      )
    );
  };

  const updateRolePermissions = (role_id: string, permissions: string[]) => {
    const now = new Date().toISOString();
    markDirty();
    setRolePermissions((prev) =>
      prev.map((r) => (r.role_id === role_id ? { ...r, permissions, updated_at: now } : r))
    );
    const target = rolePermissions.find((r) => r.role_id === role_id);
    recordAudit(
      'UPDATE_ROLE_PERMISSIONS',
      'RolePermission',
      `Updated permissions for ${target?.role_name || role_id}`,
      role_id
    );
  };

  const markNotificationRead = (notification_id: string) => {
    markDirty();
    setNotifications((prev) =>
      prev.map((n) => (n.notification_id === notification_id ? { ...n, is_read: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    markDirty();
    setNotifications((prev) =>
      prev.map((n) => (!currentUser || n.user_id === currentUser.user_id ? { ...n, is_read: true } : n))
    );
  };

  const resetAllData = async () => {
    appStorage.removeItem(STORAGE_KEY);
    if (getSessionToken() && currentUser?.role === 'Administrator') {
      try {
        const res = await apiFetch('/api/reset', { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.success && data.state) {
          hydrateFromServerState(data.state, Number(data.revision ?? 0));
          return;
        }
      } catch {
        // Fallback to local seed reset
      }
    }
    const seed = createInitialAppState();
    hydrateFromServerState(seed);
  };

  // Keep signatories in sync whenever personnel change
  useEffect(() => {
    setSignatories((previous) => {
      const currentPersonnelSignatories = personnel
        .filter((profile) => profile.status !== 0)
        .map((profile, index) => {
          const existing = previous.find((sig) => sig.personnel_id === profile.personnel_id);
          return makePersonnelSignatory(
            profile,
            existing?.signatory_order || index + 1,
            activeForm?.clearance_form_id || '',
            existing
          );
        });
      if (
        previous.length === currentPersonnelSignatories.length &&
        previous.every(
          (item, i) =>
            item.personnel_id === currentPersonnelSignatories[i].personnel_id &&
            item.personnel_name === currentPersonnelSignatories[i].personnel_name &&
            item.office_role === currentPersonnelSignatories[i].office_role
        )
      ) {
        return previous;
      }
      return currentPersonnelSignatories;
    });
  }, [personnel, activeForm?.clearance_form_id]);

  return (
    <ClearPassContext.Provider
      value={{
        users,
        students,
        personnel,
        clearanceForms,
        clearancePeriods,
        signatories,
        requirements,
        assignments,
        submissions,
        records,
        signatures,
        notifications,
        auditLogs,
        rolePermissions,
        currentUser,
        currentRole,
        currentStudent,
        currentPersonnel,
        portalView,
        deviceMode,
        activePeriod,
        activeForm,
        isPhoneLocked,
        headsUpNotification,
        pushPermissionGranted,
        syncError,
        isAuthRestoring,
        setPortalView,
        setDeviceMode,
        setIsPhoneLocked,
        dismissHeadsUp,
        requestSystemPushPermission,
        authenticateUser,
        logout,
        submitRequirement,
        reviewSubmission,
        saveSignature,
        signClearanceForStudent,
        revokeClearanceSignatureForStudent,
        addRequirement,
        updateRequirement,
        deleteRequirement,
        addClearanceForm,
        updateClearanceForm,
        deleteClearanceForm,
        addClearancePeriod,
        updateClearancePeriod,
        deleteClearancePeriod,
        addUser,
        deleteUser,
        toggleUserStatus,
        updateAdminStudent,
        updateAdminPersonnel,
        updateStudentProfile,
        updatePersonnelProfile,
        updateRolePermissions,
        recordAudit,
        markNotificationRead,
        markAllNotificationsRead,
        resetAllData,
        refreshState,
        getStudentProgress,
      }}
    >
      {children}
    </ClearPassContext.Provider>
  );
};

export const useClearPass = () => {
  const context = useContext(ClearPassContext);
  if (!context) {
    throw new Error('useClearPass must be used within a ClearPassProvider');
  }
  return context;
};
