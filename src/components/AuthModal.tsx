import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import {type FormEvent, useState} from 'react';
import {
  registerWithEmail,
  resetPasswordByEmail,
  signInWithEmail,
  signInWithFacebook,
  signInWithGoogle,
} from '../firebase';

import type {GoogleUserInfo} from '../types';

interface AuthModalProps {
  onClose: () => void;
  onServerAuthSuccess: (user: GoogleUserInfo, studentToken: string) => void;
}

type AuthTab = 'login' | 'register' | 'reset';

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
      />
    </svg>
  );
}

function FacebookLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
      <path
        fill="#FFFFFF"
        d="M13.5 21.5v-8.3h2.8l.4-3.2h-3.2V8c0-.9.3-1.6 1.6-1.6h1.7V3.5c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.4v3.2h2.7v8.3h3.4z"
      />
    </svg>
  );
}

export default function AuthModal({
  onClose,
  onServerAuthSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<
    'google' | 'facebook' | 'email' | null
  >(null);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [copiedDomain, setCopiedDomain] = useState(false);

  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : '';
  const isDomainError = error.includes('Authorized Domains');

  async function handleCopyDomain() {
    if (!currentHostname) return;
    try {
      await navigator.clipboard.writeText(currentHostname);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleGoogle() {
    setError('');
    setSuccessMessage('');
    setLoadingProvider('google');
    try {
      const user = await signInWithGoogle();
      if (user) {
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'تعذر تسجيل الدخول بحساب جوجل.',
      );
    } finally {
      setLoadingProvider(null);
    }
  }

  async function handleFacebook() {
    setError('');
    setSuccessMessage('');
    setLoadingProvider('facebook');
    try {
      const user = await signInWithFacebook();
      if (user) {
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'تعذر تسجيل الدخول بحساب فيسبوك.',
      );
    } finally {
      setLoadingProvider(null);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('يرجى إدخال البريد الإلكتروني.');
      return;
    }

    if (tab === 'reset') {
      setLoadingProvider('email');
      try {
        await resetPasswordByEmail(trimmedEmail);
        setSuccessMessage(
          'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.',
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'تعذر إرسال رابط استعادة كلمة المرور.',
        );
      } finally {
        setLoadingProvider(null);
      }
      return;
    }

    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }

    if (tab === 'register' && !displayName.trim()) {
      setError('يرجى كتابة الاسم الكامل.');
      return;
    }

    setLoadingProvider('email');
    try {
      if (tab === 'register') {
        try {
          await registerWithEmail(displayName, trimmedEmail, password);
          onClose();
          return;
        } catch {
          // Automatic fallback to server-backed student registration (works on Railway without Firebase Email provider)
          const res = await fetch('/api/student/register', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              displayName: displayName.trim(),
              email: trimmedEmail,
              password,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'تعذر إنشاء الحساب.');
          }
          onServerAuthSuccess(data.user as GoogleUserInfo, String(data.token));
          onClose();
          return;
        }
      } else {
        try {
          await signInWithEmail(trimmedEmail, password);
          onClose();
          return;
        } catch (fbErr) {
          // Try server-backed student account seamlessly
          const res = await fetch('/api/student/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              email: trimmedEmail,
              password,
            }),
          });
          const data = await res.json();
          if (res.ok && data?.user && data?.token) {
            onServerAuthSuccess(data.user as GoogleUserInfo, String(data.token));
            onClose();
            return;
          }
          throw fbErr instanceof Error
            ? fbErr
            : new Error(data.error || 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'تعذر إتمام العملية، يرجى التحقق من البيانات.',
      );
    } finally {
      setLoadingProvider(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--theme-accent)]/40 bg-[var(--theme-bg-secondary)] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--theme-accent)]/15 pb-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex shrink-0 items-center rounded-xl border border-[var(--theme-accent)]/35 bg-[var(--theme-surface)] px-2.5 py-1.5">
              <img
                src="/assets/almohr-logo.png"
                alt="شعار منصة المهر"
                className="h-8 w-auto object-contain"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--theme-accent)]">
                الثقة في الله الواحد · المهر رقم واحد
              </p>
              <h2
                id="auth-modal-title"
                className="font-amiri mt-0.5 text-2xl font-bold text-[var(--theme-text)]"
              >
                تسجيل الدخول إلى منصة المهر
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label="إغلاق نافذة تسجيل الدخول"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--theme-accent)]/30 text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Social Providers (Google + Facebook) */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={loadingProvider !== null}
            onClick={handleGoogle}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#E4CA88]/50 bg-[#FAF7F0] px-4 py-2.5 text-sm font-bold text-[#061812] transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            <GoogleLogo />
            <span>
              {loadingProvider === 'google' ? 'جارٍ الدخول...' : 'حساب جوجل'}
            </span>
          </button>

          <button
            type="button"
            disabled={loadingProvider !== null}
            onClick={handleFacebook}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#1877F2] bg-[#1877F2] px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            <FacebookLogo />
            <span>
              {loadingProvider === 'facebook' ? 'جارٍ الدخول...' : 'فيسبوك'}
            </span>
          </button>
        </div>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-[var(--theme-accent)]/20" />
          <span className="text-[11px] font-semibold text-[var(--theme-text-muted)]">
            أو عبر البريد الإلكتروني (ممتاز للهاتف)
          </span>
          <span className="h-px flex-1 bg-[var(--theme-accent)]/20" />
        </div>

        {/* Email Mode Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError('');
              setSuccessMessage('');
            }}
            className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
              tab === 'login'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            تسجيل دخول
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError('');
              setSuccessMessage('');
            }}
            className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
              tab === 'register'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            حساب جديد
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('reset');
              setError('');
              setSuccessMessage('');
            }}
            className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
              tab === 'reset'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            نسيت الرمز
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3.5">
          {tab === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
              >
                الاسم الكامل للطالب
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="مثال: عبد الله محمد أحمد"
                maxLength={100}
                className="min-h-[44px] w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
            >
              البريد الإلكتروني
            </label>
            <input
              id="auth-email"
              type="email"
              dir="ltr"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="min-h-[44px] w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
            />
          </div>

          {tab !== 'reset' && (
            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
              >
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete={
                    tab === 'register' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] py-2.5 pr-3.5 pl-11 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={
                    showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                  }
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1.5 text-[var(--theme-accent)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="space-y-2 rounded-xl border border-[var(--theme-danger)]/40 bg-[var(--theme-danger)]/10 p-3 text-xs leading-relaxed text-[var(--theme-danger)]">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {isDomainError && currentHostname && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[var(--theme-text)]">
                    يمكنك التسجيل أو الدخول فوراً بالبريد الإلكتروني وكلمة المرور
                    بالأسفل بدون انتظار، أو إضافة النطاق في لوحة Firebase:
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--theme-danger)]/25 bg-[var(--theme-surface)] px-2.5 py-1.5 text-[11px] text-[var(--theme-text)]">
                    <span className="font-mono font-semibold" dir="ltr">
                      {currentHostname}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyDomain}
                      className="inline-flex items-center gap-1 rounded-md bg-[var(--theme-accent)] px-2 py-1 text-[10px] font-bold text-[var(--theme-accent-contrast)] hover:opacity-90"
                    >
                      {copiedDomain ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>نسخ النطاق لإضافته في Firebase</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {successMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--theme-accent)]/45 bg-[var(--theme-card)] p-3 text-xs leading-relaxed text-[var(--theme-accent-light)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loadingProvider !== null}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--theme-accent)] px-5 py-2.5 text-sm font-bold text-[var(--theme-accent-contrast)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {tab === 'register' ? (
              <UserPlus className="h-4 w-4" aria-hidden="true" />
            ) : tab === 'reset' ? (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mail className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {loadingProvider === 'email'
                ? 'جارٍ التنفيذ...'
                : tab === 'register'
                  ? 'إنشاء حساب والدخول'
                  : tab === 'reset'
                    ? 'إرسال رابط الاستعادة'
                    : 'دخول بالبريد الإلكتروني'}
            </span>
          </button>
        </form>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-surface)]/80 p-3 text-[11px] leading-relaxed text-[var(--theme-text-muted)]">
          <Smartphone
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--theme-accent)]"
            aria-hidden="true"
          />
          <span>
            ملاحظة للهاتف: إذا فتحت المنصة من تطبيق فيسبوك أو حظر هاتفك
            نوافذ جوجل المنبثقة، فاستخدم الدخول بالبريد الإلكتروني أو افتح الرابط
            في متصفح Chrome / Safari مباشرة.
          </span>
        </div>
      </div>
    </div>
  );
}
