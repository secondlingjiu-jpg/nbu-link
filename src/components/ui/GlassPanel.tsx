import type { ReactNode } from "react";

interface GlassPanelProps {
  children: ReactNode;
  variant?: "default" | "strong" | "subtle" | "card";
  className?: string;
}

export function GlassPanel({
  children,
  variant = "default",
  className = "",
}: GlassPanelProps) {
  const variantClass =
    variant === "strong"
      ? "liquid-glass-strong"
      : variant === "subtle"
        ? "liquid-glass-subtle"
        : variant === "card"
          ? "liquid-glass-card"
          : "liquid-glass";

  return <div className={`${variantClass} ${className}`}>{children}</div>;
}
