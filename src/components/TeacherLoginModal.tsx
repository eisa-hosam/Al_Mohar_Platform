import {Eye, EyeOff, Lock, X} from 'lucide-react';
import {type FormEvent, useState} from 'react';

interface TeacherLoginModalProps {
  onClose: () => void;
  onSuccess: (token: string, teacherName: string) => void;
}

export default function TeacherLoginModal({
  onClose,
  onSuccess,
}: TeacherLoginModalProps) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !password) {
      setError('يرجى إدخال اسم الأستاذ وكلمة المرور.');
      return;
    }

    setSubmitting(true);
    setError('');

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

      onSuccess(data.token, data.teacherName);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#C8A24E]/35 bg-[#071D16] p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[#C8A24E]/20 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8A24E]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بوابة الإدارة الخاصة</span>
            </p>
            <h2
              id="teacher-login-title"
              className="font-amiri mt-1 text-2xl font-bold text-[#F4EFE6]"
            >
              دخول المعلم
            </h2>
          </div>

          <button
            type="button"
            aria-label="إغلاق نافذة الدخول"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#C8A24E]/25 text-[#E4CA88] hover:bg-[#0F3025]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[#CFC7B7]">
          هذا الدخول مقتصر على الأستاذ محمد المهر فقط لإدارة الدروس واستفسارات
          الطلاب والتقييمات. لا يُسمح بتسجيل حسابات للزوار.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="teacher-name"
              className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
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
              className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] px-3.5 py-2.5 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="teacher-password"
              className="mb-1.5 block text-xs font-medium text-[#D7D0C3]"
            >
              كلمة المرور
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
                className="w-full rounded-lg border border-[#C8A24E]/25 bg-[#061812] py-2.5 pr-3.5 pl-10 text-sm text-[#F4EFE6] placeholder-[#8E897C] focus:border-[#C8A24E] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 left-2.5 -translate-y-1/2 p-1 text-[#C8A24E] hover:text-[#E4CA88]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#F28B82]/40 bg-[#3B1212]/60 px-3.5 py-2.5 text-xs text-[#F8B4AE]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-lg bg-[#C8A24E] px-5 py-2.5 text-sm font-bold text-[#061812] transition-colors hover:bg-[#E4CA88] disabled:opacity-50"
          >
            {submitting ? 'جارٍ التحقق...' : 'دخول إلى لوحة التحكم'}
          </button>
        </form>
      </div>
    </div>
  );
}
