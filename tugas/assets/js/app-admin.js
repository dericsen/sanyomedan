import {
  clearEl,
  createAdminProject,
  deleteAdminReview,
  el,
  EXHIBITION_CATEGORIES,
  fetchAdminOverview,
  fetchAdminStatus,
  getAppBaseDirUrl,
  icon,
  loginAdmin,
  moderateAdminReview,
  resetAllAdminReviews,
  rotateAdminProjectTapToken,
  setupAdminPassword,
  updateAdminProject,
  updateAdminSettings,
} from './api.js';

const dom = {
  main: document.getElementById('admin-main'),
  printSheet: document.getElementById('qr-print-sheet'),
};

// Admin token is held strictly in JS memory (never localStorage/sessionStorage)
const state = {
  token: null,
  authStatus: null,
  password: '',
  confirmPassword: '',
  authError: null,
  authLoading: false,

  overview: null,
  activeTab: 'projects',
  actionError: null,
  actionSuccess: null,
  confirmDeleteId: null,
  nfcBaseUrl: getAppBaseDirUrl(),
  copiedKey: null,
  rotatingCode: null,
  qrModalProject: null,
  showAddProjectModal: false,
  creatingProject: false,
  addProjectError: null,
  newProjectForm: {
    projectCode: '',
    title: '',
    picName: '',
    nimPic: '',
    nimMember1: '',
    nimMember2: '',
    category: EXHIBITION_CATEGORIES[0],
    inputMode: 'Keyboard & Mouse',
    rawLink: '',
    description: '',
    isVisible: true,
    isFeatured: false,
  },
  printingQr: false,
  downloadingQr: false,
  selectedQrCodes: [],
  qrSearch: '',
  projectSearch: '',
  reviewSearch: '',
  reviewProjectFilter: 'ALL',
  savingSetting: false,
  confirmResetReviews: false,
  resettingReviews: false,
  includeEmptyExcelSheets: false,
};

function resetNewProjectForm() {
  state.newProjectForm = {
    projectCode: '',
    title: '',
    picName: '',
    nimPic: '',
    nimMember1: '',
    nimMember2: '',
    category: EXHIBITION_CATEGORIES[0],
    inputMode: 'Keyboard & Mouse',
    rawLink: '',
    description: '',
    isVisible: true,
    isFeatured: false,
  };
}

function openAddProjectModal() {
  state.actionError = null;
  state.actionSuccess = null;
  state.addProjectError = null;
  state.showAddProjectModal = true;
  renderAdmin();
}

const qrDataUrlCache = new Map();

/* ---------------- QR Code Canvas Generator (qrcode-generator CDN) ---------------- */

function generateQrDataUrl(text, size = 420) {
  const key = `${size}:${text}`;
  if (qrDataUrlCache.has(key)) {
    return qrDataUrlCache.get(key);
  }
  if (typeof window.qrcode !== 'function') {
    throw new Error('QR library failed to load. Check internet connection.');
  }
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const quietModules = 2;
  const cell = size / (count + quietModules * 2);
  ctx.fillStyle = '#0B0B0D';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        const x = Math.floor((c + quietModules) * cell);
        const y = Math.floor((r + quietModules) * cell);
        const w = Math.ceil((c + quietModules + 1) * cell) - x;
        const h = Math.ceil((r + quietModules + 1) * cell) - y;
        ctx.fillRect(x, y, w, h);
      }
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  qrDataUrlCache.set(key, dataUrl);
  return dataUrl;
}

async function renderBoothQrPosterCanvas(project, qrUrl) {
  const qrDataUrl = generateQrDataUrl(qrUrl, 520);
  const qrImg = new Image();
  await new Promise((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error('Failed to render QR image.'));
    qrImg.src = qrDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 980;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  ctx.fillStyle = '#FF3B1D';
  ctx.fillRect(48, 52, 96, 8);

  ctx.fillStyle = '#52525B';
  ctx.font = '700 22px monospace';
  ctx.fillText(`SANYO EXHIBITION · ${project.projectCode}`, 48, 96);

  ctx.fillStyle = '#0B0B0D';
  ctx.font = '800 40px sans-serif';
  const words = String(project.title || '').split(/\s+/);
  let line1 = '';
  let line2 = '';
  for (const w of words) {
    const test = line1 ? `${line1} ${w}` : w;
    if (ctx.measureText(test).width <= 660 && !line2) {
      line1 = test;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  ctx.fillText(line1, 48, 152);
  if (line2) {
    ctx.fillText(line2.length > 28 ? `${line2.slice(0, 27)}…` : line2, 48, 198);
  }

  ctx.fillStyle = '#3F3F46';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(`PIC: ${project.picName}  ·  ${project.category}`, 48, line2 ? 242 : 202);

  const qrSize = 520;
  const qrX = (canvas.width - qrSize) / 2;
  const qrY = 278;
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 830);
  ctx.lineTo(canvas.width - 48, 830);
  ctx.stroke();

  ctx.fillStyle = '#0B0B0D';
  ctx.font = '700 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN QR CODE TO RATE THIS BOOTH', canvas.width / 2, 878);

  ctx.fillStyle = '#52525B';
  ctx.font = '500 18px sans-serif';
  ctx.fillText('For phones without NFC — point your camera to open & unlock rating', canvas.width / 2, 916);

  return canvas;
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG blob.'));
    }, 'image/png');
  });
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadBoothQrPosterPng(project, qrUrl) {
  const canvas = await renderBoothQrPosterCanvas(project, qrUrl);
  if (!canvas) return;
  const blob = await canvasToPngBlob(canvas);
  triggerBlobDownload(blob, `Sanyo-QR-${project.projectCode}.png`);
}

async function downloadSelectedBoothQrZip(items) {
  if (items.length === 0) return;
  if (items.length === 1) {
    await downloadBoothQrPosterPng(items[0].project, items[0].qrUrl);
    return;
  }
  if (typeof window.JSZip !== 'function') {
    throw new Error('ZIP library failed to load. Check internet connection.');
  }
  const zip = new window.JSZip();
  for (const item of items) {
    const canvas = await renderBoothQrPosterCanvas(item.project, item.qrUrl);
    if (!canvas) continue;
    const blob = await canvasToPngBlob(canvas);
    zip.file(`Sanyo-QR-${item.project.projectCode}.png`, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(zipBlob, `Sanyo-Exhibition-QR-${items.length}-Booths.zip`);
}

/* ---------------- Multi-Sheet Excel Export (SheetJS XLSX CDN) ---------------- */

function sanitizeExcelSheetName(raw, usedNames) {
  const cleaned = String(raw || '')
    .replace(/[\\/?*[\]:]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^'+|'+$/g, '')
    .trim();

  const base = (cleaned || 'Sheet').slice(0, 31).trim();
  if (!usedNames.has(base)) {
    usedNames.add(base);
    return base;
  }

  let index = 2;
  while (true) {
    const suffix = ` (${index})`;
    const candidate = `${base.slice(0, 31 - suffix.length).trim()}${suffix}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
    index += 1;
  }
}

function formatDateTime(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString('id-ID', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function downloadReviewsExcel(overview, { includeEmptyProjects = false } = {}) {
  const XLSX = window.XLSX;
  if (!XLSX) {
    throw new Error('Excel export library failed to load. Check internet connection.');
  }

  const workbook = XLSX.utils.book_new();
  const usedNames = new Set();

  const summaryName = sanitizeExcelSheetName('Summary', usedNames);
  const allReviewsName = sanitizeExcelSheetName('All Reviews', usedNames);

  const reviewsByCode = new Map();
  for (const rev of overview.reviews) {
    const list = reviewsByCode.get(rev.projectCode) || [];
    list.push(rev);
    reviewsByCode.set(rev.projectCode, list);
  }

  const projectsToSheet = overview.projects.filter(
    (p) => includeEmptyProjects || (reviewsByCode.get(p.projectCode) || []).length > 0
  );

  const sheetNameByCode = new Map();
  for (const project of projectsToSheet) {
    const name = sanitizeExcelSheetName(`${project.projectCode} ${project.title}`, usedNames);
    sheetNameByCode.set(project.projectCode, name);
  }

  // 1. Summary Sheet
  const summaryRows = [
    ['Sanyo Exhibition — Project & Review Summary'],
    [
      'Exported At',
      formatDateTime(new Date().toISOString()),
      'Total Projects',
      overview.stats.totalProjects,
      'Total Reviews',
      overview.stats.totalReviews,
      'Hidden Reviews',
      overview.stats.hiddenReviews,
    ],
    [],
    [
      'Project Code',
      'Game Title',
      'PIC Name',
      'Category',
      'Avg Rating',
      'Active Reviews',
      'Total Reviews (Incl. Hidden)',
      'Hidden Reviews',
      '5 Stars',
      '4 Stars',
      '3 Stars',
      '2 Stars',
      '1 Star',
      'NFC Taps',
      'QR Scans',
      'Detail Sheet',
    ],
  ];

  for (const p of overview.projects) {
    const allForProject = reviewsByCode.get(p.projectCode) || [];
    const hiddenCount = allForProject.filter((r) => r.isHidden).length;
    summaryRows.push([
      p.projectCode,
      p.title,
      p.picName,
      p.category,
      p.avgRating !== null ? p.avgRating : '-',
      p.ratingCount,
      allForProject.length,
      hiddenCount,
      p.distribution[5] || 0,
      p.distribution[4] || 0,
      p.distribution[3] || 0,
      p.distribution[2] || 0,
      p.distribution[1] || 0,
      p.nfcTapCount,
      p.qrScanCount,
      sheetNameByCode.get(p.projectCode) || '(No reviews)',
    ]);
  }

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [
    { wch: 13 }, { wch: 32 }, { wch: 24 }, { wch: 24 }, { wch: 12 }, { wch: 15 },
    { wch: 24 }, { wch: 15 }, { wch: 9 }, { wch: 9 }, { wch: 9 }, { wch: 9 },
    { wch: 9 }, { wch: 11 }, { wch: 11 }, { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(workbook, summarySheet, summaryName);

  // 2. All Reviews Sheet
  const allReviewRows = [
    [
      'No', 'Review ID', 'Project Code', 'Game Title', 'Visitor Name',
      'Rating (1-5)', 'Feedback / Comment', 'Visibility', 'Submitted At',
      'IP Address', 'Device ID', 'User Agent',
    ],
  ];

  if (overview.reviews.length === 0) {
    allReviewRows.push(['-', '-', '-', 'No visitor reviews recorded yet', '-', '-', '-', '-', '-', '-', '-', '-']);
  } else {
    overview.reviews.forEach((rev, index) => {
      allReviewRows.push([
        index + 1,
        rev.id,
        rev.projectCode,
        rev.projectTitle,
        rev.visitorName,
        rev.rating,
        rev.comment || '(Star rating without comment)',
        rev.isHidden ? 'Hidden' : 'Public',
        formatDateTime(rev.createdAt),
        rev.ipAddress || 'Not recorded (legacy)',
        rev.deviceHash || '-',
        rev.userAgent || '-',
      ]);
    });
  }

  const allReviewsSheet = XLSX.utils.aoa_to_sheet(allReviewRows);
  allReviewsSheet['!cols'] = [
    { wch: 6 }, { wch: 11 }, { wch: 13 }, { wch: 30 }, { wch: 22 }, { wch: 13 },
    { wch: 52 }, { wch: 11 }, { wch: 22 }, { wch: 24 }, { wch: 15 }, { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(workbook, allReviewsSheet, allReviewsName);

  // 3. Dedicated Sheet per Project
  for (const project of projectsToSheet) {
    const sheetName = sheetNameByCode.get(project.projectCode);
    const projectReviews = reviewsByCode.get(project.projectCode) || [];
    const rows = [
      ['Project Code', project.projectCode, 'Game Title', project.title],
      ['PIC Name', project.picName, 'Category', project.category],
      ['Average Rating', project.avgRating !== null ? project.avgRating : '-', 'Active Reviews', project.ratingCount, 'NFC Taps', project.nfcTapCount, 'QR Scans', project.qrScanCount],
      [],
      ['No', 'Review ID', 'Visitor Name', 'Rating (1-5)', 'Feedback / Comment', 'Visibility', 'Submitted At', 'IP Address', 'Device ID', 'User Agent'],
    ];

    if (projectReviews.length === 0) {
      rows.push(['-', '-', 'No visitor reviews yet', '-', '-', '-', '-', '-', '-', '-']);
    } else {
      projectReviews.forEach((rev, index) => {
        rows.push([
          index + 1,
          rev.id,
          rev.visitorName,
          rev.rating,
          rev.comment || '(Star rating without comment)',
          rev.isHidden ? 'Hidden' : 'Public',
          formatDateTime(rev.createdAt),
          rev.ipAddress || 'Not recorded (legacy)',
          rev.deviceHash || '-',
          rev.userAgent || '-',
        ]);
      });
    }

    const projectSheet = XLSX.utils.aoa_to_sheet(rows);
    projectSheet['!cols'] = [
      { wch: 15 }, { wch: 14 }, { wch: 24 }, { wch: 26 }, { wch: 52 },
      { wch: 12 }, { wch: 22 }, { wch: 24 }, { wch: 15 }, { wch: 42 },
    ];
    XLSX.utils.book_append_sheet(workbook, projectSheet, sheetName);
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `sanyo-exhibition-reviews-${dateStamp}.xlsx`;
  XLSX.writeFile(workbook, filename);
}

/* ---------------- Booth URL Helpers ---------------- */

function buildNfcUrl(projectCode, tapToken) {
  const cleanBase = state.nfcBaseUrl.trim().replace(/\/+$/, '');
  const pathPart = `project.html?code=${encodeURIComponent(projectCode)}&tap=${encodeURIComponent(tapToken)}`;
  return cleanBase ? `${cleanBase}/${pathPart}` : pathPart;
}

function buildQrUrl(projectCode, tapToken) {
  return `${buildNfcUrl(projectCode, tapToken)}&via=qr`;
}

function createQrPreviewImg(value, label, size = 76) {
  try {
    const src = generateQrDataUrl(value, Math.max(200, size * 3));
    return el('img', {
      src,
      alt: label,
      width: size,
      height: size,
      style: {
        borderRadius: '2px',
        backgroundColor: '#ffffff',
        padding: '4px',
        flexShrink: '0',
        objectFit: 'contain',
        display: 'block',
      },
    });
  } catch {
    return el('div', {
      style: { width: `${size}px`, height: `${size}px`, background: 'rgba(255,255,255,0.1)', flexShrink: '0' },
      'aria-label': label,
    });
  }
}

/* ---------------- Print Sheet & Actions ---------------- */

function handlePrintQrCards(projectsToPrint) {
  if (!projectsToPrint || projectsToPrint.length === 0) return;
  state.actionError = null;
  state.printingQr = true;
  renderAdmin();

  try {
    clearEl(dom.printSheet);
    if (projectsToPrint.length === 1) {
      const p = projectsToPrint[0];
      const qrDataUrl = generateQrDataUrl(buildQrUrl(p.projectCode, p.nfcTapToken), 520);
      dom.printSheet.appendChild(
        el('div', { className: 'print-single-card' }, [
          el('div', { style: { margin: '0 auto 0.75rem', height: '6px', width: '5rem', backgroundColor: '#FF3B1D' } }),
          el('p', { className: 'font-mono-tabular', style: { margin: '0', fontSize: '0.875rem', fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase', color: '#52525B' }, text: `SANYO EXHIBITION · ${p.projectCode}` }),
          el('h2', { style: { margin: '0.5rem 0 0', fontSize: '1.875rem', fontWeight: '800', color: '#0B0B0D' }, text: p.title }),
          el('p', { style: { margin: '0.25rem 0 0', fontSize: '0.875rem', fontWeight: '500', color: '#3F3F46' }, text: `PIC: ${p.picName} · ${p.category}` }),
          el('div', { style: { margin: '1.5rem 0', display: 'flex', justifyContent: 'center' } }, [
            el('img', { src: qrDataUrl, alt: `QR Code ${p.projectCode}`, style: { width: '340px', height: '340px' } }),
          ]),
          el('p', { style: { borderTop: '1px solid #E4E4E7', paddingTop: '1rem', fontSize: '1rem', fontWeight: '700', textTransform: 'uppercase', color: '#0B0B0D' }, text: 'Scan QR Code to Rate This Booth' }),
          el('p', { style: { marginTop: '0.25rem', fontSize: '0.75rem', color: '#52525B' }, text: 'For phones without NFC — open camera & scan to unlock booth rating' }),
        ])
      );
    } else {
      const grid = el('div', { className: 'print-grid' });
      projectsToPrint.forEach((p) => {
        const qrDataUrl = generateQrDataUrl(buildQrUrl(p.projectCode, p.nfcTapToken), 340);
        grid.appendChild(
          el('div', { className: 'print-bulk-card' }, [
            el('img', { src: qrDataUrl, alt: `QR Code ${p.projectCode}`, style: { width: '136px', height: '136px', flexShrink: '0' } }),
            el('div', { style: { minWidth: '0' } }, [
              el('p', { className: 'font-mono-tabular', style: { margin: '0', fontSize: '0.75rem', fontWeight: '700', color: '#FF3B1D' }, text: p.projectCode }),
              el('p', { className: 'line-clamp-2', style: { margin: '0.125rem 0 0', fontSize: '0.875rem', fontWeight: '700', color: '#0B0B0D', lineHeight: '1.3' }, text: p.title }),
              el('p', { className: 'truncate', style: { margin: '0.25rem 0 0', fontSize: '11px', color: '#3F3F46' }, text: `PIC: ${p.picName}` }),
              el('p', { style: { margin: '0.5rem 0 0', fontSize: '10px', fontWeight: '600', textTransform: 'uppercase', color: '#0B0B0D' }, text: 'Scan QR to Rate Booth' }),
            ]),
          ])
        );
      });
      dom.printSheet.appendChild(grid);
    }

    document.body.classList.add('printing-qr-sheet');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  } catch (err) {
    state.actionError = err instanceof Error ? err.message : 'Failed to prepare QR code sheet for printing.';
  } finally {
    state.printingQr = false;
    renderAdmin();
  }
}

async function handleCopyText(key, text) {
  state.actionError = null;
  try {
    await navigator.clipboard.writeText(text);
    state.copiedKey = key;
    renderAdmin();
    window.setTimeout(() => {
      if (state.copiedKey === key) {
        state.copiedKey = null;
        renderAdmin();
      }
    }, 2000);
  } catch {
    state.actionError = 'Clipboard copy was blocked by the browser. Please copy the URL manually.';
    renderAdmin();
  }
}

async function loadAdminStatus() {
  state.authError = null;
  renderAdmin();
  try {
    state.authStatus = await fetchAdminStatus();
  } catch (err) {
    state.authError = err instanceof Error ? err.message : 'Unable to check admin configuration.';
  }
  renderAdmin();
}

async function loadOverview(bearer) {
  try {
    state.overview = await fetchAdminOverview(bearer);
  } catch (err) {
    if (err instanceof Error && err.message === 'ADMIN_UNAUTHORIZED') {
      state.token = null;
      state.overview = null;
    } else {
      state.actionError = err instanceof Error ? err.message : 'Failed to load admin data.';
    }
  }
  renderAdmin();
}

/* ---------------- Renderers ---------------- */

function renderAuthScreen() {
  clearEl(dom.main);

  const card = el('div', { className: 'expo-panel', style: { padding: '2rem' } }, [
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.625rem', color: '#FF3B1D' } }, [
      icon('lock', { size: 20, color: '#FF3B1D' }),
      el('h1', { className: 'font-display', style: { margin: '0', fontSize: '1.5rem', fontWeight: '700', color: '#ffffff' }, text: 'Exhibition Admin' }),
    ]),
  ]);

  if (!state.authStatus) {
    if (state.authError) {
      card.appendChild(
        el('div', { style: { marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' } }, [
          el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#fda4af' }, text: state.authError }),
          el('button', { type: 'button', className: 'btn btn-light btn-sm', style: { width: 'fit-content' }, text: 'Retry', onClick: () => void loadAdminStatus() }),
        ])
      );
    } else {
      card.appendChild(el('p', { style: { marginTop: '1rem', fontSize: '0.875rem', color: '#a3a3a3' }, text: 'Checking authentication status...' }));
    }
  } else if (!state.authStatus.configured) {
    const passInput = el('input', { id: 'setup-pass', type: 'password', required: true, minLength: '6', value: state.password, className: 'input-field is-inset', style: { marginTop: '0.375rem' } });
    passInput.addEventListener('input', (e) => { state.password = e.target.value; });

    const confirmInput = el('input', { id: 'setup-confirm', type: 'password', required: true, minLength: '6', value: state.confirmPassword, className: 'input-field is-inset', style: { marginTop: '0.375rem' } });
    confirmInput.addEventListener('input', (e) => { state.confirmPassword = e.target.value; });

    const form = el('form', {
      style: { marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' },
      onSubmit: async (e) => {
        e.preventDefault();
        state.authError = null;
        if (state.password.length < 6) {
          state.authError = 'Password must be at least 6 characters.';
          renderAdmin();
          return;
        }
        if (state.password !== state.confirmPassword) {
          state.authError = 'Passwords do not match.';
          renderAdmin();
          return;
        }
        state.authLoading = true;
        renderAdmin();
        try {
          const issued = await setupAdminPassword(state.password);
          state.token = issued;
          state.password = '';
          state.confirmPassword = '';
          state.authStatus = { configured: true, source: 'claimed' };
          await loadOverview(issued);
        } catch (err) {
          state.authError = err instanceof Error ? err.message : 'Setup failed.';
        } finally {
          state.authLoading = false;
          renderAdmin();
        }
      },
    }, [
      el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#d4d4d4', lineHeight: '1.6' }, text: 'No admin passcode is configured yet. Create the initial organizer passcode to protect catalog visibility and review moderation.' }),
      el('div', {}, [el('label', { for: 'setup-pass', style: { display: 'block', fontSize: '0.75rem', color: '#d4d4d4' }, text: 'Create Admin Passcode' }), passInput]),
      el('div', {}, [el('label', { for: 'setup-confirm', style: { display: 'block', fontSize: '0.75rem', color: '#d4d4d4' }, text: 'Confirm Passcode' }), confirmInput]),
      state.authError ? el('p', { style: { margin: '0', fontSize: '0.75rem', color: '#fda4af' }, text: state.authError }) : null,
      el('button', { type: 'submit', className: 'btn btn-light btn-md', disabled: state.authLoading, text: state.authLoading ? 'Initializing...' : 'Claim Admin Console' }),
    ]);
    card.appendChild(form);
  } else {
    const passInput = el('input', { id: 'admin-pass', type: 'password', required: true, value: state.password, className: 'input-field is-inset', style: { marginTop: '0.375rem' } });
    passInput.addEventListener('input', (e) => { state.password = e.target.value; });

    const form = el('form', {
      style: { marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' },
      onSubmit: async (e) => {
        e.preventDefault();
        state.authError = null;
        state.authLoading = true;
        renderAdmin();
        try {
          const issued = await loginAdmin(state.password);
          state.token = issued;
          state.password = '';
          await loadOverview(issued);
        } catch (err) {
          state.authError = err instanceof Error ? err.message : 'Sign in failed.';
        } finally {
          state.authLoading = false;
          renderAdmin();
        }
      },
    }, [
      el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#d4d4d4' }, text: 'Sign in with your organizer passcode to manage project visibility and moderate visitor feedback.' }),
      el('div', {}, [el('label', { for: 'admin-pass', style: { display: 'block', fontSize: '0.75rem', color: '#d4d4d4' }, text: 'Admin Passcode' }), passInput]),
      state.authError ? el('p', { style: { margin: '0', fontSize: '0.75rem', color: '#fda4af' }, text: state.authError }) : null,
      el('button', { type: 'submit', className: 'btn btn-light btn-md', disabled: state.authLoading, text: state.authLoading ? 'Signing In...' : 'Sign In to Admin' }),
    ]);
    card.appendChild(form);
  }

  dom.main.appendChild(el('div', { className: 'admin-auth-wrap' }, [card]));
}

function renderProjectsTab(overview) {
  const q = state.projectSearch.trim().toLowerCase();
  const filtered = q
    ? overview.projects.filter((p) =>
        `${p.projectCode} ${p.title} ${p.picName} ${p.nimPic} ${p.nimMember1 || ''} ${p.nimMember2 || ''} ${p.category}`
          .toLowerCase()
          .includes(q)
      )
    : overview.projects;

  const searchInput = el('input', {
    type: 'search',
    value: state.projectSearch,
    placeholder: 'Search projects by code, title, PIC, NIM, or category...',
    'aria-label': 'Search admin projects',
    className: 'input-field is-inset is-sm has-icon',
  });
  searchInput.addEventListener('input', (e) => {
    state.projectSearch = e.target.value;
    renderProjectsListOnly(listWrap, countText, clearBtn, overview);
  });

  const countText = el('span', { text: `Showing ${filtered.length} of ${overview.projects.length} projects` });
  const clearBtn = el('button', {
    type: 'button',
    className: q ? '' : 'hidden',
    style: { color: '#FF3B1D', cursor: 'pointer' },
    text: 'Clear',
    onClick: () => {
      state.projectSearch = '';
      searchInput.value = '';
      renderProjectsListOnly(listWrap, countText, clearBtn, overview);
    },
  });

  const toolbar = el('div', { className: 'expo-panel', style: { padding: '1rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' } }, [
    el('div', { className: 'input-search-wrap', style: { minWidth: '240px', maxWidth: '28rem' } }, [
      icon('search', { size: 14, color: '#737373', className: 'input-search-icon' }),
      searchInput,
    ]),
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' } }, [
      el('div', { className: 'font-mono-tabular', style: { display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.75rem', color: '#a3a3a3' } }, [
        countText,
        clearBtn,
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-accent btn-sm',
        onClick: openAddProjectModal,
      }, [icon('plus', { size: 14 }), 'Tambah Product']),
    ]),
  ]);

  const listWrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } });
  renderProjectsListOnly(listWrap, countText, clearBtn, overview);

  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } }, [toolbar, listWrap]);
}

function renderProjectsListOnly(listWrap, countText, clearBtn, overview) {
  const q = state.projectSearch.trim().toLowerCase();
  const filtered = q
    ? overview.projects.filter((p) =>
        `${p.projectCode} ${p.title} ${p.picName} ${p.nimPic} ${p.nimMember1 || ''} ${p.nimMember2 || ''} ${p.category}`
          .toLowerCase()
          .includes(q)
      )
    : overview.projects;

  countText.textContent = `Showing ${filtered.length} of ${overview.projects.length} projects`;
  clearBtn.classList.toggle('hidden', !q);
  clearEl(listWrap);

  if (filtered.length === 0) {
    listWrap.appendChild(
      el('div', { className: 'expo-panel', style: { padding: '2rem', textAlign: 'center', fontSize: '0.875rem', color: '#a3a3a3' }, text: `No projects match "${state.projectSearch}".` })
    );
    return;
  }

  const toggleFlags = async (code, updates) => {
    state.actionError = null;
    try {
      state.overview = await updateAdminProject(state.token, code, updates);
      renderAdmin();
    } catch (err) {
      state.actionError = err instanceof Error ? err.message : 'Update failed.';
      renderAdmin();
    }
  };

  // Mobile cards
  const mobileWrap = el('div', { className: 'admin-cards-mobile' }, filtered.map((p) =>
    el('div', { className: 'expo-panel', style: { padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' } }, [
      el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '0.75rem' } }, [
        el('div', { style: { minWidth: '0' } }, [
          el('a', { href: `project.html?code=${encodeURIComponent(p.projectCode)}`, className: 'font-mono-tabular', style: { fontSize: '0.75rem', color: '#FF3B1D' }, text: p.projectCode }),
          el('p', { className: 'truncate', style: { margin: '2px 0 0', fontWeight: '600', color: '#ffffff' }, text: p.title }),
          el('p', { className: 'truncate', style: { margin: '0', fontSize: '0.75rem', color: '#a3a3a3' }, text: p.picName }),
        ]),
        el('span', { className: 'font-mono-tabular', style: { fontSize: '0.75rem', color: '#e5e5e5', flexShrink: '0' }, text: p.avgRating !== null ? `${Number(p.avgRating).toFixed(1)} (${p.ratingCount})` : '—' }),
      ]),
      el('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' } }, [
        el('button', {
          type: 'button',
          className: `btn btn-sm ${p.isFeatured ? 'badge-featured' : 'btn-inset'}`,
          style: { minHeight: '42px' },
          onClick: () => void toggleFlags(p.projectCode, { isFeatured: !p.isFeatured }),
        }, [icon('star', { size: 14 }), p.isFeatured ? 'Featured' : 'Standard']),
        el('button', {
          type: 'button',
          className: `btn btn-sm ${p.isVisible ? 'badge-visible' : 'badge-hidden'}`,
          style: { minHeight: '42px' },
          onClick: () => void toggleFlags(p.projectCode, { isVisible: !p.isVisible }),
        }, [icon(p.isVisible ? 'eye' : 'eyeOff', { size: 14 }), p.isVisible ? 'Visible' : 'Hidden']),
      ]),
    ])
  ));

  // Desktop table
  const tableWrap = el('div', { className: 'expo-panel admin-table-desktop' }, [
    el('table', { className: 'data-table' }, [
      el('thead', {}, [
        el('tr', {}, ['Code', 'Game Title', 'PIC', 'Rating', 'Featured', 'Visibility'].map((h) => el('th', { text: h }))),
      ]),
      el('tbody', {}, filtered.map((p) =>
        el('tr', {}, [
          el('td', { className: 'font-mono-tabular', style: { color: '#FF3B1D' } }, [
            el('a', { href: `project.html?code=${encodeURIComponent(p.projectCode)}`, text: p.projectCode }),
          ]),
          el('td', { style: { fontWeight: '500', color: '#ffffff' }, text: p.title }),
          el('td', { style: { color: '#d4d4d4' }, text: p.picName }),
          el('td', { className: 'font-mono-tabular', style: { color: '#e5e5e5' }, text: p.avgRating !== null ? `${Number(p.avgRating).toFixed(1)} (${p.ratingCount})` : '—' }),
          el('td', {}, [
            el('button', {
              type: 'button',
              className: `btn btn-sm ${p.isFeatured ? 'badge-featured' : 'btn-inset'}`,
              style: { minHeight: '32px', padding: '0.375rem 0.75rem' },
              onClick: () => void toggleFlags(p.projectCode, { isFeatured: !p.isFeatured }),
            }, [icon('star', { size: 14 }), p.isFeatured ? 'Featured' : 'Standard']),
          ]),
          el('td', {}, [
            el('button', {
              type: 'button',
              className: `btn btn-sm ${p.isVisible ? 'badge-visible' : 'badge-hidden'}`,
              style: { minHeight: '32px', padding: '0.375rem 0.75rem' },
              onClick: () => void toggleFlags(p.projectCode, { isVisible: !p.isVisible }),
            }, [icon(p.isVisible ? 'eye' : 'eyeOff', { size: 14 }), p.isVisible ? 'Visible' : 'Hidden']),
          ]),
        ])
      )),
    ]),
  ]);

  listWrap.appendChild(mobileWrap);
  listWrap.appendChild(tableWrap);
}

function renderNfcTab(overview) {
  const baseUrlInput = el('input', {
    id: 'nfc-base-url',
    type: 'url',
    value: state.nfcBaseUrl,
    placeholder: 'https://your-exhibition-domain.com',
    className: 'input-field is-inset is-sm font-mono-tabular',
    style: { marginTop: '0.5rem' },
  });
  baseUrlInput.addEventListener('change', (e) => {
    state.nfcBaseUrl = e.target.value;
    renderAdmin();
  });

  const topConfigPanel = el('div', { className: 'expo-panel', style: { padding: '1.25rem', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '1rem' } }, [
    el('div', { style: { flex: '1', minWidth: '260px', maxWidth: '38rem' } }, [
      el('label', { for: 'nfc-base-url', style: { display: 'block', fontSize: '0.75rem', fontWeight: '600', color: '#e5e5e5' }, text: 'Exhibition Domain Base URL (for NFC tags & printable QR posters)' }),
      el('p', { style: { margin: '0.375rem 0 0', fontSize: '0.75rem', color: '#a3a3a3' }, text: 'Visitors with NFC phones use the NFC link (&tap=), while visitors without NFC scan the printed QR code (&via=qr). Both are tracked separately per booth in MySQL.' }),
      baseUrlInput,
    ]),
    el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.625rem', flexShrink: '0' } }, [
      el('button', {
        type: 'button',
        className: 'btn btn-accent btn-sm',
        style: { minHeight: '42px' },
        disabled: state.printingQr,
        onClick: () => handlePrintQrCards(overview.projects),
      }, [icon('printer', { size: 14 }), state.printingQr ? 'Preparing QR Sheet...' : `Print All ${overview.projects.length} QR Cards`]),
      el('button', {
        type: 'button',
        className: 'btn btn-light btn-sm',
        style: { minHeight: '42px' },
        onClick: () => {
          const allLines = [
            'CODE\tTITLE\tNFC_URL\tQR_URL\tNFC_TAPS\tQR_SCANS',
            ...overview.projects.map(
              (p) => `${p.projectCode}\t${p.title}\t${buildNfcUrl(p.projectCode, p.nfcTapToken)}\t${buildQrUrl(p.projectCode, p.nfcTapToken)}\t${p.nfcTapCount}\t${p.qrScanCount}`
            ),
          ].join('\n');
          void handleCopyText('ALL', allLines);
        },
      }, [
        icon(state.copiedKey === 'ALL' ? 'check' : 'copy', { size: 14 }),
        state.copiedKey === 'ALL' ? `Copied All ${overview.projects.length} Links` : `Copy All ${overview.projects.length} Links`,
      ]),
    ]),
  ]);

  const qrSearchInput = el('input', {
    type: 'search',
    value: state.qrSearch,
    placeholder: 'Filter booths by code, title, or PIC...',
    'aria-label': 'Filter booths for QR download',
    className: 'input-field is-inset is-sm has-icon',
  });

  const selectionToolbar = el('div', { className: 'expo-panel', style: { padding: '1rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' } });
  const listWrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.75rem' } });

  const rerenderNfcBody = () => {
    clearEl(selectionToolbar);
    clearEl(listWrap);

    const selectedSet = new Set(state.selectedQrCodes);
    const q = state.qrSearch.trim().toLowerCase();
    const visibleQr = q
      ? overview.projects.filter((p) => `${p.projectCode} ${p.title} ${p.picName} ${p.category}`.toLowerCase().includes(q))
      : overview.projects;
    const selectedProjects = overview.projects.filter((p) => selectedSet.has(p.projectCode));
    const allVisibleSelected = visibleQr.length > 0 && visibleQr.every((p) => selectedSet.has(p.projectCode));

    const leftSelectControls = el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', flex: '1' } }, [
      el('div', { className: 'input-search-wrap', style: { minWidth: '220px', maxWidth: '16rem' } }, [
        icon('search', { size: 14, color: '#737373', className: 'input-search-icon' }),
        qrSearchInput,
      ]),
      el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' } }, [
        el('span', { className: 'font-mono-tabular', style: { color: '#d4d4d4' }, text: `${selectedProjects.length} of ${overview.projects.length} selected` }),
        el('button', {
          type: 'button',
          className: 'btn btn-inset btn-sm',
          style: { minHeight: '32px', padding: '0.375rem 0.625rem' },
          text: 'Select All',
          onClick: () => {
            state.selectedQrCodes = overview.projects.map((p) => p.projectCode);
            rerenderNfcBody();
          },
        }),
        q
          ? el('button', {
              type: 'button',
              className: 'btn btn-inset btn-sm',
              style: { minHeight: '32px', padding: '0.375rem 0.625rem' },
              text: `Select Visible (${visibleQr.length})`,
              onClick: () => {
                const next = new Set(state.selectedQrCodes);
                visibleQr.forEach((p) => next.add(p.projectCode));
                state.selectedQrCodes = Array.from(next);
                rerenderNfcBody();
              },
            })
          : null,
        selectedProjects.length > 0
          ? el('button', {
              type: 'button',
              className: 'btn btn-inset btn-sm',
              style: { minHeight: '32px', padding: '0.375rem 0.625rem', color: '#a3a3a3' },
              text: 'Clear',
              onClick: () => {
                state.selectedQrCodes = [];
                rerenderNfcBody();
              },
            })
          : null,
      ]),
    ]);

    const rightDownloadControls = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem', flexShrink: '0' } }, [
      el('button', {
        type: 'button',
        className: 'btn btn-light btn-sm',
        style: { minHeight: '40px' },
        disabled: selectedProjects.length === 0 || state.downloadingQr,
        onClick: async () => {
          if (selectedProjects.length === 0) return;
          state.actionError = null;
          state.downloadingQr = true;
          rerenderNfcBody();
          try {
            await downloadSelectedBoothQrZip(
              selectedProjects.map((project) => ({ project, qrUrl: buildQrUrl(project.projectCode, project.nfcTapToken) }))
            );
          } catch (err) {
            state.actionError = err instanceof Error ? err.message : 'Failed to generate selected QR downloads.';
            renderAdmin();
          } finally {
            state.downloadingQr = false;
            rerenderNfcBody();
          }
        },
      }, [
        icon('download', { size: 14 }),
        state.downloadingQr
          ? 'Building Download...'
          : selectedProjects.length <= 1
            ? `Download Selected QR (${selectedProjects.length})`
            : `Download Selected QR ZIP (${selectedProjects.length})`,
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-sm',
        style: { minHeight: '40px', border: '1px solid rgba(255,59,29,0.55)', backgroundColor: 'rgba(255,59,29,0.15)', color: '#ffffff' },
        disabled: selectedProjects.length === 0 || state.printingQr,
        onClick: () => handlePrintQrCards(selectedProjects),
      }, [icon('printer', { size: 14, color: '#FF3B1D' }), `Print Selected QR (${selectedProjects.length})`]),
    ]);

    selectionToolbar.appendChild(leftSelectControls);
    selectionToolbar.appendChild(rightDownloadControls);

    const rotateToken = async (code) => {
      state.actionError = null;
      state.rotatingCode = code;
      rerenderNfcBody();
      try {
        state.overview = await rotateAdminProjectTapToken(state.token, code);
        renderAdmin();
      } catch (err) {
        state.actionError = err instanceof Error ? err.message : 'Failed to regenerate booth token.';
        state.rotatingCode = null;
        renderAdmin();
      }
    };

    const toggleSelect = (code) => {
      if (selectedSet.has(code)) {
        state.selectedQrCodes = state.selectedQrCodes.filter((c) => c !== code);
      } else {
        state.selectedQrCodes = [...state.selectedQrCodes, code];
      }
      rerenderNfcBody();
    };

    // Mobile cards
    const mobileCards = el('div', { className: 'admin-cards-mobile' }, visibleQr.map((p) => {
      const nfcUrl = buildNfcUrl(p.projectCode, p.nfcTapToken);
      const qrUrl = buildQrUrl(p.projectCode, p.nfcTapToken);
      const isSelected = selectedSet.has(p.projectCode);
      const isRotating = state.rotatingCode === p.projectCode;
      const checkbox = el('input', {
        type: 'checkbox',
        'aria-label': `Select ${p.projectCode} for QR download`,
        style: { width: '16px', height: '16px', accentColor: '#FF3B1D', cursor: 'pointer' },
      });
      checkbox.checked = isSelected;
      checkbox.addEventListener('change', () => toggleSelect(p.projectCode));

      return el('div', {
        className: 'expo-panel',
        style: {
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          borderColor: isSelected ? 'rgba(255,59,29,0.7)' : undefined,
        },
      }, [
        el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '0.75rem' } }, [
          el('div', { style: { minWidth: '0' } }, [
            el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' } }, [
              checkbox,
              el('span', { className: 'font-mono-tabular', style: { fontSize: '0.75rem', color: '#FF3B1D' }, text: p.projectCode }),
            ]),
            el('p', { style: { margin: '0.25rem 0 0', fontWeight: '600', color: '#ffffff' }, text: p.title }),
            el('p', { style: { margin: '0', fontSize: '0.75rem', color: '#a3a3a3' }, text: p.picName }),
            el('div', { className: 'font-mono-tabular', style: { marginTop: '0.5rem', display: 'flex', gap: '0.75rem', fontSize: '11px', color: '#e5e5e5' } }, [
              el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, [icon('nfc', { size: 14, color: '#FF3B1D' }), `Tap: ${p.nfcTapCount}`]),
              el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, [icon('qrCode', { size: 14, color: '#d4d4d4' }), `Scan: ${p.qrScanCount}`]),
            ]),
          ]),
          el('button', {
            type: 'button',
            style: { cursor: 'pointer', flexShrink: '0' },
            'aria-label': `Enlarge QR code for ${p.projectCode}`,
            onClick: () => { state.qrModalProject = p; renderAdmin(); },
          }, [createQrPreviewImg(qrUrl, `QR code for ${p.title}`, 76)]),
        ]),
        el('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' } }, [
          el('button', {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            style: { minHeight: '42px', backgroundColor: '#18181C' },
            onClick: () => void handleCopyText(`nfc-${p.projectCode}`, nfcUrl),
          }, [icon(state.copiedKey === `nfc-${p.projectCode}` ? 'check' : 'nfc', { size: 14, color: state.copiedKey === `nfc-${p.projectCode}` ? '#34d399' : '#FF3B1D' }), state.copiedKey === `nfc-${p.projectCode}` ? 'NFC Copied' : 'Copy NFC']),
          el('button', {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            style: { minHeight: '42px', backgroundColor: '#18181C' },
            onClick: () => void handleCopyText(`qr-${p.projectCode}`, qrUrl),
          }, [icon(state.copiedKey === `qr-${p.projectCode}` ? 'check' : 'qrCode', { size: 14, color: state.copiedKey === `qr-${p.projectCode}` ? '#34d399' : 'currentColor' }), state.copiedKey === `qr-${p.projectCode}` ? 'QR Copied' : 'Copy QR URL']),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            style: { minHeight: '42px', border: '1px solid rgba(255,59,29,0.45)', backgroundColor: 'rgba(255,59,29,0.15)', color: '#F4F4F0' },
            disabled: state.printingQr,
            onClick: () => handlePrintQrCards([p]),
          }, [icon('printer', { size: 14, color: '#FF3B1D' }), 'Print QR']),
          el('button', {
            type: 'button',
            className: 'btn btn-inset btn-sm',
            style: { minHeight: '42px' },
            onClick: () => void downloadBoothQrPosterPng(p, qrUrl).catch((e) => { state.actionError = e.message; renderAdmin(); }),
          }, [icon('download', { size: 14 }), 'Save PNG']),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-inset btn-sm',
          style: { width: '100%', minHeight: '40px' },
          disabled: isRotating,
          onClick: () => void rotateToken(p.projectCode),
        }, [icon('refreshCw', { size: 14 }), 'Rotate Booth Token (NFC & QR)']),
      ]);
    }));

    // Desktop table
    const headerCheckbox = el('input', {
      type: 'checkbox',
      'aria-label': 'Select all visible booths',
      style: { width: '16px', height: '16px', accentColor: '#FF3B1D', cursor: 'pointer' },
    });
    headerCheckbox.checked = allVisibleSelected;
    headerCheckbox.addEventListener('change', () => {
      if (allVisibleSelected) {
        const vSet = new Set(visibleQr.map((p) => p.projectCode));
        state.selectedQrCodes = state.selectedQrCodes.filter((c) => !vSet.has(c));
      } else {
        const next = new Set(state.selectedQrCodes);
        visibleQr.forEach((p) => next.add(p.projectCode));
        state.selectedQrCodes = Array.from(next);
      }
      rerenderNfcBody();
    });

    const tableWrap = el('div', { className: 'expo-panel admin-table-desktop' }, [
      el('table', { className: 'data-table' }, [
        el('thead', {}, [
          el('tr', {}, [
            el('th', { style: { width: '40px' } }, [headerCheckbox]),
            el('th', { text: 'Booth' }),
            el('th', { text: 'Game & PIC' }),
            el('th', { text: 'Tap vs Scan' }),
            el('th', { text: 'QR Code' }),
            el('th', { text: 'NFC & QR URLs' }),
            el('th', { text: 'Actions' }),
          ]),
        ]),
        el('tbody', {}, visibleQr.map((p) => {
          const nfcUrl = buildNfcUrl(p.projectCode, p.nfcTapToken);
          const qrUrl = buildQrUrl(p.projectCode, p.nfcTapToken);
          const isSelected = selectedSet.has(p.projectCode);
          const isRotating = state.rotatingCode === p.projectCode;
          const rowCb = el('input', {
            type: 'checkbox',
            'aria-label': `Select ${p.projectCode} for QR download`,
            style: { width: '16px', height: '16px', marginTop: '2px', accentColor: '#FF3B1D', cursor: 'pointer' },
          });
          rowCb.checked = isSelected;
          rowCb.addEventListener('change', () => toggleSelect(p.projectCode));

          return el('tr', { className: isSelected ? 'is-selected' : '' }, [
            el('td', {}, [rowCb]),
            el('td', { className: 'font-mono-tabular', style: { color: '#FF3B1D', whiteSpace: 'nowrap' }, text: p.projectCode }),
            el('td', {}, [
              el('p', { style: { margin: '0', fontWeight: '500', color: '#ffffff' }, text: p.title }),
              el('p', { style: { margin: '0', fontSize: '0.75rem', color: '#a3a3a3' }, text: p.picName }),
            ]),
            el('td', { className: 'font-mono-tabular', style: { fontSize: '0.75rem', whiteSpace: 'nowrap' } }, [
              el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', color: '#e5e5e5' } }, [icon('nfc', { size: 14, color: '#FF3B1D' }), el('span', { text: `Tap: ${p.nfcTapCount}` })]),
              el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', color: '#d4d4d4', marginTop: '4px' } }, [icon('qrCode', { size: 14, color: '#a3a3a3' }), el('span', { text: `Scan: ${p.qrScanCount}` })]),
            ]),
            el('td', {}, [
              el('button', {
                type: 'button',
                title: 'Click to enlarge or print this booth QR card',
                style: { cursor: 'pointer' },
                onClick: () => { state.qrModalProject = p; renderAdmin(); },
              }, [createQrPreviewImg(qrUrl, `QR code for ${p.title}`, 72)]),
            ]),
            el('td', { style: { maxWidth: '22rem' } }, [
              el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.5rem' } }, [
                el('code', { className: 'font-mono-tabular truncate', style: { flex: '1', fontSize: '11px', color: '#d4d4d4', backgroundColor: '#0E0E11', border: '1px solid rgba(255,255,255,0.1)', padding: '4px 8px', borderRadius: '2px' }, text: nfcUrl }),
                el('button', {
                  type: 'button',
                  className: 'btn btn-outline btn-sm',
                  style: { minHeight: '28px', padding: '2px 8px', fontSize: '11px', backgroundColor: '#18181C' },
                  onClick: () => void handleCopyText(`nfc-${p.projectCode}`, nfcUrl),
                }, [icon(state.copiedKey === `nfc-${p.projectCode}` ? 'check' : 'copy', { size: 12, color: state.copiedKey === `nfc-${p.projectCode}` ? '#34d399' : 'currentColor' }), 'NFC']),
              ]),
              el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [
                el('code', { className: 'font-mono-tabular truncate', style: { flex: '1', fontSize: '11px', color: '#a3a3a3', backgroundColor: '#0E0E11', border: '1px solid rgba(255,255,255,0.1)', padding: '4px 8px', borderRadius: '2px' }, text: qrUrl }),
                el('button', {
                  type: 'button',
                  className: 'btn btn-outline btn-sm',
                  style: { minHeight: '28px', padding: '2px 8px', fontSize: '11px', backgroundColor: '#18181C' },
                  onClick: () => void handleCopyText(`qr-${p.projectCode}`, qrUrl),
                }, [icon(state.copiedKey === `qr-${p.projectCode}` ? 'check' : 'copy', { size: 12, color: state.copiedKey === `qr-${p.projectCode}` ? '#34d399' : 'currentColor' }), 'QR']),
              ]),
            ]),
            el('td', {}, [
              el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } }, [
                el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  style: { minHeight: '32px', padding: '4px 10px', border: '1px solid rgba(255,59,29,0.45)', backgroundColor: 'rgba(255,59,29,0.15)', color: '#ffffff' },
                  disabled: state.printingQr,
                  onClick: () => handlePrintQrCards([p]),
                }, [icon('printer', { size: 14, color: '#FF3B1D' }), 'Print QR']),
                el('button', {
                  type: 'button',
                  className: 'btn btn-inset btn-sm',
                  style: { minHeight: '32px', padding: '4px 10px' },
                  onClick: () => void downloadBoothQrPosterPng(p, qrUrl).catch((e) => { state.actionError = e.message; renderAdmin(); }),
                }, [icon('download', { size: 14 }), 'PNG']),
                el('button', {
                  type: 'button',
                  className: 'btn btn-inset btn-sm',
                  style: { minHeight: '32px', padding: '4px 10px' },
                  disabled: isRotating,
                  onClick: () => void rotateToken(p.projectCode),
                }, [icon('refreshCw', { size: 14 }), 'Rotate']),
              ]),
            ]),
          ]);
        })),
      ]),
    ]);

    listWrap.appendChild(mobileCards);
    listWrap.appendChild(tableWrap);
  };

  qrSearchInput.addEventListener('input', (e) => {
    state.qrSearch = e.target.value;
    rerenderNfcBody();
  });

  rerenderNfcBody();

  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } }, [
    topConfigPanel,
    selectionToolbar,
    listWrap,
  ]);
}

function renderReviewsTab(overview) {
  const reviewedCodeSet = new Set(overview.reviews.map((r) => r.projectCode));
  const sheetCount = state.includeEmptyExcelSheets
    ? overview.projects.length
    : overview.projects.filter((p) => reviewedCodeSet.has(p.projectCode)).length;

  const includeCb = el('input', {
    type: 'checkbox',
    style: { width: '14px', height: '14px', accentColor: '#FF3B1D', cursor: 'pointer' },
  });
  includeCb.checked = state.includeEmptyExcelSheets;
  includeCb.addEventListener('change', (e) => {
    state.includeEmptyExcelSheets = e.target.checked;
    renderAdmin();
  });

  const exportBar = el('div', { className: 'expo-panel', style: { padding: '1rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' } }, [
    el('div', {}, [
      el('p', { style: { margin: '0', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#e5e5e5' }, text: `Visitor Ratings & Feedback Log (${overview.reviews.length})` }),
      el('p', { style: { margin: '0.25rem 0 0', fontSize: '0.75rem', color: '#a3a3a3' }, text: `Export an Excel (.xlsx) workbook with Summary, All Reviews, and separate sheets per project (${sheetCount} project ${sheetCount === 1 ? 'sheet' : 'sheets'}).` }),
    ]),
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.625rem' } }, [
      el('label', { className: 'expo-surface-inset', style: { display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.375rem 0.75rem', minHeight: '38px', fontSize: '0.75rem', color: '#d4d4d4', cursor: 'pointer' } }, [
        includeCb,
        'Include empty projects',
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-light btn-sm',
        onClick: () => {
          state.actionError = null;
          try {
            downloadReviewsExcel(overview, { includeEmptyProjects: state.includeEmptyExcelSheets });
          } catch (err) {
            state.actionError = err instanceof Error ? err.message : 'Failed to generate Excel file.';
            renderAdmin();
          }
        },
      }, [icon('spreadsheet', { size: 14, color: '#0B0B0D' }), `Download Excel (${sheetCount} ${sheetCount === 1 ? 'Sheet' : 'Sheets'})`]),
      ...(overview.reviews.length > 0
        ? state.confirmResetReviews
          ? [
              el('button', {
                type: 'button',
                className: 'btn btn-danger-solid btn-sm',
                disabled: state.resettingReviews,
                onClick: async () => {
                  state.actionError = null;
                  state.resettingReviews = true;
                  renderAdmin();
                  try {
                    state.overview = await resetAllAdminReviews(state.token);
                    state.confirmResetReviews = false;
                  } catch (err) {
                    state.actionError = err instanceof Error ? err.message : 'Failed to reset all ratings.';
                  } finally {
                    state.resettingReviews = false;
                    renderAdmin();
                  }
                },
              }, [icon('trash', { size: 14 }), state.resettingReviews ? 'Resetting...' : 'Confirm Reset All Ratings']),
              el('button', {
                type: 'button',
                className: 'btn btn-inset btn-sm',
                disabled: state.resettingReviews,
                text: 'Cancel',
                onClick: () => { state.confirmResetReviews = false; renderAdmin(); },
              }),
            ]
          : [
              el('button', {
                type: 'button',
                className: 'btn btn-danger btn-sm',
                onClick: () => { state.confirmResetReviews = true; renderAdmin(); },
              }, [icon('trash', { size: 14 }), 'Reset All Ratings']),
            ]
        : []),
    ]),
  ]);

  const searchInput = el('input', {
    type: 'search',
    value: state.reviewSearch,
    placeholder: 'Search by project, visitor name, comment, IP, or device ID...',
    'aria-label': 'Search visitor reviews',
    className: 'input-field is-inset is-sm has-icon',
  });

  const projectSelect = el('select', {
    'aria-label': 'Filter reviews by project',
    className: 'input-field is-inset is-sm',
    style: { maxWidth: '18rem' },
  }, [
    el('option', { value: 'ALL', text: `All Projects (${overview.reviews.length})` }),
    ...overview.projects.map((p) => {
      const c = overview.reviews.filter((r) => r.projectCode === p.projectCode).length;
      return el('option', { value: p.projectCode, text: `${p.projectCode} · ${p.title} (${c})` });
    }),
  ]);
  projectSelect.value = state.reviewProjectFilter;

  const countText = el('span', { className: 'font-mono-tabular', style: { fontSize: '0.75rem', color: '#a3a3a3' } });
  const clearBtn = el('button', {
    type: 'button',
    style: { fontSize: '0.75rem', color: '#FF3B1D', cursor: 'pointer' },
    text: 'Clear',
    onClick: () => {
      state.reviewSearch = '';
      state.reviewProjectFilter = 'ALL';
      searchInput.value = '';
      projectSelect.value = 'ALL';
      renderReviewsListOnly();
    },
  });

  const filterBar = el('div', { className: 'expo-panel', style: { padding: '1rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' } }, [
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', flex: '1' } }, [
      el('div', { className: 'input-search-wrap', style: { minWidth: '240px', maxWidth: '28rem' } }, [
        icon('search', { size: 14, color: '#737373', className: 'input-search-icon' }),
        searchInput,
      ]),
      projectSelect,
    ]),
    el('div', { className: 'font-mono-tabular', style: { display: 'flex', alignItems: 'center', gap: '0.75rem' } }, [
      countText,
      clearBtn,
    ]),
  ]);

  const listWrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } });

  const renderReviewsListOnly = () => {
    const rq = state.reviewSearch.trim().toLowerCase();
    const filtered = overview.reviews.filter((rev) => {
      if (state.reviewProjectFilter !== 'ALL' && rev.projectCode !== state.reviewProjectFilter) return false;
      if (rq) {
        const hay = `${rev.projectCode} ${rev.projectTitle} ${rev.visitorName} ${rev.comment} ${rev.rating} ${rev.ipAddress || ''} ${rev.deviceHash || ''} ${rev.userAgent || ''}`.toLowerCase();
        if (!hay.includes(rq)) return false;
      }
      return true;
    });

    countText.textContent = `Showing ${filtered.length} of ${overview.reviews.length} reviews`;
    clearBtn.classList.toggle('hidden', !rq && state.reviewProjectFilter === 'ALL');
    clearEl(listWrap);

    if (overview.reviews.length === 0) {
      listWrap.appendChild(el('div', { className: 'expo-panel', style: { padding: '2rem', textAlign: 'center', fontSize: '0.875rem', color: '#a3a3a3' }, text: 'No visitor ratings or feedback have been submitted yet.' }));
      return;
    }

    if (filtered.length === 0) {
      listWrap.appendChild(el('div', { className: 'expo-panel', style: { padding: '2rem', textAlign: 'center', fontSize: '0.875rem', color: '#a3a3a3' }, text: 'No reviews match your current search or project filter.' }));
      return;
    }

    filtered.forEach((rev) => {
      listWrap.appendChild(
        el('div', { className: 'expo-panel', style: { padding: '1.25rem', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' } }, [
          el('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.375rem', flex: '1', minWidth: '240px' } }, [
            el('div', { className: 'font-mono-tabular', style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' } }, [
              el('span', { style: { color: '#FF3B1D' }, text: rev.projectCode }),
              el('span', { text: '·' }),
              el('span', { style: { color: '#ffffff', fontWeight: '600' }, text: rev.projectTitle }),
              el('span', { text: '·' }),
              el('span', { style: { color: '#e5e5e5' }, text: `${rev.rating} / 5 stars` }),
              rev.isHidden ? el('span', { style: { color: '#fda4af' }, text: '· Hidden from public' }) : null,
            ]),
            el('p', { style: { margin: '0', fontSize: '0.875rem', fontWeight: '600', color: '#e5e5e5' }, text: rev.visitorName }),
            el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#d4d4d4' }, text: rev.comment || '(Star rating submitted without written comment)' }),
            el('p', { className: 'font-mono-tabular', style: { margin: '0', fontSize: '0.75rem', color: '#737373' }, text: new Date(rev.createdAt).toLocaleString() }),
            el('div', { className: 'font-mono-tabular', style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', paddingTop: '0.25rem', fontSize: '11px', color: '#a3a3a3' } }, [
              el('span', {}, [
                'IP: ',
                el('span', { className: rev.ipAddress ? 'select-all' : '', style: { color: rev.ipAddress ? '#e5e5e5' : '#737373' }, text: rev.ipAddress || 'Not recorded (legacy)' }),
              ]),
              el('span', { text: '·' }),
              el('span', {}, [
                'Device ID: ',
                el('span', { className: 'select-all', style: { color: '#e5e5e5' }, text: rev.deviceHash || '—' }),
              ]),
              rev.userAgent
                ? el('span', { className: 'truncate', style: { maxWidth: '28rem' }, title: rev.userAgent, text: `· Agent: ${rev.userAgent}` })
                : null,
            ]),
          ]),
          el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: '0' } }, [
            el('button', {
              type: 'button',
              className: 'btn btn-inset btn-sm',
              onClick: async () => {
                state.actionError = null;
                try {
                  state.overview = await moderateAdminReview(state.token, rev.id, !rev.isHidden);
                } catch (err) {
                  state.actionError = err instanceof Error ? err.message : 'Moderation failed.';
                }
                renderAdmin();
              },
            }, [icon(rev.isHidden ? 'eye' : 'eyeOff', { size: 14 }), rev.isHidden ? 'Restore' : 'Hide']),
            state.confirmDeleteId === rev.id
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-danger-solid btn-sm',
                  text: 'Confirm Delete',
                  onClick: async () => {
                    state.actionError = null;
                    try {
                      state.overview = await deleteAdminReview(state.token, rev.id);
                      state.confirmDeleteId = null;
                    } catch (err) {
                      state.actionError = err instanceof Error ? err.message : 'Delete failed.';
                    }
                    renderAdmin();
                  },
                })
              : el('button', {
                  type: 'button',
                  className: 'btn btn-danger btn-sm',
                  onClick: () => {
                    state.confirmDeleteId = rev.id;
                    renderReviewsListOnly();
                  },
                }, [icon('trash', { size: 14 }), 'Delete']),
          ]),
        ])
      );
    });
  };

  searchInput.addEventListener('input', (e) => {
    state.reviewSearch = e.target.value;
    renderReviewsListOnly();
  });
  projectSelect.addEventListener('change', (e) => {
    state.reviewProjectFilter = e.target.value;
    renderReviewsListOnly();
  });

  renderReviewsListOnly();

  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } }, [
    exportBar,
    filterBar,
    listWrap,
  ]);
}

function renderQrModal() {
  const p = state.qrModalProject;
  if (!p) return null;
  const qrUrl = buildQrUrl(p.projectCode, p.nfcTapToken);

  return el('div', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'qr-modal-title', className: 'modal-backdrop' }, [
    el('div', { className: 'expo-panel modal-card', style: { display: 'flex', flexDirection: 'column', gap: '1.25rem' } }, [
      el('button', {
        type: 'button',
        'aria-label': 'Close QR preview',
        className: 'btn btn-inset',
        style: { position: 'absolute', top: '1rem', right: '1rem', width: '36px', height: '36px' },
        onClick: () => { state.qrModalProject = null; renderAdmin(); },
      }, [icon('x', { size: 16 })]),
      el('div', {}, [
        el('span', { className: 'font-mono-tabular', style: { fontSize: '0.75rem', color: '#FF3B1D' }, text: `${p.projectCode} · ${p.category}` }),
        el('h2', { id: 'qr-modal-title', className: 'font-display', style: { margin: '0.25rem 0 0', fontSize: '1.25rem', fontWeight: '700', color: '#ffffff', paddingRight: '2rem' }, text: p.title }),
        el('p', { style: { margin: '0.25rem 0 0', fontSize: '0.75rem', color: '#a3a3a3' }, text: `PIC: ${p.picName} · NFC Taps: ${p.nfcTapCount} · QR Scans: ${p.qrScanCount}` }),
      ]),
      el('div', { style: { display: 'flex', justifyContent: 'center', backgroundColor: '#ffffff', padding: '1.25rem', borderRadius: '2px' } }, [
        createQrPreviewImg(qrUrl, `Printable QR code for ${p.title}`, 224),
      ]),
      el('code', { className: 'font-mono-tabular truncate', style: { display: 'block', fontSize: '11px', color: '#d4d4d4', backgroundColor: '#0E0E11', border: '1px solid rgba(255,255,255,0.1)', padding: '0.5rem 0.75rem', borderRadius: '2px' }, text: qrUrl }),
      el('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.625rem' } }, [
        el('button', {
          type: 'button',
          className: 'btn btn-accent btn-md',
          disabled: state.printingQr,
          onClick: () => handlePrintQrCards([p]),
        }, [icon('printer', { size: 16 }), 'Print Booth QR']),
        el('button', {
          type: 'button',
          className: 'btn btn-light btn-md',
          onClick: () => void downloadBoothQrPosterPng(p, qrUrl).catch((e) => { state.actionError = e.message; renderAdmin(); }),
        }, [icon('download', { size: 16 }), 'Download PNG']),
      ]),
    ]),
  ]);
}

function renderAddProjectModal() {
  if (!state.showAddProjectModal) return null;
  const formState = state.newProjectForm;

  const makeLabel = (forId, labelText, required = false) =>
    el('label', {
      for: forId,
      style: { display: 'block', fontSize: '0.75rem', fontWeight: '600', color: '#d4d4d4', marginBottom: '0.375rem' },
    }, [labelText, required ? el('span', { style: { color: '#FF3B1D', marginLeft: '2px' }, text: '*' }) : null]);

  const makeTextInput = (id, key, { type = 'text', placeholder = '', required = false, maxLength = 255 } = {}) => {
    const input = el('input', {
      id,
      type,
      value: formState[key],
      placeholder,
      required,
      maxLength,
      disabled: state.creatingProject,
      className: 'input-field is-inset is-sm',
    });
    input.value = formState[key];
    input.addEventListener('input', (e) => {
      state.newProjectForm[key] = e.target.value;
    });
    return input;
  };

  const categorySelect = el(
    'select',
    {
      id: 'new-product-category',
      disabled: state.creatingProject,
      className: 'input-field is-inset is-sm',
    },
    EXHIBITION_CATEGORIES.map((cat) =>
      el('option', { value: cat, selected: formState.category === cat, text: cat })
    )
  );
  categorySelect.value = formState.category;
  categorySelect.addEventListener('change', (e) => {
    state.newProjectForm.category = e.target.value;
  });

  const descInput = el('textarea', {
    id: 'new-product-description',
    rows: '3',
    maxLength: 5000,
    disabled: state.creatingProject,
    placeholder: 'Brief overview of the game / product mechanics...',
    className: 'input-field is-inset is-sm',
    style: { resize: 'vertical', minHeight: '84px' },
  });
  descInput.value = formState.description;
  descInput.addEventListener('input', (e) => {
    state.newProjectForm.description = e.target.value;
  });

  const visibleCheckbox = el('input', {
    id: 'new-product-visible',
    type: 'checkbox',
    checked: Boolean(formState.isVisible),
    disabled: state.creatingProject,
    style: { accentColor: '#10b981', width: '16px', height: '16px', cursor: 'pointer' },
  });
  visibleCheckbox.checked = Boolean(formState.isVisible);
  visibleCheckbox.addEventListener('change', (e) => {
    state.newProjectForm.isVisible = e.target.checked;
  });

  const featuredCheckbox = el('input', {
    id: 'new-product-featured',
    type: 'checkbox',
    checked: Boolean(formState.isFeatured),
    disabled: state.creatingProject,
    style: { accentColor: '#FF3B1D', width: '16px', height: '16px', cursor: 'pointer' },
  });
  featuredCheckbox.checked = Boolean(formState.isFeatured);
  featuredCheckbox.addEventListener('change', (e) => {
    state.newProjectForm.isFeatured = e.target.checked;
  });

  const closeModal = () => {
    if (state.creatingProject) return;
    state.showAddProjectModal = false;
    state.addProjectError = null;
    renderAdmin();
  };

  const formEl = el('form', { style: { display: 'flex', flexDirection: 'column', gap: '1rem' } }, [
    state.addProjectError
      ? el('div', { className: 'notice-banner is-error', role: 'alert', text: state.addProjectError })
      : null,

    el('div', { className: 'form-grid-2' }, [
      el('div', {}, [
        makeLabel('new-product-code', 'Kode Product (Opsional)'),
        makeTextInput('new-product-code', 'projectCode', {
          placeholder: 'Auto (PRJ044, ...)',
          maxLength: 16,
        }),
      ]),
      el('div', {}, [
        makeLabel('new-product-category', 'Kategori'),
        categorySelect,
      ]),
    ]),

    el('div', {}, [
      makeLabel('new-product-title', 'Nama Product / Game', true),
      makeTextInput('new-product-title', 'title', {
        placeholder: 'Contoh: Neon Drift Arena',
        required: true,
        maxLength: 255,
      }),
    ]),

    el('div', { className: 'form-grid-2' }, [
      el('div', {}, [
        makeLabel('new-product-pic', 'Nama PIC', true),
        makeTextInput('new-product-pic', 'picName', {
          placeholder: 'Nama lengkap penanggung jawab',
          required: true,
          maxLength: 255,
        }),
      ]),
      el('div', {}, [
        makeLabel('new-product-nim-pic', 'NIM PIC', true),
        makeTextInput('new-product-nim-pic', 'nimPic', {
          placeholder: 'Contoh: 2702xxxxxx',
          required: true,
          maxLength: 128,
        }),
      ]),
    ]),

    el('div', { className: 'form-grid-2' }, [
      el('div', {}, [
        makeLabel('new-product-nim1', 'NIM Anggota 1 (Opsional)'),
        makeTextInput('new-product-nim1', 'nimMember1', {
          placeholder: 'Kosongkan jika solo',
          maxLength: 128,
        }),
      ]),
      el('div', {}, [
        makeLabel('new-product-nim2', 'NIM Anggota 2 (Opsional)'),
        makeTextInput('new-product-nim2', 'nimMember2', {
          placeholder: 'Kosongkan jika tidak ada',
          maxLength: 128,
        }),
      ]),
    ]),

    el('div', { className: 'form-grid-2' }, [
      el('div', {}, [
        makeLabel('new-product-input-mode', 'Kontrol / Input Mode'),
        makeTextInput('new-product-input-mode', 'inputMode', {
          placeholder: 'Keyboard & Mouse',
          maxLength: 128,
        }),
      ]),
      el('div', {}, [
        makeLabel('new-product-link', 'Link Demo / Game (Opsional)'),
        makeTextInput('new-product-link', 'rawLink', {
          type: 'url',
          placeholder: 'https://...',
          maxLength: 1000,
        }),
      ]),
    ]),

    el('div', {}, [
      makeLabel('new-product-description', 'Deskripsi Singkat (Opsional)'),
      descInput,
    ]),

    el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '1.25rem', paddingTop: '0.25rem' } }, [
      el('label', { for: 'new-product-visible', style: { display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: '#e5e5e5', cursor: 'pointer' } }, [
        visibleCheckbox,
        'Tampilkan di katalog publik',
      ]),
      el('label', { for: 'new-product-featured', style: { display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: '#e5e5e5', cursor: 'pointer' } }, [
        featuredCheckbox,
        'Jadikan Featured Highlight',
      ]),
    ]),

    el('div', { style: { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '0.625rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.1)' } }, [
      el('button', {
        type: 'button',
        className: 'btn btn-outline btn-md',
        disabled: state.creatingProject,
        onClick: closeModal,
        text: 'Batal',
      }),
      el('button', {
        type: 'submit',
        className: 'btn btn-accent btn-md',
        disabled: state.creatingProject,
      }, [icon('plus', { size: 15 }), state.creatingProject ? 'Menyimpan...' : 'Simpan Product']),
    ]),
  ]);

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.creatingProject) return;

    const f = state.newProjectForm;
    const title = f.title.trim();
    const picName = f.picName.trim();
    const nimPic = f.nimPic.trim();

    if (!title || !picName || !nimPic) {
      state.addProjectError = 'Nama product, Nama PIC, dan NIM PIC wajib diisi.';
      renderAdmin();
      return;
    }

    state.addProjectError = null;
    state.creatingProject = true;
    renderAdmin();

    try {
      const updated = await createAdminProject(state.token, {
        projectCode: f.projectCode.trim(),
        title,
        picName,
        nimPic,
        nimMember1: f.nimMember1.trim(),
        nimMember2: f.nimMember2.trim(),
        category: f.category,
        inputMode: f.inputMode.trim() || 'Keyboard & Mouse',
        rawLink: f.rawLink.trim(),
        description: f.description.trim(),
        isVisible: Boolean(f.isVisible),
        isFeatured: Boolean(f.isFeatured),
      });
      state.overview = updated;
      const codeLabel = updated && updated.createdProjectCode ? ` ${updated.createdProjectCode}` : '';
      state.actionSuccess = `Product${codeLabel} berhasil ditambahkan beserta link NFC & QR baru.`;
      state.showAddProjectModal = false;
      state.activeTab = 'projects';
      resetNewProjectForm();
    } catch (err) {
      state.addProjectError = err instanceof Error ? err.message : 'Gagal menambahkan product baru.';
    } finally {
      state.creatingProject = false;
      renderAdmin();
    }
  });

  const backdrop = el('div', {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'add-product-modal-title',
    className: 'modal-backdrop',
  }, [
    el('div', { className: 'expo-panel modal-card is-wide', style: { display: 'flex', flexDirection: 'column', gap: '1.25rem' } }, [
      el('button', {
        type: 'button',
        'aria-label': 'Close add product modal',
        className: 'btn btn-inset',
        style: { position: 'absolute', top: '1rem', right: '1rem', width: '36px', height: '36px' },
        disabled: state.creatingProject,
        onClick: closeModal,
      }, [icon('x', { size: 16 })]),
      el('div', {}, [
        el('span', { className: 'font-mono-tabular', style: { fontSize: '0.75rem', color: '#FF3B1D' }, text: 'NEW EXHIBITION BOOTH' }),
        el('h2', { id: 'add-product-modal-title', className: 'font-display', style: { margin: '0.25rem 0 0', fontSize: '1.25rem', fontWeight: '700', color: '#ffffff', paddingRight: '2rem' }, text: 'Tambah Product / Project Baru' }),
        el('p', { style: { margin: '0.25rem 0 0', fontSize: '0.75rem', color: '#a3a3a3' }, text: 'Link NFC dan QR code booth akan dibuat otomatis setelah product disimpan ke database.' }),
      ]),
      formEl,
    ]),
  ]);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  return backdrop;
}

function renderAdmin() {
  if (!state.token) {
    renderAuthScreen();
    return;
  }

  clearEl(dom.main);
  const root = el('div', { className: 'container', style: { paddingTop: '2.5rem', paddingBottom: '2.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' } });

  // Header Bar
  root.appendChild(
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1.5rem' } }, [
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.75rem' } }, [
        icon('shield', { size: 24, color: '#FF3B1D' }),
        el('div', {}, [
          el('h1', { className: 'font-display', style: { margin: '0', fontSize: 'clamp(1.375rem, 2vw, 1.875rem)', fontWeight: '700', color: '#ffffff' }, text: 'Exhibition Moderation Console' }),
          el('p', { style: { margin: '0', fontSize: '0.875rem', color: '#a3a3a3' }, text: 'Manage public catalog visibility, featured highlights, and submitted reviews.' }),
        ]),
      ]),
      el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.625rem' } }, [
        el('button', {
          type: 'button',
          className: 'btn btn-accent btn-sm',
          onClick: openAddProjectModal,
        }, [icon('plus', { size: 14 }), 'Tambah Product']),
        el('button', {
          type: 'button',
          className: 'btn btn-outline btn-sm',
          onClick: () => {
            state.token = null;
            state.overview = null;
            state.showAddProjectModal = false;
            state.actionSuccess = null;
            renderAdmin();
          },
        }, [icon('logout', { size: 14 }), 'Sign Out']),
      ]),
    ])
  );

  if (state.actionError) {
    root.appendChild(el('div', { className: 'notice-banner is-error', text: state.actionError }));
  }

  if (state.actionSuccess) {
    root.appendChild(
      el('div', { className: 'notice-banner is-success', style: { alignItems: 'center', justifyContent: 'space-between' } }, [
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem' } }, [
          icon('checkCircle', { size: 16 }),
          el('span', { text: state.actionSuccess }),
        ]),
        el('button', {
          type: 'button',
          'aria-label': 'Dismiss success notice',
          style: { color: '#a7f3d0', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' },
          onClick: () => { state.actionSuccess = null; renderAdmin(); },
        }, [icon('x', { size: 14 })]),
      ])
    );
  }

  const overview = state.overview;
  if (!overview) {
    root.appendChild(el('p', { style: { fontSize: '0.875rem', color: '#a3a3a3' }, text: 'Loading exhibition management data...' }));
    dom.main.appendChild(root);
    return;
  }

  // 5 Stats Cards
  const stats = [
    ['Total Projects', overview.stats.totalProjects, '#ffffff'],
    ['Publicly Visible', overview.stats.visibleProjects, '#F4F4F0'],
    ['Submitted Reviews', overview.stats.totalReviews, '#FF3B1D'],
    ['NFC Taps (All Booths)', overview.stats.totalNfcTaps, '#ffffff'],
    ['QR Scans (All Booths)', overview.stats.totalQrScans, '#ffffff'],
  ];
  root.appendChild(
    el(
      'div',
      { className: 'admin-stats-grid' },
      stats.map(([label, val, color]) =>
        el('div', { className: 'expo-panel', style: { padding: '1.25rem' } }, [
          el('p', { style: { margin: '0', fontSize: '0.75rem', color: '#a3a3a3' }, text: label }),
          el('p', { className: 'font-display tabular-nums', style: { margin: '0.25rem 0 0', fontSize: '1.5rem', fontWeight: '700', color }, text: String(val) }),
        ])
      )
    )
  );

  // Device Rating Limit Policy
  const updateLimitMode = async (mode) => {
    if (overview.ratingLimitMode === mode || state.savingSetting) return;
    state.actionError = null;
    state.savingSetting = true;
    renderAdmin();
    try {
      state.overview = await updateAdminSettings(state.token, { ratingLimitMode: mode });
    } catch (err) {
      state.actionError = err instanceof Error ? err.message : 'Failed to update rating limit setting.';
    } finally {
      state.savingSetting = false;
      renderAdmin();
    }
  };

  root.appendChild(
    el('div', { className: 'expo-panel', style: { padding: '1.25rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' } }, [
      el('div', {}, [
        el('p', { style: { margin: '0', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#e5e5e5' }, text: 'Device Rating Limit Policy' }),
        el('p', {
          style: { margin: '0.25rem 0 0', fontSize: '0.75rem', color: '#a3a3a3' },
          text:
            overview.ratingLimitMode === 'global'
              ? 'Strict Mode Active: Each visitor device can submit only 1 rating across the entire exhibition.'
              : 'Per-Booth Mode Active: Each visitor device can submit 1 rating per game booth.',
        }),
      ]),
      el('div', { className: 'expo-surface-inset', style: { display: 'flex', flexWrap: 'wrap', gap: '0.375rem', padding: '0.25rem', flexShrink: '0' } }, [
        el('button', {
          type: 'button',
          className: `btn btn-sm ${overview.ratingLimitMode === 'global' ? 'btn-accent' : ''}`,
          style: { color: overview.ratingLimitMode === 'global' ? '#ffffff' : '#a3a3a3' },
          disabled: state.savingSetting,
          text: '1x Per Device (Entire Expo)',
          onClick: () => void updateLimitMode('global'),
        }),
        el('button', {
          type: 'button',
          className: `btn btn-sm ${overview.ratingLimitMode === 'per_booth' ? 'btn-light' : ''}`,
          style: { color: overview.ratingLimitMode === 'per_booth' ? '#0B0B0D' : '#a3a3a3' },
          disabled: state.savingSetting,
          text: '1x Per Booth',
          onClick: () => void updateLimitMode('per_booth'),
        }),
      ]),
    ])
  );

  // Navigation Tabs
  root.appendChild(
    el('div', { className: 'expo-surface-inset no-scrollbar', style: { display: 'flex', gap: '0.375rem', padding: '0.25rem', width: 'fit-content', maxWidth: '100%', overflowX: 'auto' } }, [
      el('button', {
        type: 'button',
        className: `tab-btn ${state.activeTab === 'projects' ? 'is-active' : ''}`,
        text: `Projects (${overview.projects.length})`,
        onClick: () => { state.activeTab = 'projects'; renderAdmin(); },
      }),
      el('button', {
        type: 'button',
        className: `tab-btn ${state.activeTab === 'nfc' ? 'is-active' : ''}`,
        style: { display: 'inline-flex', alignItems: 'center', gap: '6px' },
        onClick: () => { state.activeTab = 'nfc'; renderAdmin(); },
      }, [icon('qrCode', { size: 14 }), `NFC & QR Booths (${overview.projects.length})`]),
      el('button', {
        type: 'button',
        className: `tab-btn ${state.activeTab === 'reviews' ? 'is-active' : ''}`,
        text: `Ratings & Feedback (${overview.reviews.length})`,
        onClick: () => { state.activeTab = 'reviews'; renderAdmin(); },
      }),
    ])
  );

  if (state.activeTab === 'projects') {
    root.appendChild(renderProjectsTab(overview));
  } else if (state.activeTab === 'nfc') {
    root.appendChild(renderNfcTab(overview));
  } else {
    root.appendChild(renderReviewsTab(overview));
  }

  const modal = renderQrModal();
  if (modal) root.appendChild(modal);

  const addModal = renderAddProjectModal();
  if (addModal) root.appendChild(addModal);

  dom.main.appendChild(root);
}

window.addEventListener('afterprint', () => {
  document.body.classList.remove('printing-qr-sheet');
});

void loadAdminStatus();
