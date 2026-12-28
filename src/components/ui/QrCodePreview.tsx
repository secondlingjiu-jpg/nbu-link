"use client";

import { QrCode } from "lucide-react";

interface QrCodePreviewProps {
  payload: string;
  label?: string;
  size?: number;
}

/**
 * Displays the captain's real uploaded group QR image when present.
 * Never renders a fake/unscannable synthetic matrix when no real QR image was uploaded.
 */
export function QrCodePreview({ payload, label, size = 128 }: QrCodePreviewProps) {
  const isRealImage = payload.startsWith("/api/uploads/qr/");

  if (!isRealImage) {
    return (
      <div className="inline-flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-2xl bg-white/75 dark:bg-black/25 border border-black/10 dark:border-white/10 text-center max-w-[168px]">
        <QrCode className="w-7 h-7 text-[var(--text-tertiary)]" />
        <span className="text-[11px] font-medium text-[var(--text-secondary)] leading-snug">
          尚未上传群二维码，请通过微信号 / QQ 联系进群
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2 p-3 rounded-2xl bg-white text-slate-900 shadow-sm border border-slate-200/80">
      <img
        src={payload}
        alt={label ?? "项目群二维码"}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="rounded-lg object-contain bg-white"
      />
      {label && (
        <span className="text-[11px] font-medium text-slate-600 text-center max-w-[140px] truncate">
          {label}
        </span>
      )}
    </div>
  );
}
