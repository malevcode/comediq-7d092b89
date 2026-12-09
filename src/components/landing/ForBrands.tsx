import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

/**
 * "For brands": points brands at Comediq Media (street interviews, sketches,
 * short form video made by working comedians).
 *
 * Two shapes, one copy source so they can't drift:
 * - <ForBrandsTeaser />: the homepage section (anchor #for-brands), a short
 *   pitch that links to the full /brands page.
 * - <ForBrandsDetails />: the body of the /brands page.
 *
 * Rule: no pricing and no video counts anywhere in this copy.
 */

export const COMEDIQ_MEDIA_URL = "https://comediqmedia.com?utm_source=comediq&utm_medium=for-brands";
export const BOOK_CALL_URL = "https://calendly.com/adammalev";
export const BRANDS_ANCHOR = "for-brands";

const HEADLINE = "Comedians who get your customers talking.";
const BODY =
  "Comediq Media connects brands with working stand up comedians who turn real conversations into content. Street interviews, sketches, short form video. Real reactions, no scripted influencer energy.";
const SUBLINE =
  "Tell us who you sell to. We'll find comedians of any demographic or niche that fit your ideal customer, whether that's college students, new parents, gym rats, or New Yorkers who say they hate everything.";
const BULLETS = [
  "Street interviews with strangers in your target demographic",
  "Comedians matched to your audience, not the other way around",
  "Content cut for Reels, TikTok, Stories and paid ads",
  "First video free",
];
const STEPS = [
  ["Tell us your customer.", "Who you sell to, where they hang out, what makes them laugh."],
  ["We match comedians and shoot.", "Comics who fit your audience take it to the street, the sketch or the camera."],
  ["You get finished videos.", "Cut and ready to post or run as ads."],
];

const Ctas = ({ className = "" }: { className?: string }) => (
  <div className={`flex flex-wrap items-center gap-x-6 gap-y-4 ${className}`}>
    <a href={COMEDIQ_MEDIA_URL} target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn-solid">
      See Comediq Media <ArrowRight className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
    <a href={BOOK_CALL_URL} target="_blank" rel="noopener noreferrer" className="lp-link text-sm font-semibold">
      Book a quick call<span className="sr-only"> (opens in a new tab)</span>
    </a>
  </div>
);

const Bullets = () => (
  <ul className="mt-6 grid gap-3 sm:grid-cols-2">
    {BULLETS.map((item) => (
      <li key={item} className="flex gap-3 border-t border-[var(--lp-line)] pt-3 text-sm leading-relaxed">
        <span aria-hidden="true" className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--lp-accent)]" />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

/** Homepage section, above the app waitlist and footer. */
export const ForBrandsTeaser = () => (
  <section
    id={BRANDS_ANCHOR}
    className="mx-auto grid max-w-6xl scroll-mt-6 items-center gap-10 px-5 pb-14 sm:px-8 md:grid-cols-[1fr_1.1fr] md:pb-20"
    aria-labelledby="for-brands-heading"
  >
    <div className="md:order-last aspect-[1.5/1] overflow-hidden rounded-md">
      <img src="/landing/proof-4.jpg" alt="A comedian with a microphone in front of poster art" className="lp-photo" loading="lazy" />
    </div>
    <div>
      <p className="lp-eyebrow">For brands</p>
      <h2 id="for-brands-heading" className="lp-display mt-3 text-5xl">{HEADLINE}</h2>
      <p className="mt-4 max-w-md text-sm leading-relaxed">{BODY}</p>
      <Ctas className="mt-6" />
      <Link to="/brands" className="lp-link mt-5 inline-block text-sm font-semibold">
        How it works for brands
      </Link>
    </div>
  </section>
);

/** Full /brands page body. The page supplies the <h1> via this component. */
export const ForBrandsDetails = () => (
  <>
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-14 pt-4 sm:px-8 md:grid-cols-[1.1fr_1fr] md:pb-20" aria-labelledby="brands-heading">
      <div>
        <p className="lp-eyebrow">For brands</p>
        <h1 id="brands-heading" className="lp-display mt-3 text-5xl sm:text-6xl">{HEADLINE}</h1>
        <p className="mt-5 max-w-lg leading-relaxed">{BODY}</p>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-[var(--lp-muted)]">{SUBLINE}</p>
        <Ctas className="mt-7" />
      </div>
      <div className="aspect-[1.2/1] overflow-hidden rounded-md">
        <img src="/landing/proof-2.jpg" alt="A comedian mid-set in front of neon letters" className="lp-photo" />
      </div>
    </section>

    <section className="border-y border-[var(--lp-line)]" aria-labelledby="brands-get-heading">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 md:py-16">
        <h2 id="brands-get-heading" className="lp-display text-4xl sm:text-5xl">What you get</h2>
        <Bullets />
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 md:py-20" aria-labelledby="brands-how-heading">
      <h2 id="brands-how-heading" className="lp-display text-4xl sm:text-5xl">How it works</h2>
      <ol className="mt-8 grid gap-8 md:grid-cols-3">
        {STEPS.map(([title, detail], i) => (
          <li key={title} className="border-t border-[var(--lp-line)] pt-5">
            <span className="lp-display block text-5xl text-[var(--lp-accent)]" aria-hidden="true">{i + 1}</span>
            <h3 className="mt-3 text-lg font-semibold">
              <span className="sr-only">Step {i + 1}: </span>{title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--lp-muted)]">{detail}</p>
          </li>
        ))}
      </ol>
      <Ctas className="mt-12" />
    </section>
  </>
);
