import { MicGlyph } from "./MicGlyph";

/**
 * Two rows of real photos from Malev & Friends shows, sliding past in
 * opposite directions: comics on the mic on top, the crowd laughing below.
 * Pauses on hover. With reduced motion the rows sit still and scroll
 * sideways. Images load lazily and come in two sizes.
 */
type Photo = { id: string; alt: string; pos?: string };

const STAGE: Photo[] = [
  { id: "119", alt: "A comic in a plaid shirt on the mic, mid joke", pos: "30% 50%" },
  { id: "159", alt: "A comic in a green tee working the mic under neon letters" },
  { id: "344", alt: "A comic pointing at the crowd with the mic in hand" },
  { id: "46", alt: "A comic on the mic by a glowing table lamp" },
  { id: "173", alt: "A comic acting out a bit on stage" },
];
const CROWD: Photo[] = [
  { id: "127", alt: "Friends on a couch clapping and laughing" },
  { id: "388", alt: "A full row of the audience cracking up" },
  { id: "70", alt: "A table of people laughing by candlelight" },
];

const src = (id: string, w: number) => `/new/photos/mf-${id}-${w}.webp`;

const Row = ({ photos, hidden }: { photos: Photo[]; hidden?: boolean }) => (
  <ul className="nq-reel-row" aria-hidden={hidden || undefined}>
    {photos.map((p, i) => (
      <li key={p.id} className={i % 2 ? "nq-reel-card nq-tilt-r" : "nq-reel-card nq-tilt-l"}>
        <img
          src={src(p.id, 640)}
          srcSet={`${src(p.id, 640)} 640w, ${src(p.id, 1200)} 1200w`}
          sizes="(max-width: 640px) 78vw, 420px"
          alt={hidden ? "" : p.alt}
          loading="lazy"
          decoding="async"
          width={640}
          height={427}
          style={p.pos ? { objectPosition: p.pos } : undefined}
        />
      </li>
    ))}
  </ul>
);

const Track = ({ photos, reverse }: { photos: Photo[]; reverse?: boolean }) => {
  // Repeat short lists so the loop is always wider than the screen.
  const filled = photos.length < 5 ? [...photos, ...photos] : photos;
  return (
    <div className={reverse ? "nq-reel nq-reel-rev" : "nq-reel"}>
      <div className="nq-reel-track">
        <Row photos={filled} />
        <Row photos={filled} hidden />
      </div>
    </div>
  );
};

const PhotoReel = ({ title = "This is what tonight looks like." }: { title?: string }) => (
  <section className="nq-paper nq-reel-section" aria-labelledby="nq-reel-title">
    <div className="nq-wrap nq-reel-head">
      <span className="nq-reel-label">
        <MicGlyph size={18} /> Real rooms, real laughs
      </span>
      <h2 id="nq-reel-title" className="nq-dl" data-reveal="head">{title}</h2>
      <p className="nq-b nq-muted">Photos from Malev &amp; Friends, our own Saturday show.</p>
    </div>
    <Track photos={STAGE} />
    <Track photos={CROWD} reverse />
  </section>
);

export default PhotoReel;
