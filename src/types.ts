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
}

export interface VideoComment {
  id: string;
  videoId: string;
  authorName: string;
  content: string;
  isTeacher: boolean;
  createdAt: string;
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
