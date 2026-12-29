/**
 * A soft band from one section colour into the next, so the page never has
 * a hard seam where cream meets navy or blue. Decorative only.
 */
const Blend = ({ from, to }: { from: string; to: string }) => (
  <div className="nq-blend" aria-hidden="true" style={{ background: `linear-gradient(to bottom, ${from}, ${to})` }} />
);

/**
 * Section colours for blends. Paper and paper-2 are see-through washes
 * (the same values as --nq-wash and --nq-wash-2 in newSite.css), so the sky
 * behind the page tints through them and a blend never shows a hard edge.
 */
export const C = {
  paper: "rgba(244, 237, 225, 0.58)",
  paper2: "rgba(234, 224, 205, 0.74)",
  ink: "#0C1D3D",
  blue: "#1E4894",
};

export default Blend;
