"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Inbox,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { ApplicationWithDetails } from "@/domain/types";
import { useAuth } from "@/contexts/AuthContext";
import { QrCodePreview } from "@/components/ui/QrCodePreview";

interface ApplicationsPanelProps {
  sent: ApplicationWithDetails[];
  received: ApplicationWithDetails[];
  initialTab?: "received" | "sent";
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
}

export function ApplicationsPanel({
  sent,
  received,
  initialTab = "received",
  onRefresh,
  onOpenAuth,
}: ApplicationsPanelProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<"received" | "sent">(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="liquid-glass rounded-[28px] p-12 text-center space-y-4">
        <Inbox className="w-10 h-10 text-[var(--apple-blue)] mx-auto" />
        <h2 className="text-lg font-bold">登录后查看申请审核与已解锁的群二维码</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          队长审核通过后，申请人的联系方式解锁卡片会永久保存在这里。
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-2xl apple-btn-primary text-sm font-semibold cursor-pointer"
        >
          立即登录 / 联系方式注册
        </button>
      </div>
    );
  }

  const handleReview = async (id: string, status: "approved" | "rejected") => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          captainNote:
            notes[id]?.trim() ||
            (status === "approved"
              ? "欢迎加入团队！已为你解锁微信与项目群二维码，扫码进群同步分工。"
              : "非常感谢自荐，本次岗位已基本满员，期待下次合作！"),
        }),
      });
      if (res.ok) {
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const pendingCount = received.filter((a) => a.status === "pending").length;

  return (
    <section className="space-y-5">
      <div className="liquid-glass rounded-[28px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">申请与解锁</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            审核通过后自动解锁联系方式与群二维码
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl liquid-glass-subtle shrink-0">
          <button
            type="button"
            onClick={() => setTab("received")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              tab === "received"
                ? "bg-[var(--apple-blue)] text-white shadow-sm"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <span>队长审核收件箱</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-[10px] tabular-nums">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab("sent")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              tab === "sent"
                ? "bg-[var(--apple-blue)] text-white shadow-sm"
                : "text-[var(--text-secondary)]"
            }`}
          >
            <span>我的申请与已解锁群码</span>
            <span className="px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/15 text-[10px] tabular-nums">
              {sent.length}
            </span>
          </button>
        </div>
      </div>

      {tab === "received" ? (
        received.length === 0 ? (
          <div className="liquid-glass rounded-[26px] p-10 text-center text-sm text-[var(--text-secondary)]">
            还没有收到新的加入申请。发布一条招募卡片后，跨专业同学的申请将显示在这里。
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {received.map((app) => (
              <div key={app.id} className="liquid-glass rounded-[26px] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[var(--apple-blue)] font-semibold">
                      申请项目：{app.postTitle}
                    </div>
                    <h3 className="text-base font-bold mt-0.5">
                      {app.applicant.displayName} · {app.applicant.college}
                    </h3>
                    <div className="text-xs text-[var(--text-tertiary)]">
                      {app.applicant.major} · {app.applicant.grade} · 申请角色：{app.roleApplied}
                    </div>
                  </div>
                  <StatusPill status={app.status} />
                </div>

                {app.applicant.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {app.applicant.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-0.5 rounded-lg text-[11px] bg-black/[0.05] dark:bg-white/[0.09] text-[var(--text-secondary)]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="liquid-glass-subtle rounded-2xl p-3.5 space-y-1.5 text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">申请人自荐语</div>
                  <p className="text-[var(--text-secondary)] leading-relaxed">{app.pitch}</p>
                  {app.portfolioNote && (
                    <div className="text-[11px] text-[var(--text-tertiary)] pt-1">
                      经历 / 作品备注：{app.portfolioNote}
                    </div>
                  )}
                </div>

                {app.status === "pending" ? (
                  <div className="space-y-3 pt-1">
                    <input
                      type="text"
                      value={notes[app.id] ?? ""}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                      }
                      placeholder="回复留言（选填）"
                      className="w-full px-3.5 py-2 rounded-xl text-xs apple-input"
                    />
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busyId === app.id}
                        onClick={() => void handleReview(app.id, "approved")}
                        className="flex-1 py-2 px-4 rounded-xl apple-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>通过并解锁群码/微信号</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === app.id}
                        onClick={() => void handleReview(app.id, "rejected")}
                        className="py-2 px-4 rounded-xl liquid-glass-subtle text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        暂不合适
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[var(--text-tertiary)]">
                    处理备注：{app.captainNote || "已完成审核"}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : sent.length === 0 ? (
        <div className="liquid-glass rounded-[26px] p-10 text-center text-sm text-[var(--text-secondary)]">
          你还没有提交过加入申请，去「跨界广场」挑一个高匹配度的宁大项目试试吧！
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {sent.map((app) => (
            <div key={app.id} className="liquid-glass rounded-[26px] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[var(--text-tertiary)]">{app.postTrack}</div>
                  <h3 className="text-base font-bold mt-0.5">{app.postTitle}</h3>
                  <div className="text-xs text-[var(--text-secondary)]">
                    队长：{app.captain.displayName}（{app.captain.college}） · 申请角色：{app.roleApplied}
                  </div>
                </div>
                <StatusPill status={app.status} />
              </div>

              <div className="text-xs text-[var(--text-secondary)] liquid-glass-subtle rounded-2xl p-3">
                我的自荐：{app.pitch}
              </div>

              {app.status === "approved" && app.unlockedContact ? (
                <div className="rounded-2xl p-4 bg-emerald-500/10 border border-emerald-500/25 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>队长已通过审核，联系方式与群二维码已解锁</span>
                  </div>
                  {app.captainNote && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      队长留言：{app.captainNote}
                    </p>
                  )}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1 w-full">
                      {app.unlockedContact.contactWechat && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/75 dark:bg-black/25 text-xs">
                          <span>
                            微信号：<strong className="font-mono">{app.unlockedContact.contactWechat}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(app.id + "wx", app.unlockedContact!.contactWechat)
                            }
                            className="text-[var(--apple-blue)] inline-flex items-center gap-1 font-medium cursor-pointer"
                          >
                            {copiedId === app.id + "wx" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedId === app.id + "wx" ? "已复制" : "复制"}</span>
                          </button>
                        </div>
                      )}
                      {app.unlockedContact.contactQq && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/75 dark:bg-black/25 text-xs">
                          <span>
                            QQ：<strong className="font-mono">{app.unlockedContact.contactQq}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(app.id + "qq", app.unlockedContact!.contactQq)
                            }
                            className="text-[var(--apple-blue)] inline-flex items-center gap-1 font-medium cursor-pointer"
                          >
                            {copiedId === app.id + "qq" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedId === app.id + "qq" ? "已复制" : "复制"}</span>
                          </button>
                        </div>
                      )}
                    </div>
                    {app.unlockedContact.groupQrPayload && (
                      <QrCodePreview
                        payload={app.unlockedContact.groupQrPayload}
                        label={app.unlockedContact.groupQrLabel}
                        size={104}
                      />
                    )}
                  </div>
                </div>
              ) : app.status === "pending" ? (
                <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded-2xl p-3">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>等待队长审核中，通过后这里将自动显示队长微信与群二维码。</span>
                </div>
              ) : (
                <div className="text-xs text-rose-600 dark:text-rose-400">
                  队长留言：{app.captainNote || "本次暂未通过"}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function StatusPill({ status }: { status: ApplicationWithDetails["status"] }) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/14 text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="w-3.5 h-3.5" />
        已通过 · 已解锁
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/14 text-rose-600 dark:text-rose-300">
        <XCircle className="w-3.5 h-3.5" />
        未通过
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/14 text-amber-700 dark:text-amber-300">
      <Clock className="w-3.5 h-3.5" />
      待队长审核
    </span>
  );
}
