import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Film,
  Megaphone,
  Smartphone,
  X,
} from 'lucide-react';
import {
  AZHAR_GRADES,
  type AzharGradeId,
  type LessonNotification,
} from '../types';

interface NotificationsPanelProps {
  notifications: LessonNotification[];
  readIds: string[];
  preferredGrade: AzharGradeId | 'all';
  pushEnabled: boolean;
  permissionState: NotificationPermission | 'unsupported';
  onChangePreferredGrade: (grade: AzharGradeId | 'all') => void;
  onEnablePush: () => Promise<void>;
  onTogglePushEnabled: () => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: LessonNotification) => void;
  onClose: () => void;
}

function getGradeLabel(gradeId: AzharGradeId | 'all'): string {
  if (gradeId === 'all') return 'جميع الصفوف الأزهرية';
  return AZHAR_GRADES.find((g) => g.id === gradeId)?.shortTitle || '';
}

function formatArabicDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export default function NotificationsPanel({
  notifications,
  readIds,
  preferredGrade,
  pushEnabled,
  permissionState,
  onChangePreferredGrade,
  onEnablePush,
  onTogglePushEnabled,
  onMarkAllRead,
  onSelectNotification,
  onClose,
}: NotificationsPanelProps) {
  const readSet = new Set(readIds);
  const filteredNotifications =
    preferredGrade === 'all'
      ? notifications
      : notifications.filter(
          (n) => n.gradeId === 'all' || n.gradeId === preferredGrade,
        );
  const unreadCount = filteredNotifications.filter(
    (n) => !readSet.has(n.id),
  ).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-panel-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="animate-modal-pop flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--theme-card)] text-[var(--theme-accent)]">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="notifications-panel-title"
                className="font-amiri text-xl font-bold text-[var(--theme-text)]"
              >
                تنبيهات الدروس والإشعارات
              </h2>
              <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                {unreadCount > 0
                  ? `${unreadCount} تنبيه غير مقروء`
                  : 'أنت مطّلع على أحدث الدروس والتنبيهات'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التنبيهات"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-accent)]/25 text-[var(--theme-text-muted)] hover:bg-[var(--theme-card)] hover:text-[var(--theme-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mobile / PWA Push Control & Grade Filter */}
        <div className="space-y-3 border-b border-[var(--theme-accent)]/15 bg-[var(--theme-bg-secondary)]/65 px-5 py-4">
          <div className="rounded-xl border border-[var(--theme-accent)]/25 bg-[var(--theme-surface)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Smartphone
                  className="h-4 w-4 shrink-0 text-[var(--theme-accent)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-bold text-[var(--theme-text)]">
                    إشعارات الموبايل والتطبيق عند نزول درس جديد
                  </p>
                  <p className="text-[11px] text-[var(--theme-text-muted)]">
                    {permissionState === 'unsupported'
                      ? 'متصفحك يدعم التنبيهات داخل المنصة هنا فقط.'
                      : permissionState === 'denied'
                        ? 'الإشعارات محظورة من إعدادات المتصفح حالياً.'
                        : permissionState === 'granted' && pushEnabled
                          ? 'مفعّلة — سيصلك تنبيه عند نشر أي درس جديد.'
                          : permissionState === 'granted'
                            ? 'تم كتم تنبيهات الموبايل مؤقتاً.'
                            : 'فعّل الإشعارات ليصلك تنبيه فور رفع الأستاذ للدرس.'}
                  </p>
                </div>
              </div>

              {permissionState === 'default' && (
                <button
                  type="button"
                  onClick={() => void onEnablePush()}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--theme-cta)] px-3.5 py-1.5 text-xs font-bold text-[var(--theme-cta-contrast)] shadow-sm transition-colors hover:bg-[var(--theme-cta-hover)]"
                >
                  <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>تفعيل الإشعارات</span>
                </button>
              )}

              {permissionState === 'granted' && (
                <button
                  type="button"
                  onClick={onTogglePushEnabled}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    pushEnabled
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-[var(--theme-accent)]/35 bg-[var(--theme-bg)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  {pushEnabled ? (
                    <>
                      <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>مفعّلة ✓</span>
                    </>
                  ) : (
                    <>
                      <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>مكتومة</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor="notif-grade-pref"
                className="text-xs font-semibold text-[var(--theme-text-muted)]"
              >
                صفّي المفضّل:
              </label>
              <select
                id="notif-grade-pref"
                value={preferredGrade}
                onChange={(e) =>
                  onChangePreferredGrade(e.target.value as AzharGradeId | 'all')
                }
                className="rounded-xl border border-[var(--theme-accent)]/30 bg-[var(--theme-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--theme-text)] focus:border-[var(--theme-accent)] focus:outline-none"
              >
                <option value="all">جميع الصفوف الأزهرية</option>
                {AZHAR_GRADES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-[var(--theme-accent)] hover:bg-[var(--theme-card)]"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تحديد الكل كمقروء</span>
              </button>
            )}
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          {filteredNotifications.length === 0 ? (
            <div className="rounded-2xl border border-[var(--theme-accent)]/15 bg-[var(--theme-bg)] p-8 text-center">
              <Bell
                className="mx-auto h-8 w-8 text-[var(--theme-text-muted)]/60"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-semibold text-[var(--theme-text)]">
                لا توجد إشعارات جديدة لهذا الصف حالياً
              </p>
              <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                عند رفع درس جديد أو نشر تنبيه من الأستاذ محمد المهر سيظهر هنا
                مباشرة.
              </p>
            </div>
          ) : (
            filteredNotifications.map((notif) => {
              const isUnread = !readSet.has(notif.id);
              return (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => onSelectNotification(notif)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-right transition-colors ${
                    isUnread
                      ? 'border-[var(--theme-accent)]/50 bg-[var(--theme-card)] hover:border-[var(--theme-accent)]'
                      : 'border-[var(--theme-accent)]/20 bg-[var(--theme-bg)] hover:border-[var(--theme-accent)]/45'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      notif.type === 'new-lesson'
                        ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-contrast)]'
                        : 'bg-[var(--theme-cta)] text-[var(--theme-cta-contrast)]'
                    }`}
                  >
                    {notif.type === 'new-lesson' ? (
                      <Film className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Megaphone className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[var(--theme-accent)]">
                        {getGradeLabel(notif.gradeId)}
                      </span>
                      <span className="text-[10px] text-[var(--theme-text-muted)] tabular-nums">
                        {formatArabicDateTime(notif.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-[var(--theme-text)]">
                      {notif.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--theme-text-muted)]">
                      {notif.body}
                    </p>
                  </div>

                  {isUnread && (
                    <span
                      aria-label="غير مقروء"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--theme-cta)]"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
