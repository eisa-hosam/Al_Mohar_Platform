import {
  Film,
  MessageSquare,
  Play,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {type FormEvent, useEffect, useState} from 'react';
import {
  AZHAR_BRANCHES,
  AZHAR_GRADES,
  type AzharGradeId,
  type VideoComment,
  type VideoItem,
} from '../types';

interface VideosSectionProps {
  videos: VideoItem[];
  loading: boolean;
  selectedGrade: AzharGradeId | 'all';
  onChangeGrade: (grade: AzharGradeId | 'all') => void;
  teacherToken: string | null;
  onRefreshVideos: () => void;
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

export default function VideosSection({
  videos,
  loading,
  selectedGrade,
  onChangeGrade,
  teacherToken,
  onRefreshVideos,
}: VideosSectionProps) {
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const dynamicBranches = Array.from(
    new Set([...AZHAR_BRANCHES, ...videos.map((v) => v.branch)]),
  );

  const filteredVideos = videos.filter((v) => {
    if (selectedGrade !== 'all' && v.gradeId !== selectedGrade) return false;
    if (selectedBranch !== 'all' && v.branch !== selectedBranch) return false;
    return true;
  });

  useEffect(() => {
    if (!activeVideo) return;
    let cancelled = false;
    setCommentsLoading(true);
    setCommentError('');

    fetch(`/api/videos/${activeVideo.id}/comments`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setComments(Array.isArray(data.comments) ? data.comments : []);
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

    const trimmedContent = commentText.trim();
    const trimmedAuthor = teacherToken ? 'الأستاذ محمد المهر' : authorName.trim();

    if (!trimmedAuthor || !trimmedContent) {
      setCommentError('يرجى كتابة الاسم ونص التعليق.');
      return;
    }

    setSubmittingComment(true);
    setCommentError('');

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (teacherToken) {
        headers.Authorization = `Bearer ${teacherToken}`;
      }

      const res = await fetch(`/api/videos/${activeVideo.id}/comments`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          authorName: trimmedAuthor,
          content: trimmedContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCommentError(data.error || 'تعذر إضافة التعليق.');
        return;
      }

      setComments((prev) => [...prev, data.comment]);
      setCommentText('');
      onRefreshVideos();
    } catch {
      setCommentError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!teacherToken) return;
    try {
      const res = await fetch(`/api/admin/comments/${commentId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${teacherToken}`,
        },
      });
      if (res.ok) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
        onRefreshVideos();
      }
    } catch {
      // Ignore network failure
    }
  }

  return (
    <section
      id="videos"
      className="border-b border-[#C8A24E]/15 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#C8A24E]">
              مكتبة الشروحات المصورة
            </p>
            <h2 className="font-amiri mt-2 text-3xl font-bold text-[#F4EFE6] sm:text-4xl">
              الدروس والفيديوهات التعليمية
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#CFC7B7]">
              شاهد الدروس المرفوعة مباشرة من الأستاذ محمد المهر حسب الصف الأزهري
              والفرع، وشارك بأسئلتك وتعليقاتك أسفل كل فيديو.
            </p>
          </div>

          {/* Branch Filter */}
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="branch-filter" className="text-xs text-[#CFC7B7]">
              الفرع:
            </label>
            <select
              id="branch-filter"
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="min-h-[40px] rounded-lg border border-[#C8A24E]/25 bg-[#0B261D] px-3 py-2 text-xs font-medium text-[#F4EFE6] focus:border-[#C8A24E] focus:outline-none"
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
            className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedGrade === 'all'
                ? 'border-[#C8A24E] bg-[#C8A24E] text-[#061812]'
                : 'border-[#C8A24E]/20 bg-[#0B261D] text-[#D7D0C3] hover:border-[#C8A24E]/50 hover:text-[#F4EFE6]'
            }`}
          >
            كل الصفوف
          </button>
          {AZHAR_GRADES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onChangeGrade(g.id)}
              className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedGrade === g.id
                  ? 'border-[#C8A24E] bg-[#C8A24E] text-[#061812]'
                  : 'border-[#C8A24E]/20 bg-[#0B261D] text-[#D7D0C3] hover:border-[#C8A24E]/50 hover:text-[#F4EFE6]'
              }`}
            >
              {g.shortTitle}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="mt-10">
          {loading ? (
            <div className="rounded-xl border border-[#C8A24E]/20 bg-[#0B261D] p-12 text-center text-sm text-[#CFC7B7]">
              جارٍ تحميل مكتبة الدروس...
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="rounded-xl border border-[#C8A24E]/20 bg-[#0B261D]/70 p-10 text-center sm:p-14">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-[#C8A24E]/30 bg-[#061812] text-[#C8A24E]">
                <Film className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="font-amiri mt-4 text-2xl font-bold text-[#F4EFE6]">
                لا توجد فيديوهات مرفوعة في هذا القسم حالياً
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#CFC7B7]">
                قسم الدروس جاهز، وسيقوم الأستاذ محمد المهر برفع الشروحات
                المصورة قريباً بإذن الله لتبقى متاحة لطلاب الأزهر الشريف هنا.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredVideos.map((video) => (
                <article
                  key={video.id}
                  className="flex flex-col justify-between rounded-xl border border-[#C8A24E]/25 bg-[#0B261D] p-6 transition-colors hover:border-[#C8A24E]/60"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#C8A24E]">
                      <span>{getGradeTitle(video.gradeId)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{video.branch}</span>
                    </div>

                    <h3 className="font-amiri mt-3 text-2xl font-bold text-[#F4EFE6]">
                      {video.title}
                    </h3>

                    {video.description && (
                      <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#CFC7B7]">
                        {video.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#C8A24E]/15 pt-4">
                    <div className="flex items-center gap-3 text-xs text-[#B9B2A4] tabular-nums">
                      <span>{formatArabicDate(video.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{video.commentsCount} تعليق</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveVideo(video)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#C8A24E] px-4 py-2 text-xs font-bold text-[#061812] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E4CA88]"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>مشاهدة الدرس</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Video Player & Interactive Comments Modal */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
        >
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#C8A24E]/35 bg-[#071D16]">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#C8A24E]/20 px-5 py-4 sm:px-6">
              <div>
                <p className="text-xs text-[#C8A24E]">
                  {getGradeTitle(activeVideo.gradeId)} · {activeVideo.branch} ·{' '}
                  {formatArabicDate(activeVideo.createdAt)}
                </p>
                <h3
                  id="video-modal-title"
                  className="font-amiri mt-1 text-2xl font-bold text-[#F4EFE6]"
                >
                  {activeVideo.title}
                </h3>
              </div>

              <button
                type="button"
                aria-label="إغلاق مشغل الفيديو"
                onClick={() => setActiveVideo(null)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#C8A24E]/25 text-[#E4CA88] hover:bg-[#0F3025]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto p-5 sm:p-6">
              <div className="overflow-hidden rounded-xl border border-[#C8A24E]/25 bg-black">
                <video
                  key={activeVideo.id}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-video w-full bg-black"
                  src={activeVideo.streamUrl}
                />
              </div>

              {activeVideo.description && (
                <div className="mt-5 rounded-xl border border-[#C8A24E]/15 bg-[#0B261D] p-4">
                  <p className="text-xs font-semibold text-[#C8A24E]">
                    وصف الدرس
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#E5DEC9]">
                    {activeVideo.description}
                  </p>
                </div>
              )}

              {/* Comments Section Below Video */}
              <div className="mt-8 border-t border-[#C8A24E]/20 pt-6">
                <div className="flex items-center gap-2 text-[#E4CA88]">
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />
                  <h4 className="font-amiri text-xl font-bold">
                    التعليقات والمناقشة ({comments.length})
                  </h4>
                </div>

                {/* Add Comment Form */}
                <form
                  onSubmit={handleCommentSubmit}
                  className="mt-4 rounded-xl border border-[#C8A24E]/20 bg-[#0B261D] p-4"
                >
                  <div className="grid gap-3 sm:grid-cols-3">
                    {!teacherToken ? (
                      <div className="sm:col-span-1">
                        <label
                          htmlFor="comment-author"
                          className="mb-1 block text-xs text-[#CFC7B7]"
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
                          className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3 py-2 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <div className="sm:col-span-1">
                        <p className="mb-1 block text-xs text-[#C8A24E]">
                          النشر بصفتك
                        </p>
                        <div className="rounded-lg border border-[#C8A24E]/40 bg-[#061812] px-3 py-2 text-sm font-semibold text-[#E4CA88]">
                          الأستاذ محمد المهر
                        </div>
                      </div>
                    )}

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="comment-text"
                        className="mb-1 block text-xs text-[#CFC7B7]"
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
                          className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3 py-2 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={submittingComment}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#C8A24E] px-4 py-2 text-xs font-bold text-[#061812] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E4CA88] disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>إرسال</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {commentError && (
                    <p className="mt-2 text-xs text-[#F28B82]">{commentError}</p>
                  )}
                </form>

                {/* Comments List */}
                <div className="mt-5 space-y-3">
                  {commentsLoading ? (
                    <p className="text-xs text-[#B9B2A4]">
                      جارٍ تحميل التعليقات...
                    </p>
                  ) : comments.length === 0 ? (
                    <p className="rounded-lg border border-[#C8A24E]/15 bg-[#092119] p-4 text-center text-xs text-[#B9B2A4]">
                      لا توجد تعليقات على هذا الدرس بعد. كن أول من يشارك سؤاله
                      أو تعليقه.
                    </p>
                  ) : (
                    comments.map((comment) => (
                      <div
                        key={comment.id}
                        className={`rounded-xl border p-4 ${
                          comment.isTeacher
                            ? 'border-[#C8A24E]/50 bg-[#103629]'
                            : 'border-[#C8A24E]/15 bg-[#0B261D]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`font-bold ${
                                comment.isTeacher
                                  ? 'text-[#E4CA88]'
                                  : 'text-[#F4EFE6]'
                              }`}
                            >
                              {comment.authorName}
                            </span>
                            {comment.isTeacher && (
                              <>
                                <span aria-hidden="true" className="text-[#C8A24E]">
                                  ·
                                </span>
                                <span className="font-semibold text-[#C8A24E]">
                                  رد الأستاذ
                                </span>
                              </>
                            )}
                            <span aria-hidden="true" className="text-[#8E897C]">
                              ·
                            </span>
                            <span className="text-[#B9B2A4] tabular-nums">
                              {formatArabicDate(comment.createdAt)}
                            </span>
                          </div>

                          {teacherToken && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment.id)}
                              aria-label="حذف التعليق"
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[#F28B82] hover:bg-black/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          )}
                        </div>

                        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#E5DEC9]">
                          {comment.content}
                        </p>
                      </div>
                    ))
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
