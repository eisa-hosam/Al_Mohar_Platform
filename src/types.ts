export const OFFICIAL_PLATFORM_URL =
  'https://almoharplatform-production.up.railway.app/';

export type AzharStage = 'preparatory' | 'secondary';

export type AzharGradeId =
  | 'prep-1'
  | 'prep-2'
  | 'prep-3'
  | 'sec-1'
  | 'sec-2'
  | 'sec-3';

export interface AzharGrade {
  id: AzharGradeId;
  stage: AzharStage;
  stageLabel: string;
  title: string;
  shortTitle: string;
  orderLabel: string;
  description: string;
}

export const AZHAR_GRADES: AzharGrade[] = [
  {
    id: 'prep-1',
    stage: 'preparatory',
    stageLabel: 'المرحلة الإعدادية الأزهرية',
    title: 'الصف الأول الإعدادي الأزهري',
    shortTitle: 'أولى إعدادي أزهري',
    orderLabel: '٠١',
    description: 'تأسيس أصول اللغة العربية وقواعد النحو والصرف والمطالعة وفق المنهج الأزهري.',
  },
  {
    id: 'prep-2',
    stage: 'preparatory',
    stageLabel: 'المرحلة الإعدادية الأزهرية',
    title: 'الصف الثاني الإعدادي الأزهري',
    shortTitle: 'تانية إعدادي أزهري',
    orderLabel: '٠٢',
    description: 'تعميق الفهم النحوي والتطبيقات الصرفية والنصوص الأدبية لطلاب الأزهر الشريف.',
  },
  {
    id: 'prep-3',
    stage: 'preparatory',
    stageLabel: 'المرحلة الإعدادية الأزهرية',
    title: 'الصف الثالث الإعدادي الأزهري',
    shortTitle: 'تالتة إعدادي أزهري',
    orderLabel: '٠٣',
    description: 'إتقان منهج الشهادة الإعدادية الأزهرية وحل التدريبات والامتحانات النموذجية.',
  },
  {
    id: 'sec-1',
    stage: 'secondary',
    stageLabel: 'المرحلة الثانوية الأزهرية',
    title: 'الصف الأول الثانوي الأزهري',
    shortTitle: 'أولى ثانوي أزهري',
    orderLabel: '٠٤',
    description: 'الانطلاقة المنهجية في النحو والصرف والبلاغة والأدب والنصوص للقسمين العلمي والأدبي.',
  },
  {
    id: 'sec-2',
    stage: 'secondary',
    stageLabel: 'المرحلة الثانوية الأزهرية',
    title: 'الصف الثاني الثانوي الأزهري',
    shortTitle: 'تانية ثانوي أزهري',
    orderLabel: '٠٥',
    description: 'بناء الملكة اللغوية والبلاغية وإتقان أبواب النحو والصرف المقررة بالأزهر.',
  },
  {
    id: 'sec-3',
    stage: 'secondary',
    stageLabel: 'المرحلة الثانوية الأزهرية',
    title: 'الصف الثالث الثانوي الأزهري',
    shortTitle: 'تالتة ثانوي أزهري',
    orderLabel: '٠٦',
    description: 'الشرح الشامل والمراجعات النهائية للشهادة الثانوية الأزهرية بأسلوب مبسط ومتقن.',
  },
];

export const AZHAR_BRANCHES: string[] = [
  'النحو',
  'الصرف',
  'البلاغة',
  'الأدب والنصوص',
  'المطالعة والإنشاء',
  'التجويد والقرآن الكريم',
  'المراجعة النهائية',
];

export interface QuizQuestionItem {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface VideoItem {
  id: string;
  title: string;
  gradeId: AzharGradeId;
  branch: string;
  description: string;
  mimeType: string;
  fileSize: number;
  originalName: string;
  streamUrl: string;
  createdAt: string;
  commentsCount: number;
  quizQuestion?: string;
  quizOptions?: string[];
  quizCorrectIndex?: number;
  quizQuestions?: QuizQuestionItem[];
  teacherUid?: string;
}

export function getVideoQuizQuestions(video: VideoItem): QuizQuestionItem[] {
  if (Array.isArray(video.quizQuestions) && video.quizQuestions.length > 0) {
    return video.quizQuestions
      .filter(
        (q) =>
          q &&
          typeof q.question === 'string' &&
          q.question.trim().length > 0 &&
          Array.isArray(q.options) &&
          q.options.length === 4 &&
          q.options.every((opt) => typeof opt === 'string' && opt.trim().length > 0) &&
          typeof q.correctIndex === 'number' &&
          q.correctIndex >= 0 &&
          q.correctIndex <= 3,
      )
      .slice(0, 3);
  }
  if (
    video.quizQuestion &&
    video.quizQuestion.trim().length > 0 &&
    Array.isArray(video.quizOptions) &&
    video.quizOptions.length === 4 &&
    typeof video.quizCorrectIndex === 'number' &&
    video.quizCorrectIndex >= 0 &&
    video.quizCorrectIndex <= 3
  ) {
    return [
      {
        question: video.quizQuestion.trim(),
        options: video.quizOptions.map((o) => o.trim()),
        correctIndex: video.quizCorrectIndex,
      },
    ];
  }
  return [];
}

export interface QuizSubmissionRecord {
  id: string;
  videoId: string;
  videoTitle: string;
  gradeId: AzharGradeId;
  branch: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  score: number;
  totalQuestions: number;
  allCorrect: boolean;
  selectedAnswers: number[];
  submittedAt: string;
}

export interface TeacherVaultInfo {
  teacherName: string;
  currentPassword: string;
  hasRecovery: boolean;
  updatedAt: string;
}

export interface VideoComment {
  id: string;
  videoId: string;
  authorUid?: string;
  authorName: string;
  content: string;
  isTeacher: boolean;
  createdAt: string;
}

export interface StudentCertificate {
  id: string;
  studentUid: string;
  studentName: string;
  videoId: string;
  videoTitle: string;
  gradeId: AzharGradeId;
  branch: string;
  certificateCode: string;
  issuedAt: string;
}

export interface VideoProgressRecord {
  videoId: string;
  gradeId: AzharGradeId;
  watchedSeconds: number;
  durationSeconds: number;
  progressPercent: number;
  completed: boolean;
  updatedAt: string;
}

export interface LessonNotification {
  id: string;
  type: 'new-lesson' | 'announcement';
  title: string;
  body: string;
  gradeId: AzharGradeId | 'all';
  videoId?: string;
  createdAt: string;
}

export interface GoogleUserInfo {
  uid: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  photoURL: string;
  providerId: string;
}

export interface UserAccountRecord {
  uid: string;
  displayName: string;
  email: string;
  providerId: string;
  photoURL: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface SiteOverviewStats {
  platformName: string;
  nodeVersion: string;
  uptimeSeconds: number;
  serverVideosCount: number;
  totalStorageBytes: number;
  inquiriesTotal: number;
  inquiriesPending: number;
  quizSubmissionsCount?: number;
  quizAllCorrectCount?: number;
  activeThemePreset: string;
}

export interface StudentInquiry {
  id: string;
  trackingCode: string;
  studentName: string;
  gradeId: AzharGradeId;
  question: string;
  teacherReply: string | null;
  createdAt: string;
  repliedAt: string | null;
}

export interface PlatformReview {
  id: string;
  studentName: string;
  gradeId: AzharGradeId;
  rating: number;
  comment: string;
  isVisible: boolean;
  createdAt: string;
}

export interface ReviewsSummary {
  reviews: PlatformReview[];
  averageRating: number;
  totalCount: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface PlatformTheme {
  presetId: string;
  bg: string;
  bgSecondary: string;
  surface: string;
  card: string;
  accent: string;
  accentLight: string;
  text: string;
  textMuted: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  theme: PlatformTheme;
}

export const DEFAULT_PLATFORM_THEME: PlatformTheme = {
  presetId: 'modern-classic',
  bg: '#F8FAFC',
  bgSecondary: '#F1F5F9',
  surface: '#FFFFFF',
  card: '#EFF6FF',
  accent: '#2563EB',
  accentLight: '#1D4ED8',
  text: '#1E293B',
  textMuted: '#475569',
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'modern-classic',
    name: 'التركيبة الكلاسيكية العصرية (الافتراضي)',
    description:
      'أزرق ملكي هادئ مع برتقالي تفاعلي وخلفية مريحة للعين — التركيز والثقة',
    theme: DEFAULT_PLATFORM_THEME,
  },
  {
    id: 'azhar-ivory-emerald',
    name: 'الأزهري العاجي والزمرد',
    description: 'خلفية عاجية دافئة مع الزمرد والذهب',
    theme: {
      presetId: 'azhar-ivory-emerald',
      bg: '#f7f5ee',
      bgSecondary: '#ede9dc',
      surface: '#ffffff',
      card: '#f4efe2',
      accent: '#0b6b49',
      accentLight: '#8a5d0b',
      text: '#0a2219',
      textMuted: '#3b5449',
    },
  },
  {
    id: 'sky-emerald-clear',
    name: 'الأبيض النقي والأزرق السماوي',
    description: 'وضوح عالٍ وخطوط ناصعة مناسبة للقراءة النهارية الطويلة',
    theme: {
      presetId: 'sky-emerald-clear',
      bg: '#f3f7fa',
      bgSecondary: '#e6eff6',
      surface: '#ffffff',
      card: '#eef5fb',
      accent: '#0f5c8c',
      accentLight: '#0b476e',
      text: '#0d2233',
      textMuted: '#3d5669',
    },
  },
  {
    id: 'azhar-emerald-night',
    name: 'الزمرد الأزهري الداكن والذهب',
    description: 'طابع ليلي وقور بدرجات الزمرد الداكن والذهب',
    theme: {
      presetId: 'azhar-emerald-night',
      bg: '#082018',
      bgSecondary: '#0c2b21',
      surface: '#11362a',
      card: '#164234',
      accent: '#d4ac54',
      accentLight: '#ebd08c',
      text: '#faf7f0',
      textMuted: '#d6cfc0',
    },
  },
  {
    id: 'royal-navy',
    name: 'الأزرق الملكي والذهب',
    description: 'طابع علمي وقور بدرجات الكحلي والذهبي',
    theme: {
      presetId: 'royal-navy',
      bg: '#0b172a',
      bgSecondary: '#11223d',
      surface: '#172b4d',
      card: '#1f3761',
      accent: '#d8b448',
      accentLight: '#f2d982',
      text: '#f8fafc',
      textMuted: '#cbd5e1',
    },
  },
  {
    id: 'burgundy-gold',
    name: 'العنابي التراثي والذهب',
    description: 'لون المخطوطات والتراث الإسلامي الأصيل',
    theme: {
      presetId: 'burgundy-gold',
      bg: '#210d14',
      bgSecondary: '#2d121c',
      surface: '#3a1824',
      card: '#491f2e',
      accent: '#d9b059',
      accentLight: '#f0d490',
      text: '#faf5f2',
      textMuted: '#dfd0cb',
    },
  },
];

