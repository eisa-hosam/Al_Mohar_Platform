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
  Lock,
  Mail,
  Power,
  Shuffle,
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
type AuthDesignVariant =
  | 'hanging-cord'
  | 'desk-lamp'
  | 'cute-lamp'
  | 'light-ring'
  | 'flowing-light'
  | 'royal-split'
  | 'hud-ring'
  | 'luminous-book';

const LAST_VARIANT_STORAGE_KEY = 'almohr_last_auth_variant';
const ALL_VARIANTS: AuthDesignVariant[] = [
  'hanging-cord',
  'desk-lamp',
  'cute-lamp',
  'light-ring',
  'flowing-light',
  'royal-split',
  'hud-ring',
  'luminous-book',
];

const RING_SEGMENTS = Array.from({length: 48}, (_, index) => index);
const HUD_OUTER_TICKS = Array.from({length: 36}, (_, index) => index * 10);
const HUD_OVAL_NODES = Array.from({length: 13}, (_, index) => -76 + index * 7.5);
const HUD_METER_BARS = Array.from({length: 15}, (_, index) => 162 + index * 4.4);
const HUD_TRAIL_SQUARES = Array.from({length: 10}, (_, index) => ({
  angle: 112 + index * 6.2,
  opacity: Math.max(0.18, 0.92 - index * 0.08),
}));
const HUD_LOWER_TICKS = Array.from({length: 18}, (_, index) => 186 + index * 4.5);
const LUMINOUS_BOOK_MOTES = [
  {cx: 132, cy: 204, r: 1.7, delay: '0s', dur: '4.1s', dx: '-18px'},
  {cx: 146, cy: 200, r: 1.3, delay: '0.4s', dur: '3.7s', dx: '12px'},
  {cx: 154, cy: 208, r: 1.9, delay: '0.9s', dur: '4.6s', dx: '-24px'},
  {cx: 124, cy: 198, r: 1.2, delay: '1.3s', dur: '3.9s', dx: '-10px'},
  {cx: 162, cy: 195, r: 1.5, delay: '1.7s', dur: '4.4s', dx: '-28px'},
  {cx: 138, cy: 192, r: 2.0, delay: '2.1s', dur: '4.8s', dx: '-14px'},
  {cx: 170, cy: 202, r: 1.4, delay: '2.5s', dur: '4.0s', dx: '-20px'},
  {cx: 118, cy: 205, r: 1.5, delay: '2.9s', dur: '4.3s', dx: '8px'},
  {cx: 149, cy: 188, r: 1.6, delay: '0.6s', dur: '4.5s', dx: '-22px'},
  {cx: 128, cy: 182, r: 1.1, delay: '1.1s', dur: '3.6s', dx: '-6px'},
  {cx: 166, cy: 184, r: 1.8, delay: '1.9s', dur: '4.7s', dx: '-26px'},
  {cx: 142, cy: 176, r: 1.3, delay: '2.3s', dur: '3.8s', dx: '-12px'},
  {cx: 158, cy: 178, r: 1.5, delay: '3.1s', dur: '4.2s', dx: '-16px'},
  {cx: 112, cy: 194, r: 1.2, delay: '0.2s', dur: '4.4s', dx: '-8px'},
  {cx: 176, cy: 192, r: 1.6, delay: '1.5s', dur: '4.1s', dx: '-24px'},
  {cx: 135, cy: 168, r: 1.4, delay: '2.7s', dur: '3.9s', dx: '-15px'},
  {cx: 152, cy: 164, r: 1.7, delay: '3.4s', dur: '4.6s', dx: '-21px'},
  {cx: 120, cy: 172, r: 1.2, delay: '0.8s', dur: '4.0s', dx: '-11px'},
];

function pickRandomAuthVariant(): AuthDesignVariant {
  let previous: string | null = null;
  try {
    previous = sessionStorage.getItem(LAST_VARIANT_STORAGE_KEY);
  } catch {
    previous = null;
  }
  const candidates = ALL_VARIANTS.filter((v) => v !== previous);
  const pool = candidates.length > 0 ? candidates : ALL_VARIANTS;
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? 'desk-lamp';
  try {
    sessionStorage.setItem(LAST_VARIANT_STORAGE_KEY, chosen);
  } catch {
    // Ignore storage failure
  }
  return chosen;
}

interface LightCardPalette {
  id: string;
  label: string;
  accent: string;
  accentHover: string;
  glow: string;
  beam: string;
  tint: string;
}

const HANGING_LAMP_PALETTES: LightCardPalette[] = [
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

interface DarkLampColor {
  id: string;
  label: string;
  light: string;
  glow: string;
  beam: string;
  ctaBg: string;
  ctaText: string;
  border: string;
}

const DESK_LAMP_COLORS: DarkLampColor[] = [
  {
    id: 'ice-blue',
    label: 'أبيض مزرق',
    light: '#93C5FD',
    glow: 'rgba(147, 197, 253, 0.45)',
    beam: 'rgba(191, 219, 254, 0.24)',
    ctaBg: '#DBEAFE',
    ctaText: '#0F172A',
    border: 'rgba(147, 197, 253, 0.35)',
  },
  {
    id: 'royal-blue',
    label: 'أزرق ملكي',
    light: '#3B82F6',
    glow: 'rgba(59, 130, 246, 0.5)',
    beam: 'rgba(96, 165, 250, 0.25)',
    ctaBg: '#2563EB',
    ctaText: '#FFFFFF',
    border: 'rgba(59, 130, 246, 0.42)',
  },
  {
    id: 'warm-gold',
    label: 'ذهبي دافئ',
    light: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.48)',
    beam: 'rgba(253, 224, 71, 0.22)',
    ctaBg: '#FDE68A',
    ctaText: '#0F172A',
    border: 'rgba(251, 191, 36, 0.4)',
  },
  {
    id: 'violet-glow',
    label: 'بنفسجي مضيء',
    light: '#A78BFA',
    glow: 'rgba(167, 139, 250, 0.5)',
    beam: 'rgba(196, 181, 253, 0.24)',
    ctaBg: '#7C3AED',
    ctaText: '#FFFFFF',
    border: 'rgba(167, 139, 250, 0.42)',
  },
  {
    id: 'emerald-mint',
    label: 'زمردي هادئ',
    light: '#34D399',
    glow: 'rgba(52, 211, 153, 0.46)',
    beam: 'rgba(110, 231, 183, 0.22)',
    ctaBg: '#A7F3D0',
    ctaText: '#064E3B',
    border: 'rgba(52, 211, 153, 0.38)',
  },
  {
    id: 'warm-orange',
    label: 'برتقالي متوهج',
    light: '#FB923C',
    glow: 'rgba(251, 146, 60, 0.5)',
    beam: 'rgba(253, 186, 116, 0.24)',
    ctaBg: '#F97316',
    ctaText: '#FFFFFF',
    border: 'rgba(251, 146, 60, 0.42)',
  },
];

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
      />
    </svg>
  );
}

function FacebookLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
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
  const [variant, setVariant] = useState<AuthDesignVariant>(() =>
    pickRandomAuthVariant(),
  );

  // Shared lamp & cord interaction state (used by hanging-cord and desk-lamp)
  const [isLampOn, setIsLampOn] = useState(false);
  const [colorIndex, setColorIndex] = useState(0);
  const [pullOffset, setPullOffset] = useState(0);
  const [isDraggingCord, setIsDraggingCord] = useState(false);
  const [pullCount, setPullCount] = useState(0);

  // Cute teal lamp character toggle for 1ADVMigog9 variant
  const [isCuteLampOn, setIsCuteLampOn] = useState(false);

  // Luminous Book golden aura intensity toggle for 5pqRnRs2N variant
  const [isBookBoosted, setIsBookBoosted] = useState(false);

  const dragStartYRef = useRef<number | null>(null);
  const didDragMoveRef = useRef(false);

  // Auth form state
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

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function handleSwitchRandomVariant() {
    const others = ALL_VARIANTS.filter((v) => v !== variant);
    const next = others[Math.floor(Math.random() * others.length)] ?? 'desk-lamp';
    try {
      sessionStorage.setItem(LAST_VARIANT_STORAGE_KEY, next);
    } catch {
      // Ignore storage error
    }
    setVariant(next);
    setIsLampOn(false);
    setColorIndex(0);
    setPullCount(0);
    setPullOffset(0);
    setIsCuteLampOn(false);
    setIsBookBoosted(false);
  }

  function handleCordPullAction() {
    if (variant === 'cute-lamp') {
      setIsCuteLampOn((prev) => !prev);
      return;
    }
    setPullCount((prev) => prev + 1);
    const paletteCount =
      variant === 'hanging-cord'
        ? HANGING_LAMP_PALETTES.length
        : DESK_LAMP_COLORS.length;
    if (!isLampOn) {
      setIsLampOn(true);
      setColorIndex(0);
    } else {
      setColorIndex((prev) => (prev + 1) % paletteCount);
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
    setPullOffset(Math.max(0, Math.min(50, rawDelta * 0.72)));
  }

  function handleCordPointerEnd(e: ReactPointerEvent<HTMLButtonElement>) {
    if (dragStartYRef.current === null) return;
    const shouldTrigger = pullOffset >= 18 || !didDragMoveRef.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStartYRef.current = null;
    setIsDraggingCord(false);
    setPullOffset(0);
    if (shouldTrigger) {
      handleCordPullAction();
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

  function renderDomainErrorBox(darkSurface: boolean) {
    if (!error) return null;
    return (
      <div
        className={`space-y-2 rounded-xl border p-3 text-xs leading-relaxed ${
          darkSurface
            ? 'border-red-400/40 bg-red-500/10 text-red-200'
            : 'border-[#B3261E]/35 bg-[#B3261E]/10 text-[#B3261E]'
        }`}
      >
        <div className="flex items-start gap-2">
          <AlertCircle
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              darkSurface ? 'text-red-300' : ''
            }`}
          />
          <span>{error}</span>
        </div>
        {isDomainError && currentHostname && (
          <div className="space-y-2">
            <p
              className={`text-[11px] font-semibold ${
                darkSurface ? 'text-slate-200' : 'text-[#1E293B]'
              }`}
            >
              يمكنك التسجيل أو الدخول فوراً بالبريد الإلكتروني وكلمة المرور
              بالأسفل، أو إضافة النطاق في لوحة Firebase:
            </p>
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                darkSurface
                  ? 'border-white/15 bg-black/30 text-white'
                  : 'border-[#B3261E]/25 bg-white text-[#1E293B]'
              }`}
            >
              <span className="font-mono font-semibold" dir="ltr">
                {currentHostname}
              </span>
              <button
                type="button"
                onClick={handleCopyDomain}
                className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-2 py-1 text-[10px] font-bold text-white hover:opacity-90"
              >
                {copiedDomain ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>نسخ النطاق</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderSuccessBox(darkSurface: boolean) {
    if (!successMessage) return null;
    return (
      <div
        className={`flex items-start gap-2 rounded-xl border p-3 text-xs leading-relaxed ${
          darkSurface
            ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
            : 'border-emerald-600/30 bg-emerald-50 text-emerald-900'
        }`}
      >
        <CheckCircle2
          className={`mt-0.5 h-4 w-4 shrink-0 ${
            darkSurface ? 'text-emerald-300' : 'text-emerald-700'
          }`}
        />
        <span>{successMessage}</span>
      </div>
    );
  }

  // Common top controls (Close + Randomize Style preview button)
  const topFloatingControls = (
    <div className="fixed top-4 left-4 z-30 flex items-center gap-2">
      <button
        type="button"
        aria-label="إغلاق نافذة تسجيل الدخول"
        onClick={onClose}
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900/85 text-slate-200 transition-colors hover:border-white/30 hover:bg-slate-800 hover:text-white"
      >
        <X className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={handleSwitchRandomVariant}
        title="تبديل إلى تصميم دخول عشوائي آخر"
        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/85 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:bg-slate-800 hover:text-white whitespace-nowrap"
      >
        <Shuffle className="h-4 w-4 shrink-0" />
        <span>شكل آخر</span>
      </button>
    </div>
  );

  // ============================================================================
  // DESIGN 1: Hanging Pull-Cord Ceiling Lamp + Light Color-Changing Card
  // ============================================================================
  if (variant === 'hanging-cord') {
    const activePalette =
      HANGING_LAMP_PALETTES[colorIndex % HANGING_LAMP_PALETTES.length] ??
      HANGING_LAMP_PALETTES[0];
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
          if (e.target === e.currentTarget) onClose();
        }}
        className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/90 px-4 pt-14 pb-10 backdrop-blur-md transition-colors duration-300 sm:items-center sm:py-6"
      >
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

        {topFloatingControls}

        <div className="relative z-10 flex w-full max-w-md flex-col items-center">
          <div className="relative flex w-full flex-col items-center select-none">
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
              <div className="relative flex flex-col items-center">
                <div className="h-2.5 w-8 rounded-t-md border border-slate-500/60 bg-slate-700" />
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
                      handleCordPullAction();
                    }
                  }}
                  aria-label={
                    isLampOn
                      ? 'اسحب الحبل لتغيير لون بطاقة تسجيل الدخول'
                      : 'اسحب الحبل لإضاءة المصباح وفتح تسجيل الدخول'
                  }
                  className="group relative flex min-w-[44px] cursor-grab flex-col items-center touch-none focus-visible:outline-none active:cursor-grabbing"
                >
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
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg transition-transform duration-150 group-hover:scale-105"
                    style={{
                      borderColor: isLampOn ? '#FFFFFF' : '#CBD5E1',
                      backgroundColor: isLampOn
                        ? 'var(--lamp-accent)'
                        : '#334155',
                      boxShadow: isLampOn
                        ? '0 6px 18px var(--lamp-glow)'
                        : '0 4px 12px rgba(0,0,0,0.45)',
                      transform: isDraggingCord ? 'scale(0.95)' : 'scale(1)',
                    }}
                  >
                    <ArrowDown className="h-4 w-4 text-white" />
                  </span>
                </button>
              </div>
            </div>

            <div className="-mt-6 mb-3 flex flex-wrap items-center justify-center gap-3 text-center">
              <button
                type="button"
                onClick={handleCordPullAction}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-slate-900/85 px-4 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-white/30 hover:bg-slate-800 whitespace-nowrap"
              >
                <Lightbulb
                  className="h-4 w-4 shrink-0"
                  style={{color: isLampOn ? 'var(--lamp-accent)' : '#94A3B8'}}
                />
                <span>
                  {isLampOn
                    ? `اسحب الحبل لتغيير اللون (${activePalette.label})`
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

          {!isLampOn ? (
            <div className="mt-2 w-full rounded-2xl border border-slate-700/70 bg-slate-900/85 p-6 text-center shadow-2xl">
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
                اسحب الحبل المعلّق بجانب المصباح لإضاءة البطاقة وفتح خيارات
                الدخول، ومع كل سحبة جديدة يتغيّر لون البطاقة.
              </p>
              <button
                type="button"
                onClick={handleCordPullAction}
                className="mt-5 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <ArrowDown className="h-4 w-4" />
                <span>سحب الحبل وفتح التسجيل</span>
              </button>
            </div>
          ) : (
            <div
              key={pullCount > 0 ? 'open-card' : 'init-card'}
              className="animate-auth-fade-in w-full overflow-hidden rounded-2xl border-2 bg-[#F8FAFC] p-5 text-[#1E293B] shadow-2xl transition-all duration-300 sm:p-6"
              style={{
                borderColor: 'var(--lamp-accent)',
                boxShadow:
                  '0 24px 60px -12px rgba(0, 0, 0, 0.7), 0 0 38px -6px var(--lamp-glow)',
              }}
            >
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

              <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={loadingProvider !== null}
                  onClick={handleGoogle}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-[#1E293B] transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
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
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#1877F2] bg-[#1877F2] px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
                >
                  <FacebookLogo />
                  <span>
                    {loadingProvider === 'facebook' ? 'جارٍ الدخول...' : 'فيسبوك'}
                  </span>
                </button>
              </div>

              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-semibold text-[#475569]">
                  أو عبر البريد الإلكتروني
                </span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <div
                className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 p-1"
                style={{backgroundColor: 'var(--lamp-tint)'}}
              >
                {(['login', 'register', 'reset'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTab(t);
                      setError('');
                      setSuccessMessage('');
                    }}
                    style={
                      tab === t
                        ? {backgroundColor: 'var(--lamp-accent)', color: '#FFFFFF'}
                        : undefined
                    }
                    className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      tab === t
                        ? 'shadow-sm'
                        : 'text-[#475569] hover:text-[#1E293B]'
                    }`}
                  >
                    {t === 'login'
                      ? 'تسجيل دخول'
                      : t === 'register'
                        ? 'حساب جديد'
                        : 'نسيت الرمز'}
                  </button>
                ))}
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

                {renderDomainErrorBox(false)}
                {renderSuccessBox(false)}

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

  // ============================================================================
  // DESIGN 3 (1ADVMigog9): Cute Mint-Teal Lamp Character + Pull Cord Frosted Card
  // ============================================================================
  if (variant === 'cute-lamp') {
    const cuteCordHeight = 56 + pullOffset;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-3 pt-16 pb-10 backdrop-blur-md sm:items-center sm:p-6"
        style={{
          backgroundColor: '#070A0B',
          backgroundImage:
            'radial-gradient(circle at 20% 25%, rgba(255,255,255,0.08) 0 4px, transparent 14px), radial-gradient(circle at 75% 18%, rgba(255,255,255,0.07) 0 6px, transparent 18px), radial-gradient(circle at 42% 78%, rgba(255,255,255,0.06) 0 8px, transparent 22px), radial-gradient(circle at 86% 72%, rgba(255,255,255,0.07) 0 5px, transparent 16px), radial-gradient(circle at 15% 82%, rgba(255,255,255,0.05) 0 7px, transparent 20px), linear-gradient(180deg, rgba(10,16,18,0.92), rgba(5,8,9,0.96))',
        }}
      >
        {topFloatingControls}

        {/* Frosted Dark Mint-Teal Card: starts compact with swinging lamp + rising robot, expands to reveal login form */}
        <div
          dir="ltr"
          className={`animate-auth-fade-in relative grid w-full overflow-hidden rounded-[28px] border transition-[max-width,box-shadow,border-color,background-color] duration-500 ease-out ${
            isCuteLampOn
              ? 'max-w-[690px] md:grid-cols-[245px_1fr]'
              : 'max-w-[350px] grid-cols-1'
          }`}
          style={{
            backgroundColor: isCuteLampOn
              ? 'rgba(10, 26, 27, 0.92)'
              : 'rgba(11, 22, 23, 0.9)',
            borderColor: isCuteLampOn
              ? 'rgba(45, 212, 191, 0.42)'
              : 'rgba(45, 212, 191, 0.24)',
            boxShadow: isCuteLampOn
              ? '0 24px 70px rgba(0, 0, 0, 0.85), 0 0 48px -10px rgba(45, 212, 191, 0.36)'
              : '0 24px 65px rgba(0, 0, 0, 0.85), 0 0 38px -14px rgba(45, 212, 191, 0.28)',
          }}
        >
          {!isCuteLampOn && (
            <h2 id="auth-modal-title" className="sr-only">
              تسجيل الدخول - منصة المهر
            </h2>
          )}

          {/* Ambient Top-Left Mint Glow inside card */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
              isCuteLampOn ? 'opacity-100' : 'opacity-75'
            }`}
            style={{
              background: isCuteLampOn
                ? 'radial-gradient(circle at 18% 35%, rgba(45, 212, 191, 0.24) 0%, rgba(13, 148, 136, 0.06) 46%, transparent 74%)'
                : 'radial-gradient(circle at 50% 34%, rgba(45, 212, 191, 0.2) 0%, rgba(13, 148, 136, 0.05) 48%, transparent 74%)',
            }}
          />

          {/* STAGE ZONE: Swinging Hanging Lamp + Pull Cord + Conical Beam + Rising Cute Robot */}
          <div
            className={`relative flex min-h-[340px] flex-col items-center justify-between px-4 pt-0 pb-5 select-none ${
              isCuteLampOn
                ? 'border-b border-teal-400/15 md:min-h-[435px] md:border-r md:border-b-0'
                : 'min-h-[365px]'
            }`}
          >
            <div className="relative flex w-full max-w-[240px] flex-col items-center">
              {/* Interactive Pull Cord hanging beside the cone lampshade */}
              <div className="absolute top-10 left-3 z-20 flex flex-col items-center sm:left-4">
                <button
                  type="button"
                  onPointerDown={handleCordPointerDown}
                  onPointerMove={handleCordPointerMove}
                  onPointerUp={handleCordPointerEnd}
                  onPointerCancel={handleCordPointerEnd}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCordPullAction();
                    }
                  }}
                  aria-label={
                    isCuteLampOn
                      ? 'اسحب الحبل لإخفاء نموذج تسجيل الدخول'
                      : 'اضغط أو اسحب الحبل لفتح صفحة تسجيل الدخول'
                  }
                  className="group relative flex min-w-[44px] cursor-grab flex-col items-center touch-none focus-visible:outline-none active:cursor-grabbing"
                >
                  <span
                    aria-hidden="true"
                    className="block w-[2px] rounded-full transition-[height] duration-150 ease-out"
                    style={{
                      height: `${cuteCordHeight}px`,
                      background:
                        'linear-gradient(180deg, #94A3B8 0%, #5EEAD4 100%)',
                    }}
                  />
                  <span className="-mt-2 flex h-11 w-11 items-center justify-center">
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-full border transition-transform duration-150 group-hover:scale-125"
                      style={{
                        borderColor: '#FFFFFF',
                        backgroundColor: isCuteLampOn ? '#5EEAD4' : '#2DD4BF',
                        boxShadow: isCuteLampOn
                          ? '0 0 14px 4px rgba(94, 234, 212, 0.78)'
                          : '0 0 10px 2px rgba(94, 234, 212, 0.52)',
                        transform: isDraggingCord ? 'scale(0.9)' : 'scale(1)',
                      }}
                    />
                  </span>
                </button>
              </div>

              {/* Exact Conical Hanging Lamp (swings first) + Volumetric Mint Beam + Cute Robot Orb (rises after) */}
              <button
                type="button"
                onClick={handleCordPullAction}
                aria-label={
                  isCuteLampOn
                    ? 'إغلاق نموذج تسجيل الدخول'
                    : 'اضغط على المصباح أو الروبوت لفتح صفحة تسجيل الدخول'
                }
                className="group relative w-[220px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2DD4BF]"
              >
                <svg
                  viewBox="0 0 220 295"
                  className="h-auto w-full overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="cuteConeShade" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#132221" />
                      <stop offset="32%" stopColor="#4F6361" />
                      <stop offset="56%" stopColor="#263837" />
                      <stop offset="100%" stopColor="#0C1716" />
                    </linearGradient>
                    <linearGradient id="cuteLightConeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop
                        offset="0%"
                        stopColor="#5EEAD4"
                        stopOpacity={isCuteLampOn ? 0.52 : 0.4}
                      />
                      <stop
                        offset="52%"
                        stopColor="#2DD4BF"
                        stopOpacity={isCuteLampOn ? 0.24 : 0.17}
                      />
                      <stop offset="100%" stopColor="#0D9488" stopOpacity="0" />
                    </linearGradient>
                    <radialGradient id="cuteOrbShell" cx="50%" cy="18%" r="76%">
                      <stop
                        offset="0%"
                        stopColor={isCuteLampOn ? '#CCFBF1' : '#A7F3D0'}
                      />
                      <stop
                        offset="42%"
                        stopColor={isCuteLampOn ? '#34D399' : '#2DD4BF'}
                      />
                      <stop
                        offset="100%"
                        stopColor={isCuteLampOn ? '#0D7466' : '#0F5E55'}
                      />
                    </radialGradient>
                    <radialGradient id="cuteFloorGlow" cx="50%" cy="50%" r="50%">
                      <stop
                        offset="0%"
                        stopColor="#5EEAD4"
                        stopOpacity={isCuteLampOn ? 0.56 : 0.38}
                      />
                      <stop offset="100%" stopColor="#0D9488" stopOpacity="0" />
                    </radialGradient>
                    <filter id="cuteSoftBlur" x="-30%" y="-20%" width="160%" height="150%">
                      <feGaussianBlur stdDeviation="8" />
                    </filter>
                    <filter id="cuteBulbHalo" x="-80%" y="-80%" width="260%" height="260%">
                      <feGaussianBlur stdDeviation="6" result="b" />
                      <feMerge>
                        <feMergeNode in="b" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Swinging Hanging Lamp Assembly (wire, cone shade, bulb & volumetric teal beam) */}
                  <g
                    className={
                      isCuteLampOn
                        ? 'transition-transform duration-700 ease-out'
                        : 'animate-lamp-sway'
                    }
                    style={{
                      transformOrigin: '110px 0px',
                      transform: isCuteLampOn ? 'rotate(0deg)' : undefined,
                    }}
                  >
                    {/* Top Suspension Rod / Wire */}
                    <rect x="108.5" y="0" width="3" height="22" fill="#4B5D5B" />
                    <rect
                      x="99"
                      y="16"
                      width="22"
                      height="12"
                      rx="3"
                      fill="url(#cuteConeShade)"
                    />

                    {/* Soft Volumetric Conical Light Beam */}
                    <polygon
                      points="83,76 137,76 218,266 2,266"
                      fill="url(#cuteLightConeGrad)"
                      filter="url(#cuteSoftBlur)"
                      style={{transition: 'opacity 400ms ease'}}
                    />

                    {/* Bulb Glow Inside Rim */}
                    <ellipse
                      cx="110"
                      cy="76"
                      rx="14"
                      ry="9.5"
                      fill="#FFFFFF"
                      filter="url(#cuteBulbHalo)"
                    />
                    <ellipse
                      cx="110"
                      cy="77"
                      rx="22"
                      ry="12"
                      fill="#5EEAD4"
                      fillOpacity={isCuteLampOn ? 0.42 : 0.3}
                      filter="url(#cuteSoftBlur)"
                    />

                    {/* Flared Metallic Cone Lampshade */}
                    <path
                      d="M 98 26 L 122 26 L 154 73 Q 110 81 66 73 Z"
                      fill="url(#cuteConeShade)"
                      stroke="#5EEAD4"
                      strokeOpacity={isCuteLampOn ? 0.42 : 0.3}
                      strokeWidth="1"
                    />
                    {/* Dark Inner Rim at Bottom of Shade */}
                    <ellipse
                      cx="110"
                      cy="74"
                      rx="43"
                      ry="5.5"
                      fill="#081212"
                      fillOpacity="0.65"
                    />
                    <ellipse
                      cx="110"
                      cy="75"
                      rx="13"
                      ry="7.5"
                      fill="#ECFDF5"
                    />
                  </g>

                  {/* Cute Mint Robot Orb Mascot — rises into the beam after the lamp begins swinging */}
                  <g className="animate-robot-appear">
                    {/* Floor Reflection Puddle beneath Mascot */}
                    <ellipse
                      cx="110"
                      cy="268"
                      rx="58"
                      ry="11"
                      fill="url(#cuteFloorGlow)"
                    />

                    <g
                      className="animate-gentle-float"
                      style={{transformOrigin: '110px 206px'}}
                    >
                      {/* Soft Outer Mascot Aura */}
                      <circle
                        cx="110"
                        cy="206"
                        r="47"
                        fill="#2DD4BF"
                        fillOpacity={isCuteLampOn ? 0.28 : 0.18}
                        filter="url(#cuteSoftBlur)"
                      />

                      {/* Left & Right Rounded Side Ear-Pods */}
                      <rect
                        x="61"
                        y="194"
                        width="12"
                        height="24"
                        rx="6"
                        fill="url(#cuteOrbShell)"
                        stroke="#99F6E4"
                        strokeOpacity="0.5"
                        strokeWidth="1"
                      />
                      <rect
                        x="147"
                        y="194"
                        width="12"
                        height="24"
                        rx="6"
                        fill="url(#cuteOrbShell)"
                        stroke="#99F6E4"
                        strokeOpacity="0.5"
                        strokeWidth="1"
                      />

                      {/* Main Spherical Mint Shell */}
                      <circle
                        cx="110"
                        cy="206"
                        r="42"
                        fill="url(#cuteOrbShell)"
                      />
                      {/* Top Rim Light Arc from Lamp */}
                      <path
                        d="M 76 184 A 41 41 0 0 1 144 184"
                        fill="none"
                        stroke="#CCFBF1"
                        strokeOpacity={isCuteLampOn ? 0.92 : 0.78}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />

                      {/* Recessed Dark Visor / Face Screen */}
                      <circle
                        cx="110"
                        cy="207"
                        r="32"
                        fill="#071B19"
                        stroke="#0D9488"
                        strokeOpacity={isCuteLampOn ? 0.5 : 0.35}
                        strokeWidth="1.2"
                      />
                      {/* Subtle Glass Reflection on Face */}
                      <path
                        d="M 88 188 A 27 27 0 0 1 132 188"
                        fill="none"
                        stroke="#99F6E4"
                        strokeOpacity="0.22"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />

                      {/* Large Expressive Eyes Looking Upward Toward the Lamp */}
                      <circle
                        cx="96"
                        cy="201"
                        r="8.4"
                        fill="#FFFFFF"
                        filter="url(#cuteBulbHalo)"
                      />
                      <circle cx="98.2" cy="198.2" r="3.8" fill="#071B19" />
                      <circle cx="99.6" cy="196.8" r="1.2" fill="#FFFFFF" />

                      <circle
                        cx="124"
                        cy="201"
                        r="8.4"
                        fill="#FFFFFF"
                        filter="url(#cuteBulbHalo)"
                      />
                      <circle cx="122" cy="198.2" r="3.8" fill="#071B19" />
                      <circle cx="123.5" cy="196.8" r="1.2" fill="#FFFFFF" />

                      {/* Happy Glowing Smile */}
                      <path
                        d="M 98 218 Q 110 227 122 218"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="3.6"
                        strokeLinecap="round"
                        filter="url(#cuteBulbHalo)"
                      />
                    </g>
                  </g>
                </svg>
              </button>
            </div>

            <button
              type="button"
              dir="rtl"
              onClick={handleCordPullAction}
              className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-teal-400/35 bg-teal-950/75 px-4 py-2 text-xs font-bold text-teal-100 shadow-[0_0_24px_rgba(45,212,191,0.2)] transition-all hover:scale-[1.02] hover:border-teal-300/60 hover:bg-teal-900/75 whitespace-nowrap"
            >
              {isCuteLampOn ? (
                <ArrowDown className="h-4 w-4 shrink-0 text-[#5EEAD4]" />
              ) : (
                <Lightbulb className="h-4 w-4 shrink-0 text-[#5EEAD4]" />
              )}
              <span>
                {isCuteLampOn
                  ? 'إغلاق نموذج الدخول'
                  : 'اضغط هنا أو على الروبوت للدخول'}
              </span>
            </button>
          </div>

          {/* RIGHT ZONE: Opens smoothly when the user clicks the lamp / robot / button */}
          {isCuteLampOn && (
            <div
              dir="rtl"
              className="animate-auth-fade-in relative flex flex-col justify-center p-5 text-white sm:p-7"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2
                      id="auth-modal-title"
                      className="font-amiri text-2xl font-bold text-white sm:text-3xl"
                    >
                      أهلاً <span className="text-[#2DD4BF]">بعودتك.</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-300">
                      بوابة الدخول الذكية إلى منصة المهر التعليمية
                    </p>
                  </div>
                  <img
                    src="/assets/almohr-logo.png"
                    alt="شعار منصة المهر"
                    className="h-8 w-auto shrink-0 rounded-lg bg-white/95 px-2 py-1 object-contain"
                  />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl border border-teal-400/20 bg-[#071112] p-1">
                  {(['login', 'register', 'reset'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTab(t);
                        setError('');
                        setSuccessMessage('');
                      }}
                      className={`min-h-[34px] rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                        tab === t
                          ? 'bg-[#14B8A6] text-[#042F2E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {t === 'login'
                        ? 'دخول'
                        : t === 'register'
                          ? 'حساب جديد'
                          : 'نسيت الرمز'}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3">
                  {tab === 'register' && (
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="mb-1 block text-[11px] font-semibold text-teal-200/80"
                      >
                        الاسم الكامل
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="اكتب اسمك الكامل"
                        maxLength={100}
                        className="min-h-[42px] w-full rounded-xl border border-teal-400/20 bg-[#071112]/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 transition-colors focus:border-[#2DD4BF] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1 block text-[11px] font-semibold text-teal-200/80"
                    >
                      البريد الإلكتروني
                    </label>
                    <div className="relative">
                      <Mail
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-teal-300/70"
                      />
                      <input
                        id="auth-email"
                        type="email"
                        dir="ltr"
                        autoComplete="email"
                        inputMode="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="student@example.com"
                        className="min-h-[42px] w-full rounded-xl border border-teal-400/20 bg-[#071112]/90 py-2 pr-9 pl-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-[#2DD4BF] focus:outline-none"
                      />
                    </div>
                  </div>

                  {tab !== 'reset' && (
                    <div>
                      <label
                        htmlFor="auth-password"
                        className="mb-1 block text-[11px] font-semibold text-teal-200/80"
                      >
                        كلمة المرور
                      </label>
                      <div className="relative">
                        <Lock
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-teal-300/70"
                        />
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          autoComplete={
                            tab === 'register'
                              ? 'new-password'
                              : 'current-password'
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="min-h-[42px] w-full rounded-xl border border-teal-400/20 bg-[#071112]/90 py-2 pr-9 pl-10 text-sm text-white placeholder-slate-500 transition-colors focus:border-[#2DD4BF] focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={
                            showPassword
                              ? 'إخفاء كلمة المرور'
                              : 'إظهار كلمة المرور'
                          }
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1 text-slate-400 hover:text-[#2DD4BF]"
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

                  {renderDomainErrorBox(true)}
                  {renderSuccessBox(true)}

                  <button
                    type="submit"
                    disabled={loadingProvider !== null}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2DD4BF] to-[#14B8A6] px-5 py-2 text-sm font-bold text-[#042F2E] shadow-[0_0_24px_rgba(45,212,191,0.35)] transition-all hover:brightness-105 disabled:opacity-50"
                  >
                    <span>
                      {loadingProvider === 'email'
                        ? 'جارٍ التنفيذ...'
                        : tab === 'register'
                          ? 'إنشاء الحساب ←'
                          : tab === 'reset'
                            ? 'إرسال الرابط ←'
                            : 'تسجيل الدخول ←'}
                    </span>
                  </button>
                </form>

                <div className="my-3.5 flex items-center gap-2">
                  <span className="h-px flex-1 bg-teal-400/15" />
                  <span className="text-[10px] text-slate-400">أو عبر</span>
                  <span className="h-px flex-1 bg-teal-400/15" />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loadingProvider !== null}
                    onClick={handleGoogle}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-teal-400/20 bg-[#071112] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:border-[#2DD4BF] disabled:opacity-60 whitespace-nowrap"
                  >
                    <GoogleLogo />
                    <span>
                      {loadingProvider === 'google' ? 'جارٍ...' : 'حساب جوجل'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={loadingProvider !== null}
                    onClick={handleFacebook}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                  >
                    <FacebookLogo />
                    <span>
                      {loadingProvider === 'facebook' ? 'جارٍ...' : 'فيسبوك'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // DESIGN 4: Animated Rotating Segmented Light Ring Login Form
  // ============================================================================
  if (variant === 'light-ring') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#16202e]/96 px-3 pt-16 pb-10 backdrop-blur-md sm:items-center sm:p-6"
      >
        {topFloatingControls}

        <div className="animate-auth-fade-in relative flex w-full max-w-[540px] items-center justify-center py-6 sm:min-h-[540px]">
          {/* Animated 48-Segment Rotating Cyan Light Ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 540 540"
            className="pointer-events-none absolute inset-0 m-auto h-[370px] w-[370px] max-w-full sm:h-[540px] sm:w-[540px]"
          >
            {RING_SEGMENTS.map((idx) => {
              const angleDeg = idx * (360 / RING_SEGMENTS.length);
              const delaySec = -((RING_SEGMENTS.length - idx) * (3 / RING_SEGMENTS.length));
              return (
                <line
                  key={idx}
                  x1="270"
                  y1="14"
                  x2="270"
                  y2="34"
                  strokeWidth="6"
                  strokeLinecap="round"
                  transform={`rotate(${angleDeg} 270 270)`}
                  className="animate-ring-segment"
                  style={{animationDelay: `${delaySec.toFixed(3)}s`}}
                />
              );
            })}
          </svg>

          {/* Centered Form Card surrounded by the Glowing Ring */}
          <div className="relative z-10 w-full max-w-[330px] rounded-2xl border border-[#38bdf8]/25 bg-[#1f293a]/92 p-5 text-white shadow-[0_18px_50px_rgba(0,0,0,0.55)] backdrop-blur-md sm:max-w-[350px] sm:p-6">
            <div className="text-center">
              <img
                src="/assets/almohr-logo.png"
                alt="شعار منصة المهر"
                className="mx-auto mb-2 h-8 w-auto rounded-lg bg-white/95 px-2 py-1 object-contain"
              />
              <h2
                id="auth-modal-title"
                className="font-amiri text-2xl font-bold text-[#38bdf8]"
              >
                تسجيل الدخول
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-300">
                منصة المهر التعليمية · بوابة الطلاب
              </p>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-full border border-[#2c4766] bg-[#16202e] p-1">
              {(['login', 'register', 'reset'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    setError('');
                    setSuccessMessage('');
                  }}
                  className={`min-h-[32px] rounded-full px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    tab === t
                      ? 'bg-[#38bdf8] text-[#0f172a]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t === 'login'
                    ? 'دخول'
                    : t === 'register'
                      ? 'حساب جديد'
                      : 'استعادة'}
                </button>
              ))}
            </div>

            <form onSubmit={handleEmailSubmit} className="mt-3.5 space-y-2.5">
              {tab === 'register' && (
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  aria-label="الاسم الكامل للطالب"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="الاسم الكامل"
                  maxLength={100}
                  className="min-h-[42px] w-full rounded-full border-2 border-[#2c4766] bg-transparent px-4 py-2 text-sm text-white placeholder-slate-400 transition-colors focus:border-[#38bdf8] focus:shadow-[0_0_12px_rgba(56,189,248,0.28)] focus:outline-none"
                />
              )}

              <input
                id="auth-email"
                type="email"
                dir="ltr"
                autoComplete="email"
                inputMode="email"
                aria-label="البريد الإلكتروني"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="البريد الإلكتروني"
                className="min-h-[42px] w-full rounded-full border-2 border-[#2c4766] bg-transparent px-4 py-2 text-sm text-white placeholder-slate-400 transition-colors focus:border-[#38bdf8] focus:shadow-[0_0_12px_rgba(56,189,248,0.28)] focus:outline-none"
              />

              {tab !== 'reset' && (
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={
                      tab === 'register' ? 'new-password' : 'current-password'
                    }
                    aria-label="كلمة المرور"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="كلمة المرور"
                    className="min-h-[42px] w-full rounded-full border-2 border-[#2c4766] bg-transparent py-2 pr-4 pl-10 text-sm text-white placeholder-slate-400 transition-colors focus:border-[#38bdf8] focus:shadow-[0_0_12px_rgba(56,189,248,0.28)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                    }
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 left-3 -translate-y-1/2 p-1 text-slate-300 hover:text-[#38bdf8]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}

              {renderDomainErrorBox(true)}
              {renderSuccessBox(true)}

              <button
                type="submit"
                disabled={loadingProvider !== null}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#38bdf8] px-5 py-2 text-sm font-bold text-[#0f172a] shadow-[0_0_20px_rgba(56,189,248,0.35)] transition-all hover:bg-[#7dd3fc] disabled:opacity-50"
              >
                <span>
                  {loadingProvider === 'email'
                    ? 'جارٍ التنفيذ...'
                    : tab === 'register'
                      ? 'إنشاء الحساب'
                      : tab === 'reset'
                        ? 'إرسال الرابط'
                        : 'تسجيل الدخول'}
                </span>
              </button>
            </form>

            <div className="my-3 flex items-center gap-2">
              <span className="h-px flex-1 bg-[#2c4766]" />
              <span className="text-[10px] text-slate-300">أو عبر</span>
              <span className="h-px flex-1 bg-[#2c4766]" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleGoogle}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#2c4766] bg-[#16202e] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:border-[#38bdf8] disabled:opacity-60 whitespace-nowrap"
              >
                <GoogleLogo />
                <span>
                  {loadingProvider === 'google' ? 'جارٍ...' : 'جوجل'}
                </span>
              </button>

              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleFacebook}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              >
                <FacebookLogo />
                <span>
                  {loadingProvider === 'facebook' ? 'جارٍ...' : 'فيسبوك'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // DESIGN 5: Flowing Organic Blue Light Ring inside Deep Midnight Navy Void
  // ============================================================================
  if (variant === 'flowing-light') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#03061A]/96 px-3 pt-16 pb-10 backdrop-blur-md sm:items-center sm:p-6"
      >
        {topFloatingControls}

        <div className="animate-auth-fade-in relative flex w-full max-w-[580px] items-center justify-center py-6 sm:min-h-[580px]">
          {/* Soft Inner Sapphire Radial Aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-auto h-[340px] w-[340px] rounded-full sm:h-[480px] sm:w-[480px]"
            style={{
              background:
                'radial-gradient(circle, rgba(37, 99, 235, 0.22) 0%, rgba(14, 165, 233, 0.08) 48%, rgba(3, 6, 26, 0) 74%)',
            }}
          />

          {/* Flowing Organic Plasma Light Ribbons (SVG) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 600 600"
            className="pointer-events-none absolute inset-0 m-auto h-[390px] w-[390px] max-w-full sm:h-[580px] sm:w-[580px]"
          >
            <defs>
              <linearGradient id="flowPlasmaA" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E0F2FE" />
                <stop offset="28%" stopColor="#38BDF8" />
                <stop offset="62%" stopColor="#2563EB" stopOpacity="0.65" />
                <stop offset="88%" stopColor="#60A5FA" />
                <stop offset="100%" stopColor="#E0F2FE" />
              </linearGradient>
              <linearGradient id="flowPlasmaB" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.15" />
                <stop offset="38%" stopColor="#38BDF8" stopOpacity="0.85" />
                <stop offset="72%" stopColor="#1D4ED8" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.95" />
              </linearGradient>
              <filter id="flowGlowFilter" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="5.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Primary Undulating Ribbon */}
            <g
              className="animate-orbit-slow"
              style={{transformOrigin: '300px 300px'}}
              filter="url(#flowGlowFilter)"
            >
              <path
                d="M 300 44 C 438 40, 558 148, 552 296 C 546 446, 444 554, 294 550 C 150 546, 46 438, 52 292 C 58 152, 162 48, 300 44 Z"
                fill="none"
                stroke="url(#flowPlasmaA)"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
            </g>

            {/* Counter-Orbiting Silk Wave */}
            <g
              className="animate-orbit-reverse"
              style={{transformOrigin: '300px 300px'}}
              filter="url(#flowGlowFilter)"
            >
              <path
                d="M 306 54 C 452 62, 548 170, 540 312 C 532 442, 422 544, 286 538 C 144 532, 46 416, 60 278 C 74 146, 174 46, 306 54 Z"
                fill="none"
                stroke="url(#flowPlasmaB)"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>

            {/* High-Intensity Crest Arc */}
            <g
              className="animate-orbit-fast"
              style={{transformOrigin: '300px 300px'}}
              filter="url(#flowGlowFilter)"
            >
              <circle
                cx="300"
                cy="300"
                r="248"
                fill="none"
                stroke="#E0F2FE"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="135 560 95 760"
              />
            </g>
          </svg>

          {/* Centered Midnight-Sapphire Translucent Card */}
          <div className="relative z-10 w-full max-w-[340px] rounded-2xl border border-[#38BDF8]/25 bg-[#060B24]/84 p-5 text-white shadow-[0_20px_55px_rgba(0,0,0,0.68)] backdrop-blur-xl sm:max-w-[365px] sm:p-6">
            <div className="text-center">
              <img
                src="/assets/almohr-logo.png"
                alt="شعار منصة المهر"
                className="mx-auto mb-2.5 h-8 w-auto rounded-lg bg-white/95 px-2 py-1 object-contain"
              />
              <h2
                id="auth-modal-title"
                className="font-amiri text-2xl font-bold text-white"
              >
                تسجيل الدخول
              </h2>
              <p className="mt-0.5 text-[11px] text-sky-200/80">
                منصة المهر التعليمية · تدفّق العلم والنور
              </p>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-xl border border-sky-400/20 bg-[#0B1336]/90 p-1">
              {(['login', 'register', 'reset'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    setError('');
                    setSuccessMessage('');
                  }}
                  className={`min-h-[34px] rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    tab === t
                      ? 'bg-[#2563EB] text-white shadow-[0_0_12px_rgba(37,99,235,0.55)]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t === 'login'
                    ? 'دخول'
                    : t === 'register'
                      ? 'حساب جديد'
                      : 'استعادة'}
                </button>
              ))}
            </div>

            <form onSubmit={handleEmailSubmit} className="mt-3.5 space-y-2.5">
              {tab === 'register' && (
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  aria-label="الاسم الكامل للطالب"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="الاسم الكامل"
                  maxLength={100}
                  className="min-h-[42px] w-full rounded-xl border border-sky-400/25 bg-[#0B1336]/80 px-3.5 py-2 text-sm text-white placeholder-slate-400 transition-colors focus:border-[#38BDF8] focus:shadow-[0_0_14px_rgba(56,189,248,0.28)] focus:outline-none"
                />
              )}

              <input
                id="auth-email"
                type="email"
                dir="ltr"
                autoComplete="email"
                inputMode="email"
                aria-label="البريد الإلكتروني"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="البريد الإلكتروني"
                className="min-h-[42px] w-full rounded-xl border border-sky-400/25 bg-[#0B1336]/80 px-3.5 py-2 text-sm text-white placeholder-slate-400 transition-colors focus:border-[#38BDF8] focus:shadow-[0_0_14px_rgba(56,189,248,0.28)] focus:outline-none"
              />

              {tab !== 'reset' && (
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={
                      tab === 'register' ? 'new-password' : 'current-password'
                    }
                    aria-label="كلمة المرور"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="كلمة المرور"
                    className="min-h-[42px] w-full rounded-xl border border-sky-400/25 bg-[#0B1336]/80 py-2 pr-3.5 pl-10 text-sm text-white placeholder-slate-400 transition-colors focus:border-[#38BDF8] focus:shadow-[0_0_14px_rgba(56,189,248,0.28)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                    }
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1 text-slate-300 hover:text-[#38BDF8]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}

              {renderDomainErrorBox(true)}
              {renderSuccessBox(true)}

              <button
                type="submit"
                disabled={loadingProvider !== null}
                style={{
                  background: 'linear-gradient(90deg, #2563EB 0%, #0284C7 100%)',
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-bold text-white shadow-[0_0_22px_rgba(56,189,248,0.38)] transition-all hover:brightness-110 disabled:opacity-50"
              >
                <span>
                  {loadingProvider === 'email'
                    ? 'جارٍ التنفيذ...'
                    : tab === 'register'
                      ? 'إنشاء الحساب'
                      : tab === 'reset'
                        ? 'إرسال الرابط'
                        : 'تسجيل الدخول'}
                </span>
              </button>
            </form>

            <div className="my-3.5 flex items-center gap-2">
              <span className="h-px flex-1 bg-sky-400/20" />
              <span className="text-[10px] text-slate-300">أو عبر</span>
              <span className="h-px flex-1 bg-sky-400/20" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleGoogle}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0B1336]/90 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:border-[#38BDF8] disabled:opacity-60 whitespace-nowrap"
              >
                <GoogleLogo />
                <span>
                  {loadingProvider === 'google' ? 'جارٍ...' : 'جوجل'}
                </span>
              </button>

              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleFacebook}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              >
                <FacebookLogo />
                <span>
                  {loadingProvider === 'facebook' ? 'جارٍ...' : 'فيسبوك'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // DESIGN 6 (pin.it/4CXrkX20R): Royal Blue Split Curved Sphere Login Card
  // ============================================================================
  if (variant === 'royal-split') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-3 pt-16 pb-10 backdrop-blur-sm sm:items-center sm:p-6"
        style={{
          background:
            'radial-gradient(circle at 25% 20%, #1D74E8 0%, #0B56B8 52%, #063880 100%)',
        }}
      >
        {topFloatingControls}

        <div
          dir="ltr"
          className="animate-auth-fade-in relative grid w-full max-w-[790px] overflow-hidden rounded-2xl bg-white text-[#1E293B] shadow-[0_28px_70px_rgba(3,28,74,0.48)] md:grid-cols-[1fr_1.05fr]"
        >
          {/* LEFT ZONE: Curved Royal Blue Welcome Arc + Shaded 3D Spheres */}
          <div className="relative flex min-h-[220px] flex-col justify-center overflow-hidden bg-white p-7 text-white md:min-h-[470px] md:p-9">
            {/* Large Sweeping Royal Blue Curved Backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-24 h-[140%] w-[125%] rounded-full"
              style={{
                background:
                  'linear-gradient(145deg, #217BF4 0%, #0D58C0 55%, #063982 100%)',
              }}
            />

            {/* Bottom-Left Overlapping Shaded Sphere */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 -left-10 h-44 w-44 rounded-full shadow-lg"
              style={{
                background:
                  'radial-gradient(circle at 30% 25%, #4CA2FF 0%, #1262CA 58%, #073B87 100%)',
              }}
            />

            {/* Floating Center-Bottom Shaded Sphere */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-6 bottom-5 hidden h-32 w-32 rounded-full shadow-[0_14px_30px_rgba(4,34,88,0.4)] md:block"
              style={{
                background:
                  'radial-gradient(circle at 32% 28%, #54A7FF 0%, #0F5EC7 58%, #053379 100%)',
              }}
            />

            {/* Welcome Copy */}
            <div dir="rtl" className="relative z-10 max-w-[260px] space-y-2.5 text-right md:mb-16">
              <div className="inline-flex items-center rounded-xl bg-white/95 px-2.5 py-1 shadow-sm">
                <img
                  src="/assets/almohr-logo.png"
                  alt="شعار منصة المهر"
                  className="h-7 w-auto object-contain"
                />
              </div>
              <h2 className="font-amiri text-3xl font-bold tracking-tight text-white">
                أهلاً بك
              </h2>
              <p className="text-xs font-bold tracking-wide text-sky-100">
                منصة المهر التعليمية · الأستاذ محمد المهر
              </p>
              <p className="text-xs leading-relaxed text-blue-100/85">
                شروحات مبسّطة لطلاب الإعدادية والثانوية بالأزهر الشريف مع متابعة
                التقدّم والشهادات التفاعلية.
              </p>
            </div>
          </div>

          {/* RIGHT ZONE: Clean White Form Panel */}
          <div
            dir="rtl"
            className="relative flex flex-col justify-center bg-white p-6 text-[#1E293B] sm:p-8"
          >
            {/* Bottom-right subtle decorative sphere matching reference */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -bottom-10 h-28 w-28 rounded-full opacity-90"
              style={{
                background:
                  'radial-gradient(circle at 35% 30%, #4CA2FF 0%, #1060C8 65%, #063982 100%)',
              }}
            />

            <div className="relative z-10">
              <h2
                id="auth-modal-title"
                className="font-amiri text-2xl font-bold text-[#1E293B] sm:text-3xl"
              >
                {tab === 'register'
                  ? 'إنشاء حساب'
                  : tab === 'reset'
                    ? 'استعادة الرمز'
                    : 'تسجيل الدخول'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                أدخل بيانات حسابك للمتابعة إلى الدروس
              </p>

              <form onSubmit={handleEmailSubmit} className="mt-5 space-y-3">
                {tab === 'register' && (
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    aria-label="الاسم الكامل للطالب"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="الاسم الكامل للطالب"
                    maxLength={100}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F1F5F9] px-4 py-2.5 text-sm text-[#1E293B] placeholder-slate-400 transition-colors focus:border-[#0B56B8] focus:bg-white focus:outline-none"
                  />
                )}

                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    inputMode="email"
                    aria-label="البريد الإلكتروني"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="البريد الإلكتروني"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F1F5F9] py-2.5 pr-10 pl-3.5 text-sm text-[#1E293B] placeholder-slate-400 transition-colors focus:border-[#0B56B8] focus:bg-white focus:outline-none"
                  />
                </div>

                {tab !== 'reset' && (
                  <div className="relative">
                    <Lock
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete={
                        tab === 'register' ? 'new-password' : 'current-password'
                      }
                      aria-label="كلمة المرور"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="كلمة المرور"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F1F5F9] py-2.5 pr-10 pl-14 text-sm text-[#1E293B] placeholder-slate-400 transition-colors focus:border-[#0B56B8] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute top-1/2 left-3 -translate-y-1/2 text-[11px] font-bold text-[#0B56B8] hover:underline"
                    >
                      {showPassword ? 'إخفاء' : 'إظهار'}
                    </button>
                  </div>
                )}

                {tab === 'login' && (
                  <div className="flex items-center justify-end text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setTab('reset');
                        setError('');
                        setSuccessMessage('');
                      }}
                      className="font-semibold text-[#0B56B8] hover:underline"
                    >
                      نسيت كلمة المرور؟
                    </button>
                  </div>
                )}

                {renderDomainErrorBox(false)}
                {renderSuccessBox(false)}

                <button
                  type="submit"
                  disabled={loadingProvider !== null}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B56B8] px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(11,86,184,0.28)] transition-colors hover:bg-[#084496] disabled:opacity-50"
                >
                  <span>
                    {loadingProvider === 'email'
                      ? 'جارٍ التنفيذ...'
                      : tab === 'register'
                        ? 'إنشاء الحساب'
                        : tab === 'reset'
                          ? 'إرسال رابط الاستعادة'
                          : 'تسجيل الدخول'}
                  </span>
                </button>
              </form>

              <div className="my-4 flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-medium text-slate-400">
                  أو الدخول عبر
                </span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loadingProvider !== null}
                  onClick={handleGoogle}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#1E293B] transition-colors hover:border-[#0B56B8] hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                >
                  <GoogleLogo />
                  <span>
                    {loadingProvider === 'google' ? 'جارٍ...' : 'حساب جوجل'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={loadingProvider !== null}
                  onClick={handleFacebook}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#1877F2] bg-[#1877F2] px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                >
                  <FacebookLogo />
                  <span>
                    {loadingProvider === 'facebook' ? 'جارٍ...' : 'فيسبوك'}
                  </span>
                </button>
              </div>

              <div className="mt-4 text-center text-xs text-slate-500">
                {tab === 'login' ? (
                  <>
                    ليس لديك حساب؟{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setTab('register');
                        setError('');
                        setSuccessMessage('');
                      }}
                      className="font-bold text-[#0B56B8] hover:underline"
                    >
                      أنشئ حساباً الآن
                    </button>
                  </>
                ) : (
                  <>
                    لديك حساب بالفعل؟{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setTab('login');
                        setError('');
                        setSuccessMessage('');
                      }}
                      className="font-bold text-[#0B56B8] hover:underline"
                    >
                      العودة لتسجيل الدخول
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // DESIGN 7 (pin.it/3JO5r0O35): Holographic Circular HUD Ring Login Form
  // ============================================================================
  if (variant === 'hud-ring') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-3 pt-16 pb-10 backdrop-blur-md sm:items-center sm:p-6"
        style={{
          backgroundColor: '#010817',
          backgroundImage:
            'repeating-linear-gradient(to bottom, rgba(56, 189, 248, 0.03) 0px, rgba(56, 189, 248, 0.03) 1px, transparent 1px, transparent 3px), radial-gradient(circle at 50% 50%, #031B38 0%, #010A1C 52%, #00030A 100%)',
        }}
      >
        {topFloatingControls}

        <div className="animate-auth-fade-in relative flex w-full max-w-[620px] items-center justify-center py-6 sm:min-h-[600px]">
          {/* Soft HUD Core Radial Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-auto h-[350px] w-[350px] rounded-full sm:h-[520px] sm:w-[520px]"
            style={{
              background:
                'radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, rgba(14, 165, 233, 0.08) 48%, rgba(1, 8, 23, 0) 74%)',
            }}
          />

          {/* Multi-Layered Concentric Holographic Circular HUD Rings */}
          <svg
            aria-hidden="true"
            viewBox="0 0 640 640"
            className="pointer-events-none absolute inset-0 m-auto h-[395px] w-[395px] max-w-full sm:h-[610px] sm:w-[610px]"
          >
            <defs>
              <filter id="hudGlowFilter" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Static Outer Hairline Reference Track */}
            <circle
              cx="320"
              cy="320"
              r="292"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity="0.24"
              strokeWidth="1"
            />
            {HUD_OUTER_TICKS.map((deg) => (
              <line
                key={`outer-tick-${deg}`}
                x1="320"
                y1="24"
                x2="320"
                y2="30"
                stroke="#7DD3FC"
                strokeOpacity="0.4"
                strokeWidth="1.2"
                transform={`rotate(${deg} 320 320)`}
              />
            ))}

            {/* Layer 1: Outer Sweeping Cyan Arcs + Dotted Crest + Square Trail */}
            <g
              className="animate-orbit-slow"
              style={{transformOrigin: '320px 320px'}}
              filter="url(#hudGlowFilter)"
            >
              {/* Top-Right Bright Stepped Glow Arc */}
              <path
                d="M 304 28 A 292 292 0 0 1 584 198"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <path
                d="M 412 42 A 292 292 0 0 1 516 108"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="8.5"
                strokeLinecap="round"
              />
              {/* Bottom Sweeping Neon Arc */}
              <path
                d="M 556 488 A 292 292 0 0 1 256 605"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="6"
                strokeLinecap="round"
              />
              {/* Micro Dotted Crest */}
              <path
                d="M 282 44 A 276 276 0 0 1 356 46"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="1.5 7.5"
              />
              {/* Fading Square Beacon Trail */}
              {HUD_TRAIL_SQUARES.map((sq) => (
                <rect
                  key={`sq-${sq.angle}`}
                  x="317"
                  y="39"
                  width="6"
                  height="6"
                  rx="1.2"
                  fill="#7DD3FC"
                  fillOpacity={sq.opacity}
                  transform={`rotate(${sq.angle} 320 320)`}
                />
              ))}
            </g>

            {/* Layer 2: Counter-Rotating Brackets + Oval Capsule Nodes + Ticks */}
            <g
              className="animate-orbit-reverse"
              style={{transformOrigin: '320px 320px'}}
            >
              <circle
                cx="320"
                cy="320"
                r="248"
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.32"
                strokeWidth="1.2"
                strokeDasharray="160 40 90 35"
              />

              {/* Geometric Chamfered HUD Brackets */}
              <path
                d="M 244 82 L 260 66 L 282 68 L 264 84 Z"
                fill="none"
                stroke="#7DD3FC"
                strokeOpacity="0.72"
                strokeWidth="1.4"
              />
              <path
                d="M 382 88 L 414 102 L 424 118"
                fill="none"
                stroke="#7DD3FC"
                strokeOpacity="0.78"
                strokeWidth="1.5"
              />

              {/* Hollow Oval Capsule Node Arc (Signature Pin Motif) */}
              {HUD_OVAL_NODES.map((angle) => (
                <ellipse
                  key={`oval-${angle}`}
                  cx="320"
                  cy="92"
                  rx="4.2"
                  ry="7.4"
                  fill="rgba(56, 189, 248, 0.08)"
                  stroke="#7DD3FC"
                  strokeOpacity="0.82"
                  strokeWidth="1.3"
                  transform={`rotate(${angle} 320 320)`}
                />
              ))}

              {/* Lower Fine Tick Scale */}
              {HUD_LOWER_TICKS.map((angle, idx) => (
                <line
                  key={`ltick-${angle}`}
                  x1="320"
                  y1="89"
                  x2="320"
                  y2={idx % 3 === 0 ? '99' : '96'}
                  stroke="#7DD3FC"
                  strokeOpacity="0.65"
                  strokeWidth="1.5"
                  transform={`rotate(${angle} 320 320)`}
                />
              ))}
            </g>

            {/* Layer 3: Curved Radar Meter Bars + Glowing Inner Core Frame */}
            <g
              className="animate-orbit-fast"
              style={{transformOrigin: '320px 320px'}}
              filter="url(#hudGlowFilter)"
            >
              {/* Curved Segmented Meter Gauge */}
              {HUD_METER_BARS.map((angle, idx) => (
                <rect
                  key={`bar-${angle}`}
                  x="317"
                  y="104"
                  width="6"
                  height="15"
                  rx="1.5"
                  fill={idx > 11 ? '#E0F2FE' : '#7DD3FC'}
                  fillOpacity={0.58 + (idx / HUD_METER_BARS.length) * 0.4}
                  transform={`rotate(${angle} 320 320)`}
                />
              ))}

              {/* Inner Core Circle + Bright Cyan Arc Crest */}
              <circle
                cx="320"
                cy="320"
                r="192"
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.45"
                strokeWidth="1.4"
              />
              <path
                d="M 190 176 A 192 192 0 0 1 356 131"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </g>
          </svg>

          {/* Centered Dark Holographic HUD Card */}
          <div className="relative z-10 w-full max-w-[338px] rounded-2xl border border-[#38BDF8]/35 bg-[#021126]/88 p-5 text-white shadow-[0_20px_60px_rgba(0,0,0,0.72),0_0_32px_rgba(56,189,248,0.16)] backdrop-blur-xl sm:max-w-[372px] sm:p-6">
            {/* Subtle HUD Corner Brackets */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 h-3.5 w-3.5 rounded-tr border-t-2 border-r-2 border-[#7DD3FC]/75"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 rounded-tl border-t-2 border-l-2 border-[#7DD3FC]/75"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 bottom-2 h-3.5 w-3.5 rounded-br border-r-2 border-b-2 border-[#7DD3FC]/75"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-2 h-3.5 w-3.5 rounded-bl border-b-2 border-l-2 border-[#7DD3FC]/75"
            />

            <div className="text-center">
              <img
                src="/assets/almohr-logo.png"
                alt="شعار منصة المهر"
                className="mx-auto mb-2.5 h-8 w-auto rounded-lg bg-white/95 px-2 py-1 object-contain"
              />
              <h2
                id="auth-modal-title"
                className="font-amiri text-2xl font-bold text-[#BAE6FD]"
              >
                {tab === 'register'
                  ? 'إنشاء حساب طالب'
                  : tab === 'reset'
                    ? 'استعادة كلمة المرور'
                    : 'تسجيل الدخول'}
              </h2>
              <p className="mt-0.5 text-[11px] text-sky-200/75">
                منصة المهر التعليمية · بوابة الوصول السريع
              </p>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-xl border border-[#38BDF8]/25 bg-[#031631]/90 p-1">
              {(['login', 'register', 'reset'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    setError('');
                    setSuccessMessage('');
                  }}
                  className={`min-h-[34px] rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    tab === t
                      ? 'bg-[#38BDF8] text-[#031021] shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                      : 'text-sky-100/75 hover:text-white'
                  }`}
                >
                  {t === 'login'
                    ? 'دخول'
                    : t === 'register'
                      ? 'حساب جديد'
                      : 'استعادة'}
                </button>
              ))}
            </div>

            <form onSubmit={handleEmailSubmit} className="mt-3.5 space-y-2.5">
              {tab === 'register' && (
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  aria-label="الاسم الكامل للطالب"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="الاسم الكامل للطالب"
                  maxLength={100}
                  className="min-h-[42px] w-full rounded-xl border border-[#38BDF8]/30 bg-[#041835]/85 px-3.5 py-2 text-sm text-white placeholder-sky-200/45 transition-colors focus:border-[#7DD3FC] focus:shadow-[0_0_14px_rgba(56,189,248,0.3)] focus:outline-none"
                />
              )}

              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#7DD3FC]/75"
                />
                <input
                  id="auth-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  inputMode="email"
                  aria-label="البريد الإلكتروني"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="البريد الإلكتروني"
                  className="min-h-[42px] w-full rounded-xl border border-[#38BDF8]/30 bg-[#041835]/85 py-2 pr-9 pl-3.5 text-sm text-white placeholder-sky-200/45 transition-colors focus:border-[#7DD3FC] focus:shadow-[0_0_14px_rgba(56,189,248,0.3)] focus:outline-none"
                />
              </div>

              {tab !== 'reset' && (
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#7DD3FC]/75"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={
                      tab === 'register' ? 'new-password' : 'current-password'
                    }
                    aria-label="كلمة المرور"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="كلمة المرور"
                    className="min-h-[42px] w-full rounded-xl border border-[#38BDF8]/30 bg-[#041835]/85 py-2 pr-9 pl-10 text-sm text-white placeholder-sky-200/45 transition-colors focus:border-[#7DD3FC] focus:shadow-[0_0_14px_rgba(56,189,248,0.3)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                    }
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1 text-sky-200/75 hover:text-[#7DD3FC]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}

              {renderDomainErrorBox(true)}
              {renderSuccessBox(true)}

              <button
                type="submit"
                disabled={loadingProvider !== null}
                style={{
                  background: 'linear-gradient(90deg, #0EA5E9 0%, #38BDF8 100%)',
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-bold text-[#031021] shadow-[0_0_24px_rgba(56,189,248,0.42)] transition-all hover:brightness-110 disabled:opacity-50"
              >
                <span>
                  {loadingProvider === 'email'
                    ? 'جارٍ التنفيذ...'
                    : tab === 'register'
                      ? 'إنشاء الحساب والدخول'
                      : tab === 'reset'
                        ? 'إرسال رابط الاستعادة'
                        : 'تسجيل الدخول'}
                </span>
              </button>
            </form>

            <div className="my-3.5 flex items-center gap-2">
              <span className="h-px flex-1 bg-[#38BDF8]/25" />
              <span className="text-[10px] text-sky-200/75">أو المتابعة عبر</span>
              <span className="h-px flex-1 bg-[#38BDF8]/25" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleGoogle}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#38BDF8]/30 bg-[#041835]/90 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:border-[#7DD3FC] disabled:opacity-60 whitespace-nowrap"
              >
                <GoogleLogo />
                <span>
                  {loadingProvider === 'google' ? 'جارٍ...' : 'حساب جوجل'}
                </span>
              </button>

              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleFacebook}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              >
                <FacebookLogo />
                <span>
                  {loadingProvider === 'facebook' ? 'جارٍ...' : 'فيسبوك'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // DESIGN 8 (5pqRnRs2N): Open Illuminated Azhari Book + Turning Golden Pages + Stardust
  // ============================================================================
  if (variant === 'luminous-book') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-3 pt-16 pb-10 backdrop-blur-md sm:items-center sm:p-6"
        style={{
          backgroundColor: '#06080C',
          backgroundImage:
            'radial-gradient(circle at 32% 56%, rgba(245, 158, 11, 0.16) 0%, rgba(15, 23, 34, 0.94) 48%, rgba(5, 7, 11, 0.98) 100%)',
        }}
      >
        {topFloatingControls}

        <div
          dir="ltr"
          className="animate-auth-fade-in relative grid w-full max-w-[740px] overflow-hidden rounded-[26px] border border-[#F59E0B]/30 bg-[#0A0E14]/94 shadow-[0_28px_80px_rgba(0,0,0,0.88),0_0_52px_-16px_rgba(245,158,11,0.32)] md:grid-cols-[290px_1fr]"
        >
          {/* Ambient Golden Radiance Across Card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: isBookBoosted
                ? 'radial-gradient(circle at 22% 62%, rgba(251, 191, 36, 0.28) 0%, rgba(217, 119, 6, 0.08) 46%, transparent 74%)'
                : 'radial-gradient(circle at 22% 62%, rgba(245, 158, 11, 0.18) 0%, rgba(180, 83, 9, 0.05) 45%, transparent 72%)',
            }}
          />

          {/* LEFT ZONE: Open Illuminated Book on Carved Wooden Stand + Turning Pages + Rising Stardust */}
          <div className="relative flex min-h-[320px] flex-col items-center justify-between overflow-hidden border-b border-[#F59E0B]/15 bg-[#070A0F] px-3 pt-4 pb-5 select-none md:min-h-[450px] md:border-r md:border-b-0">
            {/* Textured Warm Mahogany Desk Base */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 left-0 h-28"
              style={{
                background:
                  'linear-gradient(180deg, rgba(10,14,20,0) 0%, rgba(56,33,18,0.52) 48%, rgba(28,16,9,0.94) 100%)',
              }}
            />

            <button
              type="button"
              onClick={() => setIsBookBoosted((prev) => !prev)}
              aria-label="تنشيط توهج صفحات الكتاب"
              className="group relative z-10 flex w-full max-w-[270px] flex-1 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
            >
              <svg
                viewBox="0 0 280 300"
                className="h-auto w-full overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="bookCoreGlow" cx="50%" cy="62%" r="52%">
                    <stop
                      offset="0%"
                      stopColor="#FFFBEB"
                      stopOpacity={isBookBoosted ? 0.92 : 0.72}
                    />
                    <stop
                      offset="38%"
                      stopColor="#FBBF24"
                      stopOpacity={isBookBoosted ? 0.48 : 0.34}
                    />
                    <stop offset="100%" stopColor="#B45309" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="bookMistPlume" x1="50%" y1="100%" x2="35%" y2="0%">
                    <stop
                      offset="0%"
                      stopColor="#FDE68A"
                      stopOpacity={isBookBoosted ? 0.54 : 0.4}
                    />
                    <stop
                      offset="48%"
                      stopColor="#F59E0B"
                      stopOpacity={isBookBoosted ? 0.24 : 0.16}
                    />
                    <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.03" />
                  </linearGradient>
                  <linearGradient id="bookWoodStand" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5C3A21" />
                    <stop offset="50%" stopColor="#3B2314" />
                    <stop offset="100%" stopColor="#1C0F08" />
                  </linearGradient>
                  <linearGradient id="bookPageLeft" x1="100%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#FFFBEB" />
                    <stop offset="55%" stopColor="#FDE68A" />
                    <stop offset="100%" stopColor="#D97706" />
                  </linearGradient>
                  <linearGradient id="bookPageRight" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FFFBEB" />
                    <stop offset="55%" stopColor="#FCD34D" />
                    <stop offset="100%" stopColor="#B45309" />
                  </linearGradient>
                  <linearGradient id="bookTurningSheet" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0.95" />
                    <stop offset="65%" stopColor="#FDE68A" stopOpacity="0.72" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.45" />
                  </linearGradient>
                  <radialGradient id="bookDeskLightPool" cx="50%" cy="50%" r="50%">
                    <stop
                      offset="0%"
                      stopColor="#FDE68A"
                      stopOpacity={isBookBoosted ? 0.56 : 0.4}
                    />
                    <stop offset="60%" stopColor="#D97706" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                  </radialGradient>
                  <filter id="bookSoftBlur" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="8" />
                  </filter>
                  <filter id="bookSparkBlur" x="-60%" y="-60%" width="220%" height="220%">
                    <feGaussianBlur stdDeviation="1.4" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Desk Warm Glow Pool Beneath Bookstand */}
                <ellipse
                  cx="142"
                  cy="262"
                  rx="118"
                  ry="20"
                  fill="url(#bookDeskLightPool)"
                  filter="url(#bookSoftBlur)"
                />

                {/* Rising S-Curve Volumetric Golden Mist Plume */}
                <g className="animate-book-mist">
                  <path
                    d="M 136 226 C 122 184, 72 152, 86 106 C 98 70, 152 44, 178 16 C 194 36, 174 78, 154 114 C 138 144, 180 184, 166 226 Z"
                    fill="url(#bookMistPlume)"
                    filter="url(#bookSoftBlur)"
                  />
                  <path
                    d="M 140 222 C 130 186, 102 156, 114 116 C 124 84, 162 62, 186 38 C 190 62, 168 94, 154 126 C 142 154, 164 188, 156 222 Z"
                    fill="url(#bookMistPlume)"
                    opacity="0.7"
                    filter="url(#bookSoftBlur)"
                  />
                </g>

                {/* Floating Golden Stardust Motes */}
                <g filter="url(#bookSparkBlur)">
                  {LUMINOUS_BOOK_MOTES.map((mote, idx) => (
                    <circle
                      key={idx}
                      cx={mote.cx}
                      cy={mote.cy}
                      r={mote.r}
                      fill={idx % 3 === 0 ? '#FFFBEB' : '#FCD34D'}
                      className="animate-stardust-rise"
                      style={
                        {
                          '--dx': mote.dx,
                          '--delay': mote.delay,
                          '--dur': mote.dur,
                        } as CSSProperties
                      }
                    />
                  ))}
                </g>

                {/* Radiant Center Core Glow above Gutter */}
                <ellipse
                  cx="140"
                  cy="210"
                  rx="76"
                  ry="48"
                  fill="url(#bookCoreGlow)"
                  filter="url(#bookSoftBlur)"
                />

                {/* Carved Wooden Bookstand (الرحل الأزهري) */}
                <g>
                  <ellipse
                    cx="140"
                    cy="262"
                    rx="74"
                    ry="10"
                    fill="#070402"
                    fillOpacity="0.82"
                  />
                  {/* Crossed Cradle Legs */}
                  <path
                    d="M 76 254 L 106 236 L 174 236 L 204 254 L 188 260 L 140 245 L 92 260 Z"
                    fill="url(#bookWoodStand)"
                    stroke="#784C2A"
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                  {/* Decorative Carved Volutes */}
                  <circle cx="96" cy="251" r="6" fill="#2A180D" stroke="#855632" strokeWidth="1.2" />
                  <circle cx="184" cy="251" r="6" fill="#2A180D" stroke="#855632" strokeWidth="1.2" />
                  <path
                    d="M 52 208 Q 96 232 140 242 Q 184 232 228 208 L 222 216 Q 180 240 140 249 Q 100 240 58 216 Z"
                    fill="#2D1A0E"
                    stroke="#8B5A33"
                    strokeOpacity="0.5"
                    strokeWidth="1"
                  />
                </g>

                {/* Open Book Left & Right Fanned Page Stacks */}
                <g>
                  {/* Dark Leather Book Covers */}
                  <path
                    d="M 48 202 Q 92 226 140 238 Q 188 226 232 202 L 236 207 Q 188 232 140 244 Q 92 232 44 207 Z"
                    fill="#3E2312"
                    stroke="#926037"
                    strokeWidth="0.9"
                  />

                  {/* Layered Left Page Block */}
                  <path
                    d="M 52 198 C 80 202, 114 214, 140 232 L 140 238 C 110 226, 78 212, 48 204 Z"
                    fill="#92400E"
                  />
                  <path
                    d="M 56 193 C 84 196, 116 208, 140 228 L 140 234 C 112 218, 82 206, 52 199 Z"
                    fill="#D97706"
                  />
                  <path
                    d="M 60 187 C 88 189, 118 202, 140 226 L 140 230 C 114 210, 86 198, 56 193 Z"
                    fill="url(#bookPageLeft)"
                  />

                  {/* Layered Right Page Block */}
                  <path
                    d="M 228 198 C 200 202, 166 214, 140 232 L 140 238 C 170 226, 202 212, 232 204 Z"
                    fill="#92400E"
                  />
                  <path
                    d="M 224 193 C 196 196, 164 208, 140 228 L 140 234 C 168 218, 198 206, 228 199 Z"
                    fill="#D97706"
                  />
                  <path
                    d="M 220 187 C 192 189, 162 202, 140 226 L 140 230 C 166 210, 194 198, 224 193 Z"
                    fill="url(#bookPageRight)"
                  />

                  {/* Soft Script Lines on Open Base Pages */}
                  <g stroke="#B45309" strokeOpacity="0.35" strokeWidth="1" fill="none">
                    <path d="M 74 194 Q 100 198 124 212" />
                    <path d="M 70 199 Q 96 203 122 217" />
                    <path d="M 206 194 Q 180 198 156 212" />
                    <path d="M 210 199 Q 184 203 158 217" />
                  </g>

                  {/* Animated Turning Parchment Pages Sweeping Across the Spine */}
                  <path
                    d="M 140 228 C 154 200, 184 180, 214 176 C 196 194, 168 208, 140 228 Z"
                    fill="url(#bookTurningSheet)"
                    stroke="#FFFBEB"
                    strokeOpacity="0.55"
                    strokeWidth="0.7"
                    className="animate-book-page-turn"
                    style={{animationDelay: '0s'}}
                  />
                  <path
                    d="M 140 228 C 152 196, 180 174, 208 168 C 192 188, 166 206, 140 228 Z"
                    fill="url(#bookTurningSheet)"
                    stroke="#FFFBEB"
                    strokeOpacity="0.55"
                    strokeWidth="0.7"
                    className="animate-book-page-turn"
                    style={{animationDelay: '1.15s'}}
                  />
                  <path
                    d="M 140 228 C 150 194, 176 172, 202 164 C 188 186, 164 204, 140 228 Z"
                    fill="url(#bookTurningSheet)"
                    stroke="#FFFBEB"
                    strokeOpacity="0.5"
                    strokeWidth="0.7"
                    className="animate-book-page-turn"
                    style={{animationDelay: '2.3s'}}
                  />

                  {/* Glowing Spine Seam */}
                  <line
                    x1="140"
                    y1="216"
                    x2="140"
                    y2="232"
                    stroke="#FFFBEB"
                    strokeOpacity="0.88"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </g>
              </svg>
            </button>

            <div dir="rtl" className="relative z-10 text-center">
              <p className="font-amiri text-base font-bold text-[#FDE68A]">
                بالعلم يُنار الطريق
              </p>
              <p className="mt-0.5 text-[11px] text-amber-100/70">
                اضغط على الكتاب لزيادة وهج المعرفة
              </p>
            </div>
          </div>

          {/* RIGHT ZONE: Arabic RTL Illuminated Study Login Form */}
          <div
            dir="rtl"
            className="relative flex flex-col justify-center bg-[#0B1017]/92 p-5 text-white sm:p-7"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="auth-modal-title"
                  className="font-amiri text-2xl font-bold text-white sm:text-[1.75rem]"
                >
                  أهلاً بك في <span className="text-[#FBBF24]">رحاب العلم</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  سجّل دخولك لمتابعة دروس منصة المهر الأزهرية
                </p>
              </div>
              <img
                src="/assets/almohr-logo.png"
                alt="شعار منصة المهر"
                className="h-8 w-auto shrink-0 rounded-lg bg-white/95 px-2 py-1 object-contain"
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl border border-[#F59E0B]/20 bg-[#070A0F] p-1">
              {(['login', 'register', 'reset'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    setError('');
                    setSuccessMessage('');
                  }}
                  className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    tab === t
                      ? 'bg-[#F59E0B] text-[#1A1103]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t === 'login'
                    ? 'دخول'
                    : t === 'register'
                      ? 'حساب جديد'
                      : 'نسيت الرمز'}
                </button>
              ))}
            </div>

            <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3">
              {tab === 'register' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1 block text-[11px] font-semibold text-amber-200/85"
                  >
                    الاسم الكامل
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="اكتب اسمك الكامل"
                    maxLength={100}
                    className="min-h-[42px] w-full rounded-xl border border-[#F59E0B]/25 bg-[#070A0F]/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 transition-colors focus:border-[#FBBF24] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-[11px] font-semibold text-amber-200/85"
                >
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-amber-300/75"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="min-h-[42px] w-full rounded-xl border border-[#F59E0B]/25 bg-[#070A0F]/90 py-2 pr-9 pl-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-[#FBBF24] focus:outline-none"
                  />
                </div>
              </div>

              {tab !== 'reset' && (
                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1 block text-[11px] font-semibold text-amber-200/85"
                  >
                    كلمة المرور
                  </label>
                  <div className="relative">
                    <Lock
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-amber-300/75"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete={
                        tab === 'register'
                          ? 'new-password'
                          : 'current-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-[42px] w-full rounded-xl border border-[#F59E0B]/25 bg-[#070A0F]/90 py-2 pr-9 pl-10 text-sm text-white placeholder-slate-500 transition-colors focus:border-[#FBBF24] focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword
                          ? 'إخفاء كلمة المرور'
                          : 'إظهار كلمة المرور'
                      }
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1 text-slate-400 hover:text-[#FBBF24]"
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

              {renderDomainErrorBox(true)}
              {renderSuccessBox(true)}

              <button
                type="submit"
                disabled={loadingProvider !== null}
                style={{
                  background:
                    'linear-gradient(90deg, #D97706 0%, #FBBF24 100%)',
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-bold text-[#1A1103] shadow-[0_0_24px_rgba(245,158,11,0.34)] transition-all hover:brightness-105 disabled:opacity-50"
              >
                <span>
                  {loadingProvider === 'email'
                    ? 'جارٍ التنفيذ...'
                    : tab === 'register'
                      ? 'إنشاء الحساب والدخول'
                      : tab === 'reset'
                        ? 'إرسال رابط الاستعادة'
                        : 'تسجيل الدخول'}
                </span>
              </button>
            </form>

            <div className="my-3.5 flex items-center gap-2">
              <span className="h-px flex-1 bg-[#F59E0B]/20" />
              <span className="text-[10px] text-slate-400">أو المتابعة عبر</span>
              <span className="h-px flex-1 bg-[#F59E0B]/20" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleGoogle}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#F59E0B]/25 bg-[#070A0F] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:border-[#FBBF24] disabled:opacity-60 whitespace-nowrap"
              >
                <GoogleLogo />
                <span>
                  {loadingProvider === 'google' ? 'جارٍ...' : 'حساب جوجل'}
                </span>
              </button>

              <button
                type="button"
                disabled={loadingProvider !== null}
                onClick={handleFacebook}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              >
                <FacebookLogo />
                <span>
                  {loadingProvider === 'facebook' ? 'جارٍ...' : 'فيسبوك'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // DESIGN 2 (Desk Lamp): Articulated Desk Lamp + Diagonal Beam + Dark Glass Card
  // ============================================================================
  const activeColor =
    DESK_LAMP_COLORS[colorIndex % DESK_LAMP_COLORS.length] ??
    DESK_LAMP_COLORS[0];
  const lampVars = {
    '--lamp-light': activeColor.light,
    '--lamp-glow': activeColor.glow,
    '--lamp-beam': activeColor.beam,
    '--lamp-cta-bg': activeColor.ctaBg,
    '--lamp-cta-text': activeColor.ctaText,
    '--lamp-border': activeColor.border,
  } as CSSProperties;
  const cordLength = 54 + pullOffset;
  const shadeAngle = isDraggingCord ? Math.min(4, pullOffset * 0.08) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      style={lampVars}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#090B11]/95 px-4 pt-16 pb-8 backdrop-blur-md sm:items-center sm:p-6"
    >
      {topFloatingControls}

      <div
        dir="ltr"
        className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center justify-center gap-4 md:flex-row md:items-center md:gap-2"
      >
        {/* LEFT ZONE: Articulated Desk Lamp */}
        <div className="relative flex w-full max-w-[260px] shrink-0 flex-col items-center select-none md:w-[270px] md:max-w-none">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-[54px] left-[138px] hidden h-[360px] w-[520px] transition-opacity duration-500 md:block ${
              isLampOn ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              clipPath: 'polygon(0% 10%, 100% 0%, 100% 100%, 0% 34%)',
              background:
                'radial-gradient(ellipse at 4% 22%, var(--lamp-beam) 0%, rgba(255,255,255,0) 74%)',
            }}
          />

          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-[120px] left-1/2 h-[220px] w-[300px] -translate-x-1/2 transition-opacity duration-500 md:hidden ${
              isLampOn ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              clipPath: 'polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%)',
              background:
                'linear-gradient(180deg, var(--lamp-beam) 0%, rgba(255,255,255,0) 100%)',
            }}
          />

          <div className="relative h-[260px] w-[240px] md:h-[340px] md:w-[260px]">
            <svg
              viewBox="0 0 260 340"
              className="h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="lampMetallicArm" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="50%" stopColor="#1E293B" />
                  <stop offset="100%" stopColor="#0F172A" />
                </linearGradient>
                <linearGradient id="lampShadeDark" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#334155" />
                  <stop offset="55%" stopColor="#1E293B" />
                  <stop offset="100%" stopColor="#090D16" />
                </linearGradient>
                <radialGradient id="bulbInnerGlow" cx="50%" cy="50%" r="55%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop
                    offset="55%"
                    stopColor={isLampOn ? activeColor.light : '#475569'}
                  />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </radialGradient>
              </defs>

              <ellipse
                cx="104"
                cy="318"
                rx="64"
                ry="12"
                fill="rgba(0,0,0,0.65)"
              />
              <ellipse
                cx="104"
                cy="310"
                rx="54"
                ry="13"
                fill="#111622"
                stroke="#475569"
                strokeWidth="2"
              />
              <ellipse
                cx="104"
                cy="305"
                rx="46"
                ry="10"
                fill="#1E293B"
                stroke={isLampOn ? activeColor.light : '#64748B'}
                strokeOpacity={isLampOn ? 0.55 : 0.35}
                strokeWidth="1.5"
              />
              <rect
                x="96"
                y="292"
                width="16"
                height="13"
                rx="4"
                fill="#D4AF37"
              />
              <line
                x1="104"
                y1="294"
                x2="58"
                y2="188"
                stroke="url(#lampMetallicArm)"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <line
                x1="102"
                y1="292"
                x2="56"
                y2="188"
                stroke="#64748B"
                strokeOpacity="0.4"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <line
                x1="58"
                y1="188"
                x2="122"
                y2="82"
                stroke="url(#lampMetallicArm)"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <line
                x1="57"
                y1="186"
                x2="120"
                y2="82"
                stroke="#64748B"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle
                cx="58"
                cy="188"
                r="10"
                fill="#1E293B"
                stroke="#D4AF37"
                strokeWidth="2.5"
              />
              <circle cx="58" cy="188" r="3.5" fill="#D4AF37" />
              <circle cx="122" cy="82" r="7" fill="#D4AF37" />

              <g
                transform={`translate(122, 82) rotate(${-28 + shadeAngle})`}
                style={{transition: 'transform 200ms ease-out'}}
              >
                <rect
                  x="-10"
                  y="-16"
                  width="24"
                  height="18"
                  rx="6"
                  fill="#0F172A"
                  stroke="#475569"
                  strokeWidth="1.5"
                />
                <path
                  d="M 4 -12 C 32 -12, 54 14, 60 44 L -6 44 C -2 18, -6 -12, 4 -12 Z"
                  fill="url(#lampShadeDark)"
                  stroke={isLampOn ? activeColor.light : '#334155'}
                  strokeWidth="1.8"
                />
                <ellipse
                  cx="27"
                  cy="44"
                  rx="33"
                  ry="8"
                  fill={isLampOn ? activeColor.light : '#090D16'}
                  fillOpacity={isLampOn ? 0.35 : 0.95}
                  stroke={isLampOn ? '#FFFFFF' : '#475569'}
                  strokeOpacity={isLampOn ? 0.65 : 0.4}
                  strokeWidth="1.5"
                />
                <circle
                  cx="27"
                  cy="42"
                  r="13"
                  fill="url(#bulbInnerGlow)"
                  style={{
                    filter: isLampOn
                      ? `drop-shadow(0 0 18px ${activeColor.light})`
                      : 'none',
                  }}
                />
              </g>
            </svg>

            <div className="absolute top-[116px] left-[138px] flex flex-col items-center">
              <button
                type="button"
                onPointerDown={handleCordPointerDown}
                onPointerMove={handleCordPointerMove}
                onPointerUp={handleCordPointerEnd}
                onPointerCancel={handleCordPointerEnd}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCordPullAction();
                  }
                }}
                aria-label={
                  isLampOn
                    ? 'اسحب حبل المصباح لتغيير اللون'
                    : 'اسحب حبل المصباح لتشغيل الإضاءة وفتح تسجيل الدخول'
                }
                className="group relative flex min-w-[44px] cursor-grab flex-col items-center touch-none focus-visible:outline-none active:cursor-grabbing"
              >
                <span
                  aria-hidden="true"
                  className="block w-[2.5px] rounded-full transition-[height] duration-150 ease-out"
                  style={{
                    height: `${cordLength}px`,
                    background: isLampOn
                      ? 'linear-gradient(180deg, #E2E8F0 0%, var(--lamp-light) 100%)'
                      : 'linear-gradient(180deg, #64748B 0%, #CBD5E1 100%)',
                  }}
                />
                <span className="-mt-2 flex h-11 w-11 items-center justify-center">
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full border transition-transform duration-150 group-hover:scale-115"
                    style={{
                      borderColor: isLampOn ? '#FFFFFF' : '#94A3B8',
                      backgroundColor: isLampOn
                        ? 'var(--lamp-light)'
                        : '#475569',
                      boxShadow: isLampOn
                        ? '0 0 16px 4px var(--lamp-glow)'
                        : '0 4px 10px rgba(0,0,0,0.6)',
                      transform: isDraggingCord ? 'scale(0.9)' : 'scale(1)',
                    }}
                  >
                    <ArrowDown className="h-2.5 w-2.5 text-slate-950" />
                  </span>
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsLampOn((prev) => !prev)}
              aria-label={isLampOn ? 'إطفاء المصباح' : 'تشغيل المصباح'}
              title={isLampOn ? 'إطفاء المصباح' : 'تشغيل المصباح'}
              className="absolute bottom-[20px] left-[138px] inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-slate-800/90 text-slate-200 shadow-md transition-colors hover:border-white/40 hover:bg-slate-700"
            >
              <Power
                className="h-3.5 w-3.5"
                style={{color: isLampOn ? 'var(--lamp-light)' : '#94A3B8'}}
              />
            </button>
          </div>

          <div
            dir="rtl"
            className="mt-1 flex flex-col items-center gap-2.5 text-center"
          >
            <button
              type="button"
              onClick={handleCordPullAction}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:bg-white/[0.12] whitespace-nowrap"
            >
              <ArrowDown
                className="h-3.5 w-3.5 shrink-0"
                style={{color: isLampOn ? 'var(--lamp-light)' : '#94A3B8'}}
              />
              <span>
                {isLampOn
                  ? `اسحب الحبل لتغيير اللون (${activeColor.label})`
                  : 'اسحب الحبل لإضاءة المصباح'}
              </span>
            </button>

            {isLampOn && (
              <div
                aria-label="اختيار لون إضاءة المصباح"
                className="flex items-center gap-2"
              >
                {DESK_LAMP_COLORS.map((swatch, idx) => (
                  <button
                    key={swatch.id}
                    type="button"
                    aria-label={swatch.label}
                    onClick={() => setColorIndex(idx)}
                    className={`h-5 w-5 rounded-full border transition-transform ${
                      idx === colorIndex
                        ? 'scale-120 border-white ring-2 ring-white/30'
                        : 'border-white/30 opacity-70 hover:opacity-100'
                    }`}
                    style={{backgroundColor: swatch.light}}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT ZONE: Dark Glassmorphism Card */}
        <div
          dir="rtl"
          className={`relative w-full max-w-[430px] rounded-2xl border p-5 text-slate-100 backdrop-blur-xl transition-all duration-500 sm:p-6 ${
            isLampOn
              ? 'translate-y-0 scale-100 opacity-100'
              : 'translate-y-2 scale-[0.98] opacity-60'
          }`}
          style={{
            backgroundColor: isLampOn
              ? 'rgba(17, 22, 34, 0.9)'
              : 'rgba(13, 17, 27, 0.72)',
            borderColor: isLampOn
              ? 'var(--lamp-border)'
              : 'rgba(255, 255, 255, 0.08)',
            boxShadow: isLampOn
              ? '0 24px 60px -12px rgba(0, 0, 0, 0.75), 0 0 42px -12px var(--lamp-glow)'
              : '0 16px 40px -12px rgba(0, 0, 0, 0.7)',
          }}
        >
          {!isLampOn && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs text-slate-300">
              <span>المصباح مطفأ — اسحب الحبل لإضاءة النموذج</span>
              <button
                type="button"
                onClick={handleCordPullAction}
                className="rounded-lg bg-white/10 px-3 py-1 font-bold text-white transition-colors hover:bg-white/20 whitespace-nowrap"
              >
                تشغيل الآن
              </button>
            </div>
          )}

          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="auth-modal-title"
                className="font-amiri text-2xl font-bold text-white"
              >
                مرحباً بك
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                سجّل دخولك للوصول إلى دروس منصة المهر التعليمية
              </p>
            </div>
            <img
              src="/assets/almohr-logo.png"
              alt="شعار منصة المهر"
              className="h-9 w-auto shrink-0 rounded-lg bg-white/95 px-2 py-1 object-contain"
            />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
            {(['login', 'register', 'reset'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setError('');
                  setSuccessMessage('');
                }}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === t
                    ? 'bg-white/[0.14] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t === 'login'
                  ? 'تسجيل دخول'
                  : t === 'register'
                    ? 'حساب جديد'
                    : 'نسيت الرمز'}
              </button>
            ))}
          </div>

          <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3.5">
            {tab === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  الاسم الكامل للطالب
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="اكتب اسمك الكامل"
                  maxLength={100}
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-[var(--lamp-light)] focus:bg-white/[0.08] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="auth-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/[0.05] py-2.5 pr-10 pl-3.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-[var(--lamp-light)] focus:bg-white/[0.08] focus:outline-none"
                />
              </div>
            </div>

            {tab !== 'reset' && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-300"
                  >
                    كلمة المرور
                  </label>
                  {tab === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setTab('reset');
                        setError('');
                        setSuccessMessage('');
                      }}
                      className="text-[11px] font-medium text-slate-400 transition-colors hover:text-white"
                    >
                      نسيت كلمة المرور؟
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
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
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/[0.05] py-2.5 pr-10 pl-11 text-sm text-white placeholder-slate-500 transition-colors focus:border-[var(--lamp-light)] focus:bg-white/[0.08] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                    }
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1.5 text-slate-400 transition-colors hover:text-white"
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

            {renderDomainErrorBox(true)}
            {renderSuccessBox(true)}

            <button
              type="submit"
              disabled={loadingProvider !== null}
              style={{
                backgroundColor: isLampOn ? 'var(--lamp-cta-bg)' : '#E2E8F0',
                color: isLampOn ? 'var(--lamp-cta-text)' : '#0F172A',
                boxShadow: isLampOn
                  ? '0 8px 24px -4px var(--lamp-glow)'
                  : 'none',
              }}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all duration-300 hover:brightness-95 disabled:opacity-50"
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
                      : 'دخول'}
              </span>
            </button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-white/10" />
            <span className="text-[11px] font-medium text-slate-400">
              أو المتابعة عبر
            </span>
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loadingProvider !== null}
              onClick={handleGoogle}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-white/25 hover:bg-white/[0.12] disabled:opacity-60 whitespace-nowrap"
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
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#1877F2]/60 bg-[#1877F2]/90 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1877F2] disabled:opacity-60 whitespace-nowrap"
            >
              <FacebookLogo />
              <span>
                {loadingProvider === 'facebook' ? 'جارٍ الدخول...' : 'فيسبوك'}
              </span>
            </button>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-[11px] leading-relaxed text-slate-400">
            <Smartphone
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              style={{color: isLampOn ? 'var(--lamp-light)' : '#94A3B8'}}
              aria-hidden="true"
            />
            <span>
              للهاتف: إذا فُتح الرابط من فيسبوك، استخدم الدخول بالبريد الإلكتروني
              أو افتح المنصة في Chrome / Safari مباشرة.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
