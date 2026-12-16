import {ArrowLeft, CheckCircle2} from 'lucide-react';
import {type CSSProperties, useState} from 'react';
import {
  AZHAR_GRADES,
  type AzharGradeId,
  type AzharStage,
  type VideoItem,
  type VideoProgressRecord,
} from '../types';

interface GradesSectionProps {
  selectedGrade: AzharGradeId | 'all';
  onSelectGrade: (gradeId: AzharGradeId) => void;
  videos: VideoItem[];
  progressMap: Record<string, VideoProgressRecord>;
}

export default function GradesSection({
  selectedGrade,
  onSelectGrade,
  videos,
  progressMap,
}: GradesSectionProps) {
  const [stageFilter, setStageFilter] = useState<'all' | AzharStage>('all');

  const visibleGrades =
    stageFilter === 'all'
      ? AZHAR_GRADES
      : AZHAR_GRADES.filter((g) => g.stage === stageFilter);

  const countByGrade = new Map<AzharGradeId, number>();
  const completedByGrade = new Map<AzharGradeId, number>();
  for (const v of videos) {
    countByGrade.set(v.gradeId, (countByGrade.get(v.gradeId) || 0) + 1);
    if (progressMap[v.id]?.completed) {
      completedByGrade.set(
        v.gradeId,
        (completedByGrade.get(v.gradeId) || 0) + 1,
      );
    }
  }

  return (
    <section
      id="grades"
      className="border-b border-[var(--theme-accent)]/15 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-[var(--theme-accent)]" />
              <p className="text-xs font-semibold text-[var(--theme-accent)]">
                طلاب الأزهر الشريف فقط · المرحلة الإعدادية والمرحلة الثانوية
              </p>
            </div>
            <h2 className="font-amiri mt-2.5 text-3xl font-bold text-[var(--theme-text)] sm:text-4xl">
              الصفوف الأزهرية الستة
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--theme-text-muted)]">
              اختر صفّك الأزهري للانتقال مباشرة إلى دروسه وشروحاته المصورة. هذه
              الصفوف مخصّصة لطلاب المعاهد الأزهرية دون التعليم العام.
            </p>
          </div>

          {/* Interactive Stage Segmented Filter */}
          <div
            role="group"
            aria-label="تصفية حسب المرحلة الأزهرية"
            className="inline-flex items-center gap-1 self-start rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-1"
          >
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                stageFilter === 'all'
                  ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              جميع الصفوف
            </button>
            <button
              type="button"
              onClick={() => setStageFilter('preparatory')}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                stageFilter === 'preparatory'
                  ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              الإعدادية الأزهرية
            </button>
            <button
              type="button"
              onClick={() => setStageFilter('secondary')}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                stageFilter === 'secondary'
                  ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              الثانوية الأزهرية
            </button>
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleGrades.map((grade, idx) => {
            const isSelected = selectedGrade === grade.id;
            const lessonCount = countByGrade.get(grade.id) || 0;
            const doneCount = completedByGrade.get(grade.id) || 0;
            const gradePct =
              lessonCount > 0
                ? Math.round((doneCount / lessonCount) * 100)
                : 0;

            return (
              <button
                key={`${stageFilter}-${grade.id}`}
                type="button"
                onClick={() => onSelectGrade(grade.id)}
                style={{'--stagger-i': idx} as CSSProperties}
                className={`animate-card-reveal group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 text-right transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-accent-light)] ${
                  isSelected
                    ? 'border-[var(--theme-accent)] bg-[var(--theme-card)] shadow-lg'
                    : 'border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] hover:-translate-y-1 hover:border-[var(--theme-accent)]/60 hover:bg-[var(--theme-card)] hover:shadow-md'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="azhar-lattice-strip absolute inset-x-0 top-0 h-[2px] opacity-70"
                />

                <div>
                  <div className="flex items-center justify-between gap-3 text-xs text-[var(--theme-accent)]">
                    <span className="font-medium">{grade.stageLabel}</span>
                    <span className="font-amiri text-lg font-bold tabular-nums">
                      {grade.orderLabel}
                    </span>
                  </div>

                  <h3 className="font-amiri mt-3 text-2xl font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent-light)]">
                    {grade.title}
                  </h3>

                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--theme-text-muted)]">
                    {grade.description}
                  </p>
                </div>

                <div className="mt-6 space-y-2.5 border-t border-[var(--theme-accent)]/15 pt-4 text-xs">
                  {lessonCount > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          {doneCount > 0 && (
                            <CheckCircle2
                              className="h-3.5 w-3.5 text-emerald-600"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            أتممت {doneCount} من {lessonCount} درس
                          </span>
                        </span>
                        <span className="font-bold text-[var(--theme-accent)]">
                          {gradePct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--theme-bg-secondary)]">
                        <div
                          className="h-full rounded-full bg-[var(--theme-accent)] transition-all duration-300"
                          style={{width: `${gradePct}%`}}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-[var(--theme-text-muted)] tabular-nums">
                      الدروس المتاحة: {lessonCount}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--theme-accent-light)]">
                      <span>عرض الدروس</span>
                      <ArrowLeft
                        className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
