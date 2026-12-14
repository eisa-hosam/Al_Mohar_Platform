import {ArrowLeft} from 'lucide-react';
import {useState} from 'react';
import {
  AZHAR_GRADES,
  type AzharGradeId,
  type AzharStage,
  type VideoItem,
} from '../types';

interface GradesSectionProps {
  selectedGrade: AzharGradeId | 'all';
  onSelectGrade: (gradeId: AzharGradeId) => void;
  videos: VideoItem[];
}

export default function GradesSection({
  selectedGrade,
  onSelectGrade,
  videos,
}: GradesSectionProps) {
  const [stageFilter, setStageFilter] = useState<'all' | AzharStage>('all');

  const visibleGrades =
    stageFilter === 'all'
      ? AZHAR_GRADES
      : AZHAR_GRADES.filter((g) => g.stage === stageFilter);

  const countByGrade = new Map<AzharGradeId, number>();
  for (const v of videos) {
    countByGrade.set(v.gradeId, (countByGrade.get(v.gradeId) || 0) + 1);
  }

  return (
    <section
      id="grades"
      className="border-b border-[#C8A24E]/15 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#C8A24E]">
              طلاب الأزهر الشريف فقط · المرحلة الإعدادية والمرحلة الثانوية
            </p>
            <h2 className="font-amiri mt-2 text-3xl font-bold text-[#F4EFE6] sm:text-4xl">
              الصفوف الأزهرية الستة
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#CFC7B7]">
              اختر صفّك الأزهري للانتقال مباشرة إلى دروسه وشروحاته المصورة. هذه
              الصفوف مخصّصة لطلاب المعاهد الأزهرية دون التعليم العام.
            </p>
          </div>

          {/* Interactive Stage Segmented Filter */}
          <div
            role="group"
            aria-label="تصفية حسب المرحلة الأزهرية"
            className="inline-flex items-center gap-1 self-start rounded-lg border border-[#C8A24E]/20 bg-[#0B261D] p-1"
          >
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                stageFilter === 'all'
                  ? 'bg-[#C8A24E] text-[#061812]'
                  : 'text-[#D7D0C3] hover:text-[#F4EFE6]'
              }`}
            >
              جميع الصفوف
            </button>
            <button
              type="button"
              onClick={() => setStageFilter('preparatory')}
              className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                stageFilter === 'preparatory'
                  ? 'bg-[#C8A24E] text-[#061812]'
                  : 'text-[#D7D0C3] hover:text-[#F4EFE6]'
              }`}
            >
              الإعدادية الأزهرية
            </button>
            <button
              type="button"
              onClick={() => setStageFilter('secondary')}
              className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                stageFilter === 'secondary'
                  ? 'bg-[#C8A24E] text-[#061812]'
                  : 'text-[#D7D0C3] hover:text-[#F4EFE6]'
              }`}
            >
              الثانوية الأزهرية
            </button>
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleGrades.map((grade) => {
            const isSelected = selectedGrade === grade.id;
            const lessonCount = countByGrade.get(grade.id) || 0;

            return (
              <button
                key={grade.id}
                type="button"
                onClick={() => onSelectGrade(grade.id)}
                className={`group flex flex-col justify-between rounded-xl border p-6 text-right transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E4CA88] ${
                  isSelected
                    ? 'border-[#C8A24E] bg-[#123A2C]'
                    : 'border-[#C8A24E]/20 bg-[#0B261D] hover:-translate-y-0.5 hover:border-[#C8A24E]/60 hover:bg-[#0F3025]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs text-[#C8A24E]">
                    <span>{grade.stageLabel}</span>
                    <span className="font-amiri text-base font-bold tabular-nums">
                      {grade.orderLabel}
                    </span>
                  </div>

                  <h3 className="font-amiri mt-3 text-2xl font-bold text-[#F4EFE6] group-hover:text-[#E4CA88]">
                    {grade.title}
                  </h3>

                  <p className="mt-2.5 text-sm leading-relaxed text-[#CFC7B7]">
                    {grade.description}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[#C8A24E]/15 pt-4 text-xs">
                  <span className="text-[#D7D0C3] tabular-nums">
                    الدروس المتاحة: {lessonCount}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#E4CA88]">
                    <span>عرض الدروس</span>
                    <ArrowLeft
                      className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
