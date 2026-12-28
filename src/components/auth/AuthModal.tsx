"use client";

import { useEffect, useState } from "react";
import { Sparkles, X, Zap } from "lucide-react";
import { GRADE_OPTIONS, NBU_COLLEGES } from "@/domain/constants";
import type { ContactType, UserProfile } from "@/domain/types";
import { useAuth } from "@/contexts/AuthContext";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const { setUser } = useAuth();
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [contactType, setContactType] = useState<ContactType>("wechat");
  const [contactAccount, setContactAccount] = useState("");
  const [notificationEmail, setNotificationEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [college, setCollege] = useState<string>(NBU_COLLEGES[0]);
  const [major, setMajor] = useState("");
  const [grade, setGrade] = useState<string>(GRADE_OPTIONS[2]);

  // Password reset state
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetInfo, setResetInfo] = useState<string | null>(null);
  const [sendingCode, setSendingCode] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setPassword("");
      setContactAccount("");
      setNotificationEmail("");
      setResetCode("");
      setNewPassword("");
      setResetInfo(null);
      setError(null);
      setMode("login");
    }
  }, [open]);

  if (!open) return null;

  const submitLogin = async (account: string, pwd: string) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactAccount: account, password: pwd }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error ?? "登录失败");
        return;
      }
      setUser(data.user);
      await onSuccess();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestResetCode = async () => {
    if (!contactAccount.trim()) {
      setError("请先填写注册账号");
      return;
    }
    setSendingCode(true);
    setError(null);
    setResetInfo(null);
    try {
      const res = await fetch("/api/auth/reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactAccount }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "发送验证码失败");
      } else {
        setResetInfo(data.message ?? "验证码已发送");
      }
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      await submitLogin(contactAccount, password);
      return;
    }

    if (mode === "reset") {
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch("/api/auth/reset-confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contactAccount, code: resetCode, newPassword }),
        });
        const data = (await res.json()) as { message?: string; error?: string };
        if (!res.ok) {
          setError(data.error ?? "重置失败");
          return;
        }
        setResetInfo(data.message ?? "密码已重置");
        setPassword("");
        setResetCode("");
        setNewPassword("");
        setMode("login");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactAccount,
          contactType,
          notificationEmail,
          password,
          displayName,
          college,
          major,
          grade,
        }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error ?? "注册失败");
        return;
      }
      setUser(data.user);
      await onSuccess();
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
        className="w-full max-w-md liquid-glass-strong rounded-[32px] p-6 space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl apple-btn-primary flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">NBU Link</h2>
              <p className="text-xs text-[var(--text-tertiary)]">宁大跨界广场</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full liquid-glass-subtle flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {process.env.NEXT_PUBLIC_DEMO_MODE !== "false" && (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void submitLogin("nbu_demo_wechat", "nbu2026")}
            className="w-full py-2.5 px-4 rounded-2xl bg-emerald-500/14 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2 hover:brightness-105 transition cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            <span>演示账号登录（林屿舟）</span>
          </button>
        )}

        <div className="grid grid-cols-3 p-1 rounded-2xl liquid-glass-subtle">
          {(
            [
              { id: "login", label: "账号登录" },
              { id: "register", label: "注册账号" },
              { id: "reset", label: "找回密码" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMode(item.id);
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                mode === item.id
                  ? "bg-white dark:bg-white/18 text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {mode === "register" && (
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: "wechat", label: "微信号" },
                  { id: "phone", label: "手机号" },
                  { id: "qq", label: "QQ号" },
                  { id: "email", label: "邮箱" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setContactType(item.id)}
                  className={`py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                    contactType === item.id
                      ? "bg-[var(--apple-blue)] text-white"
                      : "liquid-glass-subtle text-[var(--text-secondary)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <input
            required
            value={contactAccount}
            onChange={(e) => setContactAccount(e.target.value)}
            placeholder={
              mode === "register"
                ? contactType === "wechat"
                  ? "微信号"
                  : contactType === "phone"
                    ? "手机号"
                    : contactType === "qq"
                      ? "QQ号"
                      : "邮箱"
                : "微信号 / 手机号 / QQ / 邮箱"
            }
            className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input"
          />

          {mode !== "reset" && (
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="密码（至少 6 位）"
              className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input"
            />
          )}

          {mode === "register" && (
            <>
              {contactType !== "email" && (
                <input
                  type="email"
                  value={notificationEmail}
                  onChange={(e) => setNotificationEmail(e.target.value)}
                  placeholder="通知与找回密码邮箱（选填）"
                  className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input"
                />
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="昵称 / 姓名"
                  className="px-3.5 py-2.5 rounded-2xl text-sm apple-input"
                />
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="px-3.5 py-2.5 rounded-2xl text-sm apple-input"
                >
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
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
              <input
                required
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                placeholder="专业"
                className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input"
              />
            </>
          )}

          {mode === "reset" && (
            <>
              <div className="flex gap-2">
                <input
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="6 位邮箱验证码"
                  maxLength={6}
                  className="flex-1 px-4 py-2.5 rounded-2xl text-sm apple-input"
                />
                <button
                  type="button"
                  disabled={sendingCode}
                  onClick={() => void handleRequestResetCode()}
                  className="px-3.5 py-2.5 rounded-2xl liquid-glass text-xs font-semibold text-[var(--apple-blue)] shrink-0 cursor-pointer"
                >
                  {sendingCode ? "发送中..." : "获取验证码"}
                </button>
              </div>
              <input
                required
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="新密码（至少 6 位）"
                className="w-full px-4 py-2.5 rounded-2xl text-sm apple-input"
              />
            </>
          )}

          {resetInfo && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-500/14 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              {resetInfo}
            </div>
          )}

          {error && (
            <div className="px-3.5 py-2 rounded-xl bg-rose-500/14 text-rose-600 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-2xl apple-btn-primary text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? "处理中..."
              : mode === "login"
                ? "登录"
                : mode === "register"
                  ? "完成注册"
                  : "确认重置密码"}
          </button>
        </form>
      </div>
    </div>
  );
}
