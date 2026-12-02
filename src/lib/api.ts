import type {
  AdminOverviewResponse,
  BoothAccessMethod,
  ProjectDetailResponse,
  ProjectWithRatings,
  RatingLimitMode,
} from '../types/exhibition.ts';

const VISITOR_TOKEN_KEY = 'axis_expo_visitor_token_v1';

export function getVisitorToken(): string {
  try {
    let token = window.localStorage.getItem(VISITOR_TOKEN_KEY);
    if (!token || token.length < 16) {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      window.localStorage.setItem(VISITOR_TOKEN_KEY, token);
    }
    return token;
  } catch {
    return 'ephemeral-exhibition-visitor';
  }
}

async function extractApiError(res: Response, fallback: string): Promise<string> {
  try {
    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const body = (await res.json()) as { error?: string };
      if (body.error) return body.error;
    }
  } catch {
    // ignore parse failure
  }
  return `${fallback} (HTTP ${res.status})`;
}

export async function fetchProjects(params?: {
  search?: string;
  category?: string;
  featured?: boolean;
}): Promise<ProjectWithRatings[]> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.category && params.category !== 'All') qs.set('category', params.category);
  if (params?.featured) qs.set('featured', 'true');

  const query = qs.toString();
  const res = await fetch(`/api/projects${query ? `?${query}` : ''}`);
  if (!res.ok) {
    throw new Error(await extractApiError(res, 'Failed to load exhibition projects.'));
  }
  const data = (await res.json()) as { projects: ProjectWithRatings[] };
  return data.projects;
}

export async function fetchProjectDetail(code: string): Promise<ProjectDetailResponse> {
  const token = getVisitorToken();
  const res = await fetch(`/api/projects/${encodeURIComponent(code)}`, {
    credentials: 'same-origin',
    headers: {
      'x-visitor-token': token,
    },
  });
  if (res.status === 404) {
    throw new Error('PROJECT_NOT_FOUND');
  }
  if (!res.ok) {
    throw new Error(await extractApiError(res, 'Failed to load project details.'));
  }
  return (await res.json()) as ProjectDetailResponse;
}

export async function unlockProjectWithNfcTap(
  code: string,
  tapToken: string,
  method: BoothAccessMethod = 'nfc'
): Promise<ProjectDetailResponse> {
  const token = getVisitorToken();
  const res = await fetch(`/api/projects/${encodeURIComponent(code)}/unlock`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'x-visitor-token': token,
    },
    body: JSON.stringify({
      tapToken,
      visitorToken: token,
      method,
    }),
  });
  const data = (await res.json()) as ProjectDetailResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to verify booth token.');
  }
  return data;
}

export async function submitProjectReview(
  code: string,
  payload: { visitorName: string; rating: number; comment: string }
): Promise<ProjectDetailResponse> {
  const token = getVisitorToken();
  const res = await fetch(`/api/projects/${encodeURIComponent(code)}/reviews`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'x-visitor-token': token,
    },
    body: JSON.stringify({
      ...payload,
      visitorToken: token,
    }),
  });
  const data = (await res.json()) as ProjectDetailResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Could not submit your review.');
  }
  return data;
}

/* ---------------- Admin API Helpers (In-Memory Token Only) ---------------- */

export async function fetchAdminStatus(): Promise<{
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
}> {
  const res = await fetch('/api/admin/status');
  if (!res.ok) {
    throw new Error(await extractApiError(res, 'Failed to check admin status.'));
  }
  return (await res.json()) as {
    configured: boolean;
    source: 'env' | 'claimed' | 'unclaimed';
  };
}

export async function setupAdminPassword(password: string): Promise<string> {
  const res = await fetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json()) as { token?: string; error?: string };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Failed to initialize admin passcode.');
  }
  return data.token;
}

export async function loginAdmin(password: string): Promise<string> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = (await res.json()) as { token?: string; error?: string };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Invalid admin passcode.');
  }
  return data.token;
}

export async function fetchAdminOverview(token: string): Promise<AdminOverviewResponse> {
  const res = await fetch('/api/admin/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('ADMIN_UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to load admin overview.');
  return (await res.json()) as AdminOverviewResponse;
}

export async function updateAdminProject(
  token: string,
  code: string,
  updates: { isVisible?: boolean; isFeatured?: boolean }
): Promise<AdminOverviewResponse> {
  const res = await fetch(`/api/admin/projects/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(updates),
  });
  if (res.status === 401) throw new Error('ADMIN_UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to update project settings.');
  return (await res.json()) as AdminOverviewResponse;
}

export async function rotateAdminProjectTapToken(
  token: string,
  code: string
): Promise<AdminOverviewResponse> {
  const res = await fetch(`/api/admin/projects/${encodeURIComponent(code)}/rotate-tap`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) throw new Error('ADMIN_UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to regenerate NFC booth token.');
  return (await res.json()) as AdminOverviewResponse;
}

export async function moderateAdminReview(
  token: string,
  reviewId: number,
  isHidden: boolean
): Promise<AdminOverviewResponse> {
  const res = await fetch(`/api/admin/reviews/${reviewId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ isHidden }),
  });
  if (res.status === 401) throw new Error('ADMIN_UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to update review visibility.');
  return (await res.json()) as AdminOverviewResponse;
}

export async function updateAdminSettings(
  token: string,
  settings: { ratingLimitMode: RatingLimitMode }
): Promise<AdminOverviewResponse> {
  const res = await fetch('/api/admin/settings', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(settings),
  });
  if (res.status === 401) throw new Error('ADMIN_UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to update exhibition settings.');
  return (await res.json()) as AdminOverviewResponse;
}

export async function deleteAdminReview(
  token: string,
  reviewId: number
): Promise<AdminOverviewResponse> {
  const res = await fetch(`/api/admin/reviews/${reviewId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('ADMIN_UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to delete review.');
  return (await res.json()) as AdminOverviewResponse;
}

export async function resetAllAdminReviews(token: string): Promise<AdminOverviewResponse> {
  const res = await fetch('/api/admin/reviews/reset', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('ADMIN_UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to reset all ratings.');
  return (await res.json()) as AdminOverviewResponse;
}
