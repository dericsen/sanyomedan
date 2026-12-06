import * as XLSX from 'xlsx';
import type { AdminOverviewResponse, AdminProjectItem } from '../types/exhibition.ts';

type AdminReviewRow = AdminOverviewResponse['reviews'][number];

export interface ExportReviewsExcelOptions {
  includeEmptyProjects?: boolean;
}

/**
 * Produces a valid, unique Excel worksheet name (<= 31 chars, no forbidden symbols).
 */
export function sanitizeExcelSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = raw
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

function formatDateTime(iso: string): string {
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

export function buildReviewsWorkbook(
  overview: AdminOverviewResponse,
  options: ExportReviewsExcelOptions = {}
): { workbook: XLSX.WorkBook; projectSheetCount: number; totalSheets: number } {
  const includeEmptyProjects = Boolean(options.includeEmptyProjects);
  const workbook = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  const summaryName = sanitizeExcelSheetName('Summary', usedNames);
  const allReviewsName = sanitizeExcelSheetName('All Reviews', usedNames);

  const reviewsByCode = new Map<string, AdminReviewRow[]>();
  for (const rev of overview.reviews) {
    const list = reviewsByCode.get(rev.projectCode) ?? [];
    list.push(rev);
    reviewsByCode.set(rev.projectCode, list);
  }

  const projectsToSheet: AdminProjectItem[] = overview.projects.filter(
    (p) => includeEmptyProjects || (reviewsByCode.get(p.projectCode)?.length ?? 0) > 0
  );

  const sheetNameByCode = new Map<string, string>();
  for (const project of projectsToSheet) {
    const name = sanitizeExcelSheetName(`${project.projectCode} ${project.title}`, usedNames);
    sheetNameByCode.set(project.projectCode, name);
  }

  // 1. Summary Sheet
  const summaryRows: (string | number)[][] = [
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
    const allForProject = reviewsByCode.get(p.projectCode) ?? [];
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
      p.distribution[5],
      p.distribution[4],
      p.distribution[3],
      p.distribution[2],
      p.distribution[1],
      p.nfcTapCount,
      p.qrScanCount,
      sheetNameByCode.get(p.projectCode) ?? '(No reviews)',
    ]);
  }

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [
    { wch: 13 },
    { wch: 32 },
    { wch: 24 },
    { wch: 24 },
    { wch: 12 },
    { wch: 15 },
    { wch: 24 },
    { wch: 15 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
    { wch: 11 },
    { wch: 11 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(workbook, summarySheet, summaryName);

  // 2. Combined All Reviews Sheet
  const allReviewRows: (string | number)[][] = [
    [
      'No',
      'Review ID',
      'Project Code',
      'Game Title',
      'Visitor Name',
      'Rating (1-5)',
      'Feedback / Comment',
      'Visibility',
      'Submitted At',
      'IP Address',
      'Device ID',
      'User Agent',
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
    { wch: 6 },
    { wch: 11 },
    { wch: 13 },
    { wch: 30 },
    { wch: 22 },
    { wch: 13 },
    { wch: 52 },
    { wch: 11 },
    { wch: 22 },
    { wch: 24 },
    { wch: 15 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(workbook, allReviewsSheet, allReviewsName);

  // 3. Dedicated Sheet per Project
  for (const project of projectsToSheet) {
    const sheetName = sheetNameByCode.get(project.projectCode)!;
    const projectReviews = reviewsByCode.get(project.projectCode) ?? [];

    const rows: (string | number)[][] = [
      ['Project Code', project.projectCode, 'Game Title', project.title],
      ['PIC Name', project.picName, 'Category', project.category],
      [
        'Average Rating',
        project.avgRating !== null ? project.avgRating : '-',
        'Active Reviews',
        project.ratingCount,
        'NFC Taps',
        project.nfcTapCount,
        'QR Scans',
        project.qrScanCount,
      ],
      [],
      [
        'No',
        'Review ID',
        'Visitor Name',
        'Rating (1-5)',
        'Feedback / Comment',
        'Visibility',
        'Submitted At',
        'IP Address',
        'Device ID',
        'User Agent',
      ],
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
      { wch: 15 },
      { wch: 14 },
      { wch: 24 },
      { wch: 26 },
      { wch: 52 },
      { wch: 12 },
      { wch: 22 },
      { wch: 24 },
      { wch: 15 },
      { wch: 42 },
    ];
    XLSX.utils.book_append_sheet(workbook, projectSheet, sheetName);
  }

  return {
    workbook,
    projectSheetCount: projectsToSheet.length,
    totalSheets: workbook.SheetNames.length,
  };
}

export function downloadReviewsExcel(
  overview: AdminOverviewResponse,
  options: ExportReviewsExcelOptions = {}
): { projectSheetCount: number; totalSheets: number; filename: string } {
  const { workbook, projectSheetCount, totalSheets } = buildReviewsWorkbook(overview, options);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `sanyo-exhibition-reviews-${dateStamp}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return { projectSheetCount, totalSheets, filename };
}
