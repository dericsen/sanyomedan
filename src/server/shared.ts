import crypto from 'node:crypto';
import type {
  AdminOverviewResponse,
  ArtifactKind,
  BoothAccessMethod,
  ExhibitionCategory,
  ProjectDetailResponse,
  ProjectWithRatings,
  RatingDistribution,
  RatingLimitMode,
} from '../types/exhibition.ts';

export const NFC_UNLOCK_DURATION_MS = 60 * 60 * 1000; // 60 minutes per booth tap

export interface ProjectRowDb {
  project_code: string;
  excel_row: number;
  excel_id: number;
  pic_name: string;
  nim_pic: string;
  nim_member_1: string | null;
  nim_member_2: string | null;
  title: string;
  description: string;
  raw_link: string;
  launch_url: string | null;
  category: string;
  input_mode: string;
  accent_color: string;
  artifact_kind: string;
  cover_image: string;
  is_featured: number;
  is_visible: number;
  nfc_tap_token: string;
  nfc_tap_count?: number;
  qr_scan_count?: number;
}

export interface ReviewRowDb {
  id: number;
  project_code: string;
  visitor_name: string;
  rating: number;
  comment: string;
  is_hidden: number;
  created_at: string;
  device_fingerprint_hash?: string;
  ip_address?: string;
  user_agent?: string;
}

export interface ExhibitionDbBackend {
  listPublicProjects(): Promise<ProjectWithRatings[]>;
  getPublicProjectDetail(
    codeOrId: string,
    visitorTokens: string[]
  ): Promise<ProjectDetailResponse | null>;
  unlockProjectViaTap(params: {
    codeOrId: string;
    tapToken: string;
    visitorTokens: string[];
    method?: BoothAccessMethod;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<
    | { ok: true; detail: ProjectDetailResponse }
    | { ok: false; status: number; error: string }
  >;
  createProjectReview(params: {
    codeOrId: string;
    visitorName: string;
    rating: number;
    comment: string;
    visitorTokens: string[];
    ipAddress?: string;
    userAgent?: string;
  }): Promise<
    | { ok: true; detail: ProjectDetailResponse }
    | { ok: false; status: number; error: string }
  >;
  getAdminAuthStatus(): Promise<{
    configured: boolean;
    source: 'env' | 'claimed' | 'unclaimed';
  }>;
  claimInitialAdminPassword(password: string): Promise<boolean>;
  verifyAdminPassword(password: string): Promise<boolean>;
  getAdminOverview(): Promise<AdminOverviewResponse>;
  setAdminRatingLimitMode(mode: RatingLimitMode): Promise<void>;
  rotateProjectTapToken(code: string): Promise<boolean>;
  updateProjectAdminFlags(
    code: string,
    updates: { isVisible?: boolean; isFeatured?: boolean }
  ): Promise<boolean>;
  moderateReviewVisibility(reviewId: number, isHidden: boolean): Promise<boolean>;
  deleteReviewById(reviewId: number): Promise<boolean>;
  resetAllReviews(): Promise<number>;
}

export class DatabaseConfigError extends Error {
  status = 503;
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConfigError';
  }
}

export function generateNfcTapToken(): string {
  return crypto.randomBytes(12).toString('base64url');
}

export function hashVisitorFingerprint(projectCode: string, visitorToken: string): string {
  return crypto
    .createHash('sha256')
    .update(`${projectCode}:${visitorToken}`)
    .digest('hex');
}

export function hashGlobalDeviceFingerprint(visitorToken: string): string {
  return crypto
    .createHash('sha256')
    .update(`GLOBAL_EXHIBITION:${visitorToken}`)
    .digest('hex');
}

export function timingSafeTokenMatch(expected: string, provided: string): boolean {
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(provided).digest();
  return crypto.timingSafeEqual(a, b);
}

export function mapProjectRow(
  row: ProjectRowDb,
  reviewsForProject: ReviewRowDb[]
): ProjectWithRatings {
  const activeReviews = reviewsForProject.filter((r) => Number(r.is_hidden) === 0);
  const distribution: RatingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;

  for (const r of activeReviews) {
    const score = Number(r.rating) as 1 | 2 | 3 | 4 | 5;
    if (distribution[score] !== undefined) {
      distribution[score] += 1;
      sum += score;
    }
  }

  const ratingCount = activeReviews.length;
  const avgRating = ratingCount > 0 ? Math.round((sum / ratingCount) * 10) / 10 : null;

  return {
    projectCode: row.project_code,
    excelRow: Number(row.excel_row),
    excelId: Number(row.excel_id),
    picName: row.pic_name,
    nimPic: row.nim_pic,
    nimMember1: row.nim_member_1,
    nimMember2: row.nim_member_2,
    title: row.title,
    description: row.description,
    rawLink: row.raw_link,
    launchUrl: row.launch_url,
    category: row.category as ExhibitionCategory,
    inputMode: row.input_mode,
    accentColor: row.accent_color === 'amber' ? 'amber' : 'cyan',
    artifactKind: row.artifact_kind as ArtifactKind,
    coverImage: row.cover_image,
    isFeatured: Number(row.is_featured) === 1,
    isVisible: Number(row.is_visible) === 1,
    avgRating,
    ratingCount,
    distribution,
  };
}

export function hashScryptPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyScryptPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32);

function getSigningKey(): Buffer | string {
  const envKey = process.env.SESSION_SECRET?.trim();
  return envKey && envKey.length >= 16 ? envKey : EPHEMERAL_SIGNING_KEY;
}

export function issueAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
