import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { INITIAL_EXHIBITION_PROJECTS } from '../data/exhibitionData.ts';
import type {
  AdminOverviewResponse,
  AdminProjectItem,
  ProjectDetailResponse,
  ProjectWithRatings,
  RatingLimitMode,
} from '../types/exhibition.ts';
import {
  type ExhibitionDbBackend,
  type ProjectRowDb,
  type ReviewRowDb,
  NFC_UNLOCK_DURATION_MS,
  generateNfcTapToken,
  hashGlobalDeviceFingerprint,
  hashScryptPassword,
  hashVisitorFingerprint,
  mapProjectRow,
  timingSafeTokenMatch,
  verifyScryptPassword,
} from './shared.ts';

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
    unlock_method TEXT NOT NULL DEFAULT 'nfc',
    PRIMARY KEY (project_code, fingerprint_hash),
    FOREIGN KEY (project_code) REFERENCES projects(project_code) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS booth_access_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_code TEXT NOT NULL,
    access_method TEXT NOT NULL CHECK(access_method IN ('nfc', 'qr')),
    fingerprint_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (project_code) REFERENCES projects(project_code) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_booth_access_logs_lookup
    ON booth_access_logs(project_code, fingerprint_hash, access_method);

  CREATE TABLE IF NOT EXISTS admin_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const projectColumns = db
  .prepare('PRAGMA table_info(projects)')
  .all() as unknown as { name: string }[];

if (!projectColumns.some((col) => col.name === 'nfc_tap_token')) {
  db.exec("ALTER TABLE projects ADD COLUMN nfc_tap_token TEXT NOT NULL DEFAULT ''");
}
if (!projectColumns.some((col) => col.name === 'nfc_tap_count')) {
  db.exec('ALTER TABLE projects ADD COLUMN nfc_tap_count INTEGER NOT NULL DEFAULT 0');
}
if (!projectColumns.some((col) => col.name === 'qr_scan_count')) {
  db.exec('ALTER TABLE projects ADD COLUMN qr_scan_count INTEGER NOT NULL DEFAULT 0');
}

const unlockColumns = db
  .prepare('PRAGMA table_info(nfc_unlocks)')
  .all() as unknown as { name: string }[];

if (!unlockColumns.some((col) => col.name === 'unlock_method')) {
  db.exec("ALTER TABLE nfc_unlocks ADD COLUMN unlock_method TEXT NOT NULL DEFAULT 'nfc'");
}

const reviewColumns = db
  .prepare('PRAGMA table_info(reviews)')
  .all() as unknown as { name: string }[];

if (!reviewColumns.some((col) => col.name === 'device_fingerprint_hash')) {
  db.exec("ALTER TABLE reviews ADD COLUMN device_fingerprint_hash TEXT NOT NULL DEFAULT ''");
}
if (!reviewColumns.some((col) => col.name === 'ip_address')) {
  db.exec("ALTER TABLE reviews ADD COLUMN ip_address TEXT NOT NULL DEFAULT ''");
}
if (!reviewColumns.some((col) => col.name === 'user_agent')) {
  db.exec("ALTER TABLE reviews ADD COLUMN user_agent TEXT NOT NULL DEFAULT ''");
}
db.exec('CREATE INDEX IF NOT EXISTS idx_reviews_device_fp ON reviews(device_fingerprint_hash)');

const accessLogColumns = db
  .prepare('PRAGMA table_info(booth_access_logs)')
  .all() as unknown as { name: string }[];

if (!accessLogColumns.some((col) => col.name === 'ip_address')) {
  db.exec("ALTER TABLE booth_access_logs ADD COLUMN ip_address TEXT NOT NULL DEFAULT ''");
}
if (!accessLogColumns.some((col) => col.name === 'user_agent')) {
  db.exec("ALTER TABLE booth_access_logs ADD COLUMN user_agent TEXT NOT NULL DEFAULT ''");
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

const backfillLinkStmt = db.prepare(
  "UPDATE projects SET raw_link = ?, launch_url = ? WHERE project_code = ? AND TRIM(raw_link) = ''"
);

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
  if (p.rawLink.trim()) {
    backfillLinkStmt.run(p.rawLink, p.launchUrl, p.projectCode);
  }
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

const resetClaim = db
  .prepare('INSERT OR IGNORE INTO admin_config (key, value) VALUES (?, ?)')
  .run('migration_reset_ratings_2026_12_02_batch2', new Date().toISOString());
if (resetClaim.changes > 0) {
  db.exec('DELETE FROM reviews');
}

function resolveProjectCode(inputCode: string): string | null {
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

function normalizeVisitorTokens(tokens: string[]): string[] {
  const seen = new Set<string>();
  for (const raw of tokens) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (trimmed.length >= 8 && trimmed.length <= 128) {
      seen.add(trimmed);
    }
  }
  return Array.from(seen);
}

function buildPlaceholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

function getRatingLimitMode(): RatingLimitMode {
  const row = db
    .prepare("SELECT value FROM admin_config WHERE key = 'rating_limit_mode'")
    .get() as { value: string } | undefined;
  return row?.value === 'per_booth' ? 'per_booth' : 'global';
}

function getActiveTapUnlock(
  projectCode: string,
  fingerprintHashes: string[]
): { expires_at: string } | null {
  if (fingerprintHashes.length === 0) return null;
  const placeholders = buildPlaceholders(fingerprintHashes.length);
  const rows = db
    .prepare(
      `SELECT expires_at FROM nfc_unlocks WHERE project_code = ? AND fingerprint_hash IN (${placeholders})`
    )
    .all(projectCode, ...fingerprintHashes) as { expires_at: string }[];

  const now = Date.now();
  let bestRow: { expires_at: string } | null = null;
  let bestMs = 0;
  for (const row of rows) {
    const expiresMs = Date.parse(row.expires_at);
    if (Number.isFinite(expiresMs) && expiresMs > now && expiresMs > bestMs) {
      bestMs = expiresMs;
      bestRow = row;
    }
  }
  return bestRow;
}

export const sqliteBackend: ExhibitionDbBackend = {
  async listPublicProjects(): Promise<ProjectWithRatings[]> {
    const projectRows = db
      .prepare('SELECT * FROM projects WHERE is_visible = 1 ORDER BY excel_row ASC')
      .all() as unknown as ProjectRowDb[];
    const reviewsByCode = getAllActiveReviewsGrouped();

    return projectRows.map((row) =>
      mapProjectRow(row, reviewsByCode.get(row.project_code) ?? [])
    );
  },

  async getPublicProjectDetail(
    codeOrId: string,
    visitorTokens: string[]
  ): Promise<ProjectDetailResponse | null> {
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

    const cleanTokens = normalizeVisitorTokens(visitorTokens);
    const ratingLimitMode = getRatingLimitMode();
    let hasReviewed = false;
    let ratedOtherProjectCode: string | null = null;
    let canRate = false;
    let tapUnlockExpiresAt: string | null = null;

    if (cleanTokens.length > 0) {
      const perProjectFps = cleanTokens.map((t) => hashVisitorFingerprint(resolved, t));
      const globalFps = cleanTokens.map((t) => hashGlobalDeviceFingerprint(t));
      const placeholders = buildPlaceholders(perProjectFps.length);

      const existing = db
        .prepare(
          `SELECT id FROM reviews WHERE project_code = ? AND fingerprint_hash IN (${placeholders}) LIMIT 1`
        )
        .get(resolved, ...perProjectFps);
      hasReviewed = Boolean(existing);

      if (!hasReviewed && ratingLimitMode === 'global') {
        const globalPlaceholders = buildPlaceholders(globalFps.length);
        const otherRow = db
          .prepare(
            `SELECT project_code FROM reviews WHERE device_fingerprint_hash <> '' AND device_fingerprint_hash IN (${globalPlaceholders}) LIMIT 1`
          )
          .get(...globalFps) as { project_code: string } | undefined;
        if (otherRow) {
          ratedOtherProjectCode = otherRow.project_code;
        }
      }

      const activeUnlock = getActiveTapUnlock(resolved, perProjectFps);
      if (activeUnlock) {
        tapUnlockExpiresAt = activeUnlock.expires_at;
      }
      canRate = Boolean(activeUnlock) && !hasReviewed && !ratedOtherProjectCode;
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
      ratedOtherProjectCode,
      ratingLimitMode,
      canRate,
      tapUnlockExpiresAt,
    };
  },

  async unlockProjectViaTap(params) {
    const cleanTokens = normalizeVisitorTokens(params.visitorTokens);
    if (cleanTokens.length === 0) {
      return { ok: false, status: 400, error: 'Invalid visitor session identifier.' };
    }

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
        error: 'Invalid booth token. Please tap the NFC card or scan the QR code at this game booth.',
      };
    }

    const accessMethod = params.method === 'qr' ? 'qr' : 'nfc';
    const perProjectFps = cleanTokens.map((t) => hashVisitorFingerprint(resolved, t));
    const now = Date.now();
    const unlockedAt = new Date(now).toISOString();
    const expiresAt = new Date(now + NFC_UNLOCK_DURATION_MS).toISOString();

    const unlockStmt = db.prepare(
      `INSERT INTO nfc_unlocks (project_code, fingerprint_hash, unlocked_at, expires_at, unlock_method)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(project_code, fingerprint_hash)
       DO UPDATE SET unlocked_at = excluded.unlocked_at,
                     expires_at = excluded.expires_at,
                     unlock_method = excluded.unlock_method`
    );
    for (const fp of perProjectFps) {
      unlockStmt.run(resolved, fp, unlockedAt, expiresAt, accessMethod);
    }

    const placeholders = buildPlaceholders(perProjectFps.length);
    const recentLog = db
      .prepare(
        `SELECT created_at
         FROM booth_access_logs
         WHERE project_code = ? AND fingerprint_hash IN (${placeholders}) AND access_method = ?
         ORDER BY id DESC
         LIMIT 1`
      )
      .get(resolved, ...perProjectFps, accessMethod) as { created_at: string } | undefined;

    const lastTs = recentLog ? Date.parse(recentLog.created_at) : 0;
    const isDuplicateBurst = Number.isFinite(lastTs) && now - lastTs < 15_000;

    if (!isDuplicateBurst) {
      db.prepare(
        `INSERT INTO booth_access_logs (project_code, access_method, fingerprint_hash, ip_address, user_agent, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        resolved,
        accessMethod,
        perProjectFps[0],
        params.ipAddress ?? '',
        params.userAgent ?? '',
        unlockedAt
      );

      if (accessMethod === 'qr') {
        db.prepare(
          'UPDATE projects SET qr_scan_count = COALESCE(qr_scan_count, 0) + 1 WHERE project_code = ?'
        ).run(resolved);
      } else {
        db.prepare(
          'UPDATE projects SET nfc_tap_count = COALESCE(nfc_tap_count, 0) + 1 WHERE project_code = ?'
        ).run(resolved);
      }
    }

    const detail = await this.getPublicProjectDetail(resolved, cleanTokens);
    if (!detail) {
      return { ok: false, status: 500, error: 'Failed to load unlocked project.' };
    }
    return { ok: true, detail };
  },

  async createProjectReview(params) {
    const cleanTokens = normalizeVisitorTokens(params.visitorTokens);
    if (cleanTokens.length === 0) {
      return { ok: false, status: 400, error: 'Invalid visitor session identifier.' };
    }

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

    const perProjectFps = cleanTokens.map((t) => hashVisitorFingerprint(resolved, t));
    const globalFps = cleanTokens.map((t) => hashGlobalDeviceFingerprint(t));
    const placeholders = buildPlaceholders(perProjectFps.length);

    const existing = db
      .prepare(
        `SELECT id FROM reviews WHERE project_code = ? AND fingerprint_hash IN (${placeholders}) LIMIT 1`
      )
      .get(resolved, ...perProjectFps) as { id: number } | undefined;

    if (existing) {
      return {
        ok: false,
        status: 409,
        error: 'A rating from this device has already been recorded for this project.',
      };
    }

    const ratingLimitMode = getRatingLimitMode();
    if (ratingLimitMode === 'global') {
      const globalPlaceholders = buildPlaceholders(globalFps.length);
      const otherRow = db
        .prepare(
          `SELECT project_code FROM reviews WHERE device_fingerprint_hash <> '' AND device_fingerprint_hash IN (${globalPlaceholders}) LIMIT 1`
        )
        .get(...globalFps) as { project_code: string } | undefined;
      if (otherRow) {
        return {
          ok: false,
          status: 409,
          error: `This device has already submitted its 1 exhibition rating (for ${otherRow.project_code}). Only 1 rating per device is allowed.`,
        };
      }
    }

    const activeUnlock = getActiveTapUnlock(resolved, perProjectFps);
    if (!activeUnlock) {
      return {
        ok: false,
        status: 403,
        error: 'Rating is locked. Please tap the NFC card or scan the QR code at this game booth to unlock rating.',
      };
    }

    const nowIso = new Date().toISOString();
    try {
      db.prepare(
        `INSERT INTO reviews (
          project_code, visitor_name, rating, comment, fingerprint_hash, device_fingerprint_hash, ip_address, user_agent, is_hidden, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      ).run(
        resolved,
        params.visitorName,
        params.rating,
        params.comment,
        perProjectFps[0],
        globalFps[0],
        params.ipAddress ?? '',
        params.userAgent ?? '',
        nowIso
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE') || msg.includes('CONSTRAINT')) {
        return {
          ok: false,
          status: 409,
          error: 'A rating from this device has already been recorded for this project.',
        };
      }
      throw err;
    }

    const detail = await this.getPublicProjectDetail(resolved, cleanTokens);
    if (!detail) {
      return { ok: false, status: 500, error: 'Failed to reload updated project detail.' };
    }

    return { ok: true, detail };
  },

  async getAdminAuthStatus() {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      return { configured: true, source: 'env' as const };
    }
    const claimed = db
      .prepare("SELECT value FROM admin_config WHERE key = 'admin_password_hash'")
      .get() as { value: string } | undefined;
    if (claimed?.value) {
      return { configured: true, source: 'claimed' as const };
    }
    return { configured: false, source: 'unclaimed' as const };
  },

  async claimInitialAdminPassword(password: string) {
    const status = await this.getAdminAuthStatus();
    if (status.configured) return false;
    const hashed = hashScryptPassword(password);
    const result = db
      .prepare("INSERT OR IGNORE INTO admin_config (key, value) VALUES ('admin_password_hash', ?)")
      .run(hashed);
    return result.changes > 0;
  },

  async verifyAdminPassword(password: string) {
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
  },

  async getAdminOverview(): Promise<AdminOverviewResponse> {
    const projectRows = db
      .prepare('SELECT * FROM projects ORDER BY excel_row ASC')
      .all() as unknown as ProjectRowDb[];

    const reviewsByCode = getAllActiveReviewsGrouped();
    const projects: AdminProjectItem[] = projectRows.map((row) => ({
      ...mapProjectRow(row, reviewsByCode.get(row.project_code) ?? []),
      nfcTapToken: row.nfc_tap_token,
      nfcTapCount: Number(row.nfc_tap_count ?? 0),
      qrScanCount: Number(row.qr_scan_count ?? 0),
    }));

    const titleByCode = new Map<string, string>();
    for (const p of projects) {
      titleByCode.set(p.projectCode, p.title);
    }

    const allReviewRows = db
      .prepare(
        `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at, device_fingerprint_hash, ip_address, user_agent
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
      ipAddress: r.ip_address ?? '',
      userAgent: r.user_agent ?? '',
      deviceHash: r.device_fingerprint_hash ? r.device_fingerprint_hash.slice(0, 12) : '',
    }));

    const ratingLimitMode = getRatingLimitMode();

    return {
      projects,
      reviews,
      ratingLimitMode,
      stats: {
        totalProjects: projects.length,
        visibleProjects: projects.filter((p) => p.isVisible).length,
        totalReviews: reviews.length,
        hiddenReviews: reviews.filter((r) => r.isHidden).length,
        totalNfcTaps: projects.reduce((sum, p) => sum + p.nfcTapCount, 0),
        totalQrScans: projects.reduce((sum, p) => sum + p.qrScanCount, 0),
      },
    };
  },

  async setAdminRatingLimitMode(mode: RatingLimitMode) {
    const normalized: RatingLimitMode = mode === 'per_booth' ? 'per_booth' : 'global';
    db.prepare(
      `INSERT INTO admin_config (key, value)
       VALUES ('rating_limit_mode', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    ).run(normalized);
  },

  async rotateProjectTapToken(code: string) {
    const resolved = resolveProjectCode(code);
    if (!resolved) return false;
    const nextToken = generateNfcTapToken();
    const res = db
      .prepare('UPDATE projects SET nfc_tap_token = ? WHERE project_code = ?')
      .run(nextToken, resolved);
    return res.changes > 0;
  },

  async updateProjectAdminFlags(code: string, updates) {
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
  },

  async moderateReviewVisibility(reviewId: number, isHidden: boolean) {
    const res = db
      .prepare('UPDATE reviews SET is_hidden = ? WHERE id = ?')
      .run(isHidden ? 1 : 0, reviewId);
    return res.changes > 0;
  },

  async deleteReviewById(reviewId: number) {
    const res = db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
    return res.changes > 0;
  },

  async resetAllReviews() {
    const res = db.prepare('DELETE FROM reviews').run();
    return Number(res.changes ?? 0);
  },
};
