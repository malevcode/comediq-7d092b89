import type { CSSProperties, ReactNode } from "react";

/**
 * The one Comediq microphone glyph used across the new site (/new):
 * section labels, list bullets, step markers, FAQ rows, the progress bar,
 * loading cards, the 404 and the footer. One drawing, one stroke weight
 * (1.75 on a 24 grid), always currentColor, always decorative.
 */
export const MicGlyph = ({ size = 18, className, style, strokeWidth = 1.75 }: { size?: number | string; className?: string; style?: CSSProperties; strokeWidth?: number }) => (
  <svg
    className={`nq-mic${className ? ` ${className}` : ""}`}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    style={style}
  >
    <rect x="8.5" y="2.5" width="7" height="11" rx="3.5" />
    <path d="M8.75 6.25h2M13.25 6.25h2M8.75 9.25h2M13.25 9.25h2" />
    <path d="M5.5 11.25a6.5 6.5 0 0 0 13 0" />
    <path d="M12 17.75v3.75M8.75 21.5h6.5" />
  </svg>
);

/**
 * A section label: the mic glyph and a short plain-case line above a
 * heading (Fluence's "Section Label", without the all-caps pill).
 */
export const SectionLabel = ({ children, tone = "light" }: { children: ReactNode; tone?: "light" | "dark" }) => (
  <p className={`nq-section-label${tone === "dark" ? " nq-section-label-dark" : ""}`}>
    <span className="nq-section-label-mark">
      <MicGlyph size={16} />
    </span>
    {children}
  </p>
);

export default MicGlyph;
