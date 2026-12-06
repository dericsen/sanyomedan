import type { BoothAccessMethod, RatingLimitMode } from '../types/exhibition.ts';
import { postgresBackend } from './dbPostgres.ts';
import {
  DatabaseConfigError,
  type ExhibitionDbBackend,
  issueAdminToken,
  verifyAdminToken,
} from './shared.ts';

let registeredLocalBackend: ExhibitionDbBackend | null = null;

export function registerDbBackend(backend: ExhibitionDbBackend): void {
  registeredLocalBackend = backend;
}

async function getBackend(): Promise<ExhibitionDbBackend> {
  const hasPostgres = Boolean(
    process.env.DATABASE_URL_POOLED?.trim() ||
      process.env.POSTGRES_URL?.trim() ||
      process.env.DATABASE_URL?.trim()
  );

  if (hasPostgres) {
    return postgresBackend;
  }

  if (registeredLocalBackend) {
    return registeredLocalBackend;
  }

  throw new DatabaseConfigError(
    'PostgreSQL database not configured. Add DATABASE_URL_POOLED or DATABASE_URL in Vercel Environment Variables.'
  );
}

export { DatabaseConfigError, issueAdminToken, verifyAdminToken };

export async function listPublicProjects() {
  return (await getBackend()).listPublicProjects();
}

export async function getPublicProjectDetail(
  codeOrId: string,
  visitorTokens: string[]
) {
  return (await getBackend()).getPublicProjectDetail(codeOrId, visitorTokens);
}

export async function unlockProjectViaTap(params: {
  codeOrId: string;
  tapToken: string;
  visitorTokens: string[];
  method?: BoothAccessMethod;
  ipAddress?: string;
  userAgent?: string;
}) {
  return (await getBackend()).unlockProjectViaTap(params);
}

export async function createProjectReview(params: {
  codeOrId: string;
  visitorName: string;
  rating: number;
  comment: string;
  visitorTokens: string[];
  ipAddress?: string;
  userAgent?: string;
}) {
  return (await getBackend()).createProjectReview(params);
}

export async function getAdminAuthStatus() {
  return (await getBackend()).getAdminAuthStatus();
}

export async function claimInitialAdminPassword(password: string) {
  return (await getBackend()).claimInitialAdminPassword(password);
}

export async function verifyAdminPassword(password: string) {
  return (await getBackend()).verifyAdminPassword(password);
}

export async function getAdminOverview() {
  return (await getBackend()).getAdminOverview();
}

export async function setAdminRatingLimitMode(mode: RatingLimitMode) {
  return (await getBackend()).setAdminRatingLimitMode(mode);
}

export async function rotateProjectTapToken(code: string) {
  return (await getBackend()).rotateProjectTapToken(code);
}

export async function updateProjectAdminFlags(
  code: string,
  updates: { isVisible?: boolean; isFeatured?: boolean }
) {
  return (await getBackend()).updateProjectAdminFlags(code, updates);
}

export async function moderateReviewVisibility(reviewId: number, isHidden: boolean) {
  return (await getBackend()).moderateReviewVisibility(reviewId, isHidden);
}

export async function deleteReviewById(reviewId: number) {
  return (await getBackend()).deleteReviewById(reviewId);
}

export async function resetAllReviews() {
  return (await getBackend()).resetAllReviews();
}
