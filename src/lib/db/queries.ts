import type { DatabaseSync } from "node:sqlite";
import { safeJsonArray } from "@/lib/auth";
import { decryptField } from "@/lib/crypto";
import type {
  Advisor,
  ApplicationStatus,
  ApplicationWithDetails,
  ContactType,
  Post,
  PostKind,
  PostStatus,
  UserProfile,
} from "@/domain/types";

interface RawPostRow {
  id: string;
  author_id: string;
  author_name: string;
  author_college: string;
  author_major: string;
  author_grade: string;
  kind: string;
  title: string;
  summary: string;
  description: string;
  track: string;
  college: string;
  needed_roles_json: string;
  tags_json: string;
  team_size_current: number;
  team_size_target: number;
  deadline: string;
  cover_theme: string;
  cover_tagline: string;
  poster_url: string;
  contact_wechat: string;
  contact_qq: string;
  group_qr_label: string;
  group_qr_payload: string;
  status: string;
  moderation_locked: number;
  created_at: string;
  applicant_count: number;
  viewer_app_status: string | null;
  viewer_captain_note: string | null;
}

function mapPostRow(row: RawPostRow, viewerId: string | null): Post {
  const isAuthor = Boolean(viewerId && viewerId === row.author_id);
  const viewerStatus = (row.viewer_app_status as ApplicationStatus | null) ?? null;
  const isUnlocked = isAuthor || viewerStatus === "approved";

  return {
    id: row.id,
    authorId: row.author_id,
    author: {
      id: row.author_id,
      displayName: row.author_name,
      college: row.author_college,
      major: row.author_major,
      grade: row.author_grade,
    },
    kind: row.kind as PostKind,
    title: row.title,
    summary: row.summary,
    description: row.description,
    track: row.track,
    college: row.college,
    neededRoles: safeJsonArray(row.needed_roles_json),
    tags: safeJsonArray(row.tags_json),
    teamSizeCurrent: row.team_size_current,
    teamSizeTarget: row.team_size_target,
    deadline: row.deadline,
    coverTheme: row.cover_theme,
    coverTagline: row.cover_tagline,
    posterUrl: row.poster_url ?? "",
    status: row.status as PostStatus,
    moderationLocked: Boolean(row.moderation_locked),
    applicantCount: row.applicant_count,
    createdAt: row.created_at,
    viewerApplicationStatus: viewerStatus,
    viewerCaptainNote: row.viewer_captain_note ?? undefined,
    unlockedContact: isUnlocked
      ? {
          contactWechat: decryptField(row.contact_wechat),
          contactQq: decryptField(row.contact_qq),
          groupQrLabel: row.group_qr_label,
          groupQrPayload: decryptField(row.group_qr_payload),
        }
      : undefined,
  };
}

export function listPostsForViewer(db: DatabaseSync, viewer: UserProfile | null): Post[] {
  const viewerId = viewer?.id ?? "";
  const rows = db
    .prepare(
      `SELECT p.*,
              u.display_name AS author_name,
              u.college AS author_college,
              u.major AS author_major,
              u.grade AS author_grade,
              (SELECT COUNT(*) FROM applications a WHERE a.post_id = p.id) AS applicant_count,
              (SELECT a2.status FROM applications a2 WHERE a2.post_id = p.id AND a2.applicant_id = ?) AS viewer_app_status,
              (SELECT a3.captain_note FROM applications a3 WHERE a3.post_id = p.id AND a3.applicant_id = ?) AS viewer_captain_note
       FROM posts p
       JOIN users u ON u.id = p.author_id
       ORDER BY p.created_at DESC`
    )
    .all(viewerId, viewerId) as unknown as RawPostRow[];

  return rows.map((row) => mapPostRow(row, viewer?.id ?? null));
}

export function getPostForViewer(
  db: DatabaseSync,
  postId: string,
  viewer: UserProfile | null
): Post | null {
  const viewerId = viewer?.id ?? "";
  const row = db
    .prepare(
      `SELECT p.*,
              u.display_name AS author_name,
              u.college AS author_college,
              u.major AS author_major,
              u.grade AS author_grade,
              (SELECT COUNT(*) FROM applications a WHERE a.post_id = p.id) AS applicant_count,
              (SELECT a2.status FROM applications a2 WHERE a2.post_id = p.id AND a2.applicant_id = ?) AS viewer_app_status,
              (SELECT a3.captain_note FROM applications a3 WHERE a3.post_id = p.id AND a3.applicant_id = ?) AS viewer_captain_note
       FROM posts p
       JOIN users u ON u.id = p.author_id
       WHERE p.id = ?`
    )
    .get(viewerId, viewerId, postId) as RawPostRow | undefined;

  return row ? mapPostRow(row, viewer?.id ?? null) : null;
}

interface RawAdvisorRow {
  id: string;
  name: string;
  title: string;
  college: string;
  department: string;
  research_areas_json: string;
  competition_tracks_json: string;
  achievements: string;
  bio: string;
  keywords_json: string;
  official_url: string;
  source_label: string;
  verified_at: string;
  accepting_status: string;
  contact_hint: string;
}

export function listAdvisors(db: DatabaseSync): Advisor[] {
  const rows = db
    .prepare(`SELECT * FROM advisors ORDER BY college ASC, name ASC`)
    .all() as unknown as RawAdvisorRow[];

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    title: r.title,
    college: r.college,
    department: r.department,
    researchAreas: safeJsonArray(r.research_areas_json),
    competitionTracks: safeJsonArray(r.competition_tracks_json),
    achievements: r.achievements,
    bio: r.bio,
    keywords: safeJsonArray(r.keywords_json),
    officialUrl: r.official_url,
    sourceLabel: r.source_label,
    verifiedAt: r.verified_at,
    acceptingStatus: r.accepting_status as Advisor["acceptingStatus"],
    contactHint: r.contact_hint,
  }));
}

interface RawApplicationRow {
  id: string;
  post_id: string;
  post_title: string;
  post_track: string;
  post_kind: string;
  post_contact_wechat: string;
  post_contact_qq: string;
  post_group_qr_label: string;
  post_group_qr_payload: string;
  applicant_id: string;
  applicant_name: string;
  applicant_college: string;
  applicant_major: string;
  applicant_grade: string;
  applicant_skills_json: string;
  applicant_contact_account: string;
  applicant_contact_type: string;
  captain_id: string;
  captain_name: string;
  captain_college: string;
  captain_major: string;
  role_applied: string;
  pitch: string;
  portfolio_note: string;
  status: string;
  captain_note: string;
  created_at: string;
  updated_at: string;
}

function mapApplicationRow(row: RawApplicationRow): ApplicationWithDetails {
  const isApproved = row.status === "approved";
  return {
    id: row.id,
    postId: row.post_id,
    postTitle: row.post_title,
    postTrack: row.post_track,
    postKind: row.post_kind as PostKind,
    applicantId: row.applicant_id,
    applicant: {
      displayName: row.applicant_name,
      college: row.applicant_college,
      major: row.applicant_major,
      grade: row.applicant_grade,
      skills: safeJsonArray(row.applicant_skills_json),
      // Only expose applicant contact info after mutual approval
      ...(isApproved
        ? {
            contactAccount: decryptField(row.applicant_contact_account),
            contactType: row.applicant_contact_type as ContactType,
          }
        : {}),
    },
    captain: {
      id: row.captain_id,
      displayName: row.captain_name,
      college: row.captain_college,
      major: row.captain_major,
    },
    roleApplied: row.role_applied,
    pitch: row.pitch,
    portfolioNote: row.portfolio_note,
    status: row.status as ApplicationStatus,
    captainNote: row.captain_note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    unlockedContact: isApproved
      ? {
          contactWechat: decryptField(row.post_contact_wechat),
          contactQq: decryptField(row.post_contact_qq),
          groupQrLabel: row.post_group_qr_label,
          groupQrPayload: decryptField(row.post_group_qr_payload),
        }
      : undefined,
  };
}

export function listApplicationsForUser(
  db: DatabaseSync,
  userId: string
): { sent: ApplicationWithDetails[]; received: ApplicationWithDetails[] } {
  const baseSelect = `
    SELECT a.id, a.post_id, a.applicant_id, a.role_applied, a.pitch, a.portfolio_note,
           a.status, a.captain_note, a.created_at, a.updated_at,
           p.title AS post_title, p.track AS post_track, p.kind AS post_kind,
           p.contact_wechat AS post_contact_wechat, p.contact_qq AS post_contact_qq,
           p.group_qr_label AS post_group_qr_label, p.group_qr_payload AS post_group_qr_payload,
           u_app.display_name AS applicant_name, u_app.college AS applicant_college,
           u_app.major AS applicant_major, u_app.grade AS applicant_grade,
           u_app.skills_json AS applicant_skills_json,
           u_app.contact_account AS applicant_contact_account,
           u_app.contact_type AS applicant_contact_type,
           u_cap.id AS captain_id, u_cap.display_name AS captain_name,
           u_cap.college AS captain_college, u_cap.major AS captain_major
    FROM applications a
    JOIN posts p ON p.id = a.post_id
    JOIN users u_app ON u_app.id = a.applicant_id
    JOIN users u_cap ON u_cap.id = p.author_id
  `;

  const sentRows = db
    .prepare(`${baseSelect} WHERE a.applicant_id = ? ORDER BY a.updated_at DESC`)
    .all(userId) as unknown as RawApplicationRow[];

  const receivedRows = db
    .prepare(`${baseSelect} WHERE p.author_id = ? ORDER BY a.created_at DESC`)
    .all(userId) as unknown as RawApplicationRow[];

  return {
    sent: sentRows.map(mapApplicationRow),
    received: receivedRows.map(mapApplicationRow),
  };
}
