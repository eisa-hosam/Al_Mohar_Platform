import {initializeApp} from 'firebase/app';
import {
  type AuthProvider,
  FacebookAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  type AzharGradeId,
  DEFAULT_PLATFORM_THEME,
  type LessonNotification,
  type PlatformReview,
  type PlatformTheme,
  type QuizQuestionItem,
  type QuizSubmissionRecord,
  type ReviewsSummary,
  type StudentCertificate,
  type TeacherVaultInfo,
  type UserAccountRecord,
  type VideoComment,
  type VideoItem,
  type VideoProgressRecord,
} from './types';

export const ADMIN_EMAIL = 'eh1329706@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = (() => {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('public_profile');
facebookProvider.addScope('email');

function isInsideIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: string}).code || '')
      : '';

  switch (code) {
    case 'auth/popup-blocked':
      return 'حظر المتصفح نافذة تسجيل الدخول المنبثقة. يرجى السماح بالنوافذ المنبثقة أو استخدام الدخول بالبريد الإلكتروني وكلمة المرور.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
    case 'auth/unauthorized-domain':
      return `النطاق الحالي (${typeof window !== 'undefined' ? window.location.hostname : ''}) غير مضاف بعد في Authorized Domains داخل Firebase Authentication.`;
    case 'auth/operation-not-allowed':
      return 'طريقة الدخول هذه غير مفعّلة بعد في Firebase Console (Sign-in method).';
    case 'auth/account-exists-with-different-credential':
      return 'يوجد حساب مسجّل بالفعل بنفس البريد الإلكتروني بطريقة دخول أخرى (مثل جوجل أو البريد الإلكتروني).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجّل بالفعل، يمكنك تسجيل الدخول به مباشرة.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة، يجب أن تتكون من 6 أحرف على الأقل.';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/too-many-requests':
      return 'تم إرسال محاولات كثيرة، يرجى الانتظار قليلاً ثم المحاولة مجدداً.';
    default:
      return 'تعذر إتمام تسجيل الدخول حالياً، يرجى المحاولة مرة أخرى أو استخدام البريد الإلكتروني.';
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function isFirebaseAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ADMIN_EMAIL,
  );
}

export function subscribeToAuth(
  callback: (user: User | null) => void,
): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function getCurrentUserIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function completeRedirectSignIn(): Promise<void> {
  try {
    await getRedirectResult(auth);
  } catch (error) {
    console.warn('Redirect sign-in note:', formatFirebaseAuthError(error));
  }
}

async function signInWithProviderMobileSafe(
  provider: AuthProvider,
): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as {code?: string}).code || '')
        : '';

    if (
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment') &&
      !isInsideIframe()
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }

    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  return signInWithProviderMobileSafe(googleProvider);
}

export async function signInWithFacebook(): Promise<User | null> {
  return signInWithProviderMobileSafe(facebookProvider);
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<User> {
  try {
    const result = await signInWithEmailAndPassword(auth, email.trim(), password);
    return result.user;
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function registerWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<User> {
  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password,
    );
    const cleanName = displayName.trim().slice(0, 100);
    if (cleanName) {
      await updateProfile(result.user, {displayName: cleanName});
    }
    try {
      await sendEmailVerification(result.user);
    } catch {
      // Optional verification email
    }
    return result.user;
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function resetPasswordByEmail(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120) || crypto.randomUUID();
}

// ==================== User Profile & Personal Student Theme ====================

export async function syncUserProfileAndGetTheme(
  user: User,
): Promise<PlatformTheme | null> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    const displayName = (user.displayName || user.email || 'طالب أزهري')
      .trim()
      .slice(0, 100);
    const email = (user.email || '').trim().slice(0, 254);
    const providerId = (user.providerData?.[0]?.providerId || 'password')
      .trim()
      .slice(0, 50);
    const photoURL = (user.photoURL || '').trim().slice(0, 500);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        providerId,
        photoURL,
        lastLoginAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return null;
    }

    const data = snap.data();
    await updateDoc(userRef, {
      displayName,
      email,
      providerId,
      photoURL,
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return (data?.preferredTheme as PlatformTheme) || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllUsersForDesigner(): Promise<UserAccountRecord[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, 'users'),
      orderBy('updatedAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid || docSnap.id),
        displayName: String(d.displayName || 'طالب أزهري'),
        email: String(d.email || ''),
        providerId: String(d.providerId || 'google.com'),
        photoURL: String(d.photoURL || ''),
        createdAt: timestampToIso(d.createdAt),
        lastLoginAt: timestampToIso(d.lastLoginAt || d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllCertificatesForDesigner(): Promise<
  StudentCertificate[]
> {
  const path = 'certificates';
  try {
    const q = query(
      collection(db, 'certificates'),
      orderBy('issuedAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        studentUid: String(d.studentUid || ''),
        studentName: String(d.studentName || ''),
        videoId: String(d.videoId || ''),
        videoTitle: String(d.videoTitle || ''),
        gradeId: d.gradeId as AzharGradeId,
        branch: String(d.branch || ''),
        certificateCode: String(d.certificateCode || ''),
        issuedAt: timestampToIso(d.issuedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveStudentPreferredTheme(
  uid: string,
  theme: PlatformTheme,
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      preferredTheme: {
        presetId: theme.presetId.slice(0, 40),
        bg: theme.bg,
        bgSecondary: theme.bgSecondary,
        surface: theme.surface,
        card: theme.card,
        accent: theme.accent,
        accentLight: theme.accentLight,
        text: theme.text,
        textMuted: theme.textMuted,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== Global Platform Theme Setting ====================

export async function fetchGlobalThemeFromFirestore(): Promise<PlatformTheme | null> {
  const path = 'settings/theme';
  try {
    const snap = await getDoc(doc(db, 'settings', 'theme'));
    if (!snap.exists()) return null;
    const d = snap.data();
    const presetId = String(d.presetId || DEFAULT_PLATFORM_THEME.presetId);
    if (
      presetId === 'azhar-emerald' ||
      presetId === 'parchment-light' ||
      presetId === 'azhar-bright'
    ) {
      return DEFAULT_PLATFORM_THEME;
    }
    return {
      presetId,
      bg: String(d.bg || DEFAULT_PLATFORM_THEME.bg),
      bgSecondary: String(d.bgSecondary || DEFAULT_PLATFORM_THEME.bgSecondary),
      surface: String(d.surface || DEFAULT_PLATFORM_THEME.surface),
      card: String(d.card || DEFAULT_PLATFORM_THEME.card),
      accent: String(d.accent || DEFAULT_PLATFORM_THEME.accent),
      accentLight: String(d.accentLight || DEFAULT_PLATFORM_THEME.accentLight),
      text: String(d.text || DEFAULT_PLATFORM_THEME.text),
      textMuted: String(d.textMuted || DEFAULT_PLATFORM_THEME.textMuted),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveGlobalThemeToFirestore(
  theme: PlatformTheme,
): Promise<void> {
  const path = 'settings/theme';
  try {
    await setDoc(doc(db, 'settings', 'theme'), {
      presetId: theme.presetId.slice(0, 40),
      bg: theme.bg,
      bgSecondary: theme.bgSecondary,
      surface: theme.surface,
      card: theme.card,
      accent: theme.accent,
      accentLight: theme.accentLight,
      text: theme.text,
      textMuted: theme.textMuted,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==================== Videos & Post-Lesson Quizzes ====================

function sanitizeQuizQuestionsList(
  rawList: QuizQuestionItem[] | undefined,
): QuizQuestionItem[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter(
      (q) =>
        q &&
        typeof q.question === 'string' &&
        q.question.trim().length > 0 &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        q.options.every((opt) => typeof opt === 'string' && opt.trim().length > 0),
    )
    .slice(0, 3)
    .map((q) => ({
      question: q.question.trim().slice(0, 500),
      options: q.options.map((o) => o.trim().slice(0, 200)),
      correctIndex: Math.min(3, Math.max(0, Math.round(Number(q.correctIndex || 0)))),
    }));
}

export async function fetchVideosFromFirestore(): Promise<VideoItem[]> {
  const path = 'videos';
  try {
    const q = query(
      collection(db, 'videos'),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    const videos: VideoItem[] = await Promise.all(
      snap.docs.map(async (docSnap) => {
        const d = docSnap.data();
        let commentsCount = Number(d.commentsCount || 0);
        try {
          const countSnap = await getCountFromServer(
            collection(db, 'videos', docSnap.id, 'comments'),
          );
          commentsCount = countSnap.data().count;
        } catch {
          // Fallback to stored commentsCount
        }
        const quizQuestions: QuizQuestionItem[] = Array.isArray(d.quizQuestions)
          ? sanitizeQuizQuestionsList(d.quizQuestions as QuizQuestionItem[])
          : [];
        return {
          id: docSnap.id,
          title: String(d.title || ''),
          gradeId: d.gradeId as AzharGradeId,
          branch: String(d.branch || ''),
          description: String(d.description || ''),
          mimeType: String(d.mimeType || 'video/mp4'),
          fileSize: Number(d.fileSize || 0),
          originalName: String(d.originalName || 'lesson.mp4'),
          streamUrl: String(d.streamUrl || ''),
          createdAt: timestampToIso(d.createdAt),
          commentsCount,
          quizQuestion: String(d.quizQuestion || ''),
          quizOptions: Array.isArray(d.quizOptions)
            ? d.quizOptions.map(String)
            : [],
          quizCorrectIndex:
            typeof d.quizCorrectIndex === 'number' ? d.quizCorrectIndex : -1,
          quizQuestions,
          teacherUid: String(d.teacherUid || ''),
        };
      }),
    );
    return videos;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveVideoToFirestore(input: {
  id: string;
  title: string;
  gradeId: AzharGradeId;
  branch: string;
  description: string;
  streamUrl: string;
  mimeType: string;
  fileSize: number;
  originalName: string;
  quizQuestions: QuizQuestionItem[];
  teacherUid: string;
}): Promise<void> {
  const safeId = sanitizeId(input.id);
  const path = `videos/${safeId}`;
  const cleanList = sanitizeQuizQuestionsList(input.quizQuestions);
  const first = cleanList[0];

  try {
    await setDoc(doc(db, 'videos', safeId), {
      id: safeId,
      title: input.title.trim().slice(0, 150),
      gradeId: input.gradeId,
      branch: input.branch.trim().slice(0, 80),
      description: input.description.trim().slice(0, 2000),
      streamUrl: input.streamUrl.trim().slice(0, 500),
      mimeType: input.mimeType.trim().slice(0, 100),
      fileSize: Math.max(0, Number(input.fileSize || 0)),
      originalName: input.originalName.trim().slice(0, 180) || 'lesson.mp4',
      quizQuestion: first ? first.question : '',
      quizOptions: first ? first.options : [],
      quizCorrectIndex: first ? first.correctIndex : -1,
      quizQuestions: cleanList,
      commentsCount: 0,
      teacherUid: input.teacherUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVideoQuizInFirestore(
  videoId: string,
  quizQuestions: QuizQuestionItem[],
): Promise<void> {
  const path = `videos/${videoId}`;
  const cleanList = sanitizeQuizQuestionsList(quizQuestions);
  const first = cleanList[0];

  try {
    await updateDoc(doc(db, 'videos', videoId), {
      quizQuestion: first ? first.question : '',
      quizOptions: first ? first.options : [],
      quizCorrectIndex: first ? first.correctIndex : -1,
      quizQuestions: cleanList,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVideoFromFirestore(videoId: string): Promise<void> {
  const path = `videos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== Persistent Comments in Firestore ====================

export async function fetchCommentsFromFirestore(
  videoId: string,
): Promise<VideoComment[]> {
  const path = `videos/${videoId}/comments`;
  try {
    const q = query(
      collection(db, 'videos', videoId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        videoId: String(d.videoId || videoId),
        authorUid: String(d.authorUid || ''),
        authorName: String(d.authorName || ''),
        content: String(d.content || ''),
        isTeacher: Boolean(d.isTeacher),
        createdAt: timestampToIso(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addCommentToFirestore(input: {
  videoId: string;
  authorUid: string;
  authorName: string;
  content: string;
  isTeacher: boolean;
}): Promise<VideoComment> {
  const commentId = crypto.randomUUID();
  const path = `videos/${input.videoId}/comments/${commentId}`;
  const cleanName = input.authorName.trim().slice(0, 80);
  const cleanContent = input.content.trim().slice(0, 1000);

  try {
    await setDoc(doc(db, 'videos', input.videoId, 'comments', commentId), {
      videoId: input.videoId,
      authorUid: input.authorUid,
      authorName: cleanName,
      content: cleanContent,
      isTeacher: input.isTeacher,
      createdAt: serverTimestamp(),
    });
    return {
      id: commentId,
      videoId: input.videoId,
      authorUid: input.authorUid,
      authorName: cleanName,
      content: cleanContent,
      isTeacher: input.isTeacher,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCommentFromFirestore(
  videoId: string,
  commentId: string,
): Promise<void> {
  const path = `videos/${videoId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'videos', videoId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== Student Certificates in Firestore ====================

function generateCertificateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `CERT-${suffix}`;
}

export async function issueCertificateInFirestore(input: {
  studentUid: string;
  studentName: string;
  videoId: string;
  videoTitle: string;
  gradeId: AzharGradeId;
  branch: string;
}): Promise<StudentCertificate> {
  const certId = sanitizeId(`${input.studentUid}_${input.videoId}`);
  const path = `certificates/${certId}`;
  const ref = doc(db, 'certificates', certId);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const d = existingSnap.data();
      return {
        id: existingSnap.id,
        studentUid: String(d.studentUid),
        studentName: String(d.studentName),
        videoId: String(d.videoId),
        videoTitle: String(d.videoTitle),
        gradeId: d.gradeId as AzharGradeId,
        branch: String(d.branch),
        certificateCode: String(d.certificateCode),
        issuedAt: timestampToIso(d.issuedAt),
      };
    }

    const certificateCode = generateCertificateCode();
    const cleanName = input.studentName.trim().slice(0, 100);
    await setDoc(ref, {
      studentUid: input.studentUid,
      studentName: cleanName,
      videoId: input.videoId,
      videoTitle: input.videoTitle.trim().slice(0, 150),
      gradeId: input.gradeId,
      branch: input.branch.trim().slice(0, 80),
      certificateCode,
      issuedAt: serverTimestamp(),
    });

    return {
      id: certId,
      studentUid: input.studentUid,
      studentName: cleanName,
      videoId: input.videoId,
      videoTitle: input.videoTitle,
      gradeId: input.gradeId,
      branch: input.branch,
      certificateCode,
      issuedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchMyCertificatesFromFirestore(
  studentUid: string,
): Promise<StudentCertificate[]> {
  const path = 'certificates';
  try {
    const q = query(
      collection(db, 'certificates'),
      where('studentUid', '==', studentUid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        studentUid: String(d.studentUid),
        studentName: String(d.studentName),
        videoId: String(d.videoId),
        videoTitle: String(d.videoTitle),
        gradeId: d.gradeId as AzharGradeId,
        branch: String(d.branch),
        certificateCode: String(d.certificateCode),
        issuedAt: timestampToIso(d.issuedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ==================== Platform Reviews in Firestore ====================

export function computeReviewsSummary(
  reviews: PlatformReview[],
): ReviewsSummary {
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

  return {
    reviews,
    averageRating,
    totalCount,
    distribution,
  };
}

export async function fetchPublicReviewsFromFirestore(): Promise<ReviewsSummary> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, 'reviews'),
      where('isVisible', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    const reviews: PlatformReview[] = snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          studentName: String(d.studentName || ''),
          gradeId: d.gradeId as AzharGradeId,
          rating: Number(d.rating || 5),
          comment: String(d.comment || ''),
          isVisible: Boolean(d.isVisible),
          createdAt: timestampToIso(d.createdAt),
        };
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    return computeReviewsSummary(reviews);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addReviewToFirestore(input: {
  authorUid: string;
  studentName: string;
  gradeId: AzharGradeId;
  rating: number;
  comment: string;
}): Promise<void> {
  const reviewId = crypto.randomUUID();
  const path = `reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      authorUid: input.authorUid,
      studentName: input.studentName.trim().slice(0, 80),
      gradeId: input.gradeId,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      comment: input.comment.trim().slice(0, 1000),
      isVisible: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAdminReviewsFromFirestore(): Promise<PlatformReview[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, 'reviews'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        studentName: String(d.studentName || ''),
        gradeId: d.gradeId as AzharGradeId,
        rating: Number(d.rating || 5),
        comment: String(d.comment || ''),
        isVisible: Boolean(d.isVisible),
        createdAt: timestampToIso(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleReviewVisibilityInFirestore(
  reviewId: string,
  isVisible: boolean,
): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {isVisible});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewFromFirestore(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== 3-Question Quiz Submissions & Designer Vault ====================

export async function saveQuizSubmissionInFirestore(input: {
  videoId: string;
  videoTitle: string;
  gradeId: AzharGradeId;
  branch: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  score: number;
  totalQuestions: number;
  selectedAnswers: number[];
}): Promise<QuizSubmissionRecord> {
  const submissionId = sanitizeId(`${input.studentUid}_${input.videoId}`);
  const path = `quizSubmissions/${submissionId}`;
  const totalQuestions = Math.min(3, Math.max(1, Math.round(input.totalQuestions)));
  const score = Math.min(totalQuestions, Math.max(0, Math.round(input.score)));
  const allCorrect = score === totalQuestions;
  const selectedAnswers = input.selectedAnswers
    .slice(0, totalQuestions)
    .map((n) => Math.max(0, Math.min(3, Math.round(Number(n)))));
  const cleanName = input.studentName.trim().slice(0, 100) || 'طالب أزهري';
  const cleanEmail = input.studentEmail.trim().slice(0, 254);

  try {
    await setDoc(doc(db, 'quizSubmissions', submissionId), {
      videoId: sanitizeId(input.videoId),
      videoTitle: input.videoTitle.trim().slice(0, 150),
      gradeId: input.gradeId,
      branch: input.branch.trim().slice(0, 80),
      studentUid: input.studentUid,
      studentName: cleanName,
      studentEmail: cleanEmail,
      score,
      totalQuestions,
      allCorrect,
      selectedAnswers,
      submittedAt: serverTimestamp(),
    });
    return {
      id: submissionId,
      videoId: sanitizeId(input.videoId),
      videoTitle: input.videoTitle.trim().slice(0, 150),
      gradeId: input.gradeId,
      branch: input.branch.trim().slice(0, 80),
      studentUid: input.studentUid,
      studentName: cleanName,
      studentEmail: cleanEmail,
      score,
      totalQuestions,
      allCorrect,
      selectedAnswers,
      submittedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllQuizSubmissionsFromFirestore(): Promise<
  QuizSubmissionRecord[]
> {
  const path = 'quizSubmissions';
  try {
    const q = query(
      collection(db, 'quizSubmissions'),
      orderBy('submittedAt', 'desc'),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        videoId: String(d.videoId || ''),
        videoTitle: String(d.videoTitle || ''),
        gradeId: d.gradeId as AzharGradeId,
        branch: String(d.branch || ''),
        studentUid: String(d.studentUid || ''),
        studentName: String(d.studentName || ''),
        studentEmail: String(d.studentEmail || ''),
        score: Number(d.score || 0),
        totalQuestions: Number(d.totalQuestions || 1),
        allCorrect: Boolean(d.allCorrect),
        selectedAnswers: Array.isArray(d.selectedAnswers)
          ? d.selectedAnswers.map(Number)
          : [],
        submittedAt: timestampToIso(d.submittedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTeacherRecoveryToVaultInFirestore(
  teacherName: string,
  recoveryPassword: string,
): Promise<void> {
  const path = 'adminVault/teacherCredentials';
  try {
    await setDoc(doc(db, 'adminVault', 'teacherCredentials'), {
      teacherName: teacherName.trim().slice(0, 80) || 'محمد المهر',
      recoveryPassword: recoveryPassword.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchTeacherRecoveryFromVaultInFirestore(): Promise<TeacherVaultInfo | null> {
  const path = 'adminVault/teacherCredentials';
  try {
    const snap = await getDoc(doc(db, 'adminVault', 'teacherCredentials'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      teacherName: String(d.teacherName || 'محمد المهر'),
      currentPassword: String(d.recoveryPassword || ''),
      hasRecovery: Boolean(d.recoveryPassword),
      updatedAt: timestampToIso(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllCommentsAcrossVideosForDesigner(
  videoIds: string[],
): Promise<(VideoComment & {videoTitle?: string})[]> {
  const limited = videoIds.slice(0, 20);
  const results = await Promise.all(
    limited.map((vid) => fetchCommentsFromFirestore(vid).catch(() => [])),
  );
  return results
    .flat()
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
}

// ==================== Student Lesson Watch Progress ====================

export async function fetchStudentProgressFromFirestore(
  userUid: string,
): Promise<VideoProgressRecord[]> {
  const path = `users/${userUid}/progress`;
  try {
    const q = query(collection(db, 'users', userUid, 'progress'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        videoId: String(d.videoId || docSnap.id),
        gradeId: d.gradeId as AzharGradeId,
        watchedSeconds: Math.max(0, Number(d.watchedSeconds || 0)),
        durationSeconds: Math.max(0, Number(d.durationSeconds || 0)),
        progressPercent: Math.min(
          100,
          Math.max(0, Math.round(Number(d.progressPercent || 0))),
        ),
        completed: Boolean(d.completed),
        updatedAt: timestampToIso(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveStudentProgressInFirestore(
  userUid: string,
  progress: Omit<VideoProgressRecord, 'updatedAt'>,
): Promise<void> {
  const safeVideoId = sanitizeId(progress.videoId);
  const path = `users/${userUid}/progress/${safeVideoId}`;
  const watchedSeconds = Math.min(
    86400,
    Math.max(0, Math.round(Number(progress.watchedSeconds || 0))),
  );
  const durationSeconds = Math.min(
    86400,
    Math.max(0, Math.round(Number(progress.durationSeconds || 0))),
  );
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(Number(progress.progressPercent || 0))),
  );

  try {
    await setDoc(doc(db, 'users', userUid, 'progress', safeVideoId), {
      videoId: safeVideoId,
      gradeId: progress.gradeId,
      watchedSeconds,
      durationSeconds,
      progressPercent,
      completed: Boolean(progress.completed),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==================== New Lesson & Announcement Notifications ====================

export async function fetchNotificationsFromFirestore(): Promise<
  LessonNotification[]
> {
  const path = 'notifications';
  try {
    const q = query(
      collection(db, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        type: d.type === 'announcement' ? 'announcement' : 'new-lesson',
        title: String(d.title || ''),
        body: String(d.body || ''),
        gradeId: (d.gradeId || 'all') as AzharGradeId | 'all',
        videoId: d.videoId ? String(d.videoId) : undefined,
        createdAt: timestampToIso(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishNotificationInFirestore(input: {
  id: string;
  type: 'new-lesson' | 'announcement';
  title: string;
  body: string;
  gradeId: AzharGradeId | 'all';
  videoId?: string;
}): Promise<void> {
  const safeId = sanitizeId(input.id);
  const path = `notifications/${safeId}`;
  try {
    await setDoc(doc(db, 'notifications', safeId), {
      id: safeId,
      type: input.type,
      title: input.title.trim().slice(0, 150) || 'تنبيه جديد',
      body: input.body.trim().slice(0, 500) || 'تم تحديث المنصة.',
      gradeId: input.gradeId,
      ...(input.videoId ? {videoId: sanitizeId(input.videoId)} : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteNotificationInFirestore(
  notificationId: string,
): Promise<void> {
  const safeId = sanitizeId(notificationId);
  const path = `notifications/${safeId}`;
  try {
    await deleteDoc(doc(db, 'notifications', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
