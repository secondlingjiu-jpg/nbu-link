"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  GraduationCap,
  Search,
  Sparkles,
} from "lucide-react";
import { COMPETITION_TRACKS, NBU_COLLEGES } from "@/domain/constants";
import type { AdvisorWithMatch, PostWithMatch } from "@/domain/types";
import type { AdvisorSyncMeta } from "@/lib/advisorSync";
import { useAuth } from "@/contexts/AuthContext";
import { AdvisorCard } from "./AdvisorCard";

interface AdvisorHubProps {
  initialQuery: string;
  initialTrack: string;
  posts: PostWithMatch[];
}

const PAGE_SIZE = 24;

export function AdvisorHub({
  initialQuery,
  initialTrack,
  posts,
}: AdvisorHubProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState(initialQuery);
  const [college, setCollege] = useState("all");
  const [track, setTrack] = useState(initialTrack || "all");
  const [advisors, setAdvisors] = useState<AdvisorWithMatch[]>([]);
  const [syncMeta, setSyncMeta] = useState<AdvisorSyncMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (initialTrack) setTrack(initialTrack);
  }, [initialTrack]);

  const fetchAdvisors = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (college !== "all") params.set("college", college);
      if (track !== "all") params.set("track", track);

      const res = await fetch(`/api/advisors?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          advisors: AdvisorWithMatch[];
          syncMeta: AdvisorSyncMeta;
        };
        setAdvisors(data.advisors);
        setSyncMeta(data.syncMeta);
        setVisibleCount(PAGE_SIZE);
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        console.error("Failed to load advisors:", err);
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [query, college, track, user?.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAdvisors();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchAdvisors]);

  const visibleAdvisors = advisors.slice(0, visibleCount);
  const hasMore = visibleCount < advisors.length;

  return (
    <section className="space-y-5">
      <div className="liquid-glass rounded-[28px] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-xl font-bold tracking-tight inline-flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-[var(--apple-blue)]" />
            <span>导师匹配</span>
          </h2>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full liquid-glass-subtle text-xs text-[var(--text-secondary)]">
            <Clock className="w-3.5 h-3.5 text-emerald-500" />
            <span>
              {syncMeta?.lastSyncedAt
                ? `每日自动更新 · 上次同步 ${syncMeta.lastSyncedAt} · 共 ${syncMeta.totalAdvisors} 位`
                : `服务端每日自动同步 · 共 ${advisors.length} 位`}
            </span>
          </div>
        </div>

        {syncMeta && syncMeta.sources.some((s) => s.status === "ok" && s.discovered > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {syncMeta.sources
              .filter((s) => s.status === "ok" && s.discovered > 0)
              .map((src) => (
                <span
                  key={src.college}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>
                    {src.college} {src.discovered} 位
                  </span>
                </span>
              ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索研究方向或关键词"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl text-sm apple-input"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
            >
              <option value="all">全部学院</option>
              {NBU_COLLEGES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={track}
              onChange={(e) => setTrack(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
            >
              <option value="all">全部赛道</option>
              {COMPETITION_TRACKS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {posts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-tertiary)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--apple-blue)]" />
              按项目匹配：
            </span>
            {posts.slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setQuery(`${p.title} ${p.tags.join(" ")}`);
                  setTrack(p.track);
                }}
                className="px-2.5 py-1 rounded-full text-[11px] liquid-glass-subtle hover:border-[var(--apple-blue)]/40 text-[var(--text-secondary)] hover:text-[var(--apple-blue)] transition cursor-pointer"
              >
                {p.title.slice(0, 14)}…
              </button>
            ))}
            <span className="ml-auto text-xs text-[var(--text-tertiary)] tabular-nums">
              匹配结果 {advisors.length} 位
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="columns-1 md:columns-2 xl:columns-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="break-inside-avoid mb-5 liquid-glass rounded-[26px] h-64 animate-pulse" />
          ))}
        </div>
      ) : advisors.length === 0 ? (
        <div className="liquid-glass rounded-[26px] p-10 text-center text-sm text-[var(--text-secondary)]">
          当前筛选下暂无匹配导师。
        </div>
      ) : (
        <>
          <div className="columns-1 md:columns-2 xl:columns-3 gap-5">
            {visibleAdvisors.map((advisor) => (
              <AdvisorCard key={advisor.id} advisor={advisor} />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-6 py-2.5 rounded-2xl liquid-glass text-xs font-semibold text-[var(--apple-blue)] hover:brightness-105 transition cursor-pointer"
              >
                加载更多（已显示 {visibleAdvisors.length} / {advisors.length} 位）
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
