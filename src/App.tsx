import {useCallback, useEffect, useState} from 'react';
import AskTeacherSection from './components/AskTeacherSection';
import Footer from './components/Footer';
import GradesSection from './components/GradesSection';
import HeroSection from './components/HeroSection';
import Navbar from './components/Navbar';
import ReviewsSection from './components/ReviewsSection';
import TeacherDashboardModal from './components/TeacherDashboardModal';
import TeacherLoginModal from './components/TeacherLoginModal';
import VideosSection from './components/VideosSection';
import type {AzharGradeId, ReviewsSummary, VideoItem} from './types';

const FACEBOOK_URL =
  'https://www.facebook.com/mhmd.almhr.51918?locale=ar_AR';

const EMPTY_REVIEWS: ReviewsSummary = {
  reviews: [],
  averageRating: 0,
  totalCount: 0,
  distribution: {1: 0, 2: 0, 3: 0, 4: 0, 5: 0},
};

export default function App() {
  const [selectedGrade, setSelectedGrade] = useState<AzharGradeId | 'all'>(
    'all',
  );
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [reviewsSummary, setReviewsSummary] =
    useState<ReviewsSummary>(EMPTY_REVIEWS);

  // Teacher auth token held strictly in React state (never localStorage/sessionStorage)
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState<string>('محمد المهر');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);

  const loadVideos = useCallback(async () => {
    setVideosLoading(true);
    try {
      const res = await fetch('/api/videos');
      const data = await res.json();
      setVideos(Array.isArray(data.videos) ? data.videos : []);
    } catch {
      setVideos([]);
    } finally {
      setVideosLoading(false);
    }
  }, []);

  const loadReviews = useCallback(async () => {
    try {
      const res = await fetch('/api/reviews');
      const data = await res.json();
      if (data && typeof data.averageRating === 'number') {
        setReviewsSummary(data);
      }
    } catch {
      // Keep current summary
    }
  }, []);

  useEffect(() => {
    loadVideos();
    loadReviews();
  }, [loadVideos, loadReviews]);

  function handleSelectGradeFromCard(gradeId: AzharGradeId) {
    setSelectedGrade(gradeId);
    const el = document.getElementById('videos');
    if (el) {
      el.scrollIntoView({behavior: 'smooth'});
    }
  }

  function handleTeacherLoginSuccess(token: string, name: string) {
    setTeacherToken(token);
    setTeacherName(name);
    setLoginModalOpen(false);
    setDashboardOpen(true);
  }

  function handleTeacherLogout() {
    setTeacherToken(null);
    setDashboardOpen(false);
  }

  return (
    <div className="azhar-geometric-bg min-h-screen text-[#F4EFE6]">
      <Navbar
        isTeacherAuthenticated={Boolean(teacherToken)}
        onOpenTeacherLogin={() => setLoginModalOpen(true)}
        onOpenDashboard={() => setDashboardOpen(true)}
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
          teacherToken={teacherToken}
          onRefreshVideos={loadVideos}
        />

        <AskTeacherSection />

        <ReviewsSection
          summary={reviewsSummary}
          onReviewSubmitted={loadReviews}
        />
      </main>

      <Footer facebookUrl={FACEBOOK_URL} />

      {loginModalOpen && !teacherToken && (
        <TeacherLoginModal
          onClose={() => setLoginModalOpen(false)}
          onSuccess={handleTeacherLoginSuccess}
        />
      )}

      {dashboardOpen && teacherToken && (
        <TeacherDashboardModal
          token={teacherToken}
          teacherName={teacherName}
          videos={videos}
          onClose={() => setDashboardOpen(false)}
          onLogout={handleTeacherLogout}
          onVideosChanged={loadVideos}
          onReviewsChanged={loadReviews}
        />
      )}
    </div>
  );
}
