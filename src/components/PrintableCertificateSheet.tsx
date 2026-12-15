import {AZHAR_GRADES, type StudentCertificate} from '../types';

interface PrintableCertificateSheetProps {
  certificate: StudentCertificate;
}

export default function PrintableCertificateSheet({
  certificate,
}: PrintableCertificateSheetProps) {
  const gradeTitle =
    AZHAR_GRADES.find((g) => g.id === certificate.gradeId)?.title || '';
  const formattedDate = (() => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(certificate.issuedAt));
    } catch {
      return '';
    }
  })();

  return (
    <div
      id="print-certificate-sheet"
      className="print-only-sheet mx-auto max-w-3xl bg-white p-6 text-black"
      dir="rtl"
    >
      <div className="rounded-2xl border-4 border-[#0B261D] p-2">
        <div className="rounded-xl border-2 border-[#C8A24E] bg-[#FFFDF8] px-8 py-9 text-center">
          {/* Header */}
          <div className="flex flex-col items-center justify-center border-b-2 border-[#C8A24E]/50 pb-6">
            <img
              src="/assets/almohr-logo.png"
              alt="شعار منصة المهر"
              className="h-16 w-auto object-contain"
            />
            <p className="mt-3 text-xs font-bold tracking-wider text-[#0B261D]">
              منصة المهر التعليمية · لطلاب الأزهر الشريف
            </p>
            <h1 className="font-amiri mt-2 text-4xl font-bold text-[#061812]">
              شهادة تقدير وتفوّق
            </h1>
          </div>

          {/* Body */}
          <div className="mt-8 space-y-5">
            <p className="text-base font-medium text-[#2C3E35]">
              تتشرف منصة المهر التعليمية بإشراف الأستاذ محمد المهر بمنح هذه
              الشهادة للطالب / الطالبة:
            </p>

            <div className="mx-auto max-w-lg rounded-xl border border-[#C8A24E] bg-[#FAF4E4] px-6 py-4">
              <p className="font-amiri text-3xl font-bold text-[#061812]">
                {certificate.studentName}
              </p>
            </div>

            <p className="mx-auto max-w-xl text-base leading-relaxed text-[#1E2F27]">
              وذلك لتفوّقه واجتيازه بنجاح سؤال التقييم الخاص بدرس:
              <br />
              <strong className="font-amiri text-xl text-[#0B261D]">
                «{certificate.videoTitle}»
              </strong>
              <br />
              <span className="text-sm text-[#495B52]">
                {gradeTitle} · فرع {certificate.branch}
              </span>
            </p>

            <p className="font-amiri text-lg font-bold text-[#8B6B1E]">
              سائلين المولى عز وجل له دوام التوفيق والسداد في طلب العلم بالأزهر
              الشريف
            </p>
          </div>

          {/* Footer / Signatures */}
          <div className="mt-10 grid grid-cols-3 items-end gap-4 border-t border-[#C8A24E]/50 pt-6 text-xs text-[#3A4A43]">
            <div className="text-right">
              <p className="font-semibold text-[#061812]">رقم الشهادة</p>
              <p className="mt-1 font-mono font-bold text-[#0B261D]" dir="ltr">
                {certificate.certificateCode}
              </p>
            </div>

            <div className="text-center">
              <p className="font-semibold text-[#061812]">تاريخ المنح</p>
              <p className="mt-1 tabular-nums">{formattedDate}</p>
            </div>

            <div className="text-left">
              <p className="font-semibold text-[#061812]">المشرف على المنصة</p>
              <p className="font-amiri mt-1 text-lg font-bold text-[#0B261D]">
                أ. محمد المهر
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
