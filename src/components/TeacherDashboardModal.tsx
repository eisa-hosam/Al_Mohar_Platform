import {
  CheckCircle2,
  Eye,
  EyeOff,
  Film,
  KeyRound,
  LogOut,
  MessageCircleQuestion,
  Send,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AZHAR_BRANCHES,
  AZHAR_GRADES,
  type AzharGradeId,
  type PlatformReview,
  type StudentInquiry,
  type VideoItem,
} from '../types';

interface TeacherDashboardModalProps {
  token: string;
  teacherName: string;
  videos: VideoItem[];
  onClose: () => void;
  onLogout: () => void;
  onVideosChanged: () => void;
  onReviewsChanged: () => void;
}

type DashboardTab = 'videos' | 'inquiries' | 'reviews' | 'security';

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

export default function TeacherDashboardModal({
  token,
  teacherName,
  videos,
  onClose,
  onLogout,
  onVideosChanged,
  onReviewsChanged,
}: TeacherDashboardModalProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('videos');

  // Video Upload State (files only, no links)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [gradeId, setGradeId] = useState<AzharGradeId>('prep-1');
  const [branchChoice, setBranchChoice] = useState<string>(AZHAR_BRANCHES[0]);
  const [customBranch, setCustomBranch] = useState('');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<
    string | null
  >(null);

  // Inquiries State
  const [inquiries, setInquiries] = useState<StudentInquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiryFilter, setInquiryFilter] = useState<
    'all' | 'pending' | 'replied'
  >('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  // Reviews State
  const [adminReviews, setAdminReviews] = useState<PlatformReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Change Password State (only inside authenticated dashboard)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const fetchAdminInquiries = useCallback(async () => {
    setInquiriesLoading(true);
    try {
      const res = await fetch('/api/admin/inquiries', {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
    } catch {
      setInquiries([]);
    } finally {
      setInquiriesLoading(false);
    }
  }, [token, onLogout]);

  const fetchAdminReviews = useCallback(async () => {
    setReviewsLoading(true);
    try {
      const res = await fetch('/api/admin/reviews', {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      setAdminReviews(Array.isArray(data.reviews) ? data.reviews : []);
    } catch {
      setAdminReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    fetchAdminInquiries();
    fetchAdminReviews();
  }, [fetchAdminInquiries, fetchAdminReviews]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setUploadError('');
    setUploadSuccess('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v|mkv|avi)$/i.test(file.name)) {
      setUploadError('يرجى اختيار ملف فيديو صالح فقط من جهازك أو هاتفك.');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSelectedFile(file);
  }

  function handleUploadVideo(e: FormEvent) {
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

    const formData = new FormData();
    formData.append('video', selectedFile);
    formData.append('title', title.trim());
    formData.append('gradeId', gradeId);
    formData.append('branch', finalBranch);
    formData.append('description', description.trim());

    setUploading(true);
    setUploadProgress(0);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/videos');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        const pct = Math.round((evt.loaded / evt.total) * 100);
        setUploadProgress(pct);
      }
    };

    xhr.onload = () => {
      setUploading(false);
      if (xhr.status === 401) {
        onLogout();
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          setTitle('');
          setDescription('');
          setCustomBranch('');
          setSelectedFile(null);
          setUploadProgress(100);
          if (fileInputRef.current) fileInputRef.current.value = '';
          setUploadSuccess('تم رفع الفيديو وحفظه بنجاح على الخادم.');
          onVideosChanged();
        } else {
          setUploadError(data.error || 'تعذر رفع الفيديو.');
        }
      } catch {
        setUploadError('استجابة غير متوقعة من الخادم.');
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setUploadError('حدث خطأ في الشبكة أثناء رفع الفيديو.');
    };

    xhr.send(formData);
  }

  async function handleDeleteVideo(videoId: string) {
    try {
      const res = await fetch(`/api/admin/videos/${videoId}`, {
        method: 'DELETE',
        headers: {Authorization: `Bearer ${token}`},
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (res.ok) {
        setConfirmDeleteVideoId(null);
        onVideosChanged();
      }
    } catch {
      // Ignore error
    }
  }

  async function handleReplyInquiry(inquiryId: string) {
    const draft = (replyDrafts[inquiryId] || '').trim();
    if (!draft) return;

    setReplyingId(inquiryId);
    try {
      const res = await fetch(`/api/admin/inquiries/${inquiryId}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({reply: draft}),
      });
      if (res.status === 401) {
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
    const res = await fetch(`/api/admin/inquiries/${inquiryId}`, {
      method: 'DELETE',
      headers: {Authorization: `Bearer ${token}`},
    });
    if (res.ok) {
      setInquiries((prev) => prev.filter((i) => i.id !== inquiryId));
    }
  }

  async function handleToggleReviewVisibility(review: PlatformReview) {
    const res = await fetch(`/api/admin/reviews/${review.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({isVisible: !review.isVisible}),
    });
    if (res.ok) {
      const data = await res.json();
      setAdminReviews((prev) =>
        prev.map((r) => (r.id === review.id ? data.review : r)),
      );
      onReviewsChanged();
    }
  }

  async function handleDeleteReview(reviewId: string) {
    const res = await fetch(`/api/admin/reviews/${reviewId}`, {
      method: 'DELETE',
      headers: {Authorization: `Bearer ${token}`},
    });
    if (res.ok) {
      setAdminReviews((prev) => prev.filter((r) => r.id !== reviewId));
      onReviewsChanged();
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError('');
    setPasswordMessage('');

    if (newPassword.length < 8) {
      setPasswordError('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.');
      return;
    }

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({currentPassword, newPassword}),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error || 'تعذر تحديث كلمة المرور.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMessage('تم تحديث كلمة المرور وتشفيرها على الخادم بنجاح.');
    } catch {
      setPasswordError('تعذر الاتصال بالخادم.');
    }
  }

  const pendingInquiriesCount = inquiries.filter((i) => !i.teacherReply).length;
  const filteredInquiries = inquiries.filter((i) => {
    if (inquiryFilter === 'pending') return !i.teacherReply;
    if (inquiryFilter === 'replied') return Boolean(i.teacherReply);
    return true;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dashboard-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-5"
    >
      <div className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#C8A24E]/35 bg-[#071D16]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C8A24E]/20 bg-[#061812] px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold text-[#C8A24E]">
              لوحة التحكم الخاصة بالأستاذ
            </p>
            <h2
              id="dashboard-title"
              className="font-amiri mt-0.5 text-2xl font-bold text-[#F4EFE6]"
            >
              مرحباً أستاذ {teacherName}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C8A24E]/35 bg-[#0B261D] px-3.5 py-1.5 text-xs font-semibold text-[#E4CA88] hover:bg-[#103629]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>

            <button
              type="button"
              aria-label="إغلاق لوحة التحكم"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#C8A24E]/25 text-[#E4CA88] hover:bg-[#0F3025]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#C8A24E]/15 bg-[#082018] px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('videos')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'videos'
                ? 'bg-[#C8A24E] text-[#061812]'
                : 'bg-[#0B261D] text-[#D7D0C3] hover:text-[#F4EFE6]'
            }`}
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">الفيديوهات ({videos.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inquiries')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'inquiries'
                ? 'bg-[#C8A24E] text-[#061812]'
                : 'bg-[#0B261D] text-[#D7D0C3] hover:text-[#F4EFE6]'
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
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'reviews'
                ? 'bg-[#C8A24E] text-[#061812]'
                : 'bg-[#0B261D] text-[#D7D0C3] hover:text-[#F4EFE6]'
            }`}
          >
            <Star className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">
              إدارة التقييمات ({adminReviews.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'security'
                ? 'bg-[#C8A24E] text-[#061812]'
                : 'bg-[#0B261D] text-[#D7D0C3] hover:text-[#F4EFE6]'
            }`}
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>أمان الحساب</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {activeTab === 'videos' && (
            <div className="grid gap-8 lg:grid-cols-12">
              {/* Direct File Upload Form (No Links) */}
              <form
                onSubmit={handleUploadVideo}
                className="rounded-xl border border-[#C8A24E]/25 bg-[#0B261D] p-5 sm:p-6 lg:col-span-5"
              >
                <h3 className="font-amiri text-2xl font-bold text-[#F4EFE6]">
                  رفع درس فيديو من جهازك
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#B9B2A4]">
                  اختر ملف الفيديو مباشرة من هاتفك أو حاسوبك (بدون روابط). تظل
                  الفيديوهات محفوظةً على الخادم دائماً ولا تُحذف إلا بأمرك.
                </p>

                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="video-file-input"
                      className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
                    >
                      ملف الفيديو (MP4, WebM, MOV)
                    </label>
                    <input
                      ref={fileInputRef}
                      id="video-file-input"
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/*"
                      onChange={handleFileChange}
                      className="block w-full cursor-pointer rounded-lg border border-dashed border-[#C8A24E]/45 bg-[#061812] p-3 text-xs text-[#E5DEC9] file:ml-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[#C8A24E] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#061812]"
                    />
                    {selectedFile && (
                      <p className="mt-1.5 text-xs text-[#E4CA88] tabular-nums">
                        الملف المختار: {selectedFile.name} (
                        {formatBytes(selectedFile.size)})
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="vid-title"
                      className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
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
                      className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="vid-grade"
                        className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
                      >
                        الصف الأزهري
                      </label>
                      <select
                        id="vid-grade"
                        value={gradeId}
                        onChange={(e) =>
                          setGradeId(e.target.value as AzharGradeId)
                        }
                        className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#C8A24E] focus:outline-none"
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
                        className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
                      >
                        الفرع
                      </label>
                      <select
                        id="vid-branch"
                        value={branchChoice}
                        onChange={(e) => setBranchChoice(e.target.value)}
                        className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#C8A24E] focus:outline-none"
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
                        className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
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
                        className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2 text-sm text-[#F4EFE6] focus:border-[#C8A24E] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="vid-desc"
                      className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
                    >
                      وصف الدرس
                    </label>
                    <textarea
                      id="vid-desc"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="ملخص ما يتناوله الدرس والملاحظات المهمة للطلاب..."
                      maxLength={2000}
                      className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                    />
                  </div>

                  {uploading && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs text-[#E4CA88] tabular-nums">
                        <span>جارٍ رفع الفيديو إلى الخادم...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#061812]">
                        <div
                          className="h-full bg-[#C8A24E] transition-all"
                          style={{width: `${uploadProgress}%`}}
                        />
                      </div>
                    </div>
                  )}

                  {uploadError && (
                    <p className="text-xs text-[#F28B82]">{uploadError}</p>
                  )}
                  {uploadSuccess && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-[#E4CA88]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{uploadSuccess}</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={uploading}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#C8A24E] px-5 py-2.5 text-sm font-bold text-[#061812] transition-colors hover:bg-[#E4CA88] disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {uploading ? 'جارٍ الرفع...' : 'رفع وحفظ الفيديو'}
                    </span>
                  </button>
                </div>
              </form>

              {/* Saved Videos List */}
              <div className="lg:col-span-7">
                <h3 className="font-amiri text-2xl font-bold text-[#F4EFE6]">
                  الفيديوهات المحفوظة على الخادم ({videos.length})
                </h3>
                <p className="mt-1 text-xs text-[#B9B2A4]">
                  تبقى الفيديوهات محفوظة دائماً مع كل تحديث ولا تُحذف إلا عند
                  النقر على حذف.
                </p>

                <div className="mt-5 space-y-3">
                  {videos.length === 0 ? (
                    <div className="rounded-xl border border-[#C8A24E]/15 bg-[#0B261D]/60 p-8 text-center text-sm text-[#CFC7B7]">
                      لا توجد فيديوهات مرفوعة بعد. استخدم النموذج لرفع أول درس.
                    </div>
                  ) : (
                    videos.map((v) => (
                      <div
                        key={v.id}
                        className="rounded-xl border border-[#C8A24E]/20 bg-[#0B261D] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-[#C8A24E]">
                              {getGradeTitle(v.gradeId)} · {v.branch} ·{' '}
                              <span className="tabular-nums">
                                {formatBytes(v.fileSize)}
                              </span>
                            </p>
                            <h4 className="font-amiri mt-1 text-xl font-bold text-[#F4EFE6]">
                              {v.title}
                            </h4>
                            {v.description && (
                              <p className="mt-1 text-xs leading-relaxed text-[#CFC7B7]">
                                {v.description}
                              </p>
                            )}
                            <p className="mt-2 text-[11px] text-[#B9B2A4] tabular-nums">
                              تاريخ الرفع: {formatArabicDate(v.createdAt)} ·{' '}
                              {v.commentsCount} تعليق
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {confirmDeleteVideoId === v.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVideo(v.id)}
                                  className="rounded-lg bg-[#9E2A2B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#B83234]"
                                >
                                  تأكيد الحذف
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteVideoId(null)}
                                  className="rounded-lg border border-[#C8A24E]/30 px-3 py-1.5 text-xs text-[#D7D0C3]"
                                >
                                  إلغاء
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteVideoId(v.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#F28B82]/35 px-3 py-1.5 text-xs font-semibold text-[#F28B82] hover:bg-[#3B1212]/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>حذف</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'inquiries' && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-amiri text-2xl font-bold text-[#F4EFE6]">
                    جميع استفسارات الطلاب السرية
                  </h3>
                  <p className="mt-1 text-xs text-[#B9B2A4]">
                    هذه القائمة مرئية لك وحدك أستاذ محمد للرد على كل طالب بسرية.
                  </p>
                </div>

                <div className="flex items-center gap-1 rounded-lg border border-[#C8A24E]/20 bg-[#0B261D] p-1">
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
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                        inquiryFilter === val
                          ? 'bg-[#C8A24E] text-[#061812]'
                          : 'text-[#D7D0C3] hover:text-[#F4EFE6]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 space-y-4">
                {inquiriesLoading ? (
                  <p className="text-sm text-[#B9B2A4]">
                    جارٍ تحميل استفسارات الطلاب...
                  </p>
                ) : filteredInquiries.length === 0 ? (
                  <div className="rounded-xl border border-[#C8A24E]/15 bg-[#0B261D]/60 p-8 text-center text-sm text-[#CFC7B7]">
                    لا توجد استفسارات مطابقة حالياً.
                  </div>
                ) : (
                  filteredInquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="rounded-xl border border-[#C8A24E]/20 bg-[#0B261D] p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#E4CA88]">
                            {inq.studentName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#CFC7B7]">
                            {getGradeTitle(inq.gradeId)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#B9B2A4] tabular-nums">
                            {formatArabicDate(inq.createdAt)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className="font-mono text-[11px] text-[#C8A24E]"
                            dir="ltr"
                          >
                            {inq.trackingCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteInquiry(inq.id)}
                            className="inline-flex items-center gap-1 text-xs text-[#F28B82] hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>

                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#F4EFE6]">
                        {inq.question}
                      </p>

                      {inq.teacherReply && (
                        <div className="mt-4 rounded-lg border border-[#C8A24E]/35 bg-[#103629] p-3.5">
                          <p className="text-xs font-bold text-[#E4CA88]">
                            ردّك المسجّل:
                          </p>
                          <p className="mt-1.5 whitespace-pre-line text-sm text-[#F4EFE6]">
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
                          className="flex-1 rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={
                            replyingId === inq.id ||
                            !(replyDrafts[inq.id] || '').trim()
                          }
                          onClick={() => handleReplyInquiry(inq.id)}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#C8A24E] px-4 py-2 text-xs font-bold text-[#061812] hover:bg-[#E4CA88] disabled:opacity-50"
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
            </div>
          )}

          {activeTab === 'reviews' && (
            <div>
              <h3 className="font-amiri text-2xl font-bold text-[#F4EFE6]">
                إدارة تقييمات الطلاب للمنصة
              </h3>
              <p className="mt-1 text-xs text-[#B9B2A4]">
                يمكنك إظهار أو إخفاء أو حذف أي تقييم من تقييمات المنصة.
              </p>

              <div className="mt-6 space-y-4">
                {reviewsLoading ? (
                  <p className="text-sm text-[#B9B2A4]">
                    جارٍ تحميل التقييمات...
                  </p>
                ) : adminReviews.length === 0 ? (
                  <div className="rounded-xl border border-[#C8A24E]/15 bg-[#0B261D]/60 p-8 text-center text-sm text-[#CFC7B7]">
                    لا توجد تقييمات مرسلة بعد.
                  </div>
                ) : (
                  adminReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className={`rounded-xl border p-5 ${
                        rev.isVisible
                          ? 'border-[#C8A24E]/25 bg-[#0B261D]'
                          : 'border-[#C8A24E]/10 bg-[#081C15] opacity-75'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#F4EFE6]">
                            {rev.studentName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C8A24E]">
                            {getGradeTitle(rev.gradeId)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#E4CA88] tabular-nums">
                            {rev.rating} / 5 نجوم
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#B9B2A4]">
                            {rev.isVisible ? 'ظاهر للطلاب' : 'مخفي'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleReviewVisibility(rev)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C8A24E]/35 px-3 py-1.5 text-xs font-semibold text-[#E4CA88] hover:bg-[#103629]"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-[#F28B82]/35 px-3 py-1.5 text-xs font-semibold text-[#F28B82] hover:bg-[#3B1212]/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-[#E5DEC9]">
                        {rev.comment}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="max-w-lg rounded-xl border border-[#C8A24E]/25 bg-[#0B261D] p-6">
              <h3 className="font-amiri text-2xl font-bold text-[#F4EFE6]">
                تحديث كلمة مرور الأستاذ
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#B9B2A4]">
                تُحفظ كلمة المرور مشفّرةً على الخادم ولا يمكن تعديلها إلا من
                داخل لوحة التحكم بعد تسجيل الدخول.
              </p>

              <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="curr-pass"
                    className="mb-1.5 block text-xs text-[#D7D0C3]"
                  >
                    كلمة المرور الحالية
                  </label>
                  <input
                    id="curr-pass"
                    type="password"
                    dir="ltr"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2.5 text-sm text-[#F4EFE6] focus:border-[#C8A24E] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-pass"
                    className="mb-1.5 block text-xs text-[#D7D0C3]"
                  >
                    كلمة المرور الجديدة (8 أحرف على الأقل)
                  </label>
                  <input
                    id="new-pass"
                    type="password"
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2.5 text-sm text-[#F4EFE6] focus:border-[#C8A24E] focus:outline-none"
                  />
                </div>

                {passwordError && (
                  <p className="text-xs text-[#F28B82]">{passwordError}</p>
                )}
                {passwordMessage && (
                  <p className="text-xs text-[#E4CA88]">{passwordMessage}</p>
                )}

                <button
                  type="submit"
                  className="min-h-[42px] rounded-lg bg-[#C8A24E] px-5 py-2 text-sm font-bold text-[#061812] hover:bg-[#E4CA88]"
                >
                  حفظ كلمة المرور الجديدة
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
