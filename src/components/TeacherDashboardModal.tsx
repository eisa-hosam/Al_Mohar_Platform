import {
  Award,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  FileText,
  Film,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  MessageCircleQuestion,
  MessageSquare,
  Palette,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  exportCertificateHtml,
  exportCertificatePng,
  exportCredentialCardHtml,
  exportCredentialCardPng,
} from '../exportUtils';
import {
  ADMIN_EMAIL,
  deleteCommentFromFirestore,
  deleteNotificationInFirestore,
  deleteReviewFromFirestore,
  deleteVideoFromFirestore,
  fetchAdminReviewsFromFirestore,
  fetchAllCertificatesForDesigner,
  fetchAllCommentsAcrossVideosForDesigner,
  fetchAllQuizSubmissionsFromFirestore,
  fetchAllUsersForDesigner,
  fetchNotificationsFromFirestore,
  fetchPublicReviewsFromFirestore,
  fetchTeacherRecoveryFromVaultInFirestore,
  getCurrentUserIdToken,
  publishNotificationInFirestore,
  saveGlobalThemeToFirestore,
  saveTeacherRecoveryToVaultInFirestore,
  saveVideoToFirestore,
  toggleReviewVisibilityInFirestore,
  updateVideoQuizInFirestore,
} from '../firebase';
import {
  AZHAR_BRANCHES,
  AZHAR_GRADES,
  type AzharGradeId,
  DEFAULT_PLATFORM_THEME,
  getVideoQuizQuestions,
  type GoogleUserInfo,
  type LessonNotification,
  OFFICIAL_PLATFORM_URL,
  type PlatformReview,
  type PlatformTheme,
  type QuizQuestionItem,
  type QuizSubmissionRecord,
  type SiteOverviewStats,
  type StudentCertificate,
  type StudentInquiry,
  type TeacherVaultInfo,
  THEME_PRESETS,
  type UserAccountRecord,
  type VideoComment,
  type VideoItem,
} from '../types';

export type DashboardTab =
  | 'site-info'
  | 'videos'
  | 'notifications'
  | 'inquiries'
  | 'reviews'
  | 'appearance'
  | 'security';

interface TeacherDashboardModalProps {
  token: string | null;
  teacherName: string;
  sessionPassword: string;
  googleUser: GoogleUserInfo | null;
  isFirebaseAdmin: boolean;
  initialTab?: DashboardTab;
  onTeacherSessionUnlocked: (
    token: string,
    name: string,
    password: string,
  ) => void;
  videos: VideoItem[];
  savedTheme: PlatformTheme;
  onPreviewTheme: (theme: PlatformTheme) => void;
  onThemeSaved: (theme: PlatformTheme) => void;
  onPasswordUpdated: (newPassword: string) => void;
  onPrintablePasswordChange: (password: string) => void;
  onPrintCredentials: () => void;
  onClose: () => void;
  onLogout: () => void;
  onVideosChanged: () => void;
  onReviewsChanged: () => void;
  onNotificationsChanged?: () => void;
}

interface QuizQuestionDraft {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
}

function createEmptyQuizDrafts(): [
  QuizQuestionDraft,
  QuizQuestionDraft,
  QuizQuestionDraft,
] {
  return [
    {question: '', options: ['', '', '', ''], correctIndex: 0},
    {question: '', options: ['', '', '', ''], correctIndex: 0},
    {question: '', options: ['', '', '', ''], correctIndex: 0},
  ];
}

function draftsFromVideo(
  video: VideoItem,
): [QuizQuestionDraft, QuizQuestionDraft, QuizQuestionDraft] {
  const existing = getVideoQuizQuestions(video);
  const drafts = createEmptyQuizDrafts();
  for (let i = 0; i < 3; i++) {
    const q = existing[i];
    if (q) {
      drafts[i] = {
        question: q.question,
        options: [
          q.options[0] || '',
          q.options[1] || '',
          q.options[2] || '',
          q.options[3] || '',
        ],
        correctIndex: q.correctIndex,
      };
    }
  }
  return drafts;
}

function validateAndExtractDrafts(drafts: QuizQuestionDraft[]): {
  items: QuizQuestionItem[];
  error: string | null;
} {
  const items: QuizQuestionItem[] = [];
  for (let i = 0; i < drafts.length; i++) {
    const qTrim = drafts[i].question.trim();
    const optsTrim = drafts[i].options.map((o) => o.trim());
    const hasAnyOpt = optsTrim.some((o) => o.length > 0);
    const hasAllOpts = optsTrim.every((o) => o.length > 0);

    if (!qTrim && !hasAnyOpt) {
      continue;
    }
    if (!qTrim && hasAnyOpt) {
      return {
        items: [],
        error: `يرجى كتابة نص السؤال رقم ${i + 1} أو تفريغ اختياراته.`,
      };
    }
    if (qTrim && !hasAllOpts) {
      return {
        items: [],
        error: `في السؤال رقم ${i + 1}، يرجى ملء الاختيارات الأربعة كاملة.`,
      };
    }
    items.push({
      question: qTrim,
      options: optsTrim,
      correctIndex: drafts[i].correctIndex,
    });
  }
  return {items, error: null};
}

const QUESTION_ORDINALS = ['السؤال الأول', 'السؤال الثاني', 'السؤال الثالث'];

const COLOR_FIELDS: {
  key: keyof Omit<PlatformTheme, 'presetId'>;
  label: string;
}[] = [
  {key: 'bg', label: 'لون الخلفية الرئيسية'},
  {key: 'bgSecondary', label: 'لون الخلفية الثانوية'},
  {key: 'surface', label: 'لون البطاقات والنوافذ'},
  {key: 'card', label: 'لون البطاقات المميّزة'},
  {key: 'accent', label: 'اللون الرئيسي (الأزرار والحدود)'},
  {key: 'accentLight', label: 'درجة التمييز الفاتحة (العناوين)'},
  {key: 'text', label: 'لون النص الأساسي'},
  {key: 'textMuted', label: 'لون النص الفرعي'},
];

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatArabicDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function getGradeTitle(gradeId: AzharGradeId): string {
  return AZHAR_GRADES.find((g) => g.id === gradeId)?.title || '';
}

function formatProviderLabel(providerId: string): string {
  if (providerId.includes('google')) return 'جوجل';
  if (providerId.includes('facebook')) return 'فيسبوك';
  return 'بريد إلكتروني';
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds} ثانية`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  return `${hours} ساعة و${mins % 60} دقيقة`;
}

function mergeQuizSubmissions(
  a: QuizSubmissionRecord[],
  b: QuizSubmissionRecord[],
): QuizSubmissionRecord[] {
  const map = new Map<string, QuizSubmissionRecord>();
  for (const item of [...a, ...b]) {
    if (!item || !item.videoId) continue;
    const key = `${item.studentUid}_${item.videoId}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
    } else {
      const tNew = new Date(item.submittedAt).getTime() || 0;
      const tOld = new Date(existing.submittedAt).getTime() || 0;
      if (tNew >= tOld) {
        map.set(key, item);
      }
    }
  }
  return Array.from(map.values()).sort(
    (x, y) =>
      (new Date(y.submittedAt).getTime() || 0) -
      (new Date(x.submittedAt).getTime() || 0),
  );
}

export default function TeacherDashboardModal({
  token,
  teacherName,
  sessionPassword,
  googleUser,
  isFirebaseAdmin,
  initialTab,
  onTeacherSessionUnlocked,
  videos,
  savedTheme,
  onPreviewTheme,
  onThemeSaved,
  onPasswordUpdated,
  onPrintablePasswordChange,
  onPrintCredentials,
  onClose,
  onLogout,
  onVideosChanged,
  onReviewsChanged,
  onNotificationsChanged,
}: TeacherDashboardModalProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    initialTab || (isFirebaseAdmin && !token ? 'site-info' : 'videos'),
  );

  // Designer Site Info + Password Vault + Comments State
  const [siteOverview, setSiteOverview] = useState<SiteOverviewStats | null>(
    null,
  );
  const [registeredUsers, setRegisteredUsers] = useState<UserAccountRecord[]>(
    [],
  );
  const [issuedCertificates, setIssuedCertificates] = useState<
    StudentCertificate[]
  >([]);
  const [designerComments, setDesignerComments] = useState<VideoComment[]>([]);
  const [vaultInfo, setVaultInfo] = useState<TeacherVaultInfo | null>(null);
  const [showVaultPassword, setShowVaultPassword] = useState(false);
  const [copiedVaultPass, setCopiedVaultPass] = useState(false);
  const [designerNewTeacherPass, setDesignerNewTeacherPass] = useState('');
  const [resettingTeacherPass, setResettingTeacherPass] = useState(false);
  const [designerPassMsg, setDesignerPassMsg] = useState('');
  const [designerPassErr, setDesignerPassErr] = useState('');
  const [designerLoading, setDesignerLoading] = useState(false);

  // Quiz Submissions ("Who Answered Correctly")
  const [quizSubmissions, setQuizSubmissions] = useState<
    QuizSubmissionRecord[]
  >([]);
  const [quizFilterMode, setQuizFilterMode] = useState<
    'all' | 'winners' | 'partial'
  >('all');
  const [quizVideoFilter, setQuizVideoFilter] = useState<string>('all');

  // Inline Teacher Unlock Form (when designer enters via Google without teacher password yet)
  const [unlockName, setUnlockName] = useState('محمد المهر');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockLoading, setUnlockLoading] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  // Video Upload + 3-Question Quiz State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [gradeId, setGradeId] = useState<AzharGradeId>('prep-1');
  const [branchChoice, setBranchChoice] = useState<string>(AZHAR_BRANCHES[0]);
  const [customBranch, setCustomBranch] = useState('');
  const [description, setDescription] = useState('');
  const [newQuizDrafts, setNewQuizDrafts] = useState<
    [QuizQuestionDraft, QuizQuestionDraft, QuizQuestionDraft]
  >(() => createEmptyQuizDrafts());

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<
    string | null
  >(null);

  // Edit 3-Question Quiz for Existing Video
  const [editingQuizVideoId, setEditingQuizVideoId] = useState<string | null>(
    null,
  );
  const [editQuizDrafts, setEditQuizDrafts] = useState<
    [QuizQuestionDraft, QuizQuestionDraft, QuizQuestionDraft]
  >(() => createEmptyQuizDrafts());
  const [editQuizError, setEditQuizError] = useState('');
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Inquiries State
  const [inquiries, setInquiries] = useState<StudentInquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiryFilter, setInquiryFilter] = useState<
    'all' | 'pending' | 'replied'
  >('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  // Reviews State (from Firestore)
  const [adminReviews, setAdminReviews] = useState<PlatformReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Theme Editor State
  const [draftTheme, setDraftTheme] = useState<PlatformTheme>(savedTheme);
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeMessage, setThemeMessage] = useState('');
  const [themeError, setThemeError] = useState('');

  // Change Password & Exportable Credential Sheet State
  const [teacherNameForChange, setTeacherNameForChange] = useState(
    teacherName || 'محمد المهر',
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [printPasswordInput, setPrintPasswordInput] = useState(sessionPassword);
  const [showPrintPassword, setShowPrintPassword] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [exportingType, setExportingType] = useState<'png' | 'html' | null>(
    null,
  );

  // Teacher Alerts & Notifications Tab State
  const [dashboardNotifications, setDashboardNotifications] = useState<
    LessonNotification[]
  >([]);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifGradeId, setNotifGradeId] = useState<AzharGradeId | 'all'>('all');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifError, setNotifError] = useState('');
  const [notifSuccess, setNotifSuccess] = useState('');

  const buildAuthHeaders = useCallback(
    async (includeJsonContentType = false): Promise<Record<string, string>> => {
      const headers: Record<string, string> = {};
      if (includeJsonContentType) {
        headers['Content-Type'] = 'application/json';
      }
      const idToken = isFirebaseAdmin ? await getCurrentUserIdToken() : null;
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      } else if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
      if (idToken) {
        headers['X-Designer-Token'] = idToken;
      }
      return headers;
    },
    [token, isFirebaseAdmin],
  );

  useEffect(() => {
    setDraftTheme(savedTheme);
  }, [savedTheme]);

  useEffect(() => {
    if (sessionPassword) {
      setPrintPasswordInput(sessionPassword);
      onPrintablePasswordChange(sessionPassword);
    }
  }, [sessionPassword, onPrintablePasswordChange]);

  const fetchAdminInquiries = useCallback(async () => {
    if (!token && !isFirebaseAdmin) {
      setInquiries([]);
      return;
    }
    setInquiriesLoading(true);
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/admin/inquiries', {headers});
      if (res.status === 401) {
        if (!isFirebaseAdmin) {
          onLogout();
        }
        return;
      }
      const data = await res.json();
      setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
    } catch {
      setInquiries([]);
    } finally {
      setInquiriesLoading(false);
    }
  }, [token, isFirebaseAdmin, buildAuthHeaders, onLogout]);

  const fetchAdminReviews = useCallback(async () => {
    setReviewsLoading(true);
    try {
      const list = isFirebaseAdmin
        ? await fetchAdminReviewsFromFirestore()
        : (await fetchPublicReviewsFromFirestore()).reviews;
      setAdminReviews(list);
    } catch {
      setAdminReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, [isFirebaseAdmin]);

  const fetchQuizSubmissionsData = useCallback(async () => {
    if (!token && !isFirebaseAdmin) {
      setQuizSubmissions([]);
      return;
    }
    try {
      const headers = await buildAuthHeaders();
      const [firestoreSubs, serverSubs] = await Promise.all([
        isFirebaseAdmin
          ? fetchAllQuizSubmissionsFromFirestore().catch(() => [])
          : Promise.resolve([]),
        fetch('/api/admin/quiz-submissions', {headers})
          .then((r) => (r.ok ? r.json() : {submissions: []}))
          .then((d) =>
            Array.isArray(d.submissions)
              ? (d.submissions as QuizSubmissionRecord[])
              : [],
          )
          .catch(() => [] as QuizSubmissionRecord[]),
      ]);
      setQuizSubmissions(mergeQuizSubmissions(firestoreSubs, serverSubs));
    } catch {
      setQuizSubmissions([]);
    }
  }, [token, isFirebaseAdmin, buildAuthHeaders]);

  const fetchDesignerOverview = useCallback(async () => {
    setDesignerLoading(true);
    try {
      const headers = await buildAuthHeaders();
      const overviewPromise = fetch('/api/site-overview')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

      const usersPromise = isFirebaseAdmin
        ? fetchAllUsersForDesigner().catch(() => [])
        : Promise.resolve([]);

      const certsPromise = isFirebaseAdmin
        ? fetchAllCertificatesForDesigner().catch(() => [])
        : Promise.resolve([]);

      const commentsPromise = isFirebaseAdmin
        ? fetchAllCommentsAcrossVideosForDesigner(
            videos.map((v) => v.id),
          ).catch(() => [])
        : Promise.resolve([]);

      const serverCredsPromise = isFirebaseAdmin
        ? fetch('/api/designer/teacher-credentials', {headers})
            .then((r) => (r.ok ? (r.json() as Promise<TeacherVaultInfo>) : null))
            .catch(() => null)
        : Promise.resolve(null);

      const firestoreVaultPromise = isFirebaseAdmin
        ? fetchTeacherRecoveryFromVaultInFirestore().catch(() => null)
        : Promise.resolve(null);

      const [overview, users, certs, commentsList, serverCreds, firestoreVault] =
        await Promise.all([
          overviewPromise,
          usersPromise,
          certsPromise,
          commentsPromise,
          serverCredsPromise,
          firestoreVaultPromise,
        ]);

      setSiteOverview(overview);
      setRegisteredUsers(users);
      setIssuedCertificates(certs);
      setDesignerComments(commentsList);

      if (isFirebaseAdmin) {
        const chosenVault =
          serverCreds && serverCreds.hasRecovery && serverCreds.currentPassword
            ? serverCreds
            : firestoreVault &&
                firestoreVault.hasRecovery &&
                firestoreVault.currentPassword
              ? firestoreVault
              : serverCreds || firestoreVault;

        if (chosenVault) {
          setVaultInfo(chosenVault);
          if (chosenVault.hasRecovery && chosenVault.currentPassword) {
            setPrintPasswordInput(
              (prev) => prev || chosenVault.currentPassword,
            );
            onPrintablePasswordChange(chosenVault.currentPassword);
            if (
              serverCreds?.hasRecovery &&
              serverCreds.currentPassword &&
              (!firestoreVault?.hasRecovery ||
                firestoreVault.currentPassword !== serverCreds.currentPassword)
            ) {
              saveTeacherRecoveryToVaultInFirestore(
                serverCreds.teacherName,
                serverCreds.currentPassword,
              ).catch(() => {});
            }
          }
        }
      }
    } finally {
      setDesignerLoading(false);
    }
  }, [isFirebaseAdmin, videos, buildAuthHeaders, onPrintablePasswordChange]);

  const fetchDashboardNotifications = useCallback(async () => {
    try {
      const [fsList, srvList] = await Promise.all([
        fetchNotificationsFromFirestore().catch(() => [] as LessonNotification[]),
        fetch('/api/notifications')
          .then((r) => (r.ok ? r.json() : {notifications: []}))
          .then((d) =>
            Array.isArray(d.notifications)
              ? (d.notifications as LessonNotification[])
              : [],
          )
          .catch(() => [] as LessonNotification[]),
      ]);
      const map = new Map<string, LessonNotification>();
      for (const n of [...fsList, ...srvList]) {
        map.set(n.id, n);
      }
      setDashboardNotifications(
        Array.from(map.values()).sort(
          (a, b) =>
            (new Date(b.createdAt).getTime() || 0) -
            (new Date(a.createdAt).getTime() || 0),
        ),
      );
    } catch {
      setDashboardNotifications([]);
    }
  }, []);

  useEffect(() => {
    void fetchAdminInquiries();
    void fetchAdminReviews();
    void fetchQuizSubmissionsData();
    void fetchDesignerOverview();
    void fetchDashboardNotifications();
  }, [
    fetchAdminInquiries,
    fetchAdminReviews,
    fetchQuizSubmissionsData,
    fetchDesignerOverview,
    fetchDashboardNotifications,
  ]);

  function handleCloseDashboard() {
    onPreviewTheme(savedTheme);
    onClose();
  }

  async function handleUnlockTeacherSession(e: FormEvent) {
    e.preventDefault();
    setUnlockError('');
    if (!unlockName.trim() || !unlockPassword) {
      setUnlockError('يرجى إدخال اسم الأستاذ وكلمة المرور.');
      return;
    }
    setUnlockLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: unlockName.trim(),
          password: unlockPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlockError(data.error || 'بيانات المعلم غير صحيحة.');
        return;
      }
      onTeacherSessionUnlocked(
        data.token,
        data.teacherName || unlockName.trim(),
        unlockPassword,
      );
      if (isFirebaseAdmin) {
        saveTeacherRecoveryToVaultInFirestore(
          data.teacherName || unlockName.trim(),
          unlockPassword,
        ).catch(() => {});
      }
      setUnlockPassword('');
    } catch {
      setUnlockError('تعذر الاتصال بالخادم.');
    } finally {
      setUnlockLoading(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setUploadError('');
    setUploadSuccess('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (
      !file.type.startsWith('video/') &&
      !/\.(mp4|webm|mov|m4v|mkv|avi)$/i.test(file.name)
    ) {
      setUploadError('يرجى اختيار ملف فيديو صالح فقط من جهازك أو هاتفك.');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSelectedFile(file);
  }

  async function handleUploadVideo(e: FormEvent) {
    e.preventDefault();
    setUploadError('');
    setUploadSuccess('');

    const finalBranch =
      branchChoice === '__custom__' ? customBranch.trim() : branchChoice;

    if (!selectedFile) {
      setUploadError('يرجى اختيار ملف الفيديو من جهازك أولاً.');
      return;
    }
    if (!title.trim() || !finalBranch) {
      setUploadError('يرجى كتابة عنوان الدرس وتحديد الفرع الأزهري.');
      return;
    }

    const {items: quizItems, error: quizValidationError} =
      validateAndExtractDrafts(newQuizDrafts);
    if (quizValidationError) {
      setUploadError(quizValidationError);
      return;
    }

    const designerIdToken = isFirebaseAdmin
      ? await getCurrentUserIdToken()
      : null;
    if (!token && !designerIdToken) {
      setUploadError(
        'لرفع ملفات الفيديو على الخادم، يرجى تسجيل الدخول بحساب الأستاذ أو المصمم.',
      );
      return;
    }

    const formData = new FormData();
    formData.append('video', selectedFile);
    formData.append('title', title.trim());
    formData.append('gradeId', gradeId);
    formData.append('branch', finalBranch);
    formData.append('description', description.trim());
    formData.append('quizQuestions', JSON.stringify(quizItems));

    setUploading(true);
    setUploadProgress(0);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/videos');
    xhr.setRequestHeader('Authorization', `Bearer ${token || designerIdToken}`);
    if (designerIdToken) {
      xhr.setRequestHeader('X-Designer-Token', designerIdToken);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        const pct = Math.round((evt.loaded / evt.total) * 100);
        setUploadProgress(pct);
      }
    };

    xhr.onload = async () => {
      if (xhr.status === 401) {
        setUploading(false);
        if (!isFirebaseAdmin) {
          onLogout();
        } else {
          setUploadError('تعذر التحقق من صلاحية الرفع، يرجى تحديث الصفحة.');
        }
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data.video) {
          if (isFirebaseAdmin && googleUser) {
            try {
              await saveVideoToFirestore({
                id: data.video.id,
                title: title.trim(),
                gradeId,
                branch: finalBranch,
                description: description.trim(),
                streamUrl: data.video.streamUrl,
                mimeType: data.video.mimeType || 'video/mp4',
                fileSize: Number(data.video.fileSize || selectedFile.size),
                originalName: data.video.originalName || selectedFile.name,
                quizQuestions: quizItems,
                teacherUid: googleUser.uid,
              });
              if (data.notification) {
                await publishNotificationInFirestore({
                  id: String(data.notification.id || `notif-${data.video.id}`),
                  type: 'new-lesson',
                  title: String(data.notification.title || title.trim()),
                  body: String(data.notification.body || ''),
                  gradeId,
                  videoId: data.video.id,
                });
              }
            } catch {
              // Video and quiz are already saved automatically on the server
            }
          }

          setTitle('');
          setDescription('');
          setCustomBranch('');
          setNewQuizDrafts(createEmptyQuizDrafts());
          setSelectedFile(null);
          setUploadProgress(100);
          if (fileInputRef.current) fileInputRef.current.value = '';
          setUploadSuccess(
            quizItems.length > 0
              ? `تم رفع الفيديو وحفظ الاختبار (${quizItems.length} أسئلة) وإرسال إشعار للطلاب تلقائياً.`
              : 'تم رفع الفيديو وإرسال إشعار للطلاب تلقائياً بنجاح.',
          );
          onVideosChanged();
          onNotificationsChanged?.();
          void fetchDashboardNotifications();
        } else {
          setUploadError(data.error || 'تعذر رفع الفيديو.');
        }
      } catch {
        setUploadError('تعذر حفظ بيانات الدرس، يرجى المحاولة مرة أخرى.');
      } finally {
        setUploading(false);
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setUploadError('حدث خطأ في الشبكة أثناء رفع الفيديو.');
    };

    xhr.send(formData);
  }

  function startEditingQuiz(video: VideoItem) {
    setEditingQuizVideoId(video.id);
    setEditQuizError('');
    setEditQuizDrafts(draftsFromVideo(video));
  }

  async function handleSaveEditedQuiz(videoId: string) {
    setEditQuizError('');
    const {items, error} = validateAndExtractDrafts(editQuizDrafts);
    if (error) {
      setEditQuizError(error);
      return;
    }
    setSavingQuiz(true);
    try {
      const headers = await buildAuthHeaders(true);
      let savedAnywhere = false;
      if (headers.Authorization) {
        const res = await fetch(`/api/admin/videos/${videoId}/quiz`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({quizQuestions: items}),
        });
        if (res.status === 401 && !isFirebaseAdmin) {
          onLogout();
          return;
        }
        if (res.ok) {
          savedAnywhere = true;
        }
      }
      if (isFirebaseAdmin) {
        await updateVideoQuizInFirestore(videoId, items);
        savedAnywhere = true;
      }
      if (!savedAnywhere) {
        setEditQuizError('تعذر حفظ أسئلة الاختبار لهذا الدرس.');
        return;
      }
      setEditingQuizVideoId(null);
      onVideosChanged();
    } catch {
      setEditQuizError('تعذر حفظ الأسئلة، يرجى المحاولة مرة أخرى.');
    } finally {
      setSavingQuiz(false);
    }
  }

  async function handleDeleteVideo(videoId: string) {
    try {
      const headers = await buildAuthHeaders();
      if (headers.Authorization) {
        const res = await fetch(`/api/admin/videos/${videoId}`, {
          method: 'DELETE',
          headers,
        });
        if (res.status === 401 && !isFirebaseAdmin) {
          onLogout();
          return;
        }
      }
      if (isFirebaseAdmin) {
        await deleteVideoFromFirestore(videoId).catch(() => {});
      }
      setConfirmDeleteVideoId(null);
      onVideosChanged();
    } catch {
      // Ignore network error
    }
  }

  async function handleDeleteCommentAsDesigner(videoId: string, commentId: string) {
    try {
      await deleteCommentFromFirestore(videoId, commentId);
      setDesignerComments((prev) => prev.filter((c) => c.id !== commentId));
      onVideosChanged();
    } catch {
      // Error logged via handleFirestoreError
    }
  }

  async function handleSendAnnouncement(e: FormEvent) {
    e.preventDefault();
    setNotifError('');
    setNotifSuccess('');

    const cleanTitle = notifTitle.trim();
    const cleanBody = notifBody.trim();
    if (!cleanTitle || !cleanBody) {
      setNotifError('يرجى كتابة عنوان التنبيه ونص الرسالة للطلاب.');
      return;
    }

    setSendingNotif(true);
    try {
      const headers = await buildAuthHeaders(true);
      let createdNotif: LessonNotification | null = null;
      if (headers.Authorization) {
        const res = await fetch('/api/admin/notifications', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            title: cleanTitle,
            body: cleanBody,
            gradeId: notifGradeId,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setNotifError(data.error || 'تعذر إرسال التنبيه.');
          return;
        }
        createdNotif = data.notification as LessonNotification;
      }

      if (isFirebaseAdmin) {
        const fsId = createdNotif?.id || `notif-${crypto.randomUUID()}`;
        await publishNotificationInFirestore({
          id: fsId,
          type: 'announcement',
          title: cleanTitle,
          body: cleanBody,
          gradeId: notifGradeId,
        }).catch(() => {});
      }

      setNotifTitle('');
      setNotifBody('');
      setNotifSuccess('تم إرسال الإشعار للطلاب على المنصة والهواتف المفعّلة.');
      await fetchDashboardNotifications();
      onNotificationsChanged?.();
    } catch {
      setNotifError('تعذر الاتصال بالخادم لإرسال التنبيه.');
    } finally {
      setSendingNotif(false);
    }
  }

  async function handleDeleteDashboardNotification(notifId: string) {
    try {
      const headers = await buildAuthHeaders();
      if (headers.Authorization) {
        await fetch(`/api/admin/notifications/${notifId}`, {
          method: 'DELETE',
          headers,
        }).catch(() => {});
      }
      if (isFirebaseAdmin) {
        await deleteNotificationInFirestore(notifId).catch(() => {});
      }
      setDashboardNotifications((prev) => prev.filter((n) => n.id !== notifId));
      onNotificationsChanged?.();
    } catch {
      // Ignore cleanup error
    }
  }

  async function handleReplyInquiry(inquiryId: string) {
    const draft = (replyDrafts[inquiryId] || '').trim();
    if (!draft) return;

    setReplyingId(inquiryId);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch(`/api/admin/inquiries/${inquiryId}/reply`, {
        method: 'POST',
        headers,
        body: JSON.stringify({reply: draft}),
      });
      if (res.status === 401 && !isFirebaseAdmin) {
        onLogout();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setInquiries((prev) =>
          prev.map((item) => (item.id === inquiryId ? data.inquiry : item)),
        );
        setReplyDrafts((prev) => ({...prev, [inquiryId]: ''}));
      }
    } finally {
      setReplyingId(null);
    }
  }

  async function handleDeleteInquiry(inquiryId: string) {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/inquiries/${inquiryId}`, {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      setInquiries((prev) => prev.filter((i) => i.id !== inquiryId));
    }
  }

  async function handleToggleReviewVisibility(review: PlatformReview) {
    await toggleReviewVisibilityInFirestore(review.id, !review.isVisible);
    setAdminReviews((prev) =>
      prev.map((r) =>
        r.id === review.id ? {...r, isVisible: !review.isVisible} : r,
      ),
    );
    onReviewsChanged();
  }

  async function handleDeleteReview(reviewId: string) {
    await deleteReviewFromFirestore(reviewId);
    setAdminReviews((prev) => prev.filter((r) => r.id !== reviewId));
    onReviewsChanged();
  }

  function updateDraftThemeColor(
    key: keyof Omit<PlatformTheme, 'presetId'>,
    hex: string,
  ) {
    const updated: PlatformTheme = {
      ...draftTheme,
      presetId: 'custom',
      [key]: hex,
    };
    setDraftTheme(updated);
    onPreviewTheme(updated);
    setThemeMessage('');
    setThemeError('');
  }

  function applyPresetPreview(theme: PlatformTheme) {
    setDraftTheme(theme);
    onPreviewTheme(theme);
    setThemeMessage('');
    setThemeError('');
  }

  async function handleSaveTheme() {
    setSavingTheme(true);
    setThemeMessage('');
    setThemeError('');
    try {
      if (isFirebaseAdmin) {
        await saveGlobalThemeToFirestore(draftTheme);
      }
      const headers = await buildAuthHeaders(true);
      if (headers.Authorization) {
        const res = await fetch('/api/admin/theme', {
          method: 'PUT',
          headers,
          body: JSON.stringify(draftTheme),
        });
        if (res.status === 401 && !isFirebaseAdmin) {
          onLogout();
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          setThemeError(data.error || 'تعذر حفظ ألوان المنصة.');
          return;
        }
        onThemeSaved(data.theme);
      } else {
        onThemeSaved(draftTheme);
      }
      setThemeMessage('تم حفظ وتطبيق الألوان الرسمية للمنصة بنجاح.');
    } catch {
      setThemeError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSavingTheme(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError('');
    setPasswordMessage('');

    const cleanName = teacherNameForChange.trim();
    if (!cleanName || !currentPassword) {
      setPasswordError('يرجى إدخال اسم الأستاذ وكلمة المرور الحالية.');
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.');
      return;
    }

    try {
      const endpoint = token
        ? '/api/auth/change-password'
        : '/api/auth/change-password-by-credentials';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: cleanName,
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error || 'تعذر تحديث كلمة المرور.');
        return;
      }

      if (data.token) {
        onTeacherSessionUnlocked(
          data.token,
          data.teacherName || cleanName,
          newPassword,
        );
      }
      onPasswordUpdated(newPassword);
      setPrintPasswordInput(newPassword);
      onPrintablePasswordChange(newPassword);
      setVaultInfo({
        teacherName: data.teacherName || teacherName || 'محمد المهر',
        currentPassword: newPassword,
        hasRecovery: true,
        updatedAt: new Date().toISOString(),
      });
      if (isFirebaseAdmin) {
        saveTeacherRecoveryToVaultInFirestore(
          data.teacherName || teacherName || 'محمد المهر',
          newPassword,
        ).catch(() => {});
      }
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMessage(
        'تم تحديث كلمة المرور بنجاح وتحديثها في بطاقة الطباعة والتصدير.',
      );
    } catch {
      setPasswordError('تعذر الاتصال بالخادم.');
    }
  }

  async function handleDesignerResetTeacherPassword(e: FormEvent) {
    e.preventDefault();
    setDesignerPassErr('');
    setDesignerPassMsg('');

    if (!isFirebaseAdmin) return;
    if (designerNewTeacherPass.length < 8) {
      setDesignerPassErr('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.');
      return;
    }

    setResettingTeacherPass(true);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/designer/reset-teacher-password', {
        method: 'POST',
        headers,
        body: JSON.stringify({newPassword: designerNewTeacherPass}),
      });
      const data = await res.json();
      if (!res.ok) {
        setDesignerPassErr(data.error || 'تعذر تحديث كلمة مرور المعلم.');
        return;
      }

      const updatedPass = designerNewTeacherPass;
      await saveTeacherRecoveryToVaultInFirestore(
        data.teacherName || teacherName || 'محمد المهر',
        updatedPass,
      ).catch(() => {});

      setVaultInfo({
        teacherName: data.teacherName || teacherName || 'محمد المهر',
        currentPassword: updatedPass,
        hasRecovery: true,
        updatedAt: new Date().toISOString(),
      });
      setPrintPasswordInput(updatedPass);
      onPrintablePasswordChange(updatedPass);
      onPasswordUpdated(updatedPass);
      setDesignerNewTeacherPass('');
      setDesignerPassMsg(
        'تم تعيين كلمة المرور الجديدة للمعلم وحفظها في خزنة المصمم بنجاح.',
      );
    } catch {
      setDesignerPassErr('تعذر الاتصال بالخادم لتحديث كلمة المرور.');
    } finally {
      setResettingTeacherPass(false);
    }
  }

  function handleCopyVaultPassword() {
    if (!vaultInfo?.currentPassword) return;
    navigator.clipboard?.writeText(vaultInfo.currentPassword);
    setCopiedVaultPass(true);
    setTimeout(() => setCopiedVaultPass(false), 2000);
  }

  function handlePrintCredentialsClick() {
    onPrintablePasswordChange(printPasswordInput);
    onPrintCredentials();
  }

  async function handleExportCredentialPng() {
    const passToExport = printPasswordInput.trim() || vaultInfo?.currentPassword || '';
    if (!passToExport) return;
    setExportingType('png');
    setExportStatus('');
    try {
      await exportCredentialCardPng({
        teacherName,
        password: passToExport,
        platformUrl: OFFICIAL_PLATFORM_URL,
      });
      setExportStatus('تم تصدير البطاقة كصورة PNG عالية الجودة وحفظها على جهازك.');
    } finally {
      setExportingType(null);
    }
  }

  async function handleExportCredentialHtml() {
    const passToExport = printPasswordInput.trim() || vaultInfo?.currentPassword || '';
    if (!passToExport) return;
    setExportingType('html');
    setExportStatus('');
    try {
      await exportCredentialCardHtml({
        teacherName,
        password: passToExport,
        platformUrl: OFFICIAL_PLATFORM_URL,
      });
      setExportStatus('تم تصدير ورقة الطباعة (HTML) جاهزةً للفتح والطباعة على أي جهاز.');
    } finally {
      setExportingType(null);
    }
  }

  const pendingInquiriesCount = inquiries.filter((i) => !i.teacherReply).length;
  const filteredInquiries = inquiries.filter((i) => {
    if (inquiryFilter === 'pending') return !i.teacherReply;
    if (inquiryFilter === 'replied') return Boolean(i.teacherReply);
    return true;
  });

  const winnersCount = useMemo(
    () => quizSubmissions.filter((s) => s.allCorrect).length,
    [quizSubmissions],
  );

  const filteredSubmissions = useMemo(() => {
    return quizSubmissions.filter((s) => {
      if (quizVideoFilter !== 'all' && s.videoId !== quizVideoFilter) {
        return false;
      }
      if (quizFilterMode === 'winners') return s.allCorrect;
      if (quizFilterMode === 'partial') return !s.allCorrect;
      return true;
    });
  }, [quizSubmissions, quizVideoFilter, quizFilterMode]);

  const videoTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of videos) {
      map.set(v.id, v.title);
    }
    return map;
  }, [videos]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dashboard-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-5"
    >
      <div className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[var(--theme-accent)]/40 bg-[var(--theme-bg-secondary)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold text-[var(--theme-accent)]">
              {isFirebaseAdmin
                ? 'مركز المصمم والمشرف العام · صلاحية كاملة على المنصة'
                : 'لوحة التحكم الخاصة بالأستاذ'}
            </p>
            <h2
              id="dashboard-title"
              className="font-amiri mt-0.5 text-2xl font-bold text-[var(--theme-text)]"
            >
              {isFirebaseAdmin
                ? `مرحباً بك أيها المصمم (${googleUser?.email || ADMIN_EMAIL})`
                : `مرحباً أستاذ ${teacherName}`}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/40 bg-[var(--theme-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>

            <button
              type="button"
              aria-label="إغلاق لوحة التحكم"
              onClick={handleCloseDashboard}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-accent)]/30 text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--theme-accent)]/15 bg-[var(--theme-bg-secondary)] px-5 py-3 sm:px-6">
          {isFirebaseAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('site-info')}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                activeTab === 'site-info'
                  ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                  : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              <Crown className="h-4 w-4" aria-hidden="true" />
              <span>مركز المصمم الشامل</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('videos')}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'videos'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">
              الفيديوهات والاختبارات ({videos.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'notifications'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">
              تنبيهات الطلاب ({dashboardNotifications.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inquiries')}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'inquiries'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">
              استفسارات الطلاب ({inquiries.length} · بانتظار الرد{' '}
              {pendingInquiriesCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'reviews'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <Star className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">
              إدارة التقييمات ({adminReviews.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('appearance')}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'appearance'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <Palette className="h-4 w-4" aria-hidden="true" />
            <span>ألوان المنصة</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'security'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>أمان الحساب وطباعة البيانات</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* ==================== TAB 1: DESIGNER FULL-ACCESS CENTER ==================== */}
          {activeTab === 'site-info' && isFirebaseAdmin && (
            <div className="space-y-8">
              {/* Top Designer Banner + Full Refresh */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--theme-accent)]/40 bg-[var(--theme-surface)] p-5 sm:p-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--theme-accent)]/40 bg-[var(--theme-card)] text-[var(--theme-accent-light)]">
                    <Crown className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--theme-accent)]">
                      لوحة المصمم والمشرف العام الكاملة
                    </p>
                    <h3 className="font-amiri mt-0.5 text-2xl font-bold text-[var(--theme-text)]">
                      {googleUser?.displayName || 'المصمم العام'} —{' '}
                      <span className="font-mono text-base" dir="ltr">
                        {googleUser?.email || ADMIN_EMAIL}
                      </span>
                    </h3>
                    <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                      الرابط الحي للمنصة:{' '}
                      <span
                        className="font-mono text-[var(--theme-accent-light)]"
                        dir="ltr"
                      >
                        {typeof window !== 'undefined'
                          ? window.location.origin
                          : ''}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={designerLoading}
                  onClick={() => {
                    void fetchDesignerOverview();
                    void fetchAdminInquiries();
                    void fetchAdminReviews();
                    void fetchQuizSubmissionsData();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--theme-accent)]/40 bg-[var(--theme-bg)] px-4 py-2 text-xs font-bold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${designerLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>تحديث كل معلومات الموقع</span>
                </button>
              </div>

              {/* KPI Grid */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5">
                  <div className="flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
                    <span>الدروس والتعليقات</span>
                    <Film className="h-4 w-4 text-[var(--theme-accent)]" />
                  </div>
                  <p className="font-amiri mt-2 text-3xl font-bold text-[var(--theme-accent-light)] tabular-nums">
                    {videos.length} درس
                  </p>
                  <p className="mt-1 text-xs text-[var(--theme-text-muted)] tabular-nums">
                    إجمالي التعليقات:{' '}
                    {designerComments.length ||
                      videos.reduce((acc, v) => acc + (v.commentsCount || 0), 0)}{' '}
                    تعليق
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5">
                  <div className="flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
                    <span>المستخدمون المسجلون</span>
                    <Users className="h-4 w-4 text-[var(--theme-accent)]" />
                  </div>
                  <p className="font-amiri mt-2 text-3xl font-bold text-[var(--theme-accent-light)] tabular-nums">
                    {registeredUsers.length} حساب
                  </p>
                  <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                    من جوجل وفيسبوك والبريد الإلكتروني
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5">
                  <div className="flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
                    <span>المجيبون صح في الاختبارات</span>
                    <Trophy className="h-4 w-4 text-[var(--theme-accent)]" />
                  </div>
                  <p className="font-amiri mt-2 text-3xl font-bold text-[var(--theme-accent-light)] tabular-nums">
                    {winnersCount} متفوق
                  </p>
                  <p className="mt-1 text-xs text-[var(--theme-text-muted)] tabular-nums">
                    من إجمالي {quizSubmissions.length} محاولة ·{' '}
                    {issuedCertificates.length} شهادة صادرة
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5">
                  <div className="flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
                    <span>استفسارات الطلاب السرية</span>
                    <MessageCircleQuestion className="h-4 w-4 text-[var(--theme-accent)]" />
                  </div>
                  <p className="font-amiri mt-2 text-3xl font-bold text-[var(--theme-accent-light)] tabular-nums">
                    {siteOverview?.inquiriesTotal ?? inquiries.length} استفسار
                  </p>
                  <p className="mt-1 text-xs text-[var(--theme-text-muted)] tabular-nums">
                    بانتظار الرد:{' '}
                    {siteOverview?.inquiriesPending ?? pendingInquiriesCount} ·
                    التقييمات: {adminReviews.length}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5">
                  <div className="flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
                    <span>تخزين الخادم والتشغيل</span>
                    <HardDrive className="h-4 w-4 text-[var(--theme-accent)]" />
                  </div>
                  <p className="font-amiri mt-2 text-3xl font-bold text-[var(--theme-accent-light)] tabular-nums">
                    {formatBytes(siteOverview?.totalStorageBytes || 0)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--theme-text-muted)]" dir="ltr">
                    {siteOverview
                      ? `${siteOverview.nodeVersion} · Uptime ${formatUptime(siteOverview.uptimeSeconds)}`
                      : 'الخادم متصل ويعمل'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5">
                  <div className="flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
                    <span>النطاق وقاعدة البيانات</span>
                    <Globe className="h-4 w-4 text-[var(--theme-accent)]" />
                  </div>
                  <p
                    className="mt-2 truncate font-mono text-sm font-bold text-[var(--theme-accent-light)]"
                    dir="ltr"
                  >
                    {typeof window !== 'undefined'
                      ? window.location.hostname
                      : 'localhost'}
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--theme-text-muted)]">
                    النظام السحابي:{' '}
                    <span className="font-semibold text-[var(--theme-accent-light)]">
                      منصة المهر التعليمية
                    </span>
                  </p>
                </div>
              </div>

              {/* TEACHER PASSWORD RECOVERY VAULT (Visible exclusively to Designer) */}
              <div className="rounded-2xl border-2 border-[var(--theme-accent)]/45 bg-[var(--theme-card)] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--theme-accent)]/20 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[var(--theme-accent)]">
                        خزنة المصمم السرية لبيانات المعلم
                      </p>
                      <h4 className="font-amiri text-xl font-bold text-[var(--theme-text)]">
                        بيانات وكلمة مرور الأستاذ الحالية (حتى لو قام الأستاذ
                        بتغييرها)
                      </h4>
                    </div>
                  </div>

                  {vaultInfo?.updatedAt && (
                    <span className="text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                      آخر تحديث: {formatArabicDate(vaultInfo.updatedAt)}
                    </span>
                  )}
                </div>

                <div className="mt-5 grid gap-6 lg:grid-cols-12">
                  {/* Live Password Viewer */}
                  <div className="space-y-4 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-4 lg:col-span-6">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-3.5 py-2.5">
                        <p className="text-[11px] font-semibold text-[var(--theme-text-muted)]">
                          اسم الدخول للأستاذ:
                        </p>
                        <p className="font-amiri mt-0.5 text-lg font-bold text-[var(--theme-text)]">
                          {vaultInfo?.teacherName || teacherName || 'محمد المهر'}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-3.5 py-2.5">
                        <p className="text-[11px] font-semibold text-[var(--theme-text-muted)]">
                          كلمة المرور الحالية للمعلم:
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span
                            dir="ltr"
                            className="truncate font-mono text-sm font-bold text-[var(--theme-accent-light)]"
                          >
                            {vaultInfo?.hasRecovery && vaultInfo.currentPassword
                              ? showVaultPassword
                                ? vaultInfo.currentPassword
                                : '••••••••••'
                              : 'لم تُسجَّل بعد'}
                          </span>
                          {vaultInfo?.hasRecovery && vaultInfo.currentPassword && (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setShowVaultPassword((prev) => !prev)
                                }
                                aria-label={
                                  showVaultPassword
                                    ? 'إخفاء كلمة المرور'
                                    : 'إظهار كلمة المرور'
                                }
                                className="rounded-lg border border-[var(--theme-accent)]/30 p-1.5 text-[var(--theme-accent)] hover:bg-[var(--theme-surface)]"
                              >
                                {showVaultPassword ? (
                                  <EyeOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={handleCopyVaultPassword}
                                aria-label="نسخ كلمة مرور المعلم"
                                className="rounded-lg border border-[var(--theme-accent)]/30 p-1.5 text-[var(--theme-accent)] hover:bg-[var(--theme-surface)]"
                              >
                                {copiedVaultPass ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-[var(--theme-text-muted)]">
                      {vaultInfo?.hasRecovery
                        ? 'يتم حفظ كلمة المرور مشفّرةً تلقائياً عند دخول المعلم أو عند تغييرها، لتتمكّن أنت بصفتك المصمم من استخراجها له فوراً إذا نسيها.'
                        : 'سيظهر الرمز هنا تلقائياً بمجرد دخول المعلم أو تغيير كلمته، أو يمكنك تعيين كلمة مرور جديدة له مباشرة من النموذج المجاور.'}
                    </p>

                    {vaultInfo?.hasRecovery && vaultInfo.currentPassword && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleExportCredentialPng()}
                          disabled={exportingType !== null}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--theme-accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--theme-accent-contrast)] hover:opacity-90"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>تصدير بطاقة الأستاذ (PNG)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleExportCredentialHtml()}
                          disabled={exportingType !== null}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/40 bg-[var(--theme-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>ورقة طباعة (HTML)</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Direct Designer Password Reset */}
                  <form
                    onSubmit={handleDesignerResetTeacherPassword}
                    className="space-y-3 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-4 lg:col-span-6"
                  >
                    <p className="text-sm font-bold text-[var(--theme-text)]">
                      تعيين أو استعادة كلمة مرور جديدة للمستر
                    </p>
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      إذا نسي الأستاذ كلمة مروره أو أردت تغييرها مباشرة دون
                      الحاجة لكلمة المرور القديمة:
                    </p>
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        type="text"
                        dir="ltr"
                        value={designerNewTeacherPass}
                        onChange={(e) => setDesignerNewTeacherPass(e.target.value)}
                        placeholder="كلمة مرور جديدة (8 أحرف على الأقل)"
                        className="min-h-[42px] flex-1 rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={resettingTeacherPass}
                        className="min-h-[42px] shrink-0 rounded-xl bg-[var(--theme-accent)] px-4 py-2 text-xs font-bold text-[var(--theme-accent-contrast)] hover:opacity-90 disabled:opacity-50"
                      >
                        {resettingTeacherPass
                          ? 'جارٍ التعيين...'
                          : 'تعيين وحفظ كلمة المرور'}
                      </button>
                    </div>
                    {designerPassErr && (
                      <p className="text-xs text-[var(--theme-danger)]">
                        {designerPassErr}
                      </p>
                    )}
                    {designerPassMsg && (
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)]">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{designerPassMsg}</span>
                      </p>
                    )}
                  </form>
                </div>
              </div>

              {/* Optional Teacher Password Unlock Banner */}
              {!token && (
                <div className="rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] p-5">
                  <div className="flex items-center gap-2 text-[var(--theme-accent-light)]">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <h4 className="font-amiri text-lg font-bold text-[var(--theme-text)]">
                      فتح جلسة الأستاذ الإضافية (اختياري — جميع صلاحيات المصمم
                      مفعّلة بالفعل)
                    </h4>
                  </div>
                  <form
                    onSubmit={handleUnlockTeacherSession}
                    className="mt-3 grid gap-3 sm:grid-cols-3"
                  >
                    <input
                      type="text"
                      value={unlockName}
                      onChange={(e) => setUnlockName(e.target.value)}
                      placeholder="اسم الأستاذ (محمد المهر)"
                      className="rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2 text-sm text-[var(--theme-text)]"
                    />
                    <input
                      type="password"
                      dir="ltr"
                      value={unlockPassword}
                      onChange={(e) => setUnlockPassword(e.target.value)}
                      placeholder="كلمة مرور المعلم"
                      className="rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2 text-sm text-[var(--theme-text)]"
                    />
                    <button
                      type="submit"
                      disabled={unlockLoading}
                      className="min-h-[40px] rounded-xl border border-[var(--theme-accent)]/40 bg-[var(--theme-card)] px-4 py-2 text-xs font-bold text-[var(--theme-accent-light)] hover:bg-[var(--theme-bg)] disabled:opacity-50"
                    >
                      {unlockLoading ? 'جارٍ التحقق...' : 'فتح جلسة الأستاذ'}
                    </button>
                  </form>
                  {unlockError && (
                    <p className="mt-2 text-xs text-[var(--theme-danger)]">
                      {unlockError}
                    </p>
                  )}
                </div>
              )}

              {/* Quiz Winners & Submissions in Designer Center */}
              <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-amiri flex items-center gap-2 text-xl font-bold text-[var(--theme-text)]">
                      <Trophy className="h-5 w-5 text-[var(--theme-accent)]" />
                      <span>
                        سجل نتائج اختبارات الدروس ومن أجاب صحيحاً (
                        {quizSubmissions.length})
                      </span>
                    </h4>
                    <p className="mt-0.5 text-xs text-[var(--theme-text-muted)]">
                      المتفوقون المجيبون على جميع الأسئلة بشكل صحيح:{' '}
                      {winnersCount} طالب
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('videos')}
                    className="rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-bg)] px-3 py-1.5 text-xs font-bold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
                  >
                    إدارة الفيديوهات والاختبارات
                  </button>
                </div>

                <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto">
                  {quizSubmissions.length === 0 ? (
                    <p className="rounded-xl border border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] p-4 text-center text-xs text-[var(--theme-text-muted)]">
                      لم يحل أي طالب اختبار بعد الدروس حتى الآن.
                    </p>
                  ) : (
                    quizSubmissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-4 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--theme-text)]">
                            {sub.studentName}{' '}
                            {sub.studentEmail && (
                              <span
                                className="font-mono text-[11px] font-normal text-[var(--theme-text-muted)]"
                                dir="ltr"
                              >
                                ({sub.studentEmail})
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--theme-text-muted)]">
                            {sub.videoTitle} · {getGradeTitle(sub.gradeId)} ·{' '}
                            {formatArabicDate(sub.submittedAt)}
                          </p>
                        </div>
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${
                            sub.allCorrect
                              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                              : 'border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] text-[var(--theme-text-muted)]'
                          }`}
                        >
                          {sub.allCorrect
                            ? `أجاب صح (${sub.score}/${sub.totalQuestions}) 🏆`
                            : `النتيجة: ${sub.score}/${sub.totalQuestions}`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Registered Users + Issued Certificates */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5 lg:col-span-6">
                  <h4 className="font-amiri text-xl font-bold text-[var(--theme-text)]">
                    سجل الحسابات المسجلة ({registeredUsers.length})
                  </h4>
                  <p className="mt-0.5 text-xs text-[var(--theme-text-muted)]">
                    جميع الطلاب والحسابات التي سجّلت الدخول في المنصة.
                  </p>

                  <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto">
                    {registeredUsers.length === 0 ? (
                      <p className="rounded-xl border border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] p-4 text-center text-xs text-[var(--theme-text-muted)]">
                        لا توجد حسابات مسجلة في القائمة بعد.
                      </p>
                    ) : (
                      registeredUsers.map((u) => (
                        <div
                          key={u.uid}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[var(--theme-text)]">
                              {u.displayName}
                            </p>
                            <p
                              className="truncate font-mono text-[11px] text-[var(--theme-text-muted)]"
                              dir="ltr"
                            >
                              {u.email || u.uid}
                            </p>
                          </div>
                          <div className="shrink-0 text-left">
                            <span className="inline-block rounded-lg border border-[var(--theme-accent)]/35 bg-[var(--theme-surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--theme-accent-light)]">
                              {formatProviderLabel(u.providerId)}
                            </span>
                            <p className="mt-1 text-[10px] text-[var(--theme-text-muted)] tabular-nums">
                              {formatArabicDate(u.lastLoginAt)}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5 lg:col-span-6">
                  <h4 className="font-amiri text-xl font-bold text-[var(--theme-text)]">
                    سجل شهادات التقدير الصادرة ({issuedCertificates.length})
                  </h4>
                  <p className="mt-0.5 text-xs text-[var(--theme-text-muted)]">
                    يمكنك تحميل أي شهادة أو تصديرها كصورة أو ورقة طباعة.
                  </p>

                  <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto">
                    {issuedCertificates.length === 0 ? (
                      <p className="rounded-xl border border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] p-4 text-center text-xs text-[var(--theme-text-muted)]">
                        لم تصدر شهادات تقدير للطلاب بعد.
                      </p>
                    ) : (
                      issuedCertificates.map((cert) => (
                        <div
                          key={cert.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[var(--theme-accent-light)]">
                              {cert.studentName}
                            </p>
                            <p className="truncate text-[11px] text-[var(--theme-text)]">
                              {cert.videoTitle}
                            </p>
                            <p
                              className="font-mono text-[10px] text-[var(--theme-text-muted)]"
                              dir="ltr"
                            >
                              {cert.certificateCode}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void exportCertificatePng(cert)}
                              className="rounded-lg bg-[var(--theme-accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--theme-accent-contrast)] hover:opacity-90"
                            >
                              PNG
                            </button>
                            <button
                              type="button"
                              onClick={() => void exportCertificateHtml(cert)}
                              className="rounded-lg border border-[var(--theme-accent)]/35 px-2.5 py-1 text-[11px] font-bold text-[var(--theme-accent-light)] hover:bg-[var(--theme-surface)]"
                            >
                              HTML
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Designer Comment Inspector Across All Videos */}
              <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5">
                <h4 className="font-amiri flex items-center gap-2 text-xl font-bold text-[var(--theme-text)]">
                  <MessageSquare className="h-5 w-5 text-[var(--theme-accent)]" />
                  <span>
                    جميع تعليقات الطلاب على الدروس ({designerComments.length})
                  </span>
                </h4>
                <p className="mt-0.5 text-xs text-[var(--theme-text-muted)]">
                  متابعة وحذف أي تعليق عبر جميع الدروس من مكان واحد.
                </p>

                <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto">
                  {designerComments.length === 0 ? (
                    <p className="rounded-xl border border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] p-4 text-center text-xs text-[var(--theme-text-muted)]">
                      لا توجد تعليقات مسجلة على الدروس حتى الآن.
                    </p>
                  ) : (
                    designerComments.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] p-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-[var(--theme-accent-light)]">
                              {c.authorName}
                            </span>
                            <span className="text-[var(--theme-text-muted)]">
                              · {videoTitleById.get(c.videoId) || 'درس فيديو'} ·{' '}
                              {formatArabicDate(c.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--theme-text)]">
                            {c.content}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteCommentAsDesigner(c.videoId, c.id)
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--theme-danger)]/40 px-2.5 py-1 text-[11px] font-semibold text-[var(--theme-danger)] hover:bg-[var(--theme-danger)]/10"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>حذف</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: VIDEOS + 3-QUESTION QUIZ + RESULTS ==================== */}
          {activeTab === 'videos' && (
            <div className="space-y-8">
              <div className="grid gap-8 lg:grid-cols-12">
                {/* Direct File Upload Form + 3-Question Quiz */}
                <form
                  onSubmit={handleUploadVideo}
                  className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5 sm:p-6 lg:col-span-6"
                >
                  <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                    رفع درس فيديو مع اختبار من 3 أسئلة
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--theme-text-muted)]">
                    اختر ملف الفيديو من جهازك، وأضف اختباراً من ٣ أسئلة بعد
                    الدرس لتكريم الطالب المجيب صح بشهادة تقدير ومتابعة نتائجه.
                  </p>

                  <div className="mt-5 space-y-4">
                    <div>
                      <label
                        htmlFor="video-file-input"
                        className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
                      >
                        ملف الفيديو (MP4, WebM, MOV)
                      </label>
                      <input
                        ref={fileInputRef}
                        id="video-file-input"
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/*"
                        onChange={handleFileChange}
                        className="block w-full cursor-pointer rounded-xl border border-dashed border-[var(--theme-accent)]/45 bg-[var(--theme-bg)] p-3 text-xs text-[var(--theme-text)] file:ml-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[var(--theme-accent)] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[var(--theme-accent-contrast)]"
                      />
                      {selectedFile && (
                        <p className="mt-1.5 text-xs text-[var(--theme-accent-light)] tabular-nums">
                          الملف المختار: {selectedFile.name} (
                          {formatBytes(selectedFile.size)})
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="vid-title"
                        className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
                      >
                        عنوان الدرس
                      </label>
                      <input
                        id="vid-title"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="مثال: شرح باب الفاعل وأحكامه"
                        maxLength={150}
                        className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="vid-grade"
                          className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
                        >
                          الصف الأزهري
                        </label>
                        <select
                          id="vid-grade"
                          value={gradeId}
                          onChange={(e) =>
                            setGradeId(e.target.value as AzharGradeId)
                          }
                          className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3 py-2 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                        >
                          {AZHAR_GRADES.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="vid-branch"
                          className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
                        >
                          الفرع
                        </label>
                        <select
                          id="vid-branch"
                          value={branchChoice}
                          onChange={(e) => setBranchChoice(e.target.value)}
                          className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3 py-2 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                        >
                          {AZHAR_BRANCHES.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                          <option value="__custom__">فرع آخر...</option>
                        </select>
                      </div>
                    </div>

                    {branchChoice === '__custom__' && (
                      <div>
                        <label
                          htmlFor="vid-custom-branch"
                          className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
                        >
                          اكتب اسم الفرع
                        </label>
                        <input
                          id="vid-custom-branch"
                          type="text"
                          value={customBranch}
                          onChange={(e) => setCustomBranch(e.target.value)}
                          placeholder="مثال: العروض والقوافي"
                          maxLength={80}
                          className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="vid-desc"
                        className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
                      >
                        وصف الدرس
                      </label>
                      <textarea
                        id="vid-desc"
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="ملخص ما يتناوله الدرس والملاحظات المهمة..."
                        maxLength={2000}
                        className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                      />
                    </div>

                    {/* 3-Question Post-Lesson Quiz Builder */}
                    <div className="rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] p-4">
                      <div className="flex items-center gap-2 text-xs font-bold text-[var(--theme-accent-light)]">
                        <Award className="h-4 w-4" aria-hidden="true" />
                        <span>اختبار بعد الدرس (مكوّن من ٣ أسئلة)</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--theme-text-muted)]">
                        أضف حتى ٣ أسئلة مع ٤ اختيارات لكل سؤال؛ يحصل الطالب على
                        شهادة التقدير عند الإجابة الصحيحة وتظهر نتيجته لك هنا.
                      </p>

                      <div className="mt-3 space-y-4">
                        {newQuizDrafts.map((draft, qIdx) => (
                          <div
                            key={`new-quiz-q-${qIdx}`}
                            className="space-y-2.5 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)] p-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[var(--theme-accent)]">
                                {QUESTION_ORDINALS[qIdx]}
                              </span>
                              <select
                                aria-label={`الإجابة الصحيحة للسؤال ${qIdx + 1}`}
                                value={draft.correctIndex}
                                onChange={(e) => {
                                  const next = [...newQuizDrafts] as [
                                    QuizQuestionDraft,
                                    QuizQuestionDraft,
                                    QuizQuestionDraft,
                                  ];
                                  next[qIdx] = {
                                    ...next[qIdx],
                                    correctIndex: Number(e.target.value),
                                  };
                                  setNewQuizDrafts(next);
                                }}
                                className="rounded-lg border border-[var(--theme-accent)]/25 bg-[var(--theme-bg)] px-2.5 py-1 text-[11px] text-[var(--theme-text)]"
                              >
                                <option value={0}>الصحيح: الاختيار 1</option>
                                <option value={1}>الصحيح: الاختيار 2</option>
                                <option value={2}>الصحيح: الاختيار 3</option>
                                <option value={3}>الصحيح: الاختيار 4</option>
                              </select>
                            </div>

                            <input
                              type="text"
                              value={draft.question}
                              onChange={(e) => {
                                const next = [...newQuizDrafts] as [
                                  QuizQuestionDraft,
                                  QuizQuestionDraft,
                                  QuizQuestionDraft,
                                ];
                                next[qIdx] = {
                                  ...next[qIdx],
                                  question: e.target.value,
                                };
                                setNewQuizDrafts(next);
                              }}
                              placeholder={`اكتب نص ${QUESTION_ORDINALS[qIdx]} هنا...`}
                              maxLength={500}
                              className="w-full rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-bg)] px-3 py-2 text-xs text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                            />

                            <div className="grid gap-2 sm:grid-cols-2">
                              {draft.options.map((opt, optIdx) => (
                                <input
                                  key={`new-q-${qIdx}-opt-${optIdx}`}
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const next = [...newQuizDrafts] as [
                                      QuizQuestionDraft,
                                      QuizQuestionDraft,
                                      QuizQuestionDraft,
                                    ];
                                    const nextOpts: [
                                      string,
                                      string,
                                      string,
                                      string,
                                    ] = [...next[qIdx].options];
                                    nextOpts[optIdx] = e.target.value;
                                    next[qIdx] = {
                                      ...next[qIdx],
                                      options: nextOpts,
                                    };
                                    setNewQuizDrafts(next);
                                  }}
                                  placeholder={`الاختيار ${optIdx + 1}`}
                                  maxLength={200}
                                  className="w-full rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-bg)] px-3 py-1.5 text-xs text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {uploading && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs text-[var(--theme-accent-light)] tabular-nums">
                          <span>جارٍ رفع الفيديو وحفظه تلقائياً...</span>
                          <span>{uploadProgress}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[var(--theme-bg)]">
                          <div
                            className="h-full bg-[var(--theme-accent)] transition-all"
                            style={{width: `${uploadProgress}%`}}
                          />
                        </div>
                      </div>
                    )}

                    {uploadError && (
                      <p className="text-xs text-[var(--theme-danger)]">
                        {uploadError}
                      </p>
                    )}
                    {uploadSuccess && (
                      <p className="inline-flex items-center gap-1.5 text-xs text-[var(--theme-accent-light)]">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{uploadSuccess}</span>
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={uploading}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--theme-accent)] px-5 py-2.5 text-sm font-bold text-[var(--theme-accent-contrast)] transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {uploading
                          ? 'جارٍ الرفع...'
                          : 'رفع وحفظ الفيديو والاختبار تلقائياً'}
                      </span>
                    </button>
                  </div>
                </form>

                {/* Saved Videos List */}
                <div className="lg:col-span-6">
                  <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                    الدروس المحفوظة ({videos.length})
                  </h3>
                  <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                    تبقى بيانات الدروس والاختبارات والتعليقات محفوظةً دائماً.
                  </p>

                  <div className="mt-5 space-y-3">
                    {videos.length === 0 ? (
                      <div className="rounded-2xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)]/65 p-8 text-center text-sm text-[var(--theme-text-muted)]">
                        لا توجد فيديوهات مرفوعة بعد. استخدم النموذج لرفع أول
                        درس.
                      </div>
                    ) : (
                      videos.map((v) => {
                        const vQuiz = getVideoQuizQuestions(v);
                        const isEditingQuiz = editingQuizVideoId === v.id;
                        const videoWinners = quizSubmissions.filter(
                          (s) => s.videoId === v.id && s.allCorrect,
                        ).length;

                        return (
                          <div
                            key={v.id}
                            className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-xs text-[var(--theme-accent)]">
                                  {getGradeTitle(v.gradeId)} · {v.branch} ·{' '}
                                  <span className="tabular-nums">
                                    {formatBytes(v.fileSize)}
                                  </span>
                                </p>
                                <h4 className="font-amiri mt-1 text-xl font-bold text-[var(--theme-text)]">
                                  {v.title}
                                </h4>
                                <p className="mt-1.5 text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                                  {formatArabicDate(v.createdAt)} ·{' '}
                                  {v.commentsCount} تعليق ·{' '}
                                  <span className="font-semibold text-[var(--theme-accent-light)]">
                                    {vQuiz.length > 0
                                      ? `اختبار: ${vQuiz.length} ${vQuiz.length === 1 ? 'سؤال' : 'أسئلة'}`
                                      : 'بدون اختبار'}
                                  </span>{' '}
                                  {videoWinners > 0 && (
                                    <span className="text-[var(--theme-accent)]">
                                      · أجاب صح: {videoWinners} طالب
                                    </span>
                                  )}
                                </p>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditingQuiz
                                      ? setEditingQuizVideoId(null)
                                      : startEditingQuiz(v)
                                  }
                                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--theme-accent)]/35 px-3 py-1.5 text-xs font-semibold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
                                >
                                  <Award className="h-3.5 w-3.5" />
                                  <span>
                                    {isEditingQuiz
                                      ? 'إلغاء'
                                      : 'اختبار الدرس (3 أسئلة)'}
                                  </span>
                                </button>

                                {confirmDeleteVideoId === v.id ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteVideo(v.id)}
                                      className="rounded-xl bg-[#9E2A2B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#B83234]"
                                    >
                                      تأكيد الحذف
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDeleteVideoId(null)
                                      }
                                      className="rounded-xl border border-[var(--theme-accent)]/30 px-3 py-1.5 text-xs text-[var(--theme-text-muted)]"
                                    >
                                      إلغاء
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteVideoId(v.id)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--theme-danger)]/40 px-3 py-1.5 text-xs font-semibold text-[var(--theme-danger)] hover:bg-[var(--theme-danger)]/10"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>حذف</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {isEditingQuiz && (
                              <div className="mt-4 space-y-3 border-t border-[var(--theme-accent)]/15 pt-4">
                                {editQuizDrafts.map((draft, qIdx) => (
                                  <div
                                    key={`${v.id}-edit-q-${qIdx}`}
                                    className="space-y-2 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] p-3"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-bold text-[var(--theme-accent)]">
                                        {QUESTION_ORDINALS[qIdx]}
                                      </span>
                                      <select
                                        value={draft.correctIndex}
                                        onChange={(e) => {
                                          const next = [...editQuizDrafts] as [
                                            QuizQuestionDraft,
                                            QuizQuestionDraft,
                                            QuizQuestionDraft,
                                          ];
                                          next[qIdx] = {
                                            ...next[qIdx],
                                            correctIndex: Number(
                                              e.target.value,
                                            ),
                                          };
                                          setEditQuizDrafts(next);
                                        }}
                                        className="rounded-lg border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] px-2.5 py-1 text-[11px] text-[var(--theme-text)]"
                                      >
                                        <option value={0}>
                                          الصحيح: الاختيار 1
                                        </option>
                                        <option value={1}>
                                          الصحيح: الاختيار 2
                                        </option>
                                        <option value={2}>
                                          الصحيح: الاختيار 3
                                        </option>
                                        <option value={3}>
                                          الصحيح: الاختيار 4
                                        </option>
                                      </select>
                                    </div>
                                    <input
                                      type="text"
                                      value={draft.question}
                                      onChange={(e) => {
                                        const next = [...editQuizDrafts] as [
                                          QuizQuestionDraft,
                                          QuizQuestionDraft,
                                          QuizQuestionDraft,
                                        ];
                                        next[qIdx] = {
                                          ...next[qIdx],
                                          question: e.target.value,
                                        };
                                        setEditQuizDrafts(next);
                                      }}
                                      placeholder={`نص ${QUESTION_ORDINALS[qIdx]}...`}
                                      maxLength={500}
                                      className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] px-3 py-1.5 text-xs text-[var(--theme-text)]"
                                    />
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      {draft.options.map((opt, idx) => (
                                        <input
                                          key={`${v.id}-edit-q-${qIdx}-opt-${idx}`}
                                          type="text"
                                          value={opt}
                                          onChange={(e) => {
                                            const next = [
                                              ...editQuizDrafts,
                                            ] as [
                                              QuizQuestionDraft,
                                              QuizQuestionDraft,
                                              QuizQuestionDraft,
                                            ];
                                            const nextOpts: [
                                              string,
                                              string,
                                              string,
                                              string,
                                            ] = [...next[qIdx].options];
                                            nextOpts[idx] = e.target.value;
                                            next[qIdx] = {
                                              ...next[qIdx],
                                              options: nextOpts,
                                            };
                                            setEditQuizDrafts(next);
                                          }}
                                          placeholder={`الاختيار ${idx + 1}`}
                                          maxLength={200}
                                          className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] px-3 py-1.5 text-xs text-[var(--theme-text)]"
                                        />
                                      ))}
                                    </div>
                                  </div>
                                ))}

                                {editQuizError && (
                                  <p className="text-xs text-[var(--theme-danger)]">
                                    {editQuizError}
                                  </p>
                                )}

                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    disabled={savingQuiz}
                                    onClick={() => handleSaveEditedQuiz(v.id)}
                                    className="rounded-xl bg-[var(--theme-accent)] px-4 py-1.5 text-xs font-bold text-[var(--theme-accent-contrast)] disabled:opacity-50"
                                  >
                                    {savingQuiz
                                      ? 'جارٍ الحفظ...'
                                      : 'حفظ أسئلة الدرس'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Quiz Results & Winners Tracker for Teacher + Designer */}
              <div className="rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--theme-accent)]/15 pb-4">
                  <div>
                    <h3 className="font-amiri flex items-center gap-2 text-2xl font-bold text-[var(--theme-text)]">
                      <Trophy className="h-5 w-5 text-[var(--theme-accent)]" />
                      <span>
                        نتائج اختبارات الطلاب ومن أجاب صحيحاً ({winnersCount}{' '}
                        متفوق)
                      </span>
                    </h3>
                    <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                      يعرض هذا الجدول أسماء الطلاب الذين حلوا اختبار الثلاثة
                      أسئلة بعد كل درس، مع الدرجة الكاملة وتحديد المجيبين صح.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="تصفية حسب الدرس"
                      value={quizVideoFilter}
                      onChange={(e) => setQuizVideoFilter(e.target.value)}
                      className="rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3 py-1.5 text-xs text-[var(--theme-text)]"
                    >
                      <option value="all">جميع الدروس</option>
                      {videos.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-bg)] p-1">
                      {(
                        [
                          ['all', `الكل (${quizSubmissions.length})`],
                          ['winners', `أجابوا صح (${winnersCount})`],
                          [
                            'partial',
                            `محاولات أخرى (${quizSubmissions.length - winnersCount})`,
                          ],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setQuizFilterMode(mode)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            quizFilterMode === mode
                              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => void fetchQuizSubmissionsData()}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-bg)] px-3 py-1.5 text-xs font-bold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>تحديث</span>
                    </button>
                  </div>
                </div>

                <div className="mt-5 space-y-2.5">
                  {filteredSubmissions.length === 0 ? (
                    <p className="rounded-xl border border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] p-6 text-center text-xs text-[var(--theme-text-muted)]">
                      لا توجد نتائج مطابقة لهذا الفلتر بعد.
                    </p>
                  ) : (
                    filteredSubmissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[var(--theme-text)]">
                              {sub.studentName}
                            </span>
                            {sub.studentEmail && (
                              <span
                                dir="ltr"
                                className="font-mono text-[11px] text-[var(--theme-text-muted)]"
                              >
                                {sub.studentEmail}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                            {sub.videoTitle} · {getGradeTitle(sub.gradeId)} ·{' '}
                            {sub.branch} · {formatArabicDate(sub.submittedAt)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-xl px-3 py-1 text-xs font-bold tabular-nums ${
                              sub.allCorrect
                                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                                : 'border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] text-[var(--theme-text-muted)]'
                            }`}
                          >
                            {sub.allCorrect
                              ? `أجاب صحيحاً (${sub.score} / ${sub.totalQuestions}) 🏆`
                              : `النتيجة: ${sub.score} / ${sub.totalQuestions}`}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB: TEACHER NOTIFICATIONS & ALERTS ==================== */}
          {activeTab === 'notifications' && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] p-6 lg:col-span-5">
                <div className="flex items-center gap-2.5 text-[var(--theme-accent-light)]">
                  <Megaphone className="h-5 w-5" aria-hidden="true" />
                  <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                    إرسال تنبيه أو تذكير للطلاب
                  </h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--theme-text-muted)]">
                  يصل التنبيه فوراً في جرس المنصة وعلى هواتف الطلاب المشتركين
                  في إشعارات التطبيق (مع العلم أن رفع أي درس جديد يرسل إشعاراً
                  تلقائياً).
                </p>

                <form onSubmit={handleSendAnnouncement} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="notif-grade-select"
                      className="mb-1.5 block text-xs font-semibold text-[var(--theme-text-muted)]"
                    >
                      الصف الأزهري المستهدف
                    </label>
                    <select
                      id="notif-grade-select"
                      value={notifGradeId}
                      onChange={(e) =>
                        setNotifGradeId(e.target.value as AzharGradeId | 'all')
                      }
                      className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                    >
                      <option value="all">جميع الصفوف الأزهرية</option>
                      {AZHAR_GRADES.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="notif-title-input"
                      className="mb-1.5 block text-xs font-semibold text-[var(--theme-text-muted)]"
                    >
                      عنوان التنبيه
                    </label>
                    <input
                      id="notif-title-input"
                      type="text"
                      value={notifTitle}
                      onChange={(e) => setNotifTitle(e.target.value)}
                      placeholder="مثال: موعد مراجعة النحو الليلة"
                      maxLength={150}
                      className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="notif-body-input"
                      className="mb-1.5 block text-xs font-semibold text-[var(--theme-text-muted)]"
                    >
                      نص الرسالة للطلاب
                    </label>
                    <textarea
                      id="notif-body-input"
                      rows={3}
                      value={notifBody}
                      onChange={(e) => setNotifBody(e.target.value)}
                      placeholder="مثال: تم تجهيز مراجعة ليلة الامتحان، يرجى حل أسئلة الدرس الجديد."
                      maxLength={500}
                      className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                    />
                  </div>

                  {notifError && (
                    <p className="text-xs text-[var(--theme-danger)]">
                      {notifError}
                    </p>
                  )}
                  {notifSuccess && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{notifSuccess}</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={sendingNotif}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--theme-cta)] px-5 py-2.5 text-sm font-bold text-[var(--theme-cta-contrast)] shadow-sm transition-colors hover:bg-[var(--theme-cta-hover)] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {sendingNotif ? 'جارٍ الإرسال...' : 'إرسال التنبيه الآن'}
                    </span>
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-6 lg:col-span-7">
                <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                  سجل الإشعارات المرسلة ({dashboardNotifications.length})
                </h3>
                <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                  تشمل إشعارات الدروس الجديدة التلقائية والتنبيهات المخصصة.
                </p>

                <div className="mt-5 max-h-[420px] space-y-3 overflow-y-auto">
                  {dashboardNotifications.length === 0 ? (
                    <div className="rounded-xl border border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] p-8 text-center text-xs text-[var(--theme-text-muted)]">
                      لم تُرسل أي تنبيهات بعد.
                    </div>
                  ) : (
                    dashboardNotifications.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-bold text-[var(--theme-accent)]">
                              {item.gradeId === 'all'
                                ? 'جميع الصفوف'
                                : getGradeTitle(item.gradeId)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--theme-text-muted)]">
                              {item.type === 'new-lesson'
                                ? 'درس جديد (تلقائي)'
                                : 'تنبيه معلم'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--theme-text-muted)] tabular-nums">
                              {formatArabicDate(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-bold text-[var(--theme-text)]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--theme-text-muted)]">
                            {item.body}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteDashboardNotification(item.id)
                          }
                          aria-label="حذف الإشعار"
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--theme-danger)]/35 px-2.5 py-1 text-xs font-semibold text-[var(--theme-danger)] hover:bg-[var(--theme-danger)]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: SECRET STUDENT INQUIRIES ==================== */}
          {activeTab === 'inquiries' && (
            <div>
              {!token && !isFirebaseAdmin ? (
                <div className="rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] p-8 text-center">
                  <p className="font-amiri text-xl font-bold text-[var(--theme-text)]">
                    قسم استفسارات الطلاب السرية يتطلب تسجيل دخول المعلم أو
                    المصمم
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                        جميع استفسارات الطلاب السرية
                      </h3>
                      <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                        هذه القائمة مرئية للأستاذ والمصمم فقط للرد على كل طالب
                        بسرية.
                      </p>
                    </div>

                    <div className="flex items-center gap-1 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-1">
                      {(
                        [
                          ['all', 'الكل'],
                          ['pending', 'بانتظار الرد'],
                          ['replied', 'تم الرد'],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setInquiryFilter(val)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            inquiryFilter === val
                              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 space-y-4">
                    {inquiriesLoading ? (
                      <p className="text-sm text-[var(--theme-text-muted)]">
                        جارٍ تحميل استفسارات الطلاب...
                      </p>
                    ) : filteredInquiries.length === 0 ? (
                      <div className="rounded-2xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)]/65 p-8 text-center text-sm text-[var(--theme-text-muted)]">
                        لا توجد استفسارات مطابقة حالياً.
                      </div>
                    ) : (
                      filteredInquiries.map((inq) => (
                        <div
                          key={inq.id}
                          className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[var(--theme-accent-light)]">
                                {inq.studentName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[var(--theme-text-muted)]">
                                {getGradeTitle(inq.gradeId)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[var(--theme-text-muted)] tabular-nums">
                                {formatArabicDate(inq.createdAt)}
                              </span>
                            </div>

                            <div className="flex items-center gap-3">
                              <span
                                className="font-mono text-[11px] text-[var(--theme-accent)]"
                                dir="ltr"
                              >
                                {inq.trackingCode}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteInquiry(inq.id)}
                                className="inline-flex items-center gap-1 text-xs text-[var(--theme-danger)] hover:underline"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>حذف</span>
                              </button>
                            </div>
                          </div>

                          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[var(--theme-text)]">
                            {inq.question}
                          </p>

                          {inq.teacherReply && (
                            <div className="mt-4 rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-card)] p-3.5">
                              <p className="text-xs font-bold text-[var(--theme-accent-light)]">
                                ردّك المسجّل:
                              </p>
                              <p className="mt-1.5 whitespace-pre-line text-sm text-[var(--theme-text)]">
                                {inq.teacherReply}
                              </p>
                            </div>
                          )}

                          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={replyDrafts[inq.id] ?? ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [inq.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                inq.teacherReply
                                  ? 'تحديث الرد على الطالب...'
                                  : 'اكتب ردّك للطالب...'
                              }
                              className="flex-1 rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={
                                replyingId === inq.id ||
                                !(replyDrafts[inq.id] || '').trim()
                              }
                              onClick={() => handleReplyInquiry(inq.id)}
                              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[var(--theme-accent)] px-4 py-2 text-xs font-bold text-[var(--theme-accent-contrast)] hover:opacity-90 disabled:opacity-50"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>
                                {inq.teacherReply ? 'تحديث الرد' : 'إرسال الرد'}
                              </span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ==================== TAB 4: REVIEWS MANAGEMENT ==================== */}
          {activeTab === 'reviews' && (
            <div>
              <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                تقييمات الطلاب للمنصة
              </h3>
              <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                {isFirebaseAdmin
                  ? 'يمكنك إظهار أو إخفاء أو حذف أي تقييم محفوظ في قاعدة البيانات.'
                  : 'عرض ومتابعة آراء وتقييمات الطلاب للمنصة.'}
              </p>

              <div className="mt-6 space-y-4">
                {reviewsLoading ? (
                  <p className="text-sm text-[var(--theme-text-muted)]">
                    جارٍ تحميل التقييمات...
                  </p>
                ) : adminReviews.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)]/65 p-8 text-center text-sm text-[var(--theme-text-muted)]">
                    لا توجد تقييمات مرسلة بعد.
                  </div>
                ) : (
                  adminReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className={`rounded-2xl border p-5 ${
                        rev.isVisible
                          ? 'border-[var(--theme-accent)]/25 bg-[var(--theme-surface)]'
                          : 'border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] opacity-75'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[var(--theme-text)]">
                            {rev.studentName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--theme-accent)]">
                            {getGradeTitle(rev.gradeId)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--theme-accent-light)] tabular-nums">
                            {rev.rating} / 5 نجوم
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--theme-text-muted)]">
                            {rev.isVisible ? 'ظاهر للطلاب' : 'مخفي'}
                          </span>
                        </div>

                        {isFirebaseAdmin && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleReviewVisibility(rev)}
                              className="inline-flex items-center gap-1 rounded-xl border border-[var(--theme-accent)]/35 px-3 py-1.5 text-xs font-semibold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
                            >
                              {rev.isVisible ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" />
                                  <span>إخفاء</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>إظهار</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteReview(rev.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-[var(--theme-danger)]/40 px-3 py-1.5 text-xs font-semibold text-[var(--theme-danger)] hover:bg-[var(--theme-danger)]/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-[var(--theme-text)]">
                        {rev.comment}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 5: APPEARANCE & THEME ==================== */}
          {activeTab === 'appearance' && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                  قوالب الألوان الرسمية للمنصة
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--theme-text-muted)]">
                  اختر الألوان الافتراضية للمنصة (مع بقاء إمكانية اختيار كل طالب
                  لألوانه الخاصة).
                </p>

                <div className="mt-5 space-y-3">
                  {THEME_PRESETS.map((preset) => {
                    const isActive = draftTheme.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPresetPreview(preset.theme)}
                        className={`flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-right transition-colors ${
                          isActive
                            ? 'border-[var(--theme-accent)] bg-[var(--theme-card)]'
                            : 'border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]/60'
                        }`}
                      >
                        <div>
                          <p className="font-amiri text-lg font-bold text-[var(--theme-text)]">
                            {preset.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--theme-text-muted)]">
                            {preset.description}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className="h-6 w-6 rounded-full border border-[var(--theme-text)]/25"
                            style={{backgroundColor: preset.theme.bg}}
                          />
                          <span
                            className="h-6 w-6 rounded-full border border-[var(--theme-text)]/25"
                            style={{backgroundColor: preset.theme.surface}}
                          />
                          <span
                            className="h-6 w-6 rounded-full border border-[var(--theme-text)]/25"
                            style={{backgroundColor: preset.theme.accent}}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-6 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--theme-accent)]/15 pb-4">
                  <div>
                    <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                      تخصيص الألوان يدوياً
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--theme-text-muted)]">
                      تتغيّر المعاينة فوراً أمامك عند اختيار أي لون.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => applyPresetPreview(DEFAULT_PLATFORM_THEME)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/35 px-3 py-1.5 text-xs font-semibold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>استعادة الافتراضي</span>
                  </button>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {COLOR_FIELDS.map(({key, label}) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-4 py-3"
                    >
                      <span className="text-xs font-medium text-[var(--theme-text)]">
                        {label}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="font-mono text-[11px] uppercase text-[var(--theme-text-muted)]"
                          dir="ltr"
                        >
                          {draftTheme[key]}
                        </span>
                        <input
                          type="color"
                          value={draftTheme[key]}
                          onChange={(e) =>
                            updateDraftThemeColor(key, e.target.value)
                          }
                          className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </div>
                    </label>
                  ))}
                </div>

                {themeError && (
                  <p className="mt-4 text-xs text-[var(--theme-danger)]">
                    {themeError}
                  </p>
                )}
                {themeMessage && (
                  <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-[var(--theme-accent-light)]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{themeMessage}</span>
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={savingTheme}
                    onClick={handleSaveTheme}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--theme-accent)] px-6 py-2.5 text-sm font-bold text-[var(--theme-accent-contrast)] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <Palette className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {savingTheme ? 'جارٍ الحفظ...' : 'حفظ الألوان الرسمية'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 6: SECURITY & PRINTABLE CARD ==================== */}
          {activeTab === 'security' && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] p-6 lg:col-span-7">
                <div className="flex items-center gap-2 text-[var(--theme-accent-light)]">
                  <Download className="h-5 w-5" aria-hidden="true" />
                  <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                    تصدير وطباعة بطاقة الاسم وكلمة المرور
                  </h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--theme-text-muted)]">
                  صدّر بطاقة أنيقة كصورة عالية الجودة (PNG) أو ورقة جاهزة
                  للطباعة (HTML) مكتوباً فيها اسم الدخول وكلمة المرور للحفظ في
                  مكان آمن.
                </p>

                {/* Live Ornate Credential Card Preview */}
                <div className="mt-5 rounded-2xl border-4 border-[#0B261D] bg-[#FFFDF7] p-2 text-[#061812] shadow-lg">
                  <div className="rounded-xl border-2 border-[#C8A24E] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8A24E] bg-[#09241B] px-4 py-3 text-[#FAF7F0]">
                      <div className="flex items-center gap-3">
                        <img
                          src="/assets/aistudio/______f0b1ca5f.jpg"
                          alt="الأستاذ محمد المهر"
                          className="h-12 w-12 rounded-full border-2 border-[#E4CA88] object-cover object-top"
                        />
                        <div>
                          <p className="text-[10px] font-bold text-[#E4CA88]">
                            بطاقة بيانات دخول لوحة التحكم
                          </p>
                          <h4 className="font-amiri text-xl font-bold text-white">
                            منصة المهر التعليمية
                          </h4>
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#C8A24E] bg-[#FAF7F0] px-2.5 py-1">
                        <img
                          src="/assets/almohr-logo.png"
                          alt="شعار منصة المهر"
                          className="h-8 w-auto object-contain"
                        />
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#C8A24E] bg-[#FAF4E4] px-3.5 py-2.5">
                        <p className="text-[11px] font-bold text-[#4A5D54]">
                          اسم الدخول:
                        </p>
                        <p className="font-amiri mt-0.5 text-xl font-bold text-[#061812]">
                          {teacherName}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#C8A24E] bg-[#FAF4E4] px-3.5 py-2.5">
                        <p className="text-[11px] font-bold text-[#4A5D54]">
                          كلمة المرور:
                        </p>
                        <p
                          className="mt-1 font-mono text-lg font-bold text-[#061812]"
                          dir="ltr"
                        >
                          {printPasswordInput
                            ? showPrintPassword
                              ? printPasswordInput
                              : '••••••••••'
                            : '—'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl border border-[#0B261D]/20 bg-[#F3EFE4] px-3.5 py-2">
                      <p className="text-[11px] font-bold text-[#4A5D54]">
                        رابط المنصة الرسمي:
                      </p>
                      <p
                        className="mt-0.5 truncate font-mono text-xs font-bold text-[#0B261D]"
                        dir="ltr"
                      >
                        {OFFICIAL_PLATFORM_URL}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-3 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-bg)] p-4">
                  <div>
                    <label
                      htmlFor="print-password-field"
                      className="mb-1.5 block text-[11px] text-[var(--theme-text-muted)]"
                    >
                      كلمة المرور التي ستُكتب في الورقة المصدّرة:
                    </label>
                    <div className="relative">
                      <input
                        id="print-password-field"
                        type={showPrintPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={printPasswordInput}
                        onChange={(e) => {
                          setPrintPasswordInput(e.target.value);
                          onPrintablePasswordChange(e.target.value);
                        }}
                        placeholder="اكتب كلمة المرور الحالية لإدراجها بالورقة"
                        className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] py-2.5 pr-3.5 pl-10 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={
                          showPrintPassword
                            ? 'إخفاء كلمة المرور'
                            : 'إظهار كلمة المرور'
                        }
                        onClick={() => setShowPrintPassword((prev) => !prev)}
                        className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1 text-[var(--theme-accent)]"
                      >
                        {showPrintPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {exportStatus && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent-light)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{exportStatus}</span>
                  </p>
                )}

                <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => void handleExportCredentialPng()}
                    disabled={!printPasswordInput.trim() || exportingType !== null}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--theme-accent)] px-4 py-2.5 text-xs font-bold text-[var(--theme-accent-contrast)] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {exportingType === 'png'
                        ? 'جارٍ التصدير...'
                        : 'تصدير كصورة (PNG)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleExportCredentialHtml()}
                    disabled={!printPasswordInput.trim() || exportingType !== null}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--theme-accent)]/55 bg-[var(--theme-card)] px-4 py-2.5 text-xs font-bold text-[var(--theme-accent-light)] transition-colors hover:bg-[var(--theme-bg)] disabled:opacity-50"
                  >
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {exportingType === 'html'
                        ? 'جارٍ التصدير...'
                        : 'ورقة طباعة (HTML)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintCredentialsClick}
                    disabled={!printPasswordInput.trim()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--theme-text)] transition-colors hover:bg-[var(--theme-card)] disabled:opacity-50"
                  >
                    <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>طباعة مباشرة</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] p-6 lg:col-span-5">
                <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
                  تحديث كلمة مرور الأستاذ
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--theme-text-muted)]">
                  يمكن للأستاذ تغيير كلمة المرور مباشرةً باستخدام اسمه وكلمة
                  المرور الحالية فقط، دون الحاجة لبريد المصمم أو حساب جوجل.
                </p>

                <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="change-teacher-name"
                      className="mb-1.5 block text-xs text-[var(--theme-text-muted)]"
                    >
                      اسم الأستاذ
                    </label>
                    <input
                      id="change-teacher-name"
                      type="text"
                      value={teacherNameForChange}
                      onChange={(e) => setTeacherNameForChange(e.target.value)}
                      placeholder="محمد المهر"
                      className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="curr-pass"
                      className="mb-1.5 block text-xs text-[var(--theme-text-muted)]"
                    >
                      كلمة المرور الحالية
                    </label>
                    <input
                      id="curr-pass"
                      type="password"
                      dir="ltr"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-pass"
                      className="mb-1.5 block text-xs text-[var(--theme-text-muted)]"
                    >
                      كلمة المرور الجديدة (8 أحرف على الأقل)
                    </label>
                    <input
                      id="new-pass"
                      type="password"
                      dir="ltr"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                    />
                  </div>

                  {passwordError && (
                    <p className="text-xs text-[var(--theme-danger)]">
                      {passwordError}
                    </p>
                  )}
                  {passwordMessage && (
                    <p className="text-xs text-[var(--theme-accent-light)]">
                      {passwordMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-[var(--theme-accent)] px-5 py-2.5 text-sm font-bold text-[var(--theme-accent-contrast)] transition-opacity hover:opacity-90"
                  >
                    حفظ كلمة المرور الجديدة
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
