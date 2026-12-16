import {Download, Share, Smartphone, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  fullWidth?: boolean;
  onActionComplete?: () => void;
}

export default function PWAInstallButton({
  fullWidth = false,
  onActionComplete,
}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          await install();
          onActionComplete?.();
        }}
        title="تثبيت تطبيق منصة المهر على جهازك"
        aria-label="تثبيت التطبيق"
        className={
          fullWidth
            ? 'flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--theme-accent)]/45 bg-[var(--theme-card)] px-3 py-2 text-xs font-bold text-[var(--theme-accent-light)] transition-colors hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)]'
            : 'inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/45 bg-[var(--theme-card)] px-2.5 py-1.5 text-xs font-bold text-[var(--theme-accent-light)] whitespace-nowrap shadow-sm transition-colors hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] sm:px-3'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={fullWidth ? '' : 'hidden md:inline'}>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="تثبيت تطبيق منصة المهر على iPhone / iPad"
          aria-label="تثبيت التطبيق على آيفون"
          className={
            fullWidth
              ? 'flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--theme-accent)]/45 bg-[var(--theme-card)] px-3 py-2 text-xs font-bold text-[var(--theme-accent-light)] transition-colors hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)]'
              : 'inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/45 bg-[var(--theme-card)] px-2.5 py-1.5 text-xs font-bold text-[var(--theme-accent-light)] whitespace-nowrap shadow-sm transition-colors hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] sm:px-3'
          }
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className={fullWidth ? '' : 'hidden md:inline'}>تثبيت التطبيق</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-pwa-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-6 text-right shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--theme-card)] text-[var(--theme-accent)]">
                    <Smartphone className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3
                      id="ios-pwa-title"
                      className="text-base font-bold text-[var(--theme-text)]"
                    >
                      تثبيت منصة المهر على iPhone / iPad
                    </h3>
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      يعمل كتطبيق مستقل مباشرة من الشاشة الرئيسية
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="إغلاق"
                  className="rounded-lg p-1 text-[var(--theme-text-muted)] hover:bg-[var(--theme-card)] hover:text-[var(--theme-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--theme-text)]">
                <li className="flex items-center gap-2 rounded-xl bg-[var(--theme-bg)] px-3 py-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--theme-accent)] text-xs font-bold text-[var(--theme-accent-contrast)]">
                    1
                  </span>
                  <span>
                    اضغط على زر <strong>المشاركة</strong>{' '}
                    <Share
                      className="inline h-4 w-4 text-[var(--theme-accent)]"
                      aria-hidden="true"
                    />{' '}
                    في شريط متصفح Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2 rounded-xl bg-[var(--theme-bg)] px-3 py-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--theme-accent)] text-xs font-bold text-[var(--theme-accent-contrast)]">
                    2
                  </span>
                  <span>
                    مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  onActionComplete?.();
                }}
                className="mt-5 w-full rounded-xl bg-[var(--theme-cta)] py-2.5 text-sm font-bold text-[var(--theme-cta-contrast)] transition-colors hover:bg-[var(--theme-cta-hover)]"
              >
                حسناً، فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
