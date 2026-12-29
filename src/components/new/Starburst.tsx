import type { CSSProperties, ReactNode } from "react";

/** Points of a sharp starburst, as an SVG polygon on a 100 by 100 box. */
function burstPoints(spikes: number, outer = 50, inner = 39): string {
  const points: string[] = [];
  for (let i = 0; i < spikes * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    points.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return points.join(" ");
}

type Props = {
  children?: ReactNode;
  fill?: string;
  ink?: string;
  stroke?: string;
  spikes?: number;
  className?: string;
  style?: CSSProperties;
  /** Font size of the text inside. */
  size?: string;
};

/**
 * The badge shape for the new site: a sharp starburst, never a pill.
 * Text inside is sentence case, not monospace.
 */
const Starburst = ({ children, fill = "#1E4894", ink = "#FFFFFF", stroke = "#0C1D3D", spikes = 18, className = "", style, size = "1rem" }: Props) => (
  <div className={`nq-burst ${className}`} style={{ color: ink, fontSize: size, ...style }}>
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <polygon points={burstPoints(spikes)} fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="miter" />
    </svg>
    {children ? <span>{children}</span> : null}
  </div>
);

/** A small four point spark used between words in the marquee. */
export const Spark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M12 0 L14.2 9.8 L24 12 L14.2 14.2 L12 24 L9.8 14.2 L0 12 L9.8 9.8 Z" fill="currentColor" />
  </svg>
);

export default Starburst;
