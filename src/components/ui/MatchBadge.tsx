"use client";

import { Sparkles } from "lucide-react";

interface MatchBadgeProps {
  score: number;
  crossMajorSynergy?: boolean;
  compact?: boolean;
}

export function MatchBadge({
  score,
  crossMajorSynergy = false,
  compact = false,
}: MatchBadgeProps) {
  const tierColor =
    score >= 85
      ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/14 border-emerald-500/25"
      : score >= 70
        ? "text-sky-600 dark:text-sky-400 bg-sky-500/14 border-sky-500/25"
        : "text-slate-600 dark:text-slate-300 bg-slate-500/12 border-slate-500/20";

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center gap-1 rounded-full border font-semibold tabular-nums backdrop-blur-md ${tierColor} ${
          compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
        }`}
      >
        <Sparkles className="w-3 h-3" />
        <span>匹配 {score}%</span>
      </span>
      {crossMajorSynergy && (
        <span
          className={`inline-flex items-center rounded-full border border-violet-500/25 bg-violet-500/14 text-violet-700 dark:text-violet-300 font-medium ${
            compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
          }`}
        >
          跨专业互补
        </span>
      )}
    </div>
  );
}
