import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export interface CollegeSyncResult {
  college: string;
  url: string;
  status: "ok" | "unreachable";
  discovered: number;
  enriched: number;
  note?: string;
}

export interface AdvisorSyncMeta {
  lastSyncedAt: string | null;
  lastAttemptAt: string | null;
  lastSyncedEpochMs: number;
  totalAdvisors: number;
  lastAddedOrUpdated: number;
  sources: CollegeSyncResult[];
}

interface FacultySourceConfig {
  college: string;
  url: string;
  defaultTracks: string[];
  defaultKeywords: string[];
  maxEnrichPerCycle: number;
}

const NBU_FACULTY_SOURCES: FacultySourceConfig[] = [
  {
    college: "人工智能学院",
    url: "https://eecs.nbu.edu.cn/szdw/jsml.htm",
    defaultTracks: ["中国国际大学生创新大赛", "挑战杯", "蓝桥杯 / ACM", "国家级大创"],
    defaultKeywords: ["人工智能", "计算机", "通信", "视觉", "算法", "软件"],
    maxEnrichPerCycle: 14,
  },
  {
    college: "机械工程与智能制造学院",
    url: "https://eng.nbu.edu.cn/engweb/szdw/qzjs.htm",
    defaultTracks: ["挑战杯", "国家级大创", "中国国际大学生创新大赛"],
    defaultKeywords: ["智能制造", "机械工程", "机器人", "力学", "硬件"],
    maxEnrichPerCycle: 14,
  },
  {
    college: "海洋学院",
    url: "https://hyxy.nbu.edu.cn/hyweb/szdw/jsml1.htm",
    defaultTracks: ["挑战杯", "国家级大创", "跨学科科研合作"],
    defaultKeywords: ["海洋", "水产", "生物医药", "海洋生态"],
    maxEnrichPerCycle: 14,
  },
  {
    college: "数学与统计学院",
    url: "https://math.nbu.edu.cn/szdw/qtjs/qtjs.htm",
    defaultTracks: ["数学建模", "国家级大创", "蓝桥杯 / ACM"],
    defaultKeywords: ["数学建模", "运筹优化", "统计", "算法", "数据科学"],
    maxEnrichPerCycle: 12,
  },
  {
    college: "法学院",
    url: "https://fxy.nbu.edu.cn/szdw/jsfc1.htm",
    defaultTracks: ["创业孵化项目", "挑战杯", "中国国际大学生创新大赛"],
    defaultKeywords: ["知识产权", "法律合规", "商法", "国际经济法", "版权"],
    maxEnrichPerCycle: 10,
  },
  {
    college: "商学院",
    url: "https://nbubs.nbu.edu.cn/szdw/szgk.htm",
    defaultTracks: ["中国国际大学生创新大赛", "挑战杯", "创业孵化项目"],
    defaultKeywords: ["商业模式", "金融", "企业管理", "创新创业", "数字经济"],
    maxEnrichPerCycle: 10,
  },
];

interface ParsedFacultyLink {
  name: string;
  title: string;
  profileUrl: string;
}

const TITLE_REGEX = /(教授|副教授|研究员|副研究员|讲师|特聘教授|博士生导师|硕士生导师)/;
const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;

// Share single-flight lock via globalThis across Next.js server bundles (instrumentation & API routes)
const globalSyncState = globalThis as unknown as {
  nbuInFlightSync?: Promise<AdvisorSyncMeta> | null;
};

function stripHtmlPreserveLines(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(?:\/p|\/div|\/li|\/tr|\/h[1-6]|br\s*\/?)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function stripInlineHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseFacultyLinks(html: string, baseUrl: string): ParsedFacultyLink[] {
  const results: ParsedFacultyLink[] = [];
  const seen = new Set<string>();
  const linkRegex = /<a[^>]+href=["']([^"']*info\/\d+\/\d+\.htm[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const rawHref = match[1]?.trim();
    const rawText = stripInlineHtml(match[2] ?? "");
    if (!rawHref || !rawText || rawText.length < 2 || rawText.length > 26) continue;

    const titleMatch = rawText.match(TITLE_REGEX);
    const cleanedName = rawText
      .replace(TITLE_REGEX, "")
      .replace(/[\s·\-()（）\d]/g, "")
      .trim();

    if (!/^[\u4e00-\u9fa5]{2,4}$/.test(cleanedName)) continue;

    let profileUrl: string;
    try {
      profileUrl = new URL(rawHref, baseUrl).toString();
    } catch {
      continue;
    }

    if (seen.has(cleanedName)) continue;
    seen.add(cleanedName);

    results.push({
      name: cleanedName,
      title: titleMatch ? titleMatch[1] : "专任教师",
      profileUrl,
    });
  }

  return results;
}

interface EnrichedProfile {
  researchAreas: string[];
  bio: string;
  achievements: string;
  email: string | null;
}

async function fetchDetailProfile(url: string): Promise<EnrichedProfile | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NBULinkBot/1.0; +https://www.nbu.edu.cn)",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const linesText = stripHtmlPreserveLines(html);

    // Match research direction within a single line/block so it doesn't swallow funding/project sections
    const researchMatch = linesText.match(
      /(?:主要研究方向|研究方向|研究领域|科研方向)[：:\s]+([^\n。；;]{3,90})/
    );
    const researchAreas = researchMatch
      ? researchMatch[1]
          .split(/[、,，;；/]+/)
          .map((s) => s.trim())
          .filter(
            (s) =>
              s.length >= 2 &&
              s.length <= 20 &&
              !/\d{4}/.test(s) &&
              !/(项目|基金|主持|论文|经费)/.test(s)
          )
          .slice(0, 5)
      : [];

    const emailMatch = linesText.match(/[a-zA-Z0-9._%+-]+@nbu\.edu\.cn/i);
    const email = emailMatch ? emailMatch[0].toLowerCase() : null;

    const bioMatch = linesText.match(/(?:个人简介|教师简介|简介|基本情况)[：:\s]+([^\n]{18,220}?。)/);
    const bio = bioMatch ? bioMatch[1].trim() : "";

    const achieveMatch = linesText.match(/(?:主持|发表|入选|获得|承担)[^\n。]{10,120}。/);
    const achievements = achieveMatch ? achieveMatch[0].trim() : "";

    return { researchAreas, bio, achievements, email };
  } catch {
    return null;
  }
}

function formatShanghaiDateTime(): string {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

export function getAdvisorSyncMeta(db: DatabaseSync): AdvisorSyncMeta {
  const totalAdvisors = (
    db.prepare(`SELECT COUNT(*) AS count FROM advisors`).get() as { count: number }
  ).count;

  const row = db
    .prepare(`SELECT value_json FROM sync_meta WHERE key = 'advisors_sync'`)
    .get() as { value_json: string } | undefined;

  if (!row) {
    return {
      lastSyncedAt: null,
      lastAttemptAt: null,
      lastSyncedEpochMs: 0,
      totalAdvisors,
      lastAddedOrUpdated: 0,
      sources: [],
    };
  }

  try {
    const parsed = JSON.parse(row.value_json) as AdvisorSyncMeta;
    return {
      ...parsed,
      lastAttemptAt: parsed.lastAttemptAt ?? parsed.lastSyncedAt ?? null,
      lastSyncedEpochMs: parsed.lastSyncedEpochMs ?? 0,
      totalAdvisors,
    };
  } catch {
    return {
      lastSyncedAt: null,
      lastAttemptAt: null,
      lastSyncedEpochMs: 0,
      totalAdvisors,
      lastAddedOrUpdated: 0,
      sources: [],
    };
  }
}

export function isAdvisorSyncDue(db: DatabaseSync): boolean {
  const meta = getAdvisorSyncMeta(db);
  if (!meta.lastSyncedEpochMs) return true;
  return Date.now() - meta.lastSyncedEpochMs >= DAILY_INTERVAL_MS;
}

export async function syncAdvisorsFromNbu(
  db: DatabaseSync,
  options?: { force?: boolean }
): Promise<AdvisorSyncMeta> {
  if (globalSyncState.nbuInFlightSync) {
    return globalSyncState.nbuInFlightSync;
  }

  if (!options?.force && !isAdvisorSyncDue(db)) {
    return getAdvisorSyncMeta(db);
  }

  globalSyncState.nbuInFlightSync = runNbuCrawl(db).finally(() => {
    globalSyncState.nbuInFlightSync = null;
  });

  return globalSyncState.nbuInFlightSync;
}

async function runNbuCrawl(db: DatabaseSync): Promise<AdvisorSyncMeta> {
  const prevMeta = getAdvisorSyncMeta(db);
  const attemptAt = formatShanghaiDateTime();
  const nowEpochMs = Date.now();
  const sourceResults: CollegeSyncResult[] = [];
  let totalUpserted = 0;

  const findExisting = db.prepare(
    `SELECT id, enriched_at FROM advisors WHERE name = ? AND college = ?`
  );

  // Insert with fallback defaults; on conflict NEVER overwrite real profile details with fallback templates
  const insertOrTouchBasic = db.prepare(`
    INSERT INTO advisors (
      id, name, title, college, department, research_areas_json,
      competition_tracks_json, achievements, bio, keywords_json,
      official_url, source_label, verified_at, enriched_at, accepting_status, contact_hint
    ) VALUES (?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, '宁大官网自动同步', ?, '', 'verify_needed', ?)
    ON CONFLICT(id) DO UPDATE SET
      title = CASE WHEN excluded.title != '专任教师' THEN excluded.title ELSE advisors.title END,
      official_url = excluded.official_url,
      verified_at = excluded.verified_at
  `);

  const updateEnrichedDetail = db.prepare(`
    UPDATE advisors
    SET research_areas_json = CASE WHEN ? != '' THEN ? ELSE research_areas_json END,
        keywords_json = CASE WHEN ? != '' THEN ? ELSE keywords_json END,
        bio = CASE WHEN ? != '' THEN ? ELSE bio END,
        achievements = CASE WHEN ? != '' THEN ? ELSE achievements END,
        accepting_status = CASE WHEN ? = 1 THEN 'open' ELSE accepting_status END,
        contact_hint = CASE WHEN ? != '' THEN ? ELSE contact_hint END,
        enriched_at = ?
    WHERE id = ?
  `);

  for (const source of NBU_FACULTY_SOURCES) {
    try {
      const res = await fetch(source.url, {
        signal: AbortSignal.timeout(7000),
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; NBULinkBot/1.0; +https://www.nbu.edu.cn)",
        },
      });
      if (!res.ok) {
        sourceResults.push({
          college: source.college,
          url: source.url,
          status: "unreachable",
          discovered: 0,
          enriched: 0,
          note: `HTTP ${res.status}`,
        });
        continue;
      }

      const html = await res.text();
      const parsedLinks = parseFacultyLinks(html, source.url);
      if (parsedLinks.length === 0) {
        sourceResults.push({
          college: source.college,
          url: source.url,
          status: "ok",
          discovered: 0,
          enriched: 0,
        });
        continue;
      }

      const idMap = new Map<string, string>();
      const toEnrich: ParsedFacultyLink[] = [];

      for (const item of parsedLinks) {
        const existing = findExisting.get(item.name, source.college) as
          | { id: string; enriched_at: string }
          | undefined;

        const id =
          existing?.id ??
          `adv_sync_${createHash("sha256")
            .update(`${source.college}_${item.name}`)
            .digest("hex")
            .slice(0, 14)}`;

        idMap.set(item.name, id);

        insertOrTouchBasic.run(
          id,
          item.name,
          item.title,
          source.college,
          `${source.college}师资`,
          JSON.stringify(source.defaultKeywords.slice(0, 3)),
          JSON.stringify(source.defaultTracks),
          `宁波大学${source.college}${item.title}，数据同步自学院官网师资名录。`,
          JSON.stringify(source.defaultKeywords),
          item.profileUrl,
          attemptAt,
          "点击官网链接查看最新邮箱与课题动态"
        );
        totalUpserted += 1;

        // Cursor-based enrichment: only pick faculty not yet enriched so quota never starves
        if (!existing?.enriched_at && toEnrich.length < source.maxEnrichPerCycle) {
          toEnrich.push(item);
        }
      }

      let enrichedCount = 0;
      for (let i = 0; i < toEnrich.length; i += 4) {
        const batch = toEnrich.slice(i, i + 4);
        const details = await Promise.all(
          batch.map((item) => fetchDetailProfile(item.profileUrl))
        );

        batch.forEach((item, idx) => {
          const detail = details[idx];
          const id = idMap.get(item.name);
          if (!id) return;

          if (detail) {
            const areasJson =
              detail.researchAreas.length > 0 ? JSON.stringify(detail.researchAreas) : "";
            const keywordsJson =
              detail.researchAreas.length > 0
                ? JSON.stringify(Array.from(new Set([...detail.researchAreas, ...source.defaultKeywords])))
                : "";
            const emailHint = detail.email ? `官网公开邮箱：${detail.email}` : "";

            updateEnrichedDetail.run(
              areasJson,
              areasJson,
              keywordsJson,
              keywordsJson,
              detail.bio,
              detail.bio,
              detail.achievements,
              detail.achievements,
              detail.researchAreas.length > 0 ? 1 : 0,
              emailHint,
              emailHint,
              attemptAt,
              id
            );
            enrichedCount += 1;
          } else {
            // Mark attempted so unreachable detail pages don't permanently block the queue
            db.prepare(`UPDATE advisors SET enriched_at = ? WHERE id = ?`).run(attemptAt, id);
          }
        });
      }

      sourceResults.push({
        college: source.college,
        url: source.url,
        status: "ok",
        discovered: parsedLinks.length,
        enriched: enrichedCount,
      });
    } catch {
      sourceResults.push({
        college: source.college,
        url: source.url,
        status: "unreachable",
        discovered: 0,
        enriched: 0,
        note: "连接超时",
      });
    }
  }

  const totalAdvisors = (
    db.prepare(`SELECT COUNT(*) AS count FROM advisors`).get() as { count: number }
  ).count;

  // Only advance the 24h cooldown timestamp if at least one source actually discovered faculty
  const anySucceeded = sourceResults.some((s) => s.status === "ok" && s.discovered > 0);

  const meta: AdvisorSyncMeta = {
    lastSyncedAt: anySucceeded ? attemptAt : prevMeta.lastSyncedAt,
    lastAttemptAt: attemptAt,
    lastSyncedEpochMs: anySucceeded ? nowEpochMs : prevMeta.lastSyncedEpochMs,
    totalAdvisors,
    lastAddedOrUpdated: totalUpserted,
    sources: sourceResults,
  };

  db.prepare(
    `INSERT INTO sync_meta (key, value_json, updated_at)
     VALUES ('advisors_sync', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
  ).run(JSON.stringify(meta), new Date().toISOString());

  return meta;
}
