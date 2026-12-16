import {ArrowDownLeft, BookOpen, ExternalLink} from 'lucide-react';
import {type CSSProperties, useEffect, useState} from 'react';
import azharHeroBackdrop from '../assets/images/azhar_hero_backdrop_1797332845618.jpg';

interface HeroSectionProps {
  facebookUrl: string;
  lessonsCount?: number;
}

const PLATFORM_PILLARS = [
  {
    num: '٠١',
    title: 'أزهرية خالصة',
    desc: 'مخصّصة لطلاب المعاهد الأزهرية فقط وليست لمدارس التعليم العام.',
  },
  {
    num: '٠٢',
    title: 'الصفوف الستة كاملة',
    desc: 'تغطية منظمة للمرحلتين الإعدادية والثانوية الأزهرية.',
  },
  {
    num: '٠٣',
    title: 'تواصل سري مع الأستاذ',
    desc: 'استفسارات خاصة يرى كل طالب أسئلته ورد الأستاذ عليها فقط.',
  },
  {
    num: '٠٤',
    title: 'متاحة للجميع بلا رسوم',
    desc: 'بدون اشتراكات أو أسعار، لوجه الله تعالى وخدمة طلاب العلم.',
  },
];

export default function HeroSection({
  facebookUrl,
  lessonsCount = 0,
}: HeroSectionProps) {
  const [portraitError, setPortraitError] = useState(false);
  const [courtyardError, setCourtyardError] = useState(false);
  const [animatedLessons, setAnimatedLessons] = useState(lessonsCount);

  useEffect(() => {
    if (lessonsCount <= 0) {
      setAnimatedLessons(0);
      return;
    }
    let frame = 0;
    const start = 0;
    const durationMs = 650;
    const t0 = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedLessons(Math.round(start + (lessonsCount - start) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lessonsCount]);

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b border-[var(--theme-accent)]/20 py-12 sm:py-16 lg:py-20"
    >
      {/* Vivid Al-Azhar architectural backdrop blending cleanly at the bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <img
          src={azharHeroBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-[0.9] contrast-[1.12] saturate-[1.08]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, color-mix(in srgb, var(--theme-bg) 12%, transparent) 0%, transparent 25%, transparent 72%, var(--theme-bg) 100%)',
          }}
        />
      </div>

      {/* Azhari ornamental geometry */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        className="animate-slow-spin pointer-events-none absolute -top-28 -left-28 h-[460px] w-[460px] text-[var(--theme-accent)]/[0.2]"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1.4">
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
          <circle cx="300" cy="300" r="145" />
        </g>
      </svg>

      {/* Decorative Open-Book & Knowledge Rays Watermark */}
      <svg
        aria-hidden="true"
        viewBox="0 0 240 180"
        className="animate-gentle-float pointer-events-none absolute bottom-10 left-8 hidden h-44 w-56 text-[var(--theme-surface)]/45 drop-shadow-sm lg:block"
      >
        <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {/* Radiant Light Rays above Open Book */}
          <line x1="120" y1="14" x2="120" y2="38" stroke="var(--theme-cta)" strokeOpacity="0.65" />
          <line x1="82" y1="24" x2="96" y2="44" stroke="var(--theme-cta)" strokeOpacity="0.55" />
          <line x1="158" y1="24" x2="144" y2="44" stroke="var(--theme-cta)" strokeOpacity="0.55" />
          <line x1="56" y1="44" x2="76" y2="58" stroke="var(--theme-cta)" strokeOpacity="0.45" />
          <line x1="184" y1="44" x2="164" y2="58" stroke="var(--theme-cta)" strokeOpacity="0.45" />
          {/* Open Book Pages */}
          <path
            d="M120 74 C98 58 64 56 32 66 L32 146 C64 136 98 138 120 154 C142 138 176 136 208 146 L208 66 C176 56 142 58 120 74 Z"
            fill="color-mix(in srgb, var(--theme-surface) 22%, transparent)"
          />
          <line x1="120" y1="74" x2="120" y2="154" />
          <path d="M52 88 C74 82 94 84 106 92" />
          <path d="M52 106 C74 100 94 102 106 110" />
          <path d="M52 124 C74 118 94 120 106 128" />
          <path d="M188 88 C166 82 146 84 134 92" />
          <path d="M188 106 C166 100 146 102 134 110" />
          <path d="M188 124 C166 118 146 120 134 128" />
        </g>
      </svg>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Editorial Column inside crisp frosted panel for high contrast */}
          <div className="animate-card-reveal flex flex-col justify-center rounded-3xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)]/88 p-6 shadow-xl backdrop-blur-md sm:p-8 lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-surface)] px-3.5 py-2 shadow-sm">
                <img
                  src="/assets/almohr-logo.png"
                  alt="شعار منصة المهر"
                  className="h-11 w-auto object-contain sm:h-12"
                />
              </div>
              <p className="text-xs font-semibold leading-relaxed text-[var(--theme-accent-light)] sm:text-sm">
                مخصّصة لطلاب الأزهر الشريف فقط
                <br />
                المرحلتان الإعدادية والثانوية الأزهرية
                {lessonsCount > 0 && (
                  <span className="block text-[11px] font-bold text-[var(--theme-accent)] tabular-nums">
                    {animatedLessons} درساً مصوراً متاحاً عبر الصفوف الستة
                  </span>
                )}
              </p>
            </div>

            <div className="mb-4 flex items-center gap-3">
              <span className="h-px w-8 bg-[var(--theme-accent)]" />
              <p className="font-amiri text-base font-bold text-[var(--theme-accent-light)] sm:text-xl">
                الثقة في الله الواحد · المهر رقم واحد
              </p>
              <span className="h-px w-8 bg-[var(--theme-accent)]/50" />
            </div>

            <h1 className="font-amiri text-[clamp(2.25rem,4.5vw,3.75rem)] leading-[1.18] font-bold text-[var(--theme-text)] [text-wrap:balance]">
              منصة المهر التعليمية للأستاذ{' '}
              <span className="text-[var(--theme-accent-light)]">محمد المهر</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--theme-text-muted)] sm:text-lg">
              منصة أزهرية متكاملة لشرح مناهج اللغة العربية والعلوم الأزهرية لطلاب
              الصفوف الستة بالأزهر الشريف فقط — الأول والثاني والثالث الإعدادي
              الأزهري، والأول والثاني والثالث الثانوي الأزهري — بأسلوب رصين يجمع بين
              أصالة المنهج الأزهري ووضوح الشرح والتطبيق.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#grades"
                className="cta-sheen-overlay inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[var(--theme-cta)] px-6 py-2.5 text-sm font-bold text-[var(--theme-cta-contrast)] whitespace-nowrap shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--theme-cta-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-cta)]"
              >
                <span>استعرض الصفوف الأزهرية</span>
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              </a>

              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl border border-[var(--theme-accent)]/45 bg-[var(--theme-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--theme-accent-light)] whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--theme-accent)] hover:bg-[var(--theme-card)]"
              >
                <span>الصفحة الرسمية على فيسبوك</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Redesigned Authoritative Azhari Teacher Card (matching attached mockup) */}
          <div
            className="animate-card-reveal lg:col-span-5"
            style={{'--stagger-i': 2} as CSSProperties}
          >
            <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-[var(--theme-accent)]/45 bg-[var(--theme-surface)] shadow-2xl transition-transform duration-300 hover:-translate-y-1">
              {/* Top Azhar Courtyard Banner fading smoothly into card surface */}
              <div className="relative h-44 w-full overflow-hidden bg-[var(--theme-bg)] sm:h-48">
                {!courtyardError ? (
                  <img
                    src="/assets/azhar-courtyard.png"
                    alt="رواق الأزهر الشريف"
                    onError={() => setCourtyardError(true)}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-b from-[var(--theme-card)] to-[var(--theme-surface)]" />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, transparent 35%, color-mix(in srgb, var(--theme-surface) 75%, transparent) 82%, var(--theme-surface) 100%)',
                  }}
                />
              </div>

              {/* Overlapping Circular Teacher Portrait */}
              <div className="relative z-10 -mt-14 flex justify-center px-6">
                <div className="h-[104px] w-[104px] overflow-hidden rounded-full border-2 border-[var(--theme-accent)] bg-[var(--theme-bg)] p-0.5 shadow-lg">
                  {!portraitError ? (
                    <img
                      src="/assets/aistudio/______f0b1ca5f.jpg"
                      alt="الأستاذ محمد المهر — معلم طلاب الأزهر الشريف"
                      width={100}
                      height={100}
                      onError={() => setPortraitError(true)}
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-full bg-[var(--theme-card)] text-[var(--theme-accent)]">
                      <BookOpen className="h-8 w-8" aria-hidden="true" />
                    </div>
                  )}
                </div>
              </div>

              {/* Centered Calligraphy Title & Azhari Details */}
              <div className="px-6 pt-4 pb-7 text-center sm:px-8">
                <h2 className="font-amiri text-[1.75rem] font-bold text-[var(--theme-accent-light)]">
                  الأستاذ محمد المهر
                </h2>
                <p className="mt-1.5 text-sm font-medium text-[var(--theme-text)]">
                  مقدّم الشروحات المنهجية لطلاب الأزهر الشريف
                </p>

                <div className="mx-auto my-5 h-px w-5/6 bg-[var(--theme-accent)]/30" />

                <ul className="space-y-2.5 text-sm font-medium text-[var(--theme-accent-light)]">
                  <li>المرحلة الإعدادية الأزهرية · الصفوف الثلاثة</li>
                  <li>المرحلة الثانوية الأزهرية · الصفوف الثلاثة</li>
                  <li>استفسارات طلابية سرية · تفاعل مباشر أسفل الدروس</li>
                </ul>

                <p className="font-amiri mt-4 text-base font-bold text-[var(--theme-accent)]">
                  الثقة في الله الواحد · المهر رقم واحد
                </p>

                <div className="mt-6 border-t border-[var(--theme-accent)]/15 pt-4">
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text-muted)] transition-colors hover:text-[var(--theme-accent-light)]"
                  >
                    <span>الصفحة الرسمية للأستاذ على فيسبوك</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Architectural Commitment Strip Below Hero */}
        <div className="mt-12 grid grid-cols-1 gap-4 border-t border-[var(--theme-accent)]/20 pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_PILLARS.map((pillar, idx) => (
            <div
              key={pillar.num}
              style={{'--stagger-i': idx + 2} as CSSProperties}
              className="animate-card-reveal rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)]/85 p-5 transition-all duration-200 hover:-translate-y-1 hover:border-[var(--theme-accent)]/45 hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-amiri text-lg font-bold text-[var(--theme-accent-light)]">
                  {pillar.title}
                </p>
                <span className="font-amiri text-sm font-bold text-[var(--theme-accent)]/75 tabular-nums">
                  {pillar.num}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--theme-text-muted)]">
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
