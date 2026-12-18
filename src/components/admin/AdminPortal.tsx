import React, { useMemo, useState } from 'react';
import { useClearPass } from '../../context/ClearPassContext';
import {
  LayoutDashboard,
  Users,
  FileCheck,
  Calendar,
  FolderArchive,
  LogOut,
  Plus,
  Trash2,
  Edit,
  Eye,
  Search,
  CheckCircle2,
  Clock,
  Shield,
  Upload,
  X,
  UserPlus,
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  FileSignature,
  Activity,
  RotateCcw,
  RefreshCw,
  Download,
  SlidersHorizontal,
} from 'lucide-react';
import { StudentProfile, PersonnelProfile, ClearanceForm, ClearancePeriod } from '../../types/clearpass';
import { ClearanceCertificateModal } from '../common/ClearanceCertificateModal';
import { apiFetch } from '../../utils/api';
import { SchoolLogo } from '../common/SchoolLogo';

const normalizeUsernamePart = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const defaultStudentUsername = (firstName: string, lastName: string) =>
  [normalizeUsernamePart(firstName), normalizeUsernamePart(lastName)].filter(Boolean).join('.');

type AdminTab = 'dashboard' | 'users' | 'forms' | 'periods' | 'records';

export const AdminPortal: React.FC<{ onBackToPortal?: () => void }> = ({ onBackToPortal }) => {
  const {
    users,
    students,
    personnel,
    clearanceForms,
    clearancePeriods,
    records,
    signatories,
    auditLogs,
    rolePermissions,
    activePeriod,
    activeForm,
    currentUser,
    authenticateUser,
    logout,
    addUser,
    deleteUser,
    toggleUserStatus,
    updateAdminStudent,
    updateAdminPersonnel,
    addClearanceForm,
    updateClearanceForm,
    deleteClearanceForm,
    addClearancePeriod,
    updateClearancePeriod,
    deleteClearancePeriod,
    updateRolePermissions,
    resetAllData,
    refreshState,
    syncError,
  } = useClearPass();

  const isAdminLoggedIn = currentUser?.role === 'Administrator';

  // Admin Login Form (SRS Fig 29)
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Active portal tab (SRS Figs 30-34)
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Modals & Drawers
  const [addPersonnelModalOpen, setAddPersonnelModalOpen] = useState(false);
  const [addStudentModalOpen, setAddStudentModalOpen] = useState(false);
  const [editingPersonnelId, setEditingPersonnelId] = useState<string | null>(null);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [addFormModalOpen, setAddFormModalOpen] = useState(false);
  const [editingFormId, setEditingFormId] = useState<string | null>(null);
  const [addPeriodModalOpen, setAddPeriodModalOpen] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [rolesModalOpen, setRolesModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  const [viewCertStudent, setViewCertStudent] = useState<StudentProfile | null>(null);
  const [certificatePreviewMode, setCertificatePreviewMode] = useState(false);
  const [creationSuccessNotice, setCreationSuccessNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Dashboard & User filters (SRS Figs 30 & 31)
  const [userTabFilter, setUserTabFilter] = useState<'all' | 'personnel' | 'students'>('personnel');
  const [userSearch, setUserSearch] = useState('');
  const [filterSchoolLevel, setFilterSchoolLevel] = useState('All School Level');
  const [filterGradeLevel, setFilterGradeLevel] = useState('All Grade Level');
  const [filterSection, setFilterSection] = useState('All Section');

  // Audit log filter
  const [auditSearch, setAuditSearch] = useState('');
  const [auditRoleFilter, setAuditRoleFilter] = useState('All');

  // Clearance Form search & form fields (SRS Fig 32)
  const [formSearch, setFormSearch] = useState('');
  const [formName, setFormName] = useState('SY: 2026-2027 Junior High School Clearance Form');
  const [formSy, setFormSy] = useState('2026-2027');
  const [formLevel, setFormLevel] = useState('Junior High School');
  const [formTerm, setFormTerm] = useState('Second Semester');
  const [formTeacher, setFormTeacher] = useState('');
  const [formSubject, setFormSubject] = useState('');
  const [formRequirementSummary, setFormRequirementSummary] = useState(
    'Complete departmental requirements, library return, and cashier settlement.'
  );
  const [formStatus, setFormStatus] = useState<0 | 1>(1);
  const [formTemplateName, setFormTemplateName] = useState('');
  const [formTemplateUrl, setFormTemplateUrl] = useState('');

  // Clearance Period fields (SRS Fig 33)
  const [periodSy, setPeriodSy] = useState('2026-2027');
  const [periodLevel, setPeriodLevel] = useState('Junior High School');
  const [periodTerm, setPeriodTerm] = useState('Second Semester');
  const [startDate, setStartDate] = useState('2026-03-01');
  const [endDate, setEndDate] = useState('2026-04-01');
  const [periodStatus, setPeriodStatus] = useState<ClearancePeriod['status']>('Ongoing');

  // Clearance Record filters (SRS Fig 34)
  const [recSchoolYear, setRecSchoolYear] = useState('All');
  const [recSchoolLevel, setRecSchoolLevel] = useState('All');
  const [recTerm, setRecTerm] = useState('All');
  const [recGradeLevel, setRecGradeLevel] = useState('All');
  const [recSection, setRecSection] = useState('All');
  const [recSearch, setRecSearch] = useState('');

  // Form states: Personnel
  const [pFirstName, setPFirstName] = useState('');
  const [pMiddleName, setPMiddleName] = useState('');
  const [pLastName, setPLastName] = useState('');
  const [pSuffix, setPSuffix] = useState('');
  const [pEmployeeNo, setPEmployeeNo] = useState('');
  const [pUsername, setPUsername] = useState('');
  const [pPassword, setPPassword] = useState('');
  const [pOffice, setPOffice] = useState('Science Department');
  const [pPosition, setPPosition] = useState('Science Teacher & Clearance Signatory');
  const [pAssignedSubject, setPAssignedSubject] = useState('Science');
  const [pSchoolLevel, setPSchoolLevel] = useState('Junior High School');
  const [pGradeLevel, setPGradeLevel] = useState('Grade 9');
  const [pSection, setPSection] = useState('Rose');

  // Form states: Student
  const [sFirstName, setSFirstName] = useState('');
  const [sMiddleName, setSMiddleName] = useState('');
  const [sLastName, setSLastName] = useState('');
  const [sSuffix, setSSuffix] = useState('');
  const [sLrn, setSLrn] = useState('');
  const [sUsername, setSUsername] = useState('');
  const [sPassword, setSPassword] = useState('');
  const [sSchoolLevel, setSSchoolLevel] = useState('Junior High School');
  const [sGradeLevel, setSGradeLevel] = useState('Grade 9');
  const [sSection, setSSection] = useState('Rose');

  // Dashboard metrics respecting School Level / Grade / Section filters (SRS Fig 30)
  const dashboardStudents = useMemo(() => {
    return students.filter((s) => {
      if (filterSchoolLevel !== 'All School Level' && s.school_level !== filterSchoolLevel) return false;
      if (filterGradeLevel !== 'All Grade Level' && s.grade_level !== filterGradeLevel) return false;
      if (filterSection !== 'All Section' && s.section.toLowerCase() !== filterSection.toLowerCase()) return false;
      return true;
    });
  }, [students, filterSchoolLevel, filterGradeLevel, filterSection]);

  const totalEnrolled = dashboardStudents.length;
  const totalCleared = dashboardStudents.filter((s) => {
    const rec = records.find((r) => r.student_id === s.student_id);
    return rec?.overall_status === 'Cleared' || rec?.progress_percentage === 100;
  }).length;
  const totalUncleared = Math.max(0, totalEnrolled - totalCleared);
  const progressPercent = totalEnrolled ? Math.round((totalCleared / totalEnrolled) * 100) : 0;

  // Filtered lists for User Management (SRS Fig 31)
  const filteredPersonnel = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return personnel.filter((p) => {
      const matchesQuery =
        !q ||
        p.full_name.toLowerCase().includes(q) ||
        p.employee_number.toLowerCase().includes(q) ||
        p.assigned_subject.toLowerCase().includes(q) ||
        p.office.toLowerCase().includes(q);
      const matchesGrade =
        filterGradeLevel === 'All Grade Level' ||
        p.assigned_grade_level === filterGradeLevel ||
        p.assigned_grade_level === 'All Grades';
      const matchesSection =
        filterSection === 'All Section' ||
        p.assigned_section.toLowerCase() === filterSection.toLowerCase() ||
        p.assigned_section === 'All Sections';
      return matchesQuery && matchesGrade && matchesSection;
    });
  }, [personnel, userSearch, filterGradeLevel, filterSection]);

  const filteredStudents = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return students.filter((s) => {
      const matchesQuery =
        !q ||
        `${s.first_name} ${s.middle_name} ${s.last_name}`.toLowerCase().includes(q) ||
        s.student_number.includes(q);
      const matchesSchool =
        filterSchoolLevel === 'All School Level' || s.school_level === filterSchoolLevel;
      const matchesGrade =
        filterGradeLevel === 'All Grade Level' || s.grade_level === filterGradeLevel;
      const matchesSection =
        filterSection === 'All Section' || s.section.toLowerCase() === filterSection.toLowerCase();
      return matchesQuery && matchesSchool && matchesGrade && matchesSection;
    });
  }, [students, userSearch, filterSchoolLevel, filterGradeLevel, filterSection]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        !q ||
        u.name.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredForms = useMemo(() => {
    const q = formSearch.trim().toLowerCase();
    return clearanceForms.filter(
      (cf) =>
        !q ||
        cf.form_name.toLowerCase().includes(q) ||
        cf.school_year.toLowerCase().includes(q) ||
        cf.school_level.toLowerCase().includes(q) ||
        cf.term.toLowerCase().includes(q) ||
        (cf.teacher_name || '').toLowerCase().includes(q) ||
        (cf.subject || '').toLowerCase().includes(q)
    );
  }, [clearanceForms, formSearch]);

  const filteredRecordsStudents = useMemo(() => {
    const q = recSearch.trim().toLowerCase();
    return students.filter((std) => {
      if (recSchoolYear !== 'All' && std.school_year !== recSchoolYear) return false;
      if (recSchoolLevel !== 'All' && std.school_level !== recSchoolLevel) return false;
      if (recGradeLevel !== 'All' && std.grade_level !== recGradeLevel) return false;
      if (recSection !== 'All' && std.section.toLowerCase() !== recSection.toLowerCase()) return false;
      if (recTerm !== 'All') {
        const rec = records.find((r) => r.student_id === std.student_id);
        if (rec && rec.term !== recTerm) return false;
      }
      if (
        q &&
        !`${std.last_name}, ${std.first_name} ${std.middle_name}`.toLowerCase().includes(q) &&
        !std.student_number.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [students, records, recSchoolYear, recSchoolLevel, recTerm, recGradeLevel, recSection, recSearch]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (auditRoleFilter !== 'All' && entry.actor_role !== auditRoleFilter) return false;
      if (
        q &&
        !entry.action.toLowerCase().includes(q) &&
        !entry.actor_username.toLowerCase().includes(q) &&
        !entry.details.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [auditLogs, auditSearch, auditRoleFilter]);

  const showSuccess = (msg: string) => {
    setActionError(null);
    setCreationSuccessNotice(msg);
    setTimeout(() => {
      setCreationSuccessNotice((cur) => (cur === msg ? null : cur));
    }, 6000);
  };

  // Admin Login handler (SRS Fig 29)
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      const result = await authenticateUser(adminUsername.trim(), adminPassword, 'Administrator');
      if (!result.success) {
        setLoginError(result.message || 'Invalid Administrator credentials.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Create or update Personnel account
  const handleSavePersonnel = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    if (!pFirstName.trim() || !pLastName.trim()) {
      setActionError('First name and last name are required.');
      return;
    }

    const fullName = `${pLastName.trim()}, ${pFirstName.trim()}${pMiddleName.trim() ? ` ${pMiddleName.trim()}` : ''}${pSuffix.trim() ? ` ${pSuffix.trim()}` : ''}`.trim();
    const empNo = pEmployeeNo.trim() || String(Math.floor(1000 + Math.random() * 9000));

    if (editingPersonnelId) {
      if (pPassword && pPassword.trim().length < 6) {
        setActionError('Updated personnel password must be at least 6 characters.');
        return;
      }
      try {
        await updateAdminPersonnel(editingPersonnelId, {
          employee_number: empNo,
          full_name: fullName,
          office: pOffice,
          position: pPosition,
          assigned_subject: pAssignedSubject,
          assigned_grade_level: pGradeLevel,
          assigned_section: pSection,
          ...(pUsername.trim() ? { username: pUsername.trim() } : {}),
          ...(pPassword.trim() ? { password: pPassword.trim() } : {}),
        });
        showSuccess(`Personnel account "${fullName}" updated.`);
        setAddPersonnelModalOpen(false);
        setEditingPersonnelId(null);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error.';
        setActionError(`Could not update personnel account: ${message}`);
      }
      return;
    }

    const finalUsername =
      pUsername.trim() ||
      `${normalizeUsernamePart(pFirstName)}.${normalizeUsernamePart(pLastName)}`;
    const teacherPass = pPassword.trim();
    if (teacherPass.length < 6) {
      setActionError('Set an initial personnel password with at least 6 characters.');
      return;
    }

    const userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const personnelId = `per_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      const response = await apiFetch('/api/personnel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          personnel_id: personnelId,
          employee_number: empNo,
          full_name: fullName,
          office: pOffice,
          position: pPosition,
          assigned_subject: pAssignedSubject,
          assigned_grade_level: pGradeLevel,
          assigned_section: pSection,
          username: finalUsername,
          password: teacherPass,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || `Server returned ${response.status}.`);
      }

      addUser({
        name: data.user.name,
        email: data.user.email,
        username: data.user.username || finalUsername,
        role: 'Personnel',
        employeeNumber: data.personnel.employee_number,
        office: data.personnel.office,
        position: data.personnel.position,
        assignedSubject: data.personnel.assigned_subject,
        gradeLevel: data.personnel.assigned_grade_level,
        section: data.personnel.assigned_section,
        userId: data.user.user_id,
        personnelId: data.personnel.personnel_id,
      });
      showSuccess(`Personnel "${fullName}" created. Portal login: "${finalUsername}".`);
      setAddPersonnelModalOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error.';
      setActionError(`Could not create personnel account: ${message}`);
    }
  };

  // Create or update Student account
  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    if (!sFirstName.trim() || !sLastName.trim()) {
      setActionError('Student first name and last name are required.');
      return;
    }

    const lrnNo = sLrn.trim();
    if (!/^\d{12}$/.test(lrnNo)) {
      setActionError('Enter a valid 12-digit DepEd LRN.');
      return;
    }

    if (editingStudentId) {
      if (sPassword.trim() && sPassword.trim().length < 4) {
        setActionError('Student password must be at least 4 characters.');
        return;
      }
      try {
        await updateAdminStudent(editingStudentId, {
          student_number: lrnNo,
          first_name: sFirstName.trim(),
          middle_name: sMiddleName.trim(),
          last_name: sLastName.trim(),
          suffix: sSuffix.trim(),
          school_level: sSchoolLevel,
          grade_level: sGradeLevel,
          section: sSection.trim(),
          school_year:
            students.find((st) => st.student_id === editingStudentId)?.school_year || '2026-2027',
          ...(sUsername.trim() ? { username: sUsername.trim() } : {}),
          ...(sPassword.trim() ? { password: sPassword.trim() } : {}),
        });
        showSuccess(`Student "${sFirstName.trim()} ${sLastName.trim()}" updated.`);
        setAddStudentModalOpen(false);
        setEditingStudentId(null);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error.';
        setActionError(`Could not update student account: ${message}`);
      }
      return;
    }

    const studentUsername = sUsername.trim() || defaultStudentUsername(sFirstName, sLastName);
    if (!/^[A-Za-z0-9._-]{3,100}$/.test(studentUsername)) {
      setActionError('Enter a valid username (minimum 3 alphanumeric characters).');
      return;
    }
    const studentPassword = sPassword.trim() || lrnNo.slice(-4);
    if (studentPassword.length < 4) {
      setActionError('Password must be at least 4 characters.');
      return;
    }

    const userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const studentId = `std_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      const response = await apiFetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          student_id: studentId,
          student_number: lrnNo,
          first_name: sFirstName.trim(),
          middle_name: sMiddleName.trim(),
          last_name: sLastName.trim(),
          suffix: sSuffix.trim(),
          school_level: sSchoolLevel,
          grade_level: sGradeLevel,
          section: sSection.trim(),
          school_year: '2026-2027',
          username: studentUsername,
          password: studentPassword,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || `Server returned ${response.status}.`);
      }

      addUser({
        name: data.user.name,
        email: data.user.email,
        username: data.student.username,
        role: 'Student',
        studentNumber: data.student.student_number,
        schoolLevel: data.student.school_level,
        gradeLevel: data.student.grade_level,
        section: data.student.section,
        firstName: data.student.first_name,
        middleName: data.student.middle_name,
        lastName: data.student.last_name,
        suffix: data.student.suffix,
        schoolYear: data.student.school_year,
        userId: data.user.user_id,
        studentId: data.student.student_id,
      });
      showSuccess(
        `Student "${sLastName.trim()}, ${sFirstName.trim()}" enrolled. Login: "${data.student.username}" / "${studentPassword}".`
      );
      setAddStudentModalOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error.';
      setActionError(`Could not enroll student: ${message}`);
    }
  };

  const beginPersonnelEdit = (profile: PersonnelProfile) => {
    const [lastName = '', givenNames = ''] = profile.full_name.split(',').map((part) => part.trim());
    const nameParts = givenNames.split(/\s+/).filter(Boolean);
    const lastPart = nameParts[nameParts.length - 1] || '';
    const hasSuffix = ['Jr.', 'Sr.', 'II', 'III', 'IV'].includes(lastPart);
    setPFirstName(nameParts[0] || '');
    setPMiddleName(nameParts.slice(1, hasSuffix ? -1 : undefined).join(' '));
    setPSuffix(hasSuffix ? lastPart : '');
    setPLastName(lastName);
    setPEmployeeNo(profile.employee_number);
    const linkedUser = users.find((u) => u.user_id === profile.user_id);
    setPUsername(linkedUser?.username || linkedUser?.email.split('@')[0] || '');
    setPPassword('');
    setPOffice(profile.office);
    setPPosition(profile.position);
    setPAssignedSubject(profile.assigned_subject);
    setPSchoolLevel(
      profile.assigned_grade_level === 'Grade 11' || profile.assigned_grade_level === 'Grade 12'
        ? 'Senior High School'
        : 'Junior High School'
    );
    setPGradeLevel(profile.assigned_grade_level);
    setPSection(profile.assigned_section);
    setEditingPersonnelId(profile.personnel_id);
    setActionError(null);
    setAddPersonnelModalOpen(true);
  };

  const beginStudentEdit = (profile: StudentProfile) => {
    setSFirstName(profile.first_name);
    setSMiddleName(profile.middle_name);
    setSLastName(profile.last_name);
    setSSuffix(profile.suffix || '');
    setSLrn(profile.student_number);
    const linkedUser = users.find((u) => u.user_id === profile.user_id);
    setSUsername(linkedUser?.username || '');
    setSPassword('');
    setSSchoolLevel(profile.school_level);
    setSGradeLevel(profile.grade_level);
    setSSection(profile.section);
    setEditingStudentId(profile.student_id);
    setActionError(null);
    setAddStudentModalOpen(true);
  };

  const handleToggleUserStatus = async (userId: string, currentStatus: number, name: string) => {
    setActionError(null);
    try {
      const nextStatus: 0 | 1 = currentStatus === 1 ? 0 : 1;
      await toggleUserStatus(userId, nextStatus);
      showSuccess(`${name} is now ${nextStatus === 1 ? 'Active' : 'Inactive'}.`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to change account status.');
    }
  };

  // Clearance Form Create / Edit / Upload Template (SRS Fig 32)
  const openCreateFormModal = () => {
    setEditingFormId(null);
    setFormName(`SY: 2026-2027 ${formLevel} Clearance Form`);
    setFormSy('2026-2027');
    setFormLevel('Junior High School');
    setFormTerm('Second Semester');
    setFormTeacher(personnel[0]?.full_name || '');
    setFormSubject(personnel[0]?.assigned_subject || '');
    setFormRequirementSummary('Submit subject requirements, return borrowed materials, and clear cashier ledger.');
    setFormStatus(1);
    setFormTemplateName('');
    setFormTemplateUrl('');
    setAddFormModalOpen(true);
  };

  const openEditFormModal = (cf: ClearanceForm) => {
    setEditingFormId(cf.clearance_form_id);
    setFormName(cf.form_name);
    setFormSy(cf.school_year);
    setFormLevel(cf.school_level);
    setFormTerm(cf.term);
    setFormTeacher(cf.teacher_name || '');
    setFormSubject(cf.subject || '');
    setFormRequirementSummary(cf.requirement_summary || cf.description);
    setFormStatus(cf.status === 1 ? 1 : 0);
    setFormTemplateName(cf.template_file_name || '');
    setFormTemplateUrl(cf.template_file_url || '');
    setAddFormModalOpen(true);
  };

  const handleFormTemplateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setActionError('Template document must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormTemplateName(file.name);
      setFormTemplateUrl(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      form_name: formName.trim(),
      description: formRequirementSummary.trim() || `Official ${formLevel} clearance form for ${formSy}.`,
      school_year: formSy.trim(),
      school_level: formLevel,
      term: formTerm,
      teacher_name: formTeacher.trim(),
      subject: formSubject.trim(),
      requirement_summary: formRequirementSummary.trim(),
      template_file_name: formTemplateName || undefined,
      template_file_url: formTemplateUrl || undefined,
      status: formStatus,
      created_by: currentUser?.user_id || 'usr_admin',
    };

    if (editingFormId) {
      updateClearanceForm(editingFormId, payload);
      showSuccess(`Clearance form "${payload.form_name}" updated.`);
    } else {
      addClearanceForm(payload);
      showSuccess(`Clearance form "${payload.form_name}" created.`);
    }
    setAddFormModalOpen(false);
    setEditingFormId(null);
  };

  // Clearance Period Create / Edit (SRS Fig 33)
  const openCreatePeriodModal = () => {
    setEditingPeriodId(null);
    setPeriodSy('2026-2027');
    setPeriodLevel('Junior High School');
    setPeriodTerm('Second Semester');
    setStartDate('2026-03-01');
    setEndDate('2026-04-01');
    setPeriodStatus('Ongoing');
    setAddPeriodModalOpen(true);
  };

  const openEditPeriodModal = (cp: ClearancePeriod) => {
    setEditingPeriodId(cp.period_id);
    setPeriodSy(cp.school_year);
    setPeriodLevel(cp.school_level);
    setPeriodTerm(cp.term);
    setStartDate(cp.start_date);
    setEndDate(cp.end_date);
    setPeriodStatus(cp.status);
    setAddPeriodModalOpen(true);
  };

  const handleSavePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (new Date(endDate) < new Date(startDate)) {
      setActionError('End date must be on or after the start date.');
      return;
    }
    if (editingPeriodId) {
      updateClearancePeriod(editingPeriodId, {
        school_year: periodSy.trim(),
        school_level: periodLevel,
        term: periodTerm,
        start_date: startDate,
        end_date: endDate,
        status: periodStatus,
      });
      showSuccess(`Clearance period SY ${periodSy} updated (${periodStatus}).`);
    } else {
      addClearancePeriod({
        clearance_form_id: activeForm?.clearance_form_id || clearanceForms[0]?.clearance_form_id || '',
        school_year: periodSy.trim(),
        school_level: periodLevel,
        term: periodTerm,
        start_date: startDate,
        end_date: endDate,
        status: periodStatus,
        created_by: currentUser?.user_id || 'usr_admin',
      });
      showSuccess(`Clearance period SY ${periodSy} (${periodStatus}) created.`);
    }
    setAddPeriodModalOpen(false);
    setEditingPeriodId(null);
  };

  const openExampleFormPreview = () => {
    const now = new Date().toISOString();
    setCertificatePreviewMode(true);
    setViewCertStudent({
      student_id: 'example_clearance_student',
      user_id: 'example_clearance_user',
      student_number: '117947100018',
      first_name: 'Juan',
      middle_name: 'Santos',
      last_name: 'Dela Cruz',
      suffix: '',
      grade_level: 'Grade 9',
      section: 'Rose',
      school_level: formLevel,
      school_year: formSy,
      status: 1,
      created_at: now,
      updated_at: now,
    });
  };

  // ==========================================
  // VIEW: ADMIN LOGIN SCREEN (SRS Fig 29)
  // ==========================================
  if (!isAdminLoggedIn) {
    return (
      <div className="min-h-[calc(100vh-52px)] w-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 border border-slate-200">
          <div className="text-center mb-6">
            <SchoolLogo size="lg" className="justify-center mb-3" />
            <h2 className="text-xl font-bold text-slate-900">Administrator Portal</h2>
            <p className="text-xs text-slate-500 mt-1">
              St. Isidore Academy of Trinidad Bohol, Inc.
            </p>
            <p className="text-[11px] font-semibold text-blue-900 mt-1">
              Official Clearance System Management Console
            </p>
          </div>

          {loginError && (
            <div
              className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs text-center mb-4"
              role="alert"
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Administrator Username
              </label>
              <input
                type="text"
                required
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="admin"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900 text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 bg-blue-900 hover:bg-blue-950 disabled:opacity-60 text-white font-bold rounded-xl shadow transition-colors cursor-pointer text-sm"
            >
              {isLoggingIn ? 'Signing In...' : 'Sign In to Administrator Dashboard'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 text-center text-[11px] text-slate-400">
            Authorized access only · St. Isidore Academy of Trinidad Bohol, Inc.
          </div>

          {onBackToPortal && (
            <button
              type="button"
              onClick={onBackToPortal}
              className="mt-3 w-full rounded-lg py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-blue-950 cursor-pointer"
            >
              Switch to Student Mobile Portal
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW: MAIN ADMIN WEB PORTAL (SRS Figs 30-34)
  // ==========================================
  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Clearance Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'users', label: 'User Management', icon: <Users className="w-4 h-4" /> },
    { id: 'forms', label: 'Clearance Form', icon: <FileCheck className="w-4 h-4" /> },
    { id: 'periods', label: 'Clearance Period', icon: <Calendar className="w-4 h-4" /> },
    { id: 'records', label: 'Clearance Record', icon: <FolderArchive className="w-4 h-4" /> },
  ];

  return (
    <div className="flex h-[calc(100vh-52px)] w-full bg-slate-100 font-sans text-slate-800 overflow-hidden">
      {/* Left Sidebar */}
      <aside className="w-60 bg-slate-900 text-slate-300 flex flex-col justify-between shrink-0 border-r border-slate-800">
        <div>
          <div className="p-4 border-b border-slate-800 flex items-center gap-3">
            <SchoolLogo size="sm" />
            <div>
              <h2 className="text-white font-bold text-sm tracking-wide">SIA ClearPass</h2>
              <p className="text-[11px] text-slate-400">Administrator Console</p>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'hover:bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}

            <div className="pt-3 mt-3 border-t border-slate-800 space-y-1">
              <button
                type="button"
                onClick={() => setAuditModalOpen(true)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Activity className="w-4 h-4" />
                <span>Audit Logs ({auditLogs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setRolesModalOpen(true)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                <span>Role & Permission</span>
              </button>
            </div>
          </nav>
        </div>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() =>
              setConfirmAction({
                title: 'Reset System Data',
                message:
                  'Clear all student, personnel, clearance, submission, and log records to restore a clean initial state?',
                confirmLabel: 'Reset Data',
                onConfirm: async () => {
                  await resetAllData();
                  showSuccess('System restored to clean initial state.');
                },
              })
            }
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset System Data</span>
          </button>

          <button
            type="button"
            onClick={() => {
              logout();
              onBackToPortal?.();
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-900/60 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Admin Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="h-12 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-bold text-blue-950 truncate">
              St. Isidore Academy of Trinidad Bohol, Inc.
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">·</span>
            <span className="text-xs text-slate-500 hidden sm:inline truncate">
              {activePeriod
                ? `SY ${activePeriod.school_year} · ${activePeriod.term} (${activePeriod.status})`
                : 'No Active Period'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="text-right leading-tight">
              <span className="block text-xs font-bold text-slate-800">
                {currentUser.name || 'Admin Office'}
              </span>
              <span className="block text-[10px] text-slate-500">System Administrator</span>
            </div>
            <div className="w-8 h-8 rounded-lg bg-blue-900 text-white flex items-center justify-center font-bold text-xs">
              AD
            </div>
          </div>
        </div>

        {syncError && (
          <div className="bg-rose-100 border-b border-rose-300 px-6 py-2 text-xs font-medium text-rose-800" role="alert">
            Sync warning: {syncError}
          </div>
        )}

        {creationSuccessNotice && (
          <div className="bg-emerald-700 text-white px-6 py-2 text-xs font-semibold flex items-center justify-between">
            <span>{creationSuccessNotice}</span>
            <button type="button" onClick={() => setCreationSuccessNotice(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {actionError && (
          <div className="bg-rose-100 border-b border-rose-300 px-6 py-2 text-xs font-semibold text-rose-800 flex items-center justify-between" role="alert">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {/* ========================================================= */}
          {/* TAB 1: DASHBOARD (SRS Fig 30) */}
          {/* ========================================================= */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 max-w-6xl">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div>
                  <h1 className="text-lg font-bold text-slate-900">Admin Home Dashboard</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    School-wide clearance progress, audit trail, and role permissions.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void refreshState()}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                  <div className="px-3 py-1.5 bg-blue-50 border border-blue-200 text-blue-900 rounded-lg text-xs font-semibold tabular-nums">
                    {activePeriod
                      ? `SY ${activePeriod.school_year} · ${activePeriod.term}`
                      : 'No Period Set'}
                  </div>
                </div>
              </div>

              {/* Overall Progress + Filter Selectors (SRS Fig 30) */}
              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Overall Clearance Progress</h3>
                    <p className="text-xs text-slate-500">
                      Filter metrics by school level, grade level, and section
                    </p>
                  </div>
                  <span className="text-base font-extrabold text-blue-900 bg-blue-50 px-3 py-1 rounded-lg border border-blue-200 tabular-nums">
                    {progressPercent}%
                  </span>
                </div>

                <div className="w-full bg-slate-100 h-5 rounded-lg overflow-hidden p-0.5 border border-slate-200">
                  <div
                    className="bg-emerald-600 h-full rounded-md transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      School Level
                    </label>
                    <select
                      value={filterSchoolLevel}
                      onChange={(e) => setFilterSchoolLevel(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs font-medium text-slate-700"
                    >
                      <option>All School Level</option>
                      <option>Junior High School</option>
                      <option>Senior High School</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Grade Level
                    </label>
                    <select
                      value={filterGradeLevel}
                      onChange={(e) => setFilterGradeLevel(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs font-medium text-slate-700"
                    >
                      <option>All Grade Level</option>
                      <option>Grade 7</option>
                      <option>Grade 8</option>
                      <option>Grade 9</option>
                      <option>Grade 10</option>
                      <option>Grade 11</option>
                      <option>Grade 12</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Section
                    </label>
                    <select
                      value={filterSection}
                      onChange={(e) => setFilterSection(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs font-medium text-slate-700"
                    >
                      <option>All Section</option>
                      <option>Rose</option>
                      <option>Daisy</option>
                      <option>Sampaguita</option>
                      <option>STEM A</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 4 Summary Metric Boxes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-500">Total Enrolled Students</p>
                    <span className="p-2 bg-slate-100 text-slate-700 rounded-lg">
                      <GraduationCap className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">
                    {totalEnrolled}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Matching current filter</p>
                </div>

                <div className="bg-white rounded-xl p-5 border border-emerald-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-emerald-800">Total Cleared Students</p>
                    <span className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-extrabold text-emerald-700 mt-2 tabular-nums">
                    {totalCleared}
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-1 tabular-nums">
                    {progressPercent}% completed
                  </p>
                </div>

                <div className="bg-white rounded-xl p-5 border border-amber-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-amber-800">Total Uncleared Students</p>
                    <span className="p-2 bg-amber-100 text-amber-700 rounded-lg">
                      <Clock className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-extrabold text-amber-700 mt-2 tabular-nums">
                    {totalUncleared}
                  </p>
                  <p className="text-[11px] text-amber-700 mt-1">Pending office sign-offs</p>
                </div>

                <div className="bg-white rounded-xl p-5 border border-blue-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-blue-900">Signatory Dept Heads</p>
                    <span className="p-2 bg-blue-100 text-blue-800 rounded-lg">
                      <FileSignature className="w-4 h-4" />
                    </span>
                  </div>
                  <p className="text-3xl font-extrabold text-blue-900 mt-2 tabular-nums">
                    {signatories.length}
                  </p>
                  <p className="text-[11px] text-blue-700 mt-1">Authorized personnel</p>
                </div>
              </div>

              {/* SRS Fig 30 Bottom Cards: Audit Logs + Role & Permission */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Audit Logs Summary Card */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-blue-900" />
                      <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                        Audit Logs
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAuditModalOpen(true)}
                      className="flex items-center gap-1 text-xs font-bold text-blue-900 hover:underline cursor-pointer"
                    >
                      <span>View Logs</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                        <tr>
                          <th className="py-2 px-4">Date & Time</th>
                          <th className="py-2 px-4">User</th>
                          <th className="py-2 px-4">Action</th>
                          <th className="py-2 px-4">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auditLogs.slice(0, 5).map((log) => (
                          <tr key={log.audit_id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                              {new Date(log.timestamp).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                              {log.actor_username}
                            </td>
                            <td className="py-2.5 px-4">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold whitespace-nowrap">
                                {log.action}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 truncate max-w-[200px]">
                              {log.details}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Role & Permission Summary Card */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-blue-900" />
                      <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                        Role & Permission
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRolesModalOpen(true)}
                      className="flex items-center gap-1 text-xs font-bold text-blue-900 hover:underline cursor-pointer"
                    >
                      <span>Manage Roles</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {rolePermissions.map((rp) => (
                      <div key={rp.role_id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{rp.role_name}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{rp.description}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="px-2.5 py-1 bg-blue-50 text-blue-900 border border-blue-200 rounded-md text-[11px] font-bold tabular-nums">
                            {rp.permissions.length} Permissions
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: USER MANAGEMENT (SRS Fig 31) */}
          {/* ========================================================= */}
          {activeTab === 'users' && (
            <div className="space-y-5 max-w-6xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">User Management</h1>
                  <p className="text-xs text-slate-500">
                    Provision, edit, toggle active status, or remove School Personnel and Student accounts.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPersonnelId(null);
                      setPFirstName('');
                      setPMiddleName('');
                      setPLastName('');
                      setPSuffix('');
                      setPEmployeeNo('');
                      setPUsername('');
                      setPPassword('');
                      setActionError(null);
                      setAddPersonnelModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-semibold shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Personnel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingStudentId(null);
                      setSFirstName('');
                      setSMiddleName('');
                      setSLastName('');
                      setSSuffix('');
                      setSLrn('');
                      setSUsername('');
                      setSPassword('');
                      setSSchoolLevel('Junior High School');
                      setSGradeLevel('Grade 9');
                      setSSection('Rose');
                      setActionError(null);
                      setAddStudentModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold shadow-sm cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Add Student</span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUserTabFilter('personnel')}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                      userTabFilter === 'personnel'
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Personnel ({personnel.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserTabFilter('students')}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                      userTabFilter === 'students'
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Students ({students.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserTabFilter('all')}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                      userTabFilter === 'all'
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    All Accounts ({users.length})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
                  <select
                    value={filterSchoolLevel}
                    onChange={(e) => setFilterSchoolLevel(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option>All School Level</option>
                    <option>Junior High School</option>
                    <option>Senior High School</option>
                  </select>
                  <select
                    value={filterGradeLevel}
                    onChange={(e) => setFilterGradeLevel(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option>All Grade Level</option>
                    <option>Grade 7</option>
                    <option>Grade 8</option>
                    <option>Grade 9</option>
                    <option>Grade 10</option>
                    <option>Grade 11</option>
                    <option>Grade 12</option>
                  </select>
                  <div className="relative w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, ID, subject..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-900"
                    />
                  </div>
                </div>
              </div>

              {/* Personnel Table */}
              {userTabFilter === 'personnel' && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                      <tr>
                        <th className="py-3 px-4">Employee No.</th>
                        <th className="py-3 px-4">Full Name</th>
                        <th className="py-3 px-4">Office & Subject</th>
                        <th className="py-3 px-4">Target Class</th>
                        <th className="py-3 px-4">Login Username</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPersonnel.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            No personnel match your current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredPersonnel.map((p) => {
                          const userAcc = users.find((u) => u.user_id === p.user_id);
                          const isActive = (userAcc?.status ?? p.status) === 1;
                          return (
                            <tr key={p.personnel_id} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-mono font-bold text-blue-900 tabular-nums">
                                {p.employee_number}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                {p.full_name}
                              </td>
                              <td className="py-3 px-4">
                                <span className="font-semibold text-slate-800">{p.assigned_subject}</span>
                                <span className="block text-[11px] text-slate-500">{p.office}</span>
                              </td>
                              <td className="py-3 px-4 text-slate-600">
                                {p.assigned_grade_level} - {p.assigned_section}
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-slate-700">
                                {userAcc?.username || userAcc?.email || '—'}
                              </td>
                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleUserStatus(p.user_id, isActive ? 1 : 0, p.full_name)
                                  }
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                                    isActive
                                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                  }`}
                                >
                                  {isActive ? 'Active' : 'Inactive'}
                                </button>
                              </td>
                              <td className="py-3 px-4 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => beginPersonnelEdit(p)}
                                  className="p-1.5 text-slate-500 hover:text-blue-700 rounded cursor-pointer"
                                  title="Edit Personnel"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmAction({
                                      title: 'Delete Personnel Account',
                                      message: `Delete "${p.full_name}"? This removes their login and personnel record.`,
                                      confirmLabel: 'Delete',
                                      onConfirm: async () => {
                                        await deleteUser(p.user_id);
                                        showSuccess(`Deleted personnel account "${p.full_name}".`);
                                      },
                                    })
                                  }
                                  className="p-1.5 text-slate-500 hover:text-rose-600 rounded cursor-pointer"
                                  title="Delete Personnel"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Students Table */}
              {userTabFilter === 'students' && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                      <tr>
                        <th className="py-3 px-4">LRN</th>
                        <th className="py-3 px-4">Full Name</th>
                        <th className="py-3 px-4">Level / Grade & Section</th>
                        <th className="py-3 px-4">Username</th>
                        <th className="py-3 px-4">Clearance</th>
                        <th className="py-3 px-4">Account</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            No students match your current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map((s) => {
                          const userAcc = users.find((u) => u.user_id === s.user_id);
                          const isActive = (userAcc?.status ?? s.status) === 1;
                          const rec = records.find((r) => r.student_id === s.student_id);
                          const isCleared =
                            rec?.overall_status === 'Cleared' || rec?.progress_percentage === 100;
                          return (
                            <tr key={s.student_id} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-mono font-bold text-slate-800 tabular-nums">
                                {s.student_number}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                {s.last_name}, {s.first_name} {s.middle_name}
                              </td>
                              <td className="py-3 px-4 text-slate-700">
                                {s.school_level} · {s.grade_level} - {s.section}
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                                {userAcc?.username || '—'}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                                    isCleared
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {isCleared
                                    ? 'Cleared (100%)'
                                    : `${rec?.progress_percentage ?? 0}%`}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleUserStatus(
                                      s.user_id,
                                      isActive ? 1 : 0,
                                      `${s.first_name} ${s.last_name}`
                                    )
                                  }
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                                    isActive
                                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                  }`}
                                >
                                  {isActive ? 'Active' : 'Inactive'}
                                </button>
                              </td>
                              <td className="py-3 px-4 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => beginStudentEdit(s)}
                                  className="p-1.5 text-slate-500 hover:text-blue-700 rounded cursor-pointer"
                                  title="Edit Student"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmAction({
                                      title: 'Delete Student Account',
                                      message: `Delete student "${s.last_name}, ${s.first_name}" and their clearance records?`,
                                      confirmLabel: 'Delete',
                                      onConfirm: async () => {
                                        await deleteUser(s.user_id);
                                        showSuccess(`Removed student "${s.first_name} ${s.last_name}".`);
                                      },
                                    })
                                  }
                                  className="p-1.5 text-slate-500 hover:text-rose-600 rounded cursor-pointer"
                                  title="Delete Student"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* All Accounts Table */}
              {userTabFilter === 'all' && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                      <tr>
                        <th className="py-3 px-4">Full Name</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Username / Email</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.map((u) => (
                        <tr key={u.user_id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-semibold text-slate-900">{u.name}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                u.role === 'Student'
                                  ? 'bg-blue-100 text-blue-800'
                                  : u.role === 'Personnel'
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {u.username ? `${u.username} (${u.email})` : u.email}
                          </td>
                          <td className="py-3 px-4">
                            {u.role === 'Administrator' ? (
                              <span className="text-emerald-700 font-bold text-[11px]">Active</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleToggleUserStatus(u.user_id, u.status, u.name)}
                                className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                                  u.status === 1
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {u.status === 1 ? 'Active' : 'Inactive'}
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {u.role !== 'Administrator' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    title: 'Delete Account',
                                    message: `Permanently delete user "${u.name}"?`,
                                    confirmLabel: 'Delete',
                                    onConfirm: async () => {
                                      await deleteUser(u.user_id);
                                      showSuccess(`Deleted account "${u.name}".`);
                                    },
                                  })
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: CLEARANCE FORM MANAGEMENT (SRS Fig 32) */}
          {/* ========================================================= */}
          {activeTab === 'forms' && (
            <div className="space-y-5 max-w-6xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Clearance Form Management</h1>
                  <p className="text-xs text-slate-500">
                    Create, publish, upload official form templates, and manage authorized department signatories.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openExampleFormPreview}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-blue-900 border border-blue-200 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Preview Template</span>
                  </button>
                  <button
                    type="button"
                    onClick={openCreateFormModal}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-semibold shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Clearance Form</span>
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Manage Clearance Forms ({filteredForms.length})
                  </span>
                  <div className="relative w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={formSearch}
                      onChange={(e) => setFormSearch(e.target.value)}
                      placeholder="Search school year, teacher, subject..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                    <tr>
                      <th className="py-3 px-4">Form Title</th>
                      <th className="py-3 px-4">School Year</th>
                      <th className="py-3 px-4">School Level / Term</th>
                      <th className="py-3 px-4">Subject / Teacher</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredForms.map((cf) => (
                      <tr key={cf.clearance_form_id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{cf.form_name}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {cf.requirement_summary || cf.description}
                          </p>
                          {cf.template_file_name && (
                            <span className="inline-block text-[10px] font-mono text-blue-800 mt-0.5">
                              Attachment: {cf.template_file_name}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-700 tabular-nums">
                          {cf.school_year}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {cf.school_level} · {cf.term}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <span className="font-semibold">{cf.subject || 'All Subjects'}</span>
                          <span className="block text-[11px] text-slate-500">
                            {cf.teacher_name || 'Assigned Department Heads'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              updateClearanceForm(cf.clearance_form_id, {
                                status: cf.status === 1 ? 0 : 1,
                              })
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                              cf.status === 1
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {cf.status === 1 ? 'Published' : 'Draft'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={openExampleFormPreview}
                            className="p-1.5 text-slate-500 hover:text-blue-700 rounded cursor-pointer"
                            title="Preview Form"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditFormModal(cf)}
                            className="p-1.5 text-slate-500 hover:text-blue-700 rounded cursor-pointer"
                            title="Edit Form"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({
                                title: 'Delete Clearance Form',
                                message: `Delete "${cf.form_name}"?`,
                                confirmLabel: 'Delete Form',
                                onConfirm: () => {
                                  deleteClearanceForm(cf.clearance_form_id);
                                  showSuccess(`Deleted clearance form "${cf.form_name}".`);
                                },
                              })
                            }
                            className="p-1.5 text-slate-500 hover:text-rose-600 rounded cursor-pointer"
                            title="Delete Form"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Authorized Department Signatories Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wide flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-blue-900" />
                      <span>Authorized Department Head Signatories</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Designated personnel authorized to digitally sign student clearance forms.
                    </p>
                  </div>
                </div>

                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">Order</th>
                      <th className="py-2.5 px-4">Department / Office</th>
                      <th className="py-2.5 px-4">Authorized Head</th>
                      <th className="py-2.5 px-4">Designation</th>
                      <th className="py-2.5 px-4 text-center">Authority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {signatories.map((sig, idx) => (
                      <tr key={sig.signatory_id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-bold text-slate-500 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{sig.department_code}</td>
                        <td className="py-3 px-4 font-bold text-blue-950">{sig.personnel_name}</td>
                        <td className="py-3 px-4 text-slate-600">{sig.office_role}</td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                            Active Signatory
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: CLEARANCE PERIOD (SRS Fig 33) */}
          {/* ========================================================= */}
          {activeTab === 'periods' && (
            <div className="space-y-5 max-w-5xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Clearance Period</h1>
                  <p className="text-xs text-slate-500">
                    Configure academic terms, start/end dates, and active clearance windows.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCreatePeriodModal}
                  className="flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-semibold shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Clearance Period</span>
                </button>
              </div>

              <div className="space-y-3">
                {clearancePeriods.map((cp) => (
                  <div
                    key={cp.period_id}
                    className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">
                        SY: {cp.school_year} · {cp.school_level} · {cp.term}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 tabular-nums">
                        Schedule: {cp.start_date} to {cp.end_date}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={cp.status}
                        onChange={(e) =>
                          updateClearancePeriod(cp.period_id, {
                            status: e.target.value as ClearancePeriod['status'],
                          })
                        }
                        className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 bg-slate-50 text-slate-800 cursor-pointer"
                      >
                        <option value="Ongoing">Ongoing</option>
                        <option value="Upcoming">Upcoming</option>
                        <option value="Closed">Closed</option>
                        <option value="Inactive">Inactive</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => openEditPeriodModal(cp)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit Period</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            title: 'Delete Clearance Period',
                            message: `Remove clearance period SY ${cp.school_year} (${cp.term})?`,
                            confirmLabel: 'Delete Period',
                            onConfirm: () => {
                              deleteClearancePeriod(cp.period_id);
                              showSuccess(`Removed clearance period SY ${cp.school_year}.`);
                            },
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title="Delete Period"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 5: CLEARANCE RECORDS (SRS Fig 34) */}
          {/* ========================================================= */}
          {activeTab === 'records' && (
            <div className="space-y-5 max-w-6xl">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Admin Clearance Record Management</h1>
                <p className="text-xs text-slate-500">
                  Filter student clearance records, generate official certificates, and manage personnel access.
                </p>
              </div>

              {/* Search & Filter Panel (SRS Fig 34) */}
              <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-blue-900" />
                    <span>Search & Filter</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRecSchoolYear('All');
                      setRecSchoolLevel('All');
                      setRecTerm('All');
                      setRecGradeLevel('All');
                      setRecSection('All');
                      setRecSearch('');
                      void refreshState();
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[11px] font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Refresh</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-xs">
                  <select
                    value={recSchoolYear}
                    onChange={(e) => setRecSchoolYear(e.target.value)}
                    className="p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="All">All School Years</option>
                    <option value="2026-2027">SY 2026-2027</option>
                    <option value="2025-2026">SY 2025-2026</option>
                  </select>

                  <select
                    value={recSchoolLevel}
                    onChange={(e) => setRecSchoolLevel(e.target.value)}
                    className="p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="All">All School Levels</option>
                    <option value="Junior High School">Junior High School</option>
                    <option value="Senior High School">Senior High School</option>
                  </select>

                  <select
                    value={recTerm}
                    onChange={(e) => setRecTerm(e.target.value)}
                    className="p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="All">All Terms</option>
                    <option value="First Semester">First Semester</option>
                    <option value="Second Semester">Second Semester</option>
                  </select>

                  <select
                    value={recGradeLevel}
                    onChange={(e) => setRecGradeLevel(e.target.value)}
                    className="p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="All">All Grades</option>
                    <option value="Grade 7">Grade 7</option>
                    <option value="Grade 8">Grade 8</option>
                    <option value="Grade 9">Grade 9</option>
                    <option value="Grade 10">Grade 10</option>
                    <option value="Grade 11">Grade 11</option>
                    <option value="Grade 12">Grade 12</option>
                  </select>

                  <select
                    value={recSection}
                    onChange={(e) => setRecSection(e.target.value)}
                    className="p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="All">All Sections</option>
                    <option value="Rose">Rose</option>
                    <option value="Daisy">Daisy</option>
                    <option value="Sampaguita">Sampaguita</option>
                  </select>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={recSearch}
                      onChange={(e) => setRecSearch(e.target.value)}
                      placeholder="Search student..."
                      className="w-full pl-8 pr-2 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Student Clearance Records Table */}
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      Student Clearance Records ({filteredRecordsStudents.length})
                    </h3>
                  </div>

                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                      <tr>
                        <th className="py-3 px-4">Student Name</th>
                        <th className="py-3 px-4">LRN</th>
                        <th className="py-3 px-4">Grade & Section</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRecordsStudents.map((std) => {
                        const rec = records.find((r) => r.student_id === std.student_id);
                        const pct = rec?.progress_percentage ?? 0;
                        const isCleared = rec?.overall_status === 'Cleared' || pct === 100;

                        return (
                          <tr key={std.student_id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              {std.last_name}, {std.first_name} {std.middle_name}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                              {std.student_number}
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {std.grade_level} - {std.section}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                                  isCleared
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {isCleared ? 'Cleared (100%)' : `In Progress (${pct}%)`}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setCertificatePreviewMode(false);
                                  setViewCertStudent(std);
                                }}
                                className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-900 font-bold rounded-md border border-blue-200 text-xs cursor-pointer"
                              >
                                View Form
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Personnel Access Management Card (SRS Fig 34) */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      Personnel Access Management
                    </h3>
                    <button
                      type="button"
                      onClick={() => setRolesModalOpen(true)}
                      className="text-[11px] font-bold text-blue-900 hover:underline cursor-pointer"
                    >
                      Roles
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-80">
                    {personnel.map((p) => (
                      <div key={p.personnel_id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{p.assigned_subject}</p>
                          <p className="text-[11px] text-slate-600 truncate">
                            {p.full_name} ({p.office})
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {p.assigned_grade_level} · {p.assigned_section}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => beginPersonnelEdit(p)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-[11px] shrink-0 cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Clearance Form Details & Quick Actions (SRS Fig 34) */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {activeForm?.form_name || 'Official SIA Clearance Form'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    School Year {activeForm?.school_year || '2026-2027'} · {activeForm?.school_level || 'Junior High School'} · {activeForm?.term || 'Second Semester'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openExampleFormPreview}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview Form</span>
                  </button>
                  <button
                    type="button"
                    onClick={openExampleFormPreview}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Print / Download</span>
                  </button>
                  {activeForm && (
                    <button
                      type="button"
                      onClick={() => openEditFormModal(activeForm)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>Edit Form</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ========================================================= */}
      {/* MODAL: ADD / EDIT PERSONNEL */}
      {/* ========================================================= */}
      {addPersonnelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingPersonnelId ? 'Edit School Personnel' : 'Add School Personnel'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure personnel assignment and portal login credentials.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddPersonnelModalOpen(false);
                  setEditingPersonnelId(null);
                }}
                className="cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSavePersonnel} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={pFirstName}
                    onChange={(e) => setPFirstName(e.target.value)}
                    placeholder="e.g. Nelcris"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Middle Name</label>
                  <input
                    type="text"
                    value={pMiddleName}
                    onChange={(e) => setPMiddleName(e.target.value)}
                    placeholder="e.g. Tilacas"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={pLastName}
                    onChange={(e) => setPLastName(e.target.value)}
                    placeholder="e.g. Asoro"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Suffix</label>
                  <input
                    type="text"
                    value={pSuffix}
                    onChange={(e) => setPSuffix(e.target.value)}
                    placeholder="Jr./III"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Number *</label>
                  <input
                    type="text"
                    required
                    value={pEmployeeNo}
                    onChange={(e) => setPEmployeeNo(e.target.value)}
                    placeholder="e.g. 0001"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department / Office</label>
                  <select
                    value={pOffice}
                    onChange={(e) => setPOffice(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Science Department">Science Department</option>
                    <option value="Academic Faculty">Academic Faculty (Adviser)</option>
                    <option value="Learning Resource Center">Learning Resource Center (Library)</option>
                    <option value="Finance & Accounting">Finance & Accounting (Cashier)</option>
                    <option value="Guidance & Counseling">Guidance & Counseling</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Subject</label>
                  <input
                    type="text"
                    required
                    value={pAssignedSubject}
                    onChange={(e) => setPAssignedSubject(e.target.value)}
                    placeholder="e.g. Science"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Position / Role</label>
                  <input
                    type="text"
                    value={pPosition}
                    onChange={(e) => setPPosition(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">School Level</label>
                  <select
                    value={pSchoolLevel}
                    onChange={(e) => setPSchoolLevel(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Junior High School">Junior High School</option>
                    <option value="Senior High School">Senior High School</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Grade Level</label>
                  <select
                    value={pGradeLevel}
                    onChange={(e) => setPGradeLevel(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Grade 7">Grade 7</option>
                    <option value="Grade 8">Grade 8</option>
                    <option value="Grade 9">Grade 9</option>
                    <option value="Grade 10">Grade 10</option>
                    <option value="Grade 11">Grade 11</option>
                    <option value="Grade 12">Grade 12</option>
                    <option value="All Grades">All Grades</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    value={pSection}
                    onChange={(e) => setPSection(e.target.value)}
                    placeholder="e.g. Rose or All Sections"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2">
                <span className="font-bold text-blue-900 block text-[11px] uppercase tracking-wider">
                  Portal Login Credentials
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Username *</label>
                    <input
                      type="text"
                      required={!editingPersonnelId}
                      placeholder="e.g. first.last"
                      value={pUsername}
                      onChange={(e) => setPUsername(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      {editingPersonnelId ? 'New Password (optional)' : 'Password (min 6 chars) *'}
                    </label>
                    <input
                      type="password"
                      required={!editingPersonnelId}
                      minLength={editingPersonnelId ? undefined : 6}
                      placeholder={editingPersonnelId ? 'Leave blank to keep current' : 'Minimum 6 characters'}
                      value={pPassword}
                      onChange={(e) => setPPassword(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg font-bold cursor-pointer shadow"
                >
                  {editingPersonnelId ? 'Save Personnel Changes' : 'Save Personnel Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ADD / EDIT STUDENT */}
      {/* ========================================================= */}
      {addStudentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingStudentId ? 'Edit Student Account' : 'Enroll Student'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Register DepEd 12-digit LRN, school level, grade, and section.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddStudentModalOpen(false);
                  setEditingStudentId(null);
                }}
                className="cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={sFirstName}
                    onChange={(e) => setSFirstName(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Middle Name</label>
                  <input
                    type="text"
                    value={sMiddleName}
                    onChange={(e) => setSMiddleName(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={sLastName}
                    onChange={(e) => setSLastName(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Suffix</label>
                  <input
                    type="text"
                    value={sSuffix}
                    onChange={(e) => setSSuffix(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">12-Digit DepEd LRN *</label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={12}
                  value={sLrn}
                  onChange={(e) => setSLrn(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="117947100018"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">School Level *</label>
                  <select
                    value={sSchoolLevel}
                    onChange={(e) => {
                      const lvl = e.target.value;
                      setSSchoolLevel(lvl);
                      if (lvl === 'Junior High School' && ['Grade 11', 'Grade 12'].includes(sGradeLevel)) {
                        setSGradeLevel('Grade 9');
                      } else if (lvl === 'Senior High School' && !['Grade 11', 'Grade 12'].includes(sGradeLevel)) {
                        setSGradeLevel('Grade 11');
                      }
                    }}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Junior High School">Junior High School</option>
                    <option value="Senior High School">Senior High School</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Grade Level *</label>
                  <select
                    value={sGradeLevel}
                    onChange={(e) => setSGradeLevel(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    {sSchoolLevel === 'Junior High School' ? (
                      <>
                        <option value="Grade 7">Grade 7</option>
                        <option value="Grade 8">Grade 8</option>
                        <option value="Grade 9">Grade 9</option>
                        <option value="Grade 10">Grade 10</option>
                      </>
                    ) : (
                      <>
                        <option value="Grade 11">Grade 11</option>
                        <option value="Grade 12">Grade 12</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Section *</label>
                  <input
                    type="text"
                    required
                    value={sSection}
                    onChange={(e) => setSSection(e.target.value)}
                    placeholder="Rose"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    {editingStudentId ? 'New Username (optional)' : 'Username'}
                  </label>
                  <input
                    type="text"
                    value={
                      editingStudentId
                        ? sUsername
                        : sUsername || defaultStudentUsername(sFirstName, sLastName)
                    }
                    onChange={(e) => setSUsername(e.target.value)}
                    placeholder={editingStudentId ? 'Leave blank to keep current' : 'first.last'}
                    className="w-full rounded-lg border border-slate-300 bg-white p-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    {editingStudentId ? 'New Password (optional)' : 'Password (defaults to last 4 LRN)'}
                  </label>
                  <input
                    type="password"
                    minLength={editingStudentId ? 4 : undefined}
                    value={sPassword}
                    onChange={(e) => setSPassword(e.target.value)}
                    placeholder={
                      editingStudentId
                        ? 'Leave blank to keep current'
                        : sLrn.length === 12
                          ? sLrn.slice(-4)
                          : 'Min 4 characters'
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white p-2"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold cursor-pointer shadow"
                >
                  {editingStudentId ? 'Save Student Changes' : 'Enroll Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CREATE / EDIT CLEARANCE FORM (SRS Fig 32) */}
      {/* ========================================================= */}
      {addFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingFormId ? 'Edit Clearance Form' : 'Create Clearance Form'}
              </h3>
              <button type="button" onClick={() => setAddFormModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Form Title *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">School Year *</label>
                  <input
                    type="text"
                    required
                    value={formSy}
                    onChange={(e) => setFormSy(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">School Level</label>
                  <select
                    value={formLevel}
                    onChange={(e) => setFormLevel(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Junior High School">Junior High School</option>
                    <option value="Senior High School">Senior High School</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Term</label>
                  <select
                    value={formTerm}
                    onChange={(e) => setFormTerm(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="First Semester">First Semester</option>
                    <option value="Second Semester">Second Semester</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Teacher / Signatory Lead</label>
                  <input
                    type="text"
                    value={formTeacher}
                    onChange={(e) => setFormTeacher(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subject / Scope</label>
                  <input
                    type="text"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Clearance Requirement Summary</label>
                <textarea
                  rows={2}
                  value={formRequirementSummary}
                  onChange={(e) => setFormRequirementSummary(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Form Template Document</label>
                  <label className="flex items-center gap-2 p-2 bg-slate-50 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100">
                    <Upload className="w-4 h-4 text-blue-900 shrink-0" />
                    <span className="truncate text-slate-600">
                      {formTemplateName || 'Upload .docx or .pdf'}
                    </span>
                    <input
                      type="file"
                      accept=".docx,.pdf,.doc"
                      onChange={handleFormTemplateUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(Number(e.target.value) as 0 | 1)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value={1}>Published</option>
                    <option value={0}>Draft</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg font-bold text-xs mt-2 cursor-pointer"
              >
                {editingFormId ? 'Update Clearance Form' : 'Save Clearance Form'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CREATE / EDIT CLEARANCE PERIOD (SRS Fig 33) */}
      {/* ========================================================= */}
      {addPeriodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingPeriodId ? 'Edit Clearance Period' : 'Create Clearance Period'}
              </h3>
              <button type="button" onClick={() => setAddPeriodModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSavePeriod} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">School Year *</label>
                <input
                  type="text"
                  required
                  value={periodSy}
                  onChange={(e) => setPeriodSy(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">School Level</label>
                  <select
                    value={periodLevel}
                    onChange={(e) => setPeriodLevel(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Junior High School">Junior High School</option>
                    <option value="Senior High School">Senior High School</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Term</label>
                  <select
                    value={periodTerm}
                    onChange={(e) => setPeriodTerm(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="First Semester">First Semester</option>
                    <option value="Second Semester">Second Semester</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Date *</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={periodStatus}
                  onChange={(e) => setPeriodStatus(e.target.value as ClearancePeriod['status'])}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="Ongoing">Ongoing</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Closed">Closed</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg font-bold text-xs mt-2 cursor-pointer"
              >
                {editingPeriodId ? 'Update Clearance Period' : 'Save Clearance Period'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: AUDIT LOGS (SRS Fig 30) */}
      {/* ========================================================= */}
      {auditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">System Audit Trail</h3>
                <p className="text-[11px] text-slate-500">
                  Chronological log of logins, submissions, reviews, signatures, and configuration updates.
                </p>
              </div>
              <button type="button" onClick={() => setAuditModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-slate-200 flex flex-wrap items-center gap-3 text-xs">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter by action, username, or details..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
              <select
                value={auditRoleFilter}
                onChange={(e) => setAuditRoleFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="All">All Roles</option>
                <option value="Administrator">Administrator</option>
                <option value="Personnel">Personnel</option>
                <option value="Student">Student</option>
                <option value="System">System</option>
              </select>
            </div>

            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-4">Actor</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAuditLogs.map((log) => (
                    <tr key={log.audit_id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{log.actor_username}</td>
                      <td className="py-2.5 px-4 text-slate-600">{log.actor_role}</td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-blue-900">{log.action}</td>
                      <td className="py-2.5 px-4 text-slate-600">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ROLE & PERMISSION MANAGER (SRS Fig 30) */}
      {/* ========================================================= */}
      {rolesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Role & Permission Management</h3>
                <p className="text-[11px] text-slate-500">
                  Configure capabilities granted to Administrator, School Personnel, and Student accounts.
                </p>
              </div>
              <button type="button" onClick={() => setRolesModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {rolePermissions.map((rp) => {
                const allPermissions = Array.from(
                  new Set([
                    'Manage Users',
                    'Manage Forms & Periods',
                    'View All Clearance Records',
                    'Manage Roles & Audit Logs',
                    'Post Clearance Requirements',
                    'Review Submissions',
                    'Apply Digital Signature',
                    'View Assigned Students',
                    'View Clearance Status',
                    'Submit Requirements',
                    'Receive Notifications',
                    'Download Completed Clearance',
                    ...rp.permissions,
                  ])
                );

                return (
                  <div key={rp.role_id} className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{rp.role_name}</h4>
                        <p className="text-[11px] text-slate-500">{rp.description}</p>
                      </div>
                      <span className="text-[11px] font-bold text-blue-900 tabular-nums">
                        {rp.permissions.length} enabled
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                      {allPermissions.map((perm) => {
                        const checked = rp.permissions.includes(perm);
                        return (
                          <label
                            key={perm}
                            className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? rp.permissions.filter((p) => p !== perm)
                                  : [...rp.permissions, perm];
                                updateRolePermissions(rp.role_id, next);
                              }}
                              className="rounded border-slate-300 text-blue-900"
                            />
                            <span className="text-slate-700 font-medium">{perm}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* INLINE CONFIRMATION DIALOG */}
      {/* ========================================================= */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">{confirmAction.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{confirmAction.message}</p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const task = confirmAction.onConfirm;
                  setConfirmAction(null);
                  try {
                    await task();
                  } catch (err) {
                    setActionError(err instanceof Error ? err.message : 'Action failed.');
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official Certificate Modal */}
      {viewCertStudent && (
        <ClearanceCertificateModal
          isOpen={!!viewCertStudent}
          onClose={() => {
            setViewCertStudent(null);
            setCertificatePreviewMode(false);
          }}
          student={viewCertStudent}
          previewMode={certificatePreviewMode}
        />
      )}
    </div>
  );
};
