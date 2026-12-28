"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, BellRing, CheckCircle2, GraduationCap, ShieldCheck } from "lucide-react";
import type { ApplicationWithDetails, PostWithMatch } from "@/domain/types";
import { useAuth } from "@/contexts/AuthContext";
import { AppSidebar, type AppSection } from "@/components/layout/AppSidebar";
import { TopFilterBar, type PlazaFilterState } from "@/components/layout/TopFilterBar";
import { MasonryPlaza } from "@/components/plaza/MasonryPlaza";
import { PostDetailModal } from "@/components/plaza/PostDetailModal";
import { CreatePostModal } from "@/components/plaza/CreatePostModal";
import { AdvisorHub } from "@/components/advisors/AdvisorHub";
import { ApplicationsPanel } from "@/components/workspace/ApplicationsPanel";
import { ProfilePanel } from "@/components/workspace/ProfilePanel";
import { AuthModal } from "@/components/auth/AuthModal";

const DEFAULT_FILTERS: PlazaFilterState = {
  q: "",
  kind: "all",
  track: "all",
  college: "all",
  role: "all",
  sort: "smart",
};

export default function NbuLinkApp() {
  const { user, setUser } = useAuth();
  const [activeSection, setActiveSection] = useState<AppSection>("plaza");
  const [filters, setFilters] = useState<PlazaFilterState>(DEFAULT_FILTERS);
  const [posts, setPosts] = useState<PostWithMatch[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<PostWithMatch | null>(null);
  const postsAbortRef = useRef<AbortController | null>(null);
  const prevApprovedIdsRef = useRef<string>("");

  const [sentApps, setSentApps] = useState<ApplicationWithDetails[]>([]);
  const [receivedApps, setReceivedApps] = useState<ApplicationWithDetails[]>([]);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [advisorQuery, setAdvisorQuery] = useState("");
  const [advisorTrack, setAdvisorTrack] = useState("all");
  const [applicationsTab, setApplicationsTab] = useState<"received" | "sent">("received");
  const [seenUnlockedCount, setSeenUnlockedCount] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!user) {
      setSeenUnlockedCount(0);
      return;
    }
    const saved = Number(window.localStorage.getItem(`nbu-seen-unlocked-${user.id}`) || "0");
    setSeenUnlockedCount(Number.isFinite(saved) ? saved : 0);
  }, [user]);

  const fetchPosts = useCallback(async () => {
    postsAbortRef.current?.abort();
    const controller = new AbortController();
    postsAbortRef.current = controller;
    setPostsLoading(true);
    try {
      const params = new URLSearchParams({
        kind: filters.kind,
        track: filters.track,
        college: filters.college,
        role: filters.role,
        sort: filters.sort,
      });
      if (filters.q.trim()) params.set("q", filters.q.trim());

      const res = await fetch(`/api/posts?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { posts: PostWithMatch[] };
        setPosts(data.posts);
        setSelectedPost((prev) =>
          prev ? data.posts.find((p) => p.id === prev.id) ?? null : null
        );
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        console.error("Failed to fetch posts:", err);
      }
    } finally {
      if (postsAbortRef.current === controller) {
        setPostsLoading(false);
      }
    }
  }, [filters]);

  const fetchApplications = useCallback(async () => {
    if (!user) {
      setSentApps([]);
      setReceivedApps([]);
      prevApprovedIdsRef.current = "";
      return;
    }
    const res = await fetch("/api/applications", { cache: "no-store" });
    if (res.status === 401) {
      // Session expired or logged out in another tab: immediately clear sensitive state
      setUser(null);
      setSentApps([]);
      setReceivedApps([]);
      prevApprovedIdsRef.current = "";
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as {
        sent: ApplicationWithDetails[];
        received: ApplicationWithDetails[];
      };
      setSentApps(data.sent);
      setReceivedApps(data.received);

      // If an application's approval status changed, immediately refresh posts & open detail modal
      const approvedIds = data.sent
        .filter((a) => a.status === "approved")
        .map((a) => a.id)
        .sort()
        .join(",");
      if (prevApprovedIdsRef.current && approvedIds !== prevApprovedIdsRef.current) {
        void fetchPosts();
      }
      prevApprovedIdsRef.current = approvedIds;
    }
  }, [user, setUser, fetchPosts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchPosts();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchPosts, user]);

  useEffect(() => {
    void fetchApplications();
    if (!user) return;
    const onFocus = () => void fetchApplications();
    const interval = window.setInterval(() => void fetchApplications(), 30_000);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchApplications, user]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchPosts(), fetchApplications()]);
  }, [fetchPosts, fetchApplications]);

  const handleOpenCreatePost = () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setCreateModalOpen(true);
  };

  const handleMatchAdvisorsForPost = (post: PostWithMatch) => {
    setAdvisorQuery(`${post.title} ${post.tags.join(" ")}`);
    setAdvisorTrack(post.track);
    setActiveSection("advisors");
  };

  const pendingReviewCount = receivedApps.filter((a) => a.status === "pending").length;
  const approvedSentCount = sentApps.filter((a) => a.status === "approved").length;
  const newlyUnlockedCount = Math.max(0, approvedSentCount - seenUnlockedCount);

  useEffect(() => {
    if (
      user &&
      activeSection === "applications" &&
      applicationsTab === "sent" &&
      approvedSentCount > seenUnlockedCount
    ) {
      setSeenUnlockedCount(approvedSentCount);
      window.localStorage.setItem(`nbu-seen-unlocked-${user.id}`, String(approvedSentCount));
    }
  }, [user, activeSection, applicationsTab, approvedSentCount, seenUnlockedCount]);

  const openApplications = (targetTab: "received" | "sent") => {
    setApplicationsTab(targetTab);
    setActiveSection("applications");
    if (targetTab === "sent" && user && approvedSentCount > seenUnlockedCount) {
      setSeenUnlockedCount(approvedSentCount);
      window.localStorage.setItem(`nbu-seen-unlocked-${user.id}`, String(approvedSentCount));
    }
  };

  return (
    <div className="min-h-screen max-w-[1640px] mx-auto px-4 py-5 md:px-6 lg:px-7">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <AppSidebar
          activeSection={activeSection}
          onSelectSection={(sec) => {
            if (sec === "applications") {
              openApplications(pendingReviewCount > 0 ? "received" : "sent");
            } else {
              setActiveSection(sec);
            }
          }}
          onOpenCreatePost={handleOpenCreatePost}
          onOpenAuth={() => setAuthModalOpen(true)}
          pendingReviewCount={pendingReviewCount}
          newlyUnlockedCount={newlyUnlockedCount}
        />

        <main className="flex-1 min-w-0 w-full space-y-5">
          {user && (pendingReviewCount > 0 || newlyUnlockedCount > 0) && activeSection !== "applications" && (
            <div className="rounded-[24px] px-5 py-3.5 bg-gradient-to-r from-[var(--apple-pink)]/16 via-[var(--apple-orange)]/12 to-[var(--apple-blue)]/14 border border-[var(--apple-pink)]/30 backdrop-blur-xl shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="relative flex h-8 w-8 rounded-full bg-[var(--apple-pink)] text-white items-center justify-center shrink-0 shadow-sm">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--apple-pink)] opacity-35" />
                  <BellRing className="w-4 h-4 relative" />
                </span>
                <div className="text-xs md:text-sm font-semibold text-[var(--text-primary)]">
                  {pendingReviewCount > 0 && (
                    <span>你有 {pendingReviewCount} 条跨专业组队申请待审核</span>
                  )}
                  {pendingReviewCount > 0 && newlyUnlockedCount > 0 && <span> · </span>}
                  {newlyUnlockedCount > 0 && (
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {newlyUnlockedCount} 个项目已通过并解锁群码
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {pendingReviewCount > 0 && (
                  <button
                    type="button"
                    onClick={() => openApplications("received")}
                    className="px-3.5 py-1.5 rounded-xl bg-[var(--apple-pink)] text-white text-xs font-semibold hover:brightness-105 transition cursor-pointer"
                  >
                    立即审核（{pendingReviewCount}）
                  </button>
                )}
                {newlyUnlockedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => openApplications("sent")}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1 hover:brightness-105 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>查看已解锁群码</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {activeSection === "plaza" && (
            <>
              <div className="liquid-glass rounded-[28px] px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="text-lg md:text-xl font-bold tracking-tight">
                    {user
                      ? `${user.displayName} · ${user.college}`
                      : "宁波大学跨专业组队广场"}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    竞赛与创业团队招募 · 审核通过后解锁联系方式
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {user && (pendingReviewCount > 0 || newlyUnlockedCount > 0) && (
                    <button
                      type="button"
                      onClick={() => openApplications(pendingReviewCount > 0 ? "received" : "sent")}
                      className="px-3.5 py-2 rounded-2xl bg-[var(--apple-pink)]/15 border border-[var(--apple-pink)]/35 text-[var(--apple-pink)] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[var(--apple-pink)]/22 transition cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>申请通知 ({pendingReviewCount + newlyUnlockedCount})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveSection("advisors")}
                    className="px-4 py-2 rounded-2xl liquid-glass-subtle text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:border-[var(--apple-blue)]/40 transition cursor-pointer"
                  >
                    <GraduationCap className="w-4 h-4 text-[var(--apple-blue)]" />
                    <span>匹配导师</span>
                  </button>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="px-4 py-2 rounded-2xl apple-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{process.env.NEXT_PUBLIC_DEMO_MODE !== "false" ? "演示账号登录" : "登录 / 注册"}</span>
                    </button>
                  )}
                </div>
              </div>

              <TopFilterBar
                filters={filters}
                onChange={setFilters}
                totalCount={posts.length}
              />

              <MasonryPlaza
                posts={posts}
                loading={postsLoading}
                onSelectPost={setSelectedPost}
                onOpenCreate={handleOpenCreatePost}
              />
            </>
          )}

          {activeSection === "advisors" && (
            <AdvisorHub
              initialQuery={advisorQuery}
              initialTrack={advisorTrack}
              posts={posts}
            />
          )}

          {activeSection === "applications" && (
            <ApplicationsPanel
              sent={sentApps}
              received={receivedApps}
              initialTab={applicationsTab}
              onRefresh={refreshAll}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}

          {activeSection === "profile" && (
            <ProfilePanel
              onOpenAuth={() => setAuthModalOpen(true)}
              onProfileUpdated={refreshAll}
            />
          )}
        </main>
      </div>

      <PostDetailModal
        post={selectedPost}
        onClose={() => setSelectedPost(null)}
        onApplied={refreshAll}
        onOpenAuth={() => setAuthModalOpen(true)}
        onMatchAdvisorsForPost={handleMatchAdvisorsForPost}
      />

      <CreatePostModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={refreshAll}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={refreshAll}
      />

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-6 right-6 z-30 px-3.5 py-2.5 rounded-full liquid-glass-strong text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:scale-105 transition cursor-pointer"
          aria-label="回到顶部与筛选栏"
        >
          <ArrowUp className="w-3.5 h-3.5 text-[var(--apple-blue)]" />
          <span>回到顶部</span>
        </button>
      )}
    </div>
  );
}
