import { Link } from 'react-router-dom';
import SEO from '@/components/SEO';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import { ROUTE_NIGHTS, STANDING_ROUTES, googleMapsRoute, type RouteStop } from '@/data/micRoutes';

/**
 * comediq.com/routes: the mics Adam Malev actually hits, in order.
 * Data lives in src/data/micRoutes.ts. Blue and white only.
 */

function Stops({ stops }: { stops: RouteStop[] }) {
  return (
    <ol className="m-0 mt-4 list-none p-0">
      {stops.map((stop, i) => (
        <li key={`${stop.time}-${stop.mic}`} className="relative flex gap-4 pb-5 last:pb-0">
          {/* The line between stops */}
          {i < stops.length - 1 ? (
            <span
              aria-hidden="true"
              className="absolute left-[19px] top-10 bottom-0 w-[2px]"
              style={{ background: 'rgba(30,72,148,0.25)' }}
            />
          ) : null}
          <span
            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-base font-bold"
            style={{ background: v3colors.royal, color: v3colors.white }}
          >
            {i + 1}
          </span>
          <div className="min-w-0 pt-1">
            <p className="m-0 text-sm font-bold" style={{ color: v3colors.royal }}>
              {stop.time} · {stop.neighborhood}
            </p>
            <p className="m-0 mt-0.5 text-lg font-semibold" style={{ color: v3colors.deep }}>
              {stop.micPath ? (
                <Link to={stop.micPath} className="underline decoration-2 underline-offset-2" style={{ color: v3colors.deep }}>
                  {stop.venue}
                </Link>
              ) : (
                stop.venue
              )}
            </p>
            <p className="m-0 text-sm" style={{ color: 'rgba(8,20,43,0.7)' }}>
              {stop.mic}
            </p>
            {stop.note ? (
              <p className="m-0 mt-1 text-[15px]" style={{ color: v3colors.ink }}>
                {stop.note}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

function MapsLink({ stops }: { stops: RouteStop[] }) {
  return (
    <a
      href={googleMapsRoute(stops)}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-5 inline-flex h-11 items-center rounded-full px-5 text-sm font-bold no-underline"
      style={{ background: v3colors.royal, color: v3colors.white }}
    >
      Open the route in Google Maps
    </a>
  );
}

const MicRoutes = () => (
  <div className="min-h-screen font-dmsans" style={{ background: v3colors.white }}>
    <SEO
      title="Mic routes | Where Adam Malev does comedy in NYC"
      description="The open mics NYC comedian Adam Malev actually hits each night, in order, with times and a Google Maps route."
    />

    <div style={{ background: v3colors.deep }}>
      <div className="mx-auto max-w-2xl px-6 pb-10 pt-12">
        <img src="/brand/comediq-q-logo.png" alt="Comediq" width={44} height={44} className="rounded-xl" />
        <h1 className="mb-3 mt-7" style={{ ...V3_DISPLAY_STYLE, fontSize: 48, lineHeight: 1, color: v3colors.white }}>
          Mic routes
        </h1>
        <p className="m-0 mb-2 text-sm font-bold" style={{ color: v3colors.sky }}>
          By Adam Malev
        </p>
        <p className="m-0 text-lg" style={{ color: 'rgba(255,255,255,0.85)' }}>
          The mics I actually hit, in order. Steal the route.
        </p>
      </div>
    </div>

    <div className="mx-auto max-w-2xl px-6 pb-16 pt-8">
      <h2 className="m-0" style={{ ...V3_DISPLAY_STYLE, fontSize: 28, color: v3colors.deep }}>
        Go-to routes
      </h2>
      {STANDING_ROUTES.map((route) => (
        <section
          key={route.day}
          className="mt-5 rounded-3xl p-6"
          style={{ background: '#EEF4FC', border: `2px solid ${v3colors.royal}` }}
        >
          <p className="m-0 text-sm font-bold" style={{ color: v3colors.royal }}>
            Every {route.day}
          </p>
          <h3 className="m-0 mt-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 24, color: v3colors.deep }}>
            {route.title}
          </h3>
          {route.blurb ? (
            <p className="m-0 mt-2 text-base" style={{ color: v3colors.ink }}>
              {route.blurb}
            </p>
          ) : null}
          <Stops stops={route.stops} />
          <MapsLink stops={route.stops} />
        </section>
      ))}

      <h2 className="m-0 mt-12" style={{ ...V3_DISPLAY_STYLE, fontSize: 28, color: v3colors.deep }}>
        Recent nights
      </h2>
      {ROUTE_NIGHTS.map((night) => (
        <section key={night.date} className="mt-5 rounded-3xl p-6" style={{ border: '2px solid rgba(30,72,148,0.2)' }}>
          <h3 className="m-0" style={{ ...V3_DISPLAY_STYLE, fontSize: 22, color: v3colors.deep }}>
            {night.dateLabel}
          </h3>
          {night.note ? (
            <p className="m-0 mt-2 text-base" style={{ color: v3colors.ink }}>
              {night.note}
            </p>
          ) : null}
          <Stops stops={night.stops} />
        </section>
      ))}

      <p className="mt-12 text-base" style={{ color: v3colors.ink }}>
        Find every mic in the city on the{' '}
        <Link to="/open-mics" className="font-bold underline" style={{ color: v3colors.royal }}>
          Comediq map
        </Link>
        .
      </p>
    </div>
  </div>
);

export default MicRoutes;
