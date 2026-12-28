export type PostKind = "recruit" | "seeking";
export type PostStatus = "open" | "closed";
export type ApplicationStatus = "pending" | "approved" | "rejected";
export type ContactType = "wechat" | "phone" | "email" | "qq";

export interface UserProfile {
  id: string;
  contactAccount: string;
  contactType: ContactType;
  notificationEmail: string;
  isAdmin: boolean;
  isBanned: boolean;
  displayName: string;
  college: string;
  major: string;
  grade: string;
  skills: string[];
  seekingRoles: string[];
  preferredTracks: string[];
  bio: string;
  createdAt: string;
}

export interface PostAuthorSummary {
  id: string;
  displayName: string;
  college: string;
  major: string;
  grade: string;
}

export interface MatchBreakdown {
  score: number;
  reasons: string[];
  crossMajorSynergy: boolean;
  matchedKeywords: string[];
}

export interface Post {
  id: string;
  authorId: string;
  author: PostAuthorSummary;
  kind: PostKind;
  title: string;
  summary: string;
  description: string;
  track: string;
  college: string;
  neededRoles: string[];
  tags: string[];
  teamSizeCurrent: number;
  teamSizeTarget: number;
  deadline: string;
  coverTheme: string;
  coverTagline: string;
  posterUrl: string;
  status: PostStatus;
  moderationLocked: boolean;
  applicantCount: number;
  createdAt: string;
  unlockedContact?: {
    contactWechat: string;
    contactQq: string;
    groupQrLabel: string;
    groupQrPayload: string;
  };
  viewerApplicationStatus?: ApplicationStatus | null;
  viewerCaptainNote?: string;
}

export interface PostWithMatch extends Post {
  match: MatchBreakdown;
}

export interface ApplicationWithDetails {
  id: string;
  postId: string;
  postTitle: string;
  postTrack: string;
  postKind: PostKind;
  applicantId: string;
  applicant: {
    displayName: string;
    college: string;
    major: string;
    grade: string;
    skills: string[];
    contactAccount?: string;
    contactType?: ContactType;
  };
  captain: {
    id: string;
    displayName: string;
    college: string;
    major: string;
  };
  roleApplied: string;
  pitch: string;
  portfolioNote: string;
  status: ApplicationStatus;
  captainNote: string;
  createdAt: string;
  updatedAt: string;
  unlockedContact?: {
    contactWechat: string;
    contactQq: string;
    groupQrLabel: string;
    groupQrPayload: string;
  };
}

export interface Advisor {
  id: string;
  name: string;
  title: string;
  college: string;
  department: string;
  researchAreas: string[];
  competitionTracks: string[];
  achievements: string;
  bio: string;
  keywords: string[];
  officialUrl: string;
  sourceLabel: string;
  verifiedAt: string;
  acceptingStatus: "open" | "selective" | "verify_needed";
  contactHint: string;
}

export interface AdvisorWithMatch extends Advisor {
  match: MatchBreakdown;
}

export interface SmartMatchQuery {
  text?: string;
  track?: string;
  college?: string;
  skills?: string[];
  neededRoles?: string[];
}
