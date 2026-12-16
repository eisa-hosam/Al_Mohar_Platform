import {
  Bell,
  Crown,
  LogIn,
  LogOut,
  Menu,
  Palette,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {useState} from 'react';
import type {GoogleUserInfo} from '../types';
import PWAInstallButton from './PWAInstallButton';

interface NavbarProps {
  googleUser: GoogleUserInfo | null;
  isFirebaseAdmin: boolean;
  onOpenAuth: () => void;
  onGoogleSignOut: () => void;
  onOpenStudentTheme: () => void;
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  isTeacherAuthenticated: boolean;
  onOpenTeacherLogin: () => void;
  onOpenDashboard: () => void;
  onOpenDesignerHub: () => void;
}

const NAV_LINKS = [
  {href: '#hero', label: 'الرئيسية'},
  {href: '#grades', label: 'الصفوف الأزهرية'},
  {href: '#videos', label: 'الدروس'},
  {href: '#ask-teacher', label: 'اسأل المستر'},
  {href: '#reviews', label: 'التقييمات'},
];

export default function Navbar({
  googleUser,
  isFirebaseAdmin,
  onOpenAuth,
  onGoogleSignOut,
  onOpenStudentTheme,
  unreadNotificationsCount,
  onOpenNotifications,
  isTeacherAuthenticated,
  onOpenTeacherLogin,
  onOpenDashboard,
  onOpenDesignerHub,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[var(--theme-accent)]/25 bg-[var(--theme-bg)]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6">
        {/* Zone 1: Custom Brand Logo Lockup */}
        <a
          href="#hero"
          aria-label="منصة المهر — الرئيسية"
          className="inline-flex shrink-0 items-center rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-surface)] px-2 py-1 shadow-sm transition-transform hover:scale-[1.02] sm:px-2.5"
        >
          <img
            src="/assets/almohr-logo.png"
            alt="منصة المهر — حيث التميز"
            className="h-7 w-auto object-contain sm:h-9"
          />
        </a>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden items-center gap-6 text-sm font-medium text-[var(--theme-text-muted)] lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 border-b-2 border-transparent py-1.5 transition-colors hover:border-[var(--theme-accent)] hover:text-[var(--theme-text)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Theme + Multi-Provider Auth + Designer Hub + Teacher Action */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenNotifications}
            title="تنبيهات الدروس الجديدة"
            aria-label="تنبيهات الدروس الجديدة"
            className="relative inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-surface)] text-[var(--theme-accent-light)] transition-colors hover:border-[var(--theme-accent)] hover:bg-[var(--theme-card)]"
          >
            <Bell
              className={`h-4 w-4 ${unreadNotificationsCount > 0 ? 'animate-bell-ring' : ''}`}
              aria-hidden="true"
            />
            {unreadNotificationsCount > 0 && (
              <span className="animate-pop-in absolute -top-1.5 -left-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--theme-cta)] px-1 text-[10px] font-extrabold text-[var(--theme-cta-contrast)] shadow-sm tabular-nums">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenStudentTheme}
            title="اختر ألوان المنصة"
            aria-label="اختر ألوان المنصة"
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--theme-accent-light)] whitespace-nowrap transition-colors hover:border-[var(--theme-accent)] hover:bg-[var(--theme-card)] sm:px-3"
          >
            <Palette className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">ألواني</span>
          </button>

          {/* Designer Super-Admin Button (Visible immediately when eh1329706@gmail.com signs in) */}
          {isFirebaseAdmin && (
            <button
              type="button"
              onClick={onOpenDesignerHub}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E4CA88] bg-gradient-to-l from-[#C8A24E] to-[#E4CA88] px-3 py-1.5 text-xs font-extrabold text-[#061812] whitespace-nowrap shadow-sm transition-opacity hover:opacity-90"
            >
              <Crown className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">مركز المصمم</span>
            </button>
          )}

          {/* Account / Multi-Provider Sign In (Always accessible on phone & desktop!) */}
          {googleUser ? (
            <div className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-surface)] px-2 py-1 sm:px-2.5">
              {googleUser.photoURL ? (
                <img
                  src={googleUser.photoURL}
                  alt={googleUser.displayName}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--theme-accent)] text-[11px] font-bold text-[var(--theme-accent-contrast)]">
                  {googleUser.displayName.charAt(0)}
                </span>
              )}
              <span className="hidden max-w-[110px] truncate text-xs font-semibold text-[var(--theme-text)] sm:inline">
                {googleUser.displayName}
              </span>
              <button
                type="button"
                onClick={onGoogleSignOut}
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج"
                className="rounded p-1 text-[var(--theme-text-muted)] hover:text-[var(--theme-accent-light)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--theme-cta)] px-3 py-1.5 text-xs font-bold text-[var(--theme-cta-contrast)] whitespace-nowrap shadow-sm transition-colors hover:bg-[var(--theme-cta-hover)] sm:px-3.5"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>دخول</span>
            </button>
          )}

          {isTeacherAuthenticated ? (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--theme-accent)] px-3 py-1.5 text-xs font-bold text-[var(--theme-accent-contrast)] whitespace-nowrap transition-opacity hover:opacity-90 sm:px-3.5"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">لوحة التحكم</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenTeacherLogin}
              className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/55 bg-[var(--theme-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--theme-accent-light)] whitespace-nowrap transition-colors hover:border-[var(--theme-accent)] hover:bg-[var(--theme-card)] sm:inline-flex"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>دخول المعلم</span>
            </button>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-accent)]/30 text-[var(--theme-accent-light)] hover:bg-[var(--theme-surface)] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="قائمة الهاتف"
          className="animate-card-reveal border-t border-[var(--theme-accent)]/15 bg-[var(--theme-bg-secondary)] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1.5">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--theme-text)] hover:bg-[var(--theme-card)] hover:text-[var(--theme-accent-light)]"
              >
                {item.label}
              </a>
            ))}

            <div className="mt-2 grid gap-2 border-t border-[var(--theme-accent)]/15 pt-3">
              {isFirebaseAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenDesignerHub();
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#C8A24E] to-[#E4CA88] px-3 py-2 text-xs font-extrabold text-[#061812]"
                >
                  <Crown className="h-4 w-4" aria-hidden="true" />
                  <span>فتح مركز المصمم ومعلومات الموقع</span>
                </button>
              )}

              {!isTeacherAuthenticated && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenTeacherLogin();
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--theme-accent)]/50 bg-[var(--theme-surface)] px-3 py-2 text-xs font-bold text-[var(--theme-accent-light)]"
                >
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>دخول المعلم (الأستاذ محمد المهر)</span>
                </button>
              )}

              {googleUser ? (
                <div className="flex items-center justify-between rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] px-3 py-2 text-xs text-[var(--theme-text)]">
                  <span className="truncate">الحساب: {googleUser.displayName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onGoogleSignOut();
                    }}
                    className="shrink-0 font-bold text-[var(--theme-accent-light)]"
                  >
                    تسجيل الخروج
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth();
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--theme-cta)] px-3 py-2 text-xs font-bold text-[var(--theme-cta-contrast)] transition-colors hover:bg-[var(--theme-cta-hover)]"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>دخول (جوجل / فيسبوك / البريد الإلكتروني)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenNotifications();
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--theme-accent)]/40 bg-[var(--theme-surface)] px-3 py-2 text-xs font-bold text-[var(--theme-accent-light)]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                <span>
                  تنبيهات الدروس الجديدة
                  {unreadNotificationsCount > 0
                    ? ` (${unreadNotificationsCount})`
                    : ''}
                </span>
              </button>

              <PWAInstallButton
                fullWidth
                onActionComplete={() => setMobileOpen(false)}
              />
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
