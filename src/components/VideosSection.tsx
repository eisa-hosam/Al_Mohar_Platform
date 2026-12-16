import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Film,
  MessageSquare,
  Play,
  Printer,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {type CSSProperties, type FormEvent, useEffect, useRef, useState} from 'react';
import {
  exportCertificateHtml,
  exportCertificatePng,
} from '../exportUtils';
import {
  addCommentToFirestore,
  deleteCommentFromFirestore,
  fetchCommentsFromFirestore,
  getCurrentUserIdToken,
  issueCertificateInFirestore,
  saveQuizSubmissionInFirestore,
} from '../firebase';
import {
  AZHAR_BRANCHES,
  AZHAR_GRADES,
  type AzharGradeId,
  getVideoQuizQuestions,
  type GoogleUserInfo,
  type StudentCertificate,
  type VideoComment,
  type VideoItem,
  type VideoProgressRecord,
} from '../types';

interface VideosSectionProps {
  videos: VideoItem[];
  loading: boolean;
  selectedGrade: AzharGradeId | 'all';
  onChangeGrade: (grade: AzharGradeId | 'all') => void;
  googleUser: GoogleUserInfo | null;
  isFirebaseAdmin: boolean;
  teacherToken: string | null;
  studentToken: string | null;
  progressMap: Record<string, VideoProgressRecord>;
  onSaveProgress: (record: Omit<VideoProgressRecord, 'updatedAt'>) => void;
  requestedVideoId?: string | null;
  onClearRequestedVideo?: () => void;
  onGoogleSignIn: () => Promise<void>;
  onPrintCertificate: (cert: StudentCertificate) => void;
  onRefreshVideos: () => void;
  onCelebrate?: (label: string) => void;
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

function formatSecondsMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getGradeTitle(gradeId: AzharGradeId): string {
  return AZHAR_GRADES.find((g) => g.id === gradeId)?.title || '';
}

export default function VideosSection({
  videos,
  loading,
  selectedGrade,
  onChangeGrade,
  googleUser,
  isFirebaseAdmin,
  teacherToken,
  studentToken,
  progressMap,
  onSaveProgress,
  requestedVideoId,
  onClearRequestedVideo,
  onGoogleSignIn,
  onPrintCertificate,
  onRefreshVideos,
  onCelebrate,
}: VideosSectionProps) {
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const videoPlayerRef = useRef<HTMLVideoElement | null>(null);
  const lastSavedWatchRef = useRef<number>(0);
  const [resumedFromSec, setResumedFromSec] = useState<number | null>(null);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Post-Lesson 3-Question Quiz & Certificate State
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>(
    {},
  );
  const [questionResults, setQuestionResults] = useState<boolean[] | null>(null);
  const [certificateName, setCertificateName] = useState('');
  const [quizFeedback, setQuizFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [issuingCert, setIssuingCert] = useState(false);
  const [earnedCertificate, setEarnedCertificate] =
    useState<StudentCertificate | null>(null);

  const dynamicBranches = Array.from(
    new Set([...AZHAR_BRANCHES, ...videos.map((v) => v.branch)]),
  );

  const filteredVideos = videos.filter((v) => {
    if (selectedGrade !== 'all' && v.gradeId !== selectedGrade) return false;
    if (selectedBranch !== 'all' && v.branch !== selectedBranch) return false;
    return true;
  });

  const completedInView = filteredVideos.filter(
    (v) => progressMap[v.id]?.completed,
  ).length;
  const viewProgressPct =
    filteredVideos.length > 0
      ? Math.round((completedInView / filteredVideos.length) * 100)
      : 0;

  useEffect(() => {
    if (googleUser?.displayName) {
      setAuthorName((prev) => prev || googleUser.displayName);
      setCertificateName((prev) => prev || googleUser.displayName);
    }
  }, [googleUser]);

  useEffect(() => {
    if (!requestedVideoId) return;
    const target = videos.find((v) => v.id === requestedVideoId);
    if (target) {
      setActiveVideo(target);
      onClearRequestedVideo?.();
    }
  }, [requestedVideoId, videos, onClearRequestedVideo]);

  useEffect(() => {
    if (!activeVideo) return;
    let cancelled = false;
    lastSavedWatchRef.current = 0;
    setResumedFromSec(null);
    setCommentsLoading(true);
    setCommentError('');
    setSelectedAnswers({});
    setQuestionResults(null);
    setQuizFeedback(null);
    setEarnedCertificate(null);

    Promise.all([
      fetchCommentsFromFirestore(activeVideo.id).catch(() => [] as VideoComment[]),
      fetch(`/api/videos/${activeVideo.id}/comments`)
        .then((r) => (r.ok ? r.json() : {comments: []}))
        .then((d) =>
          Array.isArray(d.comments) ? (d.comments as VideoComment[]) : [],
        )
        .catch(() => [] as VideoComment[]),
    ])
      .then(([firestoreList, serverList]) => {
        if (!cancelled) {
          const map = new Map<string, VideoComment>();
          for (const c of [...firestoreList, ...serverList]) {
            map.set(c.id, c);
          }
          const merged = Array.from(map.values()).sort(
            (a, b) =>
              (new Date(a.createdAt).getTime() || 0) -
              (new Date(b.createdAt).getTime() || 0),
          );
          setComments(merged);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setComments([]);
        }
      })
      .finally(() => {
        if (!cancelled) setCommentsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeVideo]);

  async function handleCommentSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeVideo) return;
    if (!googleUser && !teacherToken) {
      setCommentError('يرجى تسجيل الدخول أولاً لإضافة تعليق.');
      return;
    }

    const trimmedContent = commentText.trim();
    const isTeacherPoster = isFirebaseAdmin || Boolean(teacherToken);
    const trimmedAuthor = isTeacherPoster
      ? 'الأستاذ محمد المهر'
      : authorName.trim() || googleUser?.displayName || '';

    if (!trimmedAuthor || !trimmedContent) {
      setCommentError('يرجى كتابة الاسم ونص التعليق.');
      return;
    }

    setSubmittingComment(true);
    setCommentError('');

    try {
      const useServer =
        !googleUser ||
        googleUser.providerId === 'platform-email' ||
        (Boolean(teacherToken) && !isFirebaseAdmin);

      if (useServer) {
        const authToken = teacherToken || studentToken || '';
        const res = await fetch(`/api/videos/${activeVideo.id}/comments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
          },
          body: JSON.stringify({
            authorName: trimmedAuthor,
            content: trimmedContent,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.comment) {
          throw new Error(data?.error || 'Failed to save comment');
        }
        setComments((prev) => [...prev, data.comment as VideoComment]);
        setCommentText('');
        onRefreshVideos();
        return;
      }

      const created = await addCommentToFirestore({
        videoId: activeVideo.id,
        authorUid: googleUser.uid,
        authorName: trimmedAuthor,
        content: trimmedContent,
        isTeacher: isFirebaseAdmin,
      });

      setComments((prev) => [...prev, created]);
      setCommentText('');
      onRefreshVideos();
    } catch {
      setCommentError('تعذر حفظ التعليق في قاعدة البيانات، حاول مجدداً.');
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!activeVideo) return;
    try {
      if (googleUser && googleUser.providerId !== 'platform-email') {
        await deleteCommentFromFirestore(activeVideo.id, commentId).catch(
          () => {},
        );
      }
      const authToken =
        teacherToken ||
        studentToken ||
        (await getCurrentUserIdToken()) ||
        '';
      if (authToken) {
        await fetch(`/api/videos/${activeVideo.id}/comments/${commentId}`, {
          method: 'DELETE',
          headers: {Authorization: `Bearer ${authToken}`},
        }).catch(() => {});
      }
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onRefreshVideos();
    } catch {
      // Error surfaced via handleFirestoreError
    }
  }

  const quizQuestions = activeVideo ? getVideoQuizQuestions(activeVideo) : [];
  const hasQuiz = quizQuestions.length > 0;

  async function handleQuizSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeVideo || !hasQuiz) return;
    if (!googleUser) {
      setQuizFeedback({
        type: 'error',
        message: 'سجّل دخولك أولاً لحفظ نتيجتك واستلام شهادة التقدير.',
      });
      return;
    }

    const answersArray: number[] = [];
    for (let i = 0; i < quizQuestions.length; i++) {
      const chosen = selectedAnswers[i];
      if (typeof chosen !== 'number') {
        setQuizFeedback({
          type: 'error',
          message: `يرجى اختيار إجابة للسؤال رقم ${i + 1} قبل إرسال الاختبار.`,
        });
        return;
      }
      answersArray.push(chosen);
    }

    const finalStudentName =
      certificateName.trim() || googleUser.displayName || 'طالب أزهري';

    const correctness = quizQuestions.map(
      (q, i) => answersArray[i] === q.correctIndex,
    );
    const score = correctness.filter(Boolean).length;
    const totalQuestions = quizQuestions.length;
    setQuestionResults(correctness);

    setIssuingCert(true);
    setQuizFeedback(null);
    try {
      const isServerStudent = googleUser.providerId === 'platform-email';
      if (isServerStudent) {
        if (!studentToken) {
          throw new Error('Missing student token');
        }
        const subRes = await fetch('/api/quiz-submissions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${studentToken}`,
          },
          body: JSON.stringify({
            videoId: activeVideo.id,
            videoTitle: activeVideo.title,
            gradeId: activeVideo.gradeId,
            branch: activeVideo.branch,
            studentName: finalStudentName,
            score,
            totalQuestions,
            selectedAnswers: answersArray,
          }),
        });
        if (!subRes.ok) {
          throw new Error('Failed to save quiz submission');
        }

        if (score < totalQuestions) {
          setQuizFeedback({
            type: 'error',
            message: `حصلت على ${score} من ${totalQuestions}. أجب على جميع الأسئلة بشكل صحيح للحصول على شهادة التقدير — يمكنك المراجعة والمحاولة الآن.`,
          });
          return;
        }

        const certRes = await fetch('/api/certificates', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${studentToken}`,
          },
          body: JSON.stringify({
            videoId: activeVideo.id,
            videoTitle: activeVideo.title,
            gradeId: activeVideo.gradeId,
            branch: activeVideo.branch,
            studentName: finalStudentName,
          }),
        });
        const certData = await certRes.json();
        if (!certRes.ok || !certData?.certificate) {
          throw new Error('Failed to issue certificate');
        }
        setEarnedCertificate(certData.certificate as StudentCertificate);
        onCelebrate?.('مبارك! تم إصدار شهادة التقدير');
        setQuizFeedback({
          type: 'success',
          message: `ما شاء الله! أجبت على جميع الأسئلة (${score} من ${totalQuestions}) بنجاح — تم إصدار شهادة التقدير وتسجيل اسمك لدى الأستاذ.`,
        });
        return;
      }

      await saveQuizSubmissionInFirestore({
        videoId: activeVideo.id,
        videoTitle: activeVideo.title,
        gradeId: activeVideo.gradeId,
        branch: activeVideo.branch,
        studentUid: googleUser.uid,
        studentName: finalStudentName,
        studentEmail: googleUser.email || '',
        score,
        totalQuestions,
        selectedAnswers: answersArray,
      });

      try {
        const idToken = await getCurrentUserIdToken();
        if (idToken) {
          await fetch('/api/quiz-submissions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              videoId: activeVideo.id,
              videoTitle: activeVideo.title,
              gradeId: activeVideo.gradeId,
              branch: activeVideo.branch,
              studentName: finalStudentName,
              score,
              totalQuestions,
              selectedAnswers: answersArray,
            }),
          });
        }
      } catch {
        // Server mirror is optional alongside Firestore
      }

      if (score < totalQuestions) {
        setQuizFeedback({
          type: 'error',
          message: `حصلت على ${score} من ${totalQuestions}. أجب على جميع الأسئلة بشكل صحيح للحصول على شهادة التقدير — يمكنك المراجعة والمحاولة الآن.`,
        });
        return;
      }

      const cert = await issueCertificateInFirestore({
        studentUid: googleUser.uid,
        studentName: finalStudentName,
        videoId: activeVideo.id,
        videoTitle: activeVideo.title,
        gradeId: activeVideo.gradeId,
        branch: activeVideo.branch,
      });
      setEarnedCertificate(cert);
      onCelebrate?.('مبارك! تم إصدار شهادة التقدير');
      setQuizFeedback({
        type: 'success',
        message: `ما شاء الله! أجبت على جميع الأسئلة (${score} من ${totalQuestions}) بنجاح — تم إصدار شهادة التقدير وتسجيل اسمك لدى الأستاذ.`,
      });
    } catch {
      setQuizFeedback({
        type: 'error',
        message: 'تعذر حفظ نتيجة الاختبار، يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setIssuingCert(false);
    }
  }

  return (
    <section
      id="videos"
      className="border-b border-[var(--theme-accent)]/15 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-[var(--theme-accent)]" />
              <p className="text-xs font-semibold text-[var(--theme-accent)]">
                مكتبة الشروحات المصورة · محفوظة على Firebase
              </p>
            </div>
            <h2 className="font-amiri mt-2.5 text-3xl font-bold text-[var(--theme-text)] sm:text-4xl">
              الدروس والفيديوهات التعليمية
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--theme-text-muted)]">
              شاهد الدروس المرفوعة مباشرة من الأستاذ محمد المهر، وأجب عن سؤال
              كل درس للحصول على شهادة تقدير فورية قابلة للطباعة.
            </p>
          </div>

          {/* Branch Filter */}
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="branch-filter"
              className="text-xs font-medium text-[var(--theme-text-muted)]"
            >
              الفرع:
            </label>
            <select
              id="branch-filter"
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="min-h-[40px] rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] px-3.5 py-2 text-xs font-medium text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
            >
              <option value="all">جميع الفروع</option>
              {dynamicBranches.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Grade Filter Tabs */}
        <div
          role="group"
          aria-label="تصفية الدروس حسب الصف الأزهري"
          className="mt-7 flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => onChangeGrade('all')}
            className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedGrade === 'all'
                ? 'border-[var(--theme-accent)] bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:border-[var(--theme-accent)]/55 hover:text-[var(--theme-text)]'
            }`}
          >
            كل الصفوف
          </button>
          {AZHAR_GRADES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onChangeGrade(g.id)}
              className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedGrade === g.id
                  ? 'border-[var(--theme-accent)] bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                  : 'border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] text-[var(--theme-text-muted)] hover:border-[var(--theme-accent)]/55 hover:text-[var(--theme-text)]'
              }`}
            >
              {g.shortTitle}
            </button>
          ))}
        </div>

        {/* Student Progress Overview Banner */}
        {!loading && filteredVideos.length > 0 && (
          <div className="mt-6 rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-card)] text-[var(--theme-accent)]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[var(--theme-text)]">
                    تقدّمك الدراسي{' '}
                    {selectedGrade === 'all'
                      ? 'في المنصة'
                      : `— ${getGradeTitle(selectedGrade)}`}
                  </p>
                  <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                    أتممت {completedInView} من أصل {filteredVideos.length} درس
                    {filteredVideos.length - completedInView > 0
                      ? ` · متبقٍ ${filteredVideos.length - completedInView} درس`
                      : ' · ما شاء الله، أتممت كل دروس هذا القسم!'}
                  </p>
                </div>
              </div>
              <span className="rounded-xl bg-[var(--theme-card)] px-3 py-1 text-sm font-extrabold text-[var(--theme-accent)] tabular-nums">
                {viewProgressPct}%
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--theme-bg-secondary)]">
              <div
                className="h-full rounded-full bg-[var(--theme-accent)] transition-all duration-500"
                style={{width: `${viewProgressPct}%`}}
              />
            </div>
          </div>
        )}

        {/* Content Area */}
        <div className="mt-8">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  aria-hidden="true"
                  className="flex flex-col justify-between rounded-2xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)] p-6 shadow-sm"
                >
                  <div>
                    <div className="animate-skeleton-shimmer h-3.5 w-28 rounded-full" />
                    <div className="animate-skeleton-shimmer mt-4 h-7 w-4/5 rounded-lg" />
                    <div className="animate-skeleton-shimmer mt-3 h-3.5 w-full rounded" />
                    <div className="animate-skeleton-shimmer mt-2 h-3.5 w-2/3 rounded" />
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-[var(--theme-accent)]/15 pt-4">
                    <div className="animate-skeleton-shimmer h-3.5 w-24 rounded" />
                    <div className="animate-skeleton-shimmer h-9 w-24 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="animate-card-reveal rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)]/80 p-10 text-center sm:p-14">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--theme-accent)]/35 bg-[var(--theme-bg)] text-[var(--theme-accent)]">
                <Film className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="font-amiri mt-4 text-2xl font-bold text-[var(--theme-text)]">
                لا توجد فيديوهات مرفوعة في هذا القسم حالياً
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--theme-text-muted)]">
                قسم الدروس جاهز، وسيقوم الأستاذ محمد المهر برفع الشروحات
                المصورة قريباً بإذن الله لتبقى متاحة لطلاب الأزهر الشريف هنا.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredVideos.map((video, idx) => {
                const videoQuizCount = getVideoQuizQuestions(video).length;
                const progress = progressMap[video.id];
                const isCompleted = Boolean(progress?.completed);
                const hasResume =
                  !isCompleted &&
                  Boolean(progress && progress.watchedSeconds >= 5);
                const resumePct = progress?.progressPercent || 0;

                return (
                  <article
                    key={`${selectedGrade}-${selectedBranch}-${video.id}`}
                    style={{'--stagger-i': Math.min(idx, 8)} as CSSProperties}
                    className={`animate-card-reveal flex flex-col justify-between rounded-2xl border bg-[var(--theme-surface)] p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[var(--theme-accent)]/60 hover:shadow-md ${
                      isCompleted
                        ? 'border-emerald-500/45'
                        : 'border-[var(--theme-accent)]/25'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-accent)]">
                          <span>{getGradeTitle(video.gradeId)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{video.branch}</span>
                        </div>

                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>تمت المشاهدة</span>
                          </span>
                        ) : (
                          hasResume &&
                          progress && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--theme-card)] px-2 py-0.5 text-[11px] font-bold text-[var(--theme-accent)] tabular-nums">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              <span>
                                توقف عند{' '}
                                {formatSecondsMMSS(progress.watchedSeconds)}
                              </span>
                            </span>
                          )
                        )}
                      </div>

                      {videoQuizCount > 0 && (
                        <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-accent-light)]">
                          <Award className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {videoQuizCount === 1
                              ? 'اختبار وشهادة'
                              : `اختبار ${videoQuizCount} أسئلة وشهادة`}
                          </span>
                        </div>
                      )}

                      <h3 className="font-amiri mt-2.5 text-2xl font-bold text-[var(--theme-text)]">
                        {video.title}
                      </h3>

                      {video.description && (
                        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[var(--theme-text-muted)]">
                          {video.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 space-y-3 border-t border-[var(--theme-accent)]/15 pt-4">
                      {(isCompleted || hasResume) && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--theme-bg-secondary)]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isCompleted
                                ? 'bg-emerald-500'
                                : 'bg-[var(--theme-accent)]'
                            }`}
                            style={{
                              width: `${isCompleted ? 100 : Math.max(5, resumePct)}%`,
                            }}
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 text-xs text-[var(--theme-text-muted)] tabular-nums">
                          <span>{formatArabicDate(video.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{video.commentsCount} تعليق</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveVideo(video)}
                          className={`group/btn inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap shadow-sm transition-all duration-150 active:scale-[0.98] ${
                            isCompleted
                              ? 'border border-emerald-600/35 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-[var(--theme-cta)] text-[var(--theme-cta-contrast)] hover:bg-[var(--theme-cta-hover)]'
                          }`}
                        >
                          <Play
                            className="h-3.5 w-3.5 transition-transform duration-150 group-hover/btn:scale-115"
                            aria-hidden="true"
                          />
                          <span>
                            {isCompleted
                              ? 'إعادة المشاهدة'
                              : hasResume && progress
                                ? `استكمال (${formatSecondsMMSS(progress.watchedSeconds)})`
                                : 'ابدأ الدرس'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Video Player, Quiz Certificate & Firestore Comments Modal */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
        >
          <div className="animate-modal-pop flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--theme-accent)]/40 bg-[var(--theme-bg-secondary)] shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--theme-accent)]/20 px-5 py-4 sm:px-6">
              <div>
                <p className="text-xs text-[var(--theme-accent)]">
                  {getGradeTitle(activeVideo.gradeId)} · {activeVideo.branch} ·{' '}
                  {formatArabicDate(activeVideo.createdAt)}
                </p>
                <h3
                  id="video-modal-title"
                  className="font-amiri mt-1 text-2xl font-bold text-[var(--theme-text)]"
                >
                  {activeVideo.title}
                </h3>
              </div>

              <button
                type="button"
                aria-label="إغلاق مشغل الفيديو"
                onClick={() => setActiveVideo(null)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--theme-accent)]/30 text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto p-5 sm:p-6">
              <div className="overflow-hidden rounded-xl border border-[var(--theme-accent)]/25 bg-black">
                <video
                  ref={videoPlayerRef}
                  key={activeVideo.id}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-video w-full bg-black"
                  src={activeVideo.streamUrl}
                  onLoadedMetadata={(e) => {
                    const el = e.currentTarget;
                    const saved = progressMap[activeVideo.id];
                    if (
                      saved &&
                      !saved.completed &&
                      saved.watchedSeconds >= 5 &&
                      (!Number.isFinite(el.duration) ||
                        saved.watchedSeconds < el.duration - 5)
                    ) {
                      el.currentTime = saved.watchedSeconds;
                      lastSavedWatchRef.current = saved.watchedSeconds;
                      setResumedFromSec(saved.watchedSeconds);
                    }
                  }}
                  onTimeUpdate={(e) => {
                    const el = e.currentTarget;
                    const current = Math.floor(el.currentTime || 0);
                    const duration = Number.isFinite(el.duration)
                      ? Math.floor(el.duration)
                      : 0;
                    if (Math.abs(current - lastSavedWatchRef.current) < 10) {
                      return;
                    }
                    lastSavedWatchRef.current = current;
                    const pct =
                      duration > 0
                        ? Math.min(100, Math.round((current / duration) * 100))
                        : 0;
                    const existingCompleted = Boolean(
                      progressMap[activeVideo.id]?.completed,
                    );
                    const autoCompleted =
                      existingCompleted || (duration > 0 && pct >= 85);
                    onSaveProgress({
                      videoId: activeVideo.id,
                      gradeId: activeVideo.gradeId,
                      watchedSeconds: current,
                      durationSeconds: duration,
                      progressPercent: autoCompleted ? 100 : pct,
                      completed: autoCompleted,
                    });
                  }}
                  onPause={(e) => {
                    const el = e.currentTarget;
                    const current = Math.floor(el.currentTime || 0);
                    const duration = Number.isFinite(el.duration)
                      ? Math.floor(el.duration)
                      : 0;
                    if (current <= 0) return;
                    lastSavedWatchRef.current = current;
                    const pct =
                      duration > 0
                        ? Math.min(100, Math.round((current / duration) * 100))
                        : 0;
                    const existingCompleted = Boolean(
                      progressMap[activeVideo.id]?.completed,
                    );
                    const autoCompleted =
                      existingCompleted || (duration > 0 && pct >= 85);
                    onSaveProgress({
                      videoId: activeVideo.id,
                      gradeId: activeVideo.gradeId,
                      watchedSeconds: current,
                      durationSeconds: duration,
                      progressPercent: autoCompleted ? 100 : pct,
                      completed: autoCompleted,
                    });
                  }}
                  onEnded={(e) => {
                    const el = e.currentTarget;
                    const duration = Number.isFinite(el.duration)
                      ? Math.floor(el.duration)
                      : 0;
                    onSaveProgress({
                      videoId: activeVideo.id,
                      gradeId: activeVideo.gradeId,
                      watchedSeconds: duration,
                      durationSeconds: duration,
                      progressPercent: 100,
                      completed: true,
                    });
                  }}
                />
              </div>

              {/* Resume Playback Banner & Manual "تمت المشاهدة ✓" Toggle */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-text-muted)]">
                  {resumedFromSec !== null ? (
                    <>
                      <Clock
                        className="h-4 w-4 text-[var(--theme-accent)]"
                        aria-hidden="true"
                      />
                      <span>
                        تم استئناف الفيديو من الدقيقة{' '}
                        <strong className="text-[var(--theme-text)] tabular-nums">
                          {formatSecondsMMSS(resumedFromSec)}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (videoPlayerRef.current) {
                            videoPlayerRef.current.currentTime = 0;
                          }
                          setResumedFromSec(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--theme-accent)]/30 px-2 py-0.5 font-semibold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>من البداية</span>
                      </button>
                    </>
                  ) : (
                    <span>يُحفظ تقدّمك تلقائياً أثناء المشاهدة لاستكماله لاحقاً.</span>
                  )}
                </div>

                {(() => {
                  const currentProg = progressMap[activeVideo.id];
                  const isDone = Boolean(currentProg?.completed);
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        const el = videoPlayerRef.current;
                        const current = el ? Math.floor(el.currentTime || 0) : 0;
                        const duration =
                          el && Number.isFinite(el.duration)
                            ? Math.floor(el.duration)
                            : currentProg?.durationSeconds || 0;
                        onSaveProgress({
                          videoId: activeVideo.id,
                          gradeId: activeVideo.gradeId,
                          watchedSeconds: current || currentProg?.watchedSeconds || 0,
                          durationSeconds: duration,
                          progressPercent: !isDone
                            ? 100
                            : duration > 0
                              ? Math.min(99, Math.round((current / duration) * 100))
                              : 0,
                          completed: !isDone,
                        });
                      }}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        isDone
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'border border-[var(--theme-accent)]/40 bg-[var(--theme-card)] text-[var(--theme-accent-light)] hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isDone ? 'تمت المشاهدة ✓' : 'تحديد الدرس كمكتمل'}</span>
                    </button>
                  );
                })()}
              </div>

              {activeVideo.description && (
                <div className="mt-5 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)] p-4">
                  <p className="text-xs font-semibold text-[var(--theme-accent)]">
                    وصف الدرس
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[var(--theme-text)]">
                    {activeVideo.description}
                  </p>
                </div>
              )}

              {/* Post-Lesson 3-Question Quiz & Certificate Section */}
              {hasQuiz && (
                <div className="mt-6 rounded-2xl border border-[var(--theme-accent)]/40 bg-[var(--theme-surface)] p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[var(--theme-accent-light)]">
                      <Award className="h-5 w-5" aria-hidden="true" />
                      <h4 className="font-amiri text-xl font-bold text-[var(--theme-text)]">
                        اختبار بعد الدرس ({quizQuestions.length}{' '}
                        {quizQuestions.length === 1 ? 'سؤال' : 'أسئلة'}) — أجب
                        صحيحاً واحصل على شهادة تقدير
                      </h4>
                    </div>
                  </div>

                  {!googleUser ? (
                    <div className="mt-4 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-bg)] p-4 text-center">
                      <p className="text-sm text-[var(--theme-text)]">
                        سجّل دخولك (جوجل أو فيسبوك أو البريد الإلكتروني) لتجيب
                        عن أسئلة الأستاذ محمد المهر ويُسجَّل اسمك في المتفوقين
                        وتحصل على شهادة التقدير.
                      </p>
                      <button
                        type="button"
                        onClick={onGoogleSignIn}
                        className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--theme-accent)] px-5 py-2 text-xs font-bold text-[var(--theme-accent-contrast)] hover:opacity-90"
                      >
                        <span>تسجيل الدخول الآن</span>
                      </button>
                    </div>
                  ) : earnedCertificate ? (
                    <div className="animate-pop-in cta-sheen-overlay mt-4 rounded-2xl border-2 border-[var(--theme-accent)] bg-[var(--theme-card)] p-5 text-center shadow-lg">
                      <CheckCircle2
                        className="animate-pop-in mx-auto h-9 w-9 text-[var(--theme-accent)]"
                        aria-hidden="true"
                      />
                      <h5 className="font-amiri mt-2 text-2xl font-bold text-[var(--theme-accent)]">
                        مبارك! أجبت على جميع الأسئلة إجابة صحيحة
                      </h5>
                      <p className="mt-1 text-sm text-[var(--theme-text)]">
                        تم منح شهادة التقدير باسم:{' '}
                        <strong>{earnedCertificate.studentName}</strong>
                      </p>
                      <p
                        className="mt-1 font-mono text-xs text-[var(--theme-text-muted)]"
                        dir="ltr"
                      >
                        {earnedCertificate.certificateCode}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            void exportCertificatePng(earnedCertificate)
                          }
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--theme-accent)] px-5 py-2 text-xs font-bold text-[var(--theme-accent-contrast)] hover:opacity-90"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                          <span>تحميل الشهادة كصورة (PNG)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void exportCertificateHtml(earnedCertificate)
                          }
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--theme-accent)]/50 bg-[var(--theme-surface)] px-4 py-2 text-xs font-bold text-[var(--theme-accent-light)] hover:bg-[var(--theme-bg)]"
                        >
                          <FileText className="h-4 w-4" aria-hidden="true" />
                          <span>تصدير ورقة للطباعة (HTML)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onPrintCertificate(earnedCertificate)}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--theme-accent)]/35 px-4 py-2 text-xs font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface)]"
                        >
                          <Printer className="h-4 w-4" aria-hidden="true" />
                          <span>طباعة مباشرة</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleQuizSubmit} className="mt-4 space-y-5">
                      <div>
                        <label
                          htmlFor="cert-student-name"
                          className="mb-1.5 block text-xs font-semibold text-[var(--theme-text-muted)]"
                        >
                          اسمك الكامل الذي سيظهر للأستاذ وفي شهادة التقدير
                        </label>
                        <input
                          id="cert-student-name"
                          type="text"
                          value={certificateName}
                          onChange={(e) => setCertificateName(e.target.value)}
                          placeholder="مثال: عبد الله محمد أحمد"
                          maxLength={100}
                          className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-4">
                        {quizQuestions.map((qItem, qIdx) => {
                          const qResult =
                            questionResults !== null
                              ? questionResults[qIdx]
                              : undefined;
                          return (
                            <div
                              key={`${activeVideo.id}-q-${qIdx}`}
                              className={`rounded-xl border p-4 ${
                                qResult === true
                                  ? 'border-[var(--theme-accent)] bg-[var(--theme-card)]'
                                  : qResult === false
                                    ? 'border-[var(--theme-danger)]/60 bg-[var(--theme-danger)]/5'
                                    : 'border-[var(--theme-accent)]/25 bg-[var(--theme-bg)]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[var(--theme-accent)]">
                                  السؤال {qIdx + 1} من {quizQuestions.length}
                                </span>
                                {qResult === true && (
                                  <span className="text-xs font-bold text-[var(--theme-accent)]">
                                    إجابة صحيحة ✓
                                  </span>
                                )}
                                {qResult === false && (
                                  <span className="text-xs font-bold text-[var(--theme-danger)]">
                                    يحتاج مراجعة ✗
                                  </span>
                                )}
                              </div>

                              <p className="mt-2 text-sm font-bold leading-relaxed text-[var(--theme-text)] sm:text-base">
                                {qItem.question}
                              </p>

                              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                {qItem.options.map((opt, optIdx) => {
                                  const isChosen =
                                    selectedAnswers[qIdx] === optIdx;
                                  return (
                                    <button
                                      key={`${activeVideo.id}-q-${qIdx}-opt-${optIdx}`}
                                      type="button"
                                      onClick={() => {
                                        setSelectedAnswers((prev) => ({
                                          ...prev,
                                          [qIdx]: optIdx,
                                        }));
                                        setQuestionResults(null);
                                        setQuizFeedback(null);
                                      }}
                                      className={`rounded-xl border px-3.5 py-2.5 text-right text-sm font-medium transition-colors ${
                                        isChosen
                                          ? 'border-[var(--theme-accent)] bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)] font-bold'
                                          : 'border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]/60'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {quizFeedback && (
                        <p
                          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                            quizFeedback.type === 'success'
                              ? 'border-[var(--theme-accent)]/40 bg-[var(--theme-card)] text-[var(--theme-accent)]'
                              : 'border-[var(--theme-danger)]/40 bg-[var(--theme-danger)]/10 text-[var(--theme-danger)]'
                          }`}
                        >
                          {quizFeedback.message}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={issuingCert}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--theme-accent)] px-6 py-2.5 text-sm font-bold text-[var(--theme-accent-contrast)] hover:opacity-90 disabled:opacity-50"
                      >
                        <Award className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {issuingCert
                            ? 'جارٍ التصحيح وإصدار الشهادة...'
                            : 'إرسال الإجابات واستلام الشهادة'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Comments Section Below Video (Saved in Firebase Firestore) */}
              <div className="mt-8 border-t border-[var(--theme-accent)]/20 pt-6">
                <div className="flex items-center gap-2 text-[var(--theme-accent-light)]">
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />
                  <h4 className="font-amiri text-xl font-bold">
                    التعليقات والمناقشة ({comments.length})
                  </h4>
                </div>

                {/* Add Comment Form */}
                {!googleUser ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-4">
                    <p className="text-xs leading-relaxed text-[var(--theme-text-muted)]">
                      سجّل دخولك (جوجل أو فيسبوك أو البريد الإلكتروني) لإضافة
                      تعليقك أو سؤالك أسفل الدرس (تُحفظ التعليقات في قاعدة
                      بيانات Firebase).
                    </p>
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl bg-[var(--theme-accent)] px-4 py-1.5 text-xs font-bold text-[var(--theme-accent-contrast)] hover:opacity-90"
                    >
                      <span>تسجيل الدخول</span>
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleCommentSubmit}
                    className="mt-4 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)] p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-3">
                      {!isFirebaseAdmin && !teacherToken ? (
                        <div className="sm:col-span-1">
                          <label
                            htmlFor="comment-author"
                            className="mb-1 block text-xs text-[var(--theme-text-muted)]"
                          >
                            اسم الطالب
                          </label>
                          <input
                            id="comment-author"
                            type="text"
                            value={authorName}
                            onChange={(e) => setAuthorName(e.target.value)}
                            placeholder="مثال: أحمد محمود"
                            maxLength={80}
                            className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3 py-2 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div className="sm:col-span-1">
                          <p className="mb-1 block text-xs text-[var(--theme-accent)]">
                            النشر بصفتك
                          </p>
                          <div className="rounded-xl border border-[var(--theme-accent)]/40 bg-[var(--theme-bg)] px-3 py-2 text-sm font-semibold text-[var(--theme-accent-light)]">
                            الأستاذ محمد المهر
                          </div>
                        </div>
                      )}

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="comment-text"
                          className="mb-1 block text-xs text-[var(--theme-text-muted)]"
                        >
                          تعليقك أو سؤالك حول الدرس
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="comment-text"
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="اكتب تعليقك هنا..."
                            maxLength={1000}
                            className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3 py-2 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={submittingComment}
                            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--theme-accent)] px-4 py-2 text-xs font-bold text-[var(--theme-accent-contrast)] whitespace-nowrap transition-opacity hover:opacity-90 disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>إرسال</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {commentError && (
                      <p className="mt-2 text-xs text-[var(--theme-danger)]">
                        {commentError}
                      </p>
                    )}
                  </form>
                )}

                {/* Comments List */}
                <div className="mt-5 space-y-3">
                  {commentsLoading ? (
                    <div className="space-y-2.5" aria-hidden="true">
                      <div className="animate-skeleton-shimmer h-16 w-full rounded-xl" />
                      <div className="animate-skeleton-shimmer h-16 w-full rounded-xl" />
                    </div>
                  ) : comments.length === 0 ? (
                    <p className="rounded-xl border border-[var(--theme-accent)]/15 bg-[var(--theme-surface)] p-4 text-center text-xs text-[var(--theme-text-muted)]">
                      لا توجد تعليقات على هذا الدرس بعد. كن أول من يشارك سؤاله
                      أو تعليقه.
                    </p>
                  ) : (
                    comments.map((comment) => {
                      const canDelete =
                        isFirebaseAdmin ||
                        (googleUser && comment.authorUid === googleUser.uid);
                      return (
                        <div
                          key={comment.id}
                          className={`rounded-xl border p-4 ${
                            comment.isTeacher
                              ? 'border-[var(--theme-accent)]/50 bg-[var(--theme-card)]'
                              : 'border-[var(--theme-accent)]/20 bg-[var(--theme-surface)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`font-bold ${
                                  comment.isTeacher
                                    ? 'text-[var(--theme-accent-light)]'
                                    : 'text-[var(--theme-text)]'
                                }`}
                              >
                                {comment.authorName}
                              </span>
                              {comment.isTeacher && (
                                <>
                                  <span
                                    aria-hidden="true"
                                    className="text-[var(--theme-accent)]"
                                  >
                                    ·
                                  </span>
                                  <span className="font-semibold text-[var(--theme-accent)]">
                                    رد الأستاذ
                                  </span>
                                </>
                              )}
                              <span
                                aria-hidden="true"
                                className="text-[var(--theme-text-muted)]"
                              >
                                ·
                              </span>
                              <span className="text-[var(--theme-text-muted)] tabular-nums">
                                {formatArabicDate(comment.createdAt)}
                              </span>
                            </div>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(comment.id)}
                                aria-label="حذف التعليق"
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--theme-danger)] hover:bg-black/20"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>حذف</span>
                              </button>
                            )}
                          </div>

                          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--theme-text)]">
                            {comment.content}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
