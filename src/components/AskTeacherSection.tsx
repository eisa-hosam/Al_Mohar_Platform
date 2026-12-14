import {Copy, Check, Lock, Search, Send} from 'lucide-react';
import {type FormEvent, useCallback, useEffect, useState} from 'react';
import {AZHAR_GRADES, type AzharGradeId, type StudentInquiry} from '../types';

const STUDENT_KEY_STORAGE = 'almohr_student_inquiry_key_v1';

function getOrReadStudentKey(): string {
  try {
    return localStorage.getItem(STUDENT_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

function saveStudentKey(key: string): void {
  try {
    localStorage.setItem(STUDENT_KEY_STORAGE, key);
  } catch {
    // Ignore storage restriction
  }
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

export default function AskTeacherSection() {
  const [studentKey, setStudentKey] = useState<string>(() => getOrReadStudentKey());
  const [studentName, setStudentName] = useState('');
  const [gradeId, setGradeId] = useState<AzharGradeId>('prep-1');
  const [question, setQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successCode, setSuccessCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [myInquiries, setMyInquiries] = useState<StudentInquiry[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [trackingLookup, setTrackingLookup] = useState('');
  const [lookupError, setLookupError] = useState('');

  const fetchMyInquiries = useCallback(
    async (keyToUse: string, codeToLookup = '') => {
      if (!keyToUse && !codeToLookup) {
        setMyInquiries([]);
        return;
      }

      setLoadingInquiries(true);
      setLookupError('');
      try {
        const params = new URLSearchParams();
        if (codeToLookup.trim()) {
          params.set('trackingCode', codeToLookup.trim().toUpperCase());
        }
        const query = params.toString();
        const url = query ? `/api/inquiries?${query}` : '/api/inquiries';

        const res = await fetch(url, {
          headers: keyToUse ? {'X-Student-Key': keyToUse} : {},
        });
        const data = await res.json();
        const list = Array.isArray(data.inquiries) ? data.inquiries : [];
        setMyInquiries(list);
        if (codeToLookup && list.length === 0) {
          setLookupError('لم يُعثر على استفسار مطابق لهذا الكود السري.');
        }
      } catch {
        setLookupError('تعذر جلب الاستفسارات حالياً.');
      } finally {
        setLoadingInquiries(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (studentKey) {
      fetchMyInquiries(studentKey);
    }
  }, [studentKey, fetchMyInquiries]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = studentName.trim();
    const trimmedQuestion = question.trim();

    if (!trimmedName || !trimmedQuestion) {
      setFormError('يرجى كتابة اسمك واختيار الصف وكتابة سؤالك للأستاذ.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setSuccessCode('');

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (studentKey) {
        headers['X-Student-Key'] = studentKey;
      }

      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          studentName: trimmedName,
          gradeId,
          question: trimmedQuestion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'تعذر إرسال الاستفسار.');
        return;
      }

      if (data.studentKey && data.studentKey !== studentKey) {
        saveStudentKey(data.studentKey);
        setStudentKey(data.studentKey);
      }

      setSuccessCode(data.inquiry.trackingCode);
      setQuestion('');
      setMyInquiries((prev) => [data.inquiry, ...prev]);
    } catch {
      setFormError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyCode() {
    if (!successCode) return;
    navigator.clipboard?.writeText(successCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  function handleLookup(e: FormEvent) {
    e.preventDefault();
    fetchMyInquiries(studentKey, trackingLookup);
  }

  return (
    <section
      id="ask-teacher"
      className="border-b border-[#C8A24E]/15 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8A24E]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>استفسارات سرية خاصة بكل طالب</span>
          </p>
          <h2 className="font-amiri mt-2 text-3xl font-bold text-[#F4EFE6] sm:text-4xl">
            اسأل المستر محمد المهر
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#CFC7B7]">
            أرسل سؤالك أو استفسارك المنهجي بسرية تامة؛ لا يظهر سؤالك ولا رد
            الأستاذ عليه لأي طالب آخر، وتصل جميع الأسئلة للأستاذ محمد المهر
            مباشرةً في لوحة التحكم للرد عليها.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Submit Inquiry Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-[#C8A24E]/25 bg-[#0B261D] p-6 sm:p-7 lg:col-span-5"
          >
            <h3 className="font-amiri text-2xl font-bold text-[#F4EFE6]">
              إرسال استفسار جديد
            </h3>
            <p className="mt-1 text-xs text-[#B9B2A4]">
              يُحفظ سؤالك في متصفحك مع كود متابعة سري خاص بك.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="inq-name"
                  className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
                >
                  اسم الطالب
                </label>
                <input
                  id="inq-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="اكتب اسمك الثلاثي"
                  maxLength={80}
                  className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2.5 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="inq-grade"
                  className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
                >
                  الصف الأزهري
                </label>
                <select
                  id="inq-grade"
                  value={gradeId}
                  onChange={(e) => setGradeId(e.target.value as AzharGradeId)}
                  className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2.5 text-sm text-[#F4EFE6] focus:border-[#C8A24E] focus:outline-none"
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
                  htmlFor="inq-question"
                  className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
                >
                  نص السؤال أو الاستفسار
                </label>
                <textarea
                  id="inq-question"
                  rows={4}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="اكتب سؤالك في النحو أو الصرف أو البلاغة أو أي فرع أزهري..."
                  maxLength={2000}
                  className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2.5 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
                />
              </div>

              {formError && (
                <p className="text-xs text-[#F28B82]">{formError}</p>
              )}

              {successCode && (
                <div className="rounded-lg border border-[#C8A24E]/45 bg-[#103629] p-3.5 text-xs text-[#E5DEC9]">
                  <p className="font-semibold text-[#E4CA88]">
                    تم إرسال استفسارك بسرية تامة للأستاذ محمد المهر.
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span>
                      كود المتابعة السري:{' '}
                      <strong className="font-mono text-[#F4EFE6]" dir="ltr">
                        {successCode}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1 rounded border border-[#C8A24E]/35 px-2 py-1 text-[11px] text-[#E4CA88] hover:bg-[#061812]"
                    >
                      {copiedCode ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedCode ? 'تم النسخ' : 'نسخ الكود'}</span>
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#C8A24E] px-5 py-2.5 text-sm font-bold text-[#061812] transition-colors hover:bg-[#E4CA88] disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'جارٍ الإرسال...' : 'إرسال الاستفسار السري'}</span>
              </button>
            </div>
          </form>

          {/* Private Inquiries & Replies */}
          <div className="rounded-xl border border-[#C8A24E]/20 bg-[#092119] p-6 sm:p-7 lg:col-span-7">
            <div className="flex flex-col gap-4 border-b border-[#C8A24E]/15 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-amiri text-2xl font-bold text-[#F4EFE6]">
                  استفساراتي الخاصة ورد الأستاذ
                </h3>
                <p className="mt-1 text-xs text-[#B9B2A4]">
                  تظهر هنا استفساراتك أنت فقط دون غيرك.
                </p>
              </div>

              <form onSubmit={handleLookup} className="flex items-center gap-2">
                <input
                  type="text"
                  value={trackingLookup}
                  onChange={(e) => setTrackingLookup(e.target.value)}
                  placeholder="كود المتابعة (إن كنت من جهاز آخر)"
                  dir="ltr"
                  className="w-44 rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3 py-2 text-xs text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none sm:w-52"
                />
                <button
                  type="submit"
                  aria-label="بحث بكود المتابعة"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#C8A24E]/40 bg-[#0B261D] px-3 py-1.5 text-xs font-semibold text-[#E4CA88] hover:bg-[#103629]"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>عرض</span>
                </button>
              </form>
            </div>

            {lookupError && (
              <p className="mt-3 text-xs text-[#F28B82]">{lookupError}</p>
            )}

            <div className="mt-5 space-y-4">
              {loadingInquiries ? (
                <p className="py-8 text-center text-sm text-[#B9B2A4]">
                  جارٍ تحميل استفساراتك...
                </p>
              ) : myInquiries.length === 0 ? (
                <div className="rounded-xl border border-[#C8A24E]/15 bg-[#0B261D]/60 p-8 text-center">
                  <p className="text-sm text-[#CFC7B7]">
                    لم ترسل أي استفسارات من هذا المتصفح بعد.
                  </p>
                  <p className="mt-1 text-xs text-[#B9B2A4]">
                    يمكنك إرسال سؤالك الآن أو إدخال كود المتابعة السري أعلاه
                    لمراجعة رد الأستاذ.
                  </p>
                </div>
              ) : (
                myInquiries.map((inq) => (
                  <article
                    key={inq.id}
                    className="rounded-xl border border-[#C8A24E]/20 bg-[#0B261D] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B9B2A4]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#E4CA88]">
                          {inq.studentName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getGradeTitle(inq.gradeId)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatArabicDate(inq.createdAt)}
                        </span>
                      </div>

                      <span className="font-mono text-[11px] text-[#C8A24E]" dir="ltr">
                        {inq.trackingCode}
                      </span>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#F4EFE6]">
                      {inq.question}
                    </p>

                    <div className="mt-4 border-t border-[#C8A24E]/15 pt-3.5">
                      {inq.teacherReply ? (
                        <div className="rounded-lg border border-[#C8A24E]/35 bg-[#103629] p-3.5">
                          <div className="flex items-center justify-between text-xs text-[#E4CA88]">
                            <span className="font-bold">
                              رد الأستاذ محمد المهر
                            </span>
                            {inq.repliedAt && (
                              <span className="text-[#CFC7B7] tabular-nums">
                                {formatArabicDate(inq.repliedAt)}
                              </span>
                            )}
                          </div>
                          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#F4EFE6]">
                            {inq.teacherReply}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs font-medium text-[#C8A24E]">
                          الحالة: بانتظار رد الأستاذ محمد المهر
                        </p>
                      )}
                    </div>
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
