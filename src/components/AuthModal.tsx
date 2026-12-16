import {
  AlertCircle,
  ArrowDown,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lightbulb,
  LightbulbOff,
  Mail,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import {
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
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

interface LampPalette {
  id: string;
  label: string;
  accent: string;
  accentHover: string;
  glow: string;
  beam: string;
  tint: string;
}

const LAMP_PALETTES: LampPalette[] = [
  {
    id: 'royal-blue',
    label: 'الأزرق الملكي',
    accent: '#2563EB',
    accentHover: '#1D4ED8',
    glow: 'rgba(37, 99, 235, 0.42)',
    beam: 'rgba(59, 130, 246, 0.24)',
    tint: '#EFF6FF',
  },
  {
    id: 'warm-amber',
    label: 'البرتقالي الدافئ',
    accent: '#C2410C',
    accentHover: '#9A3412',
    glow: 'rgba(249, 115, 22, 0.44)',
    beam: 'rgba(251, 146, 60, 0.24)',
    tint: '#FFF7ED',
  },
  {
    id: 'azhar-emerald',
    label: 'الزمردي الأزهري',
    accent: '#047857',
    accentHover: '#065F46',
    glow: 'rgba(16, 185, 129, 0.4)',
    beam: 'rgba(52, 211, 153, 0.22)',
    tint: '#ECFDF5',
  },
  {
    id: 'royal-violet',
    label: 'البنفسجي الراقي',
    accent: '#7C3AED',
    accentHover: '#6D28D9',
    glow: 'rgba(139, 92, 246, 0.42)',
    beam: 'rgba(167, 139, 250, 0.23)',
    tint: '#F5F3FF',
  },
  {
    id: 'crimson-rose',
    label: 'الياقوتي الدافئ',
    accent: '#E11D48',
    accentHover: '#BE123C',
    glow: 'rgba(244, 63, 94, 0.42)',
    beam: 'rgba(251, 113, 133, 0.23)',
    tint: '#FFF1F2',
  },
  {
    id: 'golden-ochre',
    label: 'الذهبي الكهرماني',
    accent: '#B45309',
    accentHover: '#92400E',
    glow: 'rgba(245, 158, 11, 0.44)',
    beam: 'rgba(251, 191, 36, 0.24)',
    tint: '#FFFBEB',
  },
];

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
  const [isLampOn, setIsLampOn] = useState(false);
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [pullOffset, setPullOffset] = useState(0);
  const [isDraggingCord, setIsDraggingCord] = useState(false);
  const [pullCount, setPullCount] = useState(0);

  const dragStartYRef = useRef<number | null>(null);
  const didDragMoveRef = useRef(false);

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

  const activePalette = LAMP_PALETTES[paletteIndex] ?? LAMP_PALETTES[0];

  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : '';
  const isDomainError = error.includes('Authorized Domains');

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function triggerCordPull() {
    setPullCount((prev) => prev + 1);
    if (!isLampOn) {
      setIsLampOn(true);
      setPaletteIndex(0);
    } else {
      setPaletteIndex((prev) => (prev + 1) % LAMP_PALETTES.length);
    }
  }

  function handleCordPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartYRef.current = e.clientY;
    didDragMoveRef.current = false;
    setIsDraggingCord(true);
  }

  function handleCordPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    if (dragStartYRef.current === null) return;
    const rawDelta = e.clientY - dragStartYRef.current;
    if (Math.abs(rawDelta) > 5) {
      didDragMoveRef.current = true;
    }
    const clamped = Math.max(0, Math.min(54, rawDelta * 0.72));
    setPullOffset(clamped);
  }

  function handleCordPointerEnd(e: ReactPointerEvent<HTMLButtonElement>) {
    if (dragStartYRef.current === null) return;
    const shouldTrigger = pullOffset >= 22 || !didDragMoveRef.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStartYRef.current = null;
    setIsDraggingCord(false);
    setPullOffset(0);
    if (shouldTrigger) {
      triggerCordPull();
    }
  }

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
            : new Error(
                data.error || 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
              );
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

  const lampThemeVars = {
    '--lamp-accent': activePalette.accent,
    '--lamp-accent-hover': activePalette.accentHover,
    '--lamp-glow': activePalette.glow,
    '--lamp-beam': activePalette.beam,
    '--lamp-tint': activePalette.tint,
  } as CSSProperties;

  const cordHeight = 58 + pullOffset;
  const lampTiltDeg = isDraggingCord ? Math.min(5, pullOffset * 0.08) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      style={lampThemeVars}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/90 px-4 pt-2 pb-10 backdrop-blur-md transition-colors duration-300 sm:items-center sm:py-6"
    >
      {/* Ambient Room Glow behind the lamp and card */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 transition-opacity duration-500 ${
          isLampOn ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 22%, var(--lamp-beam) 0%, rgba(15, 23, 42, 0) 62%)',
        }}
      />

      {/* Close Button fixed cleanly at top corner */}
      <button
        type="button"
        aria-label="إغلاق نافذة تسجيل الدخول"
        onClick={onClose}
        className="fixed top-4 left-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900/80 text-slate-200 transition-colors hover:border-white/30 hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <X className="h-5 w-5" />
      </button>

      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        {/* Hanging Lamp + Pull Cord Assembly */}
        <div className="relative flex w-full flex-col items-center select-none">
          {/* Ceiling wire */}
          <div
            aria-hidden="true"
            className="h-5 w-0.5 bg-gradient-to-b from-slate-500/40 to-slate-400"
          />

          <div
            className="relative flex items-start justify-center transition-transform duration-200 ease-out"
            style={{
              transform: `translateY(${Math.round(pullOffset * 0.14)}px) rotate(${lampTiltDeg}deg)`,
            }}
          >
            {/* Lamp Shade & Bulb */}
            <div className="relative flex flex-col items-center">
              {/* Top Brass/Metallic Cap */}
              <div className="h-2.5 w-8 rounded-t-md border border-slate-500/60 bg-slate-700" />

              {/* Geometric Lampshade */}
              <div
                className="relative flex h-20 w-40 items-end justify-center overflow-hidden rounded-t-[44px] rounded-b-xl border transition-all duration-300"
                style={{
                  borderColor: isLampOn
                    ? 'var(--lamp-accent)'
                    : 'rgba(148, 163, 184, 0.3)',
                  background: isLampOn
                    ? 'linear-gradient(180deg, #1E293B 0%, color-mix(in srgb, var(--lamp-accent) 42%, #0F172A) 100%)'
                    : 'linear-gradient(180deg, #1E293B 0%, #0F172A 100%)',
                  boxShadow: isLampOn
                    ? '0 10px 34px -4px var(--lamp-glow)'
                    : '0 8px 20px rgba(0,0,0,0.45)',
                }}
              >
                {/* Inner Shade Rim Glow */}
                <div
                  aria-hidden="true"
                  className={`h-3 w-full transition-opacity duration-300 ${
                    isLampOn ? 'opacity-100' : 'opacity-20'
                  }`}
                  style={{
                    background: isLampOn
                      ? 'linear-gradient(90deg, transparent, var(--lamp-tint), transparent)'
                      : 'linear-gradient(90deg, transparent, #475569, transparent)',
                  }}
                />
              </div>

              {/* Glowing Bulb Core */}
              <div
                aria-hidden="true"
                className="-mt-1.5 h-6 w-10 rounded-b-full border transition-all duration-300"
                style={{
                  borderColor: isLampOn
                    ? 'rgba(255,255,255,0.85)'
                    : 'rgba(148,163,184,0.25)',
                  backgroundColor: isLampOn ? '#FFFBEB' : '#334155',
                  boxShadow: isLampOn
                    ? '0 0 28px 8px var(--lamp-glow), 0 0 10px 2px #FEF3C7'
                    : 'none',
                }}
              />

              {/* Soft Conical Light Beam cascading onto the Login Card */}
              <div
                aria-hidden="true"
                className={`pointer-events-none -mt-2 h-14 w-72 transition-all duration-500 ${
                  isLampOn ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'
                }`}
                style={{
                  clipPath: 'polygon(28% 0%, 72% 0%, 100% 100%, 0% 100%)',
                  background:
                    'linear-gradient(180deg, var(--lamp-beam) 0%, rgba(255,255,255,0) 100%)',
                }}
              />
            </div>

            {/* Interactive Pull Cord (positioned right alongside the shade) */}
            <div className="absolute top-[74px] -left-9 flex flex-col items-center sm:-left-11">
              <button
                type="button"
                onPointerDown={handleCordPointerDown}
                onPointerMove={handleCordPointerMove}
                onPointerUp={handleCordPointerEnd}
                onPointerCancel={handleCordPointerEnd}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerCordPull();
                  }
                }}
                aria-label={
                  isLampOn
                    ? 'اسحب الحبل لتغيير لون بطاقة تسجيل الدخول'
                    : 'اسحب الحبل لإضاءة المصباح وفتح تسجيل الدخول'
                }
                className="group relative flex min-w-[44px] cursor-grab flex-col items-center touch-none focus-visible:outline-none active:cursor-grabbing"
              >
                {/* Braided Cord Line */}
                <span
                  aria-hidden="true"
                  className="block w-[3px] rounded-full transition-[height] duration-150 ease-out"
                  style={{
                    height: `${cordHeight}px`,
                    background: isLampOn
                      ? 'linear-gradient(180deg, #CBD5E1 0%, var(--lamp-accent) 100%)'
                      : 'linear-gradient(180deg, #64748B 0%, #CBD5E1 100%)',
                  }}
                />
                {/* Weighted Tassel Knob */}
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg transition-transform duration-150 group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-white"
                  style={{
                    borderColor: isLampOn ? '#FFFFFF' : '#CBD5E1',
                    backgroundColor: isLampOn ? 'var(--lamp-accent)' : '#334155',
                    boxShadow: isLampOn
                      ? '0 6px 18px var(--lamp-glow)'
                      : '0 4px 12px rgba(0,0,0,0.45)',
                    transform: isDraggingCord ? 'scale(0.95)' : 'scale(1)',
                  }}
                >
                  <ArrowDown
                    className={`h-4 w-4 text-white transition-transform duration-200 ${
                      isDraggingCord ? 'translate-y-0.5' : ''
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Interactive Hint / Action Bar under the Lamp */}
          <div className="-mt-6 mb-3 flex flex-wrap items-center justify-center gap-3 text-center">
            <button
              type="button"
              onClick={triggerCordPull}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-slate-900/85 px-4 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-white/30 hover:bg-slate-800 whitespace-nowrap"
            >
              <Lightbulb
                className="h-4 w-4 shrink-0"
                style={{color: isLampOn ? 'var(--lamp-accent)' : '#94A3B8'}}
              />
              <span>
                {isLampOn
                  ? `اسحب الحبل أو اضغط لتغيير اللون (${activePalette.label})`
                  : 'اسحب الحبل لأسفل لإضاءة وفتح تسجيل الدخول'}
              </span>
            </button>

            {isLampOn && (
              <button
                type="button"
                onClick={() => setIsLampOn(false)}
                aria-label="إطفاء المصباح"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap"
              >
                <LightbulbOff className="h-3.5 w-3.5 shrink-0" />
                <span>إطفاء</span>
              </button>
            )}
          </div>
        </div>

        {/* Closed State (Before Pulling the Cord) */}
        {!isLampOn ? (
          <div className="mt-2 w-full rounded-2xl border border-slate-700/70 bg-slate-900/85 p-6 text-center shadow-2xl transition-all duration-300">
            <img
              src="/assets/almohr-logo.png"
              alt="شعار منصة المهر"
              className="mx-auto h-12 w-auto object-contain opacity-85"
            />
            <h2
              id="auth-modal-title"
              className="font-amiri mt-3 text-2xl font-bold text-slate-100"
            >
              بوابة تسجيل الدخول · منصة المهر
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              اسحب الحبل المعلّق بجانب المصباح لإضاءة البطاقة وفتح خيارات الدخول،
              ومع كل سحبة جديدة يتغيّر لون البطاقة.
            </p>
            <button
              type="button"
              onClick={triggerCordPull}
              className="mt-5 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8]"
            >
              <ArrowDown className="h-4 w-4" />
              <span>سحب الحبل وفتح التسجيل</span>
            </button>
          </div>
        ) : (
          /* Illuminated Login Card (Opens on Cord Pull, Color Changes per Pull) */
          <div
            key={pullCount > 0 ? 'open-card' : 'init-card'}
            className="w-full overflow-hidden rounded-2xl border-2 bg-[#F8FAFC] p-5 text-[#1E293B] shadow-2xl transition-all duration-300 sm:p-6"
            style={{
              borderColor: 'var(--lamp-accent)',
              boxShadow:
                '0 24px 60px -12px rgba(0, 0, 0, 0.7), 0 0 38px -6px var(--lamp-glow)',
            }}
          >
            {/* Dynamic Top Color Strip */}
            <div
              aria-hidden="true"
              className="-mx-5 -mt-5 mb-4 h-1.5 transition-colors duration-300 sm:-mx-6 sm:-mt-6"
              style={{backgroundColor: 'var(--lamp-accent)'}}
            />

            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div
                  className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 px-2.5 py-1.5 transition-colors duration-300"
                  style={{backgroundColor: 'var(--lamp-tint)'}}
                >
                  <img
                    src="/assets/almohr-logo.png"
                    alt="شعار منصة المهر"
                    className="h-8 w-auto object-contain"
                  />
                </div>
                <div>
                  <p
                    className="text-xs font-semibold transition-colors duration-300"
                    style={{color: 'var(--lamp-accent)'}}
                  >
                    الثقة في الله الواحد · {activePalette.label}
                  </p>
                  <h2
                    id="auth-modal-title"
                    className="font-amiri mt-0.5 text-2xl font-bold text-[#1E293B]"
                  >
                    تسجيل الدخول إلى منصة المهر
                  </h2>
                </div>
              </div>
            </div>

            {/* Social Providers (Google + Facebook) */}
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleGoogle}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-[#1E293B] transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
              >
                <GoogleLogo />
                <span>
                  {loadingProvider === 'google'
                    ? 'جارٍ الدخول...'
                    : 'حساب جوجل'}
                </span>
              </button>

              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleFacebook}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#1877F2] bg-[#1877F2] px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
              >
                <FacebookLogo />
                <span>
                  {loadingProvider === 'facebook'
                    ? 'جارٍ الدخول...'
                    : 'فيسبوك'}
                </span>
              </button>
            </div>

            {/* Divider */}
            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-semibold text-[#475569]">
                أو عبر البريد الإلكتروني (ممتاز للهاتف)
              </span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Email Mode Tabs */}
            <div
              className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 p-1 transition-colors duration-300"
              style={{backgroundColor: 'var(--lamp-tint)'}}
            >
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                  setSuccessMessage('');
                }}
                style={
                  tab === 'login'
                    ? {backgroundColor: 'var(--lamp-accent)', color: '#FFFFFF'}
                    : undefined
                }
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === 'login'
                    ? 'shadow-sm'
                    : 'text-[#475569] hover:text-[#1E293B]'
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
                style={
                  tab === 'register'
                    ? {backgroundColor: 'var(--lamp-accent)', color: '#FFFFFF'}
                    : undefined
                }
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === 'register'
                    ? 'shadow-sm'
                    : 'text-[#475569] hover:text-[#1E293B]'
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
                style={
                  tab === 'reset'
                    ? {backgroundColor: 'var(--lamp-accent)', color: '#FFFFFF'}
                    : undefined
                }
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === 'reset'
                    ? 'shadow-sm'
                    : 'text-[#475569] hover:text-[#1E293B]'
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
                    className="mb-1.5 block text-xs font-medium text-[#475569]"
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
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#1E293B] placeholder-slate-400 focus:border-[var(--lamp-accent)] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-[#475569]"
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
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#1E293B] placeholder-slate-400 focus:border-[var(--lamp-accent)] focus:outline-none"
                />
              </div>

              {tab !== 'reset' && (
                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1.5 block text-xs font-medium text-[#475569]"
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
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-11 text-sm text-[#1E293B] placeholder-slate-400 focus:border-[var(--lamp-accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                      }
                      onClick={() => setShowPassword((prev) => !prev)}
                      style={{color: 'var(--lamp-accent)'}}
                      className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1.5"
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
                <div className="space-y-2 rounded-xl border border-[#B3261E]/35 bg-[#B3261E]/10 p-3 text-xs leading-relaxed text-[#B3261E]">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                  {isDomainError && currentHostname && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-[#1E293B]">
                        يمكنك التسجيل أو الدخول فوراً بالبريد الإلكتروني وكلمة
                        المرور بالأسفل بدون انتظار، أو إضافة النطاق في لوحة
                        Firebase:
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#B3261E]/25 bg-white px-2.5 py-1.5 text-[11px] text-[#1E293B]">
                        <span className="font-mono font-semibold" dir="ltr">
                          {currentHostname}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyDomain}
                          style={{backgroundColor: 'var(--lamp-accent)'}}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold text-white hover:opacity-90"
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
                <div
                  className="flex items-start gap-2 rounded-xl border p-3 text-xs leading-relaxed text-[#1E293B]"
                  style={{
                    borderColor: 'var(--lamp-accent)',
                    backgroundColor: 'var(--lamp-tint)',
                  }}
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{color: 'var(--lamp-accent)'}}
                  />
                  <span>{successMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loadingProvider !== null}
                style={{backgroundColor: 'var(--lamp-accent)'}}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all duration-200 hover:brightness-95 disabled:opacity-50"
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

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[11px] leading-relaxed text-[#475569]">
              <Smartphone
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{color: 'var(--lamp-accent)'}}
                aria-hidden="true"
              />
              <span>
                ملاحظة للهاتف: إذا فتحت المنصة من تطبيق فيسبوك أو حظر هاتفك
                نوافذ جوجل المنبثقة، فاستخدم الدخول بالبريد الإلكتروني أو افتح
                الرابط في متصفح Chrome / Safari مباشرة.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
