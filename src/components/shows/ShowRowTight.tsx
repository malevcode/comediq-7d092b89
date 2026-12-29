import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, Check, ExternalLink, Instagram, MapPin, MoreHorizontal, Share2 } from "lucide-react";
import { instagramWebUrl, openInstagram } from "@/utils/instagramHandle";

/**
 * One show, drawn exactly like a mic card on the Perform tab (MicRowTight):
 * same glass card, same four lines, same icon row, and the same blue button
 * in the same bottom-right spot. Used by every show list (Laugh tab database
 * shows and pinned shows) so shows and mics never look different.
 *
 *   1 when · price   2 name   3 venue · @handle   4 icons + main button
 *
 * Must sit inside a `.mq` wrapper (see micListTheme.css) to pick up the
 * colours, light and dark.
 */
export interface ShowRowAction {
  label: string;
  /** A Comediq path ("/nye") or a full https:// address. */
  href?: string;
  external?: boolean;
  onClick?: () => void;
}

export interface ShowRowTightProps {
  when: string;
  /** Already formatted with cents, e.g. "$40.00", "Free" or "From $40.00". */
  price?: string;
  title: string;
  /** Tapping the name: opens the show's page or quick view. */
  onTitle?: () => void;
  titleHref?: string;
  venue: string;
  mapUrl?: string;
  igHandle?: string | null;
  shareUrl: string;
  calendarUrl?: string;
  primary: ShowRowAction;
  /** Flyer shown on top, full width. */
  image?: string;
  imageAlt?: string;
  /** What "More" reveals. */
  details?: ReactNode;
}

function ActionButton({ action, className, ariaLabel }: { action: ShowRowAction; className: string; ariaLabel: string }) {
  if (action.href && action.external) {
    return (
      <a href={action.href} target="_blank" rel="noopener noreferrer" className={className} aria-label={`${ariaLabel} (opens in a new tab)`}>
        {action.label}
        <ExternalLink aria-hidden="true" style={{ width: 16, height: 16 }} />
      </a>
    );
  }
  if (action.href) {
    return (
      <Link to={action.href} className={className} aria-label={ariaLabel}>
        {action.label}
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={action.onClick} aria-label={ariaLabel}>
      {action.label}
    </button>
  );
}

export function ShowRowTight({
  when,
  price,
  title,
  onTitle,
  titleHref,
  venue,
  mapUrl,
  igHandle,
  shareUrl,
  calendarUrl,
  primary,
  image,
  imageAlt,
  details,
}: ShowRowTightProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const detailsId = useId();
  const map = mapUrl || `https://maps.google.com/?q=${encodeURIComponent(venue)}`;

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url: shareUrl });
        return;
      } catch {
        /* fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* nothing else to do */
    }
  };

  const ig = (e: React.MouseEvent, handle: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    openInstagram(handle);
  };

  return (
    <article className="mq-row mq-show-row" style={{ ["--mq-strip" as string]: "#1E4894", ["--mq-strip-dark" as string]: "#8FC2F5" } as React.CSSProperties}>
      {image && <img className="mq-show-poster" src={image} alt={imageAlt ?? ""} loading="lazy" decoding="async" />}

      <div className="mq-l1">
        <p className="mq-when">{when}</p>
        <p className="mq-price">{price ? <span className="mq-price-big">{price}</span> : <span className="mq-price-note" />}</p>
      </div>

      {titleHref ? (
        <a
          href={titleHref}
          className="mq-name"
          title={title}
          onClick={(e) => {
            if (!onTitle || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            onTitle();
          }}
        >
          {title}
        </a>
      ) : onTitle ? (
        <button type="button" className="mq-name mq-name-btn" title={title} onClick={onTitle}>
          {title}
        </button>
      ) : (
        <p className="mq-name">{title}</p>
      )}

      <div className="mq-l3">
        <a className="mq-where" href={map} target="_blank" rel="noopener noreferrer" aria-label={`${venue}, open in maps`}>
          <MapPin aria-hidden="true" />
          <span>{venue}</span>
        </a>
        {igHandle && (
          <>
            <span className="mq-sep" aria-hidden="true">·</span>
            <a className="mq-handle-link" href={instagramWebUrl(igHandle)} target="_blank" rel="noopener noreferrer" onClick={(e) => ig(e, igHandle)}>
              @{igHandle}
            </a>
          </>
        )}
      </div>

      <div className="mq-acts">
        <div className="mq-icons">
          <button type="button" className="mq-btn mq-ic2" onClick={share} title={copied ? "Copied" : "Share"} aria-label={copied ? "Link copied" : `Share ${title}`}>
            {copied ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}
          </button>
          <a className="mq-btn mq-ic2" href={map} target="_blank" rel="noopener noreferrer" title="Map" aria-label={`Map to ${venue}`}>
            <MapPin aria-hidden="true" />
          </a>
          {igHandle ? (
            <a className="mq-btn mq-ic2" href={instagramWebUrl(igHandle)} target="_blank" rel="noopener noreferrer" title="Instagram" aria-label={`Instagram, @${igHandle}`} onClick={(e) => ig(e, igHandle)}>
              <Instagram aria-hidden="true" />
            </a>
          ) : (
            <span className="mq-ic2 mq-ic2-blank" aria-hidden="true" />
          )}
          {calendarUrl ? (
            <a className="mq-btn mq-ic2" href={calendarUrl} target="_blank" rel="noopener noreferrer" title="Calendar" aria-label="Add to Google Calendar">
              <CalendarPlus aria-hidden="true" />
            </a>
          ) : (
            <span className="mq-ic2 mq-ic2-blank" aria-hidden="true" />
          )}
          <button
            type="button"
            className="mq-btn mq-ic2 mq-more"
            title={expanded ? "Less" : "More"}
            aria-label={expanded ? "Hide details" : "More details"}
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded((x) => !x)}
          >
            <MoreHorizontal aria-hidden="true" />
          </button>
        </div>
        <div className="mq-reg-cell">
          <ActionButton action={primary} className="mq-btn-primary mq-reg" ariaLabel={`${primary.label}: ${title}`} />
        </div>
      </div>

      {expanded && (
        <div className="mq-expand" id={detailsId}>
          {details}
        </div>
      )}
    </article>
  );
}

/** Google Calendar link for a show. date "YYYY-MM-DD", time "7:00 PM" or "19:00". */
export function showCalendarUrl(title: string, date: string, time: string | null | undefined, venue: string, minutes = 90): string | undefined {
  const d = date.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!d) return undefined;
  let h = 20;
  let m = 0;
  const t = (time || "").match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (t) {
    h = Number(t[1]) % 24;
    m = Number(t[2] || 0);
    const ap = t[3]?.toLowerCase();
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  const start = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), h, m);
  const end = new Date(start.getTime() + minutes * 60000);
  const fmt = (x: Date) => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  const q = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${fmt(start)}/${fmt(end)}`, location: venue, ctz: "America/New_York" });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
