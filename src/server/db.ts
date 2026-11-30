import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { INITIAL_EXHIBITION_PROJECTS } from '../data/exhibitionData.ts';
import type {
  AdminOverviewResponse,
  AdminProjectItem,
  ArtifactKind,
  ExhibitionCategory,
  ProjectDetailResponse,
  ProjectWithRatings,
  RatingDistribution,
  ReviewItem,
} from '../types/exhibition.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'exhibition.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS projects (
    project_code TEXT PRIMARY KEY,
    excel_row INTEGER NOT NULL,
    excel_id INTEGER NOT NULL,
    pic_name TEXT NOT NULL,
    nim_pic TEXT NOT NULL,
    nim_member_1 TEXT,
    nim_member_2 TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    raw_link TEXT NOT NULL,
    launch_url TEXT,
    category TEXT NOT NULL,
    input_mode TEXT NOT NULL,
    accent_color TEXT NOT NULL,
    artifact_kind TEXT NOT NULL,
    cover_image TEXT NOT NULL,
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_visible INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_code TEXT NOT NULL,
    visitor_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    fingerprint_hash TEXT NOT NULL,
    is_hidden INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_code) REFERENCES projects(project_code) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_unique_visitor
    ON reviews(project_code, fingerprint_hash);

  CREATE TABLE IF NOT EXISTS nfc_unlocks (
    project_code TEXT NOT NULL,
    fingerprint_hash TEXT NOT NULL,
    unlocked_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    PRIMARY KEY (project_code, fingerprint_hash),
    FOREIGN KEY (project_code) REFERENCES projects(project_code) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS admin_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

function generateNfcTapToken(): string {
  return crypto.randomBytes(12).toString('base64url');
}

const projectColumns = db
  .prepare('PRAGMA table_info(projects)')
  .all() as unknown as { name: string }[];

if (!projectColumns.some((col) => col.name === 'nfc_tap_token')) {
  db.exec("ALTER TABLE projects ADD COLUMN nfc_tap_token TEXT NOT NULL DEFAULT ''");
}

const insertProjectStmt = db.prepare(`
  INSERT OR IGNORE INTO projects (
    project_code, excel_row, excel_id, pic_name, nim_pic,
    nim_member_1, nim_member_2, title, description, raw_link,
    launch_url, category, input_mode, accent_color, artifact_kind,
    cover_image, is_featured, is_visible, nfc_tap_token
  ) VALUES (
    ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?,
    ?, ?, ?, ?
  )
`);

for (const p of INITIAL_EXHIBITION_PROJECTS) {
  insertProjectStmt.run(
    p.projectCode,
    p.excelRow,
    p.excelId,
    p.picName,
    p.nimPic,
    p.nimMember1,
    p.nimMember2,
    p.title,
    p.description,
    p.rawLink,
    p.launchUrl,
    p.category,
    p.inputMode,
    p.accentColor,
    p.artifactKind,
    p.coverImage,
    p.isFeatured ? 1 : 0,
    p.isVisible ? 1 : 0,
    generateNfcTapToken()
  );
}

const missingTokenRows = db
  .prepare("SELECT project_code FROM projects WHERE nfc_tap_token IS NULL OR TRIM(nfc_tap_token) = ''")
  .all() as unknown as { project_code: string }[];

const backfillTokenStmt = db.prepare(
  'UPDATE projects SET nfc_tap_token = ? WHERE project_code = ?'
);
for (const row of missingTokenRows) {
  backfillTokenStmt.run(generateNfcTapToken(), row.project_code);
}

interface ProjectRowDb {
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
}

interface ReviewRowDb {
  id: number;
  project_code: string;
  visitor_name: string;
  rating: number;
  comment: string;
  is_hidden: number;
  created_at: string;
}

function mapProjectRow(
  row: ProjectRowDb,
  reviewsForProject: ReviewRowDb[]
): ProjectWithRatings {
  const activeReviews = reviewsForProject.filter((r) => r.is_hidden === 0);
  const distribution: RatingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;

  for (const r of activeReviews) {
    const score = r.rating as 1 | 2 | 3 | 4 | 5;
    if (distribution[score] !== undefined) {
      distribution[score] += 1;
      sum += score;
    }
  }

  const ratingCount = activeReviews.length;
  const avgRating = ratingCount > 0 ? Math.round((sum / ratingCount) * 10) / 10 : null;

  return {
    projectCode: row.project_code,
    excelRow: row.excel_row,
    excelId: row.excel_id,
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
    isFeatured: row.is_featured === 1,
    isVisible: row.is_visible === 1,
    avgRating,
    ratingCount,
    distribution,
  };
}

function getAllActiveReviewsGrouped(): Map<string, ReviewRowDb[]> {
  const rows = db
    .prepare(
      `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at
       FROM reviews
       WHERE is_hidden = 0
       ORDER BY id DESC`
    )
    .all() as unknown as ReviewRowDb[];

  const map = new Map<string, ReviewRowDb[]>();
  for (const r of rows) {
    const list = map.get(r.project_code) ?? [];
    list.push(r);
    map.set(r.project_code, list);
  }
  return map;
}

export function resolveProjectCode(inputCode: string): string | null {
  const cleaned = inputCode.trim().toUpperCase();
  if (!cleaned) return null;

  const byCode = db
    .prepare('SELECT project_code FROM projects WHERE UPPER(project_code) = ?')
    .get(cleaned) as { project_code: string } | undefined;
  if (byCode) return byCode.project_code;

  if (/^\d+$/.test(cleaned)) {
    const num = Number.parseInt(cleaned, 10);
    const byId = db
      .prepare('SELECT project_code FROM projects WHERE excel_id = ?')
      .get(num) as { project_code: string } | undefined;
    if (byId) return byId.project_code;
  }

  return null;
}

export function listPublicProjects(): ProjectWithRatings[] {
  const projectRows = db
    .prepare('SELECT * FROM projects WHERE is_visible = 1 ORDER BY excel_row ASC')
    .all() as unknown as ProjectRowDb[];
  const reviewsByCode = getAllActiveReviewsGrouped();

  return projectRows.map((row) =>
    mapProjectRow(row, reviewsByCode.get(row.project_code) ?? [])
  );
}

export function hashVisitorFingerprint(projectCode: string, visitorToken: string): string {
  return crypto
    .createHash('sha256')
    .update(`${projectCode}:${visitorToken}`)
    .digest('hex');
}

const NFC_UNLOCK_DURATION_MS = 60 * 60 * 1000; // 60 minutes per booth tap

function getActiveTapUnlock(
  projectCode: string,
  fingerprintHash: string
): { expires_at: string } | null {
  const row = db
    .prepare('SELECT expires_at FROM nfc_unlocks WHERE project_code = ? AND fingerprint_hash = ?')
    .get(projectCode, fingerprintHash) as { expires_at: string } | undefined;
  if (!row) return null;
  const expiresMs = Date.parse(row.expires_at);
  if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
    return null;
  }
  return row;
}

function timingSafeTokenMatch(expected: string, provided: string): boolean {
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(provided).digest();
  return crypto.timingSafeEqual(a, b);
}

export function unlockProjectViaTap(params: {
  codeOrId: string;
  tapToken: string;
  visitorToken: string;
}):
  | { ok: true; detail: ProjectDetailResponse }
  | { ok: false; status: number; error: string } {
  const resolved = resolveProjectCode(params.codeOrId);
  if (!resolved) {
    return { ok: false, status: 404, error: 'Project not found.' };
  }

  const projectRow = db
    .prepare('SELECT project_code, nfc_tap_token FROM projects WHERE project_code = ? AND is_visible = 1')
    .get(resolved) as { project_code: string; nfc_tap_token: string } | undefined;

  if (!projectRow) {
    return { ok: false, status: 404, error: 'Project is not publicly visible.' };
  }

  const cleanedTap = params.tapToken.trim();
  if (!cleanedTap || !timingSafeTokenMatch(projectRow.nfc_tap_token, cleanedTap)) {
    return {
      ok: false,
      status: 403,
      error: 'Invalid NFC booth token. Please tap the physical NFC card at this game booth.',
    };
  }

  const fp = hashVisitorFingerprint(resolved, params.visitorToken);
  const now = Date.now();
  const unlockedAt = new Date(now).toISOString();
  const expiresAt = new Date(now + NFC_UNLOCK_DURATION_MS).toISOString();

  db.prepare(
    `INSERT INTO nfc_unlocks (project_code, fingerprint_hash, unlocked_at, expires_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(project_code, fingerprint_hash)
     DO UPDATE SET unlocked_at = excluded.unlocked_at, expires_at = excluded.expires_at`
  ).run(resolved, fp, unlockedAt, expiresAt);

  const detail = getPublicProjectDetail(resolved, params.visitorToken);
  if (!detail) {
    return { ok: false, status: 500, error: 'Failed to load unlocked project.' };
  }
  return { ok: true, detail };
}

export function getPublicProjectDetail(
  codeOrId: string,
  visitorToken: string | null
): ProjectDetailResponse | null {
  const resolved = resolveProjectCode(codeOrId);
  if (!resolved) return null;

  const row = db
    .prepare('SELECT * FROM projects WHERE project_code = ? AND is_visible = 1')
    .get(resolved) as unknown as ProjectRowDb | undefined;
  if (!row) return null;

  const reviewRows = db
    .prepare(
      `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at
       FROM reviews
       WHERE project_code = ? AND is_hidden = 0
       ORDER BY id DESC`
    )
    .all(resolved) as unknown as ReviewRowDb[];

  let hasReviewed = false;
  let canRate = false;
  let tapUnlockExpiresAt: string | null = null;

  if (visitorToken) {
    const fp = hashVisitorFingerprint(resolved, visitorToken);
    const existing = db
      .prepare('SELECT id FROM reviews WHERE project_code = ? AND fingerprint_hash = ?')
      .get(resolved, fp);
    hasReviewed = Boolean(existing);

    const activeUnlock = getActiveTapUnlock(resolved, fp);
    if (activeUnlock) {
      canRate = true;
      tapUnlockExpiresAt = activeUnlock.expires_at;
    } else if (hasReviewed) {
      canRate = true;
    }
  }

  return {
    project: mapProjectRow(row, reviewRows),
    reviews: reviewRows.map((r) => ({
      id: r.id,
      projectCode: r.project_code,
      visitorName: r.visitor_name,
      rating: r.rating,
      comment: r.comment,
      isHidden: r.is_hidden === 1,
      createdAt: r.created_at,
    })),
    hasReviewed,
    canRate,
    tapUnlockExpiresAt,
  };
}

export function createProjectReview(params: {
  codeOrId: string;
  visitorName: string;
  rating: number;
  comment: string;
  visitorToken: string;
}):
  | { ok: true; detail: ProjectDetailResponse }
  | { ok: false; status: number; error: string } {
  const resolved = resolveProjectCode(params.codeOrId);
  if (!resolved) {
    return { ok: false, status: 404, error: 'Project not found.' };
  }

  const visibleProject = db
    .prepare('SELECT project_code FROM projects WHERE project_code = ? AND is_visible = 1')
    .get(resolved);
  if (!visibleProject) {
    return { ok: false, status: 404, error: 'Project is not publicly visible.' };
  }

  const fp = hashVisitorFingerprint(resolved, params.visitorToken);
  const existing = db
    .prepare('SELECT id, comment FROM reviews WHERE project_code = ? AND fingerprint_hash = ?')
    .get(resolved, fp) as { id: number; comment: string } | undefined;

  if (existing) {
    if (!existing.comment.trim() && params.comment.trim()) {
      db.prepare('UPDATE reviews SET comment = ?, visitor_name = ? WHERE id = ?').run(
        params.comment,
        params.visitorName,
        existing.id
      );
      const updatedDetail = getPublicProjectDetail(resolved, params.visitorToken);
      if (!updatedDetail) {
        return { ok: false, status: 500, error: 'Failed to reload updated project detail.' };
      }
      return { ok: true, detail: updatedDetail };
    }
    return {
      ok: false,
      status: 409,
      error: 'A rating from this device has already been recorded for this project.',
    };
  }

  const activeUnlock = getActiveTapUnlock(resolved, fp);
  if (!activeUnlock) {
    return {
      ok: false,
      status: 403,
      error: 'Rating is locked. Please tap the NFC card at this game booth to unlock rating.',
    };
  }

  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO reviews (project_code, visitor_name, rating, comment, fingerprint_hash, is_hidden, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  ).run(resolved, params.visitorName, params.rating, params.comment, fp, nowIso);

  const detail = getPublicProjectDetail(resolved, params.visitorToken);
  if (!detail) {
    return { ok: false, status: 500, error: 'Failed to reload updated project detail.' };
  }

  return { ok: true, detail };
}

/* ---------------- Admin Authentication & Moderation ---------------- */

const EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32);

function getSigningKey(): Buffer | string {
  const envKey = process.env.SESSION_SECRET?.trim();
  return envKey && envKey.length >= 16 ? envKey : EPHEMERAL_SIGNING_KEY;
}

export function getAdminAuthStatus(): {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
} {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return { configured: true, source: 'env' };
  }
  const claimed = db
    .prepare("SELECT value FROM admin_config WHERE key = 'admin_password_hash'")
    .get() as { value: string } | undefined;
  if (claimed?.value) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'unclaimed' };
}

function hashScryptPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function claimInitialAdminPassword(password: string): boolean {
  const status = getAdminAuthStatus();
  if (status.configured) return false;
  const hashed = hashScryptPassword(password);
  const result = db
    .prepare("INSERT OR IGNORE INTO admin_config (key, value) VALUES ('admin_password_hash', ?)")
    .run(hashed);
  return result.changes > 0;
}

export function verifyAdminPassword(password: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = crypto.createHash('sha256').update(password).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const row = db
    .prepare("SELECT value FROM admin_config WHERE key = 'admin_password_hash'")
    .get() as { value: string } | undefined;
  if (!row) return false;
  return verifyScryptPassword(password, row.value);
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

export function getAdminOverview(): AdminOverviewResponse {
  const projectRows = db
    .prepare('SELECT * FROM projects ORDER BY excel_row ASC')
    .all() as unknown as ProjectRowDb[];

  const reviewsByCode = getAllActiveReviewsGrouped();
  const projects: AdminProjectItem[] = projectRows.map((row) => ({
    ...mapProjectRow(row, reviewsByCode.get(row.project_code) ?? []),
    nfcTapToken: row.nfc_tap_token,
  }));

  const titleByCode = new Map<string, string>();
  for (const p of projects) {
    titleByCode.set(p.projectCode, p.title);
  }

  const allReviewRows = db
    .prepare(
      `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at
       FROM reviews
       ORDER BY id DESC`
    )
    .all() as unknown as ReviewRowDb[];

  const reviews = allReviewRows.map((r) => ({
    id: r.id,
    projectCode: r.project_code,
    projectTitle: titleByCode.get(r.project_code) ?? r.project_code,
    visitorName: r.visitor_name,
    rating: r.rating,
    comment: r.comment,
    isHidden: r.is_hidden === 1,
    createdAt: r.created_at,
  }));

  return {
    projects,
    reviews,
    stats: {
      totalProjects: projects.length,
      visibleProjects: projects.filter((p) => p.isVisible).length,
      totalReviews: reviews.length,
      hiddenReviews: reviews.filter((r) => r.isHidden).length,
    },
  };
}

export function rotateProjectTapToken(code: string): boolean {
  const resolved = resolveProjectCode(code);
  if (!resolved) return false;
  const nextToken = generateNfcTapToken();
  const res = db
    .prepare('UPDATE projects SET nfc_tap_token = ? WHERE project_code = ?')
    .run(nextToken, resolved);
  return res.changes > 0;
}

export function updateProjectAdminFlags(
  code: string,
  updates: { isVisible?: boolean; isFeatured?: boolean }
): boolean {
  const resolved = resolveProjectCode(code);
  if (!resolved) return false;

  const existing = db
    .prepare('SELECT is_visible, is_featured FROM projects WHERE project_code = ?')
    .get(resolved) as { is_visible: number; is_featured: number } | undefined;
  if (!existing) return false;

  const nextVisible =
    typeof updates.isVisible === 'boolean' ? (updates.isVisible ? 1 : 0) : existing.is_visible;
  const nextFeatured =
    typeof updates.isFeatured === 'boolean' ? (updates.isFeatured ? 1 : 0) : existing.is_featured;

  const res = db
    .prepare('UPDATE projects SET is_visible = ?, is_featured = ? WHERE project_code = ?')
    .run(nextVisible, nextFeatured, resolved);
  return res.changes > 0;
}

export function moderateReviewVisibility(reviewId: number, isHidden: boolean): boolean {
  const res = db
    .prepare('UPDATE reviews SET is_hidden = ? WHERE id = ?')
    .run(isHidden ? 1 : 0, reviewId);
  return res.changes > 0;
}

export function deleteReviewById(reviewId: number): boolean {
  const res = db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
  return res.changes > 0;
}
