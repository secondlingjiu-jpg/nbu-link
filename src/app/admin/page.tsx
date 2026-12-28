"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface AdminReport {
  id: string;
  post_id: string;
  reason: string;
  detail: string;
  status: string;
  created_at: string;
  post_title: string;
  post_status: string;
  moderation_locked: number;
  reporter_name: string;
  author_id: string;
  author_name: string;
}

interface AdminPost {
  id: string;
  title: string;
  track: string;
  college: string;
  status: string;
  moderation_locked: number;
  deadline: string;
  author_name: string;
  open_reports: number;
}

interface AdminUser {
  id: string;
  maskedContact: string;
  contactType: string;
  displayName: string;
  college: string;
  major: string;
  grade: string;
  isBanned: boolean;
  createdAt: string;
}

interface AdminData {
  stats: {
    totalUsers: number;
    totalPosts: number;
    openReports: number;
    totalAdvisors: number;
  };
  reports: AdminReport[];
  posts: AdminPost[];
  users: AdminUser[];
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"reports" | "posts" | "users">("reports");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      if (res.ok) {
        setData((await res.json()) as AdminData);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.isAdmin) {
      void loadData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadData]);

  const runAction = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      setNotice(json.message ?? json.error ?? "已完成");
      if (res.ok) await loadData();
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen max-w-6xl mx-auto p-6">
        <div className="liquid-glass rounded-[28px] p-10 text-center text-sm text-[var(--text-secondary)]">
          加载管理后台...
        </div>
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="min-h-screen max-w-2xl mx-auto p-6 flex items-center justify-center">
        <div className="liquid-glass rounded-[28px] p-10 text-center space-y-4 w-full">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold">仅限管理员访问</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            请在生产环境 `.env` 中配置 `ADMIN_ACCOUNTS` 后使用管理员账号登录。
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl apple-btn-primary text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回广场</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen max-w-6xl mx-auto p-5 md:p-7 space-y-5">
      <div className="liquid-glass rounded-[28px] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="w-9 h-9 rounded-full liquid-glass-subtle flex items-center justify-center hover:brightness-105"
            aria-label="返回广场"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight">NBU Link 管理后台</h1>
            <p className="text-xs text-[var(--text-tertiary)]">
              当前管理员：{user.displayName}（{user.contactAccount}）
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction({ action: "run_maintenance" })}
            className="px-3.5 py-2 rounded-2xl liquid-glass-subtle text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105"
          >
            <Wrench className="w-3.5 h-3.5 text-[var(--apple-blue)]" />
            <span>执行过期下架与孤儿清理</span>
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3.5 py-2 rounded-2xl apple-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>刷新</span>
          </button>
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {[
            { label: "待处理举报", value: data.stats.openReports, accent: "text-rose-500" },
            { label: "广场卡片", value: data.stats.totalPosts, accent: "text-[var(--apple-blue)]" },
            { label: "注册用户", value: data.stats.totalUsers, accent: "text-emerald-500" },
            { label: "宁大导师", value: data.stats.totalAdvisors, accent: "text-indigo-500" },
          ].map((s) => (
            <div key={s.label} className="liquid-glass rounded-[22px] p-4">
              <div className="text-xs text-[var(--text-tertiary)]">{s.label}</div>
              <div className={`text-2xl font-bold tabular-nums mt-1 ${s.accent}`}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {notice && (
        <div className="px-4 py-3 rounded-2xl bg-[var(--apple-blue)]/12 border border-[var(--apple-blue)]/25 text-xs font-semibold text-[var(--apple-blue)]">
          {notice}
        </div>
      )}

      <div className="inline-flex p-1 rounded-2xl liquid-glass">
        {(
          [
            { id: "reports", label: `举报队列 (${data?.stats.openReports ?? 0})` },
            { id: "posts", label: `卡片管理 (${data?.posts.length ?? 0})` },
            { id: "users", label: `用户管理 (${data?.users.length ?? 0})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === item.id
                ? "bg-[var(--apple-blue)] text-white"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {data && tab === "reports" && (
        <div className="space-y-3">
          {data.reports.length === 0 ? (
            <div className="liquid-glass rounded-[24px] p-10 text-center text-sm text-[var(--text-secondary)]">
              暂无举报记录
            </div>
          ) : (
            data.reports.map((r) => (
              <div
                key={r.id}
                className="liquid-glass rounded-[24px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-300">
                      {r.reason}
                    </span>
                    <span className="text-sm font-bold">{r.post_title}</span>
                    <span className="text-xs text-[var(--text-tertiary)]">
                      状态：{r.status === "open" ? "待处理" : r.status === "resolved" ? "已违规下架" : "已驳回"}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    举报人：{r.reporter_name} · 发帖人：{r.author_name}
                    {r.detail ? ` · 说明：${r.detail}` : ""}
                  </div>
                </div>
                {r.status === "open" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ action: "resolve_report", postId: r.post_id })}
                      className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      确认违规锁帖
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ action: "dismiss_report", postId: r.post_id })}
                      className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-xs font-semibold cursor-pointer"
                    >
                      驳回并恢复
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {data && tab === "posts" && (
        <div className="space-y-3">
          {data.posts.map((p) => (
            <div
              key={p.id}
              className="liquid-glass rounded-[24px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold">{p.title}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
                    {p.status === "open" ? "招募中" : p.moderation_locked ? "违规锁定" : "已关闭"}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-tertiary)]">
                  {p.author_name} · {p.college} · {p.track} · 截止 {p.deadline}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction({
                      action: "toggle_post_lock",
                      postId: p.id,
                      locked: !p.moderation_locked,
                    })
                  }
                  className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {p.moderation_locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{p.moderation_locked ? "解锁" : "锁帖"}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction({ action: "delete_post", postId: p.id })}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>删除</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {data && tab === "users" && (
        <div className="space-y-3">
          {data.users.map((u) => (
            <div
              key={u.id}
              className="liquid-glass rounded-[24px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{u.displayName}</span>
                  <span className="text-xs text-[var(--text-tertiary)] font-mono">
                    {u.maskedContact}
                  </span>
                  {u.isBanned && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-500">
                      已封禁
                    </span>
                  )}
                </div>
                <div className="text-xs text-[var(--text-tertiary)]">
                  {u.college} · {u.major} · {u.grade}
                </div>
              </div>
              {u.id !== user.id && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction({
                      action: "toggle_user_ban",
                      userId: u.id,
                      banned: !u.isBanned,
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    u.isBanned
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                      : "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                  }`}
                >
                  {u.isBanned ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                  <span>{u.isBanned ? "解除封禁" : "封禁账号"}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
