import { Link } from "react-router-dom";
import { MapPin, Mic, ExternalLink } from "lucide-react";
import type { PinnedShow, PinnedShowLink } from "@/config/pinnedShows";
import "./pinnedShows.css";

interface PinnedShowCardProps {
  show: PinnedShow;
  /** The first pinned show gets the big flyer on top. */
  hero?: boolean;
}

/** A button that goes to a Comediq page, or opens another site in a new tab. */
function ShowLink({ link, className }: { link: PinnedShowLink; className: string }) {
  if (link.external) {
    return (
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${link.label} (opens in a new tab)`}
        className={className}
      >
        {link.label}
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    );
  }
  return (
    <Link to={link.href} className={className}>
      {link.label}
    </Link>
  );
}

/**
 * One hand-picked show at the top of the Laugh tab. Its buttons go straight
 * to the show's own page instead of opening the detail popup, because these
 * shows are not database rows. Settings live in src/config/pinnedShows.ts.
 */
export function PinnedShowCardClassic({ show, hero = false }: PinnedShowCardProps) {
  const venueLine = show.address ? `${show.venueName}, ${show.address}` : show.venueName;

  return (
    <article className="pq-card">
      {hero && show.image && (
        <img
          src={show.image}
          alt={show.imageAlt ?? ""}
          width={1080}
          height={1350}
          className="h-[220px] w-full object-cover object-top sm:h-[300px]"
        />
      )}

      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-start gap-3">
          {!hero && (
            <div
              className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-xl bg-[#1E4894]"
              aria-hidden="true"
            >
              <Mic className="h-7 w-7 text-[#F4EDE1]" />
            </div>
          )}
          <div className="min-w-0">
            <p className="pq-kicker text-sm font-semibold">{show.kicker}</p>
            <h2
              className={`font-display uppercase leading-[0.95] text-comediq-cream ${
                hero ? "text-3xl sm:text-4xl" : "text-2xl"
              }`}
              style={{ textWrap: "balance" } as React.CSSProperties}
            >
              {show.title}
            </h2>
          </div>
        </div>

        {/* Each part stays on one line, so a time never splits from its PM. */}
        <p className="pq-muted flex flex-wrap gap-x-1.5 text-[15px] tabular-nums">
          {show.when.split(" · ").map((part, i) => (
            <span key={part} className="whitespace-nowrap">
              {i > 0 && <span aria-hidden="true">· </span>}
              {part}
            </span>
          ))}
        </p>

        {show.mapUrl ? (
          <a
            href={show.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${venueLine}, open in maps (opens in a new tab)`}
            className="pq-link inline-flex items-start gap-1.5 self-start text-[15px]"
          >
            <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
            {venueLine}
          </a>
        ) : (
          <p className="pq-muted text-[15px]">{venueLine}</p>
        )}

        {show.hosts && show.hosts.length > 0 && (
          <p className="pq-muted text-[15px]">
            With{" "}
            {show.hosts.map((host, i) => (
              <span key={host.name}>
                {i > 0 && (i === show.hosts!.length - 1 ? " and " : ", ")}
                {host.instagram ? (
                  <a
                    href={`https://instagram.com/${host.instagram}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pq-link font-semibold"
                  >
                    {host.name} (@{host.instagram})
                  </a>
                ) : (
                  <span className="font-semibold text-white">{host.name}</span>
                )}
              </span>
            ))}
          </p>
        )}

        {show.details?.map((line) => (
          <p key={line} className="pq-muted text-[15px]">
            {line}
          </p>
        ))}

        {show.prices && show.prices.length > 0 && (
          <dl className="mt-1 divide-y divide-white/15 rounded-xl border border-white/15 text-[15px]">
            {show.prices.map((tier) => (
              <div key={tier.label} className="flex items-center justify-between gap-3 px-3 py-2">
                <dt className="pq-muted">{tier.label}</dt>
                <dd className="font-bold tabular-nums text-white">{tier.price}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <ShowLink link={show.primary} className="pq-btn-primary sm:min-w-[200px]" />
          {show.secondary && <ShowLink link={show.secondary} className="pq-btn" />}
        </div>
      </div>
    </article>
  );
}
