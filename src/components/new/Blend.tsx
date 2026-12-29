/**
 * A soft band from one section colour into the next, so the page never has
 * a hard seam where cream meets navy or blue. Decorative only.
 */
const Blend = ({ from, to }: { from: string; to: string }) => (
  <div className="nq-blend" aria-hidden="true" style={{ background: `linear-gradient(to bottom, ${from}, ${to})` }} />
);

export const C = {
  paper: "#F4EDE1",
  paper2: "#EAE0CD",
  ink: "#0C1D3D",
  blue: "#1E4894",
};

export default Blend;
