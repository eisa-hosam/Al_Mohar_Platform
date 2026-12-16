import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';
import multer from 'multer';
import {
  AZHAR_GRADES,
  type AzharGradeId,
  DEFAULT_PLATFORM_THEME,
  type LessonNotification,
  type PlatformReview,
  type PlatformTheme,
  type QuizQuestionItem,
  type QuizSubmissionRecord,
  type StudentCertificate,
  type StudentInquiry,
  type VideoComment,
  type VideoItem,
  type VideoProgressRecord,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const VIDEOS_DIR = path.resolve(UPLOADS_DIR, 'videos');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const AUTH_PATH = path.resolve(DATA_DIR, 'teacher_auth.json');
const STUDENTS_PATH = path.resolve(DATA_DIR, 'students.json');
const VAULT_KEY_PATH = path.resolve(DATA_DIR, '.vault_key');

const DESIGNER_EMAIL = 'eh1329706@gmail.com';
const TEACHER_CANONICAL_NAME = 'محمد المهر';
// Pre-computed salted scrypt hash so no plaintext credential exists in source code.
const INITIAL_PASSWORD_HASH =
  'bb6566b513fa204ba0259a1b1a73f66c:33d363372084dea13295595a4ea43fa3c8025383dd61922ce9217d38472451265ac871dc1f450d30a35b4bf11d1abf2e9c900f3d67434047ecf431c01fe81389';

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const FIREBASE_PROJECT_ID = (() => {
  try {
    const raw = fs.readFileSync(
      path.resolve(__dirname, 'firebase-applet-config.json'),
      'utf8',
    );
    const parsed = JSON.parse(raw) as {projectId?: string};
    return String(parsed.projectId || '');
  } catch {
    return '';
  }
})();

const VALID_GRADES = new Set<AzharGradeId>([
  'prep-1',
  'prep-2',
  'prep-3',
  'sec-1',
  'sec-2',
  'sec-3',
]);

const ALLOWED_VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
  '.mkv',
  '.avi',
  '.ogv',
]);

interface StoredVideo extends Omit<VideoItem, 'streamUrl' | 'commentsCount'> {
  storedFileName: string;
}

interface StoredInquiry extends StudentInquiry {
  studentKey: string;
}

interface StoreSchema {
  videos: StoredVideo[];
  comments: VideoComment[];
  inquiries: StoredInquiry[];
  reviews: PlatformReview[];
  quizSubmissions: QuizSubmissionRecord[];
  certificates: StudentCertificate[];
  notifications: LessonNotification[];
  progressByUser: Record<string, VideoProgressRecord[]>;
  theme: PlatformTheme;
}

interface StoredStudentAccount {
  uid: string;
  displayName: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface EncryptedRecoveryPayload {
  iv: string;
  tag: string;
  data: string;
}

interface TeacherAuthRecord {
  teacherName: string;
  passwordHash: string;
  encryptedRecovery?: EncryptedRecoveryPayload;
  updatedAt: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeTheme(input: Partial<PlatformTheme> | undefined): PlatformTheme {
  if (
    input?.presetId === 'azhar-emerald' ||
    input?.presetId === 'parchment-light' ||
    input?.presetId === 'azhar-bright'
  ) {
    return DEFAULT_PLATFORM_THEME;
  }

  const pick = (val: unknown, fallback: string) =>
    typeof val === 'string' && HEX_COLOR_RE.test(val.trim())
      ? val.trim().toLowerCase()
      : fallback;

  return {
    presetId: sanitizeText(input?.presetId, 40) || DEFAULT_PLATFORM_THEME.presetId,
    bg: pick(input?.bg, DEFAULT_PLATFORM_THEME.bg),
    bgSecondary: pick(input?.bgSecondary, DEFAULT_PLATFORM_THEME.bgSecondary),
    surface: pick(input?.surface, DEFAULT_PLATFORM_THEME.surface),
    card: pick(input?.card, DEFAULT_PLATFORM_THEME.card),
    accent: pick(input?.accent, DEFAULT_PLATFORM_THEME.accent),
    accentLight: pick(input?.accentLight, DEFAULT_PLATFORM_THEME.accentLight),
    text: pick(input?.text, DEFAULT_PLATFORM_THEME.text),
    textMuted: pick(input?.textMuted, DEFAULT_PLATFORM_THEME.textMuted),
  };
}

function getVaultKey(): Buffer {
  const envSecret =
    process.env.TEACHER_VAULT_SECRET || process.env.SESSION_SECRET || '';
  if (envSecret) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  try {
    if (fs.existsSync(VAULT_KEY_PATH)) {
      const hex = fs.readFileSync(VAULT_KEY_PATH, 'utf8').trim();
      if (/^[0-9a-fA-F]{64}$/.test(hex)) {
        return Buffer.from(hex, 'hex');
      }
    }
    const generated = crypto.randomBytes(32);
    fs.writeFileSync(VAULT_KEY_PATH, generated.toString('hex'), {
      encoding: 'utf8',
      mode: 0o600,
    });
    return generated;
  } catch {
    return crypto.createHash('sha256').update(SESSION_SECRET).digest();
  }
}

function encryptRecoveryPassword(plain: string): EncryptedRecoveryPayload {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plain, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
}

function decryptRecoveryPassword(
  payload: EncryptedRecoveryPayload | undefined,
): string | null {
  if (!payload || !payload.iv || !payload.tag || !payload.data) return null;
  try {
    const key = getVaultKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(payload.iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(payload.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(payload.data, 'base64')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

function ensureStorageReady(): void {
  fs.mkdirSync(VIDEOS_DIR, {recursive: true});

  if (!fs.existsSync(AUTH_PATH)) {
    const initialAuth: TeacherAuthRecord = {
      teacherName: TEACHER_CANONICAL_NAME,
      passwordHash: INITIAL_PASSWORD_HASH,
      updatedAt: new Date().toISOString(),
    };
    atomicWriteJson(AUTH_PATH, initialAuth);
  }

  if (!fs.existsSync(STORE_PATH)) {
    const emptyStore: StoreSchema = {
      videos: [],
      comments: [],
      inquiries: [],
      reviews: [],
      quizSubmissions: [],
      certificates: [],
      notifications: [],
      progressByUser: {},
      theme: DEFAULT_PLATFORM_THEME,
    };
    atomicWriteJson(STORE_PATH, emptyStore);
  }
}

function atomicWriteJson(targetPath: string, data: unknown): void {
  const dir = path.dirname(targetPath);
  const tmpPath = path.join(
    dir,
    `.tmp-${path.basename(targetPath)}-${crypto.randomUUID()}.json`,
  );
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

let writeQueue: Promise<void> = Promise.resolve();

function readStore(): StoreSchema {
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    return {
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      quizSubmissions: Array.isArray(parsed.quizSubmissions)
        ? parsed.quizSubmissions
        : [],
      certificates: Array.isArray(parsed.certificates)
        ? parsed.certificates
        : [],
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : [],
      progressByUser:
        parsed.progressByUser && typeof parsed.progressByUser === 'object'
          ? parsed.progressByUser
          : {},
      theme: sanitizeTheme(parsed.theme),
    };
  } catch {
    return {
      videos: [],
      comments: [],
      inquiries: [],
      reviews: [],
      quizSubmissions: [],
      certificates: [],
      notifications: [],
      progressByUser: {},
      theme: DEFAULT_PLATFORM_THEME,
    };
  }
}

function mutateStore<T>(mutator: (store: StoreSchema) => T): Promise<T> {
  const task = writeQueue.then(() => {
    const store = readStore();
    const result = mutator(store);
    atomicWriteJson(STORE_PATH, store);
    return result;
  });
  writeQueue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}

function readTeacherAuth(): TeacherAuthRecord {
  try {
    const raw = fs.readFileSync(AUTH_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<TeacherAuthRecord>;
    if (
      typeof parsed.teacherName === 'string' &&
      typeof parsed.passwordHash === 'string' &&
      parsed.passwordHash.includes(':')
    ) {
      return {
        teacherName: parsed.teacherName,
        passwordHash: parsed.passwordHash,
        encryptedRecovery: parsed.encryptedRecovery,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Fall back to default seeded record
  }
  return {
    teacherName: TEACHER_CANONICAL_NAME,
    passwordHash: INITIAL_PASSWORD_HASH,
    updatedAt: new Date().toISOString(),
  };
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function signTeacherToken(teacherName: string): string {
  const payload = {
    role: 'teacher',
    name: teacherName,
    exp: Date.now() + 24 * 60 * 60 * 1000,
    jti: crypto.randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyTeacherToken(token: string): {name: string} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as {role?: string; name?: string; exp?: number};
    if (
      parsed.role !== 'teacher' ||
      parsed.name !== TEACHER_CANONICAL_NAME ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return {name: parsed.name};
  } catch {
    return null;
  }
}

function readStudents(): StoredStudentAccount[] {
  try {
    if (!fs.existsSync(STUDENTS_PATH)) return [];
    const raw = fs.readFileSync(STUDENTS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredStudentAccount[]) : [];
  } catch {
    return [];
  }
}

function signStudentToken(student: {
  uid: string;
  displayName: string;
  email: string;
}): string {
  const payload = {
    role: 'student',
    uid: student.uid,
    displayName: student.displayName,
    email: student.email,
    exp: Date.now() + 14 * 24 * 60 * 60 * 1000,
    jti: crypto.randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyStudentToken(token: string): {
  uid: string;
  displayName: string;
  email: string;
} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as {
      role?: string;
      uid?: string;
      displayName?: string;
      email?: string;
      exp?: number;
    };
    if (
      parsed.role !== 'student' ||
      !parsed.uid ||
      !parsed.displayName ||
      !parsed.email ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      displayName: parsed.displayName,
      email: parsed.email,
    };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token.length > 0 ? token : null;
}

// Firebase ID Token cryptographic verifier using Google public x509 certificates
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedGoogleCerts: {certs: Record<string, string>; expiresAt: number} | null =
  null;

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && Date.now() < cachedGoogleCerts.expiresAt) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public keys');
  }
  const cacheHeader = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheHeader.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch
    ? Math.max(60, Number.parseInt(maxAgeMatch[1], 10)) * 1000
    : 3600 * 1000;
  const certs = (await resp.json()) as Record<string, string>;
  cachedGoogleCerts = {certs, expiresAt: Date.now() + ttlMs};
  return certs;
}

interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(
  idToken: string,
): Promise<VerifiedFirebaseIdentity | null> {
  if (!FIREBASE_PROJECT_ID || !idToken) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const header = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf8'),
    ) as {alg?: string; kid?: string};
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await fetchGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    const isSigValid = verifier.verify(cert, sigB64, 'base64url');
    if (!isSigValid) return null;

    const payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec
    ) {
      return null;
    }

    return {
      uid: payload.sub,
      email: String(payload.email || '').toLowerCase(),
      emailVerified: payload.email_verified === true,
    };
  } catch {
    return null;
  }
}

async function verifyDesignerFromRequest(
  req: Request,
): Promise<VerifiedFirebaseIdentity | null> {
  const designerHeader = sanitizeText(req.headers['x-designer-token'], 4096);
  const bearer = extractBearerToken(req);
  const candidates = [designerHeader, bearer].filter(Boolean) as string[];
  for (const cand of candidates) {
    const identity = await verifyFirebaseIdToken(cand);
    if (
      identity &&
      identity.emailVerified &&
      identity.email === DESIGNER_EMAIL
    ) {
      return identity;
    }
  }
  return null;
}

function requireTeacherAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({error: 'يلزم تسجيل دخول الأستاذ أولاً.'});
    return;
  }
  const verified = verifyTeacherToken(token);
  if (!verified) {
    res.status(401).json({error: 'انتهت صلاحية الجلسة، يرجى إعادة الدخول.'});
    return;
  }
  next();
}

async function requireTeacherOrDesignerAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractBearerToken(req);
  if (token && verifyTeacherToken(token)) {
    next();
    return;
  }
  const designer = await verifyDesignerFromRequest(req);
  if (designer) {
    next();
    return;
  }
  res.status(401).json({error: 'يلزم تسجيل دخول الأستاذ أو المصمم أولاً.'});
}

// Simple in-memory login rate limiter
const loginAttempts = new Map<string, {count: number; resetAt: number}>();

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, {count: 1, resetAt: now + 15 * 60 * 1000});
    return true;
  }
  if (entry.count >= 15) {
    return false;
  }
  entry.count += 1;
  return true;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeArabicName(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي');
}

function resolveVideoFilePath(storedFileName: string): string | null {
  if (!storedFileName || storedFileName.includes('/') || storedFileName.includes('\\')) {
    return null;
  }
  const resolved = path.resolve(VIDEOS_DIR, storedFileName);
  if (!resolved.startsWith(VIDEOS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function safeUnlink(filePath: string | null | undefined): void {
  if (!filePath) return;
  try {
    const resolved = path.resolve(filePath);
    if (
      resolved.startsWith(VIDEOS_DIR + path.sep) &&
      fs.existsSync(resolved)
    ) {
      fs.unlinkSync(resolved);
    }
  } catch {
    // Ignore cleanup errors
  }
}

function sanitizeServerQuizQuestions(raw: unknown): QuizQuestionItem[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      list = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const cleaned: QuizQuestionItem[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as {
      question?: unknown;
      options?: unknown;
      correctIndex?: unknown;
    };
    const question = sanitizeText(obj.question, 500);
    if (!question || !Array.isArray(obj.options) || obj.options.length !== 4) {
      continue;
    }
    const options = obj.options.map((o) => sanitizeText(o, 200));
    if (options.some((o) => !o)) continue;
    const correctIndex = Math.min(
      3,
      Math.max(0, Math.round(Number(obj.correctIndex || 0))),
    );
    cleaned.push({question, options, correctIndex});
    if (cleaned.length >= 3) break;
  }
  return cleaned;
}

function toPublicVideo(video: StoredVideo, commentsCount: number): VideoItem {
  const quizQuestions = sanitizeServerQuizQuestions(video.quizQuestions);
  const first = quizQuestions[0];
  return {
    id: video.id,
    title: video.title,
    gradeId: video.gradeId,
    branch: video.branch,
    description: video.description,
    mimeType: video.mimeType,
    fileSize: video.fileSize,
    originalName: video.originalName,
    streamUrl: `/api/videos/${video.id}/stream`,
    createdAt: video.createdAt,
    commentsCount,
    quizQuestion: first ? first.question : video.quizQuestion || '',
    quizOptions: first ? first.options : video.quizOptions || [],
    quizCorrectIndex: first
      ? first.correctIndex
      : typeof video.quizCorrectIndex === 'number'
        ? video.quizCorrectIndex
        : -1,
    quizQuestions,
  };
}

function generateTrackingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += chars[crypto.randomInt(0, chars.length)];
  }
  for (let i = 0; i < 3; i++) {
    part2 += chars[crypto.randomInt(0, chars.length)];
  }
  return `MHR-${part1}-${part2}`;
}

ensureStorageReady();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({limit: '1mb'}));

const notificationSseClients = new Set<Response>();

function broadcastLessonNotification(notif: LessonNotification): void {
  const payload = `event: notification\ndata: ${JSON.stringify(notif)}\n\n`;
  for (const client of notificationSseClients) {
    try {
      client.write(payload);
    } catch {
      notificationSseClients.delete(client);
    }
  }
}

function getGradeArabicTitle(gradeId: AzharGradeId): string {
  return AZHAR_GRADES.find((g) => g.id === gradeId)?.title || '';
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, VIDEOS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_VIDEO_EXTENSIONS.has(ext) ? ext : '.mp4';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const uploadVideo = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500 MB max per video
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isVideoMime =
      typeof file.mimetype === 'string' && file.mimetype.startsWith('video/');
    if (isVideoMime || ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('يُسمح برفع ملفات الفيديو فقط (MP4, WebM, MOV, MKV).'));
    }
  },
});

// ==================== Auth Routes (Teacher Only — No Registration) ====================

app.post('/api/auth/login', (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (!checkLoginRateLimit(clientIp)) {
    res.status(429).json({
      error: 'تم تجاوز عدد محاولات الدخول المسموح بها. يرجى الانتظار 15 دقيقة.',
    });
    return;
  }

  const submittedName = sanitizeText(req.body?.name, 80);
  const submittedPassword =
    typeof req.body?.password === 'string' ? req.body.password : '';

  if (!submittedName || !submittedPassword) {
    res.status(400).json({error: 'يرجى إدخال الاسم وكلمة المرور.'});
    return;
  }

  const authRecord = readTeacherAuth();
  const isNameExact =
    submittedName.replace(/\s+/g, ' ') === authRecord.teacherName ||
    normalizeArabicName(submittedName) ===
      normalizeArabicName(authRecord.teacherName);

  // Constant-time style verification: always verify password hash even if name mismatches
  const isPasswordValid = verifyPassword(
    submittedPassword,
    authRecord.passwordHash,
  );

  if (!isNameExact || !isPasswordValid) {
    res.status(401).json({
      error: 'بيانات الدخول غير صحيحة. الدخول مقتصر على الأستاذ محمد المهر فقط.',
    });
    return;
  }

  // Capture encrypted recovery copy so the verified designer can always recover it if forgotten
  const updatedWithRecovery: TeacherAuthRecord = {
    teacherName: authRecord.teacherName,
    passwordHash: authRecord.passwordHash,
    encryptedRecovery: encryptRecoveryPassword(submittedPassword),
    updatedAt: authRecord.updatedAt || new Date().toISOString(),
  };
  atomicWriteJson(AUTH_PATH, updatedWithRecovery);

  const token = signTeacherToken(authRecord.teacherName);
  res.json({
    token,
    teacherName: authRecord.teacherName,
  });
});

app.get('/api/auth/session', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({authenticated: false});
    return;
  }
  const verified = verifyTeacherToken(token);
  if (!verified) {
    res.status(401).json({authenticated: false});
    return;
  }
  res.json({authenticated: true, teacherName: verified.name});
});

app.post(
  '/api/auth/change-password',
  requireTeacherAuth,
  (req: Request, res: Response) => {
    const submittedName = sanitizeText(req.body?.name, 80);
    const currentPassword =
      typeof req.body?.currentPassword === 'string'
        ? req.body.currentPassword
        : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({
        error: 'كلمة المرور الجديدة يجب أن تتكون من 8 أحرف على الأقل.',
      });
      return;
    }

    const authRecord = readTeacherAuth();
    const isNameValid =
      !submittedName ||
      submittedName.replace(/\s+/g, ' ') === authRecord.teacherName ||
      normalizeArabicName(submittedName) ===
        normalizeArabicName(authRecord.teacherName);

    const isCurrentValid = verifyPassword(
      currentPassword,
      authRecord.passwordHash,
    );

    if (!isNameValid || !isCurrentValid) {
      res.status(401).json({error: 'اسم الأستاذ أو كلمة المرور الحالية غير صحيحة.'});
      return;
    }

    const updatedRecord: TeacherAuthRecord = {
      teacherName: authRecord.teacherName,
      passwordHash: hashPassword(newPassword),
      encryptedRecovery: encryptRecoveryPassword(newPassword),
      updatedAt: new Date().toISOString(),
    };
    atomicWriteJson(AUTH_PATH, updatedRecord);
    res.json({ok: true, teacherName: updatedRecord.teacherName});
  },
);

app.post(
  '/api/auth/change-password-by-credentials',
  (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({
        error: 'تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار 15 دقيقة.',
      });
      return;
    }

    const submittedName = sanitizeText(req.body?.name, 80);
    const currentPassword =
      typeof req.body?.currentPassword === 'string'
        ? req.body.currentPassword
        : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!submittedName || !currentPassword) {
      res.status(400).json({error: 'يرجى إدخال اسم الأستاذ وكلمة المرور الحالية.'});
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({
        error: 'كلمة المرور الجديدة يجب أن تتكون من 8 أحرف على الأقل.',
      });
      return;
    }

    const authRecord = readTeacherAuth();
    const isNameExact =
      submittedName.replace(/\s+/g, ' ') === authRecord.teacherName ||
      normalizeArabicName(submittedName) ===
        normalizeArabicName(authRecord.teacherName);

    const isPasswordValid = verifyPassword(
      currentPassword,
      authRecord.passwordHash,
    );

    if (!isNameExact || !isPasswordValid) {
      res.status(401).json({
        error: 'اسم الأستاذ أو كلمة المرور الحالية غير صحيحة.',
      });
      return;
    }

    const updatedRecord: TeacherAuthRecord = {
      teacherName: authRecord.teacherName,
      passwordHash: hashPassword(newPassword),
      encryptedRecovery: encryptRecoveryPassword(newPassword),
      updatedAt: new Date().toISOString(),
    };
    atomicWriteJson(AUTH_PATH, updatedRecord);

    const token = signTeacherToken(updatedRecord.teacherName);
    res.json({
      ok: true,
      token,
      teacherName: updatedRecord.teacherName,
    });
  },
);

// ==================== Designer-Only Teacher Password Vault ====================

app.get(
  '/api/designer/teacher-credentials',
  async (req: Request, res: Response) => {
    const designer = await verifyDesignerFromRequest(req);
    if (!designer) {
      res.status(403).json({
        error: 'هذه البيانات مخصّصة لحساب المصمم الموثّق فقط.',
      });
      return;
    }

    const authRecord = readTeacherAuth();
    const recovered = decryptRecoveryPassword(authRecord.encryptedRecovery);
    res.json({
      teacherName: authRecord.teacherName,
      currentPassword: recovered || '',
      hasRecovery: Boolean(recovered),
      updatedAt: authRecord.updatedAt,
    });
  },
);

app.post(
  '/api/designer/reset-teacher-password',
  async (req: Request, res: Response) => {
    const designer = await verifyDesignerFromRequest(req);
    if (!designer) {
      res.status(403).json({
        error: 'هذا الإجراء مخصّص لحساب المصمم الموثّق فقط.',
      });
      return;
    }

    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({
        error: 'كلمة المرور الجديدة يجب أن تتكون من 8 أحرف على الأقل.',
      });
      return;
    }

    const authRecord = readTeacherAuth();
    const nowIso = new Date().toISOString();
    const updatedRecord: TeacherAuthRecord = {
      teacherName: authRecord.teacherName,
      passwordHash: hashPassword(newPassword),
      encryptedRecovery: encryptRecoveryPassword(newPassword),
      updatedAt: nowIso,
    };
    atomicWriteJson(AUTH_PATH, updatedRecord);

    res.json({
      ok: true,
      teacherName: updatedRecord.teacherName,
      currentPassword: newPassword,
      hasRecovery: true,
      updatedAt: nowIso,
    });
  },
);

// ==================== Server-Backed Student Auth Routes (Railway-Ready) ====================

const EMAIL_SIMPLE_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.post('/api/student/register', (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (!checkLoginRateLimit(`stu-reg:${clientIp}`)) {
    res.status(429).json({
      error: 'تم تجاوز عدد المحاولات المسموح بها، يرجى الانتظار قليلاً.',
    });
    return;
  }

  const displayName = sanitizeText(req.body?.displayName, 100);
  const email = sanitizeText(req.body?.email, 254).toLowerCase();
  const password =
    typeof req.body?.password === 'string' ? req.body.password : '';

  if (!displayName) {
    res.status(400).json({error: 'يرجى كتابة الاسم الكامل للطالب.'});
    return;
  }
  if (!EMAIL_SIMPLE_RE.test(email)) {
    res.status(400).json({error: 'صيغة البريد الإلكتروني غير صحيحة.'});
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.'});
    return;
  }

  const students = readStudents();
  if (students.some((s) => s.email === email)) {
    res.status(409).json({
      error: 'هذا البريد الإلكتروني مسجّل بالفعل، يمكنك تسجيل الدخول به مباشرة.',
    });
    return;
  }

  const account: StoredStudentAccount = {
    uid: `stu_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`,
    displayName,
    email,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  students.push(account);
  atomicWriteJson(STUDENTS_PATH, students);

  const token = signStudentToken(account);
  res.status(201).json({
    token,
    user: {
      uid: account.uid,
      displayName: account.displayName,
      email: account.email,
      emailVerified: false,
      photoURL: '',
      providerId: 'platform-email',
    },
  });
});

app.post('/api/student/login', (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (!checkLoginRateLimit(`stu-log:${clientIp}`)) {
    res.status(429).json({
      error: 'تم تجاوز عدد محاولات الدخول، يرجى الانتظار قليلاً.',
    });
    return;
  }

  const email = sanitizeText(req.body?.email, 254).toLowerCase();
  const password =
    typeof req.body?.password === 'string' ? req.body.password : '';

  if (!EMAIL_SIMPLE_RE.test(email) || !password) {
    res.status(400).json({error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.'});
    return;
  }

  const students = readStudents();
  const found = students.find((s) => s.email === email);
  if (!found || !verifyPassword(password, found.passwordHash)) {
    res.status(401).json({error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'});
    return;
  }

  const token = signStudentToken(found);
  res.json({
    token,
    user: {
      uid: found.uid,
      displayName: found.displayName,
      email: found.email,
      emailVerified: false,
      photoURL: '',
      providerId: 'platform-email',
    },
  });
});

app.get('/api/student/me', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  const verified = token ? verifyStudentToken(token) : null;
  if (!verified) {
    res.status(401).json({authenticated: false});
    return;
  }
  res.json({
    authenticated: true,
    user: {
      uid: verified.uid,
      displayName: verified.displayName,
      email: verified.email,
      emailVerified: false,
      photoURL: '',
      providerId: 'platform-email',
    },
  });
});

// ==================== Public Video & Comments Routes ====================

app.get('/api/videos', (req: Request, res: Response) => {
  const store = readStore();
  const gradeFilter =
    typeof req.query.gradeId === 'string' ? req.query.gradeId : '';
  const branchFilter =
    typeof req.query.branch === 'string' ? req.query.branch.trim() : '';

  const commentCounts = new Map<string, number>();
  for (const c of store.comments) {
    commentCounts.set(c.videoId, (commentCounts.get(c.videoId) || 0) + 1);
  }

  let items = store.videos;
  if (gradeFilter && VALID_GRADES.has(gradeFilter as AzharGradeId)) {
    items = items.filter((v) => v.gradeId === gradeFilter);
  }
  if (branchFilter) {
    items = items.filter((v) => v.branch === branchFilter);
  }

  const publicVideos = [...items]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .map((v) => toPublicVideo(v, commentCounts.get(v.id) || 0));

  res.json({videos: publicVideos});
});

app.get('/api/videos/:id/stream', (req: Request, res: Response) => {
  const store = readStore();
  const video = store.videos.find((v) => v.id === req.params.id);
  if (!video) {
    res.status(404).json({error: 'الفيديو غير موجود.'});
    return;
  }

  const filePath = resolveVideoFilePath(video.storedFileName);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({error: 'ملف الفيديو غير متاح على الخادم.'});
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  const contentType = video.mimeType || 'video/mp4';

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = Number.parseInt(parts[0] || '0', 10);
    const end = parts[1]
      ? Math.min(Number.parseInt(parts[1], 10), fileSize - 1)
      : fileSize - 1;

    if (
      Number.isNaN(start) ||
      Number.isNaN(end) ||
      start < 0 ||
      start >= fileSize ||
      end < start
    ) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
      return;
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=3600',
    });
    fs.createReadStream(filePath, {start, end}).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=3600',
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

app.get('/api/videos/:id/comments', (req: Request, res: Response) => {
  const store = readStore();
  const videoExists = store.videos.some((v) => v.id === req.params.id);
  if (!videoExists) {
    res.status(404).json({error: 'الفيديو غير موجود.'});
    return;
  }

  const comments = store.comments
    .filter((c) => c.videoId === req.params.id)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

  res.json({comments});
});

app.post('/api/videos/:id/comments', async (req: Request, res: Response) => {
  const videoId = String(req.params.id || '');
  const content = sanitizeText(req.body?.content, 1000);
  const rawAuthor = sanitizeText(req.body?.authorName, 80);

  if (!content) {
    res.status(400).json({error: 'يرجى كتابة نص التعليق.'});
    return;
  }

  const token = extractBearerToken(req);
  const teacherSession = token ? verifyTeacherToken(token) : null;
  const designerSession =
    !teacherSession && token ? await verifyDesignerFromRequest(req) : null;
  const studentSession =
    !teacherSession && !designerSession && token
      ? verifyStudentToken(token)
      : null;
  const firebaseUser =
    !teacherSession && !designerSession && !studentSession && token
      ? await verifyFirebaseIdToken(token)
      : null;

  const isTeacher = Boolean(teacherSession || designerSession);
  const authorName = isTeacher
    ? `الأستاذ ${TEACHER_CANONICAL_NAME}`
    : rawAuthor || studentSession?.displayName || '';
  const authorUid =
    studentSession?.uid || firebaseUser?.uid || (isTeacher ? 'teacher' : '');

  if (!authorName) {
    res.status(400).json({error: 'يرجى كتابة اسم الطالب.'});
    return;
  }

  const result = await mutateStore((store) => {
    const videoExists = store.videos.some((v) => v.id === videoId);
    if (!videoExists) return null;

    const comment: VideoComment = {
      id: crypto.randomUUID(),
      videoId,
      authorUid: authorUid || undefined,
      authorName,
      content,
      isTeacher,
      createdAt: new Date().toISOString(),
    };
    store.comments.push(comment);
    return comment;
  });

  if (!result) {
    res.status(404).json({error: 'الفيديو غير موجود.'});
    return;
  }

  res.status(201).json({comment: result});
});

app.delete(
  '/api/videos/:videoId/comments/:commentId',
  async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({error: 'يلزم تسجيل الدخول لحذف التعليق.'});
      return;
    }

    const teacherSession = verifyTeacherToken(token);
    const designerSession = !teacherSession
      ? await verifyDesignerFromRequest(req)
      : null;
    const studentSession =
      !teacherSession && !designerSession ? verifyStudentToken(token) : null;
    const firebaseUser =
      !teacherSession && !designerSession && !studentSession
        ? await verifyFirebaseIdToken(token)
        : null;

    const callerUid = studentSession?.uid || firebaseUser?.uid || '';
    const isAdminOrTeacher = Boolean(teacherSession || designerSession);
    if (!isAdminOrTeacher && !callerUid) {
      res.status(401).json({error: 'تعذر التحقق من صاحب التعليق.'});
      return;
    }

    const outcome = await mutateStore((store) => {
      const idx = store.comments.findIndex(
        (c) =>
          c.id === req.params.commentId && c.videoId === req.params.videoId,
      );
      if (idx === -1) return 'not-found' as const;
      const target = store.comments[idx];
      if (!isAdminOrTeacher && target.authorUid !== callerUid) {
        return 'forbidden' as const;
      }
      store.comments.splice(idx, 1);
      return 'deleted' as const;
    });

    if (outcome === 'not-found') {
      res.status(404).json({error: 'التعليق غير موجود.'});
      return;
    }
    if (outcome === 'forbidden') {
      res.status(403).json({error: 'لا يمكنك حذف تعليق طالب آخر.'});
      return;
    }
    res.json({ok: true});
  },
);

// ==================== Admin Video & Comment Routes ====================

app.post(
  '/api/admin/videos',
  requireTeacherOrDesignerAuth,
  uploadVideo.single('video'),
  async (req: Request, res: Response) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({error: 'يرجى اختيار ملف فيديو من جهازك للرفع.'});
      return;
    }

    const title = sanitizeText(req.body?.title, 150);
    const gradeId = sanitizeText(req.body?.gradeId, 20) as AzharGradeId;
    const branch = sanitizeText(req.body?.branch, 80);
    const description = sanitizeText(req.body?.description, 2000);

    if (!title || !VALID_GRADES.has(gradeId) || !branch) {
      safeUnlink(file.path);
      res.status(400).json({
        error: 'يرجى تحديد عنوان الدرس والصف الأزهري والفرع.',
      });
      return;
    }

    const quizQuestions = sanitizeServerQuizQuestions(req.body?.quizQuestions);
    const firstQuiz = quizQuestions[0];

    const storedVideo: StoredVideo = {
      id: crypto.randomUUID(),
      title,
      gradeId,
      branch,
      description,
      mimeType: file.mimetype || 'video/mp4',
      fileSize: file.size,
      originalName: sanitizeText(file.originalname, 180) || 'lesson.mp4',
      storedFileName: file.filename,
      quizQuestion: firstQuiz ? firstQuiz.question : '',
      quizOptions: firstQuiz ? firstQuiz.options : [],
      quizCorrectIndex: firstQuiz ? firstQuiz.correctIndex : -1,
      quizQuestions,
      createdAt: new Date().toISOString(),
    };

    const notif: LessonNotification = {
      id: `notif-${storedVideo.id}`,
      type: 'new-lesson',
      title: `درس جديد: ${storedVideo.title}`.slice(0, 150),
      body: `${getGradeArabicTitle(storedVideo.gradeId)} · ${storedVideo.branch} — أضافه الأستاذ محمد المهر`.slice(
        0,
        500,
      ),
      gradeId: storedVideo.gradeId,
      videoId: storedVideo.id,
      createdAt: storedVideo.createdAt,
    };

    await mutateStore((store) => {
      store.videos.push(storedVideo);
      store.notifications.unshift(notif);
      store.notifications = store.notifications.slice(0, 50);
    });

    broadcastLessonNotification(notif);
    res
      .status(201)
      .json({video: toPublicVideo(storedVideo, 0), notification: notif});
  },
);

app.put(
  '/api/admin/videos/:id/quiz',
  requireTeacherOrDesignerAuth,
  async (req: Request, res: Response) => {
    const videoId = String(req.params.id || '');
    const quizQuestions = sanitizeServerQuizQuestions(req.body?.quizQuestions);
    const firstQuiz = quizQuestions[0];

    const updated = await mutateStore((store) => {
      const target = store.videos.find((v) => v.id === videoId);
      if (!target) return null;
      target.quizQuestions = quizQuestions;
      target.quizQuestion = firstQuiz ? firstQuiz.question : '';
      target.quizOptions = firstQuiz ? firstQuiz.options : [];
      target.quizCorrectIndex = firstQuiz ? firstQuiz.correctIndex : -1;
      return target;
    });

    if (!updated) {
      res.status(404).json({error: 'الفيديو غير موجود على الخادم.'});
      return;
    }

    res.json({video: toPublicVideo(updated, 0)});
  },
);

app.delete(
  '/api/admin/videos/:id',
  requireTeacherOrDesignerAuth,
  async (req: Request, res: Response) => {
    const videoId = req.params.id;
    const removed = await mutateStore((store) => {
      const idx = store.videos.findIndex((v) => v.id === videoId);
      if (idx === -1) return null;
      const [deleted] = store.videos.splice(idx, 1);
      store.comments = store.comments.filter((c) => c.videoId !== videoId);
      return deleted;
    });

    if (!removed) {
      res.status(404).json({error: 'الفيديو غير موجود.'});
      return;
    }

    safeUnlink(resolveVideoFilePath(removed.storedFileName));
    res.json({ok: true});
  },
);

app.delete(
  '/api/admin/comments/:id',
  requireTeacherOrDesignerAuth,
  async (req: Request, res: Response) => {
    const commentId = req.params.id;
    const deleted = await mutateStore((store) => {
      const idx = store.comments.findIndex((c) => c.id === commentId);
      if (idx === -1) return false;
      store.comments.splice(idx, 1);
      return true;
    });

    if (!deleted) {
      res.status(404).json({error: 'التعليق غير موجود.'});
      return;
    }
    res.json({ok: true});
  },
);

// ==================== Confidential Student Inquiries (اسأل المستر) ====================

function stripStudentKey(item: StoredInquiry): StudentInquiry {
  return {
    id: item.id,
    trackingCode: item.trackingCode,
    studentName: item.studentName,
    gradeId: item.gradeId,
    question: item.question,
    teacherReply: item.teacherReply,
    createdAt: item.createdAt,
    repliedAt: item.repliedAt,
  };
}

app.get('/api/inquiries', (req: Request, res: Response) => {
  const studentKey = sanitizeText(req.headers['x-student-key'], 128);
  const trackingCode = sanitizeText(req.query.trackingCode, 32).toUpperCase();

  if ((!studentKey || studentKey.length < 16) && !trackingCode) {
    res.json({inquiries: []});
    return;
  }

  const store = readStore();
  const matched = store.inquiries
    .filter((inq) => {
      if (trackingCode && inq.trackingCode === trackingCode) return true;
      if (studentKey && studentKey.length >= 16 && inq.studentKey === studentKey) {
        return true;
      }
      return false;
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .map(stripStudentKey);

  res.json({inquiries: matched});
});

app.post('/api/inquiries', async (req: Request, res: Response) => {
  const rawKey = sanitizeText(req.headers['x-student-key'], 128);
  const studentKey =
    rawKey.length >= 16 ? rawKey : crypto.randomBytes(24).toString('hex');

  const studentName = sanitizeText(req.body?.studentName, 80);
  const gradeId = sanitizeText(req.body?.gradeId, 20) as AzharGradeId;
  const question = sanitizeText(req.body?.question, 2000);

  if (!studentName || !VALID_GRADES.has(gradeId) || !question) {
    res.status(400).json({
      error: 'يرجى إدخال اسم الطالب والصف الأزهري ونص الاستفسار.',
    });
    return;
  }

  const inquiry: StoredInquiry = {
    id: crypto.randomUUID(),
    trackingCode: generateTrackingCode(),
    studentKey,
    studentName,
    gradeId,
    question,
    teacherReply: null,
    createdAt: new Date().toISOString(),
    repliedAt: null,
  };

  await mutateStore((store) => {
    store.inquiries.push(inquiry);
  });

  res.status(201).json({
    inquiry: stripStudentKey(inquiry),
    studentKey,
  });
});

app.get(
  '/api/admin/inquiries',
  requireTeacherOrDesignerAuth,
  (_req: Request, res: Response) => {
    const store = readStore();
    const sorted = [...store.inquiries]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .map(stripStudentKey);

    res.json({inquiries: sorted});
  },
);

app.post(
  '/api/admin/inquiries/:id/reply',
  requireTeacherOrDesignerAuth,
  async (req: Request, res: Response) => {
    const reply = sanitizeText(req.body?.reply, 3000);
    if (!reply) {
      res.status(400).json({error: 'يرجى كتابة الرد على استفسار الطالب.'});
      return;
    }

    const updated = await mutateStore((store) => {
      const target = store.inquiries.find((i) => i.id === req.params.id);
      if (!target) return null;
      target.teacherReply = reply;
      target.repliedAt = new Date().toISOString();
      return stripStudentKey(target);
    });

    if (!updated) {
      res.status(404).json({error: 'الاستفسار غير موجود.'});
      return;
    }
    res.json({inquiry: updated});
  },
);

app.delete(
  '/api/admin/inquiries/:id',
  requireTeacherOrDesignerAuth,
  async (req: Request, res: Response) => {
    const removed = await mutateStore((store) => {
      const idx = store.inquiries.findIndex((i) => i.id === req.params.id);
      if (idx === -1) return false;
      store.inquiries.splice(idx, 1);
      return true;
    });
    if (!removed) {
      res.status(404).json({error: 'الاستفسار غير موجود.'});
      return;
    }
    res.json({ok: true});
  },
);

// ==================== 5-Star Platform Ratings Routes ====================

function computeReviewsSummary(reviews: PlatformReview[], includeHidden: boolean) {
  const visible = reviews.filter((r) => r.isVisible);
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let sum = 0;
  for (const r of visible) {
    const star = Math.min(5, Math.max(1, Math.round(r.rating))) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    distribution[star] += 1;
    sum += star;
  }

  const totalCount = visible.length;
  const averageRating =
    totalCount > 0 ? Math.round((sum / totalCount) * 10) / 10 : 0;

  const list = (includeHidden ? reviews : visible)
    .slice()
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

  return {
    reviews: list,
    averageRating,
    totalCount,
    distribution,
  };
}

app.get('/api/reviews', (_req: Request, res: Response) => {
  const store = readStore();
  res.json(computeReviewsSummary(store.reviews, false));
});

app.post('/api/reviews', async (req: Request, res: Response) => {
  const studentName = sanitizeText(req.body?.studentName, 80);
  const gradeId = sanitizeText(req.body?.gradeId, 20) as AzharGradeId;
  const comment = sanitizeText(req.body?.comment, 1000);
  const ratingNum = Number(req.body?.rating);

  if (
    !studentName ||
    !VALID_GRADES.has(gradeId) ||
    !comment ||
    !Number.isInteger(ratingNum) ||
    ratingNum < 1 ||
    ratingNum > 5
  ) {
    res.status(400).json({
      error: 'يرجى إدخال اسم الطالب والصف الأزهري والتقييم من 1 إلى 5 نجوم والتعليق.',
    });
    return;
  }

  const review: PlatformReview = {
    id: crypto.randomUUID(),
    studentName,
    gradeId,
    rating: ratingNum,
    comment,
    isVisible: true,
    createdAt: new Date().toISOString(),
  };

  await mutateStore((store) => {
    store.reviews.push(review);
  });

  res.status(201).json({review});
});

app.get(
  '/api/admin/reviews',
  requireTeacherAuth,
  (_req: Request, res: Response) => {
    const store = readStore();
    res.json(computeReviewsSummary(store.reviews, true));
  },
);

app.patch(
  '/api/admin/reviews/:id',
  requireTeacherAuth,
  async (req: Request, res: Response) => {
    const isVisible = Boolean(req.body?.isVisible);
    const updated = await mutateStore((store) => {
      const target = store.reviews.find((r) => r.id === req.params.id);
      if (!target) return null;
      target.isVisible = isVisible;
      return target;
    });

    if (!updated) {
      res.status(404).json({error: 'التقييم غير موجود.'});
      return;
    }
    res.json({review: updated});
  },
);

app.delete(
  '/api/admin/reviews/:id',
  requireTeacherAuth,
  async (req: Request, res: Response) => {
    const removed = await mutateStore((store) => {
      const idx = store.reviews.findIndex((r) => r.id === req.params.id);
      if (idx === -1) return false;
      store.reviews.splice(idx, 1);
      return true;
    });
    if (!removed) {
      res.status(404).json({error: 'التقييم غير موجود.'});
      return;
    }
    res.json({ok: true});
  },
);

// ==================== Platform Theme Routes ====================

app.get('/api/theme', (_req: Request, res: Response) => {
  const store = readStore();
  res.json({theme: store.theme});
});

app.put(
  '/api/admin/theme',
  requireTeacherOrDesignerAuth,
  async (req: Request, res: Response) => {
    const body = req.body as Partial<PlatformTheme> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({error: 'بيانات الألوان غير صالحة.'});
      return;
    }

    const colorKeys: (keyof Omit<PlatformTheme, 'presetId'>)[] = [
      'bg',
      'bgSecondary',
      'surface',
      'card',
      'accent',
      'accentLight',
      'text',
      'textMuted',
    ];

    for (const key of colorKeys) {
      const val = body[key];
      if (typeof val !== 'string' || !HEX_COLOR_RE.test(val.trim())) {
        res.status(400).json({
          error: 'يرجى إدخال أكواد ألوان صالحة بصيغة Hex (مثل #f7f5ee).',
        });
        return;
      }
    }

    const sanitized = sanitizeTheme(body);
    await mutateStore((store) => {
      store.theme = sanitized;
    });

    res.json({theme: sanitized});
  },
);

// ==================== 3-Question Quiz Submissions Mirror ====================

app.post('/api/quiz-submissions', async (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  const studentSession = token ? verifyStudentToken(token) : null;
  const firebaseUser =
    !studentSession && token ? await verifyFirebaseIdToken(token) : null;
  const activeIdentity = studentSession
    ? {
        uid: studentSession.uid,
        email: studentSession.email,
      }
    : firebaseUser;

  if (!activeIdentity) {
    res.status(401).json({error: 'يلزم تسجيل الدخول لحفظ نتيجة الاختبار.'});
    return;
  }

  const videoId = sanitizeText(req.body?.videoId, 128);
  const videoTitle = sanitizeText(req.body?.videoTitle, 150);
  const gradeId = sanitizeText(req.body?.gradeId, 20) as AzharGradeId;
  const branch = sanitizeText(req.body?.branch, 80);
  const studentName = sanitizeText(req.body?.studentName, 100);
  const totalQuestions = Math.min(
    3,
    Math.max(1, Math.round(Number(req.body?.totalQuestions || 1))),
  );
  const score = Math.min(
    totalQuestions,
    Math.max(0, Math.round(Number(req.body?.score || 0))),
  );
  const selectedAnswers = Array.isArray(req.body?.selectedAnswers)
    ? req.body.selectedAnswers
        .slice(0, totalQuestions)
        .map((n: unknown) => Math.max(0, Math.min(3, Math.round(Number(n)))))
    : [];

  if (!videoId || !videoTitle || !VALID_GRADES.has(gradeId) || !branch || !studentName) {
    res.status(400).json({error: 'بيانات محاولة الاختبار غير مكتملة.'});
    return;
  }

  const record: QuizSubmissionRecord = {
    id: `${activeIdentity.uid}_${videoId}`,
    videoId,
    videoTitle,
    gradeId,
    branch,
    studentUid: activeIdentity.uid,
    studentName,
    studentEmail: activeIdentity.email,
    score,
    totalQuestions,
    allCorrect: score === totalQuestions,
    selectedAnswers,
    submittedAt: new Date().toISOString(),
  };

  await mutateStore((store) => {
    const idx = store.quizSubmissions.findIndex((s) => s.id === record.id);
    if (idx >= 0) {
      store.quizSubmissions[idx] = record;
    } else {
      store.quizSubmissions.push(record);
    }
  });

  res.status(201).json({submission: record});
});

app.post('/api/certificates', async (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  const studentSession = token ? verifyStudentToken(token) : null;
  const firebaseUser =
    !studentSession && token ? await verifyFirebaseIdToken(token) : null;
  const activeUid = studentSession?.uid || firebaseUser?.uid || '';

  if (!activeUid) {
    res.status(401).json({error: 'يلزم تسجيل الدخول لإصدار الشهادة.'});
    return;
  }

  const videoId = sanitizeText(req.body?.videoId, 128);
  const videoTitle = sanitizeText(req.body?.videoTitle, 150);
  const gradeId = sanitizeText(req.body?.gradeId, 20) as AzharGradeId;
  const branch = sanitizeText(req.body?.branch, 80);
  const studentName = sanitizeText(req.body?.studentName, 100);

  if (!videoId || !videoTitle || !VALID_GRADES.has(gradeId) || !branch || !studentName) {
    res.status(400).json({error: 'بيانات شهادة التقدير غير مكتملة.'});
    return;
  }

  const codeSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const cert: StudentCertificate = {
    id: `${activeUid}_${videoId}`,
    studentUid: activeUid,
    studentName,
    videoId,
    videoTitle,
    gradeId,
    branch,
    certificateCode: `MHR-${codeSuffix}`,
    issuedAt: new Date().toISOString(),
  };

  await mutateStore((store) => {
    const idx = store.certificates.findIndex((c) => c.id === cert.id);
    if (idx >= 0) {
      store.certificates[idx] = cert;
    } else {
      store.certificates.push(cert);
    }
  });

  res.status(201).json({certificate: cert});
});

app.get(
  '/api/admin/quiz-submissions',
  requireTeacherOrDesignerAuth,
  (_req: Request, res: Response) => {
    const store = readStore();
    const submissions = [...store.quizSubmissions].sort(
      (a, b) =>
        new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
    );
    res.json({submissions});
  },
);

// ==================== Student Watch Progress Sync Routes ====================

async function resolveProgressOwnerKey(req: Request): Promise<string | null> {
  const token = extractBearerToken(req);
  if (token) {
    const studentSession = verifyStudentToken(token);
    if (studentSession) return `uid:${studentSession.uid}`;
    const firebaseUser = await verifyFirebaseIdToken(token);
    if (firebaseUser) return `uid:${firebaseUser.uid}`;
  }
  const deviceKey = sanitizeText(req.headers['x-student-key'], 128);
  if (deviceKey.length >= 16) {
    return `dev:${deviceKey}`;
  }
  return null;
}

app.get('/api/progress', async (req: Request, res: Response) => {
  const ownerKey = await resolveProgressOwnerKey(req);
  if (!ownerKey) {
    res.json({progress: []});
    return;
  }
  const store = readStore();
  res.json({progress: store.progressByUser[ownerKey] || []});
});

app.put('/api/progress', async (req: Request, res: Response) => {
  const ownerKey = await resolveProgressOwnerKey(req);
  if (!ownerKey) {
    res.status(400).json({error: 'معرف الطالب غير متوفر.'});
    return;
  }

  const videoId = sanitizeText(req.body?.videoId, 128);
  const gradeId = sanitizeText(req.body?.gradeId, 20) as AzharGradeId;
  if (!videoId || !VALID_GRADES.has(gradeId)) {
    res.status(400).json({error: 'بيانات التقدم غير مكتملة.'});
    return;
  }

  const watchedSeconds = Math.min(
    86400,
    Math.max(0, Math.round(Number(req.body?.watchedSeconds || 0))),
  );
  const durationSeconds = Math.min(
    86400,
    Math.max(0, Math.round(Number(req.body?.durationSeconds || 0))),
  );
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(Number(req.body?.progressPercent || 0))),
  );
  const completed = Boolean(req.body?.completed);

  const record: VideoProgressRecord = {
    videoId,
    gradeId,
    watchedSeconds,
    durationSeconds,
    progressPercent: completed ? 100 : progressPercent,
    completed,
    updatedAt: new Date().toISOString(),
  };

  await mutateStore((store) => {
    const list = Array.isArray(store.progressByUser[ownerKey])
      ? store.progressByUser[ownerKey]
      : [];
    const idx = list.findIndex((item) => item.videoId === videoId);
    if (idx >= 0) {
      list[idx] = record;
    } else {
      list.push(record);
    }
    store.progressByUser[ownerKey] = list.slice(-200);
  });

  res.json({progress: record});
});

// ==================== New Lesson & Teacher Alert Notifications ====================

app.get('/api/notifications', (_req: Request, res: Response) => {
  const store = readStore();
  const list = [...store.notifications]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 30);
  res.json({notifications: list});
});

app.get('/api/notifications/stream', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(': connected\n\n');
  notificationSseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      notificationSseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    notificationSseClients.delete(res);
  });
});

app.post(
  '/api/admin/notifications',
  requireTeacherOrDesignerAuth,
  async (req: Request, res: Response) => {
    const title = sanitizeText(req.body?.title, 150);
    const body = sanitizeText(req.body?.body, 500);
    const rawGrade = sanitizeText(req.body?.gradeId, 20);
    const gradeId: AzharGradeId | 'all' =
      rawGrade === 'all' || VALID_GRADES.has(rawGrade as AzharGradeId)
        ? (rawGrade as AzharGradeId | 'all')
        : 'all';

    if (!title || !body) {
      res.status(400).json({error: 'يرجى كتابة عنوان الإشعار ونص التنبيه.'});
      return;
    }

    const notif: LessonNotification = {
      id: `notif-${crypto.randomUUID()}`,
      type: 'announcement',
      title,
      body,
      gradeId,
      createdAt: new Date().toISOString(),
    };

    await mutateStore((store) => {
      store.notifications.unshift(notif);
      store.notifications = store.notifications.slice(0, 50);
    });

    broadcastLessonNotification(notif);
    res.status(201).json({notification: notif});
  },
);

app.delete(
  '/api/admin/notifications/:id',
  requireTeacherOrDesignerAuth,
  async (req: Request, res: Response) => {
    const notifId = String(req.params.id || '');
    const deleted = await mutateStore((store) => {
      const idx = store.notifications.findIndex((n) => n.id === notifId);
      if (idx === -1) return false;
      store.notifications.splice(idx, 1);
      return true;
    });

    if (!deleted) {
      res.status(404).json({error: 'الإشعار غير موجود.'});
      return;
    }
    res.json({ok: true});
  },
);

app.get('/api/site-overview', (_req: Request, res: Response) => {
  const store = readStore();
  let totalStorageBytes = 0;
  for (const v of store.videos) {
    totalStorageBytes += Number(v.fileSize || 0);
  }
  const inquiriesTotal = store.inquiries.length;
  const inquiriesPending = store.inquiries.filter((i) => !i.teacherReply).length;
  const quizSubmissionsCount = store.quizSubmissions.length;
  const quizAllCorrectCount = store.quizSubmissions.filter(
    (s) => s.allCorrect,
  ).length;

  res.json({
    platformName: 'منصة المهر التعليمية',
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    serverVideosCount: store.videos.length,
    totalStorageBytes,
    inquiriesTotal,
    inquiriesPending,
    quizSubmissionsCount,
    quizAllCorrectCount,
    activeThemePreset: store.theme?.presetId || DEFAULT_PLATFORM_THEME.presetId,
  });
});

// Error handler for Multer & unexpected upload errors
app.use(
  (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: 'حجم ملف الفيديو يتجاوز الحد الأقصى المسموح به (500 ميجابايت).',
        });
        return;
      }
      res.status(400).json({error: 'تعذر رفع ملف الفيديو، يرجى المحاولة مجدداً.'});
      return;
    }
    res.status(400).json({error: err.message || 'حدث خطأ غير متوقع.'});
  },
);

app.get(['/almohr-platform-code.docx', '/api/download-code-docx'], (_req: Request, res: Response) => {
  const docxPath = path.resolve(__dirname, 'public', 'almohr-platform-code.docx');
  if (!fs.existsSync(docxPath)) {
    res.status(404).json({error: 'ملف الوورد غير موجود حالياً.'});
    return;
  }
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  );
  res.download(docxPath, 'almohr-platform-code.docx');
});

app.get(['/almohr-platform.zip', '/api/download-project-zip'], (_req: Request, res: Response) => {
  const zipPath = path.resolve(__dirname, 'public', 'almohr-platform.zip');
  if (!fs.existsSync(zipPath)) {
    res.status(404).json({error: 'الملف المضغوط غير موجود حالياً.'});
    return;
  }
  res.setHeader('Content-Type', 'application/zip');
  res.download(zipPath, 'almohr-platform.zip');
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : {server: httpServer},
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`منصة المهر server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
