import {ArrowDownLeft, BookOpen, ExternalLink} from 'lucide-react';
import {useState} from 'react';

interface HeroSectionProps {
  facebookUrl: string;
}

export default function HeroSection({facebookUrl}: HeroSectionProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b border-[#C8A24E]/15 py-14 sm:py-20"
    >
      {/* Subtle Azhari geometric ornament */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        className="pointer-events-none absolute -top-28 -left-28 h-[420px] w-[420px] text-[#C8A24E]/[0.05]"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1.2">
          <polygon points="300,30 570,300 300,570 30,300" />
          <polygon points="300,80 520,300 300,520 80,300" />
          <rect x="110" y="110" width="380" height="380" />
          <rect
            x="110"
            y="110"
            width="380"
            height="380"
            transform="rotate(45 300 300)"
          />
          <circle cx="300" cy="300" r="140" />
        </g>
      </svg>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          {/* Primary Editorial Statement */}
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="mb-4 text-sm font-semibold tracking-wide text-[#C8A24E]">
              مخصّصة لطلاب الأزهر الشريف فقط · المرحلتان الإعدادية والثانوية الأزهرية
            </p>

            <h1 className="font-amiri text-[clamp(2.25rem,4.4vw,3.75rem)] leading-[1.2] font-bold text-[#F4EFE6] [text-wrap:balance]">
              منصة المهر التعليمية للأستاذ محمد المهر
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#D7D0C3] sm:text-lg">
              منصة أزهرية متكاملة لشرح مناهج اللغة العربية والعلوم الأزهرية لطلاب
              الصفوف الستة بالأزهر الشريف فقط — الأول والثاني والثالث الإعدادي
              الأزهري، والأول والثاني والثالث الثانوي الأزهري — بأسلوب رصين يجمع بين
              أصالة المنهج الأزهري ووضوح الشرح والتطبيق.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#grades"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#C8A24E] px-6 py-2.5 text-sm font-bold text-[#061812] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E4CA88] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E4CA88]"
              >
                <span>استعرض الصفوف الأزهرية</span>
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              </a>

              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#C8A24E]/35 bg-[#0B261D] px-5 py-2.5 text-sm font-semibold text-[#E4CA88] whitespace-nowrap shrink-0 transition-colors hover:border-[#C8A24E] hover:bg-[#103629]"
              >
                <span>الصفحة الرسمية على فيسبوك</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Authoritative Teacher Card with crisp native-resolution portrait */}
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#C8A24E]/30 bg-[#0B261D]/90 p-7 sm:p-8">
              <div>
                <div className="flex items-center gap-5">
                  {/* Native 99x100 framed medallion so image renders crisp without pixelation */}
                  <div className="relative shrink-0 rounded-xl border-2 border-[#C8A24E] bg-[#061812] p-1">
                    {!imgError ? (
                      <img
                        src="/assets/aistudio/______f0b1ca5f.jpg"
                        alt="الأستاذ محمد المهر — معلم طلاب الأزهر الشريف"
                        width={99}
                        height={100}
                        onError={() => setImgError(true)}
                        referrerPolicy="no-referrer"
                        className="h-[100px] w-[99px] rounded-lg object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-[100px] w-[99px] items-center justify-center rounded-lg bg-[#0F3025] text-[#C8A24E]">
                        <BookOpen className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#C8A24E]">
                      إشراف وشرح الأستاذ
                    </p>
                    <h2 className="font-amiri mt-1 text-2xl font-bold text-[#F4EFE6]">
                      محمد المهر
                    </h2>
                    <p className="mt-1 text-sm text-[#CFC7B7]">
                      مناهج الأزهر الشريف · الإعدادية والثانوية
                    </p>
                  </div>
                </div>

                <div className="my-6 h-px bg-[#C8A24E]/20" />

                <p className="text-sm leading-relaxed text-[#D7D0C3]">
                  «رسالتنا خدمة طالب الأزهر الشريف وحده، وتقريب علوم العربية
                  ومناهج المعاهد الأزهرية بشرح منضبط يغنيك عن التشتت ويرسّخ
                  الفهم الصحيح.»
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#C8A24E]/15 pt-4 text-xs text-[#CFC7B7]">
                <span>الأزهر الشريف فقط · بدون اشتراكات</span>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#E4CA88] hover:underline"
                >
                  <span>تابعنا على فيسبوك</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Commitment Strip Below Hero Split */}
        <div className="mt-10 grid grid-cols-1 gap-4 border-t border-[#C8A24E]/20 pt-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[#C8A24E]/15 bg-[#092119] p-4">
            <p className="font-amiri text-lg font-bold text-[#E4CA88]">
              أزهرية خالصة
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#CFC7B7]">
              مخصّصة لطلاب المعاهد الأزهرية فقط وليست لمدارس التعليم العام.
            </p>
          </div>
          <div className="rounded-lg border border-[#C8A24E]/15 bg-[#092119] p-4">
            <p className="font-amiri text-lg font-bold text-[#E4CA88]">
              الصفوف الستة كاملة
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#CFC7B7]">
              تغطية منظمة للمرحلتين الإعدادية والثانوية الأزهرية.
            </p>
          </div>
          <div className="rounded-lg border border-[#C8A24E]/15 bg-[#092119] p-4">
            <p className="font-amiri text-lg font-bold text-[#E4CA88]">
              تواصل سري مع الأستاذ
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#CFC7B7]">
              استفسارات خاصة يرى كل طالب أسئلته ورد الأستاذ عليها فقط.
            </p>
          </div>
          <div className="rounded-lg border border-[#C8A24E]/15 bg-[#092119] p-4">
            <p className="font-amiri text-lg font-bold text-[#E4CA88]">
              متاحة للجميع بلا رسوم
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#CFC7B7]">
              بدون اشتراكات أو أسعار، لوجه الله تعالى وخدمة طلاب العلم.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
