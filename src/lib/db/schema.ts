import type { DatabaseSync } from "node:sqlite";
import { encryptField, hashLookupKey } from "@/lib/crypto";

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      contact_account TEXT NOT NULL,
      contact_account_hash TEXT NOT NULL UNIQUE,
      contact_type TEXT NOT NULL DEFAULT 'wechat',
      notification_email TEXT NOT NULL DEFAULT '',
      is_banned INTEGER NOT NULL DEFAULT 0,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      college TEXT NOT NULL,
      major TEXT NOT NULL,
      grade TEXT NOT NULL,
      skills_json TEXT NOT NULL DEFAULT '[]',
      seeking_roles_json TEXT NOT NULL DEFAULT '[]',
      preferred_tracks_json TEXT NOT NULL DEFAULT '[]',
      bio TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('recruit', 'seeking')),
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      description TEXT NOT NULL,
      track TEXT NOT NULL,
      college TEXT NOT NULL,
      needed_roles_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      team_size_current INTEGER NOT NULL DEFAULT 1,
      team_size_target INTEGER NOT NULL DEFAULT 5,
      deadline TEXT NOT NULL DEFAULT '招满即止',
      cover_theme TEXT NOT NULL DEFAULT 'aurora-blue',
      cover_tagline TEXT NOT NULL DEFAULT '',
      poster_url TEXT NOT NULL DEFAULT '',
      contact_wechat TEXT NOT NULL DEFAULT '',
      contact_qq TEXT NOT NULL DEFAULT '',
      group_qr_label TEXT NOT NULL DEFAULT '',
      group_qr_payload TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
      moderation_locked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      applicant_id TEXT NOT NULL,
      role_applied TEXT NOT NULL,
      pitch TEXT NOT NULL,
      portfolio_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      captain_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (post_id, applicant_id),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (applicant_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS advisors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      college TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT '',
      research_areas_json TEXT NOT NULL DEFAULT '[]',
      competition_tracks_json TEXT NOT NULL DEFAULT '[]',
      achievements TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      keywords_json TEXT NOT NULL DEFAULT '[]',
      official_url TEXT NOT NULL,
      source_label TEXT NOT NULL,
      verified_at TEXT NOT NULL,
      enriched_at TEXT NOT NULL DEFAULT '',
      accepting_status TEXT NOT NULL DEFAULT 'verify_needed',
      contact_hint TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS qr_uploads (
      filename TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      post_id TEXT,
      mime_type TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS poster_uploads (
      filename TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      post_id TEXT,
      mime_type TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      reporter_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
      created_at TEXT NOT NULL,
      UNIQUE (post_id, reporter_id),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_posts_kind_status ON posts(kind, status);
    CREATE INDEX IF NOT EXISTS idx_reports_post ON reports(post_id);
    CREATE INDEX IF NOT EXISTS idx_resets_user ON password_resets(user_id);
    CREATE INDEX IF NOT EXISTS idx_posts_track ON posts(track);
    CREATE INDEX IF NOT EXISTS idx_applications_post ON applications(post_id);
    CREATE INDEX IF NOT EXISTS idx_applications_applicant ON applications(applicant_id);
    CREATE INDEX IF NOT EXISTS idx_advisors_college ON advisors(college);
  `);

  // Additive migrations for existing SQLite databases
  const safeAlter = (sql: string) => {
    try {
      db.exec(sql);
    } catch {
      // Already applied
    }
  };

  safeAlter(`ALTER TABLE posts ADD COLUMN poster_url TEXT NOT NULL DEFAULT ''`);
  safeAlter(`ALTER TABLE posts ADD COLUMN moderation_locked INTEGER NOT NULL DEFAULT 0`);
  safeAlter(`ALTER TABLE advisors ADD COLUMN enriched_at TEXT NOT NULL DEFAULT ''`);
  safeAlter(`ALTER TABLE users ADD COLUMN contact_account_hash TEXT NOT NULL DEFAULT ''`);
  safeAlter(`ALTER TABLE users ADD COLUMN notification_email TEXT NOT NULL DEFAULT ''`);
  safeAlter(`ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0`);

  // Migrate any legacy plaintext user contact_account rows to encrypted + hashed
  const legacyUsers = db
    .prepare(
      `SELECT id, contact_account, contact_account_hash FROM users WHERE contact_account_hash = '' OR contact_account NOT LIKE 'enc:v1:%'`
    )
    .all() as unknown as Array<{
    id: string;
    contact_account: string;
    contact_account_hash: string;
  }>;

  if (legacyUsers.length > 0) {
    const updateUser = db.prepare(
      `UPDATE users SET contact_account = ?, contact_account_hash = ? WHERE id = ?`
    );
    for (const u of legacyUsers) {
      if (!u.contact_account.startsWith("enc:v1:")) {
        updateUser.run(
          encryptField(u.contact_account),
          hashLookupKey(u.contact_account),
          u.id
        );
      }
    }
  }
}
