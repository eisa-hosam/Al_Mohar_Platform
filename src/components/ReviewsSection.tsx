import {Check, Send, Star} from 'lucide-react';
import {type CSSProperties, type FormEvent, useEffect, useState} from 'react';
import {addReviewToFirestore} from '../firebase';
import {
  AZHAR_GRADES,
  type AzharGradeId,
  type GoogleUserInfo,
  type ReviewsSummary,
} from '../types';

interface ReviewsSectionProps {
  summary: ReviewsSummary;
  googleUser: GoogleUserInfo | null;
  onGoogleSignIn: () => Promise<void>;
  onReviewSubmitted: () => void;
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

export default function ReviewsSection({
  summary,
  googleUser,
  onGoogleSignIn,
  onReviewSubmitted,
}: ReviewsSectionProps) {
  const [studentName, setStudentName] = useState('');
  const [gradeId, setGradeId] = useState<AzharGradeId>('sec-3');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (googleUser?.displayName) {
      setStudentName((prev) => prev || googleUser.displayName);
    }
  }, [googleUser]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!googleUser) {
      setError('يرجى تسجيل الدخول أولاً لإضافة تقييمك.');
      return;
    }

    const trimmedName = studentName.trim() || googleUser.displayName;
    const trimmedComment = comment.trim();

    if (!trimmedName || !trimmedComment) {
      setError('يرجى كتابة اسمك وتعليقك على المنصة.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess(false);

    try {
      if (googleUser.providerId === 'platform-email') {
        const res = await fetch('/api/reviews', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            studentName: trimmedName,
            gradeId,
            rating,
            comment: trimmedComment,
          }),
        });
        if (!res.ok) {
          throw new Error('Failed to save review');
        }
      } else {
        await addReviewToFirestore({
          authorUid: googleUser.uid,
          studentName: trimmedName,
          gradeId,
          rating,
          comment: trimmedComment,
        });
      }

      setComment('');
      setRating(5);
      setSuccess(true);
      onReviewSubmitted();
    } catch {
      setError('تعذر حفظ التقييم في قاعدة البيانات.');
    } finally {
      setSubmitting(false);
    }
  }

  const displayedStars = hoverRating || rating;

  return (
    <section id="reviews" className="py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Summary & Rating Form */}
          <div className="space-y-6 lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-[var(--theme-accent)]" />
                <p className="text-xs font-semibold text-[var(--theme-accent)]">
                  آراء طلاب الأزهر الشريف
                </p>
              </div>
              <h2 className="font-amiri mt-2.5 text-3xl font-bold text-[var(--theme-text)] sm:text-4xl">
                تقييم المنصة
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--theme-text-muted)]">
                شارك تجربتك مع شروحات الأستاذ محمد المهر وساعد زملاءك من طلاب
                المعاهد الأزهرية.
              </p>
            </div>

            {/* Summary Card */}
            <div className="rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-amiri text-4xl font-bold text-[var(--theme-accent-light)] tabular-nums">
                    {summary.averageRating.toFixed(1)}
                    <span className="text-lg font-normal text-[var(--theme-text-muted)]">
                      {' '}
                      / 5
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--theme-text-muted)] tabular-nums">
                    بناءً على {summary.totalCount} تقييم من الطلاب
                  </p>
                </div>

                <div
                  className="flex items-center gap-1"
                  aria-label={`متوسط التقييم ${summary.averageRating} من 5`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-5 w-5 ${
                        star <= Math.round(summary.averageRating)
                          ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                          : 'text-[var(--theme-accent)]/25'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-[var(--theme-accent)]/15 pt-4">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = summary.distribution[star] || 0;
                  const pct =
                    summary.totalCount > 0
                      ? Math.round((count / summary.totalCount) * 100)
                      : 0;
                  return (
                    <div
                      key={star}
                      className="flex items-center gap-3 text-xs text-[var(--theme-text-muted)] tabular-nums"
                    >
                      <span className="w-12 shrink-0">{star} نجوم</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--theme-bg)]">
                        <div
                          className="h-full rounded-full bg-[var(--theme-accent)] transition-all duration-700 ease-out"
                          style={{width: `${pct}%`}}
                        />
                      </div>
                      <span className="w-8 text-left">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Submit Review Form */}
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] p-6"
            >
              <h3 className="font-amiri text-xl font-bold text-[var(--theme-text)]">
                أضف تقييمك للمنصة
              </h3>

              {!googleUser ? (
                <div className="mt-4 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-bg)] p-4 text-center">
                  <p className="text-xs leading-relaxed text-[var(--theme-text-muted)]">
                    سجّل دخولك (جوجل أو فيسبوك أو البريد الإلكتروني) لإضافة
                    تقييمك ومساعدة زملائك.
                  </p>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    className="mt-3 inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-[var(--theme-accent)] px-4 py-1.5 text-xs font-bold text-[var(--theme-accent-contrast)] hover:opacity-90"
                  >
                    <span>تسجيل الدخول الآن</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="mt-4">
                    <span className="mb-1.5 block text-xs text-[var(--theme-text-muted)]">
                      التقييم بالنجوم
                    </span>
                    <div
                      className="flex items-center gap-1.5"
                      onMouseLeave={() => setHoverRating(0)}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`${star} نجوم`}
                          onMouseEnter={() => setHoverRating(star)}
                          onClick={() => setRating(star)}
                          className="rounded p-1 transition-transform duration-150 hover:scale-120 active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--theme-accent-light)]"
                        >
                          <Star
                            className={`h-7 w-7 ${
                              star <= displayedStars
                                ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                : 'text-[var(--theme-accent)]/30'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="mr-2 text-xs font-semibold text-[var(--theme-accent-light)] tabular-nums">
                        ({rating} / 5)
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="rev-name"
                        className="mb-1 block text-xs text-[var(--theme-text-muted)]"
                      >
                        اسم الطالب
                      </label>
                      <input
                        id="rev-name"
                        type="text"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="اكتب اسمك"
                        maxLength={80}
                        className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3 py-2 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="rev-grade"
                        className="mb-1 block text-xs text-[var(--theme-text-muted)]"
                      >
                        الصف الأزهري
                      </label>
                      <select
                        id="rev-grade"
                        value={gradeId}
                        onChange={(e) => setGradeId(e.target.value as AzharGradeId)}
                        className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3 py-2 text-sm text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
                      >
                        {AZHAR_GRADES.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.shortTitle}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3">
                    <label
                      htmlFor="rev-comment"
                      className="mb-1 block text-xs text-[var(--theme-text-muted)]"
                    >
                      تعليقك عن المنصة
                    </label>
                    <textarea
                      id="rev-comment"
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="اكتب رأيك في الشرح والاستفادة..."
                      maxLength={1000}
                      className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3 py-2 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                    />
                  </div>

                  {error && (
                    <p className="mt-2 text-xs text-[var(--theme-danger)]">
                      {error}
                    </p>
                  )}
                  {success && (
                    <p className="animate-pop-in mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent-light)]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>شكراً لك! تم نشر تقييمك وحفظه بنجاح.</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--theme-accent)] px-5 py-2 text-sm font-bold text-[var(--theme-accent-contrast)] transition-all duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
                  >
                    {success && !submitting ? (
                      <Check className="animate-pop-in h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{submitting ? 'جارٍ النشر...' : 'نشر التقييم'}</span>
                  </button>
                </>
              )}
            </form>
          </div>

          {/* Student Reviews List */}
          <div className="lg:col-span-7">
            <h3 className="font-amiri text-2xl font-bold text-[var(--theme-text)]">
              تعليقات الطلاب ({summary.totalCount})
            </h3>

            <div className="mt-5 space-y-4">
              {summary.reviews.length === 0 ? (
                <div className="rounded-2xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)]/70 p-10 text-center">
                  <p className="text-sm text-[var(--theme-text-muted)]">
                    لا توجد تقييمات منشورة بعد. كن أول طالب يقيّم منصة المهر.
                  </p>
                </div>
              ) : (
                summary.reviews.map((rev, idx) => (
                  <article
                    key={rev.id}
                    style={{'--stagger-i': Math.min(idx, 6)} as CSSProperties}
                    className="animate-card-reveal rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--theme-accent)]/45"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[var(--theme-text)]">
                          {rev.studentName}
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-[var(--theme-accent)]"
                        >
                          ·
                        </span>
                        <span className="text-[var(--theme-accent)]">
                          {getGradeTitle(rev.gradeId)}
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-[var(--theme-text-muted)]"
                        >
                          ·
                        </span>
                        <span className="text-[var(--theme-text-muted)] tabular-nums">
                          {formatArabicDate(rev.createdAt)}
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`تقييم ${rev.rating} من 5`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-4 w-4 ${
                              star <= rev.rating
                                ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                : 'text-[var(--theme-accent)]/25'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[var(--theme-text)]">
                      {rev.comment}
                    </p>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
