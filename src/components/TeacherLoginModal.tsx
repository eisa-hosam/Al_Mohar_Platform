import {CheckCircle2, Eye, EyeOff, KeyRound, Lock, X} from 'lucide-react';
import {type FormEvent, useState} from 'react';

interface TeacherLoginModalProps {
  onClose: () => void;
  onSuccess: (token: string, teacherName: string, sessionPassword: string) => void;
}

export default function TeacherLoginModal({
  onClose,
  onSuccess,
}: TeacherLoginModalProps) {
  const [mode, setMode] = useState<'login' | 'change-password'>('login');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !password) {
      setError('يرجى إدخال اسم الأستاذ وكلمة المرور.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({name: trimmedName, password}),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'تعذر تسجيل الدخول.');
        return;
      }

      onSuccess(data.token, data.teacherName, password);
    } catch {
      setError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChangePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !password) {
      setError('يرجى إدخال اسم الأستاذ وكلمة المرور الحالية.');
      return;
    }
    if (newPassword.length < 8) {
      setError('كلمة المرور الجديدة يجب أن تتكون من 8 أحرف على الأقل.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('تأكيد كلمة المرور الجديدة غير متطابق.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/auth/change-password-by-credentials', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: trimmedName,
          currentPassword: password,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'تعذر تغيير كلمة المرور.');
        return;
      }

      setSuccessMsg(
        'تم تغيير كلمة المرور بنجاح! جارٍ فتح لوحة التحكم بكلمة المرور الجديدة...',
      );
      setTimeout(() => {
        onSuccess(data.token, data.teacherName || trimmedName, newPassword);
      }, 800);
    } catch {
      setError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-login-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--theme-accent)]/40 bg-[var(--theme-bg-secondary)] p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--theme-accent)]/20 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بوابة الأستاذ محمد المهر</span>
            </p>
            <h2
              id="teacher-login-title"
              className="font-amiri mt-1 text-2xl font-bold text-[var(--theme-text)]"
            >
              {mode === 'login' ? 'دخول المعلم' : 'تغيير كلمة مرور المعلم'}
            </h2>
          </div>

          <button
            type="button"
            aria-label="إغلاق نافذة الدخول"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-accent)]/30 text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setSuccessMsg('');
            }}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === 'login'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            دخول المعلم
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('change-password');
              setError('');
              setSuccessMsg('');
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              mode === 'change-password'
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تغيير كلمة المرور</span>
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--theme-text-muted)]">
          {mode === 'login'
            ? 'هذا الدخول مقتصر على الأستاذ محمد المهر فقط لإدارة الدروس واستفسارات الطلاب والألوان.'
            : 'يمكنك تغيير كلمة المرور مباشرةً باستخدام اسم الأستاذ وكلمة المرور الحالية فقط (بدون الحاجة إلى بريد إلكتروني).'}
        </p>

        <form
          onSubmit={
            mode === 'login' ? handleLoginSubmit : handleChangePasswordSubmit
          }
          className="mt-4 space-y-4"
        >
          <div>
            <label
              htmlFor="teacher-name"
              className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
            >
              اسم الأستاذ (بالعربية)
            </label>
            <input
              id="teacher-name"
              type="text"
              autoComplete="username"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="محمد المهر"
              className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="teacher-password"
              className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
            >
              {mode === 'login' ? 'كلمة المرور' : 'كلمة المرور الحالية'}
            </label>
            <div className="relative">
              <input
                id="teacher-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] py-2.5 pr-3.5 pl-10 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1 text-[var(--theme-accent)] hover:text-[var(--theme-accent-light)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {mode === 'change-password' && (
            <>
              <div>
                <label
                  htmlFor="teacher-new-password"
                  className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
                >
                  كلمة المرور الجديدة (8 أحرف على الأقل)
                </label>
                <div className="relative">
                  <input
                    id="teacher-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] py-2.5 pr-3.5 pl-10 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showNewPassword
                        ? 'إخفاء كلمة المرور الجديدة'
                        : 'إظهار كلمة المرور الجديدة'
                    }
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1 text-[var(--theme-accent)] hover:text-[var(--theme-accent-light)]"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="teacher-confirm-password"
                  className="mb-1.5 block text-xs font-medium text-[var(--theme-text-muted)]"
                >
                  تأكيد كلمة المرور الجديدة
                </label>
                <input
                  id="teacher-confirm-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  dir="ltr"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)]/60 focus:border-[var(--theme-accent)] focus:outline-none"
                />
              </div>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--theme-danger)]/45 bg-[var(--theme-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--theme-danger)]"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[var(--theme-accent)]/45 bg-[var(--theme-card)] px-3.5 py-2.5 text-xs font-semibold text-[var(--theme-accent-light)]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-xl bg-[var(--theme-accent)] px-5 py-2.5 text-sm font-bold text-[var(--theme-accent-contrast)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {submitting
              ? 'جارٍ التنفيذ...'
              : mode === 'login'
                ? 'دخول إلى لوحة التحكم'
                : 'حفظ كلمة المرور الجديدة والدخول'}
          </button>
        </form>
      </div>
    </div>
  );
}
