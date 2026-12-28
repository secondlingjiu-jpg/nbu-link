import { z } from "zod";

export const POSTER_URL_REGEX = /^\/api\/uploads\/poster\/poster_[a-f0-9]{16}\.(png|jpg|webp)$/;
export const QR_URL_REGEX = /^\/api\/uploads\/qr\/qr_[a-f0-9]{16}\.(png|jpg|webp)$/;

export const registerSchema = z.object({
  contactAccount: z.string().trim().min(3, "请输入有效的微信号、手机号、QQ号或邮箱").max(64),
  contactType: z.enum(["wechat", "phone", "email", "qq"]).default("wechat"),
  notificationEmail: z
    .string()
    .trim()
    .max(80)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "通知邮箱格式不正确")
    .default(""),
  password: z.string().min(6, "密码至少需要 6 位").max(64),
  displayName: z.string().trim().min(1, "请填写昵称或姓名").max(32),
  college: z.string().trim().min(2, "请选择所在学院").max(48),
  major: z.string().trim().min(2, "请填写专业方向").max(48),
  grade: z.string().trim().min(1, "请选择年级").max(16),
  skills: z.array(z.string().trim().min(1).max(24)).max(12).default([]),
  seekingRoles: z.array(z.string().trim().min(1).max(32)).max(6).default([]),
  preferredTracks: z.array(z.string().trim().min(1).max(32)).max(6).default([]),
  bio: z.string().trim().max(240).default(""),
});

export const loginSchema = z.object({
  contactAccount: z.string().trim().min(1, "请输入账号").max(64),
  password: z.string().min(1, "请输入密码").max(64),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(32),
  college: z.string().trim().min(2).max(48),
  major: z.string().trim().min(2).max(48),
  grade: z.string().trim().min(1).max(16),
  notificationEmail: z
    .string()
    .trim()
    .max(80)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "通知邮箱格式不正确")
    .default(""),
  skills: z.array(z.string().trim().min(1).max(24)).max(15),
  seekingRoles: z.array(z.string().trim().min(1).max(32)).max(8),
  preferredTracks: z.array(z.string().trim().min(1).max(32)).max(8),
  bio: z.string().trim().max(300, "个人简介最多 300 字"),
});

export const resetRequestSchema = z.object({
  contactAccount: z.string().trim().min(3, "请输入注册账号").max(64),
});

export const resetConfirmSchema = z.object({
  contactAccount: z.string().trim().min(3).max(64),
  code: z.string().trim().regex(/^\d{6}$/, "请输入 6 位数字验证码"),
  newPassword: z.string().min(6, "新密码至少 6 位").max(64),
});

export const createPostSchema = z.object({
  kind: z.enum(["recruit", "seeking"]),
  title: z.string().trim().min(4, "标题至少 4 个字").max(72),
  summary: z.string().trim().min(8, "简述至少 8 个字").max(160),
  description: z.string().trim().min(12, "请补充更详细的项目或个人介绍").max(2000),
  track: z.string().trim().min(2).max(48),
  college: z.string().trim().min(2).max(48),
  neededRoles: z.array(z.string().trim().min(1).max(36)).min(1, "请至少选择 1 个角色").max(6),
  tags: z.array(z.string().trim().min(1).max(24)).max(10).default([]),
  teamSizeCurrent: z.coerce.number().int().min(1).max(20).default(1),
  teamSizeTarget: z.coerce.number().int().min(1).max(20).default(5),
  deadline: z.string().trim().min(2).max(32).default("招满即止"),
  coverTheme: z.string().trim().default("aurora-blue"),
  coverTagline: z.string().trim().max(32).default(""),
  posterUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || POSTER_URL_REGEX.test(v), "海报路径无效")
    .default(""),
  contactWechat: z.string().trim().max(64).default(""),
  contactQq: z.string().trim().max(32).default(""),
  groupQrLabel: z.string().trim().max(48).default("项目交流群二维码"),
  groupQrPayload: z
    .string()
    .trim()
    .refine((v) => v === "" || QR_URL_REGEX.test(v), "群二维码路径无效")
    .default(""),
});

export const patchPostSchema = z
  .object({
    status: z.enum(["open", "closed"]).optional(),
    posterUrl: z
      .string()
      .trim()
      .refine((v) => v === "" || POSTER_URL_REGEX.test(v), "海报路径无效")
      .optional(),
  })
  .refine((d) => d.status !== undefined || d.posterUrl !== undefined, "缺少有效更新字段");

export const createApplicationSchema = z.object({
  postId: z.string().trim().min(1).max(64),
  roleApplied: z.string().trim().min(1, "请选择申请角色").max(40),
  pitch: z.string().trim().min(8, "自荐说明至少 8 个字").max(600),
  portfolioNote: z.string().trim().max(240).default(""),
});

export const reviewApplicationSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  captainNote: z.string().trim().max(240).default(""),
});

export async function parseJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
