"use client";

import { Search, SlidersHorizontal, Sparkles, Clock } from "lucide-react";
import { COMPETITION_TRACKS, NBU_COLLEGES, ROLE_CATEGORIES } from "@/domain/constants";

export interface PlazaFilterState {
  q: string;
  kind: "all" | "recruit" | "seeking";
  track: string;
  college: string;
  role: string;
  sort: "smart" | "latest";
}

interface TopFilterBarProps {
  filters: PlazaFilterState;
  onChange: (next: PlazaFilterState) => void;
  totalCount: number;
}

export function TopFilterBar({ filters, onChange, totalCount }: TopFilterBarProps) {
  return (
    <div className="liquid-glass rounded-[26px] p-4 space-y-3.5">
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => onChange({ ...filters, q: e.target.value })}
            placeholder="搜索项目、技能或学院"
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl text-sm apple-input"
          />
        </div>

        <div className="inline-flex p-1 rounded-2xl liquid-glass-subtle shrink-0">
          {(
            [
              { id: "all", label: "全部" },
              { id: "recruit", label: "找队友" },
              { id: "seeking", label: "找队伍" },
            ] as const
          ).map((tab) => {
            const active = filters.kind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChange({ ...filters, kind: tab.id })}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-white dark:bg-white/18 text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex p-1 rounded-2xl liquid-glass-subtle shrink-0">
          <button
            type="button"
            onClick={() => onChange({ ...filters, sort: "smart" })}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
              filters.sort === "smart"
                ? "bg-[var(--apple-blue)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>匹配度</span>
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...filters, sort: "latest" })}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
              filters.sort === "latest"
                ? "bg-white dark:bg-white/18 text-[var(--text-primary)] shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>最新</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-tertiary)]">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          筛选
        </span>

        <select
          aria-label="按赛道筛选"
          value={filters.track}
          onChange={(e) => onChange({ ...filters, track: e.target.value })}
          className="px-3 py-1.5 rounded-xl text-xs font-medium apple-input cursor-pointer"
        >
          <option value="all">全部赛道</option>
          {COMPETITION_TRACKS.map((track) => (
            <option key={track} value={track}>
              {track}
            </option>
          ))}
        </select>

        <select
          aria-label="按角色筛选"
          value={filters.role}
          onChange={(e) => onChange({ ...filters, role: e.target.value })}
          className="px-3 py-1.5 rounded-xl text-xs font-medium apple-input cursor-pointer"
        >
          <option value="all">全部角色</option>
          {ROLE_CATEGORIES.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>

        <select
          aria-label="按学院筛选"
          value={filters.college}
          onChange={(e) => onChange({ ...filters, college: e.target.value })}
          className="px-3 py-1.5 rounded-xl text-xs font-medium apple-input cursor-pointer"
        >
          <option value="all">全部学院</option>
          {NBU_COLLEGES.map((college) => (
            <option key={college} value={college}>
              {college}
            </option>
          ))}
        </select>

        {(filters.track !== "all" ||
          filters.role !== "all" ||
          filters.college !== "all" ||
          filters.q.trim() !== "") && (
          <button
            type="button"
            onClick={() =>
              onChange({
                q: "",
                kind: "all",
                track: "all",
                college: "all",
                role: "all",
                sort: filters.sort,
              })
            }
            className="text-xs font-medium text-[var(--apple-blue)] hover:underline px-2 cursor-pointer"
          >
            重置条件
          </button>
        )}

        <span className="ml-auto text-xs text-[var(--text-tertiary)] tabular-nums">
          {totalCount} 条
        </span>
      </div>
    </div>
  );
}
