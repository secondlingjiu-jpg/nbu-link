import type { Advisor, MatchBreakdown, Post, SmartMatchQuery, UserProfile } from "./types";

/**
 * Lightweight bilingual (Chinese + English) tokenizer.
 * Extracts normalized ASCII words and Chinese 2-character n-grams
 * so matching works reliably without external NLP dependencies.
 */
export function tokenizeText(input: string): Set<string> {
  const normalized = input.toLowerCase().trim();
  const tokens = new Set<string>();
  if (!normalized) return tokens;

  // English / numeric tokens
  const asciiMatches = normalized.match(/[a-z0-9+#.]{2,}/g) ?? [];
  for (const word of asciiMatches) {
    tokens.add(word);
  }

  // Chinese sequences -> 2-char and 3-char overlapping grams
  const zhChunks = normalized.match(/[\u4e00-\u9fa5]{2,}/g) ?? [];
  for (const chunk of zhChunks) {
    tokens.add(chunk);
    for (let i = 0; i <= chunk.length - 2; i++) {
      tokens.add(chunk.slice(i, i + 2));
    }
  }

  return tokens;
}

function intersectTokens(a: Set<string>, b: Set<string>): string[] {
  const matches: string[] = [];
  for (const token of a) {
    if (b.has(token)) {
      matches.push(token);
    }
  }
  return matches;
}

/**
 * Computes a deterministic, explainable match score (0-99) between
 * a logged-in user (or guest query) and a plaza post.
 */
export function computePostMatch(
  post: Post,
  user: UserProfile | null,
  query?: SmartMatchQuery
): MatchBreakdown {
  const reasons: string[] = [];
  const matchedKeywords = new Set<string>();

  // Baseline for guests without query
  if (!user && !query?.text && !query?.skills?.length && !query?.track) {
    const isFresh = Date.now() - new Date(post.createdAt).getTime() < 7 * 86_400_000;
    const baseScore = isFresh ? 78 : 72;
    return {
      score: baseScore,
      reasons: ["完善个人技能名片后可解锁精准跨专业匹配度"],
      crossMajorSynergy: false,
      matchedKeywords: [],
    };
  }

  let score = 42;
  let crossMajorSynergy = false;

  const userSkills = new Set([
    ...(user?.skills ?? []),
    ...(user?.seekingRoles ?? []),
    ...(query?.skills ?? []),
    ...(query?.neededRoles ?? []),
  ]);
  const userTokens = tokenizeText(
    [
      ...(user?.skills ?? []),
      ...(user?.seekingRoles ?? []),
      ...(user?.preferredTracks ?? []),
      user?.major ?? "",
      user?.bio ?? "",
      query?.text ?? "",
      ...(query?.skills ?? []),
      ...(query?.neededRoles ?? []),
    ].join(" ")
  );

  const postSkillText = [
    ...post.neededRoles,
    ...post.tags,
    post.title,
    post.summary,
    post.description,
  ].join(" ");
  const postTokens = tokenizeText(postSkillText);

  // 1. Role & skill alignment (up to +28 pts)
  let exactRoleHits = 0;
  for (const role of post.neededRoles) {
    const roleTokens = tokenizeText(role);
    const hits = intersectTokens(userTokens, roleTokens);
    if (hits.length > 0 || userSkills.has(role)) {
      exactRoleHits += 1;
      matchedKeywords.add(role);
    }
  }
  if (exactRoleHits > 0) {
    score += Math.min(28, exactRoleHits * 14);
    reasons.push(
      post.kind === "recruit"
        ? `技能契合团队紧缺角色（${Array.from(matchedKeywords).slice(0, 2).join("、")}）`
        : `能力方向与你的需求高度重合`
    );
  }

  // 2. Semantic keyword overlap (up to +14 pts)
  const tokenHits = intersectTokens(userTokens, postTokens);
  if (tokenHits.length > 0) {
    score += Math.min(14, Math.round(Math.sqrt(tokenHits.length) * 4.5));
    for (const kw of tokenHits.slice(0, 3)) {
      if (kw.length >= 2) matchedKeywords.add(kw);
    }
  }

  // 3. Cross-major complementarity bonus (up to +12 pts)
  const viewerCollege = query?.college || user?.college || "";
  if (viewerCollege && viewerCollege !== post.college) {
    crossMajorSynergy = true;
    score += 12;
    reasons.push(`跨学院互补：${viewerCollege} × ${post.college}`);
  } else if (viewerCollege && viewerCollege === post.college) {
    score += 4;
    reasons.push(`同院沟通便捷：${post.college}`);
  }

  // 4. Competition track alignment (up to +10 pts)
  const preferredTracks = new Set([
    ...(user?.preferredTracks ?? []),
    ...(query?.track ? [query.track] : []),
  ]);
  if (preferredTracks.has(post.track)) {
    score += 10;
    reasons.push(`目标赛道一致：${post.track}`);
  }

  // 5. Active freshness micro-boost (up to +4 pts)
  if (post.status === "open") {
    score += 3;
  }

  if (reasons.length === 0) {
    reasons.push("具备跨学科合作潜力，可浏览详情了解缺口");
  }

  return {
    score: Math.max(45, Math.min(99, Math.round(score))),
    reasons: reasons.slice(0, 3),
    crossMajorSynergy,
    matchedKeywords: Array.from(matchedKeywords).slice(0, 4),
  };
}

/**
 * Computes a deterministic, explainable match score between a student's
 * project brief / profile and a Ningbo University faculty advisor.
 */
export function computeAdvisorMatch(
  advisor: Advisor,
  query: SmartMatchQuery,
  user: UserProfile | null
): MatchBreakdown {
  const reasons: string[] = [];
  const matchedKeywords = new Set<string>();

  const queryCorpus = [
    query.text ?? "",
    query.track ?? "",
    query.college ?? "",
    ...(query.skills ?? []),
    ...(query.neededRoles ?? []),
    ...(user?.skills ?? []),
    ...(user?.preferredTracks ?? []),
    user?.major ?? "",
  ]
    .join(" ")
    .trim();

  if (!queryCorpus) {
    return {
      score: 76,
      reasons: [`${advisor.college} · ${advisor.researchAreas.slice(0, 2).join(" / ")}`],
      crossMajorSynergy: false,
      matchedKeywords: advisor.researchAreas.slice(0, 2),
    };
  }

  let score = 40;
  let crossMajorSynergy = false;
  const queryTokens = tokenizeText(queryCorpus);

  // 1. Research area & keyword overlap (up to +32 pts)
  const areaHits: string[] = [];
  for (const area of [...advisor.researchAreas, ...advisor.keywords]) {
    const areaTokens = tokenizeText(area);
    const hits = intersectTokens(queryTokens, areaTokens);
    if (hits.length > 0) {
      areaHits.push(area);
      matchedKeywords.add(area);
    }
  }
  if (areaHits.length > 0) {
    score += Math.min(32, areaHits.length * 10);
    reasons.push(`研究方向契合：${Array.from(new Set(areaHits)).slice(0, 2).join("、")}`);
  }

  // 2. Bio & achievements overlap (up to +12 pts)
  const advisorBodyTokens = tokenizeText(`${advisor.bio} ${advisor.achievements}`);
  const bodyHits = intersectTokens(queryTokens, advisorBodyTokens);
  if (bodyHits.length > 0) {
    score += Math.min(12, Math.round(Math.sqrt(bodyHits.length) * 4));
  }

  // 3. Competition track match (up to +12 pts) across all preferred tracks
  const targetTracks = new Set<string>([
    ...(query.track ? [query.track] : []),
    ...(user?.preferredTracks ?? []),
  ]);
  const matchedTrack = advisor.competitionTracks.find((t) => targetTracks.has(t));
  if (matchedTrack) {
    score += 12;
    reasons.push(`擅长指导「${matchedTrack}」`);
  }

  // 4. Cross-college advisory synergy (up to +8 pts)
  const studentCollege = query.college || user?.college;
  if (studentCollege && studentCollege !== advisor.college && areaHits.length > 0) {
    crossMajorSynergy = true;
    score += 8;
    reasons.push(`跨院联合指导优势（${advisor.college}）`);
  } else if (studentCollege && studentCollege === advisor.college) {
    score += 6;
    reasons.push(`本院导师，沟通衔接高效`);
  }

  if (reasons.length === 0) {
    reasons.push(`擅长领域：${advisor.researchAreas.slice(0, 2).join("、")}`);
  }

  return {
    score: Math.max(46, Math.min(99, Math.round(score))),
    reasons: reasons.slice(0, 3),
    crossMajorSynergy,
    matchedKeywords: Array.from(matchedKeywords).slice(0, 4),
  };
}
