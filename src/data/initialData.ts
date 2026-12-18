import type {
  User,
  StudentProfile,
  PersonnelProfile,
  ClearanceForm,
  ClearancePeriod,
  ClearanceRequirement,
  ClearanceSignatory,
  StudentRequirementAssignment,
  RequirementSubmission,
  ClearanceRecord,
  DigitalSignature,
  NotificationItem,
  AuditLogEntry,
  RolePermissionConfig,
  ClearPassAppState,
} from '../types/clearpass.ts';

export const INITIAL_USERS: User[] = [
  {
    user_id: 'usr_admin',
    auth_user_id: 'auth_admin_001',
    username: 'admin',
    name: 'SIA School Administrator',
    email: 'admin@sia.edu.ph',
    role: 'Administrator',
    status: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const INITIAL_STUDENTS: StudentProfile[] = [];

export const INITIAL_PERSONNEL: PersonnelProfile[] = [];

export const INITIAL_CLEARANCE_FORMS: ClearanceForm[] = [];

export const INITIAL_CLEARANCE_PERIODS: ClearancePeriod[] = [];

export const INITIAL_SIGNATORIES: ClearanceSignatory[] = [];

export const INITIAL_REQUIREMENTS: ClearanceRequirement[] = [];

export const INITIAL_STUDENT_ASSIGNMENTS: StudentRequirementAssignment[] = [];

export const INITIAL_SUBMISSIONS: RequirementSubmission[] = [];

export const INITIAL_CLEARANCE_RECORDS: ClearanceRecord[] = [];

export const INITIAL_DIGITAL_SIGNATURES: DigitalSignature[] = [];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const INITIAL_ROLE_PERMISSIONS: RolePermissionConfig[] = [
  {
    role_id: 'role_admin',
    role_name: 'Administrator',
    description:
      'Full institutional authority over user accounts, clearance forms, periods, signatories, and audit logs.',
    permissions: [
      'Manage Users & Accounts',
      'Configure Clearance Forms',
      'Set Clearance Periods',
      'Assign Signatory Personnel',
      'View All Clearance Records',
      'Audit Trail & Role Governance',
    ],
    updated_at: new Date().toISOString(),
  },
  {
    role_id: 'role_personnel',
    role_name: 'Personnel',
    description:
      'Department heads and teachers who post requirements, review student files, and apply digital signatures.',
    permissions: [
      'Post & Edit Clearance Requirements',
      'Review Student Submissions',
      'Approve / Reject / Send Remarks',
      'Register & Apply Digital Signature',
      'View Assigned Clearance Records',
    ],
    updated_at: new Date().toISOString(),
  },
  {
    role_id: 'role_student',
    role_name: 'Student',
    description:
      'Enrolled learners who upload clearance requirements, track progress, receive notifications, and download forms.',
    permissions: [
      'View Required Signatories',
      'Upload Requirement Attachments',
      'Resubmit Corrected Documents',
      'Receive Real-Time Notifications',
      'Download Completed Clearance Form',
    ],
    updated_at: new Date().toISOString(),
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [];

export const createInitialAppState = (): ClearPassAppState => ({
  users: structuredClone(INITIAL_USERS),
  students: structuredClone(INITIAL_STUDENTS),
  personnel: structuredClone(INITIAL_PERSONNEL),
  clearanceForms: structuredClone(INITIAL_CLEARANCE_FORMS),
  clearancePeriods: structuredClone(INITIAL_CLEARANCE_PERIODS),
  signatories: structuredClone(INITIAL_SIGNATORIES),
  requirements: structuredClone(INITIAL_REQUIREMENTS),
  assignments: structuredClone(INITIAL_STUDENT_ASSIGNMENTS),
  submissions: structuredClone(INITIAL_SUBMISSIONS),
  records: structuredClone(INITIAL_CLEARANCE_RECORDS),
  signatures: structuredClone(INITIAL_DIGITAL_SIGNATURES),
  notifications: structuredClone(INITIAL_NOTIFICATIONS),
  auditLogs: structuredClone(INITIAL_AUDIT_LOGS),
  rolePermissions: structuredClone(INITIAL_ROLE_PERMISSIONS),
});
