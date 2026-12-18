import React, { useState, useMemo } from 'react';
import {
  Home,
  FileCheck,
  FolderArchive,
  Bell,
  User as UserIcon,
  ChevronLeft,
  ChevronRight,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Upload,
  FileText,
  Download,
  Eye,
  LogOut,
  CheckCheck,
} from 'lucide-react';
import { useClearPass } from '../../context/ClearPassContext';
import { LoginScreen } from '../mobile/LoginScreen';
import { ClearanceCertificateModal } from '../common/ClearanceCertificateModal';
import { ClearanceRequirement, StudentRequirementAssignment } from '../../types/clearpass';
import schoolLogoUrl from '../../assets/images/sia_school_logo.jpg';
import studentAvatarUrl from '../../assets/images/student_id_avatar_1790959893290.jpg';

type StudentTab = 'home' | 'requirements' | 'records' | 'notifications' | 'profile';

const statusBadgeClasses = (status: string) => {
  switch (status) {
    case 'Approved':
    case 'Cleared':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Submitted':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'With Remarks':
    case 'Rejected':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-amber-50 text-amber-700 border-amber-200';
  }
};

export const StudentPortal: React.FC = () => {
  const {
    currentUser,
    currentStudent,
    activePeriod,
    signatories,
    personnel,
    requirements,
    assignments,
    submissions,
    records,
    notifications,
    getStudentProgress,
    submitRequirement,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
  } = useClearPass();

  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedTaskReq, setSelectedTaskReq] = useState<ClearanceRequirement | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [certModalOpen, setCertModalOpen] = useState(false);

  const studentNotifications = useMemo(
    () =>
      currentUser
        ? notifications.filter((n) => n.user_id === currentUser.user_id)
        : [],
    [notifications, currentUser]
  );

  const unreadCount = useMemo(
    () => studentNotifications.filter((n) => !n.is_read).length,
    [studentNotifications]
  );

  const studentAssignments = useMemo(
    () =>
      currentStudent
        ? assignments.filter((a) => a.student_id === currentStudent.student_id)
        : [],
    [assignments, currentStudent]
  );

  const daysLeft = useMemo(() => {
    if (!activePeriod?.end_date) return 0;
    const end = new Date(activePeriod.end_date).getTime();
    const diff = Math.ceil((end - Date.now()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  }, [activePeriod]);

  // Group student tasks by category/office
  const departmentGroups = useMemo(() => {
    if (!currentStudent) return [];
    const map = new Map<
      string,
      {
        category: string;
        office: string;
        items: { req: ClearanceRequirement; asg: StudentRequirementAssignment }[];
      }
    >();

    for (const asg of studentAssignments) {
      const req = requirements.find((r) => r.requirement_id === asg.requirement_id);
      if (!req) continue;
      const key = req.category || req.office;
      if (!map.has(key)) {
        map.set(key, { category: key, office: req.office, items: [] });
      }
      map.get(key)!.items.push({ req, asg });
    }

    return Array.from(map.values()).map((group) => {
      const statuses = group.items.map((i) => i.asg.status);
      let overall: string = 'Pending';
      if (statuses.some((s) => s === 'Rejected')) overall = 'Rejected';
      else if (statuses.some((s) => s === 'With Remarks')) overall = 'With Remarks';
      else if (statuses.every((s) => s === 'Approved')) overall = 'Signed';
      else if (statuses.some((s) => s === 'Submitted')) overall = 'Submitted';
      return { ...group, overall };
    });
  }, [currentStudent, studentAssignments, requirements]);

  if (!currentUser || currentUser.role !== 'Student' || !currentStudent) {
    return <LoginScreen lockedRole="Student" />;
  }

  const progress = getStudentProgress(currentStudent.student_id);
  const studentRecords = records.filter((r) => r.student_id === currentStudent.student_id);

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    req: ClearanceRequirement,
    asg: StudentRequirementAssignment
  ) => {
    setUploadFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toUpperCase() || '';
    const allowedTokens = req.allowed_file_type
      .toUpperCase()
      .split(/[,/\s]+/)
      .filter(Boolean);

    if (
      allowedTokens.length > 0 &&
      !allowedTokens.includes('ANY') &&
      !allowedTokens.includes(ext) &&
      !(ext === 'JPEG' && allowedTokens.includes('JPG'))
    ) {
      setUploadFeedback({
        type: 'err',
        text: `Invalid file type (.${ext}). Allowed: ${req.allowed_file_type}`,
      });
      e.target.value = '';
      return;
    }

    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > (req.max_file_size_mb || 10)) {
      setUploadFeedback({
        type: 'err',
        text: `File exceeds ${req.max_file_size_mb || 10} MB limit.`,
      });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      submitRequirement({
        assignment_id: asg.assignment_id,
        requirement_id: req.requirement_id,
        student_id: currentStudent.student_id,
        file_name: file.name,
        file_url: dataUrl,
        file_type: file.type || 'application/octet-stream',
        file_size_kb: Math.max(1, Math.round(file.size / 1024)),
      });
      setUploadFeedback({
        type: 'ok',
        text: `"${file.name}" submitted for review.`,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 text-slate-900 overflow-hidden">
      {/* Compact Top App Bar */}
      <header className="h-12 px-4 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {selectedTaskReq || selectedCategory || activeTab === 'notifications' || activeTab === 'profile' ? (
            <button
              onClick={() => {
                if (selectedTaskReq) setSelectedTaskReq(null);
                else if (selectedCategory) setSelectedCategory(null);
                else setActiveTab('home');
              }}
              className="p-1 -ml-1 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              aria-label="Go back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          ) : null}
          <img
            src={schoolLogoUrl}
            alt="SIA"
            className="w-7 h-7 rounded-full object-cover border border-blue-900 shrink-0"
          />
          <span className="text-sm font-bold text-slate-900 truncate">
            {selectedTaskReq
              ? 'Task Details'
              : selectedCategory
                ? `${selectedCategory} Tasks`
                : activeTab === 'notifications'
                  ? 'Notifications'
                  : activeTab === 'profile'
                    ? 'Profile Details'
                    : activeTab === 'requirements'
                      ? 'Clearance Requirements'
                      : activeTab === 'records'
                        ? 'Clearance Records'
                        : 'SIA ClearPass'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => {
              setSelectedCategory(null);
              setSelectedTaskReq(null);
              setActiveTab('notifications');
            }}
            className="relative p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setSelectedCategory(null);
              setSelectedTaskReq(null);
              setActiveTab('profile');
            }}
            className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
            aria-label="Profile Details"
          >
            <UserIcon className="w-4 h-4 text-slate-700" />
          </button>
        </div>
      </header>

      {/* Scrollable Main Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* ==================== HOME TAB (SRS Fig 20) ==================== */}
        {activeTab === 'home' && (
          <>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Welcome, {currentStudent.first_name}!
              </h1>
              <p className="text-xs text-slate-500">Let&apos;s get your clearance completed.</p>
            </div>

            {/* Active Period Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4 text-blue-900" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    SY {activePeriod?.school_year || currentStudent.school_year} ·{' '}
                    {activePeriod?.term || 'Second Semester'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {currentStudent.grade_level} - {currentStudent.section}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="block text-base font-bold text-blue-900 tabular-nums leading-none">
                  {daysLeft}
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Days left</span>
              </div>
            </div>

            {/* Clearance Progress Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">Clearance Progress</span>
                <span className="text-sm font-bold text-blue-900 tabular-nums">
                  {progress.percentage}%
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                <div
                  className={`h-full transition-all duration-300 ${
                    progress.percentage === 100 ? 'bg-emerald-600' : 'bg-blue-900'
                  }`}
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                <span>
                  {progress.approved} of {progress.total} requirements approved
                </span>
                {progress.withRemarks > 0 && (
                  <span className="text-rose-600 font-semibold">
                    {progress.withRemarks} needs attention
                  </span>
                )}
              </div>
            </div>

            {/* Required Signatories Table (SRS Fig 20) */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <h2 className="text-xs font-bold text-slate-800">Required Signatories</h2>
                <button
                  onClick={() => setActiveTab('requirements')}
                  className="text-[11px] font-semibold text-blue-900 hover:underline cursor-pointer"
                >
                  Open Tasks
                </button>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-900 text-white text-[11px]">
                  <tr>
                    <th className="py-2 px-3 font-semibold">Name</th>
                    <th className="py-2 px-2 font-semibold">Office</th>
                    <th className="py-2 px-3 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {signatories.map((sig) => {
                    const person = personnel.find((p) => p.personnel_id === sig.personnel_id);
                    const subj = person?.assigned_subject || sig.department_code;
                    const matchingAsgs = studentAssignments.filter((a) => {
                      const req = requirements.find((r) => r.requirement_id === a.requirement_id);
                      return (
                        req &&
                        (req.personnel_id === sig.personnel_id ||
                          req.category.toLowerCase() === subj.toLowerCase() ||
                          req.office.toLowerCase() === (person?.office || '').toLowerCase())
                      );
                    });
                    let sigStatus = 'Pending';
                    if (matchingAsgs.length > 0) {
                      if (matchingAsgs.some((a) => a.status === 'Rejected')) sigStatus = 'Rejected';
                      else if (matchingAsgs.some((a) => a.status === 'With Remarks'))
                        sigStatus = 'With Remarks';
                      else if (matchingAsgs.every((a) => a.status === 'Approved'))
                        sigStatus = 'Signed';
                      else if (matchingAsgs.some((a) => a.status === 'Submitted'))
                        sigStatus = 'Submitted';
                    }

                    return (
                      <tr
                        key={sig.signatory_id}
                        onClick={() => {
                          setSelectedCategory(subj);
                          setSelectedTaskReq(null);
                          setActiveTab('requirements');
                        }}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-2.5 px-3 font-medium text-slate-900 truncate max-w-[125px]">
                          {sig.personnel_name}
                        </td>
                        <td className="py-2.5 px-2 text-slate-600 truncate max-w-[90px]">
                          {subj}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-semibold ${statusBadgeClasses(
                              sigStatus === 'Signed' ? 'Approved' : sigStatus
                            )}`}
                          >
                            {sigStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {progress.allSigned && (
              <button
                onClick={() => setCertModalOpen(true)}
                className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>View &amp; Download Official Clearance</span>
              </button>
            )}
          </>
        )}

        {/* ==================== PROFILE TAB (SRS Fig 20 Right) ==================== */}
        {activeTab === 'profile' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
              <img
                src={studentAvatarUrl}
                alt="Student ID"
                className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  {currentStudent.last_name}, {currentStudent.first_name}{' '}
                  {currentStudent.middle_name}
                </h2>
                <p className="text-xs font-mono text-blue-900 font-semibold tabular-nums mt-0.5">
                  LRN: {currentStudent.student_number}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">{currentStudent.school_level}</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500 font-medium">Full Name</span>
                <span className="font-semibold text-slate-900 text-right">
                  {currentStudent.last_name}, {currentStudent.first_name}{' '}
                  {currentStudent.middle_name}
                </span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500 font-medium">LRN</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {currentStudent.student_number}
                </span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500 font-medium">School Level</span>
                <span className="font-semibold text-slate-900">{currentStudent.school_level}</span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500 font-medium">Grade Level</span>
                <span className="font-semibold text-slate-900">{currentStudent.grade_level}</span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500 font-medium">Section</span>
                <span className="font-semibold text-slate-900">{currentStudent.section}</span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-slate-500 font-medium">School Year</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {currentStudent.school_year}
                </span>
              </div>
            </div>

            <button
              onClick={logout}
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        )}

        {/* ==================== REQUIREMENTS TAB (SRS Fig 21) ==================== */}
        {activeTab === 'requirements' && !selectedCategory && (
          <div className="space-y-3">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-900 text-white text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Requirement / Office</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departmentGroups.map((group) => (
                    <tr
                      key={group.category}
                      onClick={() => {
                        setSelectedCategory(group.category);
                        setSelectedTaskReq(null);
                        setUploadFeedback(null);
                      }}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900">{group.category}</p>
                        <p className="text-[11px] text-slate-500">
                          {group.office} · {group.items.length} task(s)
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${statusBadgeClasses(
                            group.overall === 'Signed' ? 'Approved' : group.overall
                          )}`}
                        >
                          {group.overall}
                          <ChevronRight className="w-3 h-3" />
                        </span>
                      </td>
                    </tr>
                  ))}
                  {departmentGroups.length === 0 && (
                    <tr>
                      <td colSpan={2} className="py-8 text-center text-slate-500 text-xs">
                        No requirements assigned for your grade level yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setCertModalOpen(true)}
                className="py-2.5 px-3 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View Clearance</span>
              </button>
              <button
                onClick={() => setCertModalOpen(true)}
                className="py-2.5 px-3 bg-blue-900 hover:bg-blue-950 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Form</span>
              </button>
            </div>
          </div>
        )}

        {/* Tasks List inside Category (SRS Fig 21 Right) */}
        {activeTab === 'requirements' && selectedCategory && !selectedTaskReq && (
          <div className="space-y-3">
            {uploadFeedback && (
              <div
                className={`p-2.5 rounded-lg border text-xs font-medium ${
                  uploadFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {uploadFeedback.text}
              </div>
            )}

            {departmentGroups
              .find((g) => g.category.toLowerCase() === selectedCategory.toLowerCase())
              ?.items.map(({ req, asg }) => {
                const sub = submissions.find((s) => s.assignment_id === asg.assignment_id);
                return (
                  <div
                    key={asg.assignment_id}
                    className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900">{req.requirement_name}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                          {req.description}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ${statusBadgeClasses(
                          asg.status
                        )}`}
                      >
                        {asg.status}
                      </span>
                    </div>

                    {asg.remarks && (
                      <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-800 flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          <strong>Remarks:</strong> {asg.remarks}
                        </span>
                      </div>
                    )}

                    {sub && (
                      <div className="flex items-center justify-between text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                        <span className="truncate font-medium text-slate-700 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-blue-800 shrink-0" />
                          {sub.file_name}
                        </span>
                        <span className="text-[10px] text-slate-500 tabular-nums shrink-0 ml-2">
                          {sub.file_size_kb} KB
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedTaskReq(req)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        Details
                      </button>

                      {asg.status !== 'Approved' && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-[11px] font-semibold cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {asg.status === 'With Remarks' || asg.status === 'Rejected'
                              ? 'Resubmit File'
                              : sub
                                ? 'Replace File'
                                : 'Upload File'}
                          </span>
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => handleFileChange(e, req, asg)}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {/* Single Task Details View */}
        {activeTab === 'requirements' && selectedTaskReq && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900">
                {selectedTaskReq.office} · {selectedTaskReq.category}
              </span>
              <h2 className="text-sm font-bold text-slate-900 mt-1">
                {selectedTaskReq.requirement_name}
              </h2>
            </div>

            <p className="text-slate-600 leading-relaxed">{selectedTaskReq.description}</p>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Allowed File Formats</span>
                <span className="font-mono font-semibold text-slate-800">
                  {selectedTaskReq.allowed_file_type}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Max File Size</span>
                <span className="font-mono font-semibold text-slate-800 tabular-nums">
                  {selectedTaskReq.max_file_size_mb} MB
                </span>
              </div>
              {selectedTaskReq.deadline && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Submission Deadline</span>
                  <span className="font-mono font-semibold text-slate-800 tabular-nums">
                    {selectedTaskReq.deadline}
                  </span>
                </div>
              )}
            </div>

            {selectedTaskReq.attachment_url && (
              <a
                href={selectedTaskReq.attachment_url}
                download={selectedTaskReq.attachment_name || 'reference-attachment'}
                className="flex items-center justify-center gap-2 w-full py-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-900 font-semibold text-xs hover:bg-blue-100"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Reference Guide</span>
              </a>
            )}
          </div>
        )}

        {/* ==================== NOTIFICATIONS TAB (SRS Fig 22) ==================== */}
        {activeTab === 'notifications' && (
          <div className="space-y-3">
            {studentNotifications.length > 0 && (
              <div className="flex justify-end">
                <button
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-900 hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              </div>
            )}

            {studentNotifications.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                No clearance notifications yet.
              </div>
            ) : (
              studentNotifications.map((notif) => (
                <div
                  key={notif.notification_id}
                  onClick={() => markNotificationRead(notif.notification_id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    notif.is_read
                      ? 'bg-white border-slate-200'
                      : 'bg-blue-50/70 border-blue-200'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`p-1.5 rounded-lg shrink-0 ${
                        notif.notification_type === 'Approval' ||
                        notif.notification_type === 'Clearance Completed'
                          ? 'bg-emerald-100 text-emerald-700'
                          : notif.notification_type === 'Remark'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {notif.notification_type === 'Remark' ? (
                        <AlertCircle className="w-4 h-4" />
                      ) : notif.notification_type === 'Approval' ||
                        notif.notification_type === 'Clearance Completed' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-slate-900 truncate">{notif.title}</h3>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {new Date(notif.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                        {notif.message}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ==================== RECORDS TAB (SRS Fig 23) ==================== */}
        {activeTab === 'records' && (
          <div className="space-y-3">
            {studentRecords.map((rec) => (
              <div
                key={rec.clearance_record_id}
                className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      SY {rec.school_year} · {rec.term}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      Progress: {rec.progress_percentage}%
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${statusBadgeClasses(
                      rec.overall_status === 'Cleared' ? 'Cleared' : 'Pending'
                    )}`}
                  >
                    {rec.overall_status}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCertModalOpen(true)}
                    className="flex-1 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    onClick={() => setCertModalOpen(true)}
                    className="flex-1 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            ))}

            {studentRecords.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                No clearance records yet for the active school year.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Tab Navigation (SRS Figs 20-23) */}
      <nav className="h-14 bg-white border-t border-slate-200 grid grid-cols-3 shrink-0">
        <button
          onClick={() => {
            setSelectedCategory(null);
            setSelectedTaskReq(null);
            setActiveTab('requirements');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'requirements' ? 'text-blue-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>Requirements</span>
        </button>

        <button
          onClick={() => {
            setSelectedCategory(null);
            setSelectedTaskReq(null);
            setActiveTab('home');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'home' ? 'text-blue-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          onClick={() => {
            setSelectedCategory(null);
            setSelectedTaskReq(null);
            setActiveTab('records');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
            activeTab === 'records' ? 'text-blue-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <FolderArchive className="w-4 h-4" />
          <span>Records</span>
        </button>
      </nav>

      <ClearanceCertificateModal
        isOpen={certModalOpen}
        onClose={() => setCertModalOpen(false)}
        student={currentStudent}
        record={studentRecords[0]}
      />
    </div>
  );
};
