import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  FileCheck,
  PenTool,
  FolderArchive,
  LogOut,
  Bell,
  Search,
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  Download,
  Eye,
  Trash2,
  Edit,
  Undo2,
  Eraser,
  Save,
  FileText,
  Upload,
} from 'lucide-react';
import { useClearPass } from '../../context/ClearPassContext';
import { SchoolLogo } from '../common/SchoolLogo';
import { ClearanceCertificateModal } from '../common/ClearanceCertificateModal';
import { ClearanceRequirement, StudentProfile } from '../../types/clearpass';
import personnelAvatarUrl from '../../assets/images/personnel_id_avatar_1790959908050.jpg';

type PersonnelTab = 'dashboard' | 'requirements' | 'submissions' | 'signature' | 'records';
type StrokePoint = { x: number; y: number };
type Stroke = StrokePoint[];

const SIGNATURE_PREFIX = 'sia-signature:';

const statusBadge = (status: string) => {
  switch (status) {
    case 'Approved':
    case 'Signed':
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

export const PersonnelPortal: React.FC = () => {
  const {
    currentUser,
    currentPersonnel,
    students,
    requirements,
    assignments,
    submissions,
    records,
    signatures,
    notifications,
    activePeriod,
    activeForm,
    authenticateUser,
    logout,
    addRequirement,
    updateRequirement,
    deleteRequirement,
    reviewSubmission,
    saveSignature,
    signClearanceForStudent,
    revokeClearanceSignatureForStudent,
    markNotificationRead,
    markAllNotificationsRead,
  } = useClearPass();

  // Login form state
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<PersonnelTab>('dashboard');
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Dashboard filters
  const [dashGrade, setDashGrade] = useState('All Grades');
  const [dashSection, setDashSection] = useState('All Sections');

  // Requirements form state (Fig 25)
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqSchoolLevel, setReqSchoolLevel] = useState('All School Level');
  const [reqGrade, setReqGrade] = useState('All Grades');
  const [reqSection, setReqSection] = useState('All Sections');
  const [reqDeadline, setReqDeadline] = useState('2027-03-20');
  const [reqRequired, setReqRequired] = useState(true);
  const [reqFileTypes, setReqFileTypes] = useState('PDF, JPG, PNG, DOCX');
  const [reqMaxSize, setReqMaxSize] = useState(10);
  const [reqAttachName, setReqAttachName] = useState('');
  const [reqAttachUrl, setReqAttachUrl] = useState('');

  // Submissions state (Fig 26)
  const [subSearch, setSubSearch] = useState('');
  const [subGradeFilter, setSubGradeFilter] = useState('All Grades');
  const [subSectionFilter, setSubSectionFilter] = useState('All Sections');
  const [subStatusFilter, setSubStatusFilter] = useState('All');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [remarksInput, setRemarksInput] = useState('');
  const [revokeReasonInput, setRevokeReasonInput] = useState('');

  // Digital Signature Canvas (Fig 27)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const currentStrokeRef = useRef<Stroke>([]);
  const isDrawingRef = useRef(false);
  const [sigSavedBanner, setSigSavedBanner] = useState<string | null>(null);

  // Clearance Records filters (Fig 28)
  const [recSy, setRecSy] = useState('All');
  const [recLevel, setRecLevel] = useState('All');
  const [recGrade, setRecGrade] = useState('All');
  const [recSection, setRecSection] = useState('All');
  const [recTerm, setRecTerm] = useState('All');
  const [recSearch, setRecSearch] = useState('');
  const [viewCertStudent, setViewCertStudent] = useState<StudentProfile | null>(null);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 4500);
  };

  // Department requirements managed by this personnel
  const myRequirements = useMemo(() => {
    if (!currentPersonnel) return [];
    return requirements.filter(
      (r) =>
        r.personnel_id === currentPersonnel.personnel_id ||
        r.category.toLowerCase() === currentPersonnel.assigned_subject.toLowerCase() ||
        r.office.toLowerCase() === currentPersonnel.office.toLowerCase()
    );
  }, [requirements, currentPersonnel]);

  const myReqIds = useMemo(() => new Set(myRequirements.map((r) => r.requirement_id)), [myRequirements]);

  // Students matched to this personnel's department
  const assignedStudentRows = useMemo(() => {
    if (!currentPersonnel) return [];
    return students
      .filter((st) => st.status !== 0)
      .map((st) => {
        const stAsgs = assignments.filter(
          (a) => a.student_id === st.student_id && myReqIds.has(a.requirement_id)
        );
        const stSubs = submissions.filter(
          (s) => s.student_id === st.student_id && myReqIds.has(s.requirement_id)
        );
        let status: string = 'Pending';
        if (stAsgs.length > 0) {
          if (stAsgs.some((a) => a.status === 'Rejected')) status = 'Rejected';
          else if (stAsgs.some((a) => a.status === 'With Remarks')) status = 'With Remarks';
          else if (stAsgs.every((a) => a.status === 'Approved')) status = 'Signed';
          else if (stAsgs.some((a) => a.status === 'Submitted')) status = 'Submitted';
        }
        return { student: st, assignments: stAsgs, submissions: stSubs, status };
      });
  }, [students, assignments, submissions, myReqIds, currentPersonnel]);

  const kpiStats = useMemo(() => {
    const filtered = assignedStudentRows.filter(
      (row) =>
        (dashGrade === 'All Grades' || row.student.grade_level === dashGrade) &&
        (dashSection === 'All Sections' || row.student.section === dashSection)
    );
    const total = filtered.length;
    const signed = filtered.filter((r) => r.status === 'Signed').length;
    const remarks = filtered.filter(
      (r) => r.status === 'With Remarks' || r.status === 'Rejected'
    ).length;
    const pending = Math.max(0, total - signed - remarks);
    return { total, signed, pending, remarks, rows: filtered };
  }, [assignedStudentRows, dashGrade, dashSection]);

  const currentSigRecord = useMemo(
    () =>
      currentPersonnel
        ? signatures.find((s) => s.personnel_id === currentPersonnel.personnel_id)
        : undefined,
    [signatures, currentPersonnel]
  );

  // Sync existing vector signature into strokes when entering Digital Signature tab
  useEffect(() => {
    if (activeTab !== 'signature' || !currentSigRecord?.signature_data) return;
    if (currentSigRecord.signature_data.startsWith(SIGNATURE_PREFIX)) {
      try {
        const parsed = JSON.parse(currentSigRecord.signature_data.slice(SIGNATURE_PREFIX.length));
        if (Array.isArray(parsed)) setStrokes(parsed as Stroke[]);
      } catch {
        // Ignore parse failure
      }
    }
  }, [activeTab, currentSigRecord]);

  // Draw strokes on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawStroke = (pts: Stroke) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    };
    strokes.forEach(drawStroke);
  }, [strokes, activeTab]);

  // Filtered submissions list (Fig 26)
  const filteredSubmissionRows = useMemo(() => {
    return assignedStudentRows.filter((row) => {
      const q = subSearch.trim().toLowerCase();
      const nameMatch =
        !q ||
        `${row.student.last_name} ${row.student.first_name}`.toLowerCase().includes(q) ||
        row.student.student_number.includes(q);
      const gradeMatch =
        subGradeFilter === 'All Grades' || row.student.grade_level === subGradeFilter;
      const sectionMatch =
        subSectionFilter === 'All Sections' || row.student.section === subSectionFilter;
      const statusMatch = subStatusFilter === 'All' || row.status === subStatusFilter;
      return nameMatch && gradeMatch && sectionMatch && statusMatch;
    });
  }, [assignedStudentRows, subSearch, subGradeFilter, subSectionFilter, subStatusFilter]);

  const activeRow =
    filteredSubmissionRows.find((r) => r.student.student_id === selectedStudentId) ||
    filteredSubmissionRows[0] ||
    null;

  const myNotifications = useMemo(
    () =>
      currentUser
        ? notifications.filter((n) => n.user_id === currentUser.user_id)
        : [],
    [notifications, currentUser]
  );
  const unreadNotifs = myNotifications.filter((n) => !n.is_read).length;

  // =========================================================================
  // LOGIN VIEW
  // =========================================================================
  if (!currentUser || currentUser.role !== 'Personnel' || !currentPersonnel) {
    const handlePersonnelLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginErr('');
      setLoggingIn(true);
      const res = await authenticateUser(loginUser, loginPass, 'Personnel');
      setLoggingIn(false);
      if (!res.success) {
        setLoginErr(res.message || 'Invalid personnel credentials.');
      }
    };

    return (
      <div className="min-h-[calc(100vh-52px)] bg-slate-100 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-8 shadow-sm">
          <div className="text-center mb-6">
            <SchoolLogo size="lg" className="justify-center mb-3" />
            <h1 className="text-xl font-bold text-slate-900">School Personnel Portal</h1>
            <p className="text-xs text-slate-500 mt-1">
              St. Isidore Academy of Trinidad Bohol, Inc.
            </p>
          </div>

          {loginErr && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs text-center mb-4 font-medium">
              {loginErr}
            </div>
          )}

          <form onSubmit={handlePersonnelLogin} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Personnel Username or Employee ID
              </label>
              <input
                type="text"
                required
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="Enter username or Employee ID"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-2.5 bg-blue-900 hover:bg-blue-950 disabled:opacity-60 text-white font-bold rounded-xl text-sm cursor-pointer transition-colors"
            >
              {loggingIn ? 'Signing in...' : 'Sign In to Personnel Workspace'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const resetReqForm = () => {
    setEditingReqId(null);
    setReqTitle('');
    setReqDesc('');
    setReqSchoolLevel('All School Level');
    setReqGrade('All Grades');
    setReqSection('All Sections');
    setReqDeadline('2027-03-20');
    setReqRequired(true);
    setReqFileTypes('PDF, JPG, PNG, DOCX');
    setReqMaxSize(10);
    setReqAttachName('');
    setReqAttachUrl('');
  };

  const handleSaveRequirement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqTitle.trim()) return;

    if (editingReqId) {
      updateRequirement(editingReqId, {
        requirement_name: reqTitle.trim(),
        description: reqDesc.trim() || 'Complete the task and upload verification proof.',
        school_level: reqSchoolLevel,
        grade_level: reqGrade,
        section: reqSection,
        deadline: reqDeadline,
        is_required: reqRequired,
        allowed_file_type: reqFileTypes,
        max_file_size_mb: reqMaxSize,
        ...(reqAttachUrl ? { attachment_name: reqAttachName, attachment_url: reqAttachUrl } : {}),
      });
      showNotice(`Requirement "${reqTitle.trim()}" updated.`);
    } else {
      addRequirement({
        clearance_form_id: activeForm?.clearance_form_id || '',
        requirement_name: reqTitle.trim(),
        description: reqDesc.trim() || 'Complete the task and upload verification proof.',
        office: currentPersonnel.office,
        category: currentPersonnel.assigned_subject,
        school_level: reqSchoolLevel,
        grade_level: reqGrade,
        section: reqSection,
        deadline: reqDeadline,
        is_required: reqRequired,
        allowed_file_type: reqFileTypes,
        max_file_size_mb: reqMaxSize,
        attachment_name: reqAttachName || undefined,
        attachment_url: reqAttachUrl || undefined,
        personnel_id: currentPersonnel.personnel_id,
        status: 1,
        created_by: currentUser.user_id,
      });
      showNotice(`Posted "${reqTitle.trim()}" to applicable students.`);
    }
    resetReqForm();
  };

  const startEditRequirement = (req: ClearanceRequirement) => {
    setEditingReqId(req.requirement_id);
    setReqTitle(req.requirement_name);
    setReqDesc(req.description);
    setReqSchoolLevel(req.school_level || 'All School Level');
    setReqGrade(req.grade_level || 'All Grades');
    setReqSection(req.section || 'All Sections');
    setReqDeadline(req.deadline || '2027-03-20');
    setReqRequired(req.is_required);
    setReqFileTypes(req.allowed_file_type);
    setReqMaxSize(req.max_file_size_mb);
    setReqAttachName(req.attachment_name || '');
    setReqAttachUrl(req.attachment_url || '');
  };

  const handleReqRefFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setReqAttachName(file.name);
      setReqAttachUrl(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsDataURL(file);
  };

  // Canvas pointer handlers (mapped to 320x180 coordinate space so ClearanceCertificateModal renders properly)
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * canvas.width),
      y: Math.round(((e.clientY - rect.top) / rect.height) * canvas.height),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    currentStrokeRef.current = [pt];
    setStrokes((prev) => [...prev, [pt]]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pt = getCanvasPoint(e);
    currentStrokeRef.current = [...currentStrokeRef.current, pt];
    setStrokes((prev) => {
      if (prev.length === 0) return [[pt]];
      const copy = [...prev];
      copy[copy.length - 1] = currentStrokeRef.current;
      return copy;
    });
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    currentStrokeRef.current = [];
  };

  const handleSaveSignature = () => {
    if (strokes.length === 0) {
      setSigSavedBanner('Draw your signature inside the pad before saving.');
      return;
    }
    const payload = `${SIGNATURE_PREFIX}${JSON.stringify(strokes)}`;
    const saved = saveSignature(currentPersonnel.personnel_id, payload);
    setSigSavedBanner(`Signature saved · Code: ${saved.verification_code}`);
    showNotice('Digital signature registered and ready for clearance sign-offs.');
  };

  // Filtered records (Fig 28)
  const filteredRecordRows = students
    .map((std) => ({
      student: std,
      record: records.find((r) => r.student_id === std.student_id),
    }))
    .filter(({ student, record }) => {
      const q = recSearch.trim().toLowerCase();
      const qMatch =
        !q ||
        `${student.last_name} ${student.first_name}`.toLowerCase().includes(q) ||
        student.student_number.includes(q);
      const syMatch = recSy === 'All' || student.school_year === recSy;
      const levelMatch = recLevel === 'All' || student.school_level === recLevel;
      const gradeMatch = recGrade === 'All' || student.grade_level === recGrade;
      const secMatch = recSection === 'All' || student.section === recSection;
      const termMatch = recTerm === 'All' || record?.term === recTerm;
      return qMatch && syMatch && levelMatch && gradeMatch && secMatch && termMatch;
    });

  return (
    <div className="flex h-[calc(100vh-52px)] w-full bg-slate-100 text-slate-900 overflow-hidden">
      {/* Left Sidebar (SRS Figs 24-28) */}
      <aside className="w-60 bg-slate-900 text-slate-300 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-4 border-b border-slate-800 flex items-center gap-3">
            <SchoolLogo size="sm" />
            <div className="min-w-0">
              <h2 className="text-white font-bold text-sm truncate">Personnel Portal</h2>
              <p className="text-[11px] text-slate-400 truncate">{currentPersonnel.office}</p>
            </div>
          </div>

          <nav className="p-3 space-y-1 text-xs font-semibold">
            {[
              { id: 'dashboard', label: 'Home Dashboard', icon: LayoutDashboard },
              { id: 'requirements', label: 'Clearance Requirements', icon: ClipboardList },
              { id: 'submissions', label: 'Student Submissions', icon: FileCheck },
              { id: 'signature', label: 'Digital Signature', icon: PenTool },
              { id: 'records', label: 'Clearance Records', icon: FolderArchive },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as PersonnelTab)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-blue-800 text-white'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-slate-800">
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-rose-950/50 hover:bg-rose-900/70 text-rose-200 border border-rose-900/50 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 relative">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md whitespace-nowrap">
              {currentPersonnel.assigned_subject} Signatory
            </span>
            <span className="text-xs text-slate-500 truncate hidden md:inline">
              {currentPersonnel.position} · Employee #{currentPersonnel.employee_number}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
              aria-label="Personnel notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifs}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2.5">
              <div className="text-right hidden sm:block">
                <span className="block text-xs font-bold text-slate-900">
                  {currentPersonnel.full_name}
                </span>
                <span className="block text-[10px] text-slate-500">{currentPersonnel.office}</span>
              </div>
              <img
                src={personnelAvatarUrl}
                alt={currentPersonnel.full_name}
                className="w-8 h-8 rounded-full object-cover border border-slate-300"
              />
            </div>
          </div>

          {notifOpen && (
            <div className="absolute right-6 top-14 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-bold text-slate-800">Notifications</span>
                <button
                  onClick={markAllNotificationsRead}
                  className="text-[11px] font-semibold text-blue-900 hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {myNotifications.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">No notifications.</p>
                ) : (
                  myNotifications.map((n) => (
                    <div
                      key={n.notification_id}
                      onClick={() => markNotificationRead(n.notification_id)}
                      className={`p-3 text-xs cursor-pointer ${
                        n.is_read ? 'bg-white' : 'bg-blue-50/60'
                      }`}
                    >
                      <p className="font-bold text-slate-900">{n.title}</p>
                      <p className="text-slate-600 mt-0.5 text-[11px]">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </header>

        {toast && (
          <div className="bg-emerald-700 text-white px-6 py-2 text-xs font-semibold flex items-center justify-between shrink-0">
            <span>{toast}</span>
            <button onClick={() => setToast(null)} className="cursor-pointer">
              ✕
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {/* ==================== DASHBOARD (SRS Fig 24) ==================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 max-w-6xl">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    Welcome, {currentPersonnel.full_name}!
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Assigned Department: {currentPersonnel.office} · Subject:{' '}
                    {currentPersonnel.assigned_subject}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 font-semibold text-slate-800">
                    {activePeriod
                      ? `SY ${activePeriod.school_year} · ${activePeriod.term}`
                      : 'Active Period'}
                  </span>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-semibold text-slate-500">Assigned Students</p>
                  <p className="text-3xl font-bold text-slate-900 mt-2 font-mono tabular-nums">
                    {kpiStats.total}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Under {currentPersonnel.assigned_subject}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-semibold text-emerald-700">Signed / Cleared</p>
                  <p className="text-3xl font-bold text-emerald-700 mt-2 font-mono tabular-nums">
                    {kpiStats.signed}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Approved &amp; digitally signed</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-semibold text-amber-700">Pending Review</p>
                  <p className="text-3xl font-bold text-amber-700 mt-2 font-mono tabular-nums">
                    {kpiStats.pending}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Awaiting submission or approval</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-semibold text-rose-700">With Remarks</p>
                  <p className="text-3xl font-bold text-rose-700 mt-2 font-mono tabular-nums">
                    {kpiStats.remarks}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Returned for resubmission</p>
                </div>
              </div>

              {/* Filter + My Assigned Students */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
                  <h2 className="text-sm font-bold text-slate-900">My Assigned Students</h2>
                  <div className="flex items-center gap-2 text-xs">
                    <select
                      value={dashGrade}
                      onChange={(e) => setDashGrade(e.target.value)}
                      className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
                    >
                      <option>All Grades</option>
                      <option>Grade 7</option>
                      <option>Grade 8</option>
                      <option>Grade 9</option>
                      <option>Grade 10</option>
                      <option>Grade 11</option>
                      <option>Grade 12</option>
                    </select>
                    <select
                      value={dashSection}
                      onChange={(e) => setDashSection(e.target.value)}
                      className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
                    >
                      <option>All Sections</option>
                      <option>Rose</option>
                      <option>STEM</option>
                      <option>Daisy</option>
                    </select>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {kpiStats.rows.map((row) => (
                    <div
                      key={row.student.student_id}
                      onClick={() => {
                        setSelectedStudentId(row.student.student_id);
                        setActiveTab('submissions');
                      }}
                      className="px-4 py-3 flex items-center justify-between hover:bg-slate-50 cursor-pointer text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {row.student.last_name}, {row.student.first_name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row.student.grade_level} - {row.student.section} · LRN:{' '}
                          <span className="font-mono tabular-nums">{row.student.student_number}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${statusBadge(
                            row.status
                          )}`}
                        >
                          {row.status}
                        </span>
                        <span className="text-blue-900 font-semibold">Review →</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== REQUIREMENTS (SRS Fig 25) ==================== */}
          {activeTab === 'requirements' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-6xl">
              {/* Existing Requirements */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900">Clearance Requirements</h1>
                    <p className="text-xs text-slate-500">
                      Posted requirements for {currentPersonnel.assigned_subject}
                    </p>
                  </div>
                  <button
                    onClick={resetReqForm}
                    className="px-3 py-1.5 rounded-lg bg-blue-900 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    + New Task
                  </button>
                </div>

                {myRequirements.map((req) => {
                  const reqAsgs = assignments.filter((a) => a.requirement_id === req.requirement_id);
                  const appCount = reqAsgs.filter((a) => a.status === 'Approved').length;
                  const penCount = reqAsgs.filter((a) => a.status !== 'Approved').length;

                  return (
                    <div
                      key={req.requirement_id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{req.requirement_name}</h3>
                          <p className="text-xs text-slate-600 mt-1">{req.description}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => startEditRequirement(req)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-800 cursor-pointer"
                            title="Edit requirement"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              deleteRequirement(req.requirement_id);
                              showNotice(`Removed "${req.requirement_name}".`);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            title="Delete requirement"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-[11px] text-slate-600 tabular-nums">
                        <span>Scope: {req.grade_level} · {req.section || 'All Sections'}</span>
                        <span>Deadline: {req.deadline || 'Open'}</span>
                        <span>
                          <strong className="text-slate-900">{reqAsgs.length}</strong> Assigned ·{' '}
                          <strong className="text-emerald-700">{appCount}</strong> Approved ·{' '}
                          <strong className="text-amber-700">{penCount}</strong> Pending
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Post / Edit Requirement Form */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 h-fit">
                <h2 className="text-sm font-bold text-slate-900 mb-3">
                  {editingReqId ? 'Edit Requirement' : 'Post Requirement'}
                </h2>

                <form onSubmit={handleSaveRequirement} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Category / Subject</label>
                    <input
                      type="text"
                      readOnly
                      value={currentPersonnel.assigned_subject}
                      className="w-full p-2 bg-slate-100 border border-slate-200 rounded-lg font-semibold text-slate-700"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Task Name *</label>
                    <input
                      type="text"
                      required
                      value={reqTitle}
                      onChange={(e) => setReqTitle(e.target.value)}
                      placeholder="e.g. Activity 3: Research Final Output"
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Instructions *</label>
                    <textarea
                      rows={3}
                      required
                      value={reqDesc}
                      onChange={(e) => setReqDesc(e.target.value)}
                      placeholder="Specify deliverables, format, or clearance instructions..."
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">School Level</label>
                      <select
                        value={reqSchoolLevel}
                        onChange={(e) => setReqSchoolLevel(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      >
                        <option>All School Level</option>
                        <option>Junior High School</option>
                        <option>Senior High School</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Grade Level</label>
                      <select
                        value={reqGrade}
                        onChange={(e) => setReqGrade(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      >
                        <option>All Grades</option>
                        <option>Grade 7</option>
                        <option>Grade 8</option>
                        <option>Grade 9</option>
                        <option>Grade 10</option>
                        <option>Grade 11</option>
                        <option>Grade 12</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Section</label>
                      <input
                        type="text"
                        value={reqSection}
                        onChange={(e) => setReqSection(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Deadline</label>
                      <input
                        type="date"
                        value={reqDeadline}
                        onChange={(e) => setReqDeadline(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Allowed Types</label>
                      <input
                        type="text"
                        value={reqFileTypes}
                        onChange={(e) => setReqFileTypes(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Max Size (MB)</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={reqMaxSize}
                        onChange={(e) => setReqMaxSize(Number(e.target.value) || 10)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between py-1">
                    <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reqRequired}
                        onChange={(e) => setReqRequired(e.target.checked)}
                      />
                      <span>Require File Attachment</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-blue-900 font-semibold cursor-pointer hover:underline">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{reqAttachName || 'Attach Reference'}</span>
                      <input type="file" className="hidden" onChange={handleReqRefFile} />
                    </label>
                  </div>

                  <div className="flex gap-2 pt-2">
                    {editingReqId && (
                      <button
                        type="button"
                        onClick={resetReqForm}
                        className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg font-bold cursor-pointer"
                    >
                      {editingReqId ? 'Save Changes' : 'Save & Post Requirement'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* ==================== STUDENT SUBMISSIONS (SRS Fig 26) ==================== */}
          {activeTab === 'submissions' && (
            <div className="space-y-4 max-w-6xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900">Student Submissions</h1>
                  <p className="text-xs text-slate-500">
                    Review attachments, approve, send remarks, or apply digital signature.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={subSearch}
                      onChange={(e) => setSubSearch(e.target.value)}
                      placeholder="Search student or LRN..."
                      className="pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <select
                    value={subGradeFilter}
                    onChange={(e) => setSubGradeFilter(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  >
                    <option>All Grades</option>
                    <option>Grade 7</option>
                    <option>Grade 8</option>
                    <option>Grade 9</option>
                    <option>Grade 10</option>
                    <option>Grade 11</option>
                    <option>Grade 12</option>
                  </select>
                  <select
                    value={subSectionFilter}
                    onChange={(e) => setSubSectionFilter(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  >
                    <option>All Sections</option>
                    <option>Rose</option>
                    <option>STEM</option>
                    <option>Daisy</option>
                  </select>
                  <select
                    value={subStatusFilter}
                    onChange={(e) => setSubStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="All">All Status</option>
                    <option value="Pending">Pending</option>
                    <option value="Submitted">Submitted</option>
                    <option value="With Remarks">With Remarks</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Signed">Signed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Student Table */}
                <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden h-fit">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Student Name</th>
                        <th className="py-2.5 px-3 font-semibold">Grade / Section</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 px-3 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSubmissionRows.map((row) => {
                        const selected = activeRow?.student.student_id === row.student.student_id;
                        return (
                          <tr
                            key={row.student.student_id}
                            onClick={() => setSelectedStudentId(row.student.student_id)}
                            className={`cursor-pointer ${
                              selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {row.student.last_name}, {row.student.first_name}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {row.student.grade_level} - {row.student.section}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${statusBadge(
                                  row.status
                                )}`}
                              >
                                {row.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button className="text-blue-900 font-semibold hover:underline cursor-pointer">
                                View
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredSubmissionRows.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-500">
                            No students match the selected filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Submission Details Pane (SRS Fig 26 Right) */}
                <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  {activeRow ? (
                    <>
                      <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900">
                            Submission Details
                          </span>
                          <h2 className="text-base font-bold text-slate-900">
                            {activeRow.student.last_name}, {activeRow.student.first_name}{' '}
                            {activeRow.student.middle_name}
                          </h2>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            LRN: {activeRow.student.student_number} · {activeRow.student.grade_level} -{' '}
                            {activeRow.student.section}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-md border text-xs font-semibold ${statusBadge(
                            activeRow.status
                          )}`}
                        >
                          {activeRow.status}
                        </span>
                      </div>

                      {/* Submitted Requirements List */}
                      <div className="space-y-3">
                        {activeRow.assignments.map((asg) => {
                          const req = requirements.find((r) => r.requirement_id === asg.requirement_id);
                          const sub = submissions.find((s) => s.assignment_id === asg.assignment_id);
                          return (
                            <div
                              key={asg.assignment_id}
                              className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/70"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  {req?.requirement_name || 'Requirement'}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${statusBadge(
                                    asg.status
                                  )}`}
                                >
                                  {asg.status}
                                </span>
                              </div>

                              {sub ? (
                                <div className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-2">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium text-slate-800 flex items-center gap-1.5 truncate">
                                      <FileText className="w-3.5 h-3.5 text-blue-800 shrink-0" />
                                      {sub.file_name}
                                    </span>
                                    <a
                                      href={sub.file_url}
                                      download={sub.file_name}
                                      className="inline-flex items-center gap-1 text-blue-900 font-semibold hover:underline shrink-0 ml-2"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>Download</span>
                                    </a>
                                  </div>

                                  {sub.file_url.startsWith('data:image/') && (
                                    <img
                                      src={sub.file_url}
                                      alt={sub.file_name}
                                      className="max-h-36 rounded-lg border border-slate-200 object-contain"
                                    />
                                  )}

                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        reviewSubmission({
                                          submission_id: sub.submission_id,
                                          status: 'Approved',
                                          remarks: remarksInput || 'Verified and approved.',
                                          reviewer_personnel_id: currentPersonnel.personnel_id,
                                        });
                                        setRemarksInput('');
                                        showNotice(`Approved "${sub.file_name}".`);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Approve</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        reviewSubmission({
                                          submission_id: sub.submission_id,
                                          status: 'With Remarks',
                                          remarks:
                                            remarksInput ||
                                            'Please review attachment and submit updated file.',
                                          reviewer_personnel_id: currentPersonnel.personnel_id,
                                        });
                                        setRemarksInput('');
                                        showNotice(`Sent remarks for "${sub.file_name}".`);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      <MessageSquareWarning className="w-3.5 h-3.5" />
                                      <span>Send Remarks</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        reviewSubmission({
                                          submission_id: sub.submission_id,
                                          status: 'Rejected',
                                          remarks: remarksInput || 'Invalid or unreadable attachment.',
                                          reviewer_personnel_id: currentPersonnel.personnel_id,
                                        });
                                        setRemarksInput('');
                                        showNotice(`Rejected "${sub.file_name}".`);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Reject</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500">
                                  No file uploaded yet by student.
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Remarks Input */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Reviewer Remarks / Feedback
                        </label>
                        <input
                          type="text"
                          value={remarksInput}
                          onChange={(e) => setRemarksInput(e.target.value)}
                          placeholder="Add approval note or revision instructions..."
                          className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                        />
                      </div>

                      {/* Personnel Signature & Clearance Action */}
                      <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs">
                          <span className="text-slate-500 block text-[11px]">
                            Registered Signature
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-slate-800">
                            {currentSigRecord
                              ? currentSigRecord.verification_code
                              : 'Register signature first'}
                          </span>
                        </div>

                        {activeRow.status === 'Signed' ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={revokeReasonInput}
                              onChange={(e) => setRevokeReasonInput(e.target.value)}
                              placeholder="Reason for revoking..."
                              className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-40"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                revokeClearanceSignatureForStudent({
                                  personnel_id: currentPersonnel.personnel_id,
                                  student_id: activeRow.student.student_id,
                                  reason: revokeReasonInput || undefined,
                                });
                                setRevokeReasonInput('');
                                showNotice('Clearance signature revoked for re-verification.');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                            >
                              <Undo2 className="w-3.5 h-3.5" />
                              <span>Undo Signature</span>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              signClearanceForStudent(
                                currentPersonnel.personnel_id,
                                activeRow.student.student_id
                              );
                              showNotice(
                                `Digitally signed ${currentPersonnel.assigned_subject} clearance for ${activeRow.student.last_name}, ${activeRow.student.first_name}.`
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold cursor-pointer"
                          >
                            <PenTool className="w-3.5 h-3.5" />
                            <span>Approve &amp; Sign Clearance</span>
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="py-12 text-center text-xs text-slate-500">
                      Select a student from the list to inspect submissions.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== DIGITAL SIGNATURE (SRS Fig 27) ==================== */}
          {activeTab === 'signature' && (
            <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-lg font-bold text-slate-900">Digital Signature</h1>
                  <p className="text-xs text-slate-500">
                    Register or update your official clearance signature inside the pad below.
                  </p>
                </div>
                {currentSigRecord && (
                  <span className="text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                    {currentSigRecord.verification_code}
                  </span>
                )}
              </div>

              {sigSavedBanner && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  {sigSavedBanner}
                </div>
              )}

              <div className="border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={320}
                  height={180}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="w-full h-56 touch-none cursor-crosshair bg-white"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStrokes([]);
                    setSigSavedBanner(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear Pad</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveSignature}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Digital Signature</span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== CLEARANCE RECORDS (SRS Fig 28) ==================== */}
          {activeTab === 'records' && (
            <div className="space-y-4 max-w-6xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900">Clearance Records</h1>
                  <p className="text-xs text-slate-500">
                    Search and view student clearance forms by school year, level, grade, section, and term.
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={recSearch}
                    onChange={(e) => setRecSearch(e.target.value)}
                    placeholder="Search student name or LRN..."
                    className="pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 bg-white p-3.5 rounded-xl border border-slate-200 text-xs">
                <select
                  value={recSy}
                  onChange={(e) => setRecSy(e.target.value)}
                  className="p-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="All">All School Years</option>
                  <option value="2026-2027">SY 2026-2027</option>
                </select>
                <select
                  value={recLevel}
                  onChange={(e) => setRecLevel(e.target.value)}
                  className="p-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="All">All School Levels</option>
                  <option value="Junior High School">Junior High School</option>
                  <option value="Senior High School">Senior High School</option>
                </select>
                <select
                  value={recGrade}
                  onChange={(e) => setRecGrade(e.target.value)}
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
                  <option value="STEM">STEM</option>
                </select>
                <select
                  value={recTerm}
                  onChange={(e) => setRecTerm(e.target.value)}
                  className="p-2 bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="All">All Terms</option>
                  <option value="Second Semester">Second Semester</option>
                  <option value="First Semester">First Semester</option>
                </select>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                    <tr>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">LRN</th>
                      <th className="py-3 px-4">Grade &amp; Section</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecordRows.map(({ student, record }) => (
                      <tr key={student.student_id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {student.last_name}, {student.first_name} {student.middle_name}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                          {student.student_number}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {student.grade_level} - {student.section}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${statusBadge(
                              record?.overall_status === 'Cleared' ? 'Cleared' : 'Pending'
                            )}`}
                          >
                            {record?.overall_status || 'Pending'} ({record?.progress_percentage ?? 0}%)
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => setViewCertStudent(student)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Clearance Form</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {viewCertStudent && (
        <ClearanceCertificateModal
          isOpen={!!viewCertStudent}
          onClose={() => setViewCertStudent(null)}
          student={viewCertStudent}
          record={records.find((r) => r.student_id === viewCertStudent.student_id)}
        />
      )}
    </div>
  );
};
