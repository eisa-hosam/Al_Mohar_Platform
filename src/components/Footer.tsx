import {ExternalLink} from 'lucide-react';

interface FooterProps {
  facebookUrl: string;
}

export default function Footer({facebookUrl}: FooterProps) {
  return (
    <footer className="no-print border-t border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="inline-flex items-center rounded-xl border border-[var(--theme-accent)]/35 bg-[#FAF7F0] px-2.5 py-1">
            <img
              src="/assets/almohr-logo.png"
              alt="منصة المهر"
              className="h-9 w-auto object-contain"
            />
          </div>
          <div>
            <p className="font-amiri text-xl font-bold text-[var(--theme-accent-light)]">
              منصة المهر — الأستاذ محمد المهر
            </p>
            <p className="mt-0.5 text-xs text-[var(--theme-text-muted)]">
              منصة تعليمية مخصّصة لطلاب المرحلتين الإعدادية والثانوية بالأزهر
              الشريف فقط · بدون اشتراكات أو رسوم
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-[var(--theme-text-muted)]">
          <a href="#grades" className="hover:text-[var(--theme-accent-light)]">
            الصفوف الأزهرية
          </a>
          <a href="#videos" className="hover:text-[var(--theme-accent-light)]">
            الدروس
          </a>
          <a
            href="#ask-teacher"
            className="hover:text-[var(--theme-accent-light)]"
          >
            اسأل المستر
          </a>
          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--theme-accent-light)] hover:underline"
          >
            <span>فيسبوك الأستاذ محمد المهر</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
