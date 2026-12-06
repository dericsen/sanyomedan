import crypto from 'node:crypto';
import pg from 'pg';
import { INITIAL_EXHIBITION_PROJECTS } from '../data/exhibitionData.ts';

const { Pool } = pg;
type PoolInstance = InstanceType<typeof Pool>;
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

let pool: PoolInstance | null = null;
let initPromise: Promise<void> | null = null;

function getConnectionString(): string {
  const url =
    process.env.DATABASE_URL_POOLED?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error('DATABASE_URL_POOLED, POSTGRES_URL, or DATABASE_URL environment variable is required.');
  }
  return url;
}

function getPool(): PoolInstance {
  if (!pool) {
    const connectionString = getConnectionString();
    const isLocal =
      connectionString.includes('localhost') ||
      connectionString.includes('127.0.0.1') ||
      connectionString.includes('sslmode=disable');

    pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return pool;
}

async function ensureReady(): Promise<PoolInstance> {
  const pgPool = getPool();
  if (!initPromise) {
    initPromise = (async () => {
      await pgPool.query(`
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
          is_visible INTEGER NOT NULL DEFAULT 1,
          nfc_tap_token TEXT NOT NULL DEFAULT ''
        );

        ALTER TABLE projects
          ADD COLUMN IF NOT EXISTS nfc_tap_token TEXT NOT NULL DEFAULT '';

        ALTER TABLE projects
          ADD COLUMN IF NOT EXISTS nfc_tap_count INTEGER NOT NULL DEFAULT 0;

        ALTER TABLE projects
          ADD COLUMN IF NOT EXISTS qr_scan_count INTEGER NOT NULL DEFAULT 0;

        CREATE TABLE IF NOT EXISTS reviews (
          id SERIAL PRIMARY KEY,
          project_code TEXT NOT NULL REFERENCES projects(project_code) ON DELETE CASCADE,
          visitor_name TEXT NOT NULL,
          rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
          comment TEXT NOT NULL,
          fingerprint_hash TEXT NOT NULL,
          is_hidden INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );

        ALTER TABLE reviews
          ADD COLUMN IF NOT EXISTS device_fingerprint_hash TEXT NOT NULL DEFAULT '';

        ALTER TABLE reviews
          ADD COLUMN IF NOT EXISTS ip_address TEXT NOT NULL DEFAULT '';

        ALTER TABLE reviews
          ADD COLUMN IF NOT EXISTS user_agent TEXT NOT NULL DEFAULT '';

        CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_unique_visitor
          ON reviews(project_code, fingerprint_hash);

        CREATE INDEX IF NOT EXISTS idx_reviews_device_fp
          ON reviews(device_fingerprint_hash);

        CREATE TABLE IF NOT EXISTS nfc_unlocks (
          project_code TEXT NOT NULL REFERENCES projects(project_code) ON DELETE CASCADE,
          fingerprint_hash TEXT NOT NULL,
          unlocked_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          unlock_method TEXT NOT NULL DEFAULT 'nfc',
          PRIMARY KEY (project_code, fingerprint_hash)
        );

        ALTER TABLE nfc_unlocks
          ADD COLUMN IF NOT EXISTS unlock_method TEXT NOT NULL DEFAULT 'nfc';

        CREATE TABLE IF NOT EXISTS booth_access_logs (
          id SERIAL PRIMARY KEY,
          project_code TEXT NOT NULL REFERENCES projects(project_code) ON DELETE CASCADE,
          access_method TEXT NOT NULL CHECK (access_method IN ('nfc', 'qr')),
          fingerprint_hash TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        ALTER TABLE booth_access_logs
          ADD COLUMN IF NOT EXISTS ip_address TEXT NOT NULL DEFAULT '';

        ALTER TABLE booth_access_logs
          ADD COLUMN IF NOT EXISTS user_agent TEXT NOT NULL DEFAULT '';

        CREATE INDEX IF NOT EXISTS idx_booth_access_logs_lookup
          ON booth_access_logs(project_code, fingerprint_hash, access_method);

        CREATE TABLE IF NOT EXISTS admin_config (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);

      for (const p of INITIAL_EXHIBITION_PROJECTS) {
        await pgPool.query(
          `INSERT INTO projects (
            project_code, excel_row, excel_id, pic_name, nim_pic,
            nim_member_1, nim_member_2, title, description, raw_link,
            launch_url, category, input_mode, accent_color, artifact_kind,
            cover_image, is_featured, is_visible, nfc_tap_token
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15,
            $16, $17, $18, $19
          )
          ON CONFLICT (project_code) DO UPDATE
            SET raw_link = EXCLUDED.raw_link,
                launch_url = EXCLUDED.launch_url
            WHERE TRIM(projects.raw_link) = '' AND TRIM(EXCLUDED.raw_link) <> ''`,
          [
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
            generateNfcTapToken(),
          ]
        );
      }

      const missingRes = await pgPool.query<{ project_code: string }>(
        "SELECT project_code FROM projects WHERE nfc_tap_token IS NULL OR TRIM(nfc_tap_token) = ''"
      );
      for (const row of missingRes.rows) {
        await pgPool.query(
          'UPDATE projects SET nfc_tap_token = $1 WHERE project_code = $2',
          [generateNfcTapToken(), row.project_code]
        );
      }

      const resetClaim = await pgPool.query<{ key: string }>(
        `INSERT INTO admin_config (key, value)
         VALUES ('migration_reset_ratings_2026_12_02_batch2', $1)
         ON CONFLICT (key) DO NOTHING
         RETURNING key`,
        [new Date().toISOString()]
      );
      if (resetClaim.rows[0]) {
        await pgPool.query('DELETE FROM reviews');
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return pgPool;
}

async function resolveProjectCode(pgPool: PoolInstance, inputCode: string): Promise<string | null> {
  const cleaned = inputCode.trim().toUpperCase();
  if (!cleaned) return null;

  const byCode = await pgPool.query<{ project_code: string }>(
    'SELECT project_code FROM projects WHERE UPPER(project_code) = $1',
    [cleaned]
  );
  if (byCode.rows[0]) return byCode.rows[0].project_code;

  if (/^\d+$/.test(cleaned)) {
    const num = Number.parseInt(cleaned, 10);
    const byId = await pgPool.query<{ project_code: string }>(
      'SELECT project_code FROM projects WHERE excel_id = $1',
      [num]
    );
    if (byId.rows[0]) return byId.rows[0].project_code;
  }

  return null;
}

async function getAllActiveReviewsGrouped(pgPool: PoolInstance): Promise<Map<string, ReviewRowDb[]>> {
  const res = await pgPool.query<ReviewRowDb>(
    `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at
     FROM reviews
     WHERE is_hidden = 0
     ORDER BY id DESC`
  );
  const map = new Map<string, ReviewRowDb[]>();
  for (const r of res.rows) {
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

async function getRatingLimitMode(pgPool: PoolInstance): Promise<RatingLimitMode> {
  const res = await pgPool.query<{ value: string }>(
    "SELECT value FROM admin_config WHERE key = 'rating_limit_mode'"
  );
  return res.rows[0]?.value === 'per_booth' ? 'per_booth' : 'global';
}

async function getActiveTapUnlock(
  pgPool: PoolInstance,
  projectCode: string,
  fingerprintHashes: string[]
): Promise<{ expires_at: string } | null> {
  if (fingerprintHashes.length === 0) return null;
  const res = await pgPool.query<{ expires_at: string }>(
    'SELECT expires_at FROM nfc_unlocks WHERE project_code = $1 AND fingerprint_hash = ANY($2)',
    [projectCode, fingerprintHashes]
  );
  const now = Date.now();
  let bestRow: { expires_at: string } | null = null;
  let bestMs = 0;
  for (const row of res.rows) {
    const expiresMs = Date.parse(row.expires_at);
    if (Number.isFinite(expiresMs) && expiresMs > now && expiresMs > bestMs) {
      bestMs = expiresMs;
      bestRow = row;
    }
  }
  return bestRow;
}

export const postgresBackend: ExhibitionDbBackend = {
  async listPublicProjects(): Promise<ProjectWithRatings[]> {
    const pgPool = await ensureReady();
    const projectRes = await pgPool.query<ProjectRowDb>(
      'SELECT * FROM projects WHERE is_visible = 1 ORDER BY excel_row ASC'
    );
    const reviewsByCode = await getAllActiveReviewsGrouped(pgPool);
    return projectRes.rows.map((row) =>
      mapProjectRow(row, reviewsByCode.get(row.project_code) ?? [])
    );
  },

  async getPublicProjectDetail(
    codeOrId: string,
    visitorTokens: string[]
  ): Promise<ProjectDetailResponse | null> {
    const pgPool = await ensureReady();
    const resolved = await resolveProjectCode(pgPool, codeOrId);
    if (!resolved) return null;

    const projRes = await pgPool.query<ProjectRowDb>(
      'SELECT * FROM projects WHERE project_code = $1 AND is_visible = 1',
      [resolved]
    );
    const row = projRes.rows[0];
    if (!row) return null;

    const revRes = await pgPool.query<ReviewRowDb>(
      `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at
       FROM reviews
       WHERE project_code = $1 AND is_hidden = 0
       ORDER BY id DESC`,
      [resolved]
    );

    const cleanTokens = normalizeVisitorTokens(visitorTokens);
    const ratingLimitMode = await getRatingLimitMode(pgPool);
    let hasReviewed = false;
    let ratedOtherProjectCode: string | null = null;
    let canRate = false;
    let tapUnlockExpiresAt: string | null = null;

    if (cleanTokens.length > 0) {
      const perProjectFps = cleanTokens.map((t) => hashVisitorFingerprint(resolved, t));
      const globalFps = cleanTokens.map((t) => hashGlobalDeviceFingerprint(t));

      const existing = await pgPool.query<{ id: number }>(
        'SELECT id FROM reviews WHERE project_code = $1 AND fingerprint_hash = ANY($2) LIMIT 1',
        [resolved, perProjectFps]
      );
      hasReviewed = Boolean(existing.rows[0]);

      if (!hasReviewed && ratingLimitMode === 'global') {
        const otherRes = await pgPool.query<{ project_code: string }>(
          "SELECT project_code FROM reviews WHERE device_fingerprint_hash <> '' AND device_fingerprint_hash = ANY($1) LIMIT 1",
          [globalFps]
        );
        if (otherRes.rows[0]) {
          ratedOtherProjectCode = otherRes.rows[0].project_code;
        }
      }

      const activeUnlock = await getActiveTapUnlock(pgPool, resolved, perProjectFps);
      if (activeUnlock) {
        tapUnlockExpiresAt = activeUnlock.expires_at;
      }
      canRate = Boolean(activeUnlock) && !hasReviewed && !ratedOtherProjectCode;
    }

    return {
      project: mapProjectRow(row, revRes.rows),
      reviews: revRes.rows.map((r) => ({
        id: Number(r.id),
        projectCode: r.project_code,
        visitorName: r.visitor_name,
        rating: Number(r.rating),
        comment: r.comment,
        isHidden: Number(r.is_hidden) === 1,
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
    const pgPool = await ensureReady();
    const cleanTokens = normalizeVisitorTokens(params.visitorTokens);
    if (cleanTokens.length === 0) {
      return { ok: false, status: 400, error: 'Invalid visitor session identifier.' };
    }

    const resolved = await resolveProjectCode(pgPool, params.codeOrId);
    if (!resolved) {
      return { ok: false, status: 404, error: 'Project not found.' };
    }

    const projRes = await pgPool.query<{ project_code: string; nfc_tap_token: string }>(
      'SELECT project_code, nfc_tap_token FROM projects WHERE project_code = $1 AND is_visible = 1',
      [resolved]
    );
    const projectRow = projRes.rows[0];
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

    for (const fp of perProjectFps) {
      await pgPool.query(
        `INSERT INTO nfc_unlocks (project_code, fingerprint_hash, unlocked_at, expires_at, unlock_method)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (project_code, fingerprint_hash)
         DO UPDATE SET unlocked_at = EXCLUDED.unlocked_at,
                       expires_at = EXCLUDED.expires_at,
                       unlock_method = EXCLUDED.unlock_method`,
        [resolved, fp, unlockedAt, expiresAt, accessMethod]
      );
    }

    const recentLog = await pgPool.query<{ created_at: string }>(
      `SELECT created_at
       FROM booth_access_logs
       WHERE project_code = $1 AND fingerprint_hash = ANY($2) AND access_method = $3
       ORDER BY id DESC
       LIMIT 1`,
      [resolved, perProjectFps, accessMethod]
    );
    const lastTs = recentLog.rows[0] ? Date.parse(recentLog.rows[0].created_at) : 0;
    const isDuplicateBurst = Number.isFinite(lastTs) && now - lastTs < 15_000;

    if (!isDuplicateBurst) {
      await pgPool.query(
        `INSERT INTO booth_access_logs (project_code, access_method, fingerprint_hash, ip_address, user_agent, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          resolved,
          accessMethod,
          perProjectFps[0],
          params.ipAddress ?? '',
          params.userAgent ?? '',
          unlockedAt,
        ]
      );
      if (accessMethod === 'qr') {
        await pgPool.query(
          'UPDATE projects SET qr_scan_count = COALESCE(qr_scan_count, 0) + 1 WHERE project_code = $1',
          [resolved]
        );
      } else {
        await pgPool.query(
          'UPDATE projects SET nfc_tap_count = COALESCE(nfc_tap_count, 0) + 1 WHERE project_code = $1',
          [resolved]
        );
      }
    }

    const detail = await this.getPublicProjectDetail(resolved, cleanTokens);
    if (!detail) {
      return { ok: false, status: 500, error: 'Failed to load unlocked project.' };
    }
    return { ok: true, detail };
  },

  async createProjectReview(params) {
    const pgPool = await ensureReady();
    const cleanTokens = normalizeVisitorTokens(params.visitorTokens);
    if (cleanTokens.length === 0) {
      return { ok: false, status: 400, error: 'Invalid visitor session identifier.' };
    }

    const resolved = await resolveProjectCode(pgPool, params.codeOrId);
    if (!resolved) {
      return { ok: false, status: 404, error: 'Project not found.' };
    }

    const visibleRes = await pgPool.query<{ project_code: string }>(
      'SELECT project_code FROM projects WHERE project_code = $1 AND is_visible = 1',
      [resolved]
    );
    if (!visibleRes.rows[0]) {
      return { ok: false, status: 404, error: 'Project is not publicly visible.' };
    }

    const perProjectFps = cleanTokens.map((t) => hashVisitorFingerprint(resolved, t));
    const globalFps = cleanTokens.map((t) => hashGlobalDeviceFingerprint(t));

    const existingRes = await pgPool.query<{ id: number }>(
      'SELECT id FROM reviews WHERE project_code = $1 AND fingerprint_hash = ANY($2) LIMIT 1',
      [resolved, perProjectFps]
    );
    if (existingRes.rows[0]) {
      return {
        ok: false,
        status: 409,
        error: 'A rating from this device has already been recorded for this project.',
      };
    }

    const ratingLimitMode = await getRatingLimitMode(pgPool);
    if (ratingLimitMode === 'global') {
      const otherRes = await pgPool.query<{ project_code: string }>(
        "SELECT project_code FROM reviews WHERE device_fingerprint_hash <> '' AND device_fingerprint_hash = ANY($1) LIMIT 1",
        [globalFps]
      );
      if (otherRes.rows[0]) {
        return {
          ok: false,
          status: 409,
          error: `This device has already submitted its 1 exhibition rating (for ${otherRes.rows[0].project_code}). Only 1 rating per device is allowed.`,
        };
      }
    }

    const activeUnlock = await getActiveTapUnlock(pgPool, resolved, perProjectFps);
    if (!activeUnlock) {
      return {
        ok: false,
        status: 403,
        error: 'Rating is locked. Please tap the NFC card or scan the QR code at this game booth to unlock rating.',
      };
    }

    const nowIso = new Date().toISOString();
    try {
      await pgPool.query(
        `INSERT INTO reviews (
          project_code, visitor_name, rating, comment, fingerprint_hash, device_fingerprint_hash, ip_address, user_agent, is_hidden, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9)`,
        [
          resolved,
          params.visitorName,
          params.rating,
          params.comment,
          perProjectFps[0],
          globalFps[0],
          params.ipAddress ?? '',
          params.userAgent ?? '',
          nowIso,
        ]
      );
    } catch (err) {
      const pgCode = (err as { code?: string } | null)?.code;
      if (pgCode === '23505') {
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
    const pgPool = await ensureReady();
    const res = await pgPool.query<{ value: string }>(
      "SELECT value FROM admin_config WHERE key = 'admin_password_hash'"
    );
    if (res.rows[0]?.value) {
      return { configured: true, source: 'claimed' as const };
    }
    return { configured: false, source: 'unclaimed' as const };
  },

  async claimInitialAdminPassword(password: string) {
    const status = await this.getAdminAuthStatus();
    if (status.configured) return false;
    const pgPool = await ensureReady();
    const hashed = hashScryptPassword(password);
    const res = await pgPool.query(
      "INSERT INTO admin_config (key, value) VALUES ('admin_password_hash', $1) ON CONFLICT (key) DO NOTHING",
      [hashed]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async verifyAdminPassword(password: string) {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      const a = crypto.createHash('sha256').update(password).digest();
      const b = crypto.createHash('sha256').update(envPass).digest();
      return crypto.timingSafeEqual(a, b);
    }
    const pgPool = await ensureReady();
    const res = await pgPool.query<{ value: string }>(
      "SELECT value FROM admin_config WHERE key = 'admin_password_hash'"
    );
    const row = res.rows[0];
    if (!row) return false;
    return verifyScryptPassword(password, row.value);
  },

  async getAdminOverview(): Promise<AdminOverviewResponse> {
    const pgPool = await ensureReady();
    const projRes = await pgPool.query<ProjectRowDb>(
      'SELECT * FROM projects ORDER BY excel_row ASC'
    );
    const reviewsByCode = await getAllActiveReviewsGrouped(pgPool);
    const projects: AdminProjectItem[] = projRes.rows.map((row) => ({
      ...mapProjectRow(row, reviewsByCode.get(row.project_code) ?? []),
      nfcTapToken: row.nfc_tap_token,
      nfcTapCount: Number(row.nfc_tap_count ?? 0),
      qrScanCount: Number(row.qr_scan_count ?? 0),
    }));

    const titleByCode = new Map<string, string>();
    for (const p of projects) {
      titleByCode.set(p.projectCode, p.title);
    }

    const revRes = await pgPool.query<ReviewRowDb>(
      `SELECT id, project_code, visitor_name, rating, comment, is_hidden, created_at, device_fingerprint_hash, ip_address, user_agent
       FROM reviews
       ORDER BY id DESC`
    );

    const reviews = revRes.rows.map((r) => ({
      id: Number(r.id),
      projectCode: r.project_code,
      projectTitle: titleByCode.get(r.project_code) ?? r.project_code,
      visitorName: r.visitor_name,
      rating: Number(r.rating),
      comment: r.comment,
      isHidden: Number(r.is_hidden) === 1,
      createdAt: r.created_at,
      ipAddress: r.ip_address ?? '',
      userAgent: r.user_agent ?? '',
      deviceHash: r.device_fingerprint_hash ? r.device_fingerprint_hash.slice(0, 12) : '',
    }));

    const ratingLimitMode = await getRatingLimitMode(pgPool);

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
    const pgPool = await ensureReady();
    const normalized: RatingLimitMode = mode === 'per_booth' ? 'per_booth' : 'global';
    await pgPool.query(
      `INSERT INTO admin_config (key, value)
       VALUES ('rating_limit_mode', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [normalized]
    );
  },

  async rotateProjectTapToken(code: string) {
    const pgPool = await ensureReady();
    const resolved = await resolveProjectCode(pgPool, code);
    if (!resolved) return false;
    const res = await pgPool.query(
      'UPDATE projects SET nfc_tap_token = $1 WHERE project_code = $2',
      [generateNfcTapToken(), resolved]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async updateProjectAdminFlags(code: string, updates) {
    const pgPool = await ensureReady();
    const resolved = await resolveProjectCode(pgPool, code);
    if (!resolved) return false;

    const existingRes = await pgPool.query<{ is_visible: number; is_featured: number }>(
      'SELECT is_visible, is_featured FROM projects WHERE project_code = $1',
      [resolved]
    );
    const existing = existingRes.rows[0];
    if (!existing) return false;

    const nextVisible =
      typeof updates.isVisible === 'boolean' ? (updates.isVisible ? 1 : 0) : existing.is_visible;
    const nextFeatured =
      typeof updates.isFeatured === 'boolean' ? (updates.isFeatured ? 1 : 0) : existing.is_featured;

    const res = await pgPool.query(
      'UPDATE projects SET is_visible = $1, is_featured = $2 WHERE project_code = $3',
      [nextVisible, nextFeatured, resolved]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async moderateReviewVisibility(reviewId: number, isHidden: boolean) {
    const pgPool = await ensureReady();
    const res = await pgPool.query('UPDATE reviews SET is_hidden = $1 WHERE id = $2', [
      isHidden ? 1 : 0,
      reviewId,
    ]);
    return (res.rowCount ?? 0) > 0;
  },

  async deleteReviewById(reviewId: number) {
    const pgPool = await ensureReady();
    const res = await pgPool.query('DELETE FROM reviews WHERE id = $1', [reviewId]);
    return (res.rowCount ?? 0) > 0;
  },

  async resetAllReviews() {
    const pgPool = await ensureReady();
    const res = await pgPool.query('DELETE FROM reviews');
    return res.rowCount ?? 0;
  },
};
