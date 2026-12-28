"use client";

import Link from "next/link";
import {
  Compass,
  GraduationCap,
  Inbox,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Shield,
  Sparkles,
  Sun,
  UserCircle2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";

export type AppSection = "plaza" | "advisors" | "applications" | "profile";

interface AppSidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onOpenCreatePost: () => void;
  onOpenAuth: () => void;
  pendingReviewCount: number;
  newlyUnlockedCount: number;
}

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  icon: typeof Compass;
}> = [
  { id: "plaza", label: "跨界广场", icon: Compass },
  { id: "advisors", label: "导师库", icon: GraduationCap },
  { id: "applications", label: "申请与解锁", icon: Inbox },
  { id: "profile", label: "技能名片", icon: UserCircle2 },
];

export function AppSidebar({
  activeSection,
  onSelectSection,
  onOpenCreatePost,
  onOpenAuth,
  pendingReviewCount,
  newlyUnlockedCount,
}: AppSidebarProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const totalNoticeCount = pendingReviewCount + newlyUnlockedCount;

  return (
    <aside className="w-full lg:w-[272px] lg:shrink-0 lg:sticky lg:top-5 lg:h-[calc(100vh-2.5rem)] flex flex-col gap-4">
      <div className="liquid-glass rounded-[28px] p-5 flex flex-col h-full justify-between gap-5">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl apple-btn-primary flex items-center justify-center shadow-md">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-[17px] font-semibold tracking-tight leading-tight">
                  NBU Link
                </h1>
                <p className="text-[11px] text-[var(--text-tertiary)] font-medium">
                  宁大跨界广场
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "light" ? "深色模式" : "浅色模式"}
              className="w-9 h-9 rounded-full liquid-glass-subtle flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCreatePost}
            className="w-full py-2.5 px-4 rounded-2xl apple-btn-primary text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>发布招募 / 自荐</span>
          </button>

          <nav className="grid grid-cols-2 lg:grid-cols-1 gap-1.5" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`group flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-left transition-all cursor-pointer ${
                    isActive
                      ? "bg-[var(--apple-blue)]/14 text-[var(--apple-blue)] border border-[var(--apple-blue)]/25 shadow-sm"
                      : item.id === "applications" && totalNoticeCount > 0
                        ? "bg-[var(--apple-pink)]/10 text-[var(--text-primary)] border border-[var(--apple-pink)]/30 shadow-sm hover:bg-[var(--apple-pink)]/16"
                        : "hover:bg-white/40 dark:hover:bg-white/8 text-[var(--text-secondary)] border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <Icon
                        className={`w-[18px] h-[18px] ${
                          isActive
                            ? "text-[var(--apple-blue)]"
                            : item.id === "applications" && totalNoticeCount > 0
                              ? "text-[var(--apple-pink)]"
                              : "text-[var(--text-tertiary)] group-hover:text-[var(--text-primary)]"
                        }`}
                      />
                      {item.id === "applications" && totalNoticeCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--apple-pink)] opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--apple-pink)]" />
                        </span>
                      )}
                    </div>
                    <span className={`text-[14px] font-medium truncate ${isActive ? "text-[var(--apple-blue)]" : "text-[var(--text-primary)]"}`}>
                      {item.label}
                    </span>
                  </div>
                  {item.id === "applications" && totalNoticeCount > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-[var(--apple-pink)] text-white tabular-nums shadow-sm">
                      {totalNoticeCount}
                    </span>
                  )}
                </button>
              );
            })}

            {user?.isAdmin && (
              <Link
                href="/admin"
                className="group flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-left text-[var(--text-secondary)] hover:bg-white/40 dark:hover:bg-white/8 border border-transparent transition-all"
              >
                <Shield className="w-[18px] h-[18px] text-[var(--text-tertiary)] group-hover:text-[var(--apple-blue)] shrink-0" />
                <span className="text-[14px] font-medium text-[var(--text-primary)] truncate">
                  管理后台
                </span>
              </Link>
            )}
          </nav>
        </div>

        <div className="liquid-glass-subtle rounded-2xl p-3.5">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-white font-semibold text-sm flex items-center justify-center shrink-0">
                  {user.displayName.slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{user.displayName}</div>
                  <div className="text-[11px] text-[var(--text-tertiary)] truncate">
                    {user.college} · {user.grade}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {user.skills.slice(0, 3).map((skill) => (
                  <span
                    key={skill}
                    className="px-2 py-0.5 rounded-full text-[10px] bg-black/5 dark:bg-white/10 text-[var(--text-secondary)]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full py-1.5 px-3 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>退出登录</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                登录后可发布招募、申请进群并查看匹配度。
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full py-2 px-3 rounded-xl liquid-glass text-xs font-semibold text-[var(--apple-blue)] flex items-center justify-center gap-1.5 hover:brightness-105 transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>登录 / 注册</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
