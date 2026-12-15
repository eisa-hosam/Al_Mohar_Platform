import {OFFICIAL_PLATFORM_URL} from '../types';

interface PrintableCredentialSheetProps {
  teacherName: string;
  passwordToPrint: string;
}

export default function PrintableCredentialSheet({
  teacherName,
  passwordToPrint,
}: PrintableCredentialSheetProps) {
  const printedDate = new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (
    <div
      id="print-credential-sheet"
      className="print-only-sheet mx-auto max-w-2xl bg-white p-8 text-black"
      dir="rtl"
    >
      <div className="rounded-2xl border-2 border-[#0B261D] p-8">
        <div className="flex items-center justify-between border-b-2 border-[#C8A24E] pb-6">
          <div>
            <p className="text-xs font-bold tracking-wide text-[#0B261D]">
              بيانات دخول لوحة التحكم — نسخة رسمية للطباعة
            </p>
            <h1 className="font-amiri mt-1 text-3xl font-bold text-[#061812]">
              منصة المهر التعليمية
            </h1>
            <p className="mt-1 text-sm text-[#3A4A43]">
              مخصّصة لطلاب الأزهر الشريف · المرحلتان الإعدادية والثانوية
            </p>
          </div>

          <img
            src="/assets/almohr-logo.png"
            alt="شعار منصة المهر"
            className="h-16 w-auto object-contain"
          />
        </div>

        <div className="mt-8 space-y-5">
          <div className="rounded-xl border border-[#C8A24E]/60 bg-[#FAF7F0] p-5">
            <p className="text-xs font-semibold text-[#555]">
              اسم الدخول (الأستاذ):
            </p>
            <p className="font-amiri mt-1.5 text-2xl font-bold text-[#061812]">
              {teacherName}
            </p>
          </div>

          <div className="rounded-xl border border-[#C8A24E]/60 bg-[#FAF7F0] p-5">
            <p className="text-xs font-semibold text-[#555]">كلمة المرور:</p>
            <p
              className="mt-1.5 font-mono text-2xl font-bold tracking-wider text-[#061812]"
              dir="ltr"
            >
              {passwordToPrint || 'لم تُكتب كلمة المرور'}
            </p>
          </div>

          <div className="rounded-xl border border-[#0B261D]/25 bg-[#F3EFE4] p-4">
            <p className="text-xs font-semibold text-[#4A5D54]">
              رابط المنصة الرسمي:
            </p>
            <p
              className="mt-1 font-mono text-sm font-bold text-[#0B261D]"
              dir="ltr"
            >
              {OFFICIAL_PLATFORM_URL}
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-gray-300 pt-5 text-xs leading-relaxed text-[#444]">
          <p className="font-bold text-[#061812]">
            ملاحظة هامة للأستاذ {teacherName}:
          </p>
          <p className="mt-1">
            هذه الورقة خاصة وسرية؛ يُرجى الاحتفاظ بها في مكان آمن للرجوع إليها عند
            نسيان كلمة المرور، وعدم مشاركتها مع أي شخص آخر.
          </p>
          <p className="mt-3 text-[11px] text-[#666] tabular-nums">
            تاريخ الطباعة: {printedDate}
          </p>
        </div>
      </div>
    </div>
  );
}
