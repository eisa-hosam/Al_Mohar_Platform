import {useCallback, useEffect, useState} from 'react';
import AskTeacherSection from './components/AskTeacherSection';
import AuthModal from './components/AuthModal';
import Footer from './components/Footer';
import GradesSection from './components/GradesSection';
import HeroSection from './components/HeroSection';
import Navbar from './components/Navbar';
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
  fetchPublicReviewsFromFirestore,
  fetchVideosFromFirestore,
  isFirebaseAdminUser,
  saveStudentPreferredTheme,
  signOutGoogle,
  subscribeToAuth,
  syncUserProfileAndGetTheme,
} from './firebase';
import {applyPlatformTheme} from './themeUtils';
import {
  type AzharGradeId,
  DEFAULT_PLATFORM_THEME,
  type GoogleUserInfo,
  type PlatformTheme,
  type ReviewsSummary,
  type StudentCertificate,
  type VideoItem,
} from './types';

const FACEBOOK_URL =
  'https://www.facebook.com/mhmd.almhr.51918?locale=ar_AR';

const STUDENT_THEME_STORAGE = 'almohr_student_theme_v1';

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

export default function App() {
  const [selectedGrade, setSelectedGrade] = useState<AzharGradeId | 'all'>(
    'all',
  );
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [reviewsSummary, setReviewsSummary] =
    useState<ReviewsSummary>(EMPTY_REVIEWS);

  // Global theme + student's personal chosen theme
  const [globalTheme, setGlobalTheme] = useState<PlatformTheme>(
    DEFAULT_PLATFORM_THEME,
  );
  const [activeTheme, setActiveTheme] = useState<PlatformTheme>(
    () => readLocalStudentTheme() || DEFAULT_PLATFORM_THEME,
  );
  const [studentThemeOpen, setStudentThemeOpen] = useState(false);

  // Multi-provider Auth state (Google, Facebook, Email/Password)
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<GoogleUserInfo | null>(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);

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

  const loadReviews = useCallback(async () => {
    try {
      const summary = await fetchPublicReviewsFromFirestore();
      setReviewsSummary(summary);
    } catch {
      // Keep current summary
    }
  }, []);

  useEffect(() => {
    loadGlobalTheme();
    loadVideos();
    loadReviews();
  }, [loadGlobalTheme, loadVideos, loadReviews]);

  async function handleOpenAuthModal() {
    setAuthModalOpen(true);
  }

  async function handleGoogleSignOut() {
    await signOutGoogle();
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
      <div className="azhar-geometric-bg no-print min-h-screen text-[var(--theme-text)]">
        <Navbar
          googleUser={googleUser}
          isFirebaseAdmin={isFirebaseAdmin}
          onOpenAuth={() => setAuthModalOpen(true)}
          onGoogleSignOut={handleGoogleSignOut}
          onOpenStudentTheme={() => setStudentThemeOpen(true)}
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
          <HeroSection facebookUrl={FACEBOOK_URL} />

          <GradesSection
            selectedGrade={selectedGrade}
            onSelectGrade={handleSelectGradeFromCard}
            videos={videos}
          />

          <VideosSection
            videos={videos}
            loading={videosLoading}
            selectedGrade={selectedGrade}
            onChangeGrade={setSelectedGrade}
            googleUser={googleUser}
            isFirebaseAdmin={isFirebaseAdmin}
            teacherToken={teacherToken}
            onGoogleSignIn={handleOpenAuthModal}
            onPrintCertificate={handlePrintCertificate}
            onRefreshVideos={loadVideos}
          />

          <AskTeacherSection />

          <ReviewsSection
            summary={reviewsSummary}
            googleUser={googleUser}
            onGoogleSignIn={handleOpenAuthModal}
            onReviewSubmitted={loadReviews}
          />
        </main>

        <Footer facebookUrl={FACEBOOK_URL} />

        {authModalOpen && (
          <AuthModal onClose={() => setAuthModalOpen(false)} />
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
            googleUser={googleUser}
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
    </>
  );
}
