import nodemailer from "nodemailer";

interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

function getTransporter() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || "465");
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export async function sendMail(payload: MailPayload): Promise<{ delivered: boolean }> {
  if (!payload.to || !payload.to.includes("@")) {
    return { delivered: false };
  }

  const transporter = getTransporter();
  if (!transporter) {
    console.info(`[NBU Link Mailer - Dev Log] To=${payload.to} Subject="${payload.subject}"\n${payload.text}`);
    return { delivered: false };
  }

  try {
    const from = process.env.SMTP_FROM?.trim() || `NBU Link <${process.env.SMTP_USER}>`;
    await transporter.sendMail({
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    });
    return { delivered: true };
  } catch (error) {
    console.error("[NBU Link Mailer] Send failed:", error);
    return { delivered: false };
  }
}

export async function sendPasswordResetCodeEmail(
  to: string,
  displayName: string,
  code: string
): Promise<{ delivered: boolean }> {
  return sendMail({
    to,
    subject: "【NBU Link】密码重置验证码",
    text: `${displayName}，你好：\n\n你正在重置 NBU Link · 宁大跨界广场 的登录密码。\n一次性验证码：${code}（10 分钟内有效，请勿泄露给他人）。\n\n如非本人操作，请忽略此邮件。`,
  });
}

export function notifyNewApplicationAsync(
  to: string,
  captainName: string,
  postTitle: string,
  applicantName: string,
  roleApplied: string
): void {
  if (!to || !to.includes("@")) return;
  void sendMail({
    to,
    subject: `【NBU Link】收到新的组队申请：${postTitle}`,
    text: `${captainName}，你好：\n\n「${applicantName}」申请加入你的项目《${postTitle}》（申请角色：${roleApplied}）。\n请登录 NBU Link「申请与解锁」中心审核，通过后系统将自动向对方解锁联系方式与群二维码。`,
  });
}

export function notifyApplicationApprovedAsync(
  to: string,
  applicantName: string,
  postTitle: string,
  captainNote: string
): void {
  if (!to || !to.includes("@")) return;
  void sendMail({
    to,
    subject: `【NBU Link】申请已通过，联系方式已解锁：${postTitle}`,
    text: `${applicantName}，你好：\n\n你申请的项目《${postTitle}》已被队长审核通过！\n${captainNote ? `队长留言：${captainNote}\n` : ""}请登录 NBU Link「申请与解锁」中心查看已解锁的队长微信号与项目群二维码。`,
  });
}
