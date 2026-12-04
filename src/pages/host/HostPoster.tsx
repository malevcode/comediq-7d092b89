import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';

import SEO from '@/components/SEO';
import { useOpenMics } from '@/hooks/useOpenMics';
import { generateVenueSlug } from '@/utils/slugify';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * A door poster with a QR to the mic's signup page.
 *
 * Letter size, one page, royal on cream. The print rules below drop everything
 * the browser would otherwise add (the site chrome, link underlines, the
 * header and footer margins) so it comes out of a home printer clean.
 */

const PRINT_CSS = `
@page { size: letter portrait; margin: 0.4in; }
@media print {
  /* Only the poster prints. */
  body * { visibility: hidden !important; }
  #malev-poster, #malev-poster * { visibility: visible !important; }
  #malev-poster {
    position: absolute !important;
    inset: 0 !important;
    margin: 0 !important;
    width: 100% !important;
    min-height: auto !important;
    height: 10in !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    page-break-after: avoid;
  }
  .no-print { display: none !important; }
  html, body { background: #ffffff !important; }
}
`;

export default function HostPoster() {
  const { micSlug = '' } = useParams();
  const { data: mics = [], isLoading } = useOpenMics();

  const mic = useMemo(
    () => mics.find((candidate) => generateVenueSlug(candidate) === micSlug) ?? null,
    [mics, micSlug],
  );

  const signupUrl = `https://comediq.com/mic/${micSlug}/signup`;

  // The name as the room writes it. Mic names on Comediq already begin with
  // the start time by house convention ("6 Gnihton Gdrink", see CLAUDE.md), so
  // adding the time here would print it twice. The exact time goes on the line
  // underneath with the venue instead.
  const title = (mic?.openMic ?? '').trim();

  if (isLoading) {
    return <div className="px-6 py-20 font-dmsans">Loading…</div>;
  }

  if (!mic) {
    return (
      <div className="px-6 py-20 font-dmsans">
        <h1 style={{ ...V3_DISPLAY_STYLE, fontSize: 28 }}>We could not find that mic</h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 font-dmsans">
      <SEO title={`Door poster | ${mic.openMic}`} noindex />
      <style>{PRINT_CSS}</style>

      <div className="no-print mx-auto mb-5 flex max-w-[8.5in] items-center justify-between gap-3">
        <p className="m-0 text-sm" style={{ color: v3colors.sky }}>
          Print this and tape it by the door. The code opens the signup list.
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-full px-5 py-2.5 text-sm font-bold"
          style={{ background: v3colors.sky, color: v3colors.ink }}
        >
          Print
        </button>
      </div>

      <div
        id="malev-poster"
        className="mx-auto flex w-full max-w-[8.5in] flex-col items-center justify-between"
        style={{
          background: v3colors.royal,
          color: v3colors.cream,
          minHeight: '10in',
          borderRadius: 18,
          padding: '0.7in 0.6in',
        }}
      >
        <div className="flex w-full items-center gap-3">
          <span
            className="flex items-center justify-center rounded-full"
            style={{ background: v3colors.cream, width: 56, height: 56 }}
          >
            <img src="/brand/comediq-q-logo.png" alt="" width={34} height={34} />
          </span>
          <span className="text-xl font-semibold" style={{ color: v3colors.sky }}>
            Comediq
          </span>
        </div>

        <div className="w-full text-center">
          <h1
            className="m-0"
            style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream, fontSize: 58, lineHeight: 1.02 }}
          >
            {title}
          </h1>
          <p className="mx-auto mt-3 max-w-[6in] text-2xl" style={{ color: 'rgba(244,237,225,0.9)' }}>
            {[mic.venueName, mic.day ? `${mic.day}s` : null, mic.startTime]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        <div
          className="flex items-center justify-center"
          style={{ background: v3colors.cream, borderRadius: 24, padding: 22 }}
        >
          <QRCodeSVG
            value={signupUrl}
            level="H"
            bgColor={v3colors.cream}
            fgColor={v3colors.ink}
            width={290}
            height={290}
            imageSettings={{ src: '/brand/comediq-q-logo.png', height: 46, width: 46, excavate: true }}
          />
        </div>

        <div className="w-full text-center">
          <p className="m-0" style={{ ...V3_DISPLAY_STYLE, fontSize: 36, color: v3colors.cream }}>
            Sign up here. Check in when you arrive.
          </p>
          <p className="m-0 mt-3 text-xl" style={{ color: v3colors.sky }}>
            comediq.com/mic/{micSlug}/signup
          </p>
        </div>
      </div>
    </div>
  );
}
