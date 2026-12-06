import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DatabaseConfigError,
  claimInitialAdminPassword,
  createProjectReview,
  deleteReviewById,
  getAdminAuthStatus,
  getAdminOverview,
  getPublicProjectDetail,
  issueAdminToken,
  listPublicProjects,
  moderateReviewVisibility,
  resetAllReviews,
  rotateProjectTapToken,
  setAdminRatingLimitMode,
  unlockProjectViaTap,
  updateProjectAdminFlags,
  verifyAdminPassword,
  verifyAdminToken,
} from './db.ts';

const DEVICE_COOKIE_NAME = 'sanyo_device_id';

function parseCookieValue(req: Request, name: string): string | null {
  const cookieHeader = req.header('cookie');
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const k = part.slice(0, eqIdx).trim();
    if (k === name) {
      const rawVal = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

function isValidDeviceToken(value: string | null | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length >= 8 && trimmed.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(trimmed);
}

function resolveVisitorTokens(
  req: Request,
  res: Response,
  bodyToken?: unknown,
  issueIfMissing = false
): string[] {
  const cookieToken = parseCookieValue(req, DEVICE_COOKIE_NAME);
  const headerToken = req.header('x-visitor-token');
  const payloadToken = typeof bodyToken === 'string' ? bodyToken : undefined;

  const validCookie = isValidDeviceToken(cookieToken) ? cookieToken.trim() : null;
  const validHeader = isValidDeviceToken(headerToken) ? headerToken.trim() : null;
  const validPayload = isValidDeviceToken(payloadToken) ? payloadToken.trim() : null;

  let activeCookie = validCookie;
  if (!activeCookie && (validHeader || validPayload || issueIfMissing)) {
    activeCookie = validHeader || validPayload || crypto.randomBytes(16).toString('hex');
    const isHttps = req.secure || req.header('x-forwarded-proto') === 'https';
    const cookieParts = [
      `${DEVICE_COOKIE_NAME}=${encodeURIComponent(activeCookie)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      'Max-Age=31536000',
    ];
    if (isHttps) {
      cookieParts.push('Secure');
    }
    res.setHeader('Set-Cookie', cookieParts.join('; '));
  }

  const tokens = new Set<string>();
  if (activeCookie) tokens.add(activeCookie);
  if (validHeader) tokens.add(validHeader);
  if (validPayload) tokens.add(validPayload);
  return Array.from(tokens);
}

function sanitizeClientIp(raw: string | null | undefined): string {
  if (!raw) return '';
  let candidate = raw.split(',')[0]?.trim() ?? '';
  if (!candidate) return '';
  if (candidate.startsWith('::ffff:')) {
    candidate = candidate.slice(7);
  }
  if (candidate.startsWith('[')) {
    const closeIdx = candidate.indexOf(']');
    if (closeIdx > 1) {
      candidate = candidate.slice(1, closeIdx);
    }
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.split(':')[0] ?? candidate;
  }
  const cleaned = candidate.replace(/[^a-fA-F0-9:.]/g, '').slice(0, 64);
  return /^[a-fA-F0-9:.]{3,64}$/.test(cleaned) ? cleaned : '';
}

function sanitizeUserAgent(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/[\r\n\t\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 256);
}

function extractClientMetadata(req: Request): { ipAddress: string; userAgent: string } {
  const ipCandidates = [
    req.header('x-vercel-forwarded-for'),
    req.header('x-real-ip'),
    req.header('cf-connecting-ip'),
    req.header('x-forwarded-for'),
    req.ip,
    req.socket?.remoteAddress,
  ];
  let ipAddress = '';
  for (const candidate of ipCandidates) {
    const parsed = sanitizeClientIp(candidate);
    if (parsed) {
      ipAddress = parsed;
      break;
    }
  }
  const userAgent = sanitizeUserAgent(req.header('user-agent'));
  return { ipAddress, userAgent };
}

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !verifyAdminToken(match[1].trim())) {
    res.status(401).json({ error: 'Unauthorized. Please sign in to the admin console.' });
    return;
  }
  next();
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const dbDriver =
      process.env.DATABASE_URL_POOLED?.trim() ||
      process.env.POSTGRES_URL?.trim() ||
      process.env.DATABASE_URL?.trim()
        ? 'postgres'
        : process.env.VERCEL
          ? 'unconfigured'
          : 'sqlite';
    res.json({ ok: true, db: dbDriver });
  });

  app.get(
    '/api/projects',
    asyncHandler(async (req: Request, res: Response) => {
      const projects = await listPublicProjects();
      const search =
        typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const featured = req.query.featured === 'true';

      const filtered = projects.filter((p) => {
        if (featured && !p.isFeatured) return false;
        if (category && category !== 'All' && p.category !== category) return false;
        if (search) {
          const haystack = [
            p.projectCode,
            p.title,
            p.picName,
            p.nimPic,
            p.nimMember1 ?? '',
            p.nimMember2 ?? '',
            p.description,
            p.category,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      });

      res.json({ projects: filtered });
    })
  );

  app.get(
    '/api/projects/:code',
    asyncHandler(async (req: Request, res: Response) => {
      const code = String(req.params.code ?? '');
      const visitorTokens = resolveVisitorTokens(req, res, undefined, false);
      const detail = await getPublicProjectDetail(code, visitorTokens);
      if (!detail) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json(detail);
    })
  );

  app.post(
    '/api/projects/:code/unlock',
    asyncHandler(async (req: Request, res: Response) => {
      const code = String(req.params.code ?? '');
      const body = req.body as { tapToken?: unknown; visitorToken?: unknown; method?: unknown };
      const visitorTokens = resolveVisitorTokens(req, res, body.visitorToken, true);
      if (visitorTokens.length === 0) {
        res.status(400).json({ error: 'Invalid visitor session identifier.' });
        return;
      }

      const tapToken = typeof body.tapToken === 'string' ? body.tapToken.trim() : '';
      if (!tapToken || tapToken.length > 128) {
        res.status(400).json({ error: 'Invalid booth token.' });
        return;
      }

      const method = body.method === 'qr' ? 'qr' : 'nfc';
      const { ipAddress, userAgent } = extractClientMetadata(req);

      const result = await unlockProjectViaTap({
        codeOrId: code,
        tapToken,
        visitorTokens,
        method,
        ipAddress,
        userAgent,
      });

      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json(result.detail);
    })
  );

  app.post(
    '/api/projects/:code/reviews',
    asyncHandler(async (req: Request, res: Response) => {
      const code = String(req.params.code ?? '');
      const body = req.body as {
        visitorName?: unknown;
        rating?: unknown;
        comment?: unknown;
        visitorToken?: unknown;
      };

      const visitorTokens = resolveVisitorTokens(req, res, body.visitorToken, true);
      if (visitorTokens.length === 0) {
        res.status(400).json({ error: 'Invalid visitor session identifier.' });
        return;
      }

      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
        return;
      }

      const rawName = typeof body.visitorName === 'string' ? body.visitorName.trim() : '';
      const visitorName = rawName || 'Exhibition Visitor';
      if (visitorName.length > 60) {
        res.status(400).json({ error: 'Visitor name must be 60 characters or fewer.' });
        return;
      }

      const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
      if (comment.length > 1500) {
        res.status(400).json({ error: 'Feedback must be 1500 characters or fewer.' });
        return;
      }

      const { ipAddress, userAgent } = extractClientMetadata(req);

      const result = await createProjectReview({
        codeOrId: code,
        visitorName,
        rating,
        comment,
        visitorTokens,
        ipAddress,
        userAgent,
      });

      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.status(201).json(result.detail);
    })
  );

  /* ---------------- Admin API ---------------- */

  app.get(
    '/api/admin/status',
    asyncHandler(async (_req: Request, res: Response) => {
      res.json(await getAdminAuthStatus());
    })
  );

  app.post(
    '/api/admin/setup',
    asyncHandler(async (req: Request, res: Response) => {
      const body = req.body as { password?: unknown };
      const password = typeof body.password === 'string' ? body.password.trim() : '';
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Admin password must be between 6 and 128 characters.' });
        return;
      }

      const claimed = await claimInitialAdminPassword(password);
      if (!claimed) {
        res.status(409).json({ error: 'Admin passcode is already configured.' });
        return;
      }

      res.status(201).json({ token: issueAdminToken() });
    })
  );

  app.post(
    '/api/admin/login',
    asyncHandler(async (req: Request, res: Response) => {
      const status = await getAdminAuthStatus();
      if (!status.configured) {
        res.status(409).json({ error: 'Admin password has not been initialized yet.' });
        return;
      }

      const body = req.body as { password?: unknown };
      const password = typeof body.password === 'string' ? body.password : '';
      if (!password || !(await verifyAdminPassword(password))) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }

      res.json({ token: issueAdminToken() });
    })
  );

  app.get(
    '/api/admin/overview',
    requireAdminAuth,
    asyncHandler(async (_req: Request, res: Response) => {
      res.json(await getAdminOverview());
    })
  );

  app.patch(
    '/api/admin/settings',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const body = req.body as { ratingLimitMode?: unknown };
      if (body.ratingLimitMode !== 'global' && body.ratingLimitMode !== 'per_booth') {
        res.status(400).json({ error: 'Invalid ratingLimitMode value.' });
        return;
      }
      await setAdminRatingLimitMode(body.ratingLimitMode);
      res.json(await getAdminOverview());
    })
  );

  app.patch(
    '/api/admin/projects/:code',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const code = String(req.params.code ?? '');
      const body = req.body as { isVisible?: unknown; isFeatured?: unknown };
      const updates: { isVisible?: boolean; isFeatured?: boolean } = {};
      if (typeof body.isVisible === 'boolean') updates.isVisible = body.isVisible;
      if (typeof body.isFeatured === 'boolean') updates.isFeatured = body.isFeatured;

      if (Object.keys(updates).length === 0) {
        res.status(400).json({ error: 'No valid update fields provided.' });
        return;
      }

      const updated = await updateProjectAdminFlags(code, updates);
      if (!updated) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      res.json(await getAdminOverview());
    })
  );

  app.post(
    '/api/admin/projects/:code/rotate-tap',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const code = String(req.params.code ?? '');
      const ok = await rotateProjectTapToken(code);
      if (!ok) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json(await getAdminOverview());
    })
  );

  app.patch(
    '/api/admin/reviews/:id',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const reviewId = Number.parseInt(String(req.params.id ?? ''), 10);
      const body = req.body as { isHidden?: unknown };
      if (!Number.isInteger(reviewId) || reviewId <= 0 || typeof body.isHidden !== 'boolean') {
        res.status(400).json({ error: 'Invalid review moderation request.' });
        return;
      }

      const ok = await moderateReviewVisibility(reviewId, body.isHidden);
      if (!ok) {
        res.status(404).json({ error: 'Review not found.' });
        return;
      }

      res.json(await getAdminOverview());
    })
  );

  app.delete(
    '/api/admin/reviews/:id',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const reviewId = Number.parseInt(String(req.params.id ?? ''), 10);
      if (!Number.isInteger(reviewId) || reviewId <= 0) {
        res.status(400).json({ error: 'Invalid review ID.' });
        return;
      }

      const ok = await deleteReviewById(reviewId);
      if (!ok) {
        res.status(404).json({ error: 'Review not found.' });
        return;
      }

      res.json(await getAdminOverview());
    })
  );

  app.post(
    '/api/admin/reviews/reset',
    requireAdminAuth,
    asyncHandler(async (_req: Request, res: Response) => {
      await resetAllReviews();
      res.json(await getAdminOverview());
    })
  );

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DatabaseConfigError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('API Error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
