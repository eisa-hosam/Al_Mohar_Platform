import {Send, Star} from 'lucide-react';
import {type FormEvent, useState} from 'react';
import {
  AZHAR_GRADES,
  type AzharGradeId,
  type ReviewsSummary,
} from '../types';

interface ReviewsSectionProps {
  summary: ReviewsSummary;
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = studentName.trim();
    const trimmedComment = comment.trim();

    if (!trimmedName || !trimmedComment) {
      setError('يرجى كتابة اسمك وتعليقك على المنصة.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess(false);

    try {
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
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'تعذر حفظ التقييم.');
        return;
      }

      setStudentName('');
      setComment('');
      setRating(5);
      setSuccess(true);
      onReviewSubmitted();
    } catch {
      setError('حدث خطأ في الاتصال بالخادم.');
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
              <p className="text-xs font-semibold text-[#C8A24E]">
                آراء طلاب الأزهر الشريف
              </p>
              <h2 className="font-amiri mt-2 text-3xl font-bold text-[#F4EFE6] sm:text-4xl">
                تقييم المنصة
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#CFC7B7]">
                شارك تجربتك مع شروحات الأستاذ محمد المهر وساعد زملاءك من طلاب
                المعاهد الأزهرية.
              </p>
            </div>

            {/* Summary Card */}
            <div className="rounded-xl border border-[#C8A24E]/25 bg-[#0B261D] p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-amiri text-4xl font-bold text-[#E4CA88] tabular-nums">
                    {summary.averageRating.toFixed(1)}
                    <span className="text-lg font-normal text-[#CFC7B7]">
                      {' '}
                      / 5
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#CFC7B7] tabular-nums">
                    بناءً على {summary.totalCount} تقييم من الطلاب
                  </p>
                </div>

                <div className="flex items-center gap-1" aria-label={`متوسط التقييم ${summary.averageRating} من 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-5 w-5 ${
                        star <= Math.round(summary.averageRating)
                          ? 'fill-[#C8A24E] text-[#C8A24E]'
                          : 'text-[#C8A24E]/25'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-[#C8A24E]/15 pt-4">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = summary.distribution[star] || 0;
                  const pct =
                    summary.totalCount > 0
                      ? Math.round((count / summary.totalCount) * 100)
                      : 0;
                  return (
                    <div
                      key={star}
                      className="flex items-center gap-3 text-xs text-[#CFC7B7] tabular-nums"
                    >
                      <span className="w-12 shrink-0">{star} نجوم</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#061812]">
                        <div
                          className="h-full rounded-full bg-[#C8A24E]"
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
              className="rounded-xl border border-[#C8A24E]/25 bg-[#0B261D] p-6"
            >
              <h3 className="font-amiri text-xl font-bold text-[#F4EFE6]">
                أضف تقييمك للمنصة
              </h3>

              <div className="mt-4">
                <span className="mb-1.5 block text-xs text-[#CFC7B7]">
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
                      className="rounded p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-[#E4CA88]"
                    >
                      <Star
                        className={`h-7 w-7 ${
                          star <= displayedStars
                            ? 'fill-[#C8A24E] text-[#C8A24E]'
                            : 'text-[#C8A24E]/30'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="mr-2 text-xs font-semibold text-[#E4CA88] tabular-nums">
                    ({rating} / 5)
                  </span>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="rev-name"
                    className="mb-1 block text-xs text-[#CFC7B7]"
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
                    className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3 py-2 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rev-grade"
                    className="mb-1 block text-xs text-[#CFC7B7]"
                  >
                    الصف الأزهري
                  </label>
                  <select
                    id="rev-grade"
                    value={gradeId}
                    onChange={(e) => setGradeId(e.target.value as AzharGradeId)}
                    className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#C8A24E] focus:outline-none"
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
                  className="mb-1 block text-xs text-[#CFC7B7]"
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
                  className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3 py-2 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                />
              </div>

              {error && <p className="mt-2 text-xs text-[#F28B82]">{error}</p>}
              {success && (
                <p className="mt-2 text-xs text-[#E4CA88]">
                  شكراً لك! تم نشر تقييمك بنجاح.
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#C8A24E] px-5 py-2 text-sm font-bold text-[#061812] transition-colors hover:bg-[#E4CA88] disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'جارٍ النشر...' : 'نشر التقييم'}</span>
              </button>
            </form>
          </div>

          {/* Student Reviews List */}
          <div className="lg:col-span-7">
            <h3 className="font-amiri text-2xl font-bold text-[#F4EFE6]">
              تعليقات الطلاب ({summary.totalCount})
            </h3>

            <div className="mt-5 space-y-4">
              {summary.reviews.length === 0 ? (
                <div className="rounded-xl border border-[#C8A24E]/20 bg-[#0B261D]/60 p-10 text-center">
                  <p className="text-sm text-[#CFC7B7]">
                    لا توجد تقييمات منشورة بعد. كن أول طالب يقيّم منصة المهر.
                  </p>
                </div>
              ) : (
                summary.reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-xl border border-[#C8A24E]/20 bg-[#0B261D] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#F4EFE6]">
                          {rev.studentName}
                        </span>
                        <span aria-hidden="true" className="text-[#C8A24E]">
                          ·
                        </span>
                        <span className="text-[#C8A24E]">
                          {getGradeTitle(rev.gradeId)}
                        </span>
                        <span aria-hidden="true" className="text-[#8E897C]">
                          ·
                        </span>
                        <span className="text-[#B9B2A4] tabular-nums">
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
                                ? 'fill-[#C8A24E] text-[#C8A24E]'
                                : 'text-[#C8A24E]/25'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#E5DEC9]">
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
