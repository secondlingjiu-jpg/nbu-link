"use client";

import { Award, Clock, ExternalLink, Info, ShieldCheck } from "lucide-react";
import type { AdvisorWithMatch } from "@/domain/types";
import { MatchBadge } from "@/components/ui/MatchBadge";

interface AdvisorCardProps {
  advisor: AdvisorWithMatch;
}

const ACCEPTING_MAP: Record<
  AdvisorWithMatch["acceptingStatus"],
  { label: string; className: string }
> = {
  open: {
    label: "活跃指导本科竞赛",
    className: "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  },
  selective: {
    label: "建议带原型/课题自荐",
    className: "bg-sky-500/14 text-sky-700 dark:text-sky-300 border-sky-500/25",
  },
  verify_needed: {
    label: "请核验当学期名额",
    className: "bg-amber-500/14 text-amber-700 dark:text-amber-300 border-amber-500/25",
  },
};

export function AdvisorCard({ advisor }: AdvisorCardProps) {
  const statusBadge = ACCEPTING_MAP[advisor.acceptingStatus];

  return (
    <article className="break-inside-avoid mb-5 liquid-glass-card rounded-[26px] p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500/85 to-indigo-600/85 text-white font-bold text-base flex items-center justify-center shrink-0 shadow-sm">
            {advisor.name.slice(0, 1)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold tracking-tight">{advisor.name}</h3>
              <span className="text-xs text-[var(--text-tertiary)] font-medium">
                {advisor.title}
              </span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate">
              {advisor.college}
              {advisor.department ? ` · ${advisor.department}` : ""}
            </div>
          </div>
        </div>
        <MatchBadge
          score={advisor.match.score}
          crossMajorSynergy={advisor.match.crossMajorSynergy}
          compact
        />
      </div>

      {advisor.match.reasons.length > 0 && (
        <div className="px-3 py-2 rounded-2xl bg-[var(--apple-blue)]/8 border border-[var(--apple-blue)]/18 text-xs text-[var(--text-secondary)] space-y-0.5">
          {advisor.match.reasons.map((r) => (
            <div key={r}>• {r}</div>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-[var(--text-tertiary)]">研究方向</div>
        <div className="flex flex-wrap gap-1.5">
          {advisor.researchAreas.map((area) => (
            <span
              key={area}
              className="px-2.5 py-1 rounded-xl text-[11px] font-medium bg-black/[0.05] dark:bg-white/[0.09] text-[var(--text-primary)]"
            >
              {area}
            </span>
          ))}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{advisor.bio}</p>

      {advisor.achievements && (
        <div className="flex items-start gap-2 text-xs text-[var(--text-secondary)] liquid-glass-subtle rounded-2xl p-3">
          <Award className="w-4 h-4 text-[var(--apple-orange)] shrink-0 mt-0.5" />
          <span className="leading-relaxed">{advisor.achievements}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusBadge.className}`}
        >
          {statusBadge.label}
        </span>
        {advisor.competitionTracks.slice(0, 3).map((track) => (
          <span
            key={track}
            className="px-2 py-0.5 rounded-full text-[11px] bg-[var(--apple-blue)]/10 text-[var(--apple-blue)]"
          >
            {track}
          </span>
        ))}
      </div>

      {advisor.contactHint && (
        <div className="flex items-start gap-1.5 text-[11px] text-[var(--text-tertiary)] leading-relaxed">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{advisor.contactHint}</span>
        </div>
      )}

      <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="inline-flex items-center gap-1.5 text-[var(--text-tertiary)]">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>{advisor.sourceLabel}</span>
          <span>·</span>
          <span className="inline-flex items-center gap-0.5 tabular-nums">
            <Clock className="w-3 h-3" />
            核验于 {advisor.verifiedAt}
          </span>
        </div>
        <a
          href={advisor.officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[var(--apple-blue)] hover:underline"
        >
          <span>官网核验最新履历</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </article>
  );
}
