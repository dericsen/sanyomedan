/**
 * API client, visitor token storage, safe DOM builders, and SVG icons
 * for the pure HTML/CSS/JS + PHP/MySQL version of Sanyo Exhibition.
 */

export const EXHIBITION_CATEGORIES = [
  'Action & Arena',
  'Stealth & Survival',
  'Simulation & Multitasking',
  'Puzzle & Logic',
  'Typing & Reflex',
  'Voice & Motion Control',
];

const VISITOR_TOKEN_STORAGE_KEY = 'axis_expo_visitor_token_v1';

/**
 * Resolves the PHP API endpoint cleanly regardless of whether the site runs
 * from root (/) or from a subfolder (/tugas/).
 */
export function buildApiUrl(route, queryParams = {}) {
  const cleanRoute = '/' + String(route || '').replace(/^\/+/, '');
  const params = new URLSearchParams();
  params.set('route', cleanRoute);
  Object.entries(queryParams).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v) !== '') {
      params.set(k, String(v));
    }
  });
  return `api/index.php?${params.toString()}`;
}

export function getAppBaseDirUrl() {
  const path = window.location.pathname || '/';
  const dir = path.replace(/\/(index\.html|project\.html|admin\.html|admin)?$/i, '').replace(/\/+$/, '');
  return `${window.location.origin}${dir}`;
}

export function normalizeSafeLaunchUrl(rawLink) {
  const trimmed = String(rawLink || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getVisitorToken() {
  try {
    let existing = window.localStorage.getItem(VISITOR_TOKEN_STORAGE_KEY);
    if (!existing || existing.length < 12) {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      existing = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      window.localStorage.setItem(VISITOR_TOKEN_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return 'visitor-session-fallback-token';
  }
}

async function parseJsonSafe(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchProjects() {
  const res = await fetch(buildApiUrl('/projects'), {
    credentials: 'include',
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to load exhibition projects.');
  }
  return (data && data.projects) || [];
}

export async function fetchProjectDetail(projectCode) {
  const token = getVisitorToken();
  const res = await fetch(buildApiUrl(`/projects/${encodeURIComponent(projectCode)}`), {
    credentials: 'include',
    headers: {
      'X-Visitor-Token': token,
    },
  });
  if (res.status === 404) {
    throw new Error('PROJECT_NOT_FOUND');
  }
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to load project detail.');
  }
  return data;
}

export async function unlockProjectWithNfcTap(projectCode, tapToken, method = 'nfc') {
  const visitorToken = getVisitorToken();
  const res = await fetch(buildApiUrl(`/projects/${encodeURIComponent(projectCode)}/unlock`), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Visitor-Token': visitorToken,
    },
    body: JSON.stringify({ tapToken, visitorToken, method }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Invalid NFC tap or QR pass.');
  }
  return data;
}

export async function submitProjectReview(projectCode, payload) {
  const visitorToken = getVisitorToken();
  const res = await fetch(buildApiUrl(`/projects/${encodeURIComponent(projectCode)}/reviews`), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Visitor-Token': visitorToken,
    },
    body: JSON.stringify({ ...payload, visitorToken }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to submit rating and feedback.');
  }
  return data;
}

export async function fetchAdminStatus() {
  const res = await fetch(buildApiUrl('/admin/status'), {
    credentials: 'include',
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Unable to verify admin configuration.');
  }
  return data;
}

export async function setupAdminPassword(password) {
  const res = await fetch(buildApiUrl('/admin/setup'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to initialize admin passcode.');
  }
  return data.token;
}

export async function loginAdmin(password) {
  const res = await fetch(buildApiUrl('/admin/login'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Invalid admin passcode.');
  }
  return data.token;
}

export async function fetchAdminOverview(adminToken) {
  const res = await fetch(buildApiUrl('/admin/overview'), {
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
  if (res.status === 401) {
    throw new Error('ADMIN_UNAUTHORIZED');
  }
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to load admin overview.');
  }
  return data;
}

export async function createAdminProject(adminToken, payload) {
  const res = await fetch(buildApiUrl('/admin/projects'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to add new product / project.');
  }
  return data;
}

export async function updateAdminProject(adminToken, code, updates) {
  const res = await fetch(buildApiUrl(`/admin/projects/${encodeURIComponent(code)}`), {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(updates),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to update project.');
  }
  return data;
}

export async function updateAdminSettings(adminToken, settings) {
  const res = await fetch(buildApiUrl('/admin/settings'), {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(settings),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to update exhibition settings.');
  }
  return data;
}

export async function rotateAdminProjectTapToken(adminToken, code) {
  const res = await fetch(buildApiUrl(`/admin/projects/${encodeURIComponent(code)}/rotate-tap`), {
    method: 'POST',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to rotate booth tap token.');
  }
  return data;
}

export async function moderateAdminReview(adminToken, reviewId, isHidden) {
  const res = await fetch(buildApiUrl(`/admin/reviews/${reviewId}`), {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ isHidden }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to moderate review.');
  }
  return data;
}

export async function deleteAdminReview(adminToken, reviewId) {
  const res = await fetch(buildApiUrl(`/admin/reviews/${reviewId}`), {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to delete review.');
  }
  return data;
}

export async function resetAllAdminReviews(adminToken) {
  const res = await fetch(buildApiUrl('/admin/reviews/reset'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error((data && data.error) || 'Failed to reset all ratings.');
  }
  return data;
}

/* ---------------- Safe DOM & SVG Builders ---------------- */

export function clearEl(node) {
  while (node && node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === 'object') {
    Object.entries(attrs).forEach(([key, value]) => {
      if (value === undefined || value === null || value === false) return;
      if (key === 'className') {
        node.className = String(value);
      } else if (key === 'text') {
        node.textContent = String(value);
      } else if (key === 'style' && typeof value === 'object') {
        Object.assign(node.style, value);
      } else if (key === 'dataset' && typeof value === 'object') {
        Object.entries(value).forEach(([dk, dv]) => {
          node.dataset[dk] = String(dv);
        });
      } else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (value === true) {
        node.setAttribute(key, '');
      } else {
        node.setAttribute(key, String(value));
      }
    });
  }
  const list = Array.isArray(children) ? children : [children];
  list.forEach((child) => {
    if (child === undefined || child === null || child === false) return;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      node.appendChild(child);
    }
  });
  return node;
}

export function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if (attrs && typeof attrs === 'object') {
    Object.entries(attrs).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        node.setAttribute(k, String(v));
      }
    });
  }
  const list = Array.isArray(children) ? children : [children];
  list.forEach((child) => {
    if (child instanceof Node) {
      node.appendChild(child);
    } else if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    }
  });
  return node;
}

const ICON_PATHS = {
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  arrowUpRight: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  sliders: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  refreshCw: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  gamepad: '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>',
  externalLink: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  alertCircle: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  alertTriangle: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  messageSquare: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  nfc: '<path d="M6 8.32a7.43 7.43 0 0 1 0 7.36"/><path d="M9.46 6.21a11.76 11.76 0 0 1 0 11.58"/><path d="M12.91 4.1a15.91 15.91 0 0 1 .01 15.8"/><path d="M16.37 2a20.16 20.16 0 0 1 0 20"/>',
  qrCode: '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  spreadsheet: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
};

export function icon(name, { size = 16, color = 'currentColor', fill = 'none', className = '' } = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', fill);
  svg.setAttribute('stroke', color);
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);
  svg.style.flexShrink = '0';
  // Static compile-time icon template markup only
  svg.innerHTML = ICON_PATHS[name] || '';
  return svg;
}
