import { QRCodeSVG } from 'qrcode.react';

import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import { formatShowDate, formatShowTime, type MalevShow, type ShowReservation } from '@/api/showReservations';

/**
 * The Malev & Friends ticket, from docs/design/tickets/MalevFriends_Mock_Ticket.png.
 *
 * Drawn in HTML and CSS rather than as an image so the name, the number and the
 * QR stay live text and stay sharp on any screen.
 *
 * Wide: the main section on the left at about 70%, a dashed perforation with a
 * notch bitten out of the top and bottom edge, and the stub on the right.
 * Under 640px it stacks: main section on top, a horizontal perforation with
 * notches on the left and right edges, stub underneath with a bigger QR.
 */

const TICKET_BASE = 'https://comediq.com/t/';

/** Doors is half an hour before the show unless the row says otherwise. */
function doorsLabel(show: MalevShow): string {
  if (show.doors_time) return formatShowTime(show.doors_time) ?? '';
  const match = (show.show_time ?? '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '';
  const minutes = Number(match[1]) * 60 + Number(match[2]) - 30;
  const wrapped = (minutes + 24 * 60) % (24 * 60);
  return formatShowTime(`${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`) ?? '';
}

/** "Sat Dec 5", the way the mock writes it. */
function shortDate(showDate: string): string {
  const [year, month, day] = showDate.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return showDate;
  return new Date(year, month - 1, day)
    .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    .replace(',', '');
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-0.5 text-[11px] font-semibold sm:text-xs" style={{ color: v3colors.sky }}>
        {label}
      </div>
      <div
        className="text-[13px] leading-tight sm:text-lg"
        style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream }}
      >
        {value}
      </div>
    </div>
  );
}

export function MalevTicket({
  reservation,
  show,
  showNumber,
  /** The page colour behind the ticket, so the notches look bitten out of it. */
  pageBackground = v3colors.ink,
}: {
  reservation: ShowReservation;
  show: MalevShow | null;
  showNumber?: number | null;
  pageBackground?: string;
}) {
  const code = reservation.ticket_code ?? '';
  const admits = reservation.party_size > 1 ? `Admit ${reservation.party_size}` : 'Admit one';
  const ticketNo = String(reservation.ticket_no ?? 0).padStart(4, '0');

  // The diagonal lattice and the glow over the main section, both from the mock.
  const lattice = {
    backgroundImage: [
      'repeating-linear-gradient(45deg, rgba(143,194,245,0.13) 0 1.5px, transparent 1.5px 46px)',
      'repeating-linear-gradient(-45deg, rgba(143,194,245,0.10) 0 1.5px, transparent 1.5px 46px)',
      'radial-gradient(circle at 78% 42%, rgba(143,194,245,0.30) 0%, rgba(143,194,245,0) 58%)',
    ].join(','),
  };

  const notch = (extra: React.CSSProperties) => ({
    position: 'absolute' as const,
    width: 26,
    height: 26,
    borderRadius: '50%',
    background: pageBackground,
    ...extra,
  });

  return (
    <div className="w-full">
      <div
        className="relative flex w-full flex-col overflow-hidden sm:flex-row"
        style={{ background: v3colors.royal, borderRadius: 16 }}
      >
        {/* ---------------------------- main ---------------------------- */}
        <div className="relative min-w-0 flex-1 p-6 sm:p-8" style={lattice}>
          <div className="mb-5 flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{ background: v3colors.cream }}
            >
              <img src="/brand/comediq-q-logo.png" alt="" width={22} height={22} />
            </span>
            <span className="text-sm font-semibold sm:text-base" style={{ color: v3colors.sky }}>
              Comediq presents
            </span>
          </div>

          <div className="relative">
            <h1
              className="m-0 text-[clamp(38px,12vw,76px)] leading-[0.92]"
              style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream }}
            >
              Malev &amp;
              <br />
              Friends
            </h1>

            {/* The tilted card, overlapping to the right of the title. */}
            {showNumber ? (
              <div
                className="mt-4 inline-block sm:absolute sm:right-0 sm:top-[46%] sm:mt-0"
                style={{ transform: 'rotate(6deg)' }}
              >
                <div
                  className="px-4 py-2 text-center sm:px-5 sm:py-2.5"
                  style={{
                    background: v3colors.cream,
                    borderRadius: 12,
                    boxShadow: `7px 7px 0 ${v3colors.sky}`,
                  }}
                >
                  <div
                    className="text-lg sm:text-2xl"
                    style={{ ...V3_DISPLAY_STYLE, color: v3colors.royal }}
                  >
                    Show #{showNumber}
                  </div>
                  <div className="text-[11px] font-bold" style={{ color: v3colors.royal }}>
                    Every Saturday
                  </div>
                </div>
                {reservation.laughpass ? (
                  <div
                    className="mt-2 inline-block rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{ background: v3colors.cream, color: v3colors.royal }}
                  >
                    LaughPass
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <p className="mb-0 mt-4 text-sm sm:text-base" style={{ color: 'rgba(244,237,225,0.92)' }}>
            Stand-up comedy · {show?.venue_name ?? 'Brooklyn Art Haus'}
          </p>

          <div className="my-4 h-px w-full" style={{ background: 'rgba(255,255,255,0.2)' }} />

          <div className="grid grid-cols-4 gap-2 sm:gap-4">
            <Field label="Date" value={show ? shortDate(show.show_date) : '—'} />
            <Field label="Doors" value={show ? doorsLabel(show) || '—' : '—'} />
            <Field label="Show" value={show ? formatShowTime(show.show_time) ?? '—' : '—'} />
            <Field label="Seat" value="General" />
          </div>
        </div>

        {/* ------------------------ perforation ------------------------ */}
        <div className="relative shrink-0" aria-hidden="true">
          {/* wide: a vertical dashed line with a notch top and bottom */}
          <div
            className="hidden h-full sm:block"
            style={{ width: 0, borderLeft: `2px dashed ${v3colors.sky}` }}
          />
          <div className="hidden sm:block" style={notch({ top: -13, left: -13 })} />
          <div className="hidden sm:block" style={notch({ bottom: -13, left: -13 })} />

          {/* narrow: the same line turned horizontal, notches at the edges */}
          <div
            className="block w-full sm:hidden"
            style={{ height: 0, borderTop: `2px dashed ${v3colors.sky}` }}
          />
          <div className="block sm:hidden" style={notch({ left: -13, top: -13 })} />
          <div className="block sm:hidden" style={notch({ right: -13, top: -13 })} />
        </div>

        {/* ---------------------------- stub ---------------------------- */}
        <div className="flex shrink-0 flex-col items-center justify-center gap-3 p-6 sm:w-[30%] sm:p-7">
          <div
            className="flex items-center justify-center"
            style={{
              background: v3colors.cream,
              borderRadius: 18,
              padding: 10,
              boxShadow: `0 0 0 6px rgba(143,194,245,0.45)`,
            }}
          >
            <QRCodeSVG
              value={`${TICKET_BASE}${code}`}
              // H leaves room for the logo punched into the middle.
              level="H"
              bgColor={v3colors.cream}
              fgColor={v3colors.ink}
              includeMargin={false}
              className="h-[104px] w-[104px] sm:h-[96px] sm:w-[96px]"
              imageSettings={{
                src: '/brand/comediq-q-logo.png',
                height: 22,
                width: 22,
                excavate: true,
              }}
            />
          </div>

          <div className="text-center">
            <div
              className="text-2xl leading-tight sm:text-3xl"
              style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream }}
            >
              {admits}
            </div>
            <div className="mt-0.5 text-xs font-bold" style={{ color: v3colors.sky }}>
              Malev &amp; Friends
            </div>
          </div>

          <div className="text-center">
            <div className="text-[11px] font-semibold" style={{ color: 'rgba(244,237,225,0.75)' }}>
              Ticket no.
            </div>
            <div className="text-xl sm:text-2xl" style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream }}>
              {ticketNo}
            </div>
          </div>

          <div className="text-center text-[10px]" style={{ color: 'rgba(244,237,225,0.8)' }}>
            comediq.com/MalevAndFriends
          </div>
        </div>
      </div>

      {/* Outside the ticket, per the brief. */}
      {reservation.source === 'storytime' && reservation.story_due_at ? (
        <p className="mt-4 text-center text-base" style={{ color: v3colors.sky }}>
          Post your StoryTime story by{' '}
          {new Date(reservation.story_due_at).toLocaleDateString('en-US', {
            timeZone: 'America/New_York',
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })}
          , 11:59pm
        </p>
      ) : null}
    </div>
  );
}

export { formatShowDate };
