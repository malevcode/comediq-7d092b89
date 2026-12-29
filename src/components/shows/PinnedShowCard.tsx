import { Link } from "react-router-dom";
import type { PinnedShow } from "@/config/pinnedShows";
import { ShowRowTight, showCalendarUrl } from "./ShowRowTight";

interface PinnedShowCardProps {
  show: PinnedShow;
  /** The first pinned show gets its flyer on top. */
  hero?: boolean;
}

/**
 * One hand-picked show at the top of the Laugh tab, drawn as the standard
 * show card (same look and button spot as every mic and show). Settings live
 * in src/config/pinnedShows.ts. The old dark card is kept, unused, in
 * PinnedShowCardClassic.tsx.
 */
export function PinnedShowCard({ show, hero = false }: PinnedShowCardProps) {
  const venueLine = show.address ? `${show.venueName}, ${show.address}` : show.venueName;
  const shareUrl = show.primary.external
    ? show.primary.href
    : `${typeof window !== "undefined" ? window.location.origin : "https://comediq.com"}${show.primary.href}`;
  const mainHost = show.hosts?.find((h) => h.instagram)?.instagram;

  return (
    <ShowRowTight
      when={show.whenShort}
      price={show.priceShort}
      title={show.title}
      titleHref={show.primary.external ? undefined : show.primary.href}
      venue={venueLine}
      mapUrl={show.mapUrl}
      igHandle={mainHost}
      shareUrl={shareUrl}
      calendarUrl={show.calendar ? showCalendarUrl(show.title, show.calendar.date, show.calendar.time, venueLine) : undefined}
      primary={show.primary}
      image={hero ? show.image : undefined}
      imageAlt={show.imageAlt}
      details={
        <>
          <p className="mq-span"><strong>{show.kicker}.</strong> {show.when}</p>
          {show.hosts && show.hosts.length > 0 && (
            <p className="mq-span">
              With{" "}
              {show.hosts.map((host, i) => (
                <span key={host.name}>
                  {i > 0 && (i === show.hosts!.length - 1 ? " and " : ", ")}
                  {host.instagram ? (
                    <a href={`https://instagram.com/${host.instagram}`} target="_blank" rel="noopener noreferrer">
                      {host.name} (@{host.instagram})
                    </a>
                  ) : (
                    host.name
                  )}
                </span>
              ))}
            </p>
          )}
          {show.details?.map((line) => (
            <p key={line} className="mq-span mq-muted">{line}</p>
          ))}
          {show.prices?.map((tier) => (
            <p key={tier.label} className="mq-span mq-show-tier">
              <span>{tier.label}</span>
              <strong className="tabular-nums">{tier.price}</strong>
            </p>
          ))}
          {show.secondary && (
            <p className="mq-span">
              {show.secondary.external ? (
                <a href={show.secondary.href} target="_blank" rel="noopener noreferrer">{show.secondary.label}</a>
              ) : (
                <Link to={show.secondary.href}>{show.secondary.label}</Link>
              )}
            </p>
          )}
        </>
      }
    />
  );
}
