import {BellRing, X} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import AskTeacherSection from './components/AskTeacherSection';
import AuthModal from './components/AuthModal';
import CelebrationBurst from './components/CelebrationBurst';
import Footer from './components/Footer';
import GradesSection from './components/GradesSection';
import HeroSection from './components/HeroSection';
import Navbar from './components/Navbar';
import NotificationsPanel from './components/NotificationsPanel';
import OfflineIndicator from './components/OfflineIndicator';
import PrintableCertificateSheet from './components/PrintableCertificateSheet';
import PrintableCredentialSheet from './components/PrintableCredentialSheet';
import ReviewsSection from './components/ReviewsSection';
import StudentThemeModal from './components/StudentThemeModal';
import TeacherDashboardModal, {
  type DashboardTab,
} from './components/TeacherDashboardModal';
import TeacherLoginModal from './components/TeacherLoginModal';
import VideosSection from './components/VideosSection';
import {
  completeRedirectSignIn,
  fetchGlobalThemeFromFirestore,
  fetchNotificationsFromFirestore,
  fetchPublicReviewsFromFirestore,
  fetchStudentProgressFromFirestore,
  fetchVideosFromFirestore,
  getCurrentUserIdToken,
  isFirebaseAdminUser,
  saveStudentPreferredTheme,
  saveStudentProgressInFirestore,
  signOutGoogle,
  subscribeToAuth,
  syncUserProfileAndGetTheme,
} from './firebase';
import {applyPlatformTheme} from './themeUtils';
import {
  type AzharGradeId,
  DEFAULT_PLATFORM_THEME,
  type GoogleUserInfo,
  type LessonNotification,
  type PlatformTheme,
  type ReviewsSummary,
  type StudentCertificate,
  type VideoItem,
  type VideoProgressRecord,
} from './types';

const FACEBOOK_URL =
  'https://www.facebook.com/mhmd.almhr.51918?locale=ar_AR';

const STUDENT_THEME_STORAGE = 'almohr_student_theme_v1';
const STUDENT_SESSION_STORAGE = 'almohr_student_session_v1';
const STUDENT_PROGRESS_STORAGE = 'almohr_student_progress_v1';
const DEVICE_KEY_STORAGE = 'almohr_device_progress_key_v1';
const NOTIF_READ_STORAGE = 'almohr_notif_read_ids_v1';
const NOTIF_GRADE_PREF_STORAGE = 'almohr_notif_grade_pref_v1';
const NOTIF_PUSH_OPT_IN_STORAGE = 'almohr_notif_push_opt_in_v1';
const NOTIF_SEEN_IDS_STORAGE = 'almohr_notif_seen_ids_v1';

const EMPTY_REVIEWS: ReviewsSummary = {
  reviews: [],
  averageRating: 0,
  totalCount: 0,
  distribution: {1: 0, 2: 0, 3: 0, 4: 0, 5: 0},
};

function readLocalStudentTheme(): PlatformTheme | null {
  try {
    const raw = localStorage.getItem(STUDENT_THEME_STORAGE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlatformTheme;
    if (
      parsed &&
      typeof parsed.bg === 'string' &&
      typeof parsed.accent === 'string'
    ) {
      if (
        parsed.presetId === 'azhar-emerald' ||
        parsed.presetId === 'parchment-light' ||
        parsed.presetId === 'azhar-bright'
      ) {
        return null;
      }
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function getOrCreateDeviceKey(): string {
  try {
    let key = localStorage.getItem(DEVICE_KEY_STORAGE) || '';
    if (key.length >= 16) return key;
    key =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
    localStorage.setItem(DEVICE_KEY_STORAGE, key);
    return key;
  } catch {
    return 'local_device_key_fallback_001';
  }
}

function readLocalProgressMap(): Record<string, VideoProgressRecord> {
  try {
    const raw = localStorage.getItem(STUDENT_PROGRESS_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, VideoProgressRecord>)
      : {};
  } catch {
    return {};
  }
}

function readLocalStringArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

async function dispatchBrowserPushNotification(
  title: string,
  body: string,
  tag?: string,
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          dir: 'rtl',
          lang: 'ar',
          tag: tag || 'almohr-alert',
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      dir: 'rtl',
      lang: 'ar',
      tag: tag || 'almohr-alert',
    });
  } catch {
    // Ignore browser notification restrictions
  }
}

export default function App() {
  const [selectedGrade, setSelectedGrade] = useState<AzharGradeId | 'all'>(
    'all',
  );
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [requestedVideoId, setRequestedVideoId] = useState<string | null>(null);
  const [reviewsSummary, setReviewsSummary] =
    useState<ReviewsSummary>(EMPTY_REVIEWS);

  // Student Watch Progress State (#3)
  const [progressMap, setProgressMap] = useState<
    Record<string, VideoProgressRecord>
  >(() => readLocalProgressMap());

  // New Lesson & Mobile Notifications State (#5)
  const [notifications, setNotifications] = useState<LessonNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() =>
    readLocalStringArray(NOTIF_READ_STORAGE),
  );
  const [notifGradePref, setNotifGradePref] = useState<AzharGradeId | 'all'>(
    () => {
      try {
        return (
          (localStorage.getItem(NOTIF_GRADE_PREF_STORAGE) as
            | AzharGradeId
            | 'all') || 'all'
        );
      } catch {
        return 'all';
      }
    },
  );
  const [pushEnabled, setPushEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(NOTIF_PUSH_OPT_IN_STORAGE) === 'true';
    } catch {
      return false;
    }
  });
  const [permissionState, setPermissionState] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );
  const [liveToastNotif, setLiveToastNotif] =
    useState<LessonNotification | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(
    new Set(readLocalStringArray(NOTIF_SEEN_IDS_STORAGE)),
  );
  const initialNotifLoadDoneRef = useRef(false);

  // Global theme + student's personal chosen theme
  const [globalTheme, setGlobalTheme] = useState<PlatformTheme>(
    DEFAULT_PLATFORM_THEME,
  );
  const [activeTheme, setActiveTheme] = useState<PlatformTheme>(
    () => readLocalStudentTheme() || DEFAULT_PLATFORM_THEME,
  );
  const [studentThemeOpen, setStudentThemeOpen] = useState(false);

  // Multi-provider Auth state (Google, Facebook, Email/Password + Server fallback)
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<GoogleUserInfo | null>(null);
  const [serverStudentUser, setServerStudentUser] =
    useState<GoogleUserInfo | null>(null);
  const [studentToken, setStudentToken] = useState<string | null>(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);

  const activeUser = googleUser || serverStudentUser;

  // Teacher auth token & session password held strictly in React state
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState<string>('محمد المهر');
  const [sessionPassword, setSessionPassword] = useState<string>('');
  const [printablePassword, setPrintablePassword] = useState<string>('');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [dashboardInitialTab, setDashboardInitialTab] =
    useState<DashboardTab>('videos');

  // Print target: either teacher credentials or student certificate
  const [printMode, setPrintMode] = useState<'credential' | 'certificate'>(
    'credential',
  );
  const [certificateToPrint, setCertificateToPrint] =
    useState<StudentCertificate | null>(null);

  // Scroll Progress Bar (#7) & Completion Celebration Burst (#1)
  const [scrollProgress, setScrollProgress] = useState(0);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [celebrationLabel, setCelebrationLabel] = useState<string | undefined>(
    undefined,
  );

  const triggerCelebration = useCallback((label?: string) => {
    setCelebrationLabel(label);
    setCelebrationKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const updateScroll = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, {passive: true});
    window.addEventListener('resize', updateScroll, {passive: true});
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  // Apply active theme immediately on change
  useEffect(() => {
    applyPlatformTheme(activeTheme);
  }, [activeTheme]);

  // Complete any pending mobile redirect login & subscribe to Firebase Auth
  useEffect(() => {
    void completeRedirectSignIn();

    const unsubscribe = subscribeToAuth(async (firebaseUser) => {
      if (!firebaseUser) {
        setGoogleUser(null);
        setIsFirebaseAdmin(false);
        return;
      }

      const primaryProvider =
        firebaseUser.providerData?.[0]?.providerId || 'password';

      setGoogleUser({
        uid: firebaseUser.uid,
        displayName:
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'طالب أزهري',
        email: firebaseUser.email || '',
        emailVerified: firebaseUser.emailVerified,
        photoURL: firebaseUser.photoURL || '',
        providerId: primaryProvider,
      });
      setIsFirebaseAdmin(isFirebaseAdminUser(firebaseUser));

      try {
        const cloudTheme = await syncUserProfileAndGetTheme(firebaseUser);
        if (cloudTheme) {
          setActiveTheme(cloudTheme);
          try {
            localStorage.setItem(
              STUDENT_THEME_STORAGE,
              JSON.stringify(cloudTheme),
            );
          } catch {
            // Ignore localStorage error
          }
        }
      } catch {
        // Keep current theme on profile sync error
      }
    });
    return unsubscribe;
  }, []);

  // Restore server-backed student session (used seamlessly on external domains)
  useEffect(() => {
    let savedToken = '';
    try {
      savedToken = localStorage.getItem(STUDENT_SESSION_STORAGE) || '';
    } catch {
      savedToken = '';
    }
    if (!savedToken) return;

    fetch('/api/student/me', {
      headers: {Authorization: `Bearer ${savedToken}`},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setStudentToken(savedToken);
          setServerStudentUser(data.user as GoogleUserInfo);
        } else {
          try {
            localStorage.removeItem(STUDENT_SESSION_STORAGE);
          } catch {
            // Ignore storage error
          }
        }
      })
      .catch(() => {});
  }, []);

  // Load synced student progress from Firestore & Express server
  useEffect(() => {
    let cancelled = false;
    async function syncProgress() {
      const deviceKey = getOrCreateDeviceKey();
      const idToken = googleUser ? await getCurrentUserIdToken() : null;
      const authToken = studentToken || idToken || '';
      const [firestoreList, serverList] = await Promise.all([
        googleUser
          ? fetchStudentProgressFromFirestore(googleUser.uid).catch(
              () => [] as VideoProgressRecord[],
            )
          : Promise.resolve([] as VideoProgressRecord[]),
        fetch('/api/progress', {
          headers: {
            'X-Student-Key': deviceKey,
            ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
          },
        })
          .then((r) => (r.ok ? r.json() : {progress: []}))
          .then((d) =>
            Array.isArray(d.progress)
              ? (d.progress as VideoProgressRecord[])
              : [],
          )
          .catch(() => [] as VideoProgressRecord[]),
      ]);

      if (cancelled) return;
      if (firestoreList.length === 0 && serverList.length === 0) return;

      setProgressMap((prev) => {
        const next: Record<string, VideoProgressRecord> = {...prev};
        for (const rec of [...serverList, ...firestoreList]) {
          if (!rec || !rec.videoId) continue;
          const existing = next[rec.videoId];
          if (!existing) {
            next[rec.videoId] = rec;
          } else {
            const tNew = new Date(rec.updatedAt).getTime() || 0;
            const tOld = new Date(existing.updatedAt).getTime() || 0;
            next[rec.videoId] = {
              ...(tNew >= tOld ? rec : existing),
              completed: Boolean(existing.completed || rec.completed),
            };
          }
        }
        try {
          localStorage.setItem(STUDENT_PROGRESS_STORAGE, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });
    }
    void syncProgress();
    return () => {
      cancelled = true;
    };
  }, [googleUser, studentToken]);

  const handleSaveProgress = useCallback(
    (input: Omit<VideoProgressRecord, 'updatedAt'>) => {
      const record: VideoProgressRecord = {
        ...input,
        updatedAt: new Date().toISOString(),
      };
      const wasCompleted = Boolean(progressMap[input.videoId]?.completed);
      const newlyCompleted = Boolean(input.completed && !wasCompleted);

      setProgressMap((prev) => {
        const next = {...prev, [input.videoId]: record};
        try {
          localStorage.setItem(STUDENT_PROGRESS_STORAGE, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });

      if (newlyCompleted) {
        const gradeVideos = videos.filter((v) => v.gradeId === input.gradeId);
        const completedCount = gradeVideos.filter(
          (v) => v.id === input.videoId || progressMap[v.id]?.completed,
        ).length;
        if (gradeVideos.length > 0 && completedCount === gradeVideos.length) {
          triggerCelebration('ما شاء الله! أتممت جميع دروس هذا الصف 100%');
        } else {
          triggerCelebration('أحسنت! تم إتمام الدرس بنجاح');
        }
      }

      const deviceKey = getOrCreateDeviceKey();
      void (async () => {
        const idToken = googleUser ? await getCurrentUserIdToken() : null;
        const authToken = studentToken || idToken || '';
        fetch('/api/progress', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Student-Key': deviceKey,
            ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
          },
          body: JSON.stringify(input),
        }).catch(() => {});

        if (googleUser) {
          saveStudentProgressInFirestore(googleUser.uid, input).catch(
            () => {},
          );
        }
      })();
    },
    [googleUser, progressMap, studentToken, triggerCelebration, videos],
  );

  const loadGlobalTheme = useCallback(async () => {
    try {
      const firestoreTheme = await fetchGlobalThemeFromFirestore();
      if (firestoreTheme) {
        setGlobalTheme(firestoreTheme);
        if (!readLocalStudentTheme()) {
          setActiveTheme(firestoreTheme);
        }
        return;
      }
    } catch {
      // Fallback to Express theme endpoint
    }

    try {
      const res = await fetch('/api/theme');
      const data = await res.json();
      if (data?.theme) {
        const fetched =
          data.theme.presetId === 'azhar-emerald' ||
          data.theme.presetId === 'parchment-light' ||
          data.theme.presetId === 'azhar-bright'
            ? DEFAULT_PLATFORM_THEME
            : (data.theme as PlatformTheme);
        setGlobalTheme(fetched);
        if (!readLocalStudentTheme()) {
          setActiveTheme(fetched);
        }
      }
    } catch {
      // Keep default theme
    }
  }, []);

  const loadVideos = useCallback(async () => {
    setVideosLoading(true);
    try {
      const [firestoreVideos, serverVideos] = await Promise.all([
        fetchVideosFromFirestore().catch(() => [] as VideoItem[]),
        fetch('/api/videos')
          .then((r) => (r.ok ? r.json() : {videos: []}))
          .then((d) =>
            Array.isArray(d.videos) ? (d.videos as VideoItem[]) : [],
          )
          .catch(() => [] as VideoItem[]),
      ]);

      const merged = new Map<string, VideoItem>();
      for (const v of firestoreVideos) {
        merged.set(v.id, v);
      }
      for (const v of serverVideos) {
        const existing = merged.get(v.id);
        if (!existing) {
          merged.set(v.id, v);
        } else {
          merged.set(v.id, {
            ...existing,
            ...v,
            commentsCount: Math.max(
              existing.commentsCount || 0,
              v.commentsCount || 0,
            ),
            quizQuestions:
              v.quizQuestions && v.quizQuestions.length > 0
                ? v.quizQuestions
                : existing.quizQuestions,
            quizQuestion: v.quizQuestion || existing.quizQuestion,
            quizOptions:
              v.quizOptions && v.quizOptions.length > 0
                ? v.quizOptions
                : existing.quizOptions,
            quizCorrectIndex:
              typeof v.quizCorrectIndex === 'number' && v.quizCorrectIndex >= 0
                ? v.quizCorrectIndex
                : existing.quizCorrectIndex,
          });
        }
      }

      const sorted = Array.from(merged.values()).sort(
        (a, b) =>
          (new Date(b.createdAt).getTime() || 0) -
          (new Date(a.createdAt).getTime() || 0),
      );
      setVideos(sorted);
    } catch {
      setVideos([]);
    } finally {
      setVideosLoading(false);
    }
  }, []);

  const handleIncomingLiveNotification = useCallback(
    (incoming: LessonNotification, showVisualAlert: boolean) => {
      const matchesGrade =
        notifGradePref === 'all' ||
        incoming.gradeId === 'all' ||
        incoming.gradeId === notifGradePref;

      const alreadySeen = seenNotifIdsRef.current.has(incoming.id);
      if (!alreadySeen) {
        seenNotifIdsRef.current.add(incoming.id);
        try {
          localStorage.setItem(
            NOTIF_SEEN_IDS_STORAGE,
            JSON.stringify(Array.from(seenNotifIdsRef.current).slice(-100)),
          );
        } catch {
          // Ignore storage error
        }

        if (showVisualAlert && matchesGrade) {
          setLiveToastNotif(incoming);
          if (pushEnabled) {
            void dispatchBrowserPushNotification(
              incoming.title,
              incoming.body,
              incoming.id,
            );
          }
        }
      }

      setNotifications((prev) => {
        if (prev.some((n) => n.id === incoming.id)) return prev;
        return [incoming, ...prev].slice(0, 30);
      });
    },
    [notifGradePref, pushEnabled],
  );

  const loadNotifications = useCallback(async () => {
    try {
      const [fsList, srvList] = await Promise.all([
        fetchNotificationsFromFirestore().catch(() => [] as LessonNotification[]),
        fetch('/api/notifications')
          .then((r) => (r.ok ? r.json() : {notifications: []}))
          .then((d) =>
            Array.isArray(d.notifications)
              ? (d.notifications as LessonNotification[])
              : [],
          )
          .catch(() => [] as LessonNotification[]),
      ]);

      const map = new Map<string, LessonNotification>();
      for (const n of [...fsList, ...srvList]) {
        if (n && n.id) map.set(n.id, n);
      }
      const sorted = Array.from(map.values())
        .sort(
          (a, b) =>
            (new Date(b.createdAt).getTime() || 0) -
            (new Date(a.createdAt).getTime() || 0),
        )
        .slice(0, 30);

      // Notify on unseen recent alerts once baseline has been captured
      const hadSeenBefore = seenNotifIdsRef.current.size > 0;
      if (hadSeenBefore || initialNotifLoadDoneRef.current) {
        const unseenNewest = sorted.find(
          (n) => !seenNotifIdsRef.current.has(n.id),
        );
        if (unseenNewest) {
          const matchesGrade =
            notifGradePref === 'all' ||
            unseenNewest.gradeId === 'all' ||
            unseenNewest.gradeId === notifGradePref;
          if (matchesGrade && pushEnabled) {
            void dispatchBrowserPushNotification(
              unseenNewest.title,
              unseenNewest.body,
              unseenNewest.id,
            );
          }
        }
      }

      for (const n of sorted) {
        seenNotifIdsRef.current.add(n.id);
      }
      try {
        localStorage.setItem(
          NOTIF_SEEN_IDS_STORAGE,
          JSON.stringify(Array.from(seenNotifIdsRef.current).slice(-100)),
        );
      } catch {
        // Ignore storage error
      }
      initialNotifLoadDoneRef.current = true;
      setNotifications(sorted);
    } catch {
      // Keep current notifications
    }
  }, [notifGradePref, pushEnabled]);

  const loadReviews = useCallback(async () => {
    try {
      const [firestoreSummary, serverSummary] = await Promise.all([
        fetchPublicReviewsFromFirestore().catch(() => EMPTY_REVIEWS),
        fetch('/api/reviews')
          .then((r) => (r.ok ? r.json() : EMPTY_REVIEWS))
          .catch(() => EMPTY_REVIEWS),
      ]);

      const mergedMap = new Map<string, ReviewsSummary['reviews'][number]>();
      for (const r of firestoreSummary.reviews || []) {
        mergedMap.set(r.id, r);
      }
      for (const r of serverSummary.reviews || []) {
        if (!mergedMap.has(r.id)) {
          mergedMap.set(r.id, r);
        }
      }
      const reviews = Array.from(mergedMap.values()).sort(
        (a, b) =>
          (new Date(b.createdAt).getTime() || 0) -
          (new Date(a.createdAt).getTime() || 0),
      );
      const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
      };
      let sum = 0;
      for (const r of reviews) {
        const star = Math.min(5, Math.max(1, Math.round(r.rating))) as
          | 1
          | 2
          | 3
          | 4
          | 5;
        distribution[star] += 1;
        sum += star;
      }
      const totalCount = reviews.length;
      const averageRating =
        totalCount > 0 ? Math.round((sum / totalCount) * 10) / 10 : 0;
      setReviewsSummary({reviews, averageRating, totalCount, distribution});
    } catch {
      // Keep current summary
    }
  }, []);

  useEffect(() => {
    loadGlobalTheme();
    loadVideos();
    loadReviews();
    loadNotifications();
  }, [loadGlobalTheme, loadVideos, loadReviews, loadNotifications]);

  // Subscribe to real-time SSE notifications from server
  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }
    const source = new EventSource('/api/notifications/stream');
    const onNotif = (evt: MessageEvent) => {
      try {
        const notif = JSON.parse(evt.data) as LessonNotification;
        if (notif && notif.id) {
          handleIncomingLiveNotification(notif, true);
          if (notif.type === 'new-lesson') {
            void loadVideos();
          }
        }
      } catch {
        // Ignore malformed SSE event
      }
    };
    source.addEventListener('notification', onNotif as EventListener);
    return () => {
      source.removeEventListener('notification', onNotif as EventListener);
      source.close();
    };
  }, [handleIncomingLiveNotification, loadVideos]);

  const unreadNotificationsCount = useMemo(() => {
    const readSet = new Set(readNotifIds);
    return notifications.filter((n) => {
      if (readSet.has(n.id)) return false;
      return (
        notifGradePref === 'all' ||
        n.gradeId === 'all' ||
        n.gradeId === notifGradePref
      );
    }).length;
  }, [notifications, readNotifIds, notifGradePref]);

  function markNotifsRead(ids: string[]) {
    setReadNotifIds((prev) => {
      const next = Array.from(new Set([...prev, ...ids])).slice(-150);
      try {
        localStorage.setItem(NOTIF_READ_STORAGE, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }

  async function handleEnablePushNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionState('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    setPermissionState(result);
    if (result === 'granted') {
      setPushEnabled(true);
      try {
        localStorage.setItem(NOTIF_PUSH_OPT_IN_STORAGE, 'true');
      } catch {
        // Ignore storage error
      }
      await dispatchBrowserPushNotification(
        'تم تفعيل تنبيهات منصة المهر',
        'سيصلك إشعار فوري على جهازك عند إضافة أي درس جديد للأزهر الشريف.',
        'almohr-welcome-push',
      );
    }
  }

  function handleTogglePushEnabled() {
    setPushEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(NOTIF_PUSH_OPT_IN_STORAGE, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }

  function handleChangeNotifGradePref(grade: AzharGradeId | 'all') {
    setNotifGradePref(grade);
    try {
      localStorage.setItem(NOTIF_GRADE_PREF_STORAGE, grade);
    } catch {
      // Ignore storage error
    }
  }

  function handleSelectNotification(notif: LessonNotification) {
    markNotifsRead([notif.id]);
    setNotificationsOpen(false);
    setLiveToastNotif(null);
    if (notif.gradeId !== 'all') {
      setSelectedGrade(notif.gradeId);
    }
    if (notif.videoId) {
      setRequestedVideoId(notif.videoId);
    }
    const el = document.getElementById('videos');
    if (el) {
      el.scrollIntoView({behavior: 'smooth'});
    }
  }

  async function handleOpenAuthModal() {
    setAuthModalOpen(true);
  }

  function handleServerAuthSuccess(user: GoogleUserInfo, token: string) {
    setServerStudentUser(user);
    setStudentToken(token);
    try {
      localStorage.setItem(STUDENT_SESSION_STORAGE, token);
    } catch {
      // Ignore storage error
    }
  }

  async function handleGoogleSignOut() {
    await signOutGoogle();
    setServerStudentUser(null);
    setStudentToken(null);
    try {
      localStorage.removeItem(STUDENT_SESSION_STORAGE);
    } catch {
      // Ignore storage error
    }
    if (!teacherToken) {
      setDashboardOpen(false);
    }
  }

  function handleSelectGradeFromCard(gradeId: AzharGradeId) {
    setSelectedGrade(gradeId);
    const el = document.getElementById('videos');
    if (el) {
      el.scrollIntoView({behavior: 'smooth'});
    }
  }

  function handleTeacherLoginSuccess(
    token: string,
    name: string,
    enteredPassword: string,
  ) {
    setTeacherToken(token);
    setTeacherName(name);
    setSessionPassword(enteredPassword);
    setPrintablePassword(enteredPassword);
    setLoginModalOpen(false);
    setDashboardInitialTab('videos');
    setDashboardOpen(true);
  }

  function handleTeacherSessionUnlocked(
    token: string,
    name: string,
    enteredPassword: string,
  ) {
    setTeacherToken(token);
    setTeacherName(name);
    setSessionPassword(enteredPassword);
    setPrintablePassword(enteredPassword);
  }

  function handleTeacherLogout() {
    setTeacherToken(null);
    setSessionPassword('');
    setPrintablePassword('');
    setDashboardOpen(false);
    applyPlatformTheme(activeTheme);
  }

  async function handleSaveStudentTheme(theme: PlatformTheme) {
    setActiveTheme(theme);
    try {
      localStorage.setItem(STUDENT_THEME_STORAGE, JSON.stringify(theme));
    } catch {
      // Ignore storage error
    }
    if (googleUser) {
      await saveStudentPreferredTheme(googleUser.uid, theme);
    }
  }

  async function handleResetStudentTheme() {
    setActiveTheme(globalTheme);
    try {
      localStorage.removeItem(STUDENT_THEME_STORAGE);
    } catch {
      // Ignore storage error
    }
    if (googleUser) {
      await saveStudentPreferredTheme(googleUser.uid, globalTheme);
    }
  }

  function handlePrintCredentials() {
    setPrintMode('credential');
    setTimeout(() => {
      window.print();
    }, 80);
  }

  function handlePrintCertificate(cert: StudentCertificate) {
    setCertificateToPrint(cert);
    setPrintMode('certificate');
    setTimeout(() => {
      window.print();
    }, 80);
  }

  return (
    <>
      {/* Top Scroll Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed top-0 right-0 left-0 z-50 h-[3px] bg-transparent"
      >
        <div
          className="h-full w-full bg-gradient-to-l from-[var(--theme-cta)] via-[var(--theme-accent)] to-[var(--theme-accent-light)] transition-transform duration-150 ease-out"
          style={{
            transform: `scaleX(${scrollProgress})`,
            transformOrigin: 'right center',
          }}
        />
      </div>

      <div className="azhar-geometric-bg no-print min-h-screen text-[var(--theme-text)] transition-colors duration-300">
        <Navbar
          googleUser={activeUser}
          isFirebaseAdmin={isFirebaseAdmin}
          onOpenAuth={() => setAuthModalOpen(true)}
          onGoogleSignOut={handleGoogleSignOut}
          onOpenStudentTheme={() => setStudentThemeOpen(true)}
          unreadNotificationsCount={unreadNotificationsCount}
          onOpenNotifications={() => {
            if (typeof window !== 'undefined' && 'Notification' in window) {
              setPermissionState(Notification.permission);
            }
            setNotificationsOpen(true);
          }}
          isTeacherAuthenticated={Boolean(teacherToken)}
          onOpenTeacherLogin={() => setLoginModalOpen(true)}
          onOpenDashboard={() => {
            setDashboardInitialTab('videos');
            setDashboardOpen(true);
          }}
          onOpenDesignerHub={() => {
            setDashboardInitialTab('site-info');
            setDashboardOpen(true);
          }}
        />

        <main>
          <HeroSection facebookUrl={FACEBOOK_URL} lessonsCount={videos.length} />

          <GradesSection
            selectedGrade={selectedGrade}
            onSelectGrade={handleSelectGradeFromCard}
            videos={videos}
            progressMap={progressMap}
          />

          <VideosSection
            videos={videos}
            loading={videosLoading}
            selectedGrade={selectedGrade}
            onChangeGrade={setSelectedGrade}
            googleUser={activeUser}
            isFirebaseAdmin={isFirebaseAdmin}
            teacherToken={teacherToken}
            studentToken={studentToken}
            progressMap={progressMap}
            onSaveProgress={handleSaveProgress}
            requestedVideoId={requestedVideoId}
            onClearRequestedVideo={() => setRequestedVideoId(null)}
            onGoogleSignIn={handleOpenAuthModal}
            onPrintCertificate={handlePrintCertificate}
            onRefreshVideos={loadVideos}
            onCelebrate={(msg) => triggerCelebration(msg)}
          />

          <AskTeacherSection />

          <ReviewsSection
            summary={reviewsSummary}
            googleUser={activeUser}
            onGoogleSignIn={handleOpenAuthModal}
            onReviewSubmitted={loadReviews}
          />
        </main>

        <Footer facebookUrl={FACEBOOK_URL} />

        {notificationsOpen && (
          <NotificationsPanel
            notifications={notifications}
            readIds={readNotifIds}
            preferredGrade={notifGradePref}
            pushEnabled={pushEnabled}
            permissionState={permissionState}
            onChangePreferredGrade={handleChangeNotifGradePref}
            onEnablePush={handleEnablePushNotifications}
            onTogglePushEnabled={handleTogglePushEnabled}
            onMarkAllRead={() =>
              markNotifsRead(notifications.map((n) => n.id))
            }
            onSelectNotification={handleSelectNotification}
            onClose={() => setNotificationsOpen(false)}
          />
        )}

        {authModalOpen && (
          <AuthModal
            onClose={() => setAuthModalOpen(false)}
            onServerAuthSuccess={handleServerAuthSuccess}
          />
        )}

        {studentThemeOpen && (
          <StudentThemeModal
            currentTheme={activeTheme}
            globalTheme={globalTheme}
            isGoogleSignedIn={Boolean(googleUser)}
            onPreviewTheme={applyPlatformTheme}
            onSaveStudentTheme={handleSaveStudentTheme}
            onResetToGlobal={handleResetStudentTheme}
            onClose={() => {
              applyPlatformTheme(activeTheme);
              setStudentThemeOpen(false);
            }}
          />
        )}

        {loginModalOpen && !teacherToken && (
          <TeacherLoginModal
            onClose={() => setLoginModalOpen(false)}
            onSuccess={handleTeacherLoginSuccess}
          />
        )}

        {dashboardOpen && (teacherToken || isFirebaseAdmin) && (
          <TeacherDashboardModal
            token={teacherToken}
            teacherName={teacherName}
            sessionPassword={sessionPassword}
            googleUser={activeUser}
            isFirebaseAdmin={isFirebaseAdmin}
            initialTab={dashboardInitialTab}
            onTeacherSessionUnlocked={handleTeacherSessionUnlocked}
            videos={videos}
            savedTheme={globalTheme}
            onPreviewTheme={applyPlatformTheme}
            onThemeSaved={(theme) => {
              setGlobalTheme(theme);
              if (!readLocalStudentTheme()) {
                setActiveTheme(theme);
              }
            }}
            onPasswordUpdated={(updated) => {
              setSessionPassword(updated);
              setPrintablePassword(updated);
            }}
            onPrintablePasswordChange={setPrintablePassword}
            onPrintCredentials={handlePrintCredentials}
            onClose={() => {
              applyPlatformTheme(activeTheme);
              setDashboardOpen(false);
            }}
            onLogout={handleTeacherLogout}
            onVideosChanged={loadVideos}
            onReviewsChanged={loadReviews}
            onNotificationsChanged={() => void loadNotifications()}
          />
        )}
      </div>

      {printMode === 'certificate' && certificateToPrint ? (
        <PrintableCertificateSheet certificate={certificateToPrint} />
      ) : (
        (teacherToken || isFirebaseAdmin) && (
          <PrintableCredentialSheet
            teacherName={teacherName}
            passwordToPrint={printablePassword}
          />
        )
      )}

      {/* Live In-App New Lesson / Announcement Toast */}
      {liveToastNotif && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-slide-in no-print fixed right-4 bottom-4 z-50 flex max-w-sm items-start gap-3 rounded-2xl border border-[var(--theme-accent)]/40 bg-[var(--theme-surface)] p-4 shadow-2xl"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-cta)] text-[var(--theme-cta-contrast)]">
            <BellRing className="animate-bell-ring h-4 w-4" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={() => handleSelectNotification(liveToastNotif)}
            className="min-w-0 flex-1 text-right"
          >
            <p className="text-xs font-bold text-[var(--theme-accent)]">
              تنبيه جديد من منصة المهر
            </p>
            <p className="mt-0.5 truncate text-sm font-bold text-[var(--theme-text)]">
              {liveToastNotif.title}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-[var(--theme-text-muted)]">
              {liveToastNotif.body}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setLiveToastNotif(null)}
            aria-label="إغلاق الإشعار"
            className="rounded-lg p-1 text-[var(--theme-text-muted)] hover:bg-[var(--theme-card)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <CelebrationBurst triggerKey={celebrationKey} label={celebrationLabel} />

      <OfflineIndicator />
    </>
  );
}
