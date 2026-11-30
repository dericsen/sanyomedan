import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  claimInitialAdminPassword,
  createProjectReview,
  deleteReviewById,
  getAdminAuthStatus,
  getAdminOverview,
  getPublicProjectDetail,
  issueAdminToken,
  listPublicProjects,
  moderateReviewVisibility,
  rotateProjectTapToken,
  unlockProjectViaTap,
  updateProjectAdminFlags,
  verifyAdminPassword,
  verifyAdminToken,
} from './src/server/db.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '64kb' }));

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !verifyAdminToken(match[1].trim())) {
    res.status(401).json({ error: 'Unauthorized. Please sign in to the admin console.' });
    return;
  }
  next();
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.get('/api/projects', (req: Request, res: Response) => {
  const projects = listPublicProjects();
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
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
});

app.get('/api/projects/:code', (req: Request, res: Response) => {
  const code = String(req.params.code ?? '');
  const visitorToken = req.header('x-visitor-token')?.trim() || null;
  const detail = getPublicProjectDetail(code, visitorToken);
  if (!detail) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/projects/:code/unlock', (req: Request, res: Response) => {
  const code = String(req.params.code ?? '');
  const body = req.body as { tapToken?: unknown; visitorToken?: unknown };
  const visitorToken =
    (req.header('x-visitor-token') ?? (typeof body.visitorToken === 'string' ? body.visitorToken : '')).trim();
  if (!visitorToken || visitorToken.length < 8 || visitorToken.length > 128) {
    res.status(400).json({ error: 'Invalid visitor session identifier.' });
    return;
  }

  const tapToken = typeof body.tapToken === 'string' ? body.tapToken.trim() : '';
  if (!tapToken || tapToken.length > 128) {
    res.status(400).json({ error: 'Invalid NFC booth token.' });
    return;
  }

  const result = unlockProjectViaTap({
    codeOrId: code,
    tapToken,
    visitorToken,
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  res.json(result.detail);
});

app.post('/api/projects/:code/reviews', (req: Request, res: Response) => {
  const code = String(req.params.code ?? '');
  const body = req.body as {
    visitorName?: unknown;
    rating?: unknown;
    comment?: unknown;
    visitorToken?: unknown;
  };

  const visitorToken =
    (req.header('x-visitor-token') ?? (typeof body.visitorToken === 'string' ? body.visitorToken : '')).trim();
  if (!visitorToken || visitorToken.length < 8 || visitorToken.length > 128) {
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

  const result = createProjectReview({
    codeOrId: code,
    visitorName,
    rating,
    comment,
    visitorToken,
  });

  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  res.status(201).json(result.detail);
});

/* ---------------- Admin API ---------------- */

app.get('/api/admin/status', (_req: Request, res: Response) => {
  res.json(getAdminAuthStatus());
});

app.post('/api/admin/setup', (req: Request, res: Response) => {
  const body = req.body as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password.trim() : '';
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Admin password must be between 6 and 128 characters.' });
    return;
  }

  const claimed = claimInitialAdminPassword(password);
  if (!claimed) {
    res.status(409).json({ error: 'Admin passcode is already configured.' });
    return;
  }

  res.status(201).json({ token: issueAdminToken() });
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  const status = getAdminAuthStatus();
  if (!status.configured) {
    res.status(409).json({ error: 'Admin password has not been initialized yet.' });
    return;
  }

  const body = req.body as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password : '';
  if (!password || !verifyAdminPassword(password)) {
    res.status(401).json({ error: 'Invalid admin passcode.' });
    return;
  }

  res.json({ token: issueAdminToken() });
});

app.get('/api/admin/overview', requireAdminAuth, (_req: Request, res: Response) => {
  res.json(getAdminOverview());
});

app.patch('/api/admin/projects/:code', requireAdminAuth, (req: Request, res: Response) => {
  const code = String(req.params.code ?? '');
  const body = req.body as { isVisible?: unknown; isFeatured?: unknown };
  const updates: { isVisible?: boolean; isFeatured?: boolean } = {};
  if (typeof body.isVisible === 'boolean') updates.isVisible = body.isVisible;
  if (typeof body.isFeatured === 'boolean') updates.isFeatured = body.isFeatured;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'No valid update fields provided.' });
    return;
  }

  const updated = updateProjectAdminFlags(code, updates);
  if (!updated) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  res.json(getAdminOverview());
});

app.post('/api/admin/projects/:code/rotate-tap', requireAdminAuth, (req: Request, res: Response) => {
  const code = String(req.params.code ?? '');
  const ok = rotateProjectTapToken(code);
  if (!ok) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  res.json(getAdminOverview());
});

app.patch('/api/admin/reviews/:id', requireAdminAuth, (req: Request, res: Response) => {
  const reviewId = Number.parseInt(String(req.params.id ?? ''), 10);
  const body = req.body as { isHidden?: unknown };
  if (!Number.isInteger(reviewId) || reviewId <= 0 || typeof body.isHidden !== 'boolean') {
    res.status(400).json({ error: 'Invalid review moderation request.' });
    return;
  }

  const ok = moderateReviewVisibility(reviewId, body.isHidden);
  if (!ok) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }

  res.json(getAdminOverview());
});

app.delete('/api/admin/reviews/:id', requireAdminAuth, (req: Request, res: Response) => {
  const reviewId = Number.parseInt(String(req.params.id ?? ''), 10);
  if (!Number.isInteger(reviewId) || reviewId <= 0) {
    res.status(400).json({ error: 'Invalid review ID.' });
    return;
  }

  const ok = deleteReviewById(reviewId);
  if (!ok) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }

  res.json(getAdminOverview());
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sanyo Exhibition server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
