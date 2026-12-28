"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Lock, Sparkles, Trash2, X } from "lucide-react";
import {
  COMPETITION_TRACKS,
  COVER_THEMES,
  NBU_COLLEGES,
  ROLE_CATEGORIES,
} from "@/domain/constants";
import type { PostKind } from "@/domain/types";
import { useAuth } from "@/contexts/AuthContext";

interface CreatePostModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<void>;
}

export function CreatePostModal({ open, onClose, onCreated }: CreatePostModalProps) {
  const { user } = useAuth();
  const [kind, setKind] = useState<PostKind>("recruit");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [track, setTrack] = useState<string>(COMPETITION_TRACKS[0]);
  const [college, setCollege] = useState<string>(user?.college ?? NBU_COLLEGES[0]);
  const [neededRoles, setNeededRoles] = useState<string[]>([ROLE_CATEGORIES[0]]);
  const [tagsInput, setTagsInput] = useState("跨专业, 冲国奖");
  const [teamSizeCurrent, setTeamSizeCurrent] = useState(2);
  const [teamSizeTarget, setTeamSizeTarget] = useState(5);
  const [deadline, setDeadline] = useState("2027-03-01");
  const [coverTheme, setCoverTheme] = useState(COVER_THEMES[0].id);
  const [coverTagline, setCoverTagline] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [contactWechat, setContactWechat] = useState(user?.contactAccount ?? "");
  const [contactQq, setContactQq] = useState("");
  const [groupQrLabel, setGroupQrLabel] = useState("项目核心交流群");
  const [groupQrPayload, setGroupQrPayload] = useState("");
  const [uploadingQr, setUploadingQr] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTitle("");
    setSummary("");
    setDescription("");
    setPosterUrl("");
    setGroupQrPayload("");
    setContactQq("");
    setError(null);
    setCollege(user?.college ?? NBU_COLLEGES[0]);
    setContactWechat(user?.contactAccount ?? "");
  }, [user?.id, user?.college, user?.contactAccount]);

  if (!open) return null;

  const handleUploadPoster = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPoster(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads/poster", { method: "POST", body: formData });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "海报上传失败");
      } else {
        setPosterUrl(data.url);
      }
    } finally {
      setUploadingPoster(false);
      e.target.value = "";
    }
  };

  const handleUploadQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads/qr", { method: "POST", body: formData });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "二维码上传失败");
      } else {
        setGroupQrPayload(data.url);
      }
    } finally {
      setUploadingQr(false);
      e.target.value = "";
    }
  };

  const toggleRole = (role: string) => {
    setNeededRoles((prev) => {
      if (prev.includes(role)) {
        return prev.length > 1 ? prev.filter((item) => item !== role) : prev;
      }
      return [...prev, role].slice(0, 6);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const tags = tagsInput
        .split(/[,，、\s]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);

      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          title,
          summary,
          description,
          track,
          college,
          neededRoles,
          tags,
          teamSizeCurrent,
          teamSizeTarget,
          deadline,
          coverTheme,
          coverTagline,
          posterUrl,
          contactWechat,
          contactQq,
          groupQrLabel,
          groupQrPayload,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "发布失败");
        return;
      }
      setTitle("");
      setSummary("");
      setDescription("");
      setPosterUrl("");
      setGroupQrPayload("");
      await onCreated();
      onClose();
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
        className="w-full max-w-2xl liquid-glass-strong rounded-[32px] p-6 my-auto max-h-[90vh] overflow-y-auto space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl apple-btn-primary flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">发布卡片</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full liquid-glass-subtle flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="inline-flex p-1 rounded-2xl liquid-glass-subtle">
            <button
              type="button"
              onClick={() => setKind("recruit")}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                kind === "recruit" ? "bg-[var(--apple-blue)] text-white" : "text-[var(--text-secondary)]"
              }`}
            >
              团队招募
            </button>
            <button
              type="button"
              onClick={() => setKind("seeking")}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                kind === "seeking" ? "bg-[var(--apple-blue)] text-white" : "text-[var(--text-secondary)]"
              }`}
            >
              个人自荐
            </button>
          </div>

          <div className="space-y-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === "recruit" ? "项目标题" : "自荐标题"}
              className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input"
            />
            <input
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="一句话简述"
              className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input"
            />
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="项目详情与分工要求"
              className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                目标竞赛 / 创业赛道
              </label>
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
              >
                {COMPETITION_TRACKS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                发起学院
              </label>
              <select
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
              >
                {NBU_COLLEGES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              {kind === "recruit" ? "需求角色" : "可担任角色"}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_CATEGORIES.map((role) => {
                const selected = neededRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRole(role)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                      selected
                        ? "bg-[var(--apple-blue)] text-white"
                        : "liquid-glass-subtle text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                关键词标签（逗号分隔）
              </label>
              <input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl text-sm apple-input"
              />
            </div>
            {kind === "recruit" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    当前 / 目标人数
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={15}
                      value={teamSizeCurrent}
                      onChange={(e) => setTeamSizeCurrent(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-2xl text-sm apple-input"
                    />
                    <span className="text-xs text-[var(--text-tertiary)]">/</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={teamSizeTarget}
                      onChange={(e) => setTeamSizeTarget(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-2xl text-sm apple-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    截止日期
                  </label>
                  <input
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-2xl text-sm apple-input"
                  />
                </div>
              </>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              宣传海报 / 项目照片（选填，5MB 内）
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl liquid-glass text-xs font-medium text-[var(--apple-blue)] cursor-pointer hover:brightness-105">
                <ImagePlus className="w-4 h-4" />
                <span>{uploadingPoster ? "上传中..." : posterUrl ? "更换宣传海报" : "上传宣传海报 / 照片"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUploadPoster(e)}
                  className="hidden"
                />
              </label>
              {posterUrl && (
                <button
                  type="button"
                  onClick={() => setPosterUrl("")}
                  className="text-xs text-rose-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>移除海报</span>
                </button>
              )}
            </div>
            {posterUrl && (
              <div className="rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 max-h-52">
                <img
                  src={posterUrl}
                  alt="海报预览"
                  className="w-full max-h-52 object-cover"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              封面主题（未上传海报时展示）
            </label>
            <div className="flex flex-wrap gap-2">
              {COVER_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCoverTheme(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                    coverTheme === t.id
                      ? "border-[var(--apple-blue)] ring-2 ring-[var(--apple-blue)]/25"
                      : "border-transparent"
                  }`}
                  style={{ background: t.gradient }}
                >
                  {t.label}
                </button>
              ))}
              <input
                value={coverTagline}
                onChange={(e) => setCoverTagline(e.target.value)}
                placeholder="封面角标（选填）"
                className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl text-xs apple-input"
              />
            </div>
          </div>

          <div className="rounded-2xl p-4 liquid-glass-subtle space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--apple-blue)]">
              <Lock className="w-3.5 h-3.5" />
              <span>联系方式（审核通过后解锁）</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                value={contactWechat}
                onChange={(e) => setContactWechat(e.target.value)}
                placeholder="微信号"
                className="px-3 py-2 rounded-xl text-xs apple-input"
              />
              <input
                value={contactQq}
                onChange={(e) => setContactQq(e.target.value)}
                placeholder="QQ（选填）"
                className="px-3 py-2 rounded-xl text-xs apple-input"
              />
              <input
                value={groupQrLabel}
                onChange={(e) => setGroupQrLabel(e.target.value)}
                placeholder="群码名称"
                className="px-3 py-2 rounded-xl text-xs apple-input"
              />
            </div>
            <div className="flex items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl liquid-glass text-xs font-medium text-[var(--apple-blue)] cursor-pointer hover:brightness-105">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{uploadingQr ? "上传中..." : groupQrPayload ? "更换群二维码图片" : "上传微信群二维码图片"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUploadQr(e)}
                  className="hidden"
                />
              </label>
              {groupQrPayload && (
                <div className="inline-flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                  <span>已上传加密存储</span>
                  <button
                    type="button"
                    onClick={() => setGroupQrPayload("")}
                    className="text-rose-500 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    移除
                  </button>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="px-4 py-2.5 rounded-2xl bg-rose-500/14 text-rose-600 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl liquid-glass-subtle text-sm font-medium cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-2xl apple-btn-primary text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "发布中..." : "立即发布到广场"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
