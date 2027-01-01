import { format, parseISO } from "date-fns";
import { Link } from "react-router-dom";
import { AudienceShow } from "@/api/audienceShows";
import { formatShowTime } from "@/utils/formatShowTime";
import { parseInstagramHandle } from "@/utils/instagramHandle";
import { formatMoney, parseMicPrice, withCents } from "@/utils/micRowFormat";
import { ShowRowTight, showCalendarUrl, type ShowRowAction } from "./ShowRowTight";

interface AudienceShowCardProps {
  show: AudienceShow;
  onClick: () => void;
}

/** Price for the card's top right, always with cents. */
function showPrice(show: AudienceShow): string | undefined {
  if (show.is_paid && show.price_cents) return formatMoney(show.price_cents / 100);
  if (show.ticket_price) {
    const p = parseMicPrice(show.ticket_price);
    return p.big || withCents(show.ticket_price);
  }
  if (show.allows_rsvp) return "Free";
  return undefined;
}

/**
 * A database show on the Laugh tab, drawn as the standard show card: same
 * look, same lines and the same main button spot as a mic card. Tapping the
 * name or the button opens the show's detail popup, where buying and RSVP
 * live. The old card is kept, unused, in AudienceShowCardClassic.tsx.
 */
export function AudienceShowCard({ show, onClick }: AudienceShowCardProps) {
  const date = parseISO(show.show_date);
  const time = formatShowTime(show.show_time);
  const when = [format(date, "EEE").toUpperCase(), format(date, "MMM d"), time].filter(Boolean).join(" · ");
  const external = show.external_ticket_url || show.ticket_url;
  const venue = show.venue_address ? `${show.venue_name}, ${show.venue_address}` : show.venue_name;

  let primary: ShowRowAction;
  if (external) primary = { label: "Get tickets", href: external, external: true };
  else if (show.is_paid && show.price_cents) primary = { label: "Get tickets", onClick };
  else if (show.allows_rsvp) primary = { label: "Reserve", onClick };
  else primary = { label: "Details", onClick };

  const origin = typeof window !== "undefined" ? window.location.origin : "https://comediq.com";

  return (
    <ShowRowTight
      when={when}
      price={showPrice(show)}
      title={show.title}
      // Flyer on the card for shows a host listed here.
      image={(show as { submitted_by?: string | null }).submitted_by ? show.image_url ?? undefined : undefined}
      imageAlt={`Flyer for ${show.title}`}
      titleHref={`/laugh?show=${show.id}`}
      onTitle={onClick}
      venue={venue}
      mapUrl={
        show.latitude && show.longitude
          ? `https://maps.google.com/?q=${show.latitude},${show.longitude}`
          : `https://maps.google.com/?q=${encodeURIComponent(venue)}`
      }
      igHandle={parseInstagramHandle(show.instagram_handle)}
      shareUrl={`${origin}/laugh?show=${show.id}`}
      calendarUrl={showCalendarUrl(show.title, show.show_date, show.show_time, venue)}
      primary={primary}
      details={
        <>
          {show.doors_time && <p className="mq-span">Doors {formatShowTime(show.doors_time)}</p>}
          {show.lineup && <p className="mq-span">With {show.lineup}</p>}
          {show.description && <p className="mq-span mq-muted">{show.description.length > 280 ? `${show.description.slice(0, 280)}...` : show.description}</p>}
          {show.rsvp_count > 0 && <p className="mq-span mq-muted">{show.rsvp_count} going</p>}
          <p className="mq-span">
            <button type="button" className="mq-btn" onClick={onClick}>Full details</button>{" "}
            <Link to="/showtn">See LaughPass</Link>
          </p>
        </>
      }
    />
  );
}
