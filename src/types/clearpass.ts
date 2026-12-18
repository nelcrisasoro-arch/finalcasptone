export type UserRole = 'Student' | 'Personnel' | 'Administrator';

export interface User {
  user_id: string;
  auth_user_id: string;
  username?: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  status: number; // 1 = active, 0 = inactive
  created_at: string;
  updated_at: string;
}

export interface StudentProfile {
  student_id: string;
  user_id: string;
  student_number: string; // 12-digit LRN (e.g. 117947100018)
  first_name: string;
  middle_name: string;
  last_name: string;
  suffix?: string;
  grade_level: string;
  section: string;
  school_level: string;
  school_year: string;
  status: number;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export type AdminStudentUpdate = Partial<StudentProfile> & {
  username?: string;
  password?: string;
};

export interface PersonnelProfile {
  personnel_id: string;
  user_id: string;
  employee_number: string;
  full_name: string;
  office: string;
  position: string;
  assigned_subject: string;
  assigned_grade_level: string;
  assigned_section: string;
  is_department_head: boolean;
  department_head_title?: string;
  status: number;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export type AdminPersonnelUpdate = Partial<PersonnelProfile> & {
  username?: string;
  password?: string;
};

export interface ClearanceForm {
  clearance_form_id: string;
  form_name: string;
  description: string;
  school_year: string;
  school_level: string;
  term: string;
  teacher_name?: string;
  subject?: string;
  requirement_summary?: string;
  template_file_name?: string;
  template_file_url?: string;
  status: number; // 1 = Published / Active, 0 = Draft / Inactive
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ClearancePeriod {
  period_id: string;
  clearance_form_id: string;
  school_year: string;
  school_level: string;
  term: string;
  start_date: string;
  end_date: string;
  status: 'Upcoming' | 'Ongoing' | 'Closed' | 'Inactive';
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ClearanceRequirement {
  requirement_id: string;
  clearance_form_id: string;
  requirement_name: string;
  description: string;
  office: string;
  category: string;
  school_level?: string;
  grade_level: string;
  section?: string;
  deadline?: string;
  is_required: boolean;
  allowed_file_type: string;
  max_file_size_mb: number;
  attachment_name?: string;
  attachment_url?: string;
  personnel_id?: string;
  status: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ClearanceSignatory {
  signatory_id: string;
  clearance_form_id: string;
  personnel_id: string;
  personnel_name: string;
  office_role: string;
  is_department_head: boolean;
  department_code: string;
  signatory_order: number;
  status: number;
  assigned_by: string;
}

export type AssignmentStatus = 'Pending' | 'Submitted' | 'Approved' | 'Rejected' | 'With Remarks';

export interface StudentRequirementAssignment {
  assignment_id: string;
  student_id: string;
  requirement_id: string;
  period_id: string;
  status: AssignmentStatus;
  remarks?: string;
  signed_by_personnel_id?: string;
  signed_at?: string;
  assigned_by: string;
  assigned_at: string;
  updated_at: string;
}

export interface RequirementSubmission {
  submission_id: string;
  assignment_id: string;
  student_id: string;
  requirement_id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  file_size_kb: number;
  submission_status: 'Pending' | 'Approved' | 'Rejected' | 'With Remarks';
  remarks?: string;
  reviewed_by?: string;
  submitted_at: string;
  reviewed_at?: string;
  updated_at: string;
}

export type OverallClearanceStatus = 'Pending' | 'In Progress' | 'Cleared' | 'Incomplete';

export interface ClearanceRecord {
  clearance_record_id: string;
  student_id: string;
  clearance_form_id: string;
  period_id: string;
  school_year: string;
  term: string;
  overall_status: OverallClearanceStatus;
  progress_percentage: number;
  completed_at?: string;
  completed_form_url?: string;
  created_at: string;
  updated_at: string;
}

export interface DigitalSignature {
  signature_id: string;
  clearance_record_id?: string;
  personnel_id: string;
  signature_data: string;
  signature_status: 'active' | 'valid' | 'revoked';
  verification_code: string;
  signed_at: string;
  created_at: string;
}

export interface NotificationItem {
  notification_id: string;
  user_id: string;
  title: string;
  message: string;
  notification_type: 'Submission' | 'Approval' | 'Remark' | 'Status Update' | 'Clearance Completed';
  related_record_id?: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLogEntry {
  audit_id: string;
  timestamp: string;
  actor_user_id: string;
  actor_username: string;
  actor_role: UserRole | 'System';
  action: string;
  entity_type: string;
  entity_id?: string;
  details: string;
}

export interface RolePermissionConfig {
  role_id: string;
  role_name: UserRole;
  description: string;
  permissions: string[];
  updated_at: string;
}

export interface ClearPassAppState {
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
}
