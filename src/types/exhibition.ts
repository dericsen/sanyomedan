export type ExhibitionCategory =
  | 'Action & Arena'
  | 'Stealth & Survival'
  | 'Simulation & Multitasking'
  | 'Puzzle & Logic'
  | 'Typing & Reflex'
  | 'Voice & Motion Control';

export type ArtifactKind =
  | 'prism'
  | 'radar'
  | 'vortex'
  | 'cube'
  | 'blade'
  | 'ring';

export interface RatingDistribution {
  5: number;
  4: number;
  3: number;
  2: number;
  1: number;
}

export interface ReviewItem {
  id: number;
  projectCode: string;
  visitorName: string;
  rating: number;
  comment: string;
  isHidden: boolean;
  createdAt: string;
}

export interface GameProject {
  projectCode: string;
  excelRow: number;
  excelId: number;
  picName: string;
  nimPic: string;
  nimMember1: string | null;
  nimMember2: string | null;
  title: string;
  description: string;
  rawLink: string;
  launchUrl: string | null;
  category: ExhibitionCategory;
  inputMode: string;
  accentColor: 'cyan' | 'amber';
  artifactKind: ArtifactKind;
  coverImage: string;
  isFeatured: boolean;
  isVisible: boolean;
}

export interface ProjectWithRatings extends GameProject {
  avgRating: number | null;
  ratingCount: number;
  distribution: RatingDistribution;
}

export type RatingLimitMode = 'global' | 'per_booth';

export interface ProjectDetailResponse {
  project: ProjectWithRatings;
  reviews: ReviewItem[];
  hasReviewed: boolean;
  ratedOtherProjectCode?: string | null;
  ratingLimitMode?: RatingLimitMode;
  canRate: boolean;
  tapUnlockExpiresAt: string | null;
}

export type BoothAccessMethod = 'nfc' | 'qr';

export interface AdminProjectItem extends ProjectWithRatings {
  nfcTapToken: string;
  nfcTapCount: number;
  qrScanCount: number;
}

export interface AdminReviewItem extends ReviewItem {
  ipAddress?: string;
  userAgent?: string;
  deviceHash?: string;
}

export interface AdminOverviewResponse {
  projects: AdminProjectItem[];
  reviews: (AdminReviewItem & { projectTitle: string })[];
  ratingLimitMode: RatingLimitMode;
  stats: {
    totalProjects: number;
    visibleProjects: number;
    totalReviews: number;
    hiddenReviews: number;
    totalNfcTaps: number;
    totalQrScans: number;
  };
}
