"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Save, UserCircle2 } from "lucide-react";
import {
  COMMON_SKILLS,
  COMPETITION_TRACKS,
  GRADE_OPTIONS,
  NBU_COLLEGES,
  ROLE_CATEGORIES,
} from "@/domain/constants";
import { useAuth } from "@/contexts/AuthContext";

interface ProfilePanelProps {
  onOpenAuth: () => void;
  onProfileUpdated: () => Promise<void>;
}

export function ProfilePanel({ onOpenAuth, onProfileUpdated }: ProfilePanelProps) {
  const { user, setUser } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [college, setCollege] = useState<string>(NBU_COLLEGES[0]);
  const [major, setMajor] = useState("");
  const [grade, setGrade] = useState<string>(GRADE_OPTIONS[2]);
  const [notificationEmail, setNotificationEmail] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState("");
  const [seekingRoles, setSeekingRoles] = useState<string[]>([]);
  const [preferredTracks, setPreferredTracks] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setCollege(user.college);
    setMajor(user.major);
    setGrade(user.grade);
    setNotificationEmail(user.notificationEmail ?? "");
    setSkills(user.skills);
    setSeekingRoles(user.seekingRoles);
    setPreferredTracks(user.preferredTracks);
    setBio(user.bio);
  }, [user]);

  if (!user) {
    return (
      <div className="liquid-glass rounded-[28px] p-12 text-center space-y-4">
        <UserCircle2 className="w-10 h-10 text-[var(--apple-blue)] mx-auto" />
        <h2 className="text-lg font-bold">配置你的宁大跨专业技能名片</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          填写学院、技能栈与意向竞赛赛道后，智能匹配引擎会自动为你推荐互补的团队与指导老师。
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-2xl apple-btn-primary text-sm font-semibold cursor-pointer"
        >
          登录 / 联系方式注册
        </button>
      </div>
    );
  }

  const toggleItem = (list: string[], value: string, max: number, setter: (v: string[]) => void) => {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else if (list.length < max) {
      setter([...list, value]);
    }
  };

  const handleAddCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed || skills.includes(trimmed) || skills.length >= 15) return;
    setSkills([...skills, trimmed]);
    setCustomSkill("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setSaveError(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          college,
          major,
          grade,
          notificationEmail,
          skills,
          seekingRoles,
          preferredTracks,
          bio,
        }),
      });
      const data = (await res.json()) as { user?: typeof user; error?: string };
      if (res.ok && data.user) {
        setUser(data.user);
        setSavedNotice(true);
        await onProfileUpdated();
        setTimeout(() => setSavedNotice(false), 2600);
      } else {
        setSaveError(data.error ?? "保存失败，请检查输入长度与格式");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSave(e)} className="liquid-glass rounded-[28px] p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">技能名片</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            账号：{user.contactAccount}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-2xl apple-btn-primary text-sm font-semibold inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "保存中..." : "保存并刷新匹配度"}</span>
        </button>
      </div>

      {savedNotice && (
        <div className="px-4 py-3 rounded-2xl bg-emerald-500/14 border border-emerald-500/25 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>技能名片已更新，广场与导师库的智能匹配分数已实时重算！</span>
        </div>
      )}
      {saveError && (
        <div className="px-4 py-3 rounded-2xl bg-rose-500/14 border border-rose-500/25 text-xs font-semibold text-rose-600 dark:text-rose-300">
          {saveError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">昵称 / 姓名</label>
          <input
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">所在宁大学院</label>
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
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">专业</label>
          <input
            required
            value={major}
            onChange={(e) => setMajor(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">年级</label>
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl text-sm apple-input"
          >
            {GRADE_OPTIONS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
          通知与找回密码邮箱（选填，收到申请或审核通过时自动邮件提醒）
        </label>
        <input
          type="email"
          value={notificationEmail}
          onChange={(e) => setNotificationEmail(e.target.value)}
          placeholder="例如：name@nbu.edu.cn 或常用邮箱"
          className="w-full max-w-md px-3.5 py-2.5 rounded-2xl text-sm apple-input"
        />
      </div>

      {/* Skills */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
          个人技能标签（已选 {skills.length}/15）
        </label>
        <div className="flex flex-wrap gap-1.5">
          {COMMON_SKILLS.map((skill) => {
            const active = skills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => toggleItem(skills, skill, 15, setSkills)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-[var(--apple-blue)] text-white"
                    : "liquid-glass-subtle text-[var(--text-secondary)]"
                }`}
              >
                {skill}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 max-w-md pt-1">
          <input
            value={customSkill}
            onChange={(e) => setCustomSkill(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustomSkill();
              }
            }}
            placeholder="自定义技能"
            className="flex-1 px-3 py-1.5 rounded-xl text-xs apple-input"
          />
          <button
            type="button"
            onClick={handleAddCustomSkill}
            className="px-3.5 py-1.5 rounded-xl liquid-glass-subtle text-xs font-semibold text-[var(--apple-blue)] cursor-pointer"
          >
            添加
          </button>
        </div>
      </div>

      {/* Roles */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
          可担任的团队角色（多选）
        </label>
        <div className="flex flex-wrap gap-1.5">
          {ROLE_CATEGORIES.map((role) => {
            const active = seekingRoles.includes(role);
            return (
              <button
                key={role}
                type="button"
                onClick={() => toggleItem(seekingRoles, role, 8, setSeekingRoles)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-indigo-500 text-white"
                    : "liquid-glass-subtle text-[var(--text-secondary)]"
                }`}
              >
                {role}
              </button>
            );
          })}
        </div>
      </div>

      {/* Preferred Tracks */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
          感兴趣的竞赛 / 创业赛道
        </label>
        <div className="flex flex-wrap gap-1.5">
          {COMPETITION_TRACKS.map((track) => {
            const active = preferredTracks.includes(track);
            return (
              <button
                key={track}
                type="button"
                onClick={() => toggleItem(preferredTracks, track, 8, setPreferredTracks)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-emerald-500 text-white"
                    : "liquid-glass-subtle text-[var(--text-secondary)]"
                }`}
              >
                {track}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bio */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-[var(--text-secondary)]">个人简介与过往竞赛经历</label>
        <textarea
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="个人简介与经历"
          className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input resize-none"
        />
      </div>
    </form>
  );
}
