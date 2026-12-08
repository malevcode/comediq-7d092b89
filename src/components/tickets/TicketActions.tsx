import { useRef, useState } from 'react';

import { ShowTicket, ShowTicketStory, type ShowTicketData } from '@/components/tickets/ShowTicket';
import {
  buildTicketIcs,
  googleCalendarUrl,
  type MalevShow,
} from '@/api/showReservations';
import { v3colors } from '@/theme/v3';

/**
 * Add to calendar, save the ticket, share it to a story.
 *
 * The two PNGs are made from the same <ShowTicket /> the screen shows, rendered
 * off-screen at its natural size: 1080x440 for the saved ticket and 1080x1920
 * for the story. Off-screen rather than hidden, because `display: none` has no
 * layout and html-to-image would capture nothing.
 *
 * html-to-image is the only new dependency and is free. There is no image
 * service and nothing leaves the browser: the canvas is drawn locally and the
 * file is handed straight to the download.
 */

const OFFSCREEN: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: -20000,
  pointerEvents: 'none',
  opacity: 1,
  zIndex: -1,
};

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function nodeToPngBlob(node: HTMLElement, width: number, height: number): Promise<Blob> {
  const { toBlob } = await import('html-to-image');
  const blob = await toBlob(node, {
    width,
    height,
    pixelRatio: 1,
    backgroundColor: v3colors.ink,
    // The ticket is one self-contained node; fetching the whole Google Fonts
    // stylesheet on every tap is slow and can fail offline, and the face is
    // already loaded in the page, so it renders from the document's own fonts.
    skipFonts: false,
    cacheBust: true,
  });
  if (!blob) throw new Error('The image did not render.');
  return blob;
}

export function TicketActions({
  data,
  show,
  ticketUrl,
  onCancel,
  cancelling,
  cancelled,
}: {
  data: ShowTicketData;
  show: MalevShow;
  ticketUrl: string;
  /** Omitted on a cancelled ticket, or where cancelling makes no sense. */
  onCancel?: () => void;
  cancelling?: boolean;
  cancelled?: boolean;
}) {
  const landscape = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<null | 'ticket' | 'story'>(null);
  const [error, setError] = useState<string | null>(null);

  const slug = `malev-friends-${show.show_date.slice(0, 10)}-${data.ticketNo}`;

  const downloadIcs = () => {
    const ics = buildTicketIcs(show, { ticketUrl });
    saveBlob(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), `${slug}.ics`);
  };

  const saveTicket = async () => {
    setError(null);
    setBusy('ticket');
    try {
      if (!landscape.current) throw new Error('The image did not render.');
      const blob = await nodeToPngBlob(landscape.current, 1080, 440);
      saveBlob(blob, `${slug}.png`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the ticket.');
    } finally {
      setBusy(null);
    }
  };

  const shareStory = async () => {
    setError(null);
    setBusy('story');
    try {
      if (!story.current) throw new Error('The image did not render.');
      const blob = await nodeToPngBlob(story.current, 1080, 1920);
      const file = new File([blob], `${slug}-story.png`, { type: 'image/png' });

      // On a phone this opens the share sheet, so the image can go straight
      // into a story. Everywhere else it downloads.
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: 'Malev & Friends' });
      } else {
        saveBlob(blob, `${slug}-story.png`);
      }
    } catch (caught) {
      // A cancelled share sheet is not a failure.
      if ((caught as Error)?.name === 'AbortError') return;
      setError(caught instanceof Error ? caught.message : 'Could not make the story image.');
    } finally {
      setBusy(null);
    }
  };

  const button = {
    base: 'flex h-14 flex-1 items-center justify-center rounded-full text-base font-bold sm:text-lg',
    filled: { background: v3colors.sky, color: v3colors.ink },
    outline: { border: `2px solid ${v3colors.sky}`, color: v3colors.sky },
  };

  return (
    <>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={downloadIcs}
          className={button.base}
          style={button.outline}
          data-testid="ticket-calendar"
        >
          Add to calendar
        </button>
        <button
          type="button"
          onClick={saveTicket}
          disabled={busy !== null}
          className={button.base}
          style={busy === 'ticket' ? { ...button.outline, opacity: 0.6 } : button.outline}
          data-testid="ticket-save"
        >
          {busy === 'ticket' ? 'Saving…' : 'Save ticket'}
        </button>
        <button
          type="button"
          onClick={shareStory}
          disabled={busy !== null}
          className={button.base}
          style={busy === 'story' ? { ...button.filled, opacity: 0.6 } : button.filled}
          data-testid="ticket-story"
        >
          {busy === 'story' ? 'Making…' : 'Share to your story'}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <a
          href={googleCalendarUrl(show, { ticketUrl })}
          target="_blank"
          rel="noreferrer noopener"
          className="text-sm font-semibold underline underline-offset-2"
          style={{ color: 'rgba(244,237,225,0.75)' }}
          data-testid="ticket-google-calendar"
        >
          Or add it to Google Calendar
        </a>
        {onCancel && !cancelled ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={cancelling}
            className="text-sm font-semibold underline underline-offset-2"
            style={{ color: 'rgba(244,237,225,0.6)' }}
            data-testid="ticket-cancel"
          >
            {cancelling ? 'Cancelling…' : "Can't make it?"}
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="mt-3 text-sm" role="alert" style={{ color: '#FFB4AB' }}>
          {error}
        </p>
      ) : null}

      {/* Off-screen, at natural size, purely so the two PNGs have something to
          photograph. Not shown to anybody. */}
      <div style={OFFSCREEN} aria-hidden="true">
        <div ref={landscape} style={{ width: 1080, height: 440, background: v3colors.ink }}>
          <ShowTicket data={data} layout="landscape" idPrefix="png" />
        </div>
        <div ref={story}>
          <ShowTicketStory data={data} />
        </div>
      </div>
    </>
  );
}
