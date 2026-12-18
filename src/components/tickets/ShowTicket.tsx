import { useEffect, useRef, useState } from 'react';

import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * The Malev & Friends ticket, from docs/design/malev-friends-ticket/Ticket.dc.html.
 *
 * The board is 1080x440. Rather than re-guess every size at every screen width,
 * the landscape version IS that board, drawn at its natural size and scaled by
 * one transform to fit its container. So it is pixel-faithful at any width, and
 * the PNG export is the same component at scale 1 with nothing to go wrong.
 *
 * Under 640px it switches to a stacked layout: body on top, a dashed tear line
 * across, stub underneath. That is a different arrangement rather than a
 * shrunken one, because 1080px of landscape on a phone is unreadable.
 *
 * Drawn in HTML and CSS, never as an image, so the name and the number stay
 * live text and stay sharp.
 *
 * MalevTicket (the 2026-12-04 design, with the QR) is untouched and still used
 * by nothing else; this replaces it on screen only.
 */

const BOARD_WIDTH = 1080;
const BOARD_HEIGHT = 440;
const STUB_WIDTH = 250;
const STACK_BREAKPOINT = 640;

/** Where people check show info. */
export const MALEV_INSTAGRAM_URL = 'https://www.instagram.com/malevandfriends';

/** The title block, as a link to the show's Instagram, in a new tab. */
function TitleLink({ children }: { children: React.ReactNode }) {
  return (
    <a
      href={MALEV_INSTAGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Malev & Friends on Instagram, opens in a new tab"
      title="Show info on Instagram"
      style={{ position: 'relative', display: 'block', color: 'inherit', textDecoration: 'none' }}
      data-testid="ticket-instagram"
    >
      {children}
    </a>
  );
}

export interface ShowTicketData {
  /** The guest's name. Blank on the empty preview. */
  name?: string | null;
  /** "Sat Dec 12". */
  dateLabel: string;
  doorsLabel: string;
  showLabel: string;
  seatLabel: string;
  /** The number in the tilted sticker. */
  showNumber?: number | null;
  /** The number on the stub, already padded. */
  ticketNo: string;
  venueName?: string | null;
  /** "Admit one" / "Admit 3". */
  admits: string;
  cancelled?: boolean;
}

/** The dark-map grid: rotated blocks, like a city seen from above. */
function MapGrid({ id }: { id: string }) {
  return (
    <svg
      width={760}
      height={BOARD_HEIGHT}
      viewBox={`0 0 760 ${BOARD_HEIGHT}`}
      style={{ position: 'absolute', right: 0, top: 0, opacity: 0.22 }}
      aria-hidden="true"
    >
      <defs>
        <pattern id={id} width="96" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(-29)">
          <rect width="96" height="36" fill="#3A4CC2" />
          <rect x="5" y="4" width="86" height="28" rx="2" fill={v3colors.deep} />
        </pattern>
      </defs>
      <rect width={760} height={BOARD_HEIGHT} fill={`url(#${id})`} />
    </svg>
  );
}

const SPOTLIGHT: React.CSSProperties = {
  position: 'absolute',
  right: -70,
  top: -60,
  width: 380,
  height: 380,
  borderRadius: '50%',
  background: 'radial-gradient(closest-side, rgba(143,194,245,.38), rgba(143,194,245,0))',
};

function QBadge({ size, glow = false }: { size: number; glow?: boolean }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: v3colors.cream,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 auto',
        boxShadow: glow ? '0 0 0 6px rgba(143,194,245,.35), 0 0 36px rgba(143,194,245,.6)' : undefined,
      }}
    >
      <img
        src="/brand/comediq-q-logo.png"
        alt=""
        width={Math.round(size * 0.65)}
        height={Math.round(size * 0.65)}
        style={{ display: 'block' }}
      />
    </span>
  );
}

const lf = (fontSize: number): React.CSSProperties => ({
  ...V3_DISPLAY_STYLE,
  fontSize,
  lineHeight: 0.92,
});

function Field({ label, value, scale = 1 }: { label: string; value: string; scale?: number }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 13 * scale, fontWeight: 600, color: v3colors.sky }}>{label}</div>
      <div style={{ ...lf(26 * scale), marginTop: 6 * scale, color: v3colors.cream }}>{value}</div>
    </div>
  );
}

function Sticker({ showNumber, scale = 1, tilted = true }: { showNumber?: number | null; scale?: number; tilted?: boolean }) {
  if (!showNumber) return null;
  return (
    <div
      style={{
        transform: tilted ? 'rotate(-6deg)' : undefined,
        background: v3colors.cream,
        color: '#1A5FB4',
        padding: `${12 * scale}px ${18 * scale}px ${10 * scale}px ${16 * scale}px`,
        borderRadius: `${18 * scale}px ${8 * scale}px ${22 * scale}px ${10 * scale}px`,
        boxShadow: `${4 * scale}px ${4 * scale}px 0 ${v3colors.sky}`,
        textAlign: 'center',
      }}
    >
      <div style={lf(30 * scale)}>Show #{showNumber}</div>
      <div style={{ fontSize: 12 * scale, fontWeight: 700, marginTop: 4 * scale }}>Every Saturday</div>
    </div>
  );
}

/** The body's own contents, shared by both layouts. */
function Body({ data, scale, gridId }: { data: ShowTicketData; scale: number; gridId: string }) {
  return (
    <>
      <MapGrid id={gridId} />
      <div style={SPOTLIGHT} aria-hidden="true" />

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12 * scale }}>
        <QBadge size={40 * scale} />
        <span style={{ fontSize: 16 * scale, fontWeight: 600, color: v3colors.sky }}>Comediq presents</span>
      </div>

      <TitleLink>
        <div style={{ ...lf(104 * scale), color: v3colors.cream }}>
          Malev &amp;
          <br />
          Friends
        </div>
        <div
          style={{
            fontSize: 20 * scale,
            fontWeight: 500,
            marginTop: 16 * scale,
            color: 'rgba(244,237,225,.8)',
          }}
        >
          Stand-up comedy · {data.venueName || 'Brooklyn Art Haus'}
        </div>
      </TitleLink>

      <div
        style={{
          position: 'relative',
          display: 'flex',
          gap: 36 * scale,
          paddingTop: 20 * scale,
          borderTop: `1.5px solid rgba(244,237,225,.2)`,
        }}
      >
        <Field label="Date" value={data.dateLabel} scale={scale} />
        <Field label="Doors" value={data.doorsLabel} scale={scale} />
        <Field label="Show" value={data.showLabel} scale={scale} />
        <Field label="Seat" value={data.seatLabel} scale={scale} />
      </div>

      <div style={{ position: 'absolute', right: 44 * scale, top: 150 * scale }}>
        <Sticker showNumber={data.showNumber} scale={scale} />
      </div>
    </>
  );
}

function Stub({ data, scale }: { data: ShowTicketData; scale: number }) {
  return (
    <>
      <QBadge size={92 * scale} glow />
      <div>
        <div style={{ ...lf(44 * scale), color: v3colors.cream }}>
          {data.admits.includes(' ') ? (
            <>
              {data.admits.split(' ')[0]}
              <br />
              {data.admits.split(' ').slice(1).join(' ')}
            </>
          ) : (
            data.admits
          )}
        </div>
        <div style={{ fontSize: 14 * scale, fontWeight: 600, marginTop: 12 * scale, color: v3colors.sky }}>
          Malev &amp; Friends
        </div>
        {data.name ? (
          <div
            style={{
              fontSize: 16 * scale,
              fontWeight: 600,
              marginTop: 10 * scale,
              color: v3colors.cream,
              maxWidth: 194 * scale,
              overflowWrap: 'anywhere',
            }}
            data-testid="ticket-name"
          >
            {data.name}
          </div>
        ) : null}
      </div>
      <div style={{ width: '100%' }}>
        <div style={{ fontSize: 12 * scale, fontWeight: 600, color: 'rgba(244,237,225,.7)' }}>Ticket no.</div>
        <div style={{ ...lf(30 * scale), marginTop: 4 * scale, fontStretch: '100%', color: v3colors.cream }}>
          {data.ticketNo}
        </div>
        <div style={{ fontSize: 12 * scale, marginTop: 12 * scale, color: 'rgba(244,237,225,.75)' }}>
          comediq.com/MalevAndFriends
        </div>
      </div>
    </>
  );
}

/**
 * @param layout 'auto' measures the container. 'landscape' and 'stacked' force
 *   one, which is what the PNG exports use.
 * @param pageBackground the colour behind the ticket, so the notches look
 *   bitten out of the page rather than painted on.
 */
export function ShowTicket({
  data,
  layout = 'auto',
  pageBackground = v3colors.ink,
  idPrefix = 'tk',
}: {
  data: ShowTicketData;
  layout?: 'auto' | 'landscape' | 'stacked';
  pageBackground?: string;
  idPrefix?: string;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(layout === 'landscape' ? BOARD_WIDTH : 0);

  useEffect(() => {
    if (layout !== 'auto') return;
    const node = wrapper.current;
    if (!node) return;
    const measure = () => setWidth(node.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [layout]);

  const stacked = layout === 'stacked' || (layout === 'auto' && width > 0 && width < STACK_BREAKPOINT);
  const gridId = `${idPrefix}-grid`;
  const dim = data.cancelled ? { opacity: 0.55, filter: 'grayscale(0.4)' } : undefined;

  /* ------------------------------ stacked ------------------------------ */
  if (stacked) {
    // Fluid, so it fits any phone. 24px of padding, type in rem-ish px that
    // suit a 390px screen rather than a scaled-down 1080px board.
    return (
      <div ref={wrapper} style={dim}>
        <div
          style={{
            position: 'relative',
            background: v3colors.royal,
            borderRadius: '22px 22px 0 0',
            overflow: 'hidden',
            padding: '24px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            filter: 'drop-shadow(0 20px 40px rgba(2,10,30,.5))',
          }}
          data-testid="show-ticket-body"
        >
          <MapGrid id={gridId} />
          <div style={SPOTLIGHT} aria-hidden="true" />

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>
            <QBadge size={32} />
            <span style={{ fontSize: 13, fontWeight: 600, color: v3colors.sky }}>Comediq presents</span>
          </div>

          <TitleLink>
            <div style={{ ...lf(46), color: v3colors.cream }}>
              Malev &amp;
              <br />
              Friends
            </div>
            <div style={{ fontSize: 13, fontWeight: 500, marginTop: 10, color: 'rgba(244,237,225,.8)' }}>
              Stand-up comedy · {data.venueName || 'Brooklyn Art Haus'}
            </div>
          </TitleLink>

          <div style={{ position: 'relative', alignSelf: 'flex-start' }}>
            <Sticker showNumber={data.showNumber} scale={0.8} />
          </div>

          <div
            style={{
              position: 'relative',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '14px 18px',
              paddingTop: 16,
              borderTop: `1.5px solid rgba(244,237,225,.2)`,
            }}
          >
            <Field label="Date" value={data.dateLabel} scale={0.92} />
            <Field label="Doors" value={data.doorsLabel} scale={0.92} />
            <Field label="Show" value={data.showLabel} scale={0.92} />
            <Field label="Seat" value={data.seatLabel} scale={0.92} />
          </div>
        </div>

        {/* The tear line, with a notch bitten out of each side. */}
        <div style={{ position: 'relative', height: 34, background: v3colors.deep }}>
          <span
            style={{
              position: 'absolute',
              left: -17,
              top: 0,
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: pageBackground,
            }}
          />
          <span
            style={{
              position: 'absolute',
              right: -17,
              top: 0,
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: pageBackground,
            }}
          />
          <span
            style={{
              position: 'absolute',
              left: 26,
              right: 26,
              top: 16,
              borderTop: `3px dashed rgba(244,237,225,.55)`,
            }}
          />
        </div>

        <div
          style={{
            background: v3colors.deep,
            borderRadius: '0 0 22px 22px',
            padding: '20px 22px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: 18,
          }}
          data-testid="show-ticket-stub"
        >
          <QBadge size={64} glow />
          <div style={{ flex: '1 1 auto', minWidth: 0 }}>
            <div style={{ ...lf(26), color: v3colors.cream }}>{data.admits}</div>
            {data.name ? (
              <div
                style={{ fontSize: 14, fontWeight: 600, marginTop: 4, color: v3colors.cream, overflowWrap: 'anywhere' }}
                data-testid="ticket-name"
              >
                {data.name}
              </div>
            ) : null}
            <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(244,237,225,.7)', marginTop: 10 }}>
              Ticket no.
            </div>
            <div style={{ ...lf(24), fontStretch: '100%', color: v3colors.cream }} data-testid="ticket-no">
              {data.ticketNo}
            </div>
            <div style={{ fontSize: 11, marginTop: 8, color: 'rgba(244,237,225,.75)' }}>
              comediq.com/MalevAndFriends
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ----------------------------- landscape ----------------------------- */
  // One transform does all the scaling, so every size stays in the proportions
  // the board was drawn in.
  const scale = layout === 'landscape' ? 1 : Math.min(1, (width || BOARD_WIDTH) / BOARD_WIDTH);

  return (
    <div ref={wrapper} style={{ width: '100%', ...dim }}>
      <div style={{ height: BOARD_HEIGHT * scale, overflow: 'hidden' }}>
        <div
          style={{
            width: BOARD_WIDTH,
            height: BOARD_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            display: 'flex',
            filter: 'drop-shadow(0 30px 60px rgba(2,10,30,.6))',
          }}
        >
          <div
            style={{
              position: 'relative',
              flex: '1 1 auto',
              height: '100%',
              background: v3colors.royal,
              borderRadius: '22px 0 0 22px',
              overflow: 'hidden',
              boxSizing: 'border-box',
              padding: '40px 48px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
            data-testid="show-ticket-body"
          >
            <Body data={data} scale={1} gridId={gridId} />
          </div>

          {/* Perforation: two notches and a dashed line. */}
          <div style={{ position: 'relative', flex: '0 0 0', width: 0 }}>
            <span
              style={{
                position: 'absolute',
                left: -22,
                top: -22,
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: pageBackground,
              }}
            />
            <span
              style={{
                position: 'absolute',
                left: -22,
                bottom: -22,
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: pageBackground,
              }}
            />
            <span
              style={{
                position: 'absolute',
                left: -1,
                top: 34,
                bottom: 34,
                borderLeft: `3px dashed rgba(244,237,225,.55)`,
              }}
            />
          </div>

          <div
            style={{
              flex: `0 0 ${STUB_WIDTH}px`,
              height: '100%',
              background: v3colors.deep,
              borderRadius: '0 22px 22px 0',
              boxSizing: 'border-box',
              padding: '36px 28px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              textAlign: 'center',
            }}
            data-testid="show-ticket-stub"
          >
            <Stub data={data} scale={1} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** 1080x1920 for Instagram, the ticket on an ink ground with one line of copy. */
export function ShowTicketStory({ data }: { data: ShowTicketData }) {
  return (
    <div
      style={{
        width: 1080,
        height: 1920,
        background: v3colors.ink,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 72,
        padding: 64,
        boxSizing: 'border-box',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: -200,
          left: -200,
          width: 900,
          height: 900,
          borderRadius: '50%',
          background: 'radial-gradient(closest-side, rgba(143,194,245,.22), rgba(143,194,245,0))',
        }}
      />
      <div style={{ ...lf(92), color: v3colors.cream, textAlign: 'center', position: 'relative' }}>
        I&apos;m going.
      </div>
      <div style={{ width: 952, position: 'relative' }}>
        {/* 952 / 1080 of the board, so the whole ticket fits with a margin. */}
        <div style={{ height: BOARD_HEIGHT * (952 / BOARD_WIDTH), overflow: 'hidden' }}>
          <div
            style={{
              width: BOARD_WIDTH,
              height: BOARD_HEIGHT,
              transform: `scale(${952 / BOARD_WIDTH})`,
              transformOrigin: 'top left',
              display: 'flex',
            }}
          >
            <div
              style={{
                position: 'relative',
                flex: '1 1 auto',
                height: '100%',
                background: v3colors.royal,
                borderRadius: '22px 0 0 22px',
                overflow: 'hidden',
                boxSizing: 'border-box',
                padding: '40px 48px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <Body data={data} scale={1} gridId="story-grid" />
            </div>
            <div style={{ position: 'relative', flex: '0 0 0', width: 0 }}>
              <span style={{ position: 'absolute', left: -22, top: -22, width: 44, height: 44, borderRadius: '50%', background: v3colors.ink }} />
              <span style={{ position: 'absolute', left: -22, bottom: -22, width: 44, height: 44, borderRadius: '50%', background: v3colors.ink }} />
              <span style={{ position: 'absolute', left: -1, top: 34, bottom: 34, borderLeft: '3px dashed rgba(244,237,225,.55)' }} />
            </div>
            <div
              style={{
                flex: `0 0 ${STUB_WIDTH}px`,
                height: '100%',
                background: v3colors.deep,
                borderRadius: '0 22px 22px 0',
                boxSizing: 'border-box',
                padding: '36px 28px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'space-between',
                textAlign: 'center',
              }}
            >
              <Stub data={data} scale={1} />
            </div>
          </div>
        </div>
      </div>
      <div style={{ fontSize: 40, fontWeight: 600, color: v3colors.sky, position: 'relative' }}>
        comediq.com/MalevAndFriends
      </div>
    </div>
  );
}
