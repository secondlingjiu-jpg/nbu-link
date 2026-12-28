"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Flag,
  GraduationCap,
  ImagePlus,
  Lock,
  Power,
  Send,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { getCoverTheme } from "@/domain/constants";
import type { PostWithMatch } from "@/domain/types";
import { useAuth } from "@/contexts/AuthContext";
import { MatchBadge } from "@/components/ui/MatchBadge";
import { QrCodePreview } from "@/components/ui/QrCodePreview";

interface PostDetailModalProps {
  post: PostWithMatch | null;
  onClose: () => void;
  onApplied: () => Promise<void>;
  onOpenAuth: () => void;
  onMatchAdvisorsForPost: (post: PostWithMatch) => void;
}

export function PostDetailModal({
  post,
  onClose,
  onApplied,
  onOpenAuth,
  onMatchAdvisorsForPost,
}: PostDetailModalProps) {
  const { user } = useAuth();
  const [roleApplied, setRoleApplied] = useState("");
  const [pitch, setPitch] = useState("");
  const [portfolioNote, setPortfolioNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("广告引流");
  const [reportDetail, setReportDetail] = useState("");
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  useEffect(() => {
    setRoleApplied("");
    setPitch("");
    setPortfolioNote("");
    setFeedback(null);
    setShowReport(false);
    setReportDetail("");
    setReportFeedback(null);
  }, [post?.id]);

  if (!post) return null;

  const handleUpdatePoster = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPoster(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const up = await fetch("/api/uploads/poster", { method: "POST", body: formData });
      const data = (await up.json()) as { url?: string };
      if (up.ok && data.url) {
        const res = await fetch(`/api/posts/${post.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ posterUrl: data.url }),
        });
        if (res.ok) await onApplied();
      }
    } finally {
      setUploadingPoster(false);
      e.target.value = "";
    }
  };

  const theme = getCoverTheme(post.coverTheme);
  const isAuthor = Boolean(user && user.id === post.authorId);
  const effectiveRole = roleApplied || post.neededRoles[0] || "跨专业核心成员";

  const handleTogglePostStatus = async () => {
    setManaging(true);
    setFeedback(null);
    try {
      const nextStatus = post.status === "open" ? "closed" : "open";
      const res = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { error?: string };
      if (res.ok) {
        await onApplied();
      } else {
        setFeedback({ type: "err", text: data.error ?? "修改状态失败" });
      }
    } finally {
      setManaging(false);
    }
  };

  const handleDeletePost = async () => {
    setManaging(true);
    try {
      const res = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
      if (res.ok) {
        await onApplied();
        onClose();
      }
    } finally {
      setManaging(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId: post.id, reason: reportReason, detail: reportDetail }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setReportFeedback(data.message ?? data.error ?? "已提交");
    if (res.ok) {
      setReportDetail("");
      setShowReport(false);
    }
  };

  const handleCopy = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: post.id,
          roleApplied: effectiveRole,
          pitch,
          portfolioNote,
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "提交申请失败" });
      } else {
        setFeedback({
          type: "ok",
          text: data.message ?? "申请已发送，队长审核通过后将自动解锁群码与微信号。",
        });
        setPitch("");
        setPortfolioNote("");
        await onApplied();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl liquid-glass-strong rounded-[32px] overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div
          className="p-6 pb-5 border-b border-white/25 dark:border-white/10 relative"
          style={{ background: theme.gradient }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭详情"
            className="absolute right-5 top-5 w-9 h-9 rounded-full bg-white/70 dark:bg-black/35 backdrop-blur-md flex items-center justify-center hover:scale-105 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="space-y-3 pr-12">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-black/35">
                {post.kind === "recruit" ? "团队招募" : "个人自荐"}
              </span>
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-white/60 dark:bg-black/25">
                {post.track}
              </span>
              <MatchBadge
                score={post.match.score}
                crossMajorSynergy={post.match.crossMajorSynergy}
              />
            </div>

            <h2 className="text-xl md:text-2xl font-bold tracking-tight leading-snug">
              {post.title}
            </h2>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">
                发起人：{post.author.displayName}（{post.author.college} · {post.author.major} · {post.author.grade}）
              </span>
              {post.kind === "recruit" && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  当前 {post.teamSizeCurrent} / {post.teamSizeTarget} 人
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                截止：{post.deadline}
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {post.posterUrl && (
            <div className="rounded-3xl overflow-hidden border border-black/10 dark:border-white/10 bg-black/5">
              <img
                src={post.posterUrl}
                alt={post.title}
                className="w-full max-h-[380px] object-contain mx-auto"
              />
            </div>
          )}

          {/* Smart Match Insights + Quick Advisor Match */}
          <div className="liquid-glass-subtle rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[var(--apple-blue)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>智能匹配分析（{post.match.score}%）</span>
              </div>
              <ul className="text-xs text-[var(--text-secondary)] space-y-0.5">
                {post.match.reasons.map((reason) => (
                  <li key={reason}>• {reason}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onMatchAdvisorsForPost(post);
              }}
              className="px-3.5 py-2 rounded-xl liquid-glass text-xs font-semibold text-[var(--apple-blue)] inline-flex items-center gap-1.5 shrink-0 hover:brightness-105 transition cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              <span>智能匹配宁大指导老师</span>
            </button>
          </div>

          {/* Description */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold">项目与合作详情</h3>
            <p className="text-sm leading-7 text-[var(--text-secondary)] whitespace-pre-line">
              {post.description}
            </p>
          </div>

          {/* Roles & Tags */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-tertiary)]">
                {post.kind === "recruit" ? "招募角色缺口" : "可胜任角色"}
              </div>
              <div className="flex flex-wrap gap-2">
                {post.neededRoles.map((role) => (
                  <span
                    key={role}
                    className="px-3 py-1 rounded-xl text-xs font-medium bg-[var(--apple-blue)]/12 text-[var(--apple-blue)] border border-[var(--apple-blue)]/20"
                  >
                    {role}
                  </span>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-tertiary)]">
                关键词标签
              </div>
              <div className="flex flex-wrap gap-1.5">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-xl text-xs bg-black/[0.05] dark:bg-white/[0.08] text-[var(--text-secondary)]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Contact Unlock Gate / Application Area */}
          <div className="pt-2 border-t border-black/[0.08] dark:border-white/[0.10] space-y-4">
            {isAuthor && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl liquid-glass-subtle">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  当前状态：{post.status === "open" ? "招募中" : "已关闭招募"}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 rounded-xl liquid-glass text-xs font-semibold text-[var(--apple-blue)] inline-flex items-center gap-1 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{uploadingPoster ? "上传中..." : post.posterUrl ? "更换海报" : "上传海报"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleUpdatePoster(e)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={managing || (post.status === "closed" && post.moderationLocked)}
                    onClick={() => void handleTogglePostStatus()}
                    className="px-3 py-1.5 rounded-xl liquid-glass text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>
                      {post.status === "open"
                        ? "招满关闭"
                        : post.moderationLocked
                          ? "举报锁定中"
                          : "重新开放"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={managing}
                    onClick={() => void handleDeletePost()}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>删除</span>
                  </button>
                </div>
              </div>
            )}
            {post.unlockedContact ? (
              <div className="rounded-3xl p-5 bg-emerald-500/10 border border-emerald-500/25 space-y-4">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {isAuthor
                      ? "你是本项目发起人（以下联系方式仅对你审核通过的申请人解锁）"
                      : "队长已通过你的申请！微信号与项目群二维码已解锁"}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between">
                  <div className="space-y-2.5 flex-1">
                    {post.unlockedContact.contactWechat && (
                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-black/25">
                        <div>
                          <div className="text-[11px] text-[var(--text-tertiary)]">队长微信号</div>
                          <div className="text-sm font-semibold font-mono">
                            {post.unlockedContact.contactWechat}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy("wx", post.unlockedContact!.contactWechat)
                          }
                          className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-[var(--apple-blue)]/12 text-[var(--apple-blue)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === "wx" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === "wx" ? "已复制" : "复制"}</span>
                        </button>
                      </div>
                    )}

                    {post.unlockedContact.contactQq && (
                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-black/25">
                        <div>
                          <div className="text-[11px] text-[var(--text-tertiary)]">项目 QQ / 群号</div>
                          <div className="text-sm font-semibold font-mono">
                            {post.unlockedContact.contactQq}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy("qq", post.unlockedContact!.contactQq)
                          }
                          className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-[var(--apple-blue)]/12 text-[var(--apple-blue)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === "qq" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === "qq" ? "已复制" : "复制"}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <QrCodePreview
                    payload={post.unlockedContact.groupQrPayload}
                    label={post.unlockedContact.groupQrLabel || "项目群二维码"}
                    size={116}
                  />
                </div>
              </div>
            ) : post.viewerApplicationStatus === "pending" ? (
              <div className="rounded-3xl p-5 bg-amber-500/10 border border-amber-500/25 flex items-center gap-3 text-sm text-amber-800 dark:text-amber-200">
                <Lock className="w-5 h-5 shrink-0" />
                <div>
                  <div className="font-semibold">你的加入申请正在等待队长审核</div>
                  <p className="text-xs opacity-85 mt-0.5">
                    审核通过后，本页面及「申请与解锁」中心将立即自动展示队长微信号与项目群二维码。
                  </p>
                </div>
              </div>
            ) : post.viewerApplicationStatus === "rejected" ? (
              <div className="rounded-3xl p-5 bg-rose-500/10 border border-rose-500/25 space-y-1 text-sm text-rose-700 dark:text-rose-300">
                <div className="font-semibold">队长已审核：本次暂不合适</div>
                {post.viewerCaptainNote && (
                  <p className="text-xs opacity-90">队长留言：{post.viewerCaptainNote}</p>
                )}
              </div>
            ) : (
              <form onSubmit={(e) => void handleApply(e)} className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Lock className="w-4 h-4 text-[var(--apple-blue)]" />
                    <span>提交申请 · 队长审核通过后解锁微信号与群二维码</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      申请担任的角色
                    </label>
                    <select
                      value={effectiveRole}
                      onChange={(e) => setRoleApplied(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
                    >
                      {post.neededRoles.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                      <option value="跨专业综合协作成员">跨专业综合协作成员</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      作品集 / 经历（选填）
                    </label>
                    <input
                      type="text"
                      value={portfolioNote}
                      onChange={(e) => setPortfolioNote(e.target.value)}
                      placeholder="链接或简要说明"
                      className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    自荐说明
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    placeholder="说明个人优势与可投入时间"
                    className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input resize-none"
                  />
                </div>

                {feedback && (
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-xs font-medium ${
                      feedback.type === "ok"
                        ? "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-500/14 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                <div className="flex justify-end">
                  {user ? (
                    <button
                      type="submit"
                      disabled={submitting || post.status !== "open"}
                      className="px-6 py-2.5 rounded-2xl apple-btn-primary text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {post.status !== "open"
                          ? "已截止招募"
                          : submitting
                            ? "提交中..."
                            : "发送加入申请"}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="px-6 py-2.5 rounded-2xl apple-btn-primary text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>登录后发送申请</span>
                    </button>
                  )}
                </div>
              </form>
            )}

            {!isAuthor && (
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowReport((v) => !v)}
                  className="text-xs text-[var(--text-tertiary)] hover:text-rose-500 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>举报该内容</span>
                </button>
                {reportFeedback && (
                  <span className="text-xs text-[var(--text-secondary)]">{reportFeedback}</span>
                )}
              </div>
            )}

            {showReport && !isAuthor && (
              <form
                onSubmit={(e) => void handleReport(e)}
                className="rounded-2xl p-4 liquid-glass-subtle space-y-2.5"
              >
                <div className="text-xs font-semibold">举报该内容</div>
                <div className="flex flex-wrap gap-1.5">
                  {["广告引流", "信息虚假", "冒充导师/团队", "不当言论", "其他"].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReportReason(r)}
                      className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer ${
                        reportReason === r
                          ? "bg-rose-500 text-white"
                          : "bg-black/5 dark:bg-white/10 text-[var(--text-secondary)]"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={reportDetail}
                    onChange={(e) => setReportDetail(e.target.value)}
                    placeholder="补充说明（选填）"
                    className="flex-1 px-3 py-1.5 rounded-xl text-xs apple-input"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    提交
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
