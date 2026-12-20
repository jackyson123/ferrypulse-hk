"use client";

import type { CSSProperties } from "react";

type FlapSize = "xl" | "lg" | "md" | "sm";
type FlapAccent = "gold" | "cream" | "sea";

const SIZE_VARS: Record<FlapSize, { w: string; h: string; fs: string; gap: string }> = {
  xl: { w: "clamp(34px, 5.2vw, 68px)", h: "clamp(48px, 7.4vw, 96px)", fs: "clamp(24px, 3.9vw, 54px)", gap: "clamp(3px, 0.5vw, 7px)" },
  lg: { w: "clamp(26px, 3.6vw, 46px)", h: "clamp(36px, 5.1vw, 64px)", fs: "clamp(18px, 2.7vw, 34px)", gap: "clamp(2px, 0.4vw, 5px)" },
  md: { w: "clamp(20px, 2.7vw, 34px)", h: "clamp(28px, 3.9vw, 46px)", fs: "clamp(14px, 2vw, 24px)", gap: "clamp(2px, 0.3vw, 4px)" },
  sm: { w: "clamp(16px, 2.2vw, 24px)", h: "clamp(22px, 3vw, 34px)", fs: "clamp(12px, 1.6vw, 18px)", gap: "3px" },
};

interface SplitFlapProps {
  value: string;
  size?: FlapSize;
  accent?: FlapAccent;
  /** Dim tiles that are not yet "active" (e.g. leading zeros). */
  dimLeadingZero?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Split-flap (Solari) style display. Each character is an individual flap tile
 * whose glyph flips in with a short CSS animation whenever it changes — no
 * per-frame JavaScript, so it stays light on mobile.
 */
export default function SplitFlap({
  value,
  size = "lg",
  accent = "cream",
  dimLeadingZero = false,
  className = "",
  ariaLabel,
}: SplitFlapProps) {
  const vars = SIZE_VARS[size];
  const style = {
    "--flap-w": vars.w,
    "--flap-h": vars.h,
    "--flap-fs": vars.fs,
    gap: vars.gap,
  } as CSSProperties;

  const chars = Array.from(value);

  return (
    <span
      className={`inline-flex items-center ${className}`}
      style={style}
      role="img"
      aria-label={ariaLabel ?? value}
    >
      {chars.map((ch, i) => {
        if (ch === ":") {
          return (
            <span key={`sep-${i}`} className="flap-sep" aria-hidden="true">
              :
            </span>
          );
        }
        if (ch === " ") {
          return <span key={`sp-${i}`} style={{ width: `calc(var(--flap-w) * 0.32)` }} aria-hidden="true" />;
        }
        const dim = dimLeadingZero && i === 0 && ch === "0";
        return (
          <span
            key={`${i}-${ch}`}
            className="flap-tile"
            data-accent={accent}
            data-dim={dim ? "true" : "false"}
            aria-hidden="true"
          >
            <span className="flap-glyph">{ch}</span>
          </span>
        );
      })}
    </span>
  );
}
