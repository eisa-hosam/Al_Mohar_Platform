import {CheckCircle2, Palette, RotateCcw, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  type PlatformTheme,
  THEME_PRESETS,
} from '../types';

interface StudentThemeModalProps {
  currentTheme: PlatformTheme;
  globalTheme: PlatformTheme;
  isGoogleSignedIn: boolean;
  onPreviewTheme: (theme: PlatformTheme) => void;
  onSaveStudentTheme: (theme: PlatformTheme) => Promise<void>;
  onResetToGlobal: () => Promise<void>;
  onClose: () => void;
}

const COLOR_FIELDS: {
  key: keyof Omit<PlatformTheme, 'presetId'>;
  label: string;
}[] = [
  {key: 'bg', label: 'لون الخلفية الرئيسية'},
  {key: 'bgSecondary', label: 'لون الخلفية الثانوية'},
  {key: 'surface', label: 'لون البطاقات والنوافذ'},
  {key: 'card', label: 'لون البطاقات المميّزة'},
  {key: 'accent', label: 'اللون الرئيسي (الأزرار والحدود)'},
  {key: 'accentLight', label: 'الدرجة الفاتحة للعناوين'},
  {key: 'text', label: 'لون النص الأساسي'},
  {key: 'textMuted', label: 'لون النص الفرعي'},
];

export default function StudentThemeModal({
  currentTheme,
  globalTheme,
  isGoogleSignedIn,
  onPreviewTheme,
  onSaveStudentTheme,
  onResetToGlobal,
  onClose,
}: StudentThemeModalProps) {
  const [draft, setDraft] = useState<PlatformTheme>(currentTheme);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setDraft(currentTheme);
  }, [currentTheme]);

  function handlePresetClick(theme: PlatformTheme) {
    setDraft(theme);
    onPreviewTheme(theme);
    setSavedMsg('');
  }

  function handleColorChange(
    key: keyof Omit<PlatformTheme, 'presetId'>,
    hex: string,
  ) {
    const next: PlatformTheme = {
      ...draft,
      presetId: 'custom',
      [key]: hex,
    };
    setDraft(next);
    onPreviewTheme(next);
    setSavedMsg('');
  }

  async function handleSave() {
    setSaving(true);
    setSavedMsg('');
    try {
      await onSaveStudentTheme(draft);
      setSavedMsg(
        isGoogleSignedIn
          ? 'تم حفظ ألوانك في متصفحك وحساب جوجل بنجاح.'
          : 'تم حفظ ألوانك المفضلة في هذا المتصفح بنجاح.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    setSaving(true);
    setSavedMsg('');
    try {
      setDraft(globalTheme);
      await onResetToGlobal();
      setSavedMsg('تمت استعادة ألوان المنصة الرسمية.');
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    onPreviewTheme(currentTheme);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-theme-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--theme-accent)]/40 bg-[var(--theme-bg-secondary)]">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-5 py-4 sm:px-6">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)]">
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تخصيص مظهر الطالب</span>
            </p>
            <h2
              id="student-theme-title"
              className="font-amiri mt-1 text-2xl font-bold text-[var(--theme-text)]"
            >
              اختر ألوان المنصة التي تناسبك
            </h2>
          </div>

          <button
            type="button"
            aria-label="إغلاق نافذة الألوان"
            onClick={handleCancel}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-accent)]/30 text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6">
          <p className="text-xs leading-relaxed text-[var(--theme-text-muted)]">
            يمكنك اختيار أي طابع لوني جاهز أو تخصيص الألوان يدوياً كما تحب؛ تظل
            ألوانك محفوظةً لك وحدك، وإذا سجّلت الدخول بحساب جوجل تُحفظ ألوانك
            على حسابك أيضاً.
          </p>

          {/* Presets */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {THEME_PRESETS.map((preset) => {
              const isSelected = draft.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetClick(preset.theme)}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-right transition-colors ${
                    isSelected
                      ? 'border-[var(--theme-accent)] bg-[var(--theme-card)]'
                      : 'border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]/55'
                  }`}
                >
                  <div>
                    <p className="font-amiri text-base font-bold text-[var(--theme-text)]">
                      {preset.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--theme-text-muted)]">
                      {preset.description}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className="h-5 w-5 rounded-full border border-[var(--theme-text)]/25"
                      style={{backgroundColor: preset.theme.bg}}
                    />
                    <span
                      className="h-5 w-5 rounded-full border border-[var(--theme-text)]/25"
                      style={{backgroundColor: preset.theme.accent}}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Color Pickers */}
          <div className="mt-6 border-t border-[var(--theme-accent)]/15 pt-5">
            <h3 className="font-amiri text-lg font-bold text-[var(--theme-text)]">
              أو خصّص كل لون يدوياً
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {COLOR_FIELDS.map(({key, label}) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] px-3.5 py-2.5"
                >
                  <span className="text-xs font-medium text-[var(--theme-text)]">
                    {label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono text-[11px] uppercase text-[var(--theme-text-muted)]"
                      dir="ltr"
                    >
                      {draft[key]}
                    </span>
                    <input
                      type="color"
                      value={draft[key]}
                      onChange={(e) => handleColorChange(key, e.target.value)}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>

          {savedMsg && (
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent-light)]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{savedMsg}</span>
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--theme-accent)]/15 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--theme-accent)]/35 px-4 py-2 text-xs font-semibold text-[var(--theme-accent-light)] hover:bg-[var(--theme-card)] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>استعادة ألوان المنصة الرسمية</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--theme-accent)] px-6 py-2 text-sm font-bold text-[var(--theme-accent-contrast)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Palette className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ ألواني'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
