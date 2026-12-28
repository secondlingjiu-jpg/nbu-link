"use client";

import { CheckCircle2, Clock, Lock, Users, XCircle } from "lucide-react";
import { getCoverTheme } from "@/domain/constants";
import type { PostWithMatch } from "@/domain/types";
import { MatchBadge } from "@/components/ui/MatchBadge";

interface PostCardProps {
  post: PostWithMatch;
  onSelect: (post: PostWithMatch) => void;
}

export function PostCard({ post, onSelect }: PostCardProps) {
  const theme = getCoverTheme(post.coverTheme);
  const isSeeking = post.kind === "seeking";
  const isUnlocked = Boolean(post.unlockedContact);
  const isClosed = post.status === "closed";

  return (
    <article
      onClick={() => onSelect(post)}
      className={`break-inside-avoid mb-5 liquid-glass-card rounded-[26px] overflow-hidden cursor-pointer group ${
        isClosed ? "opacity-75" : ""
      }`}
    >
      {post.posterUrl ? (
        <div className="relative overflow-hidden border-b border-white/25 dark:border-white/10">
          <img
            src={post.posterUrl}
            alt={post.title}
            loading="lazy"
            className="w-full max-h-72 object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between gap-2 bg-gradient-to-b from-black/50 to-transparent">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/85 dark:bg-black/55 text-[var(--text-primary)] backdrop-blur-md">
              {isClosed ? "已截止" : isSeeking ? "个人自荐" : "团队招募"}
            </span>
            <MatchBadge
              score={post.match.score}
              crossMajorSynergy={post.match.crossMajorSynergy}
              compact
            />
          </div>
          <div className="px-4 pt-3 pb-3.5 bg-gradient-to-t from-black/75 via-black/45 to-transparent absolute inset-x-0 bottom-0 text-white">
            <div className="text-[11px] font-medium opacity-85">{post.track}</div>
            <h3 className="text-[15px] font-semibold leading-snug tracking-tight mt-0.5">
              {post.title}
            </h3>
          </div>
        </div>
      ) : (
        <div
          className="relative p-4 pb-5 flex flex-col justify-between gap-4 border-b border-white/25 dark:border-white/10"
          style={{
            background: theme.gradient,
            minHeight: isSeeking ? "128px" : "148px",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/75 dark:bg-black/35 text-[var(--text-primary)] backdrop-blur-md shadow-xs">
              {isClosed ? "已截止" : isSeeking ? "个人自荐 · 找队伍" : "团队招募 · 找队友"}
            </span>
            <MatchBadge
              score={post.match.score}
              crossMajorSynergy={post.match.crossMajorSynergy}
              compact
            />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase opacity-80">
              <span>{post.track}</span>
              {post.coverTagline && (
                <>
                  <span>·</span>
                  <span>{post.coverTagline}</span>
                </>
              )}
            </div>
            <h3 className="text-[16px] font-semibold leading-snug tracking-tight text-[var(--text-primary)] group-hover:text-[var(--apple-blue)] transition-colors">
              {post.title}
            </h3>
          </div>
        </div>
      )}

      <div className="p-4 space-y-3.5">
        <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
          {post.summary}
        </p>

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--text-tertiary)]">
            {isSeeking ? "可担任角色" : "需求角色"}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {post.neededRoles.map((role) => (
              <span
                key={role}
                className="px-2.5 py-1 rounded-xl text-[11px] font-medium bg-[var(--apple-blue)]/10 text-[var(--apple-blue)] border border-[var(--apple-blue)]/18"
              >
                {role}
              </span>
            ))}
          </div>
        </div>

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-lg text-[11px] bg-black/[0.045] dark:bg-white/[0.08] text-[var(--text-secondary)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {post.match.reasons[0] && (
          <div className="px-3 py-2 rounded-2xl liquid-glass-subtle text-[11px] text-[var(--text-secondary)] leading-snug">
            {post.match.reasons[0]}
          </div>
        )}

        <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 dark:from-sky-500 dark:to-indigo-500 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {post.author.displayName.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{post.author.displayName}</div>
              <div className="text-[10px] text-[var(--text-tertiary)] truncate">
                {post.author.college} · {post.author.grade}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-[11px]">
            {!isSeeking && (
              <span className="inline-flex items-center gap-1 text-[var(--text-tertiary)] tabular-nums">
                <Users className="w-3.5 h-3.5" />
                {post.teamSizeCurrent}/{post.teamSizeTarget}
              </span>
            )}
            {isUnlocked ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/14 text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-3 h-3" />
                已解锁
              </span>
            ) : post.viewerApplicationStatus === "pending" ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/14 text-amber-600 dark:text-amber-400 font-medium">
                <Clock className="w-3 h-3" />
                审核中
              </span>
            ) : post.viewerApplicationStatus === "rejected" ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/14 text-rose-600 dark:text-rose-400 font-medium">
                <XCircle className="w-3 h-3" />
                未通过
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[var(--text-tertiary)]">
                <Lock className="w-3 h-3" />
                审后解锁
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
